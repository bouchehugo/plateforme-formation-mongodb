# Plateforme de formation · Projet Master 1 MongoDB

Application web pour une école : gestion des étudiants, des formateurs, des formations, des
inscriptions et des notes, avec trois profils (administrateur, formateur, étudiant), un tableau
de bord et des statistiques. Base de données imposée : **MongoDB**.

## Équipe

| Rôle (sujet) | Qui | Périmètre |
|---|---|---|
| Étudiant 1 · Base de données et backend | Valentin | Modélisation MongoDB, collections, peuplement, CRUD, agrégations, index et performances |
| Étudiant 2 · Développement de l'application | Ben | Architecture, backend, authentification, rôles, règles de gestion, sécurité |
| Étudiant 3 · Interface et statistiques | Hugo | Pages Twig/CSS, tableau de bord, graphiques, tests fonctionnels, documentation |

Chacun doit pouvoir expliquer tout le projet à la soutenance : lisez le code des autres.

## Architecture

```
Navigateur ──> backend/ (Symfony 7.4, port 8000)
                  │  contrôleurs → templates Twig (Bootstrap, Chart.js)
                  │  services métier → repositories
                  │  bibliothèque officielle mongodb/mongodb
                  ▼
               MongoDB (port 27017, base plateforme_formation)
```

- **Application** : Symfony génère les pages avec Twig. Un seul serveur à lancer.
- **Requêtes MongoDB** : `find`, `insertOne`, `updateMany`, `aggregate`... sont écrites directement
  dans les classes de `backend/src/Repository/`, sans ODM, pour pouvoir les montrer et les expliquer au jury.
- **CSS / JS** : Bootstrap et Chart.js sont gérés par l'AssetMapper de Symfony (fichier `importmap.php`).
  Pas besoin de Node.js.
- **Base** : scripts `mongosh` dans `database/`.

## Structure du dépôt

```
backend/              application Symfony
  src/Controller/     contrôleurs : une route = une page (ou /api/... pour du JSON)
  src/Repository/     requêtes MongoDB, une classe par collection
  src/Service/        logique métier (règles de gestion, statistiques...)
  templates/          pages Twig (base.html.twig = menu + mise en page commune)
  assets/             app.js et styles/app.css, chargés sur toutes les pages
  importmap.php       bibliothèques JS/CSS (Bootstrap, Chart.js)
  config/             configuration (services.yaml déclare la connexion MongoDB)
  .env                variables par défaut (MONGODB_URL, MONGODB_DB)
database/             scripts mongosh : init, index, données de test, requêtes de démo
docs/                 cahier des charges, diagrammes, modèle de données, rapport, soutenance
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
| MongoDB Community Server | 8 ou plus | service Windows « MongoDB » démarré |
| mongosh | 2.x | `mongosh --version` |

MongoDB et mongosh s'installent avec winget :

```powershell
winget install --id MongoDB.Server -e
```

```powershell
winget install --id MongoDB.Shell -e
```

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

`composer install` télécharge aussi Bootstrap et Chart.js (commande `importmap:install` lancée automatiquement).

```powershell
mongosh database/init.js
```

### 4. Lancer l'application

```powershell
cd backend; symfony server:start --port=8000 --no-tls
```

Sans la CLI Symfony : `cd backend; php -S 127.0.0.1:8000 -t public`.

Ouvrir <http://127.0.0.1:8000>. La page d'accueil doit afficher **Application Symfony : En ligne** et
**Base MongoDB : Connectée**, avec le nombre de documents de chaque collection.

État de la base en JSON : <http://127.0.0.1:8000/api/health>.

Laisser ce terminal ouvert pendant qu'on travaille : chaque modification de code (PHP, Twig, CSS, JS)
est prise en compte au prochain rafraîchissement de la page (F5). Ctrl+C pour arrêter le serveur.

### Réglages locaux

Pour changer une valeur sur votre PC sans la commiter, créer `backend/.env.local`
(ex. `MONGODB_URL=mongodb://127.0.0.1:27018`). Ce fichier est ignoré par Git.

## Travailler avec Git

Le sujet note la régularité des commits, la participation des trois membres, les branches et les fusions.

**Branches**

- `main` : version stable, celle qu'on rend. On n'y pousse jamais directement.
- `develop` : intégration. Toutes les fonctionnalités y sont fusionnées.
- `feature/<sujet>` : une branche par fonctionnalité, créée depuis `develop`.
  Exemples : `feature/modele-donnees`, `feature/seed`, `feature/auth`, `feature/crud-etudiants`, `feature/dashboard`.
- `docs/<sujet>` : pour la documentation (cahier des charges, diagrammes).

**Branches déjà créées**

| Branche | Pour | Qui | État |
|---|---|---|---|
| `docs/cahier-des-charges` | Le cahier des charges et les diagrammes (fichiers dans `docs/`, voir `docs/README.md`) | Val et Ben | Fusionnée dans `develop` (PR #1) |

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

- Pas de commit de `vendor/`, `var/`, `assets/vendor/`, `.env.local` (déjà ignorés).
- `git pull` sur `develop` avant de créer une branche, pour partir du code à jour.
- Une PR = un sujet. Mieux vaut plusieurs petites PR qu'une énorme à la fin.

## Où coder selon son rôle

| Pour... | Fichiers |
|---|---|
| Une collection MongoDB (requêtes, agrégations) | `backend/src/Repository/XxxRepository.php`, qui hérite de `AbstractMongoRepository` |
| Une règle de gestion, un calcul de statistiques | `backend/src/Service/` |
| Une page (route + données) | `backend/src/Controller/XxxController.php` |
| Le HTML d'une page | `backend/templates/xxx/index.html.twig`, qui fait `{% extends 'base.html.twig' %}` |
| Le menu, la mise en page commune, les messages flash | `backend/templates/base.html.twig` |
| Authentification, rôles, accès | `backend/config/packages/security.yaml`, `backend/src/Security/` |
| Index, données de test, requêtes de démo | `database/` |
| Les styles communs | `backend/assets/styles/app.css` |
| Un graphique | Chart.js : `import { Chart } from 'chart.js/auto'` dans un fichier de `backend/assets/` |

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

Exemple minimal de page :

```php
#[Route('/formations', name: 'formations')]
public function index(FormationRepository $formations): Response
{
    return $this->render('formations/index.html.twig', [
        'formations' => $formations->findByCategorie('informatique'),
    ]);
}
```

Dans Twig, `{{ formation.titre }}` échappe automatiquement le HTML : c'est l'équivalent de
`htmlspecialchars()` demandé par le sujet. Ne jamais utiliser le filtre `|raw` sur des données
saisies par un utilisateur.

## Comptes de démonstration

À venir avec le script de peuplement (`database/seed.js`).

## Dépannage

| Symptôme | Cause probable |
|---|---|
| La page ne s'ouvre pas | Le serveur Symfony n'est pas lancé : voir l'étape 4 |
| `unable to listen on port 8000` | Un serveur Symfony tourne déjà : utiliser celui-là, ou Ctrl+C dans son terminal |
| Accueil : « Base MongoDB : Erreur » | Le service MongoDB est arrêté : `services.msc` > MongoDB > Démarrer |
| `Class "MongoDB\Client" not found` ou `ext-mongodb` manquant | Extension PHP mongodb absente : voir l'étape 1 |
| `mongosh` introuvable | Rouvrir le terminal après l'installation (le PATH est mis à jour) |
