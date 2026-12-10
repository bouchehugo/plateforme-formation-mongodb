# Front Node.js (Étudiant 3 : interface et statistiques)

Le serveur Node.js (`server.js`, Express) sert les pages de `public/`. Le JavaScript de chaque page
appelle l'API Symfony en JSON avec le jeton JWT, selon le contrat de [`docs/api-contrat.md`](../docs/api-contrat.md).

## Charte graphique MonCampus

- **Logo** : `public/img/logo-mark.svg` (pictogramme, aussi utilisé comme favicon) et
  `public/img/logo-moncampus.svg` (pictogramme + nom, pour le rapport et la présentation).
  Une toque de diplômé posée sur les colonnes d'un bâtiment de campus.
- **Style** : minimaliste et professionnel, tons pâles, rien de criard. Fonds clairs, cartes blanches,
  badges et messages en fond pâle avec texte foncé de la même teinte.
- **Police** : Plus Jakarta Sans, servie en local (paquet `@fontsource/plus-jakarta-sans`).
- **Couleurs** (variables `--mc-*` en haut de `public/css/style.css`, reprises par Bootstrap) :

| Rôle | Couleur | Pâle (fond) | Texte sur le pâle |
|---|---|---|---|
| Principale (boutons, liens) | `#3F6FA8` | `#E7EEF7` | `#2C4F7C` |
| Succès | `#3B7D5C` | `#E4F2EA` | `#2D6248` |
| Danger | `#B4504F` | `#F9E8E7` | `#923D3C` |
| Attention | — | `#FBF1DC` | `#7D5A14` |
| Fond de page / bordures / texte | `#F5F7FA` / `#E1E6ED` / `#1F2A3D` | | |

Tous les couples texte / fond respectent un contraste d'au moins 4,5:1 (lisibilité, accessibilité).
Pour changer une couleur partout, modifier uniquement sa variable `--mc-*`.

## Pages

Le front n'affiche que les **vraies données** de la base MongoDB Atlas (pas de mode démo).
Toutes les pages sont branchées sur l'API (état des routes dans `docs/api-contrat.md`). Aucun message
affiché ne contient de vocabulaire technique : `api.js` remplace un éventuel message technique par un message générique.

| Page | Rôle | Ce qu'on y fait | Routes API | État |
|---|---|---|---|---|
| `/` | public | « MonCampus en chiffres » : étudiants, formateurs, formations, inscriptions, et disponibilité du service | `/api/health` | ✅ |
| `/connexion` | public | Connexion, redirection selon le rôle | `POST /api/login`, `/api/me` | ✅ |
| `/comptes` | admin | Comptes de connexion : liste, recherche, création, activation, suppression | `/api/utilisateurs` | ✅ |
| `/mes-inscriptions` | étudiant | Ses inscriptions, ses notes, sa moyenne, annulation avant le début | `/api/inscriptions/moi`, `/api/notes/moi`, `PATCH …/annulation` | ✅ |
| `/formations` | tous | Catalogue, fiche ; étudiant : s'inscrire ; admin : CRUD, inscrits, inscrire, annuler | `/api/formations`, `POST /api/inscriptions`, `/api/formations/{id}/inscrits` | ✅ |
| `/espace-formateur` | formateur | Ses formations, leurs inscrits, saisie des notes (0 à 20) | `/api/formateur/formations`, `/inscrits`, `PUT …/note` | ✅ |
| `/etudiants` | admin | Liste, recherche, filtres, ajout, modification, suppression | `/api/etudiants` | ✅ |
| `/formateurs` | admin | Liste, recherche, ajout, modification, suppression | `/api/formateurs` | ✅ |
| `/inscriptions` | admin | Toutes les inscriptions, filtre statut, annulation | `GET /api/inscriptions` | ✅ |
| `/tableau-de-bord` | admin | Chiffres clés, 3 graphiques, top 5 formations et étudiants | `/api/statistiques` | ✅ |

Une page réservée à un rôle renvoie les autres vers leur propre espace.
## Organisation du code

```
public/
  *.html                 une page = un fichier HTML + un script dans js/pages/
  css/style.css          styles communs (Bootstrap fait l'essentiel)
  js/
    api.js               appels à l'API : jeton JWT, erreurs lisibles, retour à la connexion sur 401
    session.js           jeton et utilisateur connecté (sessionStorage), rôle
    layout.js            menu selon le rôle, contrôle d'accès des pages
    ui.js                échappement (équivalent de htmlspecialchars), formats, messages, confirmation, pagination
    liste.js             liste paginée réutilisable : recherche, filtres, tri par colonne
    formulaire-modale.js formulaire d'ajout / modification dans une fenêtre, erreurs par champ
    pages/               le script de chaque page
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

## Comptes de test

Créés dans la base Atlas commune par la route `POST /api/utilisateurs` : un administrateur
(`hugo.admin@moncampus.test`), un formateur (`formateur02@example.test`) et un étudiant
(`etudiant002@example.test`). Le mot de passe est dans `database/comptes-test.local.txt`, sur le poste
qui les a créés, jamais dans Git. Tout administrateur peut créer d'autres comptes depuis la page **Comptes**.

## Tests fonctionnels

| Test | Résultat attendu |
|---|---|
| Connexion avec un mauvais mot de passe | « Email ou mot de passe incorrect. » |
| Connexion admin / formateur / étudiant | Arrivée sur le tableau de bord / mes formations / le catalogue |
| Étudiant qui ouvre `/comptes` | Renvoyé vers son espace (et l'API répond 403) |
| Étudiant : mes inscriptions | Ses inscriptions et sa moyenne, lues dans Atlas |
| Étudiant : annulation avant la date de début | Inscription « Annulée », place rendue |
| Formateur : note 21 puis 15,5 | 21 refusée, 15,5 enregistrée |
| Admin : création d'un compte avec un email déjà utilisé | Refusée (409) avec un message |
| Admin : désactivation d'un compte | Le compte ne peut plus se connecter |
| Prénom saisi `<b>Léa</b>` | Affiché en texte, pas en gras |
| Admin : inscrire un étudiant à une formation complète | Refusé : « Formation complète : plus aucune place disponible. » |
| Admin : supprimer une formation qui a des inscriptions | Refusé, avec la proposition de l'archiver |
| Étudiant : catalogue | Uniquement les formations publiées et à venir |
| Non connecté qui ouvre `/inscriptions` | Page de connexion, puis retour sur Inscriptions après connexion |