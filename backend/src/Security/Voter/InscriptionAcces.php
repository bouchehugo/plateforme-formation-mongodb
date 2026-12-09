<?php

namespace App\Security\Voter;

/**
 * Ce qu'on donne à InscriptionVoter : l'inscription et la formation concernée
 * (documents MongoDB sous forme de tableaux).
 */
final class InscriptionAcces
{
    public function __construct(
        public readonly array $inscription,
        public readonly array $formation,
    ) {
    }
}
