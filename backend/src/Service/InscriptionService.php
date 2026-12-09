<?php

namespace App\Service;

use App\Exception\RegleMetierException;
use App\Security\Voter\InscriptionAcces;
use App\Util\Bson;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Database;
use MongoDB\Driver\Exception\BulkWriteException;
use MongoDB\Driver\Session;
use MongoDB\Operation\FindOneAndUpdate;

use function MongoDB\with_transaction;

/**
 * Règles de gestion des inscriptions (cahier des charges : F06, F07, RG02, RG03, RG08).
 *
 * Capacité (RG03) : la place est réservée par UNE mise à jour conditionnelle et atomique
 *   formations.updateOne({ _id, placesOccupees < capaciteMax }, { $inc: { placesOccupees: 1 } })
 * MongoDB exécute ce filtre + $inc d'un seul coup sur le document : si deux étudiants demandent
 * la dernière place en même temps, un seul obtient la mise à jour, l'autre reçoit "formation complète".
 *
 * Réservation + création de l'inscription :
 *  - sur un replica set (MongoDB Atlas) : dans une TRANSACTION, tout ou rien ;
 *  - sur un serveur local autonome (pas de transaction possible) : si la création échoue,
 *    on rend la place ($inc: -1). C'est la "garantie documentée" prévue au §8 du cahier des charges.
 */
final class InscriptionService
{
    private ?bool $transactionsDisponibles = null;

    public function __construct(private readonly Database $db)
    {
    }

    /** Charge une inscription et sa formation, pour les Voters. 404 si l'une des deux n'existe pas. */
    public function charger(ObjectId $inscriptionId): InscriptionAcces
    {
        $inscription = $this->db->selectCollection('inscriptions')->findOne(['_id' => $inscriptionId], Bson::EN_TABLEAU);
        if ($inscription === null) {
            throw new RegleMetierException('Inscription introuvable.', 404);
        }
        $formation = $this->db->selectCollection('formations')->findOne(['_id' => $inscription['formationId']], Bson::EN_TABLEAU);
        if ($formation === null) {
            throw new RegleMetierException('Formation introuvable.', 404);
        }

        return new InscriptionAcces($inscription, $formation);
    }

    /** Inscrit un étudiant à une formation (F06). */
    public function inscrire(ObjectId $etudiantId, ObjectId $formationId): array
    {
        $etudiant = $this->db->selectCollection('etudiants')->findOne(['_id' => $etudiantId], Bson::EN_TABLEAU);
        if ($etudiant === null) {
            throw new RegleMetierException('Étudiant introuvable.', 404);
        }
        if (($etudiant['statut'] ?? null) !== 'actif') {
            throw new RegleMetierException('Cet étudiant est inactif : inscription impossible.');
        }

        // RG02 : contrôle lisible avant toute écriture. L'index unique partiel (etudiantId, formationId, statut active)
        // reste la vraie garantie si deux demandes identiques arrivent en même temps.
        if ($this->db->selectCollection('inscriptions')->findOne(
            ['etudiantId' => $etudiantId, 'formationId' => $formationId, 'statut' => 'active'],
        ) !== null) {
            throw new RegleMetierException('Cet étudiant est déjà inscrit à cette formation.');
        }

        $inscription = $this->executer(function (?Session $session) use ($etudiantId, $formationId): array {
            $options = $session !== null ? ['session' => $session] : [];
            $formations = $this->db->selectCollection('formations');
            $maintenant = new UTCDateTime();

            // RG03 : réservation atomique de la place.
            $formation = $formations->findOneAndUpdate(
                [
                    '_id' => $formationId,
                    'statut' => 'publiee',
                    'dateDebut' => ['$gt' => $maintenant],
                    '$expr' => ['$lt' => ['$placesOccupees', '$capaciteMax']],
                ],
                ['$inc' => ['placesOccupees' => 1]],
                $options + Bson::EN_TABLEAU + ['returnDocument' => FindOneAndUpdate::RETURN_DOCUMENT_AFTER],
            );
            if ($formation === null) {
                throw $this->raisonRefus($formationId);
            }

            $document = [
                'etudiantId' => $etudiantId,
                'formationId' => $formationId,
                'dateInscription' => $maintenant,
                'statut' => 'active',
            ];

            try {
                $document['_id'] = $this->db->selectCollection('inscriptions')->insertOne($document, $options)->getInsertedId();
            } catch (BulkWriteException $e) {
                if ($session === null) {
                    // Pas de transaction : on rend la place réservée juste avant.
                    $formations->updateOne(['_id' => $formationId], ['$inc' => ['placesOccupees' => -1]]);
                }
                if (self::estDoublon($e)) {
                    throw new RegleMetierException('Cet étudiant est déjà inscrit à cette formation.');
                }
                throw $e;
            }

            $document['placesRestantes'] = $formation['capaciteMax'] - $formation['placesOccupees'];

            return $document;
        });

        return Bson::versJson($inscription);
    }

