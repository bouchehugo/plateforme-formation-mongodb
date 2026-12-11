# MonCampus · Projet Master 1 MongoDB

<img src="frontend/public/img/logo-moncampus.svg" alt="MonCampus" height="48">

**MonCampus** est une application web pour une école : gestion des étudiants, des formateurs, des formations, des
inscriptions et des notes, avec trois profils (administrateur, formateur, étudiant), un tableau
de bord et des statistiques. Base de données imposée : **MongoDB**.

## Équipe

| Rôle (sujet) | Qui | Périmètre |
|---|---|---|
| Étudiant 1 · Base de données et backend | Valentin SCHMITT | Modélisation MongoDB, collections, peuplement, CRUD, agrégations, index et performances |
| Étudiant 2 · Développement de l'application | Ben TOURE | Architecture, backend, authentification, rôles, règles de gestion, sécurité |
| Étudiant 3 · Interface et statistiques | Hugo BOUCHE | Pages HTML/CSS, tableau de bord, graphiques, tests fonctionnels, documentation |

Chacun doit pouvoir expliquer tout le projet à la soutenance : lisez le code des autres.

## Architecture

```
Navigateur ──> frontend/ (Node.js + Express, port 3000)
                  │  pages HTML/CSS/JS, Bootstrap, Chart.js
                  │  appels fetch() en JSON
                  ▼
               backend/ (API REST Symfony 7.4, port 8000)
                  │  bibliothèque officielle mongodb/mongodb
                  ▼
               MongoDB Atlas (cluster partagé, base plateforme_formation)
```

- **Back** : Symfony ne renvoie que du JSON. Les requêtes MongoDB (`find`, `insertOne`,
  `updateMany`, `aggregate`...) sont écrites directement dans les classes de `backend/src/Repository/`,
  sans ODM, pour pouvoir les montrer et les expliquer au jury.
- **Front** : Node.js sert les pages de `frontend/public/`. Le JavaScript de chaque page appelle l'API.
- **Base** : un cluster **MongoDB Atlas partagé** par l'équipe (replica set, donc transactions
  disponibles), créé et rempli par le script Python reproductible de `database/` ; `init.js` reste
  disponible pour créer seulement les collections vides. Un MongoDB local reste possible en secours,
  sans internet.

## Structure du dépôt

```
backend/            API Symfony
  src/Controller/   routes de l'API (/api/...)
  src/Repository/   requêtes MongoDB, une classe par collection
  config/           configuration (services.yaml déclare la connexion MongoDB)
  .env              variables par défaut (MONGODB_URL, MONGODB_DB)
frontend/           site Node.js
  server.js         serveur Express
  public/           pages HTML, css/, js/
database/           création, validateurs, index, données de test et vérification MongoDB
docs/               cahier des charges, diagrammes, modèle de données, rapport, soutenance
```

## Installation (Windows)

### 1. Outils à installer une fois

| Outil | Version | Vérifier avec |
|---|---|---|
| Git | récent | `git --version` |
| PHP | 8.2 ou plus | `php -v` |
| Extension PHP mongodb | 2.x | `php -m` doit lister `mongodb` |
| Extension PHP sodium (connexion JWT) | fournie avec PHP | `php -m` doit lister `sodium` ; sinon, dans `php.ini`, retirer le `;` devant `extension=sodium` |
| Composer | 2.x | `composer --version` |
| Symfony CLI (conseillé) | 5.x | `symfony version` |
| Node.js | 22.9 ou plus | `node -v` |
| Python | 3.10 ou plus | `python --version` |
| MongoDB Community Server (facultatif, secours hors ligne) | 8 ou plus | service Windows « MongoDB » démarré |

La base de l'équipe est sur MongoDB Atlas : aucun serveur MongoDB local n'est nécessaire. Pour travailler
sans internet, MongoDB s'installe avec winget :

```powershell
winget install --id MongoDB.Server -e
```

