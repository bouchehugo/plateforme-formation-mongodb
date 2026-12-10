// Appels à l'API Symfony, partagés par toutes les pages.
// - ajoute le jeton JWT à chaque requête ;
// - renvoie vers la page de connexion si le jeton est refusé (401) ;
// - bascule sur les données de démo si la route n'existe pas encore (voir docs/api-contrat.md, « Mode démo »).
import { lireJeton, lireUtilisateur, viderSession } from './session.js';
import { repondreDemo } from './demo/serveur.js';

const { apiUrl, modeDemo } = window.APP_CONFIG;

/** Erreur renvoyée par l'API : status HTTP, message à afficher et erreurs par champ de formulaire. */
export class ErreurApi extends Error {
  constructor(status, message, erreurs = {}) {
    super(message);
    this.status = status;
    this.erreurs = erreurs;
  }
}

/** true dès qu'au moins une réponse de la page vient des données de démo (le menu affiche alors un badge). */
export let demoUtilisee = false;

function signalerDemo() {
  if (!demoUtilisee) {
    demoUtilisee = true;
    document.dispatchEvent(new CustomEvent('demo-utilisee'));
  }
}

async function appelReel(methode, chemin, corps, jeton) {
  const headers = { Accept: 'application/json' };
  if (corps !== undefined) headers['Content-Type'] = 'application/json';
  if (jeton) headers.Authorization = `Bearer ${jeton}`;

  const reponse = await fetch(apiUrl + chemin, {
    method: methode,
    headers,
    body: corps !== undefined ? JSON.stringify(corps) : undefined,
  });
  const estJson = (reponse.headers.get('Content-Type') || '').includes('json');
  const data = estJson ? await reponse.json().catch(() => null) : null;
  // Route pas encore codée dans l'API :
  // - l'API la signale par "routeInconnue": true (404 sans route, ou 405 route existante pour une autre méthode) ;
  // - sans ce champ, une 404 sans "message" (erreur brute de Symfony) veut dire la même chose.
  const routeAbsente = data?.routeInconnue === true || (reponse.status === 404 && typeof data?.message !== 'string');
  return { status: reponse.status, data, routeAbsente };
}

/**
 * Appelle l'API et renvoie les données de la réponse.
 * Lève une ErreurApi si le statut n'est pas 2xx.
 */
export async function api(methode, chemin, corps) {
  const jeton = lireJeton();
  const session = { jeton, utilisateur: lireUtilisateur() };
  let resultat;

  if (modeDemo === 'on' || jeton?.startsWith('demo:')) {
    resultat = await repondreDemo(methode, chemin, corps, session);
    signalerDemo();
  } else {
    try {
      resultat = await appelReel(methode, chemin, corps, jeton);
    } catch (e) {
      if (modeDemo !== 'auto') throw new ErreurApi(0, `Impossible de joindre l'API sur ${apiUrl}. Le serveur Symfony est-il lancé ?`);
      resultat = { routeAbsente: true };
    }
    if (resultat.routeAbsente && modeDemo === 'auto') {
      resultat = await repondreDemo(methode, chemin, corps, session);
      signalerDemo();
    }
  }

  const { status, data } = resultat;
  if (status === 401 && chemin !== '/api/login') {
    viderSession();
    const retour = encodeURIComponent(location.pathname + location.search);
    location.href = `/connexion?expire=1&retour=${retour}`;
    // On ne rend pas la main : la page change.
    return new Promise(() => {});
  }
  if (status < 200 || status >= 300) {
    throw new ErreurApi(status, data?.message || `Erreur ${status}`, data?.erreurs || {});
  }
  return data;
}

/**
 * Connexion aux comptes de démonstration (mot de passe "demo"), sans passer par l'API :
 * la vraie route /api/login existe, mais ces comptes n'ont pas ce mot de passe dans MongoDB.
 */
export async function connexionDemo(email, password) {
  const { status, data } = await repondreDemo('POST', '/api/login', { email, password }, { jeton: null, utilisateur: null });
  if (status !== 200) throw new ErreurApi(status, data?.message ?? 'Identifiants invalides.');
  signalerDemo();
  return data;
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
