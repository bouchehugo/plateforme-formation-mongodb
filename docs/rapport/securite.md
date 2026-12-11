# Rapport · Sécurité de l'application

> Partie « Sécurité de l'application » du rapport technique (§15 du sujet). Chaque mesure renvoie au
> fichier qui la met en œuvre, pour pouvoir la montrer au jury.

## 1. Authentification

- **Connexion par jeton JWT** (bundle LexikJWTAuthentication). `POST /api/login` reçoit
  `{"email", "password"}` et renvoie un jeton signé avec une clé privée RSA propre à chaque poste
  (`backend/config/jwt/*.pem`, jamais commitée). Le front l'envoie ensuite dans l'en-tête
  `Authorization: Bearer <jeton>`.
- **Sans session côté serveur** (`stateless: true` dans `backend/config/packages/security.yaml`) :
  aucune session à voler ni à fixer. Le jeton expire au bout d'**une heure** (`token_ttl: 3600`).
- **Compte désactivé bloqué immédiatement** : à chaque requête, `MongoUserProvider` recharge le compte
  depuis MongoDB. Un compte passé en `inactif` est refusé même si son jeton n'a pas expiré.
- **Côté navigateur**, le jeton est gardé dans le `sessionStorage`, effacé à la fermeture de
  l'onglet. Une réponse 401 vide la session et renvoie à la page de connexion
  (`frontend/public/js/api.js`).

## 2. Mots de passe

- **Chiffrement à sens unique** : les mots de passe sont stockés hachés avec bcrypt
  (`password_hashers: auto` de Symfony, et `bcrypt` dans `database/create_database.py`). On ne peut
  pas retrouver un mot de passe à partir de la base.
- **8 caractères minimum** à la création d'un compte (`Dto/CreationCompte.php`).
- **Protection contre le « brute force »** : 5 essais ratés par minute pour un même email et une même IP,
  puis réponse 429 « Trop de tentatives » (`login_throttling` dans `security.yaml`).
- **Un seul message d'échec** (« Email ou mot de passe incorrect. ») pour un email inconnu, un mauvais
  mot de passe ou un compte inactif : on ne révèle pas quels emails ont un compte
  (`EventListener/EchecConnexionListener.php`).

## 3. Rôles et protection des routes

- **Toutes les routes `/api` exigent un jeton valide**, sauf `/api/login` et `/api/health`
  (`access_control` dans `security.yaml`).
- **Rôles** : `ROLE_ADMIN`, `ROLE_FORMATEUR`, `ROLE_ETUDIANT`. Les routes de gestion sont réservées à
  l'administrateur par l'attribut `#[IsGranted('ROLE_ADMIN')]` (étudiants, formateurs, création et
  modification des formations, comptes, statistiques).
- **Droits sur une ressource précise, par voters** :
  - `InscriptionVoter` : un étudiant ne voit que **ses** inscriptions et notes (RG05) ; il n'annule
    que **les siennes**, jusqu'à la date de début (RG08) ; un formateur ne note que les inscrits actifs
    de **ses** formations (RG05).
  - `FormationVoter` : seuls l'administrateur et le formateur responsable voient les inscrits d'une formation.
- **Un étudiant ne s'inscrit que lui-même** : l'API prend son profil dans le jeton et ignore tout
  `etudiantId` envoyé dans la requête (`Controller/InscriptionController.php`).
- **Un étudiant ne voit dans le catalogue que les formations publiées et à venir** (`Repository/FormationRepository.php`).
- **Côté front**, chaque page vérifie le rôle et renvoie ailleurs un utilisateur non autorisé
  (`initPage` dans `frontend/public/js/layout.js`). C'est un confort d'affichage : **la vraie protection
  est dans l'API**, qui refait toutes les vérifications et répond 403.

## 4. Validation des données

- **Toutes les données reçues sont validées avant d'arriver à MongoDB**, avec `#[MapRequestPayload]`
  et les contraintes du composant Validator dans les DTO (`backend/src/Dto/`) : champs obligatoires,
  format d'email, longueurs maximales, niveau parmi L1 à M2, statut autorisé, prix positif ou nul,
  durée et capacité positives, date de fin postérieure ou égale à la date de début, note entre 0 et 20.
