<?php

namespace App\Service;

use App\Dto\CreationCompte;
use App\Exception\RegleMetierException;
use App\Security\Utilisateur;
use App\Util\Bson;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Collection;
use MongoDB\Database;
use MongoDB\Driver\Exception\BulkWriteException;
use MongoDB\Operation\FindOneAndUpdate;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * Gestion des comptes de connexion (exigence F02 du cahier des charges, cas d'utilisation UC02).
 *
 * Un compte (collection "utilisateurs") est toujours relié à un profil métier
 * (administrateurs, formateurs ou etudiants) par son champ profilId.
 */
final class CompteService
{
    /** Rôle => [collection du profil, valeur de typeProfil]. */
    private const PROFILS = [
        'ROLE_ADMIN' => ['administrateurs', 'admin'],
        'ROLE_FORMATEUR' => ['formateurs', 'formateur'],
        'ROLE_ETUDIANT' => ['etudiants', 'etudiant'],
    ];

    private const EN_TABLEAU = Bson::EN_TABLEAU;

    public function __construct(
        private readonly Database $db,
        private readonly PasswordHasherFactoryInterface $hashers,
    ) {
    }

    /**
     * Crée le compte de connexion, et le profil s'il n'existe pas encore.
     *
     * Cas 1 : un profil existe déjà avec cet email (ex. un des 100 étudiants du jeu de données)
     *         et n'a pas encore de compte : on crée seulement le compte et on le relie au profil.
     * Cas 2 : aucun profil : on crée le profil (nom, prénom, niveau ou spécialité obligatoires), puis le compte.
     *
     * @return array{id: string, email: string, roles: list<string>, typeProfil: string, profilId: string, profilCree: bool}
     */
    public function creer(CreationCompte $donnees): array
    {
        [$nomCollection, $typeProfil] = self::PROFILS[$donnees->role];
        $profils = $this->db->selectCollection($nomCollection);
        $utilisateurs = $this->db->selectCollection('utilisateurs');

        // RG01 : l'email est normalisé en minuscules avant tout contrôle.
        $email = mb_strtolower(trim($donnees->email));

        if ($utilisateurs->findOne(['email' => $email]) !== null) {
            throw new RegleMetierException('Un compte existe déjà avec cet email.');
        }

        $profil = $profils->findOne(['email' => $email], self::EN_TABLEAU);
        $profilCree = false;

        if ($profil !== null) {
            if ($utilisateurs->findOne(['profilId' => $profil['_id']]) !== null) {
                throw new RegleMetierException('Ce profil possède déjà un compte.');
            }
            $profilId = $profil['_id'];
        } else {
            $profilId = $this->creerProfil($profils, $donnees, $email);
            $profilCree = true;
        }

        $compte = [
            'email' => $email,
            // Le mot de passe n'est jamais enregistré en clair : bcrypt/argon2 via le PasswordHasher de Symfony.
            'passwordHash' => $this->hashers->getPasswordHasher(Utilisateur::class)->hash($donnees->password),
            'roles' => [$donnees->role],
            'statut' => 'actif',
            'typeProfil' => $typeProfil,
            'profilId' => $profilId,
            'createdAt' => new UTCDateTime(),
        ];

        try {
            $id = $utilisateurs->insertOne($compte)->getInsertedId();
        } catch (BulkWriteException $e) {
            // Pas de transaction sur un serveur MongoDB autonome : si le compte échoue,
            // on supprime le profil qu'on vient de créer pour ne pas laisser de profil orphelin.
            if ($profilCree) {
                $profils->deleteOne(['_id' => $profilId]);
            }
            if (self::estDoublon($e)) {
                // Deux créations simultanées avec le même email : l'index unique a tranché.
                throw new RegleMetierException('Un compte existe déjà avec cet email.');
            }
            throw $e;
        }

        return [
            'id' => (string) $id,
            'email' => $email,
            'roles' => [$donnees->role],
            'typeProfil' => $typeProfil,
            'profilId' => (string) $profilId,
            'profilCree' => $profilCree,
        ];
    }

    /**
     * Liste des comptes avec filtres facultatifs (rôle, statut, recherche dans l'email) et pagination.
     * Le passwordHash n'est jamais renvoyé ($project).
     *
     * @return array{total: int, page: int, parPage: int, comptes: list<array>}
     */
    public function lister(?string $role, ?string $statut, ?string $recherche, int $page, int $parPage): array
    {
        $filtre = [];
        if ($role !== null) {
            $filtre['roles'] = $role;
        }
        if ($statut !== null) {
            $filtre['statut'] = $statut;
        }
        if ($recherche !== null && $recherche !== '') {
            // preg_quote : les caractères spéciaux tapés par l'utilisateur sont pris littéralement
            // (sinon une saisie comme ".*" ou "(a+)+" pourrait rendre la recherche abusive).
            $filtre['email'] = ['$regex' => preg_quote(mb_substr($recherche, 0, 50), '/'), '$options' => 'i'];
        }

        $utilisateurs = $this->db->selectCollection('utilisateurs');
        $comptes = $utilisateurs->find($filtre, Bson::EN_TABLEAU + [
            'projection' => ['passwordHash' => 0],
            'sort' => ['email' => 1],
            'skip' => ($page - 1) * $parPage,
            'limit' => $parPage,
        ])->toArray();

        return [
            'total' => $utilisateurs->countDocuments($filtre),
            'page' => $page,
            'parPage' => $parPage,
            'comptes' => Bson::versJson($comptes),
        ];
    }

    /** Activation / désactivation (F02). Un compte inactif ne peut plus se connecter, et son jeton en cours est refusé. */
    public function changerStatut(ObjectId $id, string $statut, Utilisateur $admin): array
    {
        if ((string) $id === $admin->getId()) {
            throw new RegleMetierException('Vous ne pouvez pas changer le statut de votre propre compte.');
        }

        $utilisateurs = $this->db->selectCollection('utilisateurs');
        $compte = $utilisateurs->findOneAndUpdate(
            ['_id' => $id],
            ['$set' => ['statut' => $statut]],
            Bson::EN_TABLEAU + ['projection' => ['passwordHash' => 0], 'returnDocument' => FindOneAndUpdate::RETURN_DOCUMENT_AFTER],
        );
        if ($compte === null) {
            throw new RegleMetierException('Compte introuvable.', 404);
        }

        return Bson::versJson($compte);
    }

    /**
     * Suppression contrôlée d'un compte (F02) : on supprime le compte de connexion seulement.
     * Le profil (étudiant, formateur) et son historique restent : ils se suppriment avec leurs propres règles.
     */
    public function supprimer(ObjectId $id, Utilisateur $admin): void
    {
        if ((string) $id === $admin->getId()) {
            throw new RegleMetierException('Vous ne pouvez pas supprimer votre propre compte.');
        }

        $utilisateurs = $this->db->selectCollection('utilisateurs');
        $compte = $utilisateurs->findOne(['_id' => $id], Bson::EN_TABLEAU);
        if ($compte === null) {
            throw new RegleMetierException('Compte introuvable.', 404);
        }

        // On garde toujours au moins un administrateur actif, sinon plus personne ne peut gérer la plateforme.
        if (in_array('ROLE_ADMIN', $compte['roles'] ?? [], true)
            && $utilisateurs->countDocuments(['roles' => 'ROLE_ADMIN', 'statut' => 'actif', '_id' => ['$ne' => $id]]) === 0) {
            throw new RegleMetierException('Impossible de supprimer le dernier administrateur actif.');
        }

        $utilisateurs->deleteOne(['_id' => $id]);
    }

    private function creerProfil(Collection $profils, CreationCompte $donnees, string $email): ObjectId
    {
        $nom = trim((string) $donnees->nom);
        $prenom = trim((string) $donnees->prenom);

        $manquants = [];
        if ($nom === '') {
            $manquants[] = 'nom';
        }
        if ($prenom === '') {
            $manquants[] = 'prenom';
        }
        if ($donnees->role === 'ROLE_ETUDIANT' && $donnees->niveau === null) {
            $manquants[] = 'niveau';
        }
        if ($donnees->role === 'ROLE_FORMATEUR' && trim((string) $donnees->specialite) === '') {
            $manquants[] = 'specialite';
        }
        if ($manquants !== []) {
            // Libellés lisibles pour l'utilisateur (pas les noms techniques des champs).
            $libelles = ['nom' => 'nom', 'prenom' => 'prénom', 'niveau' => 'niveau', 'specialite' => 'spécialité'];
            throw new RegleMetierException(
                'Aucune fiche n\'existe encore avec cet email : renseignez aussi '
                . implode(', ', array_map(static fn (string $champ): string => $libelles[$champ], $manquants)) . '.',
                422,
            );
        }

        $profil = ['nom' => $nom, 'prenom' => $prenom, 'email' => $email, 'statut' => 'actif', 'createdAt' => new UTCDateTime()];
        if ($donnees->role === 'ROLE_ETUDIANT') {
            $profil['niveau'] = $donnees->niveau;
        }
        if ($donnees->role === 'ROLE_FORMATEUR') {
            $profil['specialite'] = trim((string) $donnees->specialite);
        }

        try {
            return $profils->insertOne($profil)->getInsertedId();
        } catch (BulkWriteException $e) {
            if (self::estDoublon($e)) {
                throw new RegleMetierException('Un profil existe déjà avec cet email.');
            }
            throw $e;
        }
    }

    /** Code 11000 = violation d'un index unique MongoDB (ici : email déjà présent). */
    private static function estDoublon(BulkWriteException $e): bool
    {
        foreach ($e->getWriteResult()->getWriteErrors() as $erreur) {
            if ($erreur->getCode() === 11000) {
                return true;
            }
        }

        return $e->getCode() === 11000;
    }
}
