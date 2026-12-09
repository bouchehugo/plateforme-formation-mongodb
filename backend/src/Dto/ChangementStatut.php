<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** Body de PATCH /api/utilisateurs/{id}/statut : {"statut": "actif"} ou {"statut": "inactif"}. */
final class ChangementStatut
{
    public function __construct(
        #[Assert\NotBlank(message: 'Le statut est obligatoire.')]
        #[Assert\Choice(choices: ['actif', 'inactif'], message: 'Statut inconnu : actif ou inactif.')]
        public readonly string $statut = '',
    ) {
    }
}
