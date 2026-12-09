// Fausse API utilisée en mode démo : elle répond comme le décrit docs/api-contrat.md,
// avec les mêmes règles de gestion (rôles, doublons, capacité, note 0-20...) pour que les pages se testent pour de vrai.
import { chargerDonnees, sauverDonnees, nouvelId, MOT_DE_PASSE_DEMO } from './donnees.js';

class Reponse {
  constructor(status, data) {
    this.status = status;
    this.data = data;
  }
}
const ok = (data, status = 200) => new Reponse(status, data);
const erreur = (status, message, erreurs) => new Reponse(status, erreurs ? { message, erreurs } : { message });

const ROUTES = [];
const route = (methode, motif, roles, action) => ROUTES.push({ methode, motif, roles, action });

const roleDe = (u) => (u?.roles?.[0] ?? '').replace('ROLE_', '').toLowerCase();
const maintenant = () => new Date().toISOString();
const normaliser = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Pagination, tri et recherche communs à toutes les listes. */
function paginer(items, params, champsRecherche, triParDefaut) {
  let resultat = items;
  const q = normaliser(params.get('q')).trim();
  if (q) resultat = resultat.filter((x) => champsRecherche.some((champ) => normaliser(champ(x)).includes(q)));

  const tri = params.get('tri') || triParDefaut;
  const sens = params.get('ordre') === 'desc' ? -1 : 1;
  if (tri) {
    resultat = [...resultat].sort((a, b) => {
      const va = a[tri] ?? '';
      const vb = b[tri] ?? '';
      return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr')) * sens;
    });
  }

  const parPage = Math.min(Math.max(parseInt(params.get('parPage'), 10) || 20, 1), 100);
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1);
  return { items: resultat.slice((page - 1) * parPage, page * parPage), total: resultat.length, page, parPage };
}

// ---------- Mise en forme des documents (équivalent des $lookup côté API) ----------

function vueFormation(d, f, utilisateur) {
  const formateur = d.formateurs.find((x) => x.id === f.formateurId);
  const vue = {
    ...f,
    formateur: formateur ? { id: formateur.id, nom: formateur.nom, prenom: formateur.prenom } : null,
  };
  delete vue.formateurId;
  if (roleDe(utilisateur) === 'etudiant') {
    vue.inscrit = d.inscriptions.some((i) => i.formationId === f.id && i.etudiantId === utilisateur.profilId && i.statut === 'active');
  }
  return vue;
}

function vueInscription(d, i) {
  const e = d.etudiants.find((x) => x.id === i.etudiantId);
  const f = d.formations.find((x) => x.id === i.formationId);
  return {
    id: i.id, dateInscription: i.dateInscription, statut: i.statut, note: i.note, dateAnnulation: i.dateAnnulation,
    etudiant: e ? { id: e.id, nom: e.nom, prenom: e.prenom, email: e.email, niveau: e.niveau } : null,
    formation: f ? { id: f.id, titre: f.titre, dateDebut: f.dateDebut, dateFin: f.dateFin, formateurId: f.formateurId } : null,
  };
}

const moyenne = (notes) => (notes.length ? Math.round((notes.reduce((a, b) => a + b, 0) / notes.length) * 10) / 10 : null);

function recompterPlaces(d, formationId) {
  const f = d.formations.find((x) => x.id === formationId);
  if (f) f.placesOccupees = d.inscriptions.filter((i) => i.formationId === formationId && i.statut === 'active').length;
}

// ---------- Validation des formulaires (ce que fera l'API Symfony) ----------

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function validerPersonne(d, corps, collection, idActuel, champsEnPlus) {
  const erreurs = {};
  for (const champ of ['nom', 'prenom', 'email', ...champsEnPlus]) {
    if (!String(corps[champ] ?? '').trim()) erreurs[champ] = 'Champ obligatoire.';
  }
  if (corps.email && !EMAIL.test(corps.email)) erreurs.email = 'Adresse email invalide.';
  const email = String(corps.email ?? '').trim().toLowerCase();
  if (email && d[collection].some((x) => x.email.toLowerCase() === email && x.id !== idActuel)) {
    erreurs.email = 'Cet email est déjà utilisé.';
  }
  if (corps.statut && !['actif', 'inactif'].includes(corps.statut)) erreurs.statut = 'Statut invalide.';
  return erreurs;
}

