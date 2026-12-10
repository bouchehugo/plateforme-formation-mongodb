<?php

namespace App\Security\Voter;

use App\Security\Utilisateur;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * Droits sur une formation (cas d'utilisation UC10 du cahier des charges) :
 * voir la liste des inscrits et leurs notes = l'administrateur, ou le formateur RESPONSABLE de cette formation.
 * Un autre formateur reçoit 403, même s'il est connecté.
 *
 * Le sujet est le document formation (tableau) : on lit son champ formateurId.
 *
 * @extends Voter<string, array>
 */
final class FormationVoter extends Voter
{
    public const VOIR_INSCRITS = 'FORMATION_VOIR_INSCRITS';

    protected function supports(string $attribute, mixed $subject): bool
    {
        return $attribute === self::VOIR_INSCRITS && is_array($subject) && isset($subject['formateurId']);
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token): bool
    {
        $utilisateur = $token->getUser();
        if (!$utilisateur instanceof Utilisateur) {
            return false;
        }

        return $utilisateur->estAdmin()
            || ($utilisateur->getTypeProfil() === 'formateur'
                && $utilisateur->getProfilId() === (string) $subject['formateurId']);
    }
}
