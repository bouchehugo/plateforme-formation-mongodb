<?php

namespace App\Controller;

use MongoDB\Database;
use MongoDB\Driver\Exception\Exception as MongoException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Vérifie que l'API tourne et que MongoDB répond.
 * La page d'accueil du front l'appelle pour afficher l'état de la plateforme.
 */
final class HealthController
{
    private const COLLECTIONS = ['utilisateurs', 'administrateurs', 'etudiants', 'formateurs', 'formations', 'inscriptions'];

    public function __construct(private readonly Database $db)
    {
    }

    #[Route('/api/health', name: 'api_health', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        try {
            $this->db->command(['ping' => 1]);

            $counts = [];
            foreach (self::COLLECTIONS as $name) {
                $counts[$name] = $this->db->selectCollection($name)->countDocuments();
            }

            return new JsonResponse([
                'api' => 'ok',
                'mongodb' => 'ok',
                'database' => $this->db->getDatabaseName(),
                'collections' => $counts,
            ]);
        } catch (MongoException) {
            return new JsonResponse([
                'api' => 'ok',
                'mongodb' => 'erreur',
                'message' => 'Connexion à MongoDB impossible. Le service MongoDB est-il démarré ?',
            ], 503);
        }
    }
}
