# Contrat d'API entre le front Node.js et l'API Symfony

Ce document liste les routes que le front appelle, avec le format exact des requêtes et des réponses.
Le front est écrit pour ce contrat : si une route le respecte, la page correspondante fonctionne sans
autre modification.

Les routes marquées **À coder** dans « État des routes » ne sont pas encore dans Symfony : les coder en
suivant ce document suffit pour que la page correspondante fonctionne.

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
affiche alors « Pas encore disponible » au lieu d'une erreur.
Les vraies erreurs des contrôleurs (« Formation introuvable. »…) n'ont pas ce champ.

## État des routes

Le front n'a **pas de mode démo** : il n'affiche que les vraies données de la base MongoDB Atlas.
Une page dont la route n'est pas encore codée affiche « Pas encore disponible : la route … n'est pas
encore codée dans l'API », et fonctionne dès que la route existe, en respectant ce contrat.

| Fonction | Route | État |
|---|---|---|
| Connexion, utilisateur connecté | `POST /api/login`, `GET /api/me` | Codée (Ben), branchée |
| Comptes de connexion (admin) | `GET`, `POST /api/utilisateurs`, `PATCH /api/utilisateurs/{id}/statut`, `DELETE /api/utilisateurs/{id}` | Codée (Ben), branchée : page **Comptes** |
| S'inscrire / inscrire un étudiant | `POST /api/inscriptions` `{"formationId", "etudiantId"?}` | Codée (Ben), branchée |
| Annuler une inscription | `PATCH /api/inscriptions/{id}/annulation` | Codée (Ben), branchée |
| Noter | `PUT /api/inscriptions/{id}/note` `{"note"}` | Codée (Ben), branchée |
| Mes inscriptions, mes notes, ma moyenne | `GET /api/inscriptions/moi`, `GET /api/notes/moi` | Codée (Ben), branchée : page **Mes inscriptions** |
| Inscrits d'une formation | `GET /api/formations/{id}/inscrits` → `{formation, moyenne, inscrits}` | Codée (Ben), branchée |
| Supprimer étudiant, formateur, formation | `DELETE /api/etudiants/{id}`, `/api/formateurs/{id}`, `/api/formations/{id}` | Codée (Ben), branchée |
| Archiver une formation | `PATCH /api/formations/{id}/archivage` | Codée (Ben), branchée : bouton **Archiver** |
| Lister, créer, modifier les étudiants | `GET`, `POST /api/etudiants`, `GET`, `PUT /api/etudiants/{id}` | Codée, branchée |
| Lister, créer, modifier les formateurs | `GET`, `POST /api/formateurs`, `GET`, `PUT /api/formateurs/{id}` | Codée, branchée |
| Catalogue, création et modification des formations | `GET`, `POST /api/formations`, `GET /api/formations/categories`, `GET`, `PUT /api/formations/{id}` | Codée, branchée |
| Toutes les inscriptions (admin) | `GET /api/inscriptions` | Codée, branchée |
| Formations du formateur connecté | `GET /api/formateur/formations` | Codée, branchée |
| Statistiques du tableau de bord | `GET /api/statistiques` | Codée, branchée |

Les réponses de l'API utilisent `_id` pour l'identifiant : le front ajoute automatiquement `id` (même valeur).
`/api/me` renvoie `nom` et `prenom` depuis le profil lié, ou `null` si le profil est introuvable.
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
Les filtres `niveau` et `statut` acceptent aussi plusieurs valeurs séparées par une virgule. Créer ou modifier un profil étudiant ou formateur ne crée pas de compte de connexion. Celui-ci est géré dans la page **Comptes**.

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
Les dates de saisie sont au format `AAAA-MM-JJ`. Le serveur refuse une date de fin antérieure à la date de début et une capacité inférieure au nombre de places déjà occupées (409).

## Inscriptions

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/inscriptions?q=&statut=&formationId=&etudiantId=&page=&parPage=` | admin |
| GET | `/api/formations/{id}/inscrits` | admin, ou formateur responsable → `{ formation, moyenne, inscrits: [{ inscriptionId, etudiantId, nom, prenom, email, niveau, note, dateInscription }] }` |
| POST | `/api/inscriptions` | étudiant `{ "formationId" }` (lui-même) ou admin `{ "formationId", "etudiantId" }` |
| PATCH | `/api/inscriptions/{id}/annulation` | admin, ou l'étudiant concerné avant la date de début |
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
| GET | `/api/inscriptions/moi` | étudiant | `[{ _id, statut, dateInscription, dateAnnulation, note, formationId, titre, categorie, dateDebut, dateFin }]` |
| GET | `/api/notes/moi` | étudiant | `{ moyenneGenerale, nombreNotes, notes: [...] }` |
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
Le total des inscriptions inclut l'historique annulé. Le prix moyen porte sur les formations publiées et la note moyenne sur les inscriptions actives qui ont une note. Une moyenne sans valeur à calculer vaut `null`.
