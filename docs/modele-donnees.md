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

## Règles appliquées dans Symfony

MongoDB n'impose pas de clés étrangères. L'API vérifie donc les références, le rôle et la propriété des données, les dates, le prix, les règles d'annulation et d'archivage.

La capacité maximale est garantie par une **réservation atomique** de la place : `findOneAndUpdate` n'incrémente `placesOccupees` que si `placesOccupees < capaciteMax`, que la formation est publiée et qu'elle n'a pas commencé. La création de l'inscription suit, **dans une transaction** : la base de l'équipe est un cluster MongoDB Atlas, donc un replica set, et la réservation et l'inscription réussissent ou échouent ensemble. Sur un serveur local autonome, sans transaction possible, l'API rend la place (`$inc: -1`) si la création de l'inscription échoue. L'annulation suit le même principe : statut `annulee` et place rendue dans la même transaction.

La [source Mermaid du diagramme](diagrammes/modele_mongodb.mmd) et les [scripts reproductibles](../database/README.md) sont versionnés avec le projet.
