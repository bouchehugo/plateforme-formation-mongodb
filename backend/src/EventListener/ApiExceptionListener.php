<?php

namespace App\EventListener;

use App\Exception\RegleMetierException;
use Psr\Log\LoggerInterface;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Routing\Exception\MethodNotAllowedException;
use Symfony\Component\Routing\Exception\ResourceNotFoundException;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Toutes les erreurs des routes /api sont renvoyées en JSON simple : {"code": 422, "message": "...", "erreurs": {...}}.
 *
 * Sécurité (§10 du cahier des charges) : le navigateur ne reçoit jamais de trace technique,
 * de chemin de fichier ni de message interne. Les erreurs 500 sont écrites dans les logs du serveur
 * et l'utilisateur reçoit seulement "Erreur interne du serveur".
 *
 * Priorité -10 : ce listener passe après celui de Symfony Security, qui transforme d'abord
 * un accès refusé en 401 (non connecté) ou 403 (connecté sans le bon rôle).
 */
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -10)]
final class ApiExceptionListener
{
    private const MESSAGES = [
        400 => 'Requête invalide.',
        401 => 'Authentification requise.',
        403 => 'Accès refusé.',
        404 => 'Ressource introuvable.',
        405 => 'Méthode non autorisée.',
        409 => 'Conflit avec une règle de gestion.',
        422 => 'Données invalides.',
        429 => 'Trop de tentatives, réessayez plus tard.',
    ];

    public function __construct(private readonly LoggerInterface $logger)
    {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api')) {
            return;
        }

        $erreur = $event->getThrowable();
        $corps = [];

        if ($erreur instanceof RegleMetierException) {
            // Règle de gestion : le message est écrit pour l'utilisateur, on peut l'afficher.
            $code = $erreur->getStatusHttp();
            $message = $erreur->getMessage();
        } elseif ($erreur instanceof HttpExceptionInterface) {
            $code = $erreur->getStatusCode();
            $message = self::MESSAGES[$code] ?? 'Erreur.';

            // Erreurs de validation (#[MapRequestPayload]) : on renvoie le message de chaque champ.
            $validation = $erreur->getPrevious();
            if ($validation instanceof ValidationFailedException) {
                foreach ($validation->getViolations() as $violation) {
                    $corps['erreurs'][$violation->getPropertyPath() ?: 'general'][] = $violation->getMessage();
                }
            } elseif ($code === 422 || $code === 404 || $code === 400) {
                // Messages écrits par nous dans les contrôleurs (ex. "Formation introuvable.") ;
                // on n'affiche pas les messages internes de Symfony (ex. "No route found for...").
                $message = self::messagePublic($erreur->getMessage()) ?? $message;
            }
        } else {
            $code = 500;
            $message = 'Erreur interne du serveur.';
            $this->logger->error('Erreur API non gérée', ['exception' => $erreur]);
        }

        // Route pas encore codée (aucune route pour ce chemin, ou pas pour cette méthode) : on le signale
        // explicitement pour que le front bascule sur ses données de démo (voir docs/api-contrat.md).
        $precedente = $erreur->getPrevious();
        if ($precedente instanceof ResourceNotFoundException || $precedente instanceof MethodNotAllowedException) {
            $corps['routeInconnue'] = true;
        }

        $event->setResponse(new JsonResponse(['code' => $code, 'message' => $message] + $corps, $code));
    }

    /** Garde un message seulement s'il ressemble à un message destiné à l'utilisateur (français, sans détail technique). */
    private static function messagePublic(string $message): ?string
    {
        if ($message === '' || preg_match('/(No route found|not found|Unable to|Invalid|\\\\|::|\.php|"\w+" must)/i', $message)) {
            return null;
        }

        return $message;
    }
}
