<?php

namespace App\Controller;

use App\Dto\DemandeInscription;
use App\Dto\SaisieNote;
use App\Repository\InscriptionRepository;
use App\Security\Utilisateur;
use App\Security\Voter\InscriptionVoter;
use App\Service\InscriptionService;
use App\Service\NoteService;
use App\Util\Bson;
use App\Util\ListeMongo;
use MongoDB\BSON\ObjectId;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Inscriptions et notes (cahier des charges : F06, F07, F08, UC07, UC08, UC09, UC11).
 * Les règles d'accès fines (propriétaire, formateur responsable, date de début) sont dans InscriptionVoter.
 */
#[Route('/api/inscriptions')]
final class InscriptionController
{
    private const ID = '[a-fA-F0-9]{24}';

    public function __construct(
        private readonly InscriptionService $inscriptions,
        private readonly NoteService $notes,
        private readonly Security $securite,
        private readonly InscriptionRepository $repository,
    ) {
    }

    #[Route('', name: 'api_inscriptions_lister', methods: ['GET'])]
    #[IsGranted('ROLE_ADMIN')]
    public function lister(Request $request): JsonResponse
    {
        return new JsonResponse($this->repository->lister(new ListeMongo($request, 'desc')));
    }

    /**
     * POST /api/inscriptions (UC07)
     * Étudiant : {"formationId"} pour s'inscrire lui-même. Admin : {"formationId", "etudiantId"}.
     * Un formateur n'inscrit personne (403).
     */
    #[Route('', name: 'api_inscriptions_creer', methods: ['POST'])]
    public function inscrire(#[MapRequestPayload] DemandeInscription $demande, #[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        if (!$this->securite->isGranted('ROLE_ADMIN') && !$this->securite->isGranted('ROLE_ETUDIANT')) {
            throw new AccessDeniedException();
        }

        if ($utilisateur->estAdmin()) {
            $etudiantId = Bson::objectId($demande->etudiantId)
                ?? throw new UnprocessableEntityHttpException("L'administrateur doit préciser etudiantId.");
        } else {
            // Un étudiant s'inscrit toujours LUI-MÊME : on prend son profil, jamais un id envoyé dans le JSON.
            $etudiantId = $utilisateur->getProfilObjectId() ?? throw new AccessDeniedException();
        }

        return new JsonResponse($this->inscriptions->inscrire($etudiantId, new ObjectId($demande->formationId)), 201);
    }

    /** GET /api/inscriptions/moi : les inscriptions de l'étudiant connecté (UC09). */
    #[Route('/moi', name: 'api_inscriptions_moi', methods: ['GET'])]
    #[IsGranted('ROLE_ETUDIANT')]
    public function mesInscriptions(#[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return new JsonResponse($this->inscriptions->inscriptionsEtudiant($utilisateur->getProfilObjectId()));
    }

    /** GET /api/inscriptions/{id} : détail (avec la note). Admin, l'étudiant concerné ou le formateur responsable (T06). */
    #[Route('/{id}', name: 'api_inscriptions_voir', requirements: ['id' => self::ID], methods: ['GET'])]
    public function voir(string $id): JsonResponse
    {
        $acces = $this->inscriptions->charger($this->id($id));
        $this->autoriser(InscriptionVoter::VOIR, $acces);

        return new JsonResponse(Bson::versJson($acces->inscription));
    }

    /** PATCH /api/inscriptions/{id}/annulation (UC08, RG08) : l'étudiant avant la date de début, ou l'admin. */
    #[Route('/{id}/annulation', name: 'api_inscriptions_annuler', requirements: ['id' => self::ID], methods: ['PATCH'])]
    public function annuler(string $id): JsonResponse
    {
        $acces = $this->inscriptions->charger($this->id($id));
        $this->autoriser(InscriptionVoter::ANNULER, $acces);

        return new JsonResponse($this->inscriptions->annuler($acces));
    }

    /** PUT /api/inscriptions/{id}/note, body {"note": 14.5} (UC11, RG04, RG05) : formateur responsable seulement. */
    #[Route('/{id}/note', name: 'api_inscriptions_noter', requirements: ['id' => self::ID], methods: ['PUT'])]
    public function noter(string $id, #[MapRequestPayload] SaisieNote $saisie): JsonResponse
    {
        $acces = $this->inscriptions->charger($this->id($id));
        $this->autoriser(InscriptionVoter::NOTER, $acces);

        return new JsonResponse($this->notes->noter($acces, $saisie->note));
    }

    private function autoriser(string $droit, mixed $sujet): void
    {
        if (!$this->securite->isGranted($droit, $sujet)) {
            throw new AccessDeniedException();
        }
    }

    private function id(string $id): ObjectId
    {
        return Bson::objectId($id) ?? throw new NotFoundHttpException('Inscription introuvable.');
    }
}
