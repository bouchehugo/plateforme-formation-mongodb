<?php

namespace App\Service;

use MongoDB\Database;
use MongoDB\Driver\Exception\Exception as MongoException;

/**
 * Vérifie que MongoDB répond et compte les documents de chaque collection.
 * Utilisé par la page d'accueil et par la route /api/health.
 */
final class EtatPlateforme
{
    public const COLLECTIONS = [
        'utilisateurs' => 'Utilisateurs',
        'etudiants' => 'Étudiants',
        'formateurs' => 'Formateurs',
        'formations' => 'Formations',
        'inscriptions' => 'Inscriptions',
    ];

    public function __construct(private readonly Database $db)
    {
    }

    /**
     * @return array{mongodb: bool, database: string, collections: array<string, int>}
     */
    public function lire(): array
    {
        $etat = ['mongodb' => false, 'database' => $this->db->getDatabaseName(), 'collections' => []];

        try {
            $this->db->command(['ping' => 1]);
            foreach (array_keys(self::COLLECTIONS) as $nom) {
                $etat['collections'][$nom] = $this->db->selectCollection($nom)->countDocuments();
            }
            $etat['mongodb'] = true;
        } catch (MongoException) {
            // MongoDB arrêté ou injoignable : on renvoie mongodb = false, la page affiche l'erreur.
        }

        return $etat;
    }
}