`mongosh` est facultatif pour le script Python de création ; il sert à lancer `database/init.js` ou des requêtes manuelles : `winget install --id MongoDB.Shell -e`.

MongoDB Compass (interface graphique, facultatif) : `winget install --id MongoDB.Compass.Community -e`.

**Extension PHP mongodb** (si vous utilisez le PHP de XAMPP) :

1. `php -i` puis noter la version (8.2, 8.3...), `Thread Safety` (enabled = `ts`, disabled = `nts`) et `Architecture` (x64).
2. Sur <https://github.com/mongodb/mongo-php-driver/releases>, prendre le zip qui correspond,
   par exemple `php_mongodb-2.5.10-8.2-ts-vs16-x86_64.zip` pour PHP 8.2 thread-safe x64.
3. Copier le `.dll` dans `C:\xampp\php\ext\` en le renommant `php_mongodb.dll`.
4. Ajouter `extension=mongodb` à la fin de `C:\xampp\php\php.ini`.
5. Vérifier : `php -m` doit afficher `mongodb`.

### 2. Récupérer le projet

```powershell
git clone https://github.com/bouchehugo/plateforme-formation-mongodb.git
```

```powershell
cd plateforme-formation-mongodb
```

### 3. Installer les dépendances et créer la base

```powershell
cd backend; composer install; cd ..
```

```powershell
cd frontend; npm install; cd ..
```

```powershell
python -m pip install -r database/requirements.txt
```

### 3 bis. Se brancher sur la base commune MongoDB Atlas

**L'équipe travaille sur une seule base partagée, hébergée sur MongoDB Atlas** : tout le monde voit les
mêmes données, y compris pendant la démo. Le cluster est créé et rempli une seule fois
(`python database/setup_atlas.py`, adresse et mot de passe saisis de façon masquée).

Ensuite, chaque membre :

1. récupère l'**adresse de connexion Atlas** (`mongodb+srv://…`) auprès de l'équipe, par message privé.
   Jamais dans GitHub, une capture d'écran ou un fichier commité ;
2. vérifie qu'Atlas accepte son adresse IP : **Atlas > Network Access**, ajouter son IP actuelle
   (ou l'IP de l'école). Sans ça, la connexion est refusée ;
3. crée le fichier `backend/.env.local` (ignoré par Git) avec :

   ```
   MONGODB_URL="mongodb+srv://utilisateur:motdepasse@cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority"
   MONGODB_DB=plateforme_formation
   ```

   Les guillemets sont obligatoires (l'adresse contient des `&`). Si le mot de passe contient des
   caractères spéciaux (`@`, `:`, `/`, `#`…), les encoder (`@` → `%40`) ou changer de mot de passe.
4. relance le serveur Symfony : la page d'accueil doit afficher **Service disponible** et les chiffres
   de la base commune (une centaine d'étudiants, 20 formateurs…).

Pour lancer les scripts Python sur Atlas plutôt qu'en local, définir la variable avant :
`$env:MONGODB_URL = "mongodb+srv://…"` puis `python database/verify_database.py`.

**Sans internet** : supprimer (ou renommer) `backend/.env.local` pour revenir au MongoDB local,
puis remplir la base locale avec `python database/create_database.py`.

### 4. Lancer l'application

Deux terminaux, un par serveur.

API Symfony (terminal 1) :

```powershell
cd backend; symfony server:start --port=8000 --no-tls
```

Sans la CLI Symfony : `cd backend; php -S 127.0.0.1:8000 -t public`.

Front Node.js (terminal 2) :

```powershell
cd frontend; npm run dev
```

Ouvrir <http://localhost:3000>. La page d'accueil « MonCampus en chiffres » doit afficher
**Service disponible** et quatre compteurs : étudiants, formateurs, formations et inscriptions.

Vérifier l'API seule : <http://127.0.0.1:8000/api/health> (état de l'API, de la base et nombre de documents par collection).

### Réglages locaux

Pour changer une valeur sur votre PC sans la commiter :

- back : `backend/.env.local`, qui contient l'adresse de la base Atlas (voir l'étape 3 bis) ;
- front : copier `frontend/.env.example` en `frontend/.env`.

