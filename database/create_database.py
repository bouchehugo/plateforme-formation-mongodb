"""Create and seed the isolated Master 1 training-platform MongoDB database.

Run with: python create_database.py
Requires: pip install -r requirements.txt
The script never drops a collection and only writes to DB_NAME.

Option --rafraichir : remplace les données de démonstration déjà présentes (étudiants, formateurs,
formations et inscriptions du jeu de données) par la version actuelle de jeu_de_donnees.py.
Les emails, les identifiants, les comptes de connexion et les données ajoutées à la main sont conservés.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import secrets
from collections import Counter
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import bcrypt
from bson import Decimal128, ObjectId
from pymongo import ASCENDING, MongoClient
from pymongo.errors import CollectionInvalid

import jeu_de_donnees as jeu

DB_NAME = os.environ.get("MONGODB_DB", "plateforme_formation")
URI = os.environ.get("MONGODB_URL") or os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
ROOT = Path(__file__).parent


def oid(kind: str, number: int) -> ObjectId:
    return ObjectId(hashlib.sha256(f"formation-m1:{kind}:{number}".encode()).digest()[:12])


def schema(required: list[str], properties: dict) -> dict:
    return {"$jsonSchema": {"bsonType": "object", "required": required, "properties": properties}}


S = {
    "utilisateurs": schema(
        ["email", "passwordHash", "roles", "statut", "typeProfil", "createdAt"],
        {
            "email": {"bsonType": "string", "pattern": r"^[^@\s]+@[^@\s]+\.[^@\s]+$"},
            "passwordHash": {"bsonType": "string"},
            "roles": {"bsonType": "array", "minItems": 1, "items": {"enum": ["ROLE_ADMIN", "ROLE_FORMATEUR", "ROLE_ETUDIANT"]}},
            "statut": {"enum": ["actif", "inactif"]},
            "typeProfil": {"enum": ["admin", "formateur", "etudiant"]},
            "profilId": {"bsonType": "objectId"},
            "createdAt": {"bsonType": "date"},
        },
    ),
    "administrateurs": schema(
        ["nom", "prenom", "email", "createdAt", "statut"],
        {
            "nom": {"bsonType": "string", "minLength": 1},
            "prenom": {"bsonType": "string", "minLength": 1},
            "email": {"bsonType": "string", "pattern": r"^[^@\s]+@[^@\s]+\.[^@\s]+$"},
            "createdAt": {"bsonType": "date"},
            "statut": {"enum": ["actif", "inactif"]},
        },
    ),
    "etudiants": schema(
        ["nom", "prenom", "email", "niveau", "createdAt", "statut"],
        {
            "nom": {"bsonType": "string", "minLength": 1},
            "prenom": {"bsonType": "string", "minLength": 1},
            "email": {"bsonType": "string", "pattern": r"^[^@\s]+@[^@\s]+\.[^@\s]+$"},
            "niveau": {"enum": ["L1", "L2", "L3", "M1", "M2"]},
            "createdAt": {"bsonType": "date"},
            "statut": {"enum": ["actif", "inactif"]},
        },
    ),
    "formateurs": schema(
        ["nom", "prenom", "email", "specialite", "statut"],
        {
            "nom": {"bsonType": "string", "minLength": 1},
            "prenom": {"bsonType": "string", "minLength": 1},
            "email": {"bsonType": "string", "pattern": r"^[^@\s]+@[^@\s]+\.[^@\s]+$"},
            "specialite": {"bsonType": "string", "minLength": 1},
            "statut": {"enum": ["actif", "inactif"]},
        },
    ),
    "formations": schema(
        ["titre", "description", "categorie", "prix", "dureeHeures", "capaciteMax", "formateurId", "dateDebut", "dateFin", "statut", "placesOccupees"],
        {
            "titre": {"bsonType": "string", "minLength": 1},
            "description": {"bsonType": "string"},
            "categorie": {"bsonType": "string", "minLength": 1},
            "prix": {"bsonType": "decimal"},
            "dureeHeures": {"bsonType": ["int", "long"], "minimum": 1},
            "capaciteMax": {"bsonType": ["int", "long"], "minimum": 1},
            "formateurId": {"bsonType": "objectId"},
            "dateDebut": {"bsonType": "date"},
            "dateFin": {"bsonType": "date"},
            "statut": {"enum": ["brouillon", "publiee", "archivee"]},
            "placesOccupees": {"bsonType": ["int", "long"], "minimum": 0},
        },
    ),
    "inscriptions": schema(
        ["etudiantId", "formationId", "dateInscription", "statut"],
        {
            "etudiantId": {"bsonType": "objectId"},
            "formationId": {"bsonType": "objectId"},
            "dateInscription": {"bsonType": "date"},
            "statut": {"enum": ["active", "annulee"]},
            "note": {"bsonType": ["int", "long", "double", "decimal"], "minimum": 0, "maximum": 20},
            "dateAnnulation": {"bsonType": "date"},
        },
    ),
}


def ensure_schema(db) -> None:
    for name, validator in S.items():
        try:
            db.create_collection(name, validator=validator, validationLevel="strict", validationAction="error")
        except CollectionInvalid:
            db.command({"collMod": name, "validator": validator, "validationLevel": "strict", "validationAction": "error"})


def ensure_indexes(db) -> None:
    db.utilisateurs.create_index([("email", ASCENDING)], unique=True, name="ux_utilisateurs_email")
    db.utilisateurs.create_index([("profilId", ASCENDING)], unique=True, partialFilterExpression={"profilId": {"$exists": True}}, name="ux_utilisateurs_profil")
    db.administrateurs.create_index([("email", ASCENDING)], unique=True, name="ux_administrateurs_email")
    db.etudiants.create_index([("email", ASCENDING)], unique=True, name="ux_etudiants_email")
    db.formateurs.create_index([("email", ASCENDING)], unique=True, name="ux_formateurs_email")
    db.formations.create_index([("categorie", ASCENDING), ("statut", ASCENDING), ("dateDebut", ASCENDING)], name="ix_formations_categorie_statut_date")
    db.formations.create_index([("formateurId", ASCENDING)], name="ix_formations_formateur")
    db.inscriptions.create_index([("formationId", ASCENDING), ("statut", ASCENDING)], name="ix_inscriptions_formation_statut")
    db.inscriptions.create_index([("etudiantId", ASCENDING), ("statut", ASCENDING)], name="ix_inscriptions_etudiant_statut")
    db.inscriptions.create_index(
        [("etudiantId", ASCENDING), ("formationId", ASCENDING)],
        unique=True,
        partialFilterExpression={"statut": "active"},
        name="ux_inscriptions_actives_etudiant_formation",
    )


def insert_if_missing(coll, data: dict) -> None:
    coll.update_one({"_id": data["_id"]}, {"$setOnInsert": data}, upsert=True)


def ecrire(coll, data: dict, rafraichir: bool) -> None:
    """Insère le document s'il manque. Avec --rafraichir, met aussi à jour ses champs (sauf _id et email)."""
    if not rafraichir:
        insert_if_missing(coll, data)
        return
    champs = {k: v for k, v in data.items() if k not in ("_id", "email")}
    sur_insertion = {"email": data["email"]} if "email" in data else {}
    coll.update_one({"_id": data["_id"]}, {"$set": champs, "$setOnInsert": sur_insertion}, upsert=True)


