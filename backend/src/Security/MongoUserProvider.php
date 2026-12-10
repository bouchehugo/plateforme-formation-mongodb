<?php

namespace App\Security;

use App\Repository\UtilisateurRepository;
use Symfony\Component\Security\Core\Exception\UnsupportedUserException;
use Symfony\Component\Security\Core\Exception\UserNotFoundException;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Security\Core\User\UserProviderInterface;

/**
 * Explique à Symfony comment retrouver un utilisateur dans MongoDB.
 * Le projet n'utilise pas Doctrine, donc ce provider est écrit à la main.
 *
 * Il sert à deux moments :
 *  - à la connexion (POST /api/login) pour charger le compte avant de vérifier le mot de passe ;
 *  - à chaque requête avec un JWT, pour recharger l'utilisateur dont l'email est dans le jeton
 *    (un compte passé en "inactif" est donc bloqué même si son jeton n'a pas encore expiré).
 *
 * @implements UserProviderInterface<Utilisateur>
 */
final class MongoUserProvider implements UserProviderInterface
{
    public function __construct(private readonly UtilisateurRepository $utilisateurs)
    {
    }

    public function loadUserByIdentifier(string $identifier): UserInterface
    {
        $doc = $this->utilisateurs->findOneByEmail($identifier);

        // Compte inconnu ou inactif : même erreur dans les deux cas,
        // pour ne pas révéler quels emails existent.
        if ($doc === null || ($doc['statut'] ?? null) !== 'actif') {
            $e = new UserNotFoundException();
            $e->setUserIdentifier($identifier);
            throw $e;
        }

        return Utilisateur::depuisDocument($doc);
    }

    public function refreshUser(UserInterface $user): UserInterface
    {
        if (!$user instanceof Utilisateur) {
            throw new UnsupportedUserException();
        }

        return $this->loadUserByIdentifier($user->getUserIdentifier());
    }

    public function supportsClass(string $class): bool
    {
        return $class === Utilisateur::class;
    }
}
