# Documentation du projet

| Livrable | Emplacement | Responsable |
|---|---|---|
| Cahier des charges et diagrammes UML | `cahier-des-charges/` | Étudiants 1 et 2 |
| Modèle de données MongoDB | `modele-donnees.md` + `diagrammes/` | Étudiant 1 |
| Index et mesure des performances | `index-et-performances.md` | Étudiant 1 |
| Contrat de l'API (routes, formats, erreurs) | `api-contrat.md` | Étudiants 2 et 3 |
| Rapport technique (23 pages, Word et PDF) | `rapport/Rapport_technique_MonCampus.docx` | Tous, coordonné par l'Étudiant 3 |
| Présentation de soutenance (18 diapositives) | `rapport/Soutenance_MonCampus.pptx` | Tous |
| Captures de la configuration Atlas | `rapport/captures-atlas/` | Étudiant 1 |

Le cahier des charges et les diagrammes ont été réalisés sur la branche `docs/cahier-des-charges`,
puis fusionnés dans `develop`. Il a été mis à jour à la fin du projet pour correspondre à la version
finale : base MongoDB Atlas, transactions, décisions retenues sur les règles de gestion.

Le diagramme du modèle de données est exporté en PNG, avec sa source Mermaid (`diagrammes/modele_mongodb.mmd`)
pour pouvoir le modifier.
