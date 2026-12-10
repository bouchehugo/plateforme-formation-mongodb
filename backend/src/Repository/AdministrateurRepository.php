<?php

namespace App\Repository;

final class AdministrateurRepository extends AbstractMongoRepository
{
    protected function getCollectionName(): string
    {
        return 'administrateurs';
    }
}
