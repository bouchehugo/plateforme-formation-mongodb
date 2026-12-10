<?php

namespace App\Controller;

use App\Repository\StatistiquesRepository;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

final class StatistiquesController
{
    #[Route('/api/statistiques', name: 'api_statistiques', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN')]
    public function __invoke(StatistiquesRepository $statistiques): JsonResponse
    {
        return new JsonResponse($statistiques->tableauDeBord());
    }
}
