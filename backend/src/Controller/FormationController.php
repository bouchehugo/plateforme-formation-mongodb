<?php

namespace App\Controller;

use App\Dto\FormationDonnees;
use App\Repository\FormateurRepository;
use App\Repository\FormationRepository;
use App\Security\Utilisateur;
use App\Util\Bson;
use App\Util\ListeMongo;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api')]
final class FormationController
{
    public function __construct(
        private readonly FormationRepository $formations,
        private readonly FormateurRepository $formateurs,
    ) {
    }

    #[Route('/formations', name: 'api_formations_lister', methods: ['GET'])]
    public function lister(Request $request, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return new JsonResponse($this->formations->catalogue(
            new ListeMongo($request), $this->estEtudiant($utilisateur), $utilisateur->getProfilObjectId(),
        ));
    }

    #[Route('/formations/categories', name: 'api_formations_categories', methods: ['GET'], priority: 10)]
    public function categories(#[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return new JsonResponse($this->formations->categories($this->estEtudiant($utilisateur)));
    }

    #[Route('/formations/{id}', name: 'api_formations_detail', methods: ['GET'])]
    public function detail(string $id, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        $objectId = Bson::objectId($id) ?? throw new NotFoundHttpException('Formation introuvable.');
        $formation = $this->formations->detail($objectId, $this->estEtudiant($utilisateur), $utilisateur->getProfilObjectId())
            ?? throw new NotFoundHttpException('Formation introuvable.');

        return new JsonResponse($formation);
    }

    #[Route('/formations', name: 'api_formations_creer', methods: ['POST'])]
    #[IsGranted('ROLE_ADMIN')]
    public function creer(#[MapRequestPayload] FormationDonnees $donnees): JsonResponse
    {
        $id = $this->formations->creer($this->validerFormateur($donnees));

        return new JsonResponse($this->formations->detail($id), 201, ['Location' => '/api/formations/'.$id]);
    }

    #[Route('/formations/{id}', name: 'api_formations_modifier', methods: ['PUT'])]
    #[IsGranted('ROLE_ADMIN')]
    public function modifier(string $id, #[MapRequestPayload] FormationDonnees $donnees): JsonResponse
    {
        $objectId = Bson::objectId($id) ?? throw new NotFoundHttpException('Formation introuvable.');
        if (!$this->formations->modifier($objectId, $this->validerFormateur($donnees))) {
            throw new NotFoundHttpException('Formation introuvable.');
        }

        return new JsonResponse($this->formations->detail($objectId) ?? throw new NotFoundHttpException('Formation introuvable.'));
    }

    #[Route('/formateur/formations', name: 'api_formateur_formations', methods: ['GET'])]
    #[IsGranted('ROLE_FORMATEUR')]
    public function mesFormations(#[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        $id = $utilisateur->getProfilObjectId() ?? throw new AccessDeniedException();

        return new JsonResponse(['items' => $this->formations->pourFormateur($id)]);
    }

    private function estEtudiant(Utilisateur $utilisateur): bool
    {
        return !$utilisateur->estAdmin() && in_array('ROLE_ETUDIANT', $utilisateur->getRoles(), true);
    }

    private function validerFormateur(FormationDonnees $donnees): array
    {
        $document = $donnees->document();
        if ($this->formateurs->trouver($document['formateurId']) === null) {
            throw new UnprocessableEntityHttpException('Le formateur sélectionné est introuvable.');
        }

        return $document;
    }
}