function validerFormation(d, corps) {
  const erreurs = {};
  for (const champ of ['titre', 'description', 'categorie', 'formateurId', 'dateDebut', 'dateFin', 'statut']) {
    if (!String(corps[champ] ?? '').trim()) erreurs[champ] = 'Champ obligatoire.';
  }
  const prix = Number(corps.prix);
  if (corps.prix === '' || corps.prix == null || Number.isNaN(prix) || prix < 0) erreurs.prix = 'Le prix doit être un nombre positif ou nul.';
  if (!(Number(corps.dureeHeures) > 0)) erreurs.dureeHeures = 'La durée doit être supérieure à 0.';
  if (!(Number.isInteger(Number(corps.capaciteMax)) && Number(corps.capaciteMax) > 0)) erreurs.capaciteMax = 'La capacité doit être un entier supérieur à 0.';
  if (corps.dateDebut && corps.dateFin && corps.dateFin < corps.dateDebut) erreurs.dateFin = 'La date de fin ne peut pas être avant la date de début.';
  if (corps.formateurId && !d.formateurs.some((x) => x.id === corps.formateurId)) erreurs.formateurId = 'Formateur introuvable.';
  if (corps.statut && !['brouillon', 'publiee', 'archivee'].includes(corps.statut)) erreurs.statut = 'Statut invalide.';
  return erreurs;
}

const nettoyer = (s) => String(s ?? '').trim();

// ---------- Authentification ----------

route('POST', /^\/api\/login$/, null, (d, { corps }) => {
  const u = d.utilisateurs.find((x) => x.email === String(corps?.email ?? '').toLowerCase());
  if (!u || corps?.password !== MOT_DE_PASSE_DEMO) return erreur(401, 'Identifiants invalides.');
  return ok({ token: `demo:${u.id}` });
});

route('GET', /^\/api\/me$/, [], (d, { utilisateur }) => {
  const profils = { admin: d.administrateurs, formateur: d.formateurs, etudiant: d.etudiants };
  const profil = profils[utilisateur.typeProfil]?.find((x) => x.id === utilisateur.profilId);
  return ok({
    id: utilisateur.id, email: utilisateur.email, roles: utilisateur.roles, typeProfil: utilisateur.typeProfil,
    profilId: utilisateur.profilId, nom: profil?.nom ?? '', prenom: profil?.prenom ?? '',
  });
});

// ---------- Étudiants ----------

route('GET', /^\/api\/etudiants$/, ['admin'], (d, { params }) => {
  let items = d.etudiants;
  if (params.get('niveau')) items = items.filter((e) => e.niveau === params.get('niveau'));
  if (params.get('statut')) items = items.filter((e) => e.statut === params.get('statut'));
  return ok(paginer(items, params, [(e) => e.nom, (e) => e.prenom, (e) => e.email], 'nom'));
});

route('GET', /^\/api\/etudiants\/(\w+)$/, ['admin'], (d, { id }) => {
  const e = d.etudiants.find((x) => x.id === id);
  return e ? ok(e) : erreur(404, 'Étudiant introuvable.');
});

route('POST', /^\/api\/etudiants$/, ['admin'], (d, { corps }) => {
  const erreurs = validerPersonne(d, corps, 'etudiants', null, ['niveau']);
  if (Object.keys(erreurs).length) return erreur(422, 'Données invalides.', erreurs);
  const e = {
    id: nouvelId(), nom: nettoyer(corps.nom), prenom: nettoyer(corps.prenom), email: nettoyer(corps.email).toLowerCase(),
    niveau: corps.niveau, statut: corps.statut || 'actif', createdAt: maintenant(),
  };
  d.etudiants.push(e);
  return ok(e, 201);
});

