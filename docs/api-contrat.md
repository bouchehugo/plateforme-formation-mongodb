# Contrat d'API entre le front Node.js et l'API Symfony

Ce document liste les routes que le front appelle, avec le format exact des requêtes et des réponses.
Le front est écrit pour ce contrat : si une route le respecte, la page correspondante fonctionne sans
autre modification.

Tant qu'une route n'existe pas encore dans Symfony, le front utilise des **données de démonstration**
(voir « Mode démo » en bas). Une fois la route codée, les vraies données remplacent la démo
automatiquement.

## Règles générales

- Toutes les routes commencent par `/api` et échangent du **JSON**.
- Sauf `/api/login` et `/api/health`, chaque requête envoie `Authorization: Bearer <jeton>`.
- Les identifiants MongoDB (`ObjectId`) sont renvoyés en **chaîne** : `"id": "6b19…"`.
- Les dates sont en **ISO 8601** : `"2026-01-15"` (date) ou `"2026-01-15T10:00:00+01:00"` (date et heure).
- Le prix (`Decimal128` en base) est renvoyé en **nombre** : `"prix": 450.5`.

### Listes paginées

Les routes de liste acceptent `page` (défaut 1), `parPage` (défaut 20, max 100), `q` (recherche texte),
`tri` et `ordre` (`asc` ou `desc`), plus les filtres propres à chaque ressource. Elles répondent :

```json
{ "items": [ ... ], "total": 100, "page": 1, "parPage": 20 }
```

### Erreurs

| Code | Quand | Corps |
|---|---|---|
| 400 / 422 | Données invalides | `{ "message": "Données invalides", "erreurs": { "email": "Cet email est déjà utilisé" } }` |
| 401 | Jeton absent, invalide ou expiré | `{ "message": "..." }` (le front renvoie vers la page de connexion) |
| 403 | Rôle insuffisant ou ressource d'un autre utilisateur | `{ "message": "..." }` |
| 404 | Ressource introuvable | `{ "message": "..." }` |
| 409 | Règle de gestion : doublon, capacité atteinte, formation avec inscriptions… | `{ "message": "..." }` |

Le front affiche `message` dans une alerte, et chaque entrée de `erreurs` sous le champ du formulaire du même nom.

**Routes pas encore codées** : `App\EventListener\ApiExceptionListener` ajoute `"routeInconnue": true`
quand aucune route ne correspond (404) ou qu'elle existe pour une autre méthode HTTP (405). Le front
comprend alors « route pas encore codée » et, en mode démo `auto`, utilise ses données de démo.
Les vraies erreurs des contrôleurs (« Formation introuvable. »…) n'ont pas ce champ.

## Écarts entre ce contrat et l'API codée (à harmoniser)

La branche de Ben (fusionnée) a codé ces routes avec un chemin ou un format différent du contrat.
Tant que l'écart existe, la page concernée reste en démo. Il faut **choisir l'un des deux** :
adapter la route Symfony au contrat, ou adapter la page du front à la route.

| Fonction | Contrat (attendu par le front) | API codée | Différence |
|---|---|---|---|
| S'inscrire / inscrire un étudiant | `POST /api/formations/{id}/inscriptions` | `POST /api/inscriptions` + `{"formationId"}` | chemin |
| Annuler une inscription | `POST /api/inscriptions/{id}/annulation` | `PATCH` sur le même chemin | méthode |
| Mes inscriptions et ma moyenne | `GET /api/mes-inscriptions` → `{items, moyenne}` | `GET /api/inscriptions/moi` + `GET /api/notes/moi` | chemin et format |
| Inscrits d'une formation | `GET /api/formations/{id}/inscriptions` → `{items}` | `GET /api/formations/{id}/inscrits` → `{formation, moyenne, inscrits}` | chemin et format |
| Utilisateur connecté | `/api/me` avec `nom`, `prenom` | `/api/me` sans `nom` ni `prenom` | le menu affiche l'email à la place |
| Tous les documents | `"id": "…"` | `"_id": "…"` (`Bson::versJson`) | nom du champ identifiant |

Déjà conformes : `DELETE /api/etudiants/{id}`, `/api/formateurs/{id}`, `/api/formations/{id}`, `PUT /api/inscriptions/{id}/note`, `POST /api/login`.
En plus du contrat : `/api/utilisateurs` (gestion des comptes), `PATCH /api/formations/{id}/archivage`.

## Authentification (Étudiant 2)

| Méthode | Route | Accès | Corps / réponse |
|---|---|---|---|
| POST | `/api/login` | public | `{ "email", "password" }` → `{ "token": "<JWT>" }` |
| GET | `/api/me` | connecté | `{ "id", "email", "roles": ["ROLE_ADMIN"], "typeProfil": "admin", "profilId", "nom", "prenom" }` |

`nom` et `prenom` (lus dans le profil) servent à afficher « Bonjour Prénom » dans le menu.

## Étudiants

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/etudiants?q=&niveau=&statut=&page=&parPage=&tri=nom&ordre=asc` | admin |
| GET | `/api/etudiants/{id}` | admin |
| POST | `/api/etudiants` | admin |
| PUT | `/api/etudiants/{id}` | admin |
| DELETE | `/api/etudiants/{id}` | admin |

Un étudiant : `{ "id", "nom", "prenom", "email", "niveau": "L1"|"L2"|"L3"|"M1"|"M2", "statut": "actif"|"inactif", "createdAt" }`.
POST / PUT reçoivent `{ "nom", "prenom", "email", "niveau", "statut" }`. `q` cherche dans nom, prénom et email.

## Formateurs

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/formateurs?q=&statut=&page=&parPage=&tri=nom&ordre=asc` | admin |
| GET | `/api/formateurs/{id}` | admin |
| POST | `/api/formateurs` | admin |
| PUT | `/api/formateurs/{id}` | admin |
| DELETE | `/api/formateurs/{id}` | admin (409 s'il est responsable d'une formation) |

