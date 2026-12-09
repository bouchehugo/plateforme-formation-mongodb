# Base de données MongoDB

Base : `plateforme_formation` sur `mongodb://127.0.0.1:27017`.

## Scripts

| Fichier | Rôle | État |
|---|---|---|
| `init.js` | Crée les 5 collections obligatoires | Fait |
| `indexes.js` | Index uniques (emails), index formations, inscriptions, index composé | À faire (Étudiant 1) |
| `seed.js` | Données de test : 100 étudiants, 20 formateurs, 30 formations, 200 inscriptions, comptes de démo | À faire (Étudiant 1) |
| `requetes/` | Requêtes de démonstration (find, opérateurs, regex, pipelines d'agrégation) | À faire (Étudiant 1) |
| `explain/` | Comparaisons `explain("executionStats")` COLLSCAN / IXSCAN pour le rapport | À faire (Étudiant 1) |

Chaque script se lance depuis la racine du dépôt avec `mongosh database/<script>.js`.

## Repartir d'une base propre

```powershell
mongosh plateforme_formation --eval "db.dropDatabase()"
mongosh database/init.js
```

Ensuite relancer `indexes.js` puis `seed.js` quand ils existeront.

## Modèle de données

Le modèle (champs, types, choix entre documents imbriqués et références) est décrit dans
[`docs/modele-donnees.md`](../docs/modele-donnees.md).
