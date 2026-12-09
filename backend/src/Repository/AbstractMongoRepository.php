<?php

namespace App\Repository;

use MongoDB\BSON\ObjectId;
use MongoDB\Collection;
use MongoDB\Database;

/**
 * Base commune des repositories MongoDB.
 *
 * Chaque repository (EtudiantRepository, FormationRepository...) hérite de cette
 * classe et indique le nom de sa collection. Les requêtes MongoDB (find, insertOne,
 * updateMany, aggregate...) s'écrivent ensuite directement sur $this->collection,
 * pour pouvoir les montrer telles quelles au jury.
 */
abstract class AbstractMongoRepository
{
    protected Collection $collection;

    public function __construct(protected Database $db)
    {
        $this->collection = $db->selectCollection($this->getCollectionName());
    }

    abstract protected function getCollectionName(): string;

    /**
     * Convertit un id reçu dans l'URL en ObjectId, ou renvoie null s'il est invalide
     * (évite une exception MongoDB quand quelqu'un envoie un id bidon).
     */
    protected function toObjectId(string $id): ?ObjectId
    {
        return preg_match('/^[a-f0-9]{24}$/i', $id) ? new ObjectId($id) : null;
    }
}