route('PUT', /^\/api\/etudiants\/(\w+)$/, ['admin'], (d, { id, corps }) => {
  const e = d.etudiants.find((x) => x.id === id);
  if (!e) return erreur(404, 'Étudiant introuvable.');
  const erreurs = validerPersonne(d, corps, 'etudiants', id, ['niveau']);
  if (Object.keys(erreurs).length) return erreur(422, 'Données invalides.', erreurs);
  Object.assign(e, { nom: nettoyer(corps.nom), prenom: nettoyer(corps.prenom), email: nettoyer(corps.email).toLowerCase(), niveau: corps.niveau, statut: corps.statut });
  return ok(e);
});

route('DELETE', /^\/api\/etudiants\/(\w+)$/, ['admin'], (d, { id }) => {
  if (!d.etudiants.some((x) => x.id === id)) return erreur(404, 'Étudiant introuvable.');
  if (d.inscriptions.some((i) => i.etudiantId === id && i.statut === 'active')) {
    return erreur(409, 'Cet étudiant a des inscriptions actives : annulez-les ou passez-le en « inactif ».');
  }
  d.etudiants = d.etudiants.filter((x) => x.id !== id);
  return ok(null, 204);
});

// ---------- Formateurs ----------

const avecNbFormations = (d, f) => ({ ...f, nbFormations: d.formations.filter((x) => x.formateurId === f.id).length });

route('GET', /^\/api\/formateurs$/, ['admin'], (d, { params }) => {
  let items = d.formateurs.map((f) => avecNbFormations(d, f));
  if (params.get('statut')) items = items.filter((f) => f.statut === params.get('statut'));
  return ok(paginer(items, params, [(f) => f.nom, (f) => f.prenom, (f) => f.email, (f) => f.specialite], 'nom'));
});

route('GET', /^\/api\/formateurs\/(\w+)$/, ['admin'], (d, { id }) => {
  const f = d.formateurs.find((x) => x.id === id);
  if (!f) return erreur(404, 'Formateur introuvable.');
  const formations = d.formations.filter((x) => x.formateurId === id)
    .map((x) => ({ id: x.id, titre: x.titre, dateDebut: x.dateDebut, statut: x.statut }));
  return ok({ ...avecNbFormations(d, f), formations });
});

route('POST', /^\/api\/formateurs$/, ['admin'], (d, { corps }) => {
  const erreurs = validerPersonne(d, corps, 'formateurs', null, ['specialite']);
  if (Object.keys(erreurs).length) return erreur(422, 'Données invalides.', erreurs);
  const f = {
    id: nouvelId(), nom: nettoyer(corps.nom), prenom: nettoyer(corps.prenom), email: nettoyer(corps.email).toLowerCase(),
    specialite: nettoyer(corps.specialite), statut: corps.statut || 'actif',
  };
  d.formateurs.push(f);
  return ok(avecNbFormations(d, f), 201);
});

route('PUT', /^\/api\/formateurs\/(\w+)$/, ['admin'], (d, { id, corps }) => {
  const f = d.formateurs.find((x) => x.id === id);
  if (!f) return erreur(404, 'Formateur introuvable.');
  const erreurs = validerPersonne(d, corps, 'formateurs', id, ['specialite']);
  if (Object.keys(erreurs).length) return erreur(422, 'Données invalides.', erreurs);
  Object.assign(f, { nom: nettoyer(corps.nom), prenom: nettoyer(corps.prenom), email: nettoyer(corps.email).toLowerCase(), specialite: nettoyer(corps.specialite), statut: corps.statut });
  return ok(avecNbFormations(d, f));
});

route('DELETE', /^\/api\/formateurs\/(\w+)$/, ['admin'], (d, { id }) => {
  if (!d.formateurs.some((x) => x.id === id)) return erreur(404, 'Formateur introuvable.');
  if (d.formations.some((x) => x.formateurId === id)) {
    return erreur(409, 'Ce formateur est responsable de formations : réaffectez-les avant de le supprimer.');
  }
  d.formateurs = d.formateurs.filter((x) => x.id !== id);
  return ok(null, 204);
});

// ---------- Formations ----------

route('GET', /^\/api\/formations\/categories$/, [], (d) => ok([...new Set(d.formations.map((f) => f.categorie))].sort((a, b) => a.localeCompare(b, 'fr'))));

