<?php

namespace App\Controller;

use App\Dto\ChangementStatut;
use App\Dto\CreationCompte;
use App\Security\Utilisateur;
use App\Service\CompteService;
use App\Util\Bson;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Gestion des comptes par l'administrateur (F02 / UC02 du cahier des charges).
 * #[IsGranted('ROLE_ADMIN')] sur la classe : toutes les routes ici sont réservées à l'admin.
 * Un formateur ou un étudiant connecté reçoit 403, une personne non connectée 401.
 *
 * Les erreurs de règle de gestion (RegleMetierException) sont transformées en JSON
 * par App\EventListener\ApiExceptionListener.
 */
#[Route('/api/utilisateurs')]
#[IsGranted('ROLE_ADMIN')]
final class UtilisateurController
{
    public function __construct(private readonly CompteService $comptes)
    {
    }

    /**
     * GET /api/utilisateurs?role=ROLE_ETUDIANT&statut=actif&q=dupont&page=1&parPage=20
     */
    #[Route('', name: 'api_utilisateurs_lister', methods: ['GET'])]
    public function lister(Request $requete): JsonResponse
    {
        $role = $requete->query->get('role');
        $statut = $requete->query->get('statut');
        if ($role !== null && !in_array($role, CreationCompte::ROLES, true)) {
            throw new UnprocessableEntityHttpException('Rôle inconnu : ROLE_ADMIN, ROLE_FORMATEUR ou ROLE_ETUDIANT.');
        }
        if ($statut !== null && !in_array($statut, ['actif', 'inactif'], true)) {
            throw new UnprocessableEntityHttpException('Statut inconnu : actif ou inactif.');
        }

        $page = max(1, $requete->query->getInt('page', 1));
        $parPage = min(100, max(1, $requete->query->getInt('parPage', 20)));

        return new JsonResponse($this->comptes->lister($role, $statut, $requete->query->get('q'), $page, $parPage));
    }

    /**
     * POST /api/utilisateurs
     * Body : {"email", "password", "role", et pour un nouveau profil : "nom", "prenom", "niveau" (étudiant) ou "specialite" (formateur)}
     * 201 : compte créé ; 409 : email déjà utilisé ; 422 : données invalides.
     */
    #[Route('', name: 'api_utilisateurs_creer', methods: ['POST'])]
    public function creer(#[MapRequestPayload] CreationCompte $donnees): JsonResponse
    {
        return new JsonResponse($this->comptes->creer($donnees), 201);
    }

    /** PATCH /api/utilisateurs/{id}/statut, body {"statut": "inactif"} : désactiver ou réactiver un compte. */
    #[Route('/{id}/statut', name: 'api_utilisateurs_statut', methods: ['PATCH'])]
    public function changerStatut(
        string $id,
        #[MapRequestPayload] ChangementStatut $donnees,
        #[CurrentUser] Utilisateur $admin,
    ): JsonResponse {
        return new JsonResponse($this->comptes->changerStatut($this->id($id), $donnees->statut, $admin));
    }

    /** DELETE /api/utilisateurs/{id} : supprime le compte de connexion (le profil métier est conservé). */
    #[Route('/{id}', name: 'api_utilisateurs_supprimer', methods: ['DELETE'])]
    public function supprimer(string $id, #[CurrentUser] Utilisateur $admin): JsonResponse
    {
        $this->comptes->supprimer($this->id($id), $admin);

        return new JsonResponse(null, 204);
    }

    private function id(string $id): \MongoDB\BSON\ObjectId
    {
        return Bson::objectId($id) ?? throw new NotFoundHttpException('Compte introuvable.');
    }
}
