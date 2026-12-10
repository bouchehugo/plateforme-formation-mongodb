<?php

namespace App\Controller;

use App\Security\Voter\FormationVoter;
use App\Service\InscriptionService;
use App\Service\SuppressionService;
use App\Util\Bson;
use MongoDB\BSON\ObjectId;
use MongoDB\Database;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Routes liées aux règles de gestion sur les formations, formateurs et étudiants
 * (Étudiant 2). Les CRUD classiques (liste, ajout, modification) sont dans les contrôleurs de l'Étudiant 1.
 *
 *  - GET    /api/formations/{id}/inscrits   UC10 : admin ou formateur responsable (FormationVoter)
 *  - DELETE /api/formations/{id}            RG06 + RG07 : admin, refusé si la formation a des inscriptions
 *  - PATCH  /api/formations/{id}/archivage  RG07 : admin, archivage logique
 *  - DELETE /api/formateurs/{id}            RG06 + RG09 : admin, refusé si formations non archivées
 *  - DELETE /api/etudiants/{id}             RG06 : admin, refusé si l'étudiant a un historique d'inscriptions
 */
final class GestionController
{
    private const ID = '[a-fA-F0-9]{24}';

    public function __construct(
        private readonly Database $db,
        private readonly InscriptionService $inscriptions,
        private readonly SuppressionService $suppressions,
        private readonly Security $securite,
    ) {
    }

    #[Route('/api/formations/{id}/inscrits', name: 'api_formations_inscrits', requirements: ['id' => self::ID], methods: ['GET'])]
    public function inscrits(string $id): JsonResponse
    {
        $formation = $this->db->selectCollection('formations')->findOne(['_id' => $this->id($id)], Bson::EN_TABLEAU)
            ?? throw new NotFoundHttpException('Formation introuvable.');

        if (!$this->securite->isGranted(FormationVoter::VOIR_INSCRITS, $formation)) {
            throw new AccessDeniedException();
        }

        return new JsonResponse($this->inscriptions->inscritsFormation($formation));
    }

    #[Route('/api/formations/{id}', name: 'api_formations_supprimer', requirements: ['id' => self::ID], methods: ['DELETE'])]
    #[IsGranted('ROLE_ADMIN')]
    public function supprimerFormation(string $id): JsonResponse
    {
        $this->suppressions->supprimerFormation($this->id($id));

        return new JsonResponse(null, 204);
    }

    #[Route('/api/formations/{id}/archivage', name: 'api_formations_archiver', requirements: ['id' => self::ID], methods: ['PATCH'])]
    #[IsGranted('ROLE_ADMIN')]
    public function archiverFormation(string $id): JsonResponse
    {
        return new JsonResponse($this->suppressions->archiverFormation($this->id($id)));
    }

    #[Route('/api/formateurs/{id}', name: 'api_formateurs_supprimer', requirements: ['id' => self::ID], methods: ['DELETE'])]
    #[IsGranted('ROLE_ADMIN')]
    public function supprimerFormateur(string $id): JsonResponse
    {
        $this->suppressions->supprimerFormateur($this->id($id));

        return new JsonResponse(null, 204);
    }

    #[Route('/api/etudiants/{id}', name: 'api_etudiants_supprimer', requirements: ['id' => self::ID], methods: ['DELETE'])]
    #[IsGranted('ROLE_ADMIN')]
    public function supprimerEtudiant(string $id): JsonResponse
    {
        $this->suppressions->supprimerEtudiant($this->id($id));

        return new JsonResponse(null, 204);
    }

    private function id(string $id): ObjectId
    {
        return Bson::objectId($id) ?? throw new NotFoundHttpException('Ressource introuvable.');
    }
}
