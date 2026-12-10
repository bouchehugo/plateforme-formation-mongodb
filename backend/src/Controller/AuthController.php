<?php

namespace App\Controller;

use App\Repository\AdministrateurRepository;
use App\Repository\EtudiantRepository;
use App\Repository\FormateurRepository;
use App\Security\Utilisateur;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * La connexion elle-même (POST /api/login) n'a pas de méthode ici :
 * elle est gérée par le firewall "login" de config/packages/security.yaml (json_login + Lexik JWT).
 *
 * La déconnexion se fait côté front en supprimant le jeton : un JWT n'est pas stocké sur le serveur,
 * il expire tout seul au bout de token_ttl (1 heure).
 */
final class AuthController
{
    /**
     * POST /api/login avec un body JSON valide : le firewall "login" répond lui-même (jeton ou 401)
     * et cette méthode n'est jamais appelée.
     * Elle ne sert que si le body n'est pas du JSON avec email et password : on répond 400 clairement
     * au lieu d'une erreur 404 incompréhensible.
     */
    #[Route('/api/login', name: 'api_login', methods: ['POST'])]
    public function loginSansJson(): JsonResponse
    {
        return new JsonResponse([
            'code' => 400,
            'message' => 'Envoyez un body JSON : {"email": "...", "password": "..."} avec l\'en-tête Content-Type: application/json.',
        ], 400);
    }

    /** Renvoie l'utilisateur connecté : le front l'appelle pour connaître son rôle et son profil. */
    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    public function me(
        #[CurrentUser] Utilisateur $utilisateur,
        AdministrateurRepository $administrateurs,
        FormateurRepository $formateurs,
        EtudiantRepository $etudiants,
    ): JsonResponse {
        $profils = match ($utilisateur->getTypeProfil()) {
            'admin' => $administrateurs,
            'formateur' => $formateurs,
            'etudiant' => $etudiants,
            default => null,
        };
        $id = $utilisateur->getProfilObjectId();
        $profil = $id === null ? null : $profils?->trouver($id);

        return new JsonResponse([
            'id' => $utilisateur->getId(),
            'email' => $utilisateur->getEmail(),
            'roles' => $utilisateur->getRoles(),
            'typeProfil' => $utilisateur->getTypeProfil(),
            'profilId' => $utilisateur->getProfilId(),
            'nom' => $profil['nom'] ?? null,
            'prenom' => $profil['prenom'] ?? null,
        ]);
    }
}
