<?php

namespace App\Service;

use App\Exception\RegleMetierException;
use App\Util\Bson;
use MongoDB\BSON\ObjectId;
use MongoDB\Database;
use MongoDB\Operation\FindOneAndUpdate;

/**
 * Suppressions contrôlées (cahier des charges : RG06, RG07, RG09, test T08).
 * RG06 (seul l'admin supprime) est vérifié par #[IsGranted('ROLE_ADMIN')] sur les routes.
 * Ici : les règles qui protègent l'historique et les références entre collections,
 * car MongoDB ne connaît pas les clés étrangères.
 */
final class SuppressionService
{
    public function __construct(private readonly Database $db)
    {
    }

    /** RG07 : une formation qui a des inscriptions (même annulées) n'est pas supprimée, on l'archive. */
    public function supprimerFormation(ObjectId $id): void
    {
        $this->exiger('formations', $id, 'Formation introuvable.');

        $nombre = $this->db->selectCollection('inscriptions')->countDocuments(['formationId' => $id]);
        if ($nombre > 0) {
            throw new RegleMetierException(
                "Suppression impossible : cette formation a {$nombre} inscription(s). Archivez-la plutôt (PATCH /api/formations/{id}/archivage).",
            );
        }

        $this->db->selectCollection('formations')->deleteOne(['_id' => $id]);
    }

    /** Archivage logique (RG07) : la formation n'accepte plus d'inscriptions, l'historique est conservé. */
    public function archiverFormation(ObjectId $id): array
    {
        $formation = $this->db->selectCollection('formations')->findOneAndUpdate(
            ['_id' => $id],
            ['$set' => ['statut' => 'archivee']],
            Bson::EN_TABLEAU + ['returnDocument' => FindOneAndUpdate::RETURN_DOCUMENT_AFTER],
        );
        if ($formation === null) {
            throw new RegleMetierException('Formation introuvable.', 404);
        }

        return Bson::versJson($formation);
    }

    /** RG09 : un formateur responsable de formations non archivées ne peut pas être supprimé. Son compte part avec lui. */
    public function supprimerFormateur(ObjectId $id): void
    {
        $this->exiger('formateurs', $id, 'Formateur introuvable.');

        $nombre = $this->db->selectCollection('formations')->countDocuments(['formateurId' => $id, 'statut' => ['$ne' => 'archivee']]);
        if ($nombre > 0) {
            throw new RegleMetierException(
                "Suppression impossible : ce formateur est responsable de {$nombre} formation(s) non archivée(s). Réaffectez-les ou archivez-les d'abord.",
            );
        }

        $this->db->selectCollection('utilisateurs')->deleteOne(['profilId' => $id]);
        $this->db->selectCollection('formateurs')->deleteOne(['_id' => $id]);
    }

    /**
     * Un étudiant qui a des inscriptions garde son historique (notes, annulations) :
     * on refuse la suppression et on propose de le désactiver. Son compte part avec lui.
     */
    public function supprimerEtudiant(ObjectId $id): void
    {
        $this->exiger('etudiants', $id, 'Étudiant introuvable.');

        $nombre = $this->db->selectCollection('inscriptions')->countDocuments(['etudiantId' => $id]);
        if ($nombre > 0) {
            throw new RegleMetierException(
                "Suppression impossible : cet étudiant a {$nombre} inscription(s) dans l'historique. Désactivez son compte plutôt.",
            );
        }

        $this->db->selectCollection('utilisateurs')->deleteOne(['profilId' => $id]);
        $this->db->selectCollection('etudiants')->deleteOne(['_id' => $id]);
    }

    private function exiger(string $collection, ObjectId $id, string $message): void
    {
        if ($this->db->selectCollection($collection)->findOne(['_id' => $id], ['projection' => ['_id' => 1]]) === null) {
            throw new RegleMetierException($message, 404);
        }
    }
}
