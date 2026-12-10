<?php

namespace App\Controller;

use App\Dto\EtudiantDonnees;
use App\Repository\EtudiantRepository;
use App\Util\Bson;
use App\Util\ListeMongo;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/etudiants')]
#[IsGranted('ROLE_ADMIN')]
final class EtudiantController
{
    public function __construct(private readonly EtudiantRepository $etudiants)
    {
    }

    #[Route('', name: 'api_etudiants_lister', methods: ['GET'])]
    public function lister(Request $request): JsonResponse
    {
        return new JsonResponse($this->etudiants->lister(new ListeMongo($request)));
    }

    #[Route('/{id}', name: 'api_etudiants_detail', methods: ['GET'])]
    public function detail(string $id): JsonResponse
    {
        $objectId = Bson::objectId($id) ?? throw new NotFoundHttpException('Étudiant introuvable.');
        $etudiant = $this->etudiants->trouver($objectId) ?? throw new NotFoundHttpException('Étudiant introuvable.');

        return new JsonResponse($etudiant);
    }

    #[Route('', name: 'api_etudiants_creer', methods: ['POST'])]
    public function creer(#[MapRequestPayload] EtudiantDonnees $donnees): JsonResponse
    {
        $etudiant = $this->etudiants->creer((array) $donnees);

        return new JsonResponse($etudiant, 201, ['Location' => '/api/etudiants/'.$etudiant['id']]);
    }

    #[Route('/{id}', name: 'api_etudiants_modifier', methods: ['PUT'])]
    public function modifier(string $id, #[MapRequestPayload] EtudiantDonnees $donnees): JsonResponse
    {
        $objectId = Bson::objectId($id) ?? throw new NotFoundHttpException('Étudiant introuvable.');
        $etudiant = $this->etudiants->modifier($objectId, (array) $donnees) ?? throw new NotFoundHttpException('Étudiant introuvable.');

        return new JsonResponse($etudiant);
    }
}
