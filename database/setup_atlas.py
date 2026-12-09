"""Initialise la base Atlas sans afficher l'URI de connexion à l'écran.

Depuis la racine du dépôt : python database/setup_atlas.py
"""

import getpass
import os
import sys
from urllib.parse import quote

from pymongo.errors import OperationFailure


def prepare_uri(uri: str) -> str:
    uri = uri.strip()
    if not uri:
        raise ValueError("Aucune URI reçue. Copiez l'adresse complète, collez-la avec Ctrl+V ou un clic droit, puis appuyez sur Entrée. La saisie ne s'affiche pas.")
    if not uri.startswith("mongodb+srv://"):
        raise ValueError("Le texte collé n'est pas une URI Atlas. Copiez uniquement l'adresse qui commence par mongodb+srv://.")
    if "<db_username>" in uri:
        username = input("Nom d'utilisateur de la base Atlas : ").strip()
        if not username:
            raise ValueError("Le nom d'utilisateur Atlas est vide.")
        uri = uri.replace("<db_username>", quote(username, safe=""))
    for placeholder in ("<db_password>", "<password>"):
        if placeholder in uri:
            password = getpass.getpass("Nouveau mot de passe Atlas (saisie masquée) : ").strip()
            if not password:
                raise ValueError("Le mot de passe Atlas est vide.")
            uri = uri.replace(placeholder, quote(password, safe=""))
    if "<" in uri or ">" in uri or "..." in uri:
        raise ValueError("L'URI contient encore un emplacement à remplacer. Copiez l'adresse fournie par Atlas, pas un exemple.")
    return uri


def main() -> None:
    print("Copiez l'URI depuis Atlas > Connect > Drivers.")
    print("Vous pouvez la coller avec <db_password> : le mot de passe sera demandé séparément.")
    try:
        uri = prepare_uri(getpass.getpass("URI Atlas (saisie masquée) : "))
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(1)

    os.environ["MONGODB_URL"] = uri
    os.environ["MONGODB_DB"] = "plateforme_formation"

    from create_database import main as create_database
    try:
        create_database()
    except OperationFailure as exc:
        if exc.code == 8000:
            print("Atlas a répondu, mais l'authentification a échoué. Vérifiez dans Database Users le nom d'utilisateur indiqué par l'URI et le nouveau mot de passe, puis relancez le script.", file=sys.stderr)
            raise SystemExit(2) from None
        raise
    import verify_database  # Effectue les contrôles en lecture seule.


if __name__ == "__main__":
    main()