Ces deux fichiers sont ignorés par Git.

### Clés JWT (connexion), une fois par poste

L'API signe les jetons de connexion avec une paire de clés propre à chaque PC (`backend/config/jwt/*.pem`, jamais commitées).

1. Dans `backend/.env.local`, ajouter **sur une nouvelle ligne** une phrase secrète longue :
   `JWT_PASSPHRASE=une_phrase_longue_et_aleatoire`. Si elle se retrouve collée à la ligne `MONGODB_DB`,
   la base devient injoignable et la connexion renvoie une erreur 500. Si vous changez la phrase plus tard,
   regénérer les clés avec `--overwrite`.
2. Générer les clés depuis `backend` :

```powershell
php bin/console lexik:jwt:generate-keypair
```

Sous Windows, si la commande affiche `error:80000003:system library::No such process`, indiquer d'abord le fichier OpenSSL de PHP
(adapter le chemin à votre installation), puis relancer :

```powershell
$env:OPENSSL_CONF = "C:\wamp64\bin\php\php8.5.0\extras\ssl\openssl.cnf"
```

Test rapide : `POST http://127.0.0.1:8000/api/login` avec le body JSON `{"email": "admin@example.test", "password": "..."}` renvoie `{"token": "..."}`.
Ce jeton s'envoie ensuite dans l'en-tête `Authorization: Bearer <jeton>`. Il expire au bout d'une heure.

## Travailler avec Git

Le sujet note la régularité des commits, la participation des trois membres, les branches et les fusions.

**Branches**

- `main` : version stable, celle qu'on rend. On n'y pousse jamais directement.
- `develop` : intégration. Toutes les fonctionnalités y sont fusionnées.
- `feature/<sujet>` : une branche par fonctionnalité, créée depuis `develop`.
  Exemples : `feature/modele-donnees`, `feature/seed`, `feature/auth-jwt`, `feature/crud-etudiants`, `feature/dashboard`.
- `docs/<sujet>` : pour la documentation (cahier des charges, diagrammes).

**Branches du projet** (toutes conservées, pour montrer le travail de chacun)

| Branche | Contenu | Qui |
|---|---|---|
| `main` | Version finale rendue, fusionnée depuis `develop` après la campagne de tests | Équipe |
| `develop` | Intégration de toutes les fonctionnalités | Équipe |
| `docs/cahier-des-charges` | Cahier des charges, diagrammes UML et modèle de données | Valentin et Ben |
| `MongoDB` | Modèle MongoDB, peuplement, CRUD, agrégations, index et performances | Valentin |
| `Ben` | Authentification JWT, rôles, règles de gestion, sécurité de l'API | Ben |
| `feature/…`, `docs/…` | Interfaces, tableau de bord, données réalistes, corrections issues des tests, documentation | Hugo |

Pour consulter une branche :

```powershell
git fetch
```

```powershell
git switch MongoDB
```

**Cycle d'une fonctionnalité**

```powershell
git switch develop
```

```powershell
git pull
```

```powershell
git switch -c feature/crud-etudiants
```

Puis coder, commiter souvent, et pousser :

```powershell
git add .
```

```powershell
git commit -m "feat(etudiants): ajout de la recherche par niveau"
```

```powershell
git push -u origin feature/crud-etudiants
```

Ouvrir ensuite une **Pull Request vers `develop`** sur GitHub. Un autre membre relit puis fusionne.
Quand `develop` est stable (fin de semaine, avant la soutenance), on fusionne `develop` dans `main`.

**Messages de commit** : `type(zone): description en français`.
Types : `feat` (fonctionnalité), `fix` (correction), `docs`, `style` (CSS, mise en forme), `refactor`, `test`, `chore` (config, dépendances).

