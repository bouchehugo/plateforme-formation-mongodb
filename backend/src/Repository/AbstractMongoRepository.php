<?php

namespace App\Repository;

use App\Util\Bson;
use App\Util\ListeMongo;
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

    public function trouver(ObjectId $id): ?array
    {
        $document = $this->collection->findOne(['_id' => $id], Bson::EN_TABLEAU);

        return $document === null ? null : self::document($document);
    }

    protected function paginer(array $filtre, array $tri, ListeMongo $liste): array
    {
        $documents = $this->collection->find($filtre, Bson::EN_TABLEAU + [
            'sort' => $tri,
            'skip' => $liste->decalage(),
            'limit' => $liste->parPage,
        ])->toArray();

        return $liste->reponse(array_map(self::document(...), $documents), $this->collection->countDocuments($filtre));
    }

    protected function paginerAggregation(array $pipeline, array $tri, ListeMongo $liste, array $suite = []): array
    {
        $resultat = $this->collection->aggregate([...$pipeline, ['$facet' => [
            'items' => [
                ['$sort' => $tri],
                ['$skip' => $liste->decalage()],
                ['$limit' => $liste->parPage],
                ...$suite,
            ],
            'comptage' => [['$count' => 'total']],
        ]]], Bson::EN_TABLEAU)->toArray()[0];

        return $liste->reponse(
            array_map(self::document(...), $resultat['items']),
            $resultat['comptage'][0]['total'] ?? 0,
        );
    }

    protected static function document(array $document): array
    {
        if (isset($document['_id'])) {
            $document['id'] = (string) $document['_id'];
        }

        return Bson::versJson($document);
    }

    /**
     * Convertit un id reçu dans l'URL en ObjectId, ou renvoie null s'il est invalide
     * (évite une exception MongoDB quand quelqu'un envoie un id bidon).
     */
    protected function toObjectId(string $id): ?ObjectId
    {
        return preg_match('/^[a-f0-9]{24}$/i', $id) ? new ObjectId($id) : null;
    }
}
