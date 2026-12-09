## Ce que fait cette PR

<!-- En une ou deux phrases. -->

## Comment tester

<!-- Les étapes pour vérifier que ça marche (page à ouvrir, route à appeler, script à lancer). -->

## Vérifications

- [ ] Testé en local (Symfony + MongoDB)
- [ ] Pas de `vendor/`, `var/`, `assets/vendor/` ni de fichier `.env.local` dans les changements
- [ ] Les données affichées passent par `{{ }}` dans Twig, sans `|raw` sur des données utilisateur
- [ ] Les entrées utilisateur sont validées côté serveur