- **Règles de gestion vérifiées par le serveur** : doublon d'inscription, capacité maximale,
  suppression contrôlée d'une formation qui a des inscriptions (archivage proposé), d'un formateur
  responsable de formations ou d'un étudiant qui a un historique (`Service/`).
- **Unicité garantie par la base** : index uniques sur les emails. Un doublon (erreur MongoDB 11000)
  est transformé en message clair (« Un profil existe déjà avec cet email. »).
- **Côté front**, les formulaires vérifient aussi les champs (HTML5 : `required`, `min`, `max`,
  `type="email"`) pour éviter un aller-retour inutile, et affichent chaque erreur sous son champ.

## 5. Protection contre les injections NoSQL

Une injection NoSQL consiste à envoyer un **objet** au lieu d'une valeur, par exemple
`{"email": {"$ne": ""}}` pour contourner un filtre.

- **Les DTO sont typés** (`string`, `float`) : un objet ou un tableau envoyé à la place d'un texte est
  refusé (422) avant toute requête.
- **Les identifiants sont vérifiés** (24 caractères hexadécimaux) avant d'être convertis en `ObjectId`
  (`Util/Bson.php`, `Util/ListeMongo.php`). Un identifiant invalide donne 404 (ou 400 dans un filtre),
  jamais une erreur MongoDB.
- **Recherche par expression régulière sécurisée** : le texte saisi est échappé avec `preg_quote`
  et limité à 100 caractères avant de construire la `Regex` (`Util/ListeMongo::recherche`). Un
  utilisateur ne peut donc pas injecter ses propres motifs.
- **Filtres et tris sur liste blanche** : seules des valeurs et des colonnes prévues sont utilisées
  (`ListeMongo::choix` et `ListeMongo::tri`). Une valeur de filtre inconnue est refusée (400) ;
  une colonne de tri inconnue est remplacée par le tri par défaut.

## 6. Protection contre le XSS et équivalent de `htmlspecialchars()`

Le XSS consiste à faire exécuter du JavaScript dans le navigateur d'un autre utilisateur, par exemple
en saisissant `<script>…</script>` comme nom.

- **L'API ne renvoie que du JSON**, jamais de HTML.
- **Le front échappe toutes les données avant de les afficher**. La fonction `echapper()` de
  `frontend/public/js/ui.js` remplace `&`, `<`, `>`, `"` et `'` par `&amp;`, `&lt;`, `&gt;`, `&quot;`
  et `&#039;`, **exactement comme `htmlspecialchars()` en PHP**. Toutes les pages construisent leur
  HTML avec le gabarit `` html`...` ``, qui applique `echapper()` à chaque valeur automatiquement,
  ou avec `element.textContent`, qui n'interprète jamais le HTML.
- **Test réalisé** : un prénom saisi `<b>Léa</b>` s'affiche tel quel, en texte, et n'est pas mis en gras.

## 7. Erreurs et informations sensibles

- **Erreurs en JSON simple** : `{"code", "message", "erreurs"}` (`EventListener/ApiExceptionListener.php`).
- **Aucune trace technique envoyée au navigateur** : pas de chemin de fichier ni de message interne de
  Symfony ou de MongoDB. Une erreur imprévue donne « Erreur interne du serveur. » et le détail est écrit
  dans les journaux du serveur.
- **Messages rédigés pour l'utilisateur** : les messages métier ne citent ni route, ni méthode HTTP, ni
  rôle interne, ni nom de champ (« Archivez-la plutôt avec le bouton « Archiver ». »). En dernier
  rempart, le front (`api.js`) remplace tout message qui contiendrait du vocabulaire technique par
  « La demande n'a pas pu aboutir. Réessayez dans quelques instants. ».

## 8. Secrets et configuration

- **Aucun secret dans Git** : l'adresse de la base Atlas (qui contient son mot de passe), la phrase
  secrète du JWT et les clés JWT sont dans `backend/.env.local` et `backend/config/jwt/`, ignorés par Git.
  Les identifiants de démonstration générés localement (`*.local.txt`) le sont aussi.
- **CORS limité** : l'API n'accepte les appels du navigateur que depuis `localhost` ou `127.0.0.1`
  (`CORS_ALLOW_ORIGIN` dans `backend/.env`), donc depuis le front MonCampus.
- **En production**, il faudrait en plus servir le site en **HTTPS**, pour que le jeton et les mots de
  passe ne circulent jamais en clair, et restreindre CORS au nom de domaine du site.

