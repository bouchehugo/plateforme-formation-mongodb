<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

/**
 * Données attendues par POST /api/utilisateurs (création d'un compte par l'administrateur).
 *
 * #[MapRequestPayload] remplit cet objet à partir du JSON reçu, puis le composant Validator
 * applique les contraintes ci-dessous. Les propriétés sont typées "string" : si quelqu'un envoie
 * un objet ou un tableau (ex. {"email": {"$ne": ""}}), la requête est refusée avant d'arriver à MongoDB.
 */
final class CreationCompte
{
    public const ROLES = ['ROLE_ADMIN', 'ROLE_FORMATEUR', 'ROLE_ETUDIANT'];
    public const NIVEAUX = ['L1', 'L2', 'L3', 'M1', 'M2'];

    public function __construct(
        #[Assert\NotBlank(message: "L'email est obligatoire.")]
        #[Assert\Email(message: "L'email n'est pas valide.")]
        #[Assert\Length(max: 180)]
        public readonly string $email = '',

        // 72 = limite de bcrypt : au-delà, les caractères en trop seraient ignorés.
        #[Assert\NotBlank(message: 'Le mot de passe est obligatoire.')]
        #[Assert\Length(min: 8, max: 72, minMessage: 'Le mot de passe doit contenir au moins {{ limit }} caractères.')]
        public readonly string $password = '',

        #[Assert\NotBlank(message: 'Le rôle est obligatoire.')]
        #[Assert\Choice(choices: self::ROLES, message: 'Rôle inconnu : ROLE_ADMIN, ROLE_FORMATEUR ou ROLE_ETUDIANT.')]
        public readonly string $role = '',

        #[Assert\Length(max: 100)]
        public readonly ?string $nom = null,

        #[Assert\Length(max: 100)]
        public readonly ?string $prenom = null,

        #[Assert\Choice(choices: self::NIVEAUX, message: 'Niveau inconnu : L1, L2, L3, M1 ou M2.')]
        public readonly ?string $niveau = null,

        #[Assert\Length(max: 100)]
        public readonly ?string $specialite = null,
    ) {
    }

    /**
     * Champs du profil : obligatoires seulement si le profil n'existe pas encore.
     * (Si un étudiant ou un formateur existe déjà avec cet email, on lui crée juste son compte.)
     * Cette vérification-là se fait dans CompteService, qui sait si le profil existe ;
     * ici on vérifie seulement la cohérence entre le rôle et les champs fournis.
     */
    #[Assert\Callback]
    public function verifierCoherence(ExecutionContextInterface $context): void
    {
        if ($this->niveau !== null && $this->role !== 'ROLE_ETUDIANT') {
            $context->buildViolation('Le niveau ne concerne que les étudiants.')->atPath('niveau')->addViolation();
        }
        if ($this->specialite !== null && $this->role !== 'ROLE_FORMATEUR') {
            $context->buildViolation('La spécialité ne concerne que les formateurs.')->atPath('specialite')->addViolation();
        }
    }
}
