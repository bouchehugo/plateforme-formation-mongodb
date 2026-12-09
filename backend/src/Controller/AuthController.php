<?php

namespace App\Controller;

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
    /** Renvoie l'utilisateur connecté : le front l'appelle pour connaître son rôle et son profil. */
    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    public function me(#[CurrentUser] Utilisateur $utilisateur): JsonResponse
    {
        return new JsonResponse([
            'id' => $utilisateur->getId(),
            'email' => $utilisateur->getEmail(),
            'roles' => $utilisateur->getRoles(),
            'typeProfil' => $utilisateur->getTypeProfil(),
            'profilId' => $utilisateur->getProfilId(),
        ]);
    }
}
