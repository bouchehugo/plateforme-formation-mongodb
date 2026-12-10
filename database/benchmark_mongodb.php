<?php

// Exécution depuis la racine du dépôt : php database/benchmark_mongodb.php
require __DIR__.'/../backend/vendor/autoload.php';

use App\Util\Bson;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Client;
use MongoDB\Database;

/** Récupère les étapes du plan gagnant, y compris sous queryPlan (moteur SBE). */
function etapes(array $plan): array
{
    $resultat = isset($plan['stage']) && is_string($plan['stage']) ? [$plan['stage']] : [];
    foreach ($plan as $sousPlan) {
        if (is_array($sousPlan)) {
            $resultat = array_merge($resultat, etapes($sousPlan));
        }
    }

    return array_values(array_unique($resultat));
}

function mesurer(Database $base, array $requete): array
{
    $explication = $base->command(['explain' => $requete, 'verbosity' => 'executionStats'], Bson::EN_TABLEAU)->toArray()[0];
    $mesures = $explication['executionStats'];

    return [
        'plan' => etapes($explication['queryPlanner']['winningPlan']),
        'nReturned' => $mesures['nReturned'],
        'totalDocsExamined' => $mesures['totalDocsExamined'],
        'totalKeysExamined' => $mesures['totalKeysExamined'],
        'executionTimeMillis' => $mesures['executionTimeMillis'],
    ];
}

$uri = getenv('MONGODB_BENCHMARK_URL') ?: 'mongodb://127.0.0.1:27017';
$client = new Client($uri, ['serverSelectionTimeoutMS' => 5000]);
$base = $client->selectDatabase('plateforme_formation_benchmark');
$base->command(['ping' => 1]);
$nom = 'formations_'.bin2hex(random_bytes(6));
$collection = $base->selectCollection($nom);
$marqueur = ['jeuEssai' => $nom];
$taille = 10_000;

try {
    for ($debut = 0; $debut < $taille; $debut += 500) {
        $documents = [];
        for ($i = $debut; $i < $debut + 500; ++$i) {
            $documents[] = $marqueur + [
                'titre' => "Formation de test {$i}",
                'categorie' => $i % 200 === 0 ? 'MongoDB' : 'Autres',
                'statut' => $i % 2 === 0 ? 'publiee' : 'brouillon',
                'dateDebut' => new UTCDateTime(1_800_000_000_000 + $i * 86_400_000),
            ];
        }
        $collection->insertMany($documents);
    }

    $requete = [
        'find' => $nom,
        'filter' => ['categorie' => 'MongoDB', 'statut' => 'publiee'],
        'sort' => ['dateDebut' => 1],
    ];
    $avant = mesurer($base, $requete);
    $index = $collection->createIndex(
        ['categorie' => 1, 'statut' => 1, 'dateDebut' => 1],
        ['name' => 'ix_formations_categorie_statut_date'],
    );
    $apres = mesurer($base, $requete);
    if (!in_array('COLLSCAN', $avant['plan'], true) || !in_array('IXSCAN', $apres['plan'], true)
        || $avant['nReturned'] !== $apres['nReturned'] || $apres['totalDocsExamined'] >= $avant['totalDocsExamined']) {
        throw new RuntimeException('Les mesures ne montrent pas la comparaison attendue.');
    }

    $modifies = $collection->updateMany(
        $marqueur + ['categorie' => 'Autres', 'statut' => ['$in' => ['brouillon', 'publiee']]],
        ['$set' => ['statut' => 'archivee']],
    )->getModifiedCount();
    $supprimes = $collection->deleteMany($marqueur)->getDeletedCount();
    if ($modifies !== 9_950 || $supprimes !== $taille) {
        throw new RuntimeException('Résultat inattendu pour updateMany ou deleteMany.');
    }

    echo json_encode([
        'documentsDuJeuEssai' => $taille,
        'requete' => $requete['filter'],
        'tri' => $requete['sort'],
        'index' => $index,
        'avantIndex' => $avant,
        'apresIndex' => $apres,
        'updateMany' => $modifies,
        'deleteMany' => $supprimes,
    ], JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR), PHP_EOL;
} finally {
    // Seule la collection aléatoire créée par cette exécution est supprimée.
    $collection->drop();
}