route('GET', /^\/api\/formations$/, [], (d, { params, utilisateur }) => {
  let items = d.formations;
  if (roleDe(utilisateur) === 'etudiant') items = items.filter((f) => f.statut === 'publiee');
  if (params.get('categorie')) items = items.filter((f) => f.categorie === params.get('categorie'));
  if (params.get('statut')) items = items.filter((f) => f.statut === params.get('statut'));
  if (params.get('prixMin')) items = items.filter((f) => f.prix >= Number(params.get('prixMin')));
  if (params.get('prixMax')) items = items.filter((f) => f.prix <= Number(params.get('prixMax')));
  const page = paginer(items, params, [(f) => f.titre, (f) => f.description, (f) => f.categorie], 'dateDebut');
  return ok({ ...page, items: page.items.map((f) => vueFormation(d, f, utilisateur)) });
});

route('GET', /^\/api\/formations\/(\w+)$/, [], (d, { id, utilisateur }) => {
  const f = d.formations.find((x) => x.id === id);
  if (!f || (roleDe(utilisateur) === 'etudiant' && f.statut !== 'publiee')) return erreur(404, 'Formation introuvable.');
  return ok(vueFormation(d, f, utilisateur));
});

function lireFormation(corps) {
  return {
    titre: nettoyer(corps.titre), description: nettoyer(corps.description), categorie: nettoyer(corps.categorie),
    prix: Number(corps.prix), dureeHeures: Number(corps.dureeHeures), capaciteMax: Number(corps.capaciteMax),
    formateurId: corps.formateurId, dateDebut: corps.dateDebut, dateFin: corps.dateFin, statut: corps.statut,
  };
}

route('POST', /^\/api\/formations$/, ['admin'], (d, { corps, utilisateur }) => {
  const erreurs = validerFormation(d, corps);
  if (Object.keys(erreurs).length) return erreur(422, 'Données invalides.', erreurs);
  const f = { id: nouvelId(), ...lireFormation(corps), placesOccupees: 0 };
  d.formations.push(f);
  return ok(vueFormation(d, f, utilisateur), 201);
});

route('PUT', /^\/api\/formations\/(\w+)$/, ['admin'], (d, { id, corps, utilisateur }) => {
  const f = d.formations.find((x) => x.id === id);
  if (!f) return erreur(404, 'Formation introuvable.');
  const erreurs = validerFormation(d, corps);
  if (Number(corps.capaciteMax) < f.placesOccupees) erreurs.capaciteMax = `Déjà ${f.placesOccupees} inscrits : la capacité ne peut pas être plus basse.`;
  if (Object.keys(erreurs).length) return erreur(422, 'Données invalides.', erreurs);
  Object.assign(f, lireFormation(corps));
  return ok(vueFormation(d, f, utilisateur));
});

route('DELETE', /^\/api\/formations\/(\w+)$/, ['admin'], (d, { id }) => {
  if (!d.formations.some((x) => x.id === id)) return erreur(404, 'Formation introuvable.');
  if (d.inscriptions.some((i) => i.formationId === id)) {
    return erreur(409, 'Cette formation a des inscriptions : elle ne peut pas être supprimée. Passez-la au statut « archivée ».');
  }
  d.formations = d.formations.filter((x) => x.id !== id);
  return ok(null, 204);
});

// ---------- Inscriptions ----------

route('GET', /^\/api\/inscriptions$/, ['admin'], (d, { params }) => {
  let items = d.inscriptions;
  for (const champ of ['statut', 'formationId', 'etudiantId']) {
    if (params.get(champ)) items = items.filter((i) => i[champ] === params.get(champ));
  }
  const vues = items.map((i) => ({ ...vueInscription(d, i), titre: '', nom: '' }))
    .map((v) => ({ ...v, titre: v.formation?.titre ?? '', nom: v.etudiant?.nom ?? '' }));
  const page = paginer(vues, params, [(v) => v.etudiant?.nom, (v) => v.etudiant?.prenom, (v) => v.etudiant?.email, (v) => v.formation?.titre], 'dateInscription');
  return ok({ ...page, items: page.items.map(({ titre, nom, ...v }) => v) });
});

