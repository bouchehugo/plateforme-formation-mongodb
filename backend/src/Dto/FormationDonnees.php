<?php

namespace App\Dto;

use App\Repository\FormationRepository;
use MongoDB\BSON\Decimal128;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class FormationDonnees
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 150)]
        public string $titre,
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 2000)]
        public string $description,
        #[Assert\NotBlank(normalizer: 'trim'), Assert\Length(max: 80)]
        public string $categorie,
        #[Assert\Range(min: 0, max: 999_999_999_999_999)]
        public float $prix,
        #[Assert\Positive]
        public int $dureeHeures,
        #[Assert\Positive]
        public int $capaciteMax,
        #[Assert\Regex('/^[a-f0-9]{24}$/iD')]
        public string $formateurId,
        #[Assert\NotBlank, Assert\Date]
        public string $dateDebut,
        #[Assert\NotBlank, Assert\Date, Assert\GreaterThanOrEqual(propertyPath: 'dateDebut', message: 'La date de fin doit être postérieure ou égale à la date de début.')]
        public string $dateFin,
        #[Assert\Choice(choices: FormationRepository::STATUTS)]
        public string $statut,
    ) {
    }

    public function document(): array
    {
        $utc = new \DateTimeZone('UTC');

        return [
            'titre' => trim($this->titre),
            'description' => trim($this->description),
            'categorie' => trim($this->categorie),
            'prix' => new Decimal128((string) $this->prix),
            'dureeHeures' => $this->dureeHeures,
            'capaciteMax' => $this->capaciteMax,
            'formateurId' => new ObjectId($this->formateurId),
            'dateDebut' => new UTCDateTime(new \DateTimeImmutable($this->dateDebut, $utc)),
            'dateFin' => new UTCDateTime(new \DateTimeImmutable($this->dateFin, $utc)),
            'statut' => $this->statut,
        ];
    }
}
