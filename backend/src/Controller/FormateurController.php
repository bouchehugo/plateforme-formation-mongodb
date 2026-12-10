<?php

namespace App\Controller;

use App\Dto\FormateurDonnees;
use App\Repository\FormateurRepository;
use App\Util\Bson;
use App\Util\ListeMongo;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/formateurs')]
#[IsGranted('ROLE_ADMIN')]
final class FormateurController
{
    public function __construct(private readonly FormateurRepository $formateurs)
    {
    }

    #[Route('', name: 'api_formateurs_lister', methods: ['GET'])]
    public function lister(Request $request): JsonResponse
    {
        return new JsonResponse($this->formateurs->lister(new ListeMongo($request)));
    }

    #[Route('/{id}', name: 'api_formateurs_detail', methods: ['GET'])]
    public function detail(string $id): JsonResponse
    {
        $objectId = Bson::objectId($id) ?? throw new NotFoundHttpException('Formateur introuvable.');
        $formateur = $this->formateurs->detail($objectId) ?? throw new NotFoundHttpException('Formateur introuvable.');

        return new JsonResponse($formateur);
    }

    #[Route('', name: 'api_formateurs_creer', methods: ['POST'])]
    public function creer(#[MapRequestPayload] FormateurDonnees $donnees): JsonResponse
    {
        $formateur = $this->formateurs->creer((array) $donnees) + ['nbFormations' => 0];

        return new JsonResponse($formateur, 201, ['Location' => '/api/formateurs/'.$formateur['id']]);
    }

    #[Route('/{id}', name: 'api_formateurs_modifier', methods: ['PUT'])]
    public function modifier(string $id, #[MapRequestPayload] FormateurDonnees $donnees): JsonResponse
    {
        $objectId = Bson::objectId($id) ?? throw new NotFoundHttpException('Formateur introuvable.');
        if ($this->formateurs->modifier($objectId, (array) $donnees) === null) {
            throw new NotFoundHttpException('Formateur introuvable.');
        }

        return $this->detail($id);
    }
}
