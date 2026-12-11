# Documentation du projet

| Livrable | Emplacement | Responsable |
|---|---|---|
| Cahier des charges et diagrammes UML | `cahier-des-charges/` | Étudiants 1 et 2 |
| Modèle de données MongoDB | `modele-donnees.md` + `diagrammes/` | Étudiant 1 |
| Index et mesure des performances | `index-et-performances.md` | Étudiant 1 |
| Contrat de l'API (routes, formats, erreurs) | `api-contrat.md` | Étudiants 2 et 3 |
| Rapport technique (20 pages, Word et PDF) | `rapport/Rapport_technique_MonCampus.docx` | Tous, coordonné par l'Étudiant 3 |
| Présentation de soutenance (15 diapositives, notes de l'orateur incluses) | `rapport/Soutenance_MonCampus.pptx` | Tous |

Le cahier des charges et les diagrammes ont été réalisés sur la branche `docs/cahier-des-charges`,
puis fusionnés dans `develop`. Il a été mis à jour à la fin du projet pour correspondre à la version
finale : base MongoDB Atlas, transactions, décisions retenues sur les règles de gestion.

Le diagramme du modèle de données est exporté en PNG, avec sa source Mermaid (`diagrammes/modele_mongodb.mmd`)
pour pouvoir le modifier.
