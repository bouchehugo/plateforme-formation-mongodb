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
    if not uri.startswith("mongodb+srv://") or "<" in uri or ">" in uri:
        print("URI Atlas incomplète. Aucune base n'a été créée.", file=sys.stderr)
        raise SystemExit(1)

    os.environ["MONGODB_URL"] = uri
    os.environ["MONGODB_DB"] = "plateforme_formation"

    from create_database import main as create_database
    create_database()
    import verify_database  # Effectue les contrôles en lecture seule.


if __name__ == "__main__":
    main()
