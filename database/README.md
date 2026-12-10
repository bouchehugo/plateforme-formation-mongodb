# Base de données MongoDB

Base : `plateforme_formation` sur `mongodb://127.0.0.1:27017`. Les variables `MONGODB_URL` et `MONGODB_DB` permettent de changer ces valeurs. Elles correspondent à celles du backend Symfony.

## Recréer la base sur chaque poste

Depuis la racine du dépôt, après avoir démarré MongoDB :

```powershell
python -m pip install -r database/requirements.txt
python database/create_database.py
python database/verify_database.py
```

Le script `create_database.py` est relançable. Il crée les **six collections** (`utilisateurs`, `administrateurs`, `etudiants`, `formateurs`, `formations`, `inscriptions`), leurs validateurs et index, puis ajoute les données de démonstration manquantes : 1 administrateur, 100 étudiants, 20 formateurs, 30 formations, 200 inscriptions et trois comptes de rôles différents. Il ne supprime pas les données existantes. `verify_database.py` vérifie les volumes, références, notes, inscriptions actives et capacités.

Un mot de passe aléatoire commun aux trois comptes de démonstration est écrit sur chaque poste dans `database/demo_credentials.local.txt`. Ce fichier est ignoré par Git. Les adresses de connexion sont `admin@example.test`, `formateur01@example.test` et `etudiant001@example.test`. **Ne poussez jamais le fichier d'identifiants sur GitHub.**

Le script `init.js` reste disponible si seule la création de collections vides via `mongosh` est souhaitée ; pour une installation complète, utilisez `create_database.py`.

### Initialiser le cluster Atlas depuis CMD

Dans l'invite de commandes Windows, après avoir installé les dépendances, lancer `python database/setup_atlas.py`. Coller l'URI `mongodb+srv://…` copiée depuis Atlas, même si elle contient encore `<db_password>` : le script demande alors le mot de passe séparément, avec une **saisie masquée**, puis crée et vérifie `plateforme_formation`. Il encode le mot de passe pour l'URI. Ne copiez jamais l'URI avec mot de passe dans GitHub, une capture d'écran ou une conversation.

## Voir la base dans MongoDB Compass

Base commune de l'équipe : dans Compass, **Add new connection**, coller l'adresse Atlas
`mongodb+srv://…` (la même que dans `backend/.env.local`), puis **Connect**.
Base locale : se connecter avec `mongodb://127.0.0.1:27017`. Ouvrir ensuite la base `plateforme_formation`. Les six collections apparaissent dans la barre latérale. La collection `administrateurs` contient le profil de l'admin ; `utilisateurs` contient son compte et le rôle `ROLE_ADMIN`.

## Modèle et limites

Pour le rapport, le [benchmark des index](../docs/index-et-performances.md) compare les plans `COLLSCAN` et `IXSCAN` et fournit une démonstration isolée de `updateMany` et `deleteMany`.

Le [modèle détaillé](../docs/modele-donnees.md) et le [diagramme](../docs/diagrammes/diagramme_bdd_mongodb.png) documentent les champs et références. Les emails sont uniques dans chaque collection concernée. L'index unique partiel des inscriptions interdit deux inscriptions **actives** pour le même étudiant et la même formation ; une inscription annulée reste dans l'historique.

MongoDB ne vérifie pas les références entre collections : le backend Symfony doit contrôler l'existence des documents et les autorisations. L'écriture du compteur `placesOccupees` et de l'inscription doit être atomique dans une transaction MongoDB pour garantir la dernière place en cas de concurrence. Une transaction requiert un replica set ; un serveur autonome local ne fournit pas cette garantie.