route('GET', /^\/api\/formations\/(\w+)\/inscriptions$/, ['admin', 'formateur'], (d, { id, utilisateur }) => {
  const f = d.formations.find((x) => x.id === id);
  if (!f) return erreur(404, 'Formation introuvable.');
  if (roleDe(utilisateur) === 'formateur' && f.formateurId !== utilisateur.profilId) return erreur(403, 'Vous n’êtes pas responsable de cette formation.');
  const items = d.inscriptions.filter((i) => i.formationId === id).map((i) => vueInscription(d, i))
    .sort((a, b) => (a.etudiant?.nom ?? '').localeCompare(b.etudiant?.nom ?? '', 'fr'));
  return ok({ items, total: items.length, page: 1, parPage: items.length });
});

route('POST', /^\/api\/formations\/(\w+)\/inscriptions$/, ['admin', 'etudiant'], (d, { id, corps, utilisateur }) => {
  const f = d.formations.find((x) => x.id === id);
  if (!f) return erreur(404, 'Formation introuvable.');
  const etudiantId = roleDe(utilisateur) === 'etudiant' ? utilisateur.profilId : corps?.etudiantId;
  if (!d.etudiants.some((e) => e.id === etudiantId)) return erreur(422, 'Données invalides.', { etudiantId: 'Étudiant introuvable.' });
  if (f.statut !== 'publiee') return erreur(409, 'Cette formation n’est pas ouverte aux inscriptions.');
  if (d.inscriptions.some((i) => i.formationId === id && i.etudiantId === etudiantId && i.statut === 'active')) {
    return erreur(409, 'Cet étudiant est déjà inscrit à cette formation.');
  }
  if (f.placesOccupees >= f.capaciteMax) return erreur(409, 'Cette formation est complète.');
  const inscription = { id: nouvelId(), etudiantId, formationId: id, dateInscription: maintenant(), statut: 'active', note: null, dateAnnulation: null };
  d.inscriptions.push(inscription);
  recompterPlaces(d, id);
  return ok(vueInscription(d, inscription), 201);
});

route('POST', /^\/api\/inscriptions\/(\w+)\/annulation$/, ['admin', 'etudiant'], (d, { id, utilisateur }) => {
  const i = d.inscriptions.find((x) => x.id === id);
  if (!i) return erreur(404, 'Inscription introuvable.');
  if (i.statut === 'annulee') return erreur(409, 'Cette inscription est déjà annulée.');
  if (roleDe(utilisateur) === 'etudiant') {
    if (i.etudiantId !== utilisateur.profilId) return erreur(403, 'Ce n’est pas votre inscription.');
    const f = d.formations.find((x) => x.id === i.formationId);
    if (f && new Date(f.dateDebut) <= new Date()) return erreur(403, 'La formation a commencé : seul un administrateur peut annuler.');
  }
  Object.assign(i, { statut: 'annulee', dateAnnulation: maintenant() });
  recompterPlaces(d, i.formationId);
  return ok(vueInscription(d, i));
});

route('PUT', /^\/api\/inscriptions\/(\w+)\/note$/, ['formateur'], (d, { id, corps, utilisateur }) => {
  const i = d.inscriptions.find((x) => x.id === id);
  if (!i) return erreur(404, 'Inscription introuvable.');
  const f = d.formations.find((x) => x.id === i.formationId);
  if (!f || f.formateurId !== utilisateur.profilId) return erreur(403, 'Vous ne pouvez noter que les étudiants de vos formations.');
  if (i.statut !== 'active') return erreur(409, 'On ne peut pas noter une inscription annulée.');
  const note = corps?.note === null || corps?.note === '' ? null : Number(corps?.note);
  if (note !== null && (Number.isNaN(note) || note < 0 || note > 20)) {
    return erreur(422, 'Données invalides.', { note: 'La note doit être comprise entre 0 et 20.' });
  }
  i.note = note;
  return ok(vueInscription(d, i));
});

// ---------- Espaces personnels ----------

