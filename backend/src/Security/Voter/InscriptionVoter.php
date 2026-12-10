<?php

namespace App\Security\Voter;

use App\Security\Utilisateur;
use MongoDB\BSON\UTCDateTime;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * Qui a le droit de faire quoi sur UNE inscription (et sa note).
 * Utilisation dans un contrôleur : $this->securite->isGranted(InscriptionVoter::NOTER, $acces)
 *
 * Règles du cahier des charges :
 *  - RG05 : un étudiant ne voit que SES notes ; un formateur ne note que les inscrits ACTIFS de SES formations.
 *  - RG08 : l'étudiant annule lui-même jusqu'à la date de début ; après, seul l'administrateur intervient.
 *
 * Le sujet ($acces) contient l'inscription ET sa formation, car il faut le formateurId de la formation.
 *
 * @extends Voter<string, InscriptionAcces>
 */
final class InscriptionVoter extends Voter
{
    public const VOIR = 'INSCRIPTION_VOIR';
    public const NOTER = 'INSCRIPTION_NOTER';
    public const ANNULER = 'INSCRIPTION_ANNULER';

    protected function supports(string $attribute, mixed $subject): bool
    {
        return in_array($attribute, [self::VOIR, self::NOTER, self::ANNULER], true)
            && $subject instanceof InscriptionAcces;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token): bool
    {
        $utilisateur = $token->getUser();
        if (!$utilisateur instanceof Utilisateur) {
            return false;
        }

        $profil = $utilisateur->getProfilId();
        $estEtudiantConcerne = $utilisateur->getTypeProfil() === 'etudiant'
            && $profil === (string) $subject->inscription['etudiantId'];
        $estFormateurResponsable = $utilisateur->getTypeProfil() === 'formateur'
            && $profil === (string) $subject->formation['formateurId'];
        $estActive = ($subject->inscription['statut'] ?? null) === 'active';

        return match ($attribute) {
            self::VOIR => $utilisateur->estAdmin() || $estEtudiantConcerne || $estFormateurResponsable,

            self::NOTER => $estFormateurResponsable && $estActive,

            // Le statut (déjà annulée ?) est vérifié ensuite par InscriptionService, qui répond 409 avec un message clair.
            self::ANNULER => $utilisateur->estAdmin()
                || ($estEtudiantConcerne && self::avantDebut($subject->formation['dateDebut'] ?? null)),

            default => false,
        };
    }

    private static function avantDebut(mixed $dateDebut): bool
    {
        return $dateDebut instanceof UTCDateTime && $dateDebut->toDateTime() > new \DateTimeImmutable();
    }
}
