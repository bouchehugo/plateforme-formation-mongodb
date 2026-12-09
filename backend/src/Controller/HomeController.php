<?php

namespace App\Controller;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

final class HomeController
{
    #[Route('/', name: 'api_home', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        return new JsonResponse([
            'nom' => 'API Plateforme de formation',
            'version' => '0.1.0',
            'endpoints' => ['/api/health'],
        ]);
    }
}
