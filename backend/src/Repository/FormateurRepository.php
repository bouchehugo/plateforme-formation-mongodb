<?php

namespace App\Repository;

use App\Util\Bson;
use App\Util\ListeMongo;
use MongoDB\BSON\ObjectId;

final class FormateurRepository extends ProfilRepository
{
    protected function getCollectionName(): string
    {
        return 'formateurs';
    }

    public function lister(ListeMongo $liste): array
    {
        $filtre = array_filter(['statut' => $liste->choix('statut', ['actif', 'inactif'])])
            + $liste->recherche(['nom', 'prenom', 'email', 'specialite']);
        $colonnes = ['nom', 'prenom', 'email', 'specialite', 'nbFormations'];
        $tri = $liste->tri(array_combine($colonnes, $colonnes), 'nom');
        $pipeline = $filtre === [] ? [] : [['$match' => $filtre]];
        $effectifs = [
            ['$lookup' => [
                'from' => 'formations', 'localField' => '_id', 'foreignField' => 'formateurId',
                'pipeline' => [['$count' => 'total']], 'as' => 'effectif',
            ]],
            ['$set' => ['nbFormations' => ['$ifNull' => [['$first' => '$effectif.total'], 0]]]],
            ['$unset' => 'effectif'],
        ];

        return isset($tri['nbFormations'])
            ? $this->paginerAggregation([...$pipeline, ...$effectifs], $tri, $liste)
            : $this->paginerAggregation($pipeline, $tri, $liste, $effectifs);
    }

    public function detail(ObjectId $id): ?array
    {
        $formateur = $this->trouver($id);
        if ($formateur === null) {
            return null;
        }

        $formations = $this->db->selectCollection('formations')->find(
            ['formateurId' => $id],
            Bson::EN_TABLEAU + [
                'projection' => ['titre' => 1, 'dateDebut' => 1, 'statut' => 1],
                'sort' => ['dateDebut' => 1, '_id' => 1],
            ],
        )->toArray();
        $formateur['formations'] = array_map(self::document(...), $formations);
        $formateur['nbFormations'] = count($formations);

        return $formateur;
    }
}
