<?php

namespace App\Dto;

use App\Repository\EtudiantRepository;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class EtudiantDonnees
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 80)]
        public string $nom,
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 80)]
        public string $prenom,
        #[Assert\NotBlank, Assert\Email(normalizer: 'trim'), Assert\Length(max: 150)]
        public string $email,
        #[Assert\Choice(choices: EtudiantRepository::NIVEAUX)]
        public string $niveau,
        #[Assert\Choice(choices: ['actif', 'inactif'])]
        public string $statut,
    ) {
    }
}
