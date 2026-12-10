<?php

namespace App\Util;

use MongoDB\BSON\Decimal128;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

/**
 * Outils pour passer des types MongoDB (BSON) aux types JSON et inversement.
 */
final class Bson
{
    public const EN_TABLEAU = ['typeMap' => ['root' => 'array', 'document' => 'array', 'array' => 'array']];

    /** Convertit un document MongoDB en tableau prêt pour JsonResponse (ObjectId -> texte, date -> ISO 8601...). */
    public static function versJson(mixed $valeur): mixed
    {
        return match (true) {
            $valeur instanceof ObjectId => (string) $valeur,
            $valeur instanceof UTCDateTime => $valeur->toDateTime()->format(\DATE_ATOM),
            $valeur instanceof Decimal128 => (float) (string) $valeur,
            is_array($valeur) => array_map(self::versJson(...), $valeur),
            default => $valeur,
        };
    }

    /** Convertit un id reçu (URL ou JSON) en ObjectId, ou null s'il n'a pas le bon format (24 caractères hexadécimaux). */
    public static function objectId(?string $id): ?ObjectId
    {
        return $id !== null && preg_match('/^[a-f0-9]{24}$/i', $id) ? new ObjectId($id) : null;
    }
}
