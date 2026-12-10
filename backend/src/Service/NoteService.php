<?php

namespace App\Service;

use App\Exception\RegleMetierException;
use App\Security\Voter\InscriptionAcces;
use App\Util\Bson;
use MongoDB\BSON\ObjectId;
use MongoDB\Database;
use MongoDB\Operation\FindOneAndUpdate;

/**
 * Notes (cahier des charges : F08, F09, RG04, RG05).
 * La note est stockée DANS l'inscription (champ "note"), car elle appartient au couple étudiant-formation.
 * Les droits (qui peut noter, qui peut voir) sont vérifiés avant, par InscriptionVoter.
 */
final class NoteService
{
    public function __construct(private readonly Database $db)
    {
    }

    /** Attribue ou modifie la note (F08). Seulement sur une inscription active. */
    public function noter(InscriptionAcces $acces, float $note): array
    {
        $inscription = $this->db->selectCollection('inscriptions')->findOneAndUpdate(
            ['_id' => $acces->inscription['_id'], 'statut' => 'active'],
            ['$set' => ['note' => round($note, 2)]],
            Bson::EN_TABLEAU + ['returnDocument' => FindOneAndUpdate::RETURN_DOCUMENT_AFTER],
        );
        if ($inscription === null) {
            throw new RegleMetierException('Impossible de noter une inscription annulée.');
        }

        return Bson::versJson($inscription);
    }

    /**
     * Notes d'un étudiant et sa moyenne générale (F09).
     * Pipeline : $match (ses inscriptions notées) -> $lookup formations -> $unwind -> $project -> $sort.
     * La moyenne est calculée par un second pipeline avec $group / $avg.
     */
    public function notesEtudiant(ObjectId $etudiantId): array
    {
        $inscriptions = $this->db->selectCollection('inscriptions');
        $filtre = ['etudiantId' => $etudiantId, 'statut' => 'active', 'note' => ['$exists' => true, '$ne' => null]];

        $notes = $inscriptions->aggregate([
            ['$match' => $filtre],
            ['$lookup' => ['from' => 'formations', 'localField' => 'formationId', 'foreignField' => '_id', 'as' => 'formation']],
            ['$unwind' => '$formation'],
            ['$project' => ['_id' => 0, 'inscriptionId' => '$_id', 'note' => 1, 'formationId' => 1, 'titre' => '$formation.titre', 'categorie' => '$formation.categorie']],
            ['$sort' => ['titre' => 1]],
        ], Bson::EN_TABLEAU)->toArray();

        $moyenne = $inscriptions->aggregate([
            ['$match' => $filtre],
            ['$group' => ['_id' => '$etudiantId', 'moyenne' => ['$avg' => '$note'], 'nombre' => ['$sum' => 1]]],
        ], Bson::EN_TABLEAU)->toArray()[0] ?? null;

        return Bson::versJson([
            'moyenneGenerale' => $moyenne !== null ? round((float) $moyenne['moyenne'], 2) : null,
            'nombreNotes' => $moyenne['nombre'] ?? 0,
            'notes' => $notes,
        ]);
    }
}
