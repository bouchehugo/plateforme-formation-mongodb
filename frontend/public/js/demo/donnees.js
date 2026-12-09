// Données de démonstration, générées dans le navigateur.
// Elles reprennent exactement database/create_database.py (mêmes identifiants, noms, dates relatives,
// 200 inscriptions dont 180 actives et 100 notées) : quand l'API répondra, les pages afficheront les mêmes données.
// Les modifications faites en démo sont gardées dans le localStorage jusqu'à reinitialiserDemo().

const CLE = 'plateforme-demo-v1';
export const MOT_DE_PASSE_DEMO = 'demo';

const JOUR = 24 * 60 * 60 * 1000;

/** Même calcul que oid() dans create_database.py : 12 premiers octets du SHA-256, en hexadécimal. */
async function oid(type, numero) {
  const octets = new TextEncoder().encode(`formation-m1:${type}:${numero}`);
  const empreinte = new Uint8Array(await crypto.subtle.digest('SHA-256', octets));
  return Array.from(empreinte.slice(0, 12), (o) => o.toString(16).padStart(2, '0')).join('');
}

const pad = (n, taille) => String(n).padStart(taille, '0');

async function generer() {
  const maintenant = Date.now();
  const iso = (ms) => new Date(ms).toISOString();
  const d = { administrateurs: [], etudiants: [], formateurs: [], formations: [], inscriptions: [], utilisateurs: [] };

  d.administrateurs.push({
    id: await oid('administrateur', 1), nom: 'Administrateur', prenom: 'Demo',
    email: 'admin@example.test', createdAt: iso(maintenant), statut: 'actif',
  });

  for (let i = 1; i <= 100; i++) {
    d.etudiants.push({
      id: await oid('etudiant', i), nom: `Etudiant${pad(i, 3)}`, prenom: `Prenom${pad(i, 3)}`,
      email: `etudiant${pad(i, 3)}@example.test`, niveau: ['L1', 'L2', 'L3', 'M1', 'M2'][(i - 1) % 5],
      createdAt: iso(maintenant), statut: 'actif',
    });
  }

  const specialites = ['Développement web', 'Bases de données', 'Cybersécurité', 'Gestion de projet'];
  for (let i = 1; i <= 20; i++) {
    d.formateurs.push({
      id: await oid('formateur', i), nom: `Formateur${pad(i, 2)}`, prenom: `Prenom${pad(i, 2)}`,
      email: `formateur${pad(i, 2)}@example.test`, specialite: specialites[(i - 1) % 4], statut: 'actif',
    });
  }

  const categories = ['Développement', 'Base de données', 'Cybersécurité', 'Gestion de projet', 'Design'];
  for (let i = 1; i <= 30; i++) {
    const debut = maintenant + (30 + i) * JOUR;
    d.formations.push({
      id: await oid('formation', i), titre: `Formation ${categories[(i - 1) % 5]} ${pad(i, 2)}`,
      description: `Formation de démonstration numéro ${i}.`, categorie: categories[(i - 1) % 5],
      prix: 50 + i * 10, dureeHeures: 12 + (i % 4) * 6, capaciteMax: 20,
      formateurId: await oid('formateur', ((i - 1) % 20) + 1),
      dateDebut: iso(debut), dateFin: iso(debut + 2 * JOUR), statut: 'publiee', placesOccupees: 0,
    });
  }

  for (let i = 1; i <= 200; i++) {
    const active = i <= 180;
    const inscription = {
      id: await oid('inscription', i),
      etudiantId: await oid('etudiant', ((i - 1) % 100) + 1),
      formationId: await oid('formation', ((i - 1) % 30) + 1),
      dateInscription: iso(maintenant - (i % 25) * JOUR),
      statut: active ? 'active' : 'annulee',
      note: active && i <= 100 ? 8 + (i % 13) : null,
      dateAnnulation: active ? null : iso(maintenant - (i % 10) * JOUR),
    };
    d.inscriptions.push(inscription);
  }

  for (const f of d.formations) {
    f.placesOccupees = d.inscriptions.filter((x) => x.formationId === f.id && x.statut === 'active').length;
  }

  const comptes = [
    [1, 'admin@example.test', 'ROLE_ADMIN', 'admin', d.administrateurs[0].id],
    [2, 'formateur01@example.test', 'ROLE_FORMATEUR', 'formateur', d.formateurs[0].id],
    [3, 'etudiant001@example.test', 'ROLE_ETUDIANT', 'etudiant', d.etudiants[0].id],
  ];
  for (const [n, email, role, typeProfil, profilId] of comptes) {
    d.utilisateurs.push({ id: await oid('utilisateur', n), email, roles: [role], typeProfil, profilId, statut: 'actif' });
  }

  return d;
}

let cache = null;

export async function chargerDonnees() {
  if (cache) return cache;
  const enregistre = localStorage.getItem(CLE);
  cache = enregistre ? JSON.parse(enregistre) : await generer();
  if (!enregistre) sauverDonnees();
  return cache;
}

export function sauverDonnees() {
  if (cache) localStorage.setItem(CLE, JSON.stringify(cache));
}

export function reinitialiserDemo() {
  localStorage.removeItem(CLE);
  cache = null;
}

/** Nouvel identifiant au format ObjectId (24 caractères hexadécimaux) pour les documents créés en démo. */
export function nouvelId() {
  const octets = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('');
}