Un formateur : `{ "id", "nom", "prenom", "email", "specialite", "statut", "nbFormations" }`.
`GET /api/formateurs/{id}` ajoute `"formations": [ { "id", "titre", "dateDebut", "statut" } ]`.

## Formations

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/formations?q=&categorie=&statut=&prixMin=&prixMax=&page=&parPage=&tri=dateDebut&ordre=asc` | connecté |
| GET | `/api/formations/categories` | connecté → `["Développement", "Design", ...]` |
| GET | `/api/formations/{id}` | connecté |
| POST | `/api/formations` | admin |
| PUT | `/api/formations/{id}` | admin |
| DELETE | `/api/formations/{id}` | admin (409 si elle a des inscriptions : l'archiver à la place) |

Une formation :

```json
{
  "id": "…", "titre": "…", "description": "…", "categorie": "Développement",
  "prix": 450, "dureeHeures": 35, "capaciteMax": 20, "placesOccupees": 12,
  "dateDebut": "2026-01-15", "dateFin": "2026-02-15", "statut": "brouillon"|"publiee"|"archivee",
  "formateur": { "id": "…", "nom": "…", "prenom": "…" },
  "inscrit": true
}
```

`formateur` vient d'un `$lookup`. `inscrit` n'est renvoyé qu'à un étudiant : il vaut `true` s'il a une
inscription active à cette formation. Un étudiant ne voit que les formations `publiee`.
POST / PUT reçoivent les champs de la formation, avec `formateurId` au lieu de `formateur`.

## Inscriptions

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/inscriptions?q=&statut=&formationId=&etudiantId=&page=&parPage=` | admin |
| GET | `/api/formations/{id}/inscriptions` | admin, ou formateur responsable |
| POST | `/api/formations/{id}/inscriptions` | étudiant (lui-même, corps vide) ou admin (`{ "etudiantId" }`) |
| POST | `/api/inscriptions/{id}/annulation` | admin, ou l'étudiant concerné avant la date de début |
| PUT | `/api/inscriptions/{id}/note` | formateur responsable de la formation : `{ "note": 14.5 }` (0 à 20) |

Une inscription :

```json
{
  "id": "…", "dateInscription": "…", "statut": "active"|"annulee", "note": 14.5, "dateAnnulation": null,
  "etudiant": { "id": "…", "nom": "…", "prenom": "…", "email": "…", "niveau": "M1" },
  "formation": { "id": "…", "titre": "…", "dateDebut": "…", "dateFin": "…" }
}
```

`note` vaut `null` tant qu'elle n'est pas attribuée. Erreurs attendues : 409 pour un doublon ou une
formation complète, 403 pour une annulation après la date de début ou une note sur la formation d'un autre.

## Espaces personnels

| Méthode | Route | Accès | Réponse |
|---|---|---|---|
| GET | `/api/mes-inscriptions` | étudiant | `{ "items": [inscription…], "moyenne": 13.2 }` (moyenne des notes attribuées, `null` s'il n'y en a pas) |
| GET | `/api/formateur/formations` | formateur | `{ "items": [ { …formation, "nbInscrits": 12, "moyenne": 12.8 } ] }` |

## Statistiques (Étudiant 1 : pipelines d'agrégation)

`GET /api/statistiques`, admin :

```json
{
  "totaux": { "etudiants": 100, "formateurs": 20, "formations": 30, "inscriptions": 200 },
  "prixMoyen": 512.4,
  "noteMoyenne": 12.6,
  "inscriptionsParFormation": [ { "titre": "…", "total": 12 } ],
  "formationsParCategorie": [ { "categorie": "Développement", "total": 6 } ],
  "topFormations": [ { "titre": "…", "total": 18 } ],
  "topEtudiants": [ { "nom": "…", "prenom": "…", "moyenne": 17.5 } ]
}
```

`inscriptionsParFormation` compte les inscriptions actives ($match, $group, $lookup, $unwind, $project).
`topFormations` et `topEtudiants` en gardent 5 ($sort, $limit).

## Mode démo du front

Réglage `MODE_DEMO` dans `frontend/.env` :

- `auto` (défaut) : le front appelle l'API ; si la route n'existe pas encore (`"routeInconnue": true`)
  ou si l'API est éteinte, il répond avec ses données de démonstration et affiche un badge **Démo** dans le menu ;
- `on` : toujours les données de démonstration ;
- `off` : jamais, pour vérifier que l'API répond vraiment.

Comptes de démonstration du front (mot de passe `demo`, connexion locale sans l'API : ces comptes
n'ont pas ce mot de passe dans MongoDB). Avec un autre mot de passe, la connexion passe par la vraie API :
`admin@example.test`, `formateur01@example.test`, `etudiant001@example.test`.

Les données de démo sont générées dans le navigateur, sur le modèle de `database/create_database.py`.
Les modifications (ajout, inscription, note…) sont gardées dans le navigateur jusqu'au bouton
« Réinitialiser la démo » du menu.
