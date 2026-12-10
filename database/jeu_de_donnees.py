"""Jeu de données de démonstration réaliste pour la plateforme de formation.

Utilisé par create_database.py. Tout est déterministe (graine fixe) : relancer le script redonne
exactement les mêmes données. Les identifiants viennent de oid() (create_database.py), donc les
comptes de connexion et les références restent valides d'une exécution à l'autre.

Ce que le jeu de données doit montrer :
- des formations passées (notées), en cours et à venir, quelques brouillons et archivées ;
- des catégories, prix, durées et capacités différents ;
- des formations plus ou moins demandées (certaines presque complètes, d'autres peu suivies) ;
- des étudiants plus ou moins actifs, des annulations, des notes variées par formation.
"""
from __future__ import annotations

import math
import random
from datetime import datetime, timedelta

GRAINE = 20261209

PRENOMS = [
    "Lucas", "Emma", "Hugo", "Léa", "Louis", "Chloé", "Gabriel", "Manon", "Arthur", "Camille",
    "Jules", "Sarah", "Adam", "Inès", "Raphaël", "Jade", "Nathan", "Louise", "Tom", "Zoé",
    "Théo", "Lina", "Noah", "Alice", "Ethan", "Juliette", "Paul", "Anaïs", "Mathis", "Clara",
    "Yanis", "Lola", "Enzo", "Mila", "Sacha", "Romane", "Maël", "Eva", "Nolan", "Margaux",
]
NOMS = [
    "Martin", "Bernard", "Dubois", "Thomas", "Robert", "Richard", "Petit", "Durand", "Leroy", "Moreau",
    "Simon", "Laurent", "Lefebvre", "Michel", "Garcia", "David", "Bertrand", "Roux", "Vincent", "Fournier",
    "Morel", "Girard", "André", "Lefèvre", "Mercier", "Dupont", "Lambert", "Bonnet", "François", "Martinez",
    "Legrand", "Garnier", "Faure", "Rousseau", "Blanc", "Guérin", "Muller", "Henry", "Roussel", "Nicolas",
]

# (spécialité, nombre de formateurs). formateur01 = Développement web, formateur02 = Bases de données.
SPECIALITES = [
    ("Développement web", 6), ("Bases de données", 4), ("Cybersécurité", 4),
    ("Data", 2), ("Gestion de projet", 2), ("Design", 2),
]

# (titre, catégorie, spécialité du formateur, durée en heures, capacité, popularité 1 à 10, description)
FORMATIONS = [
    ("Développer une API REST avec Symfony", "Développement", "Développement web", 35, 20, 9,
     "Concevoir une API REST sécurisée : routes, contrôleurs, validation et authentification JWT."),
    ("JavaScript moderne", "Développement", "Développement web", 21, 25, 8,
     "Les bases du JavaScript actuel : modules, promesses, async/await et manipulation du DOM."),
    ("Node.js et Express", "Développement", "Développement web", 28, 20, 7,
     "Créer un serveur web avec Node.js et Express, du routage au déploiement."),
    ("React : interfaces dynamiques", "Développement", "Développement web", 35, 20, 9,
     "Composants, état, hooks et appels d'API pour construire une interface moderne."),
    ("PHP 8 orienté objet", "Développement", "Développement web", 28, 25, 5,
     "Classes, interfaces, types et bonnes pratiques de la programmation objet en PHP 8."),
    ("Tests automatisés avec PHPUnit et Jest", "Développement", "Développement web", 14, 15, 3,
     "Écrire des tests unitaires et fonctionnels pour fiabiliser une application web."),
    ("Git et travail en équipe", "Développement", "Développement web", 7, 30, 6,
     "Branches, fusions, pull requests et résolution de conflits pour travailler à plusieurs."),
    ("Accessibilité web", "Développement", "Développement web", 14, 15, 2,
     "Rendre un site utilisable par tous : contrastes, navigation au clavier, lecteurs d'écran."),
    ("Vue.js pour débuter", "Développement", "Développement web", 21, 20, 4,
     "Premiers pas avec Vue.js : composants, directives et gestion de l'état."),
    ("MongoDB : modélisation et requêtes", "Base de données", "Bases de données", 21, 20, 10,
     "Modéliser des documents, choisir entre imbrication et références, écrire les requêtes CRUD."),
    ("MongoDB : agrégations avancées", "Base de données", "Bases de données", 14, 15, 7,
     "Pipelines d'agrégation : $match, $group, $lookup, $unwind et optimisation."),
    ("SQL pour l'analyse de données", "Base de données", "Bases de données", 21, 25, 6,
     "Jointures, regroupements et sous-requêtes pour interroger une base relationnelle."),
    ("PostgreSQL : administration", "Base de données", "Bases de données", 28, 12, 2,
     "Installer, sauvegarder, sécuriser et surveiller un serveur PostgreSQL."),
    ("Indexation et performances", "Base de données", "Bases de données", 14, 15, 5,
     "Comprendre les plans d'exécution et créer les bons index pour accélérer les requêtes."),
    ("Redis et cache applicatif", "Base de données", "Bases de données", 7, 15, 3,
     "Mettre en cache les données fréquentes avec Redis pour soulager la base principale."),
    ("Sécuriser une application web", "Cybersécurité", "Cybersécurité", 21, 20, 8,
     "Les principales failles web (injections, XSS, CSRF) et comment s'en protéger."),
    ("Fondamentaux de la cybersécurité", "Cybersécurité", "Cybersécurité", 14, 30, 7,
     "Menaces, bonnes pratiques et réflexes de sécurité pour tout informaticien."),
    ("Tests d'intrusion : initiation", "Cybersécurité", "Cybersécurité", 35, 12, 6,
     "Méthodologie d'un test d'intrusion et premiers outils, dans un environnement de test."),
    ("Cryptographie appliquée", "Cybersécurité", "Cybersécurité", 21, 15, 3,
     "Chiffrement, hachage, signatures et certificats : comprendre et bien les utiliser."),
    ("RGPD et protection des données", "Cybersécurité", "Cybersécurité", 7, 25, 4,
     "Les obligations du RGPD pour un projet informatique et leur mise en pratique."),
    ("Python pour la data", "Data", "Data", 28, 20, 8,
     "Manipuler et nettoyer des données avec Python, pandas et les notebooks."),
    ("Visualisation de données", "Data", "Data", 14, 20, 5,
     "Choisir le bon graphique et construire des tableaux de bord lisibles."),
    ("Machine learning : premiers modèles", "Data", "Data", 35, 15, 9,
     "Préparer des données, entraîner et évaluer ses premiers modèles prédictifs."),
    ("Power BI", "Data", "Data", 14, 20, 4,
     "Connecter des sources, modéliser et publier des rapports interactifs."),
    ("Méthode Agile Scrum", "Gestion de projet", "Gestion de projet", 14, 30, 7,
     "Rôles, événements et artefacts de Scrum, avec une simulation de sprint."),
    ("Gestion de projet informatique", "Gestion de projet", "Gestion de projet", 21, 25, 4,
     "Planifier, chiffrer et piloter un projet informatique du cahier des charges à la livraison."),
    ("Cahier des charges et UML", "Gestion de projet", "Gestion de projet", 14, 20, 3,
     "Recueillir le besoin, rédiger le cahier des charges et modéliser avec UML."),
    ("UX design : méthodes", "Design", "Design", 21, 15, 6,
     "Personas, parcours utilisateur et tests pour concevoir des interfaces utiles."),
    ("Figma : maquettes et prototypes", "Design", "Design", 14, 20, 8,
     "Concevoir des maquettes et des prototypes cliquables avec Figma."),
    ("UI design et design system", "Design", "Design", 21, 15, 4,
     "Couleurs, typographie, composants : construire un design system cohérent."),
]

