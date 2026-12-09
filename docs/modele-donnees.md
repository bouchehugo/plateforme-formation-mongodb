# Modèle de données MongoDB

> À compléter par l'Étudiant 1 : champs et types de chaque collection, exemple de document,
> choix entre documents imbriqués et références, et justification de chaque choix.

## Collections obligatoires

- `utilisateurs` : comptes de connexion (email, mot de passe chiffré, rôle)
- `etudiants`
- `formateurs`
- `formations`
- `inscriptions`

## Données minimales imposées par le sujet

- **Étudiant** : nom, prénom, email unique, niveau, date de création, statut
- **Formateur** : nom, prénom, email unique, spécialité, statut
- **Formation** : titre, description, catégorie, prix, durée, capacité maximale, formateur responsable, dates de début et de fin, statut
- **Inscription** : référence étudiant, référence formation, date d'inscription, statut, note éventuelle
