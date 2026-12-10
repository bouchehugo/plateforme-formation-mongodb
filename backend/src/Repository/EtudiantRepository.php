<?php

namespace App\Repository;

use App\Util\ListeMongo;

final class EtudiantRepository extends ProfilRepository
{
    public const NIVEAUX = ['L1', 'L2', 'L3', 'M1', 'M2'];

    protected function getCollectionName(): string
    {
        return 'etudiants';
    }

    public function lister(ListeMongo $liste): array
    {
        $filtre = array_filter([
            'niveau' => $liste->choix('niveau', self::NIVEAUX),
            'statut' => $liste->choix('statut', ['actif', 'inactif']),
        ]) + $liste->recherche(['nom', 'prenom', 'email']);
        $colonnes = ['nom', 'prenom', 'email', 'niveau', 'createdAt'];

        return $this->paginer($filtre, $liste->tri(array_combine($colonnes, $colonnes), 'nom'), $liste);
    }
}
