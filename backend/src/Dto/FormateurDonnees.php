<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class FormateurDonnees
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 80)]
        public string $nom,
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 80)]
        public string $prenom,
        #[Assert\NotBlank, Assert\Email(normalizer: 'trim'), Assert\Length(max: 150)]
        public string $email,
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 100)]
        public string $specialite,
        #[Assert\Choice(choices: ['actif', 'inactif'])]
        public string $statut,
    ) {
    }
}