route('GET', /^\/api\/mes-inscriptions$/, ['etudiant'], (d, { utilisateur }) => {
  const items = d.inscriptions.filter((i) => i.etudiantId === utilisateur.profilId).map((i) => vueInscription(d, i))
    .sort((a, b) => (b.dateInscription ?? '').localeCompare(a.dateInscription ?? ''));
  const notes = items.filter((i) => i.statut === 'active' && i.note !== null).map((i) => i.note);
  return ok({ items, moyenne: moyenne(notes) });
});

route('GET', /^\/api\/formateur\/formations$/, ['formateur'], (d, { utilisateur }) => {
  const items = d.formations.filter((f) => f.formateurId === utilisateur.profilId).map((f) => {
    const actives = d.inscriptions.filter((i) => i.formationId === f.id && i.statut === 'active');
    return { ...vueFormation(d, f, utilisateur), nbInscrits: actives.length, moyenne: moyenne(actives.filter((i) => i.note !== null).map((i) => i.note)) };
  }).sort((a, b) => a.dateDebut.localeCompare(b.dateDebut));
  return ok({ items });
});

// ---------- Statistiques ----------

route('GET', /^\/api\/statistiques$/, ['admin'], (d) => {
  const actives = d.inscriptions.filter((i) => i.statut === 'active');
  const parFormation = d.formations.map((f) => ({ titre: f.titre, total: actives.filter((i) => i.formationId === f.id).length }));
  const categories = {};
  for (const f of d.formations) categories[f.categorie] = (categories[f.categorie] ?? 0) + 1;
  const parEtudiant = d.etudiants.map((e) => ({
    nom: e.nom, prenom: e.prenom,
    moyenne: moyenne(actives.filter((i) => i.etudiantId === e.id && i.note !== null).map((i) => i.note)),
  })).filter((x) => x.moyenne !== null);

  return ok({
    totaux: { etudiants: d.etudiants.length, formateurs: d.formateurs.length, formations: d.formations.length, inscriptions: d.inscriptions.length },
    prixMoyen: moyenne(d.formations.map((f) => f.prix)),
    noteMoyenne: moyenne(actives.filter((i) => i.note !== null).map((i) => i.note)),
    inscriptionsParFormation: parFormation,
    formationsParCategorie: Object.entries(categories).map(([categorie, total]) => ({ categorie, total })).sort((a, b) => b.total - a.total),
    topFormations: [...parFormation].sort((a, b) => b.total - a.total).slice(0, 5),
    topEtudiants: parEtudiant.sort((a, b) => b.moyenne - a.moyenne).slice(0, 5),
  });
});

// ---------- Point d'entrée ----------

/**
 * Répond à une requête comme le ferait l'API.
 * @param {string} methode GET, POST...
 * @param {string} chemin  ex. /api/etudiants?q=dupont
 * @param {object|null} corps
 * @param {{jeton: string|null, utilisateur: object|null}} session
 */
export async function repondreDemo(methode, chemin, corps, session) {
  const d = await chargerDonnees();
  const url = new URL(chemin, 'http://demo');

  // Utilisateur courant : jeton de démo ("demo:<id>"), sinon l'utilisateur connecté via la vraie API.
  let utilisateur = session.utilisateur;
  if (session.jeton?.startsWith('demo:')) {
    utilisateur = d.utilisateurs.find((u) => u.id === session.jeton.slice(5)) ?? null;
  }

  const trouvee = ROUTES.find((r) => r.methode === methode && r.motif.test(url.pathname));
  if (!trouvee) return erreur(404, 'Route inconnue en mode démo.');
  if (trouvee.roles !== null) {
    if (!utilisateur) return erreur(401, 'Connexion requise.');
    if (trouvee.roles.length && !trouvee.roles.includes(roleDe(utilisateur))) return erreur(403, 'Accès réservé.');
  }

  const id = url.pathname.match(trouvee.motif)[1];
  const reponse = trouvee.action(d, { id, params: url.searchParams, corps: corps ?? {}, utilisateur });
  if (methode !== 'GET' && reponse.status < 300) sauverDonnees();
  // Copie profonde : la page ne doit pas modifier les données de démo par accident.
  return new Reponse(reponse.status, reponse.data === null ? null : JSON.parse(JSON.stringify(reponse.data)));
}
