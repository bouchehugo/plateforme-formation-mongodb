<?php

namespace App\Repository;

use App\Util\ListeMongo;

final class InscriptionRepository extends AbstractMongoRepository
{
    protected function getCollectionName(): string
    {
        return 'inscriptions';
    }

    public function lister(ListeMongo $liste): array
    {
        $filtre = array_filter([
            'statut' => $liste->choix('statut', ['active', 'annulee']),
            'formationId' => $liste->reference('formationId'),
            'etudiantId' => $liste->reference('etudiantId'),
        ]);
        $pipeline = $filtre === [] ? [] : [['$match' => $filtre]];
        $relations = [
            ['$lookup' => [
                'from' => 'etudiants', 'localField' => 'etudiantId', 'foreignField' => '_id',
                'pipeline' => [['$project' => [
                    '_id' => 0, 'id' => ['$toString' => '$_id'], 'nom' => 1, 'prenom' => 1, 'email' => 1, 'niveau' => 1,
                ]]],
                'as' => 'etudiant',
            ]],
            ['$lookup' => [
                'from' => 'formations', 'localField' => 'formationId', 'foreignField' => '_id',
                'pipeline' => [['$project' => [
                    '_id' => 0, 'id' => ['$toString' => '$_id'], 'titre' => 1, 'dateDebut' => 1, 'dateFin' => 1,
                ]]],
                'as' => 'formation',
            ]],
            ['$set' => [
                'etudiant' => ['$ifNull' => [['$first' => '$etudiant'], null]],
                'formation' => ['$ifNull' => [['$first' => '$formation'], null]],
                'note' => ['$ifNull' => ['$note', null]],
                'dateAnnulation' => ['$ifNull' => ['$dateAnnulation', null]],
            ]],
        ];
        $tri = $liste->tri([
            'nom' => 'etudiant.nom', 'titre' => 'formation.titre', 'dateInscription' => 'dateInscription',
            'note' => 'note', 'statut' => 'statut',
        ], 'dateInscription');
        $recherche = $liste->recherche(['etudiant.nom', 'etudiant.prenom', 'etudiant.email', 'formation.titre']);
        if ($recherche !== [] || isset($tri['etudiant.nom']) || isset($tri['formation.titre'])) {
            $pipeline = [...$pipeline, ...$relations];
            if ($recherche !== []) {
                $pipeline[] = ['$match' => $recherche];
            }

            return $this->paginerAggregation($pipeline, $tri, $liste);
        }

        return $this->paginerAggregation($pipeline, $tri, $liste, $relations);
    }
}
