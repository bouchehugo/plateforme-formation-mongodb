<?php

namespace App\Exception;

/**
 * Levée quand une règle de gestion est violée (email déjà utilisé, formation complète, note hors bornes...).
 * Le contrôleur la transforme en réponse JSON avec le code HTTP indiqué et le message, lisible par l'utilisateur.
 */
final class RegleMetierException extends \RuntimeException
{
    public function __construct(string $message, private readonly int $statusHttp = 409)
    {
        parent::__construct($message);
    }

    public function getStatusHttp(): int
    {
        return $this->statusHttp;
    }
}
