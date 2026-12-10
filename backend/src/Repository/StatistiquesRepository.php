<?php

namespace App\Repository;

use App\Util\Bson;
use MongoDB\Database;

final class StatistiquesRepository
{
    public function __construct(private readonly Database $db)
    {
    }

    public function tableauDeBord(): array
    {
        $totaux = [];
        foreach (['etudiants', 'formateurs', 'formations', 'inscriptions'] as $nom) {
            $totaux[$nom] = $this->agregation($nom, [['$count' => 'total']])[0]['total'] ?? 0;
        }

        $catalogue = $this->agregation('formations', [
            ['$facet' => [
                'categories' => [
                    ['$group' => ['_id' => '$categorie', 'total' => ['$sum' => 1]]],
                    ['$sort' => ['total' => -1, '_id' => 1]],
                    ['$project' => ['_id' => 0, 'categorie' => '$_id', 'total' => 1]],
                ],
                'prix' => [
                    ['$match' => ['statut' => 'publiee']],
                    ['$group' => ['_id' => null, 'moyenne' => ['$avg' => '$prix']]],
                ],
            ]],
        ])[0];

        $inscriptions = $this->agregation('inscriptions', [
            ['$match' => ['statut' => 'active']],
            ['$facet' => [
                'parFormation' => [
                    ['$group' => ['_id' => '$formationId', 'total' => ['$sum' => 1]]],
                    ['$lookup' => ['from' => 'formations', 'localField' => '_id', 'foreignField' => '_id', 'as' => 'formation']],
                    ['$unwind' => '$formation'],
                    ['$project' => ['_id' => 0, 'titre' => '$formation.titre', 'total' => 1]],
                    ['$sort' => ['total' => -1, 'titre' => 1]],
                ],
                'topFormations' => [
                    ['$group' => ['_id' => '$formationId', 'total' => ['$sum' => 1]]],
                    ['$lookup' => ['from' => 'formations', 'localField' => '_id', 'foreignField' => '_id', 'as' => 'formation']],
                    ['$unwind' => '$formation'],
                    ['$sort' => ['total' => -1, 'formation.titre' => 1, '_id' => 1]],
                    ['$limit' => 5],
                    ['$project' => ['_id' => 0, 'titre' => '$formation.titre', 'total' => 1]],
                ],
                'notes' => [
                    ['$match' => ['note' => ['$type' => 'number']]],
                    ['$group' => ['_id' => null, 'moyenne' => ['$avg' => '$note']]],
                ],
                'topEtudiants' => [
                    ['$match' => ['note' => ['$type' => 'number']]],
                    ['$group' => ['_id' => '$etudiantId', 'moyenne' => ['$avg' => '$note']]],
                    ['$lookup' => ['from' => 'etudiants', 'localField' => '_id', 'foreignField' => '_id', 'as' => 'etudiant']],
                    ['$unwind' => '$etudiant'],
                    ['$sort' => ['moyenne' => -1, 'etudiant.nom' => 1, 'etudiant.prenom' => 1, '_id' => 1]],
                    ['$limit' => 5],
                    ['$project' => ['_id' => 0, 'nom' => '$etudiant.nom', 'prenom' => '$etudiant.prenom', 'moyenne' => ['$round' => ['$moyenne', 2]]]],
                ],
            ]],
        ])[0];

        return [
            'totaux' => $totaux,
            'prixMoyen' => $this->arrondi($catalogue['prix'][0]['moyenne'] ?? null),
            'noteMoyenne' => $this->arrondi($inscriptions['notes'][0]['moyenne'] ?? null),
            'inscriptionsParFormation' => $inscriptions['parFormation'],
            'formationsParCategorie' => $catalogue['categories'],
            'topFormations' => $inscriptions['topFormations'],
            'topEtudiants' => $inscriptions['topEtudiants'],
        ];
    }

    private function agregation(string $collection, array $pipeline): array
    {
        return Bson::versJson($this->db->selectCollection($collection)->aggregate($pipeline, Bson::EN_TABLEAU)->toArray());
    }

    private function arrondi(int|float|null $valeur): ?float
    {
        return $valeur === null ? null : round($valeur, 2);
    }
}