def seed(db, rafraichir: bool = False) -> None:
    now = datetime.now(timezone.utc)
    insert_if_missing(db.administrateurs, {
        "_id": oid("administrateur", 1), "nom": "Administrateur", "prenom": "Demo",
        "email": "admin@example.test", "createdAt": now, "statut": "actif",
    })

    # Jeu de données réaliste (voir jeu_de_donnees.py) : noms, formations, calendrier, notes.
    liste_etudiants = jeu.etudiants(now)
    for e in liste_etudiants:
        ecrire(db.etudiants, {
            "_id": oid("etudiant", e["numero"]), "nom": e["nom"], "prenom": e["prenom"],
            "email": f"etudiant{e['numero']:03d}@example.test", "niveau": e["niveau"],
            "createdAt": e["createdAt"], "statut": e["statut"],
        }, rafraichir)

    liste_formateurs = jeu.formateurs()
    for f in liste_formateurs:
        ecrire(db.formateurs, {
            "_id": oid("formateur", f["numero"]), "nom": f["nom"], "prenom": f["prenom"],
            "email": f"formateur{f['numero']:02d}@example.test", "specialite": f["specialite"],
            "statut": f["statut"],
        }, rafraichir)

    liste_formations = jeu.formations(now, liste_formateurs)
    for f in liste_formations:
        ecrire(db.formations, {
            "_id": oid("formation", f["numero"]), "titre": f["titre"], "description": f["description"],
            "categorie": f["categorie"], "prix": Decimal128(Decimal(f["prix"])), "dureeHeures": f["dureeHeures"],
            "capaciteMax": f["capaciteMax"], "formateurId": oid("formateur", f["formateur"]),
            "dateDebut": f["dateDebut"], "dateFin": f["dateFin"], "statut": f["statut"], "placesOccupees": 0,
        }, rafraichir)

    ids_inscriptions = [oid("inscription", i) for i in range(1, 201)]
    if rafraichir:
        # On remplace les 200 inscriptions du jeu de données (deleteMany), et pas les autres.
        db.inscriptions.delete_many({"_id": {"$in": ids_inscriptions}})
    deja_presentes = db.inscriptions.count_documents({"_id": {"$in": ids_inscriptions}})
    if deja_presentes == 0:
        # Inscriptions actives ajoutées à la main : on les compte pour ne dépasser ni la capacité ni l'unicité.
        numero_formation = {oid("formation", f["numero"]): f["numero"] for f in liste_formations}
        numero_etudiant = {oid("etudiant", e["numero"]): e["numero"] for e in liste_etudiants}
        places_prises, paires_prises = Counter(), set()
        for x in db.inscriptions.find({"statut": "active"}, {"etudiantId": 1, "formationId": 1}):
            if x["formationId"] in numero_formation:
                places_prises[numero_formation[x["formationId"]]] += 1
                if x["etudiantId"] in numero_etudiant:
                    paires_prises.add((numero_etudiant[x["etudiantId"]], numero_formation[x["formationId"]]))
        liste_inscriptions = jeu.inscriptions(now, liste_formations, liste_etudiants, places_prises, paires_prises)
        for i, x in enumerate(liste_inscriptions, start=1):
            data = {
                "_id": oid("inscription", i), "etudiantId": oid("etudiant", x["etudiant"]),
                "formationId": oid("formation", x["formation"]), "dateInscription": x["dateInscription"],
                "statut": x["statut"],
            }
            for champ in ("note", "dateAnnulation"):
                if champ in x:
                    data[champ] = x[champ]
            insert_if_missing(db.inscriptions, data)
    active_counts = Counter(x["formationId"] for x in db.inscriptions.find({"statut": "active"}, {"formationId": 1}))
    for formation in db.formations.find({}, {"_id": 1}):
        db.formations.update_one({"_id": formation["_id"]}, {"$set": {"placesOccupees": active_counts[formation["_id"]]}})
    demo_ids = [oid("utilisateur", x) for x in (1, 2, 3)]
    existing_demo_users = db.utilisateurs.count_documents({"_id": {"$in": demo_ids}})
    password = os.environ.get("DEMO_PASSWORD") or secrets.token_urlsafe(15)
    password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode().replace("$2b$", "$2y$", 1)
    for i, role, kind, profile in [
        (1, "ROLE_ADMIN", "admin", oid("administrateur", 1)),
        (2, "ROLE_FORMATEUR", "formateur", oid("formateur", 1)),
        (3, "ROLE_ETUDIANT", "etudiant", oid("etudiant", 1)),
    ]:
        email = {1: "admin@example.test", 2: "formateur01@example.test", 3: "etudiant001@example.test"}[i]
        user = {"_id": oid("utilisateur", i), "email": email, "passwordHash": password_hash,
                "roles": [role], "statut": "actif", "typeProfil": kind, "createdAt": now}
        if profile: user["profilId"] = profile
        insert_if_missing(db.utilisateurs, user)
    # Upgrade the admin account created by the first five-collection version.
    db.utilisateurs.update_one(
        {"_id": oid("utilisateur", 1), "typeProfil": "admin"},
        {"$set": {"profilId": oid("administrateur", 1)}},
    )
    credentials = ROOT / "demo_credentials.local.txt"
    if not credentials.exists() and existing_demo_users == 0:
        credentials.write_text(
            "Comptes de démonstration locaux\n"
            "admin@example.test\nformateur01@example.test\netudiant001@example.test\n"
            f"Mot de passe commun : {password}\n", encoding="utf-8"
        )


def main() -> None:
    parametres = argparse.ArgumentParser(description="Crée et remplit la base MongoDB du projet.")
    parametres.add_argument("--rafraichir", action="store_true",
                            help="met à jour les données de démonstration existantes avec le jeu de données actuel")
    options = parametres.parse_args()
    client = MongoClient(URI, serverSelectionTimeoutMS=5000)
    client.admin.command("ping")
    db = client[DB_NAME]
    ensure_schema(db)
    ensure_indexes(db)
    seed(db, rafraichir=options.rafraichir)
    print("Base créée :", DB_NAME)
    print("Collections :", {name: db[name].count_documents({}) for name in S})
    print("Index :", {name: len(db[name].index_information()) for name in S})
    if (ROOT / "demo_credentials.local.txt").exists():
        print("Comptes de démonstration : demo_credentials.local.txt")
    else:
        print("Comptes existants sans fichier d'identifiants : ne pas inventer un nouveau mot de passe ; réinitialisation manuelle requise.")


if __name__ == "__main__":
    main()