**Règles**

- Pas de commit de `vendor/`, `node_modules/`, `.env.local`, `frontend/.env` (déjà ignorés).
- `git pull` sur `develop` avant de créer une branche, pour partir du code à jour.
- Une PR = un sujet. Mieux vaut plusieurs petites PR qu'une énorme à la fin.

## Où coder selon son rôle

| Pour... | Fichiers |
|---|---|
| Une collection MongoDB (requêtes, agrégations) | `backend/src/Repository/XxxRepository.php`, qui hérite de `AbstractMongoRepository` |
| Une route de l'API | `backend/src/Controller/XxxController.php` (préfixe `/api/`) |
| Authentification, rôles, accès | `backend/config/packages/security.yaml`, `backend/src/Security/` |
| Index, données de test, requêtes de démo | `database/` |
| Une page du site | `frontend/public/xxx.html` + `frontend/public/js/pages/xxx.js` (voir [`frontend/README.md`](frontend/README.md)) |
| Le contrat de l'API (routes, formats, erreurs) | [`docs/api-contrat.md`](docs/api-contrat.md) |
| Les styles communs | `frontend/public/css/style.css` |

Exemple minimal de repository :

```php
final class FormationRepository extends AbstractMongoRepository
{
    protected function getCollectionName(): string
    {
        return 'formations';
    }

    public function findByCategorie(string $categorie): array
    {
        return $this->collection->find(['categorie' => $categorie])->toArray();
    }
}
```

Côté front, appeler l'API avec `api('GET', '/api/...')` (dans `public/js/api.js`) et afficher les
données avec `textContent` ou le gabarit `` html`...` `` de `public/js/ui.js`, qui échappe tout, jamais en collant du texte brut dans `innerHTML`.

## Comptes de démonstration

Tous les comptes sont dans la base Atlas commune. Il n'y a pas de mode démo : on se connecte avec
de vrais comptes, et chaque page lit et écrit les vraies données.

| Rôle | Email | Mot de passe |
|---|---|---|
| Administrateur | `admin@example.test` | dans `database/demo_credentials.local.txt` (créé par `create_database.py`) |
| Formateur | `formateur01@example.test` | idem |
| Étudiant | `etudiant001@example.test` | idem |
| Administrateur (tests du front) | `hugo.admin@moncampus.test` | dans `database/comptes-test.local.txt` |
| Formateur (tests du front) | `formateur02@example.test` | idem |
| Étudiant (tests du front) | `etudiant002@example.test` | idem |

Les mots de passe ne sont **jamais** dans Git (fichiers `*.local.txt` ignorés) : demandez-les à la
personne qui a créé les comptes, par message privé. Un administrateur peut aussi créer un compte
depuis la page **Comptes** du site, ou réactiver un compte désactivé.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| Accueil : « Service indisponible » | Le serveur Symfony n'est pas lancé sur le port 8000, ou la base est injoignable : ouvrir <http://127.0.0.1:8000/api/health> pour savoir lequel |
| `/api/health` : base en erreur avec Atlas | Votre IP n'est pas autorisée (Atlas > Network Access), pas d'internet, ou adresse incorrecte dans `backend/.env.local` |
| `bad auth : authentication failed` | Mauvais utilisateur ou mot de passe Atlas (Atlas > Database Access), ou caractère spécial non encodé |
| `/api/health` : base en erreur en local | Le service MongoDB est arrêté : `services.msc` > MongoDB > Démarrer |
| Connexion : « Email ou mot de passe incorrect » avec le bon mot de passe | Compte désactivé (page **Comptes**), ou plus de 5 essais en une minute : patienter |
| `Class "MongoDB\Client" not found` ou `ext-mongodb` manquant | Extension PHP mongodb absente : voir l'étape 1 |
| `mongosh` introuvable | Rouvrir le terminal après l'installation (le PATH est mis à jour) |
