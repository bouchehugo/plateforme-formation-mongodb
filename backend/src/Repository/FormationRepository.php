<?php

namespace App\Repository;

use App\Exception\RegleMetierException;
use App\Util\Bson;
use App\Util\ListeMongo;
use MongoDB\BSON\Decimal128;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

final class FormationRepository extends AbstractMongoRepository
{
    public const STATUTS = ['brouillon', 'publiee', 'archivee'];

    protected function getCollectionName(): string
    {
        return 'formations';
    }

    public function catalogue(ListeMongo $liste, bool $estEtudiant, ?ObjectId $etudiantId): array
    {
        $filtre = $liste->recherche(['titre', 'description', 'categorie']);
        if (($categorie = $liste->texte('categorie')) !== '') {
            $filtre['categorie'] = $categorie;
        }
        if (($statuts = $liste->choix('statut', self::STATUTS)) !== null) {
            $filtre['statut'] = $statuts;
        }
        $min = $this->prixFiltre($liste, 'prixMin');
        $max = $this->prixFiltre($liste, 'prixMax');
        if ($min !== null && $max !== null && (float) (string) $min > (float) (string) $max) {
            throw new BadRequestHttpException('Le prix minimal doit être inférieur ou égal au prix maximal.');
        }
        $prix = array_filter(['$gte' => $min, '$lte' => $max]);
        if ($prix !== []) {
            $filtre['prix'] = $prix;
        }
        if ($estEtudiant) {
            // L'étudiant ne voit que les formations publiées qui n'ont pas encore commencé (celles où il peut s'inscrire).
            $publiees = self::ouvertesAuxEtudiants();
            $filtre = $filtre === [] ? $publiees : ['$and' => [$publiees, $filtre]];
        }

        $colonnes = ['titre', 'categorie', 'dateDebut', 'dureeHeures', 'prix', 'placesOccupees', 'statut'];
        $tri = $liste->tri(array_combine($colonnes, $colonnes), 'dateDebut');
        $pipeline = $filtre === [] ? [] : [['$match' => $filtre]];

        return $this->paginerAggregation($pipeline, $tri, $liste, $this->details($estEtudiant, $etudiantId));
    }

    /** Formations visibles dans le catalogue étudiant : publiées et à venir. */
    private static function ouvertesAuxEtudiants(): array
    {
        return ['statut' => 'publiee', 'dateDebut' => ['$gt' => new UTCDateTime()]];
    }

    public function categories(bool $estEtudiant): array
    {
        $categories = $this->collection->distinct('categorie', $estEtudiant ? self::ouvertesAuxEtudiants() : []);
        sort($categories, SORT_NATURAL | SORT_FLAG_CASE);

        return $categories;
    }

    public function detail(ObjectId $id, bool $estEtudiant = false, ?ObjectId $etudiantId = null): ?array
    {
        $filtre = ['_id' => $id] + ($estEtudiant ? ['statut' => 'publiee'] : []);
        $document = $this->collection->aggregate(
            [['$match' => $filtre], ...$this->details($estEtudiant, $etudiantId)],
            Bson::EN_TABLEAU,
        )->toArray()[0] ?? null;

        return $document === null ? null : self::document($document);
    }

    public function creer(array $formation): ObjectId
    {
        return $this->collection->insertOne($formation + ['placesOccupees' => 0])->getInsertedId();
    }

    public function modifier(ObjectId $id, array $formation): bool
    {
        // Le même document porte le compteur modifié par les inscriptions. Le filtre reste atomique.
        $resultat = $this->collection->updateOne(
            ['_id' => $id, 'placesOccupees' => ['$lte' => $formation['capaciteMax']]],
            ['$set' => $formation],
        );
        if ($resultat->getMatchedCount() === 1) {
            return true;
        }
        if ($this->trouver($id) !== null) {
            throw new RegleMetierException('La capacité ne peut pas être inférieure au nombre de places déjà occupées.');
        }

        return false;
    }

    public function pourFormateur(ObjectId $id): array
    {
        $documents = $this->collection->aggregate([
            ['$match' => ['formateurId' => $id]],
            ['$sort' => ['dateDebut' => 1, '_id' => 1]],
            ...$this->details(false, null),
            ['$lookup' => [
                'from' => 'inscriptions', 'localField' => '_id', 'foreignField' => 'formationId',
                'pipeline' => [
                    ['$match' => ['statut' => 'active']],
                    ['$group' => ['_id' => null, 'total' => ['$sum' => 1], 'moyenne' => ['$avg' => '$note']]],
                ],
                'as' => 'statistiques',
            ]],
            ['$set' => [
                'nbInscrits' => ['$ifNull' => [['$first' => '$statistiques.total'], 0]],
                'moyenne' => ['$ifNull' => [['$first' => '$statistiques.moyenne'], null]],
            ]],
            ['$unset' => 'statistiques'],
        ], Bson::EN_TABLEAU)->toArray();

        return array_map(self::document(...), $documents);
    }

    private function details(bool $estEtudiant, ?ObjectId $etudiantId): array
    {
        $pipeline = [
            ['$lookup' => [
                'from' => 'formateurs', 'localField' => 'formateurId', 'foreignField' => '_id',
                'pipeline' => [['$project' => ['_id' => 0, 'id' => ['$toString' => '$_id'], 'nom' => 1, 'prenom' => 1]]],
                'as' => 'formateur',
            ]],
            ['$set' => ['formateur' => ['$ifNull' => [['$first' => '$formateur'], null]]]],
        ];
        if ($estEtudiant && $etudiantId !== null) {
            $pipeline[] = ['$lookup' => [
                'from' => 'inscriptions', 'localField' => '_id', 'foreignField' => 'formationId',
                'pipeline' => [
                    ['$match' => ['etudiantId' => $etudiantId, 'statut' => 'active']],
                    ['$limit' => 1],
                    ['$project' => ['_id' => 1]],
                ],
                'as' => 'inscriptionsEtudiant',
            ]];
            $pipeline[] = ['$set' => ['inscrit' => ['$gt' => [['$size' => '$inscriptionsEtudiant'], 0]]]];
            $pipeline[] = ['$unset' => 'inscriptionsEtudiant'];
        } elseif ($estEtudiant) {
            $pipeline[] = ['$set' => ['inscrit' => false]];
        }

        return $pipeline;
    }

    private function prixFiltre(ListeMongo $liste, string $parametre): ?Decimal128
    {
        $valeur = $liste->texte($parametre);
        if ($valeur === '') {
            return null;
        }
        if (!preg_match('/^\d{1,15}(?:\.\d{1,2})?$/D', $valeur)) {
            throw new BadRequestHttpException("Prix invalide pour {$parametre}.");
        }

        return new Decimal128($valeur);
    }
}
