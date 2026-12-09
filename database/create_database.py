"""Create and seed the isolated Master 1 training-platform MongoDB database.

Run with: python create_database.py
Requires: pip install -r requirements.txt
The script never drops a collection and only writes to DB_NAME.
"""
from __future__ import annotations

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


def seed(db) -> None:
    now = datetime.now(timezone.utc)
    insert_if_missing(db.administrateurs, {
        "_id": oid("administrateur", 1), "nom": "Administrateur", "prenom": "Demo",
        "email": "admin@example.test", "createdAt": now, "statut": "actif",
    })
    for i in range(1, 101):
        insert_if_missing(db.etudiants, {
            "_id": oid("etudiant", i), "nom": f"Etudiant{i:03d}", "prenom": f"Prenom{i:03d}",
            "email": f"etudiant{i:03d}@example.test", "niveau": ["L1", "L2", "L3", "M1", "M2"][(i-1)%5],
            "createdAt": now, "statut": "actif",
        })
    for i in range(1, 21):
        insert_if_missing(db.formateurs, {
            "_id": oid("formateur", i), "nom": f"Formateur{i:02d}", "prenom": f"Prenom{i:02d}",
            "email": f"formateur{i:02d}@example.test",
            "specialite": ["Développement web", "Bases de données", "Cybersécurité", "Gestion de projet"][(i-1)%4],
            "statut": "actif",
        })
    categories = ["Développement", "Base de données", "Cybersécurité", "Gestion de projet", "Design"]
    for i in range(1, 31):
        start = now + timedelta(days=30+i)
        insert_if_missing(db.formations, {
            "_id": oid("formation", i), "titre": f"Formation {categories[(i-1)%5]} {i:02d}",
            "description": f"Formation de démonstration numéro {i}.", "categorie": categories[(i-1)%5],
            "prix": Decimal128(Decimal(50 + i*10)), "dureeHeures": 12 + (i%4)*6,
            "capaciteMax": 20, "formateurId": oid("formateur", ((i-1)%20)+1),
            "dateDebut": start, "dateFin": start + timedelta(days=2), "statut": "publiee",
            "placesOccupees": 0,
        })
    # 200 distinct student/course pairs; 180 active, 20 cancelled.
    for i in range(1, 201):
        student = ((i-1)%100)+1
        course = ((i-1)%30)+1
        active = i <= 180
        data = {
            "_id": oid("inscription", i), "etudiantId": oid("etudiant", student),
            "formationId": oid("formation", course), "dateInscription": now - timedelta(days=i%25),
            "statut": "active" if active else "annulee",
        }
        if active:
            if i <= 100:
                data["note"] = float(8 + (i%13))
        else:
            data["dateAnnulation"] = now - timedelta(days=i%10)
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
    client = MongoClient(URI, serverSelectionTimeoutMS=5000)
    client.admin.command("ping")
    db = client[DB_NAME]
    ensure_schema(db)
    ensure_indexes(db)
    seed(db)
    print("Base créée :", DB_NAME)
    print("Collections :", {name: db[name].count_documents({}) for name in S})
    print("Index :", {name: len(db[name].index_information()) for name in S})
    if (ROOT / "demo_credentials.local.txt").exists():
        print("Comptes de démonstration : demo_credentials.local.txt")
    else:
        print("Comptes existants sans fichier d'identifiants : ne pas inventer un nouveau mot de passe ; réinitialisation manuelle requise.")


if __name__ == "__main__":
    main()
