<?php

namespace App\Controller;

use App\Security\Utilisateur;
use App\Service\NoteService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * GET /api/notes/moi : notes et moyenne générale de l'étudiant connecté (F09, UC12).
 * RG05 : l'id de l'étudiant vient du jeton (profilId), jamais de l'URL : impossible de demander les notes d'un autre.
 */
final class NoteController
{
    public function __construct(private readonly NoteService $notes)
    {
    }

    #[Route('/api/notes/moi', name: 'api_notes_moi', methods: ['GET'])]
    #[IsGranted('ROLE_ETUDIANT')]
    public function mesNotes(#[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return new JsonResponse($this->notes->notesEtudiant($utilisateur->getProfilObjectId()));
    }
}
