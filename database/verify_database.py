"""Read-only checks for the training-platform MongoDB database."""
import os
from collections import Counter

from bson import ObjectId
from pymongo import MongoClient

db = MongoClient(os.environ.get("MONGODB_URL") or os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017"), serverSelectionTimeoutMS=5000)[os.environ.get("MONGODB_DB", "plateforme_formation")]
expected = {"utilisateurs": 3, "administrateurs": 1, "etudiants": 100, "formateurs": 20, "formations": 30, "inscriptions": 200}
counts = {name: db[name].count_documents({}) for name in expected}
assert all(counts[name] >= minimum for name, minimum in expected.items()), f"Volumes insuffisants : {counts}"

students = {x["_id"] for x in db.etudiants.find({}, {"_id": 1})}
trainers = {x["_id"] for x in db.formateurs.find({}, {"_id": 1})}
administrators = {x["_id"] for x in db.administrateurs.find({}, {"_id": 1})}
courses = {x["_id"]: x for x in db.formations.find()}
assert all(x["formateurId"] in trainers for x in courses.values())
profiles = {"etudiant": students, "formateur": trainers, "admin": administrators}
assert all(x["profilId"] in profiles[x["typeProfil"]] for x in db.utilisateurs.find())

active = Counter()
pairs = set()
for x in db.inscriptions.find():
    assert x["etudiantId"] in students and x["formationId"] in courses
    assert "note" not in x or 0 <= float(x["note"]) <= 20
    if x["statut"] == "active":
        pair = (x["etudiantId"], x["formationId"])
        assert pair not in pairs
        pairs.add(pair)
        active[x["formationId"]] += 1
for cid, course in courses.items():
    assert course["placesOccupees"] == active[cid]
    assert course["placesOccupees"] <= course["capaciteMax"]

assert db.inscriptions.index_information()["ux_inscriptions_actives_etudiant_formation"]["unique"]
assert db.etudiants.index_information()["ux_etudiants_email"]["unique"]
assert db.formateurs.index_information()["ux_formateurs_email"]["unique"]
assert db.administrateurs.index_information()["ux_administrateurs_email"]["unique"]

print("Vérification réussie :", counts)
print("Références : valides ; inscriptions actives sans doublon :", len(pairs))
print("Compteurs de places, capacités, notes et index uniques : valides")
