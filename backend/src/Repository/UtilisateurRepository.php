<?php

namespace App\Repository;

/**
 * Requêtes sur la collection "utilisateurs" (comptes de connexion).
 */
final class UtilisateurRepository extends AbstractMongoRepository
{
    protected function getCollectionName(): string
    {
        return 'utilisateurs';
    }

    /**
     * findOne() par email. Renvoie le document sous forme de tableau PHP, ou null.
     * L'email est mis en minuscules : "Admin@Example.test" et "admin@example.test" sont le même compte.
     * On cherche avec une chaîne (string), jamais avec un tableau venu de la requête : pas d'injection NoSQL.
     */
    public function findOneByEmail(string $email): ?array
    {
        return $this->collection->findOne(
            ['email' => mb_strtolower(trim($email))],
            ['typeMap' => ['root' => 'array', 'document' => 'array', 'array' => 'array']],
        );
    }
}
