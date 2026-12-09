"""Initialise la base Atlas sans afficher l'URI de connexion à l'écran.

Depuis la racine du dépôt : python database/setup_atlas.py
"""

import getpass
import os
import sys


def main() -> None:
    print("Copiez l'URI depuis Atlas > Connect > Drivers.")
    print("Remplacez <db_password> par le nouveau mot de passe avant de la coller ici.")
    uri = getpass.getpass("URI Atlas (saisie masquée) : ").strip()
    if not uri:
        print("Aucune URI reçue. Copiez l'adresse complète, collez-la avec Ctrl+V ou un clic droit, puis appuyez sur Entrée. La saisie ne s'affiche pas.", file=sys.stderr)
        raise SystemExit(1)
    if not uri.startswith("mongodb+srv://"):
        print("Le texte collé n'est pas une URI Atlas. Copiez uniquement l'adresse qui commence par mongodb+srv://.", file=sys.stderr)
        raise SystemExit(1)
    if "<" in uri or ">" in uri or "..." in uri:
        print("L'URI contient encore un emplacement à remplacer. Insérez le nouveau mot de passe dans la copie locale de l'adresse.", file=sys.stderr)
        raise SystemExit(1)

    os.environ["MONGODB_URL"] = uri
    os.environ["MONGODB_DB"] = "plateforme_formation"

    from create_database import main as create_database
    create_database()
    import verify_database  # Effectue les contrôles en lecture seule.


if __name__ == "__main__":
    main()