### 8.1 Connexion Atlas et gestion depuis le site

Le navigateur ne se connecte jamais directement à Atlas. `frontend/server.js` publie seulement l’adresse
de l’API dans `/config.js`; `frontend/public/js/api.js` envoie les requêtes JSON à Symfony. Le service
`MongoDB\Client` de `backend/config/services.yaml` lit `MONGODB_URL` depuis `backend/.env.local`,
sélectionne `MONGODB_DB=plateforme_formation` et injecte la base dans les repositories. Seul le serveur
backend connaît donc l’URI Atlas. La route `GET /api/health` vérifie la connexion par `ping` et renvoie
un état, sans divulguer l’URI.

Atlas contrôle l’accès par l’utilisateur de la base (Database Access) et les adresses IP autorisées
(Network Access). Sur le site, l’administrateur crée ou modifie une formation par les routes
`POST /api/formations` et `PUT /api/formations/{id}` : `FormationController` vérifie son rôle et valide
les champs avant que `FormationRepository` n’exécute `insertOne` ou `updateOne`. Les autres rôles
disposent uniquement de leurs opérations autorisées. Les schémas MongoDB et les index restent une
seconde barrière même si une écriture provient d’un script ou de Compass.

**Extraits du code réel, sans identifiants** (`backend/config/services.yaml` et `backend/src/Repository/FormationRepository.php`) :

```yaml
MongoDB\Client:
    arguments:
        - '%mongodb.url%'
        - { serverSelectionTimeoutMS: 5000 }
MongoDB\Database:
    factory: ['@MongoDB\Client', 'selectDatabase']
    arguments:
        - '%mongodb.db%'
```

```php
return $this->collection->insertOne($formation + ['placesOccupees' => 0])->getInsertedId();
```

L’URI réelle et le mot de passe restent exclusivement dans `backend/.env.local`, qui est ignoré par Git.

### 8.2 Captures du projet Atlas

Les vues suivantes montrent la configuration et les données observées au moment des captures.
Les comptes de base et leurs droits sont distincts des comptes utilisés pour se connecter à MonCampus.

**Vue du cluster Atlas.** La vue du projet TP_MongoDB présente le cluster actif, sa configuration et les indicateurs de connexions et d’activité. Le bouton Connect permet de préparer une connexion ; Browse collections ouvre les données.

<img src="captures-atlas/01-cluster.png" alt="Vue du cluster Atlas" width="650">

**Collections de plateforme_formation.** Data Explorer présente les six collections de la base partagée, ainsi que le nombre de documents, leur taille et leurs index. Ces valeurs correspondent à l’état de la base au moment de la capture et évoluent avec les opérations.

<img src="captures-atlas/02-collections.png" alt="Collections de plateforme_formation" width="650">

**Documents de la collection etudiants.** L’onglet Documents montre des profils étudiants sous forme de documents : identifiant ObjectId, date, adresse de démonstration, niveau et statut. La barre de recherche permet de filtrer les documents ; les onglets donnent accès aux agrégations, index et règles de validation.

<img src="captures-atlas/03-etudiants.png" alt="Documents de la collection etudiants" width="650">

**Utilisateurs de la base et rôles.** Database Users présente les utilisateurs MongoDB et leurs rôles : deux comptes disposent notamment de readWrite et dbAdmin sur plateforme_formation, tandis qu’un compte possède atlasAdmin. Ces comptes de base sont distincts des comptes de connexion à MonCampus.

<img src="captures-atlas/04-utilisateurs.png" alt="Utilisateurs de la base et rôles" width="650">

**Liste des adresses IP autorisées.** IP Access List affiche les origines réseau autorisées à joindre le cluster et leur état. Ici une adresse individuelle est active au moment de la capture. L’autorisation réseau complète l’authentification de l’utilisateur MongoDB.

<img src="captures-atlas/05-acces-reseau.png" alt="Liste des adresses IP autorisées" width="650">

## 9. Ce qui pourrait être amélioré

- Jeton de rafraîchissement (refresh token) pour ne pas reconnecter l'utilisateur toutes les heures.
- Journal des actions sensibles (suppression, désactivation de compte) pour garder une trace des modifications.
- En-têtes de sécurité HTTP côté front (Content-Security-Policy), pour bloquer tout script externe.
