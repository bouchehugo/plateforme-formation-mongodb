<?php

namespace App\Repository;

use App\Exception\RegleMetierException;
use App\Util\Bson;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Driver\Exception\BulkWriteException;
use MongoDB\Driver\Exception\RuntimeException;
use MongoDB\Operation\FindOneAndUpdate;

abstract class ProfilRepository extends AbstractMongoRepository
{
    private function normaliser(array $profil): array
    {
        $profil = array_map('trim', $profil);
        $profil['email'] = mb_strtolower($profil['email']);

        return $profil;
    }

    public function creer(array $profil): array
    {
        $profil = $this->normaliser($profil) + ['createdAt' => new UTCDateTime()];

        try {
            $profil['_id'] = $this->collection->insertOne($profil)->getInsertedId();
        } catch (RuntimeException $exception) {
            $this->gererErreurEcriture($exception);
        }

        return self::document($profil);
    }

    public function modifier(ObjectId $id, array $profil): ?array
    {
        try {
            $document = $this->collection->findOneAndUpdate(
                ['_id' => $id],
                ['$set' => $this->normaliser($profil)],
                Bson::EN_TABLEAU + ['returnDocument' => FindOneAndUpdate::RETURN_DOCUMENT_AFTER],
            );
        } catch (RuntimeException $exception) {
            $this->gererErreurEcriture($exception);
        }

        return $document === null ? null : self::document($document);
    }

    private function gererErreurEcriture(RuntimeException $exception): never
    {
        if ($exception->getCode() === 11000) {
            throw new RegleMetierException('Un profil existe déjà avec cet email.');
        }
        $erreurs = $exception instanceof BulkWriteException ? $exception->getWriteResult()->getWriteErrors() : [];
        foreach ($erreurs as $erreur) {
            if ($erreur->getCode() === 11000) {
                throw new RegleMetierException('Un profil existe déjà avec cet email.');
            }
        }

        throw $exception;
    }
}
