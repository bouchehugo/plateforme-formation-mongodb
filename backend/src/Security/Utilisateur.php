<?php

namespace App\Security;

use MongoDB\BSON\ObjectId;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * Utilisateur connecté, construit à partir d'un document de la collection "utilisateurs".
 *
 * Modèle (voir docs/modele-donnees.md) :
 *   email, passwordHash (bcrypt), roles (ex. ["ROLE_ADMIN"]), statut ("actif" | "inactif"),
 *   typeProfil ("admin" | "formateur" | "etudiant"), profilId (ObjectId du profil lié).
 */
final class Utilisateur implements UserInterface, PasswordAuthenticatedUserInterface
{
    /**
     * @param list<string> $roles
     */
    public function __construct(
        private readonly string $id,
        private readonly string $email,
        private readonly string $passwordHash,
        private readonly array $roles,
        private readonly string $typeProfil,
        private readonly ?string $profilId = null,
    ) {
    }

    public static function depuisDocument(array $doc): self
    {
        return new self(
            (string) $doc['_id'],
            (string) $doc['email'],
            (string) $doc['passwordHash'],
            array_values(array_map('strval', (array) ($doc['roles'] ?? []))),
            (string) ($doc['typeProfil'] ?? ''),
            isset($doc['profilId']) ? (string) $doc['profilId'] : null,
        );
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    /** "admin", "formateur" ou "etudiant". */
    public function getTypeProfil(): string
    {
        return $this->typeProfil;
    }

    /** _id du document lié dans administrateurs, formateurs ou etudiants. */
    public function getProfilId(): ?string
    {
        return $this->profilId;
    }

    /** Même chose, en ObjectId, pour comparer avec les références stockées en base (etudiantId, formateurId...). */
    public function getProfilObjectId(): ?ObjectId
    {
        return $this->profilId !== null ? new ObjectId($this->profilId) : null;
    }

    public function estAdmin(): bool
    {
        return in_array('ROLE_ADMIN', $this->roles, true);
    }

    public function getUserIdentifier(): string
    {
        return $this->email;
    }

    /** Les rôles sont stockés tels quels en base : ROLE_ADMIN, ROLE_FORMATEUR ou ROLE_ETUDIANT. */
    public function getRoles(): array
    {
        return $this->roles;
    }

    public function getPassword(): string
    {
        return $this->passwordHash;
    }

    public function eraseCredentials(): void
    {
        // Rien à effacer : on ne garde jamais le mot de passe en clair dans l'objet.
    }
}
