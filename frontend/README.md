# Front Node.js (Étudiant 3 : interface et statistiques)

Le serveur Node.js (`server.js`, Express) sert les pages de `public/`. Le JavaScript de chaque page
appelle l'API Symfony en JSON avec le jeton JWT, selon le contrat de [`docs/api-contrat.md`](../docs/api-contrat.md).

## Pages

| Page | Rôle | Ce qu'on y fait | Routes API utilisées |
|---|---|---|---|
| `/` | public | État de l'API et de MongoDB | `/api/health` |
| `/connexion` | public | Connexion, redirection selon le rôle | `POST /api/login`, `/api/me` |
| `/tableau-de-bord` | admin | Chiffres clés, 3 graphiques, top 5 formations et étudiants | `/api/statistiques` |
| `/etudiants` | admin | Liste, recherche, filtre niveau/statut, tri, ajout, modification, suppression | `/api/etudiants` |
| `/formateurs` | admin | Liste, recherche, ajout, modification, suppression, formations de chacun | `/api/formateurs` |
| `/formations` | tous | Catalogue, recherche, filtres, tri, fiche ; étudiant : s'inscrire ; admin : CRUD, inscrits, inscrire, annuler | `/api/formations`, `/api/formations/{id}/inscriptions` |
| `/inscriptions` | admin | Toutes les inscriptions, recherche, filtre statut, annulation | `/api/inscriptions` |
| `/mes-inscriptions` | étudiant | Ses inscriptions, ses notes, sa moyenne, annulation avant le début | `/api/mes-inscriptions` |
| `/espace-formateur` | formateur | Ses formations, leurs inscrits, saisie des notes (0 à 20) | `/api/formateur/formations`, `PUT /api/inscriptions/{id}/note` |

Une page réservée à un rôle renvoie les autres vers leur propre espace.

## Organisation du code

```
public/
  *.html                 une page = un fichier HTML + un script dans js/pages/
  css/style.css          styles communs (Bootstrap fait l'essentiel)
  js/
    api.js               appels à l'API : jeton JWT, erreurs, retour à la connexion sur 401, mode démo
    session.js           jeton et utilisateur connecté (sessionStorage), rôle
    layout.js            menu selon le rôle, contrôle d'accès des pages, badge Démo
    ui.js                échappement (équivalent de htmlspecialchars), formats, messages, confirmation, pagination
    liste.js             liste paginée réutilisable : recherche, filtres, tri par colonne
    formulaire-modale.js formulaire d'ajout / modification dans une fenêtre, erreurs par champ
    pages/               le script de chaque page
    demo/                données et fausse API du mode démo
```

Ajouter une page : copier une page existante (par exemple `etudiants.html` et `js/pages/etudiants.js`),
appeler `await initPage({ roles: ['admin'] })` en premier, puis ajouter le lien dans `MENUS` de `js/layout.js`.

## Sécurité côté front

- **Échappement** : tout le HTML construit avec des données passe par le gabarit `` html`...` `` de `ui.js`,
  qui échappe chaque valeur (`&`, `<`, `>`, `"`, `'`), comme `htmlspecialchars()` en PHP. Exemple :
  un prénom saisi `<b>Léa</b>` s'affiche tel quel, sans être interprété. `brut()` ne sert qu'à insérer
  du HTML déjà construit par `html`.
- **Jeton** : gardé dans le `sessionStorage` (effacé à la fermeture du navigateur), envoyé dans
  `Authorization: Bearer`. Un 401 vide la session et renvoie à la connexion.
- **Contrôles** : les vérifications du navigateur (champs obligatoires, note entre 0 et 20, rôle de la page)
  évitent des allers-retours, mais **la vraie sécurité est dans l'API** : elle refait toutes les vérifications.
- **Redirection** : après connexion, `?retour=` n'accepte qu'un chemin interne (pas de redirection vers un autre site).

## Mode démo

Tant qu'une route n'existe pas dans l'API, le front utilise des données de démonstration identiques
à celles de `database/create_database.py` (100 étudiants, 20 formateurs, 30 formations, 200 inscriptions)
et une fausse API qui applique les mêmes règles de gestion. Un badge **Démo** apparaît alors dans le menu.
Dès qu'une route est codée côté Symfony, la page utilise les vraies données, sans rien changer au front.

Réglage dans `frontend/.env` (copier `.env.example`) : `MODE_DEMO=auto` (défaut), `on` ou `off`.
Comptes de démo : `admin@example.test`, `formateur01@example.test`, `etudiant001@example.test`, mot de passe `demo`.

## Tests fonctionnels réalisés (mode démo)

| Test | Résultat attendu | OK |
|---|---|---|
| Connexion avec un mauvais mot de passe | « Email ou mot de passe incorrect. » | ✅ |
| Connexion admin / formateur / étudiant | Arrivée sur le tableau de bord / mes formations / le catalogue | ✅ |
| Étudiant qui ouvre `/etudiants` | Renvoyé vers `/formations` | ✅ |
| Ajout d'un étudiant avec un email déjà utilisé | Message sous le champ email | ✅ |
| Prénom saisi `<b>Léa</b>` | Affiché en texte, pas en gras | ✅ |
| Recherche « dupont », filtre niveau M2, tri par email | Résultats filtrés et triés | ✅ |
| Suppression d'un étudiant qui a des inscriptions actives | Refusée avec un message | ✅ |
| Formation avec date de fin avant la date de début | Refusée, message sous le champ | ✅ |
| 3e inscription sur une formation de capacité 2 | « Cette formation est complète. » | ✅ |
| Suppression d'une formation qui a des inscriptions | Refusée, proposition d'archiver | ✅ |
| Suppression d'un formateur responsable de formations | Refusée avec un message | ✅ |
| Étudiant : inscription, puis annulation | Badge « Inscrit », puis inscription « Annulée » | ✅ |
| Formateur : note 21 puis 15,5 | 21 refusée, 15,5 enregistrée et moyenne mise à jour | ✅ |
| Tableau de bord | 6 chiffres clés, 3 graphiques, top 5 étudiants | ✅ |

À refaire avec la vraie API (`MODE_DEMO=off`) quand les routes Symfony seront codées.
