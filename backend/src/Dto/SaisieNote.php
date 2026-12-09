<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Body de PUT /api/inscriptions/{id}/note : {"note": 15.5}
 * RG04 : note décimale entre 0 et 20 inclus (test T05 : -1 et 21 refusés, 0 et 20 acceptés).
 * Le type float refuse aussi un texte ou un objet envoyé à la place d'un nombre.
 */
final class SaisieNote
{
    public function __construct(
        #[Assert\NotNull(message: 'La note est obligatoire.')]
        #[Assert\Range(notInRangeMessage: 'La note doit être comprise entre {{ min }} et {{ max }}.', min: 0, max: 20)]
        public readonly ?float $note = null,
    ) {
    }
}
