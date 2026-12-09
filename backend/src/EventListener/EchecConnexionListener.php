<?php

namespace App\EventListener;

use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationFailureEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Events;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;

/**
 * Réponse de POST /api/login quand la connexion échoue.
 *  - Trop d'essais ratés (login_throttling dans security.yaml) : 429 "Trop de tentatives".
 *  - Sinon : 401 avec UN SEUL message pour email inconnu, mauvais mot de passe ou compte inactif,
 *    pour ne pas révéler quels emails ont un compte.
 */
#[AsEventListener(event: Events::AUTHENTICATION_FAILURE)]
final class EchecConnexionListener
{
    public function __invoke(AuthenticationFailureEvent $event): void
    {
        if ($event->getException() instanceof TooManyLoginAttemptsAuthenticationException) {
            $event->setResponse(new JsonResponse([
                'code' => 429,
                'message' => 'Trop de tentatives de connexion. Réessayez dans une minute.',
            ], 429));

            return;
        }

        $event->setResponse(new JsonResponse([
            'code' => 401,
            'message' => 'Email ou mot de passe incorrect.',
        ], 401));
    }
}
