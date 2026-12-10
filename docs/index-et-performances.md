# Index et performances MongoDB

## Reproduire la mesure

Installez les dépendances Composer de `backend/`, démarrez un serveur MongoDB local et lancez depuis la racine du dépôt.

```powershell
php database/benchmark_mongodb.php
```

Le script utilise `mongodb://127.0.0.1:27017` par défaut. Pour changer le serveur de test, définissez `MONGODB_BENCHMARK_URL`. Le jeu d'essai est créé dans une collection temporaire de la base `plateforme_formation_benchmark`. La base utilisée par MonCampus est distincte.

Le jeu d'essai contient 10 000 formations fictives. La même recherche est exécutée avant et après la création de l'index composé `{ categorie: 1, statut: 1, dateDebut: 1 }`.

```javascript
db.formations.find({ categorie: "MongoDB", statut: "publiee" })
  .sort({ dateDebut: 1 })
  .explain("executionStats")
```

Le script exécute la commande MongoDB `explain` avec la verbosité `executionStats`, équivalente à cet appel mongosh. Les deux premiers champs servent aux égalités sur la catégorie et le statut. Le troisième fournit l'ordre des dates.

## Résultats mesurés

Mesure du 10 décembre 2026 sur un serveur MongoDB Community 8.3 local sous Windows, avec les mêmes 10 000 documents dans les deux cas.

| État | Plan gagnant | Résultats | Documents examinés | Clés d’index examinées | Temps mesuré |
|---|---|---:|---:|---:|---:|
| Avant l’index | `SORT` → `COLLSCAN` | 50 | 10 000 | 0 | 231 ms |
| Après l’index | `FETCH` → `IXSCAN` | 50 | 50 | 50 | 10 ms |

MongoDB renvoie 50 formations dans les deux cas. Avec l'index, il examine **200 fois moins de documents** et lit les résultats dans l'ordre demandé sans étape de tri séparée. Le temps correspond à une exécution et varie selon le cache et la charge du serveur. [Interpréter les résultats d’explain](https://www.mongodb.com/docs/manual/reference/explain-results/).

## Requêtes présentées dans le projet

| Requête ou opérateur | Exemple à présenter |
|---|---|
| `find`, `findOne`, `insertOne`, `updateOne`, `deleteOne` | Listes, fiches, créations, modifications et suppressions des ressources |
| `$gte`, `$lte` | Prix minimal et maximal du catalogue |
| `$in` | Filtre sur plusieurs niveaux d'études ou statuts |
| `$and` | Application des filtres du catalogue avec visibilité limitée aux formations publiées pour les étudiants |
| `$or`, expressions régulières | Recherche textuelle sur plusieurs champs, avec échappement de la saisie |
| `$limit` | Départage et sélection des cinq meilleures formations et des cinq meilleures moyennes |
| `updateMany`, `deleteMany` | Le benchmark archive 9 950 formations fictives puis supprime les 10 000 documents du jeu d'essai |
