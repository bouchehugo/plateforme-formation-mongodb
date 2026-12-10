// Appels à l'API Symfony, partagés par toutes les pages.
// - ajoute le jeton JWT à chaque requête ;
// - renvoie vers la page de connexion si le jeton est refusé (401) ;
// - transforme les identifiants MongoDB "_id" en "id" pour les pages ;
// - signale clairement une fonctionnalité dont la route n'est pas encore codée dans l'API.
import { lireJeton, viderSession } from './session.js';

const { apiUrl } = window.APP_CONFIG;

/** Erreur renvoyée par l'API : status HTTP, message à afficher et erreurs par champ de formulaire. */
export class ErreurApi extends Error {
  constructor(status, message, erreurs = {}, indisponible = false) {
    super(message);
    this.status = status;
    this.erreurs = erreurs;
    /** true si la route n'existe pas encore dans l'API (fonctionnalité à venir). */
    this.indisponible = indisponible;
  }
}

/** Ajoute "id" à chaque objet qui a un "_id" (format renvoyé par l'API), dans toute la réponse. */
function normaliserIds(valeur) {
  if (Array.isArray(valeur)) return valeur.map(normaliserIds);
  if (valeur && typeof valeur === 'object') {
    const copie = {};
    for (const [cle, v] of Object.entries(valeur)) copie[cle] = normaliserIds(v);
    if (copie._id !== undefined && copie.id === undefined) copie.id = copie._id;
    return copie;
  }
  return valeur;
}

/** L'API renvoie les erreurs de champ en tableaux ({"email": ["...", "..."]}) : on les met bout à bout. */
function erreursDeChamps(erreurs) {
  const resultat = {};
  for (const [champ, messages] of Object.entries(erreurs ?? {})) {
    resultat[champ] = Array.isArray(messages) ? messages.join(' ') : String(messages);
  }
  return resultat;
}

/**
 * Appelle l'API et renvoie les données de la réponse.
 * Lève une ErreurApi si le statut n'est pas 2xx.
 */
export async function api(methode, chemin, corps) {
  const jeton = lireJeton();
  const headers = { Accept: 'application/json' };
  if (corps !== undefined) headers['Content-Type'] = 'application/json';
  if (jeton) headers.Authorization = `Bearer ${jeton}`;

  let reponse;
  try {
    reponse = await fetch(apiUrl + chemin, {
      method: methode,
      headers,
      body: corps !== undefined ? JSON.stringify(corps) : undefined,
    });
  } catch {
    throw new ErreurApi(0, `Impossible de joindre l'API sur ${apiUrl}. Le serveur Symfony est-il lancé ?`);
  }

  const estJson = (reponse.headers.get('Content-Type') || '').includes('json');
  const data = estJson ? await reponse.json().catch(() => null) : null;

  if (reponse.status === 401 && chemin !== '/api/login') {
    viderSession();
    const retour = encodeURIComponent(location.pathname + location.search);
    location.href = `/connexion?expire=1&retour=${retour}`;
    // On ne rend pas la main : la page change.
    return new Promise(() => {});
  }

  // Route pas encore codée dans l'API : signalée par "routeInconnue" (voir ApiExceptionListener).
  if (data?.routeInconnue === true) {
    throw new ErreurApi(reponse.status,
      `Pas encore disponible : la route ${methode} ${chemin.split('?')[0]} n'est pas encore codée dans l'API.`, {}, true);
  }

  if (!reponse.ok) {
    throw new ErreurApi(reponse.status, data?.message || `Erreur ${reponse.status}`, erreursDeChamps(data?.erreurs));
  }
  return normaliserIds(data);
}

/** Construit une query string en ignorant les valeurs vides : { q: 'a', niveau: '' } → "?q=a". */
export function query(params) {
  const p = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(params)) {
    if (valeur !== '' && valeur !== null && valeur !== undefined) p.set(cle, valeur);
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}