# Calendrier, par index de formation (0 à 29) : (décalage du début en jours par rapport à aujourd'hui, statut).
# Négatif = déjà commencée. 7 formations passées (dont 2 archivées), 3 en cours, 20 à venir (dont 2 brouillons).
CALENDRIER = {
    0: (-95, "publiee"), 9: (-80, "publiee"), 15: (-60, "publiee"), 24: (-45, "publiee"),
    1: (-120, "archivee"), 16: (-150, "archivee"), 20: (-30, "publiee"),
    3: (-2, "publiee"), 22: (-1, "publiee"), 10: (-3, "publiee"),
    13: (180, "brouillon"), 29: (200, "brouillon"),
}

NIVEAUX = ["L1", "L2", "L3", "M1", "M2"]
POIDS_NIVEAUX = [25, 22, 20, 18, 15]


TARIF_HORAIRE = {
    "Développement": 40, "Base de données": 42, "Cybersécurité": 48,
    "Data": 50, "Gestion de projet": 34, "Design": 37,
}


def prix_pour(duree: int, categorie: str) -> int:
    """Prix cohérent avec la durée et le domaine (tarif horaire), arrondi à la dizaine, finissant par 90."""
    return max(190, int(round(duree * TARIF_HORAIRE[categorie], -1)) // 100 * 100 + 90)


def etudiants(maintenant: datetime) -> list[dict]:
    """100 étudiants : noms réalistes uniques, niveaux inégaux, quelques comptes inactifs."""
    alea = random.Random(GRAINE)
    combinaisons = [(p, n) for p in PRENOMS for n in NOMS]
    alea.shuffle(combinaisons)
    resultat = []
    for i in range(1, 101):
        prenom, nom = combinaisons[i - 1]
        resultat.append({
            "numero": i, "prenom": prenom, "nom": nom,
            "niveau": alea.choices(NIVEAUX, POIDS_NIVEAUX)[0],
            "statut": "inactif" if i in (37, 58, 74, 91) else "actif",
            "createdAt": maintenant - timedelta(days=alea.randint(20, 540)),
        })
    return resultat


def formateurs() -> list[dict]:
    """20 formateurs répartis par spécialité."""
    alea = random.Random(GRAINE + 1)
    combinaisons = [(p, n) for p in reversed(PRENOMS) for n in reversed(NOMS)]
    alea.shuffle(combinaisons)
    specialites = [s for s, nombre in SPECIALITES for _ in range(nombre)]
    # Le formateur 2 (compte de test formateur02) est spécialiste des bases de données.
    premier_bd = specialites.index("Bases de données")
    specialites[1], specialites[premier_bd] = specialites[premier_bd], specialites[1]
    return [{
        "numero": i, "prenom": combinaisons[i - 1][0], "nom": combinaisons[i - 1][1],
        "specialite": specialites[i - 1], "statut": "inactif" if i == 18 else "actif",
    } for i in range(1, 21)]


def formations(maintenant: datetime, liste_formateurs: list[dict]) -> list[dict]:
    """30 formations : chaque formateur anime des formations de sa spécialité."""
    par_specialite: dict[str, list[int]] = {}
    for f in liste_formateurs:
        if f["statut"] == "actif":
            par_specialite.setdefault(f["specialite"], []).append(f["numero"])
    compteurs = {s: 0 for s in par_specialite}
    resultat = []
    for index, (titre, categorie, specialite, duree, capacite, popularite, description) in enumerate(FORMATIONS):
        candidats = par_specialite[specialite]
        formateur = candidats[compteurs[specialite] % len(candidats)]
        compteurs[specialite] += 1
        decalage, statut = CALENDRIER.get(index, (12 + index * 5, "publiee"))
        debut = (maintenant + timedelta(days=decalage)).replace(hour=9, minute=0, second=0, microsecond=0)
        jours = max(1, math.ceil(duree / 7))
        resultat.append({
            "numero": index + 1, "titre": titre, "description": description, "categorie": categorie,
            "prix": prix_pour(duree, categorie), "dureeHeures": duree, "capaciteMax": capacite,
            "formateur": formateur, "dateDebut": debut, "dateFin": debut + timedelta(days=jours - 1, hours=8),
            "statut": statut, "popularite": popularite,
        })
    return resultat


def inscriptions(maintenant: datetime, liste_formations: list[dict], liste_etudiants: list[dict],
                 places_prises: dict[int, int] | None = None, paires_prises: set | None = None) -> list[dict]:
    """200 inscriptions : réparties selon la popularité, dans la limite des places, sans doublon actif.

    places_prises / paires_prises : inscriptions actives déjà présentes en base et non issues de ce jeu
    (ajoutées à la main pendant les tests), pour ne jamais dépasser la capacité ni créer de doublon.
    """
    alea = random.Random(GRAINE + 2)
    places_prises = places_prises or {}
    paires_prises = paires_prises or set()
    ouvertes = [f for f in liste_formations if f["statut"] != "brouillon"]
    actifs = [e for e in liste_etudiants if e["statut"] == "actif"]
    # Quelques étudiants très actifs, la plupart avec 1 à 3 formations, d'autres sans inscription.
    poids_etudiants = [alea.choice([0.3, 1, 1, 1.5, 2, 4]) for _ in actifs]
    # Les comptes de test (étudiants 1 et 2) suivent plusieurs formations, dont des formations passées.
    poids_etudiants[0] = poids_etudiants[1] = 5

    places = {f["numero"]: f["capaciteMax"] - places_prises.get(f["numero"], 0) for f in ouvertes}
    moyenne_formation = {f["numero"]: alea.uniform(10.5, 15.5) for f in ouvertes}
    resultat, paires, tentatives = [], set(paires_prises), 0
    nombre_annulees = 22

    while len(resultat) < 200 and tentatives < 20000:
        tentatives += 1
        f = alea.choices(ouvertes, [x["popularite"] ** 1.6 for x in ouvertes])[0]
        e = alea.choices(actifs, poids_etudiants)[0]
        paire = (e["numero"], f["numero"])
        if paire in paires:
            continue
        annulee = len(resultat) < nombre_annulees
        if not annulee and places[f["numero"]] <= 0:
            continue
        # Date d'inscription : quelques semaines avant le début ; pour une formation à venir,
        # dans les semaines passées (jamais dans le futur, et pas toutes le même jour).
        date = f["dateDebut"] - timedelta(days=alea.randint(5, 60), hours=alea.randint(0, 10))
        if date > maintenant:
            date = maintenant - timedelta(days=alea.randint(2, 75), hours=alea.randint(0, 10))
        donnees = {"etudiant": e["numero"], "formation": f["numero"], "dateInscription": date,
                   "statut": "annulee" if annulee else "active"}
        if annulee:
            annulation = date + timedelta(days=alea.randint(1, 15), hours=alea.randint(1, 8))
            donnees["dateAnnulation"] = min(maintenant - timedelta(hours=2), annulation)
        else:
            paires.add(paire)
            places[f["numero"]] -= 1
            terminee = f["dateDebut"] + timedelta(days=1) < maintenant
            en_cours = f["dateDebut"] <= maintenant
            # Formations terminées : presque toutes notées. En cours : une partie. À venir : pas de note.
            if (terminee and alea.random() < 0.92) or (en_cours and not terminee and alea.random() < 0.35):
                note = alea.gauss(moyenne_formation[f["numero"]], 2.8)
                donnees["note"] = round(min(20, max(2, note)) * 2) / 2
        resultat.append(donnees)
    return resultat
