// Jeton JWT et utilisateur connecté, gardés dans le sessionStorage de l'onglet :
// ils disparaissent à la fermeture du navigateur, et le jeton expire de toute façon au bout d'une heure côté API.

const CLE_JETON = 'jeton';
const CLE_UTILISATEUR = 'utilisateur';

export const lireJeton = () => sessionStorage.getItem(CLE_JETON);

export function lireUtilisateur() {
  try {
    return JSON.parse(sessionStorage.getItem(CLE_UTILISATEUR));
  } catch {
    return null;
  }
}

export function enregistrerSession(jeton, utilisateur) {
  sessionStorage.setItem(CLE_JETON, jeton);
  if (utilisateur) sessionStorage.setItem(CLE_UTILISATEUR, JSON.stringify(utilisateur));
}

export function enregistrerUtilisateur(utilisateur) {
  sessionStorage.setItem(CLE_UTILISATEUR, JSON.stringify(utilisateur));
}

export function viderSession() {
  sessionStorage.removeItem(CLE_JETON);
  sessionStorage.removeItem(CLE_UTILISATEUR);
}

/** 'admin' | 'formateur' | 'etudiant', à partir de roles: ['ROLE_ADMIN'] renvoyé par /api/me. */
export function roleDe(utilisateur) {
  const roles = utilisateur?.roles ?? [];
  if (roles.includes('ROLE_ADMIN')) return 'admin';
  if (roles.includes('ROLE_FORMATEUR')) return 'formateur';
  if (roles.includes('ROLE_ETUDIANT')) return 'etudiant';
  return null;
}

/** Page d'arrivée après connexion, selon le rôle. */
export function pageAccueilDuRole(role) {
  return { admin: '/tableau-de-bord', formateur: '/espace-formateur', etudiant: '/formations' }[role] ?? '/';
}
