<?php

namespace App\Controller;

use App\Service\EtatPlateforme;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Renvoie l'état de MongoDB en JSON : pratique pour vérifier la connexion sans passer par l'interface.
 */
final class HealthController
{
    #[Route('/api/health', name: 'api_health', methods: ['GET'])]
    public function __invoke(EtatPlateforme $etatPlateforme): JsonResponse
    {
        $etat = $etatPlateforme->lire();

        return new JsonResponse([
            'mongodb' => $etat['mongodb'] ? 'ok' : 'erreur',
            'database' => $etat['database'],
            'collections' => $etat['collections'],
        ], $etat['mongodb'] ? 200 : 503);
    }
}
