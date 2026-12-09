# Plateforme de formation · Projet Master 1 MongoDB

Application web pour une école : gestion des étudiants, des formateurs, des formations, des
inscriptions et des notes, avec trois profils (administrateur, formateur, étudiant), un tableau
de bord et des statistiques. Base de données imposée : **MongoDB**.

## Équipe

| Rôle (sujet) | Qui | Périmètre |
|---|---|---|
| Étudiant 1 · Base de données et backend | Valentin | Modélisation MongoDB, collections, peuplement, CRUD, agrégations, index et performances |
| Étudiant 2 · Développement de l'application | Ben | Architecture, backend, authentification, rôles, règles de gestion, sécurité |
| Étudiant 3 · Interface et statistiques | Hugo | Pages HTML/CSS, tableau de bord, graphiques, tests fonctionnels, documentation |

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
               MongoDB (port 27017, base plateforme_formation)
```

- **Back** : Symfony ne renvoie que du JSON. Les requêtes MongoDB (`find`, `insertOne`,
  `updateMany`, `aggregate`...) sont écrites directement dans les classes de `backend/src/Repository/`,
  sans ODM, pour pouvoir les montrer et les expliquer au jury.
- **Front** : Node.js sert les pages de `frontend/public/`. Le JavaScript de chaque page appelle l'API.
- **Base** : script Python reproductible dans `database/` ; `init.js` reste disponible pour créer seulement les collections vides.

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
| Composer | 2.x | `composer --version` |
| Symfony CLI (conseillé) | 5.x | `symfony version` |
| Node.js | 22.9 ou plus | `node -v` |
| MongoDB Community Server | 8 ou plus | service Windows « MongoDB » démarré |
| Python | 3.10 ou plus | `python --version` |

MongoDB s'installe avec winget :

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
git clone --branch MongoDB https://github.com/bouchehugo/plateforme-formation-mongodb.git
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
python database/create_database.py
python database/verify_database.py
```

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

Ouvrir <http://localhost:3000>. La page d'accueil doit afficher **API Symfony : En ligne** et
**Base MongoDB : Connectée**, avec le nombre de documents de chaque collection.

Vérifier l'API seule : <http://127.0.0.1:8000/api/health>.

### Réglages locaux

Pour changer une valeur sur votre PC sans la commiter :

- back : créer `backend/.env.local` (ex. `MONGODB_URL=mongodb://127.0.0.1:27018`) ;
- front : copier `frontend/.env.example` en `frontend/.env`.

Ces deux fichiers sont ignorés par Git.

### Clés JWT (connexion), une fois par poste

L'API signe les jetons de connexion avec une paire de clés propre à chaque PC (`backend/config/jwt/*.pem`, jamais commitées).

1. Dans `backend/.env.local`, ajouter une phrase secrète longue : `JWT_PASSPHRASE=une_phrase_longue_et_aleatoire`.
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

**Branches déjà créées**

| Branche | Pour | Qui |
|---|---|---|
| `docs/cahier-des-charges` | Le cahier des charges, le diagramme des cas d'utilisation et les premiers diagrammes du modèle de données. Les fichiers vont dans `docs/` (voir `docs/README.md`). Une fois terminé, ouvrir une Pull Request vers `develop`. | Val et Ben |

Pour la récupérer :

```powershell
git fetch
```

```powershell
git switch docs/cahier-des-charges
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
| Une page du site | `frontend/public/xxx.html` + `frontend/public/js/xxx.js` |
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

Côté front, appeler l'API avec `apiFetch('/api/...')` (dans `public/js/api.js`) et afficher les
données avec `textContent` ou `echapperHtml()`, jamais en collant du texte brut dans `innerHTML`.

## Comptes de démonstration

Après `python database/create_database.py`, lire le mot de passe généré dans `database/demo_credentials.local.txt` (fichier local exclu de Git). Les trois emails sont `admin@example.test`, `formateur01@example.test` et `etudiant001@example.test`.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| Accueil : « Impossible de joindre l'API » | Le serveur Symfony n'est pas lancé sur le port 8000 |
| Accueil : « Base MongoDB : Erreur » | Le service MongoDB est arrêté : `services.msc` > MongoDB > Démarrer |
| `Class "MongoDB\Client" not found` ou `ext-mongodb` manquant | Extension PHP mongodb absente : voir l'étape 1 |
| `mongosh` introuvable | Rouvrir le terminal après l'installation (le PATH est mis à jour) |
