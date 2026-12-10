# Modèle de données MongoDB

![Diagramme des six collections](diagrammes/diagramme_bdd_mongodb.png)

Le modèle utilise la base `plateforme_formation` et six collections. Les cinq collections minimales du sujet sont conservées ; `administrateurs` rend le profil administrateur explicite. Le compte de connexion reste séparé du profil métier.

| Collection | Champs principaux | Références |
| --- | --- | --- |
| `utilisateurs` | `_id`, `email`, `passwordHash`, `roles[]`, `statut`, `typeProfil`, `profilId`, `createdAt` | `profilId` vers le profil administrateur, formateur ou étudiant selon `typeProfil` |
| `administrateurs` | `_id`, `nom`, `prenom`, `email`, `createdAt`, `statut` | Référencé par `utilisateurs` |
| `etudiants` | `_id`, `nom`, `prenom`, `email`, `niveau`, `createdAt`, `statut` | Référencé par `utilisateurs` et `inscriptions` |
| `formateurs` | `_id`, `nom`, `prenom`, `email`, `specialite`, `statut` | Référencé par `utilisateurs` et `formations` |
| `formations` | `_id`, `titre`, `description`, `categorie`, `prix`, `dureeHeures`, `capaciteMax`, `formateurId`, `dateDebut`, `dateFin`, `statut`, `placesOccupees` | `formateurId` vers `formateurs` |
| `inscriptions` | `_id`, `etudiantId`, `formationId`, `dateInscription`, `statut`, `note`, `dateAnnulation` | `etudiantId` vers `etudiants` ; `formationId` vers `formations` |

Les identifiants et références sont des `ObjectId`, les dates des dates BSON et le prix un `Decimal128`. `dureeHeures` exprime la durée en heures. La note facultative est intégrée à l'inscription, car elle appartient au couple étudiant–formation. Les profils et formations sont référencés pour éviter les copies de données et permettre les jointures `$lookup`.

## Règles garanties par la base

- Validateurs : champs obligatoires, types, statut et note comprise entre 0 et 20.
- Emails uniques dans `utilisateurs`, `administrateurs`, `etudiants` et `formateurs`.
- Profil utilisateur unique lorsqu'un `profilId` est présent.
- Index unique partiel sur `(etudiantId, formationId)` pour les inscriptions au statut `active`.
- Index de recherche sur `(categorie, statut, dateDebut)` et `formateurId` pour les formations ; `(formationId, statut)` et `(etudiantId, statut)` pour les inscriptions.

## Règles à appliquer dans Symfony

MongoDB n'impose pas de clés étrangères. L'application doit vérifier les références, le rôle et la propriété des données, les dates, le prix, les règles d'annulation et d'archivage. La capacité maximale exige une réservation atomique du compteur et la création de l'inscription dans une transaction sur un replica set. Le serveur MongoDB local autonome utilisé pour les données de démonstration ne fournit pas cette transaction.

La [source Mermaid du diagramme](diagrammes/modele_mongodb.mmd) et les [scripts reproductibles](../database/README.md) sont versionnés avec le projet.