    /** Annule une inscription (F07) : statut "annulee", date d'annulation, et la place est rendue. */
    public function annuler(InscriptionAcces $acces): array
    {
        $inscriptionId = $acces->inscription['_id'];
        $formationId = $acces->inscription['formationId'];

        $resultat = $this->executer(function (?Session $session) use ($inscriptionId, $formationId): array {
            $options = $session !== null ? ['session' => $session] : [];

            // Le filtre statut "active" empêche d'annuler deux fois (et donc de rendre deux fois la place).
            $inscription = $this->db->selectCollection('inscriptions')->findOneAndUpdate(
                ['_id' => $inscriptionId, 'statut' => 'active'],
                ['$set' => ['statut' => 'annulee', 'dateAnnulation' => new UTCDateTime()]],
                $options + Bson::EN_TABLEAU + ['returnDocument' => FindOneAndUpdate::RETURN_DOCUMENT_AFTER],
            );
            if ($inscription === null) {
                throw new RegleMetierException('Cette inscription est déjà annulée.');
            }

            $this->db->selectCollection('formations')->updateOne(
                ['_id' => $formationId, 'placesOccupees' => ['$gt' => 0]],
                ['$inc' => ['placesOccupees' => -1]],
                $options,
            );

            return $inscription;
        });

        return Bson::versJson($resultat);
    }

    /**
     * Inscriptions d'un étudiant avec le titre de la formation (F07, UC09).
     * Pipeline : $match -> $lookup (jointure formations) -> $unwind -> $project -> $sort.
     */
    public function inscriptionsEtudiant(ObjectId $etudiantId): array
    {
        $resultat = $this->db->selectCollection('inscriptions')->aggregate([
            ['$match' => ['etudiantId' => $etudiantId]],
            ['$lookup' => ['from' => 'formations', 'localField' => 'formationId', 'foreignField' => '_id', 'as' => 'formation']],
            ['$unwind' => '$formation'],
            ['$project' => [
                'statut' => 1, 'dateInscription' => 1, 'dateAnnulation' => 1, 'note' => 1,
                'formationId' => 1,
                'titre' => '$formation.titre',
                'categorie' => '$formation.categorie',
                'dateDebut' => '$formation.dateDebut',
                'dateFin' => '$formation.dateFin',
            ]],
            ['$sort' => ['dateInscription' => -1]],
        ], Bson::EN_TABLEAU)->toArray();

        return Bson::versJson($resultat);
    }

    /**
     * Étudiants inscrits (actifs) à une formation, avec leur note et la moyenne de la formation (UC10).
     * Pipeline : $match -> $lookup (jointure etudiants) -> $unwind -> $project -> $sort.
     */
    public function inscritsFormation(array $formation): array
    {
        $inscrits = $this->db->selectCollection('inscriptions')->aggregate([
            ['$match' => ['formationId' => $formation['_id'], 'statut' => 'active']],
            ['$lookup' => ['from' => 'etudiants', 'localField' => 'etudiantId', 'foreignField' => '_id', 'as' => 'etudiant']],
            ['$unwind' => '$etudiant'],
            ['$project' => [
                'inscriptionId' => '$_id', '_id' => 0,
                'etudiantId' => 1, 'note' => 1, 'dateInscription' => 1,
                'nom' => '$etudiant.nom', 'prenom' => '$etudiant.prenom',
                'email' => '$etudiant.email', 'niveau' => '$etudiant.niveau',
            ]],
            ['$sort' => ['nom' => 1, 'prenom' => 1]],
        ], Bson::EN_TABLEAU)->toArray();

        $notes = array_filter(array_column($inscrits, 'note'), static fn ($n) => $n !== null);

        return Bson::versJson([
            'formation' => [
                '_id' => $formation['_id'], 'titre' => $formation['titre'],
                'capaciteMax' => $formation['capaciteMax'], 'placesOccupees' => $formation['placesOccupees'],
            ],
            'moyenne' => $notes !== [] ? round(array_sum($notes) / count($notes), 2) : null,
            'inscrits' => $inscrits,
        ]);
    }

    /** Explique pourquoi la réservation a échoué : formation inexistante, non publiée, commencée ou complète. */
    private function raisonRefus(ObjectId $formationId): RegleMetierException
    {
        $formation = $this->db->selectCollection('formations')->findOne(['_id' => $formationId], Bson::EN_TABLEAU);

        return match (true) {
            $formation === null => new RegleMetierException('Formation introuvable.', 404),
            $formation['statut'] !== 'publiee' => new RegleMetierException('Cette formation n\'est pas ouverte aux inscriptions.'),
            $formation['dateDebut']->toDateTime() <= new \DateTimeImmutable() => new RegleMetierException('Cette formation a déjà commencé.'),
            default => new RegleMetierException('Formation complète : plus aucune place disponible.'),
        };
    }

    /**
     * Exécute $operation dans une transaction si le serveur le permet (replica set, ex. Atlas),
     * sinon directement (serveur local autonome) : $operation reçoit alors null et gère elle-même la compensation.
     */
    private function executer(callable $operation): mixed
    {
        if (!$this->transactionsDisponibles()) {
            return $operation(null);
        }

        $session = $this->db->getManager()->startSession();
        $resultat = null;
        with_transaction($session, function (Session $session) use ($operation, &$resultat): void {
            $resultat = $operation($session);
        });

        return $resultat;
    }

    private function transactionsDisponibles(): bool
    {
        if ($this->transactionsDisponibles === null) {
            $hello = $this->db->command(['hello' => 1], Bson::EN_TABLEAU)->toArray()[0] ?? [];
            // setName = membre d'un replica set ; isdbgrid = cluster shardé : les deux gèrent les transactions.
            $this->transactionsDisponibles = isset($hello['setName']) || ($hello['msg'] ?? null) === 'isdbgrid';
        }

        return $this->transactionsDisponibles;
    }

    private static function estDoublon(BulkWriteException $e): bool
    {
        foreach ($e->getWriteResult()->getWriteErrors() as $erreur) {
            if ($erreur->getCode() === 11000) {
                return true;
            }
        }

        return $e->getCode() === 11000;
    }
}
