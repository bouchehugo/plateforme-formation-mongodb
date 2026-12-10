<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Body de POST /api/inscriptions.
 *  - Étudiant connecté : {"formationId": "..."} (il s'inscrit lui-même ; etudiantId est ignoré).
 *  - Administrateur    : {"formationId": "...", "etudiantId": "..."} (il inscrit un étudiant).
 */
final class DemandeInscription
{
    public function __construct(
        #[Assert\NotBlank(message: 'La formation est obligatoire.')]
        #[Assert\Regex(pattern: '/^[a-f0-9]{24}$/i', message: 'Identifiant de formation invalide.')]
        public readonly string $formationId = '',

        #[Assert\Regex(pattern: '/^[a-f0-9]{24}$/i', message: "Identifiant d'étudiant invalide.")]
        public readonly ?string $etudiantId = null,
    ) {
    }
}
