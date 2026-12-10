// Mise en page commune : menu selon le rôle, contrôle d'accès des pages, pied de page.
import { api } from './api.js';
import { lireJeton, lireUtilisateur, enregistrerUtilisateur, viderSession, roleDe, pageAccueilDuRole } from './session.js';
import { html, brut } from './ui.js';

const MENUS = {
  admin: [
    ['/tableau-de-bord', 'Tableau de bord'],
    ['/etudiants', 'Étudiants'],
    ['/formateurs', 'Formateurs'],
    ['/formations', 'Formations'],
    ['/inscriptions', 'Inscriptions'],
    ['/comptes', 'Comptes'],
  ],
  formateur: [
    ['/espace-formateur', 'Mes formations'],
    ['/formations', 'Catalogue'],
  ],
  etudiant: [
    ['/formations', 'Formations'],
    ['/mes-inscriptions', 'Mes inscriptions et notes'],
  ],
};

const LIBELLES_ROLES = { admin: 'Administrateur', formateur: 'Formateur', etudiant: 'Étudiant' };

function lienActif(href) {
  return location.pathname === href || (href !== '/' && location.pathname.startsWith(`${href}/`));
}

function afficherEntete(utilisateur) {
  const role = roleDe(utilisateur);
  const liens = (MENUS[role] ?? []).map(([href, libelle]) => html`
    <li class="nav-item"><a class="nav-link text-nowrap${brut(lienActif(href) ? ' active' : '')}" ${brut(lienActif(href) ? 'aria-current="page"' : '')} href="${href}">${libelle}</a></li>`);
  const nom = [utilisateur?.prenom, utilisateur?.nom].filter(Boolean).join(' ') || utilisateur?.email || '';

  const droite = utilisateur
    ? html`
      <span class="utilisateur-connecte text-nowrap me-xl-2">${nom} <span class="badge badge-doux-primary ms-1">${LIBELLES_ROLES[role] ?? ''}</span></span>
      <button type="button" class="btn btn-outline-secondary btn-sm text-nowrap" id="bouton-deconnexion">Se déconnecter</button>`
    // Pas de bouton « Se connecter » sur la page de connexion elle-même.
    : (location.pathname === '/connexion' ? '' : html`<a class="btn btn-primary btn-sm" href="/connexion">Se connecter</a>`);

  const entete = document.getElementById('entete');
  entete.innerHTML = html`
    <a class="visually-hidden-focusable btn btn-light m-2 position-absolute" href="#contenu">Aller au contenu</a>
    <nav class="navbar navbar-expand-xl entete" aria-label="Navigation principale">
      <div class="container">
        <a class="navbar-brand" href="${utilisateur ? pageAccueilDuRole(role) : '/'}">
          <img src="/img/logo-mark.svg" alt="" width="30" height="30">
          <span>Mon<span class="marque-campus">Campus</span></span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menu-principal"
                aria-controls="menu-principal" aria-expanded="false" aria-label="Ouvrir le menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="menu-principal">
          <ul class="navbar-nav me-auto">${brut(liens.join(''))}</ul>
          <div class="d-flex flex-column flex-xl-row align-items-xl-center gap-2 py-2 py-xl-0 ms-xl-3">
            ${brut(droite)}
          </div>
        </div>
      </div>
    </nav>`;

  document.getElementById('bouton-deconnexion')?.addEventListener('click', () => {
    viderSession();
    location.href = '/connexion?deconnecte=1';
  });
}

function afficherPied() {
  const pied = document.getElementById('pied');
  if (pied) {
    pied.className = 'pied py-3 small mt-auto';
    pied.innerHTML = '<div class="container d-flex flex-wrap justify-content-between gap-2">'
      + '<span><strong>MonCampus</strong> · Gestion des formations</span>'
      + '<span>© 2026 MonCampus · Projet Master 1</span></div>';
  }
}

/**
 * À appeler en premier dans chaque page privée.
 * Vérifie la connexion et le rôle, affiche le menu, et renvoie l'utilisateur connecté.
 * @param {{roles: string[]}} options rôles autorisés : 'admin', 'formateur', 'etudiant'
 */
export async function initPage({ roles }) {
  if (!lireJeton()) {
    location.href = `/connexion?retour=${encodeURIComponent(location.pathname + location.search)}`;
    return new Promise(() => {});
  }
  let utilisateur = lireUtilisateur();
  if (!utilisateur) {
    utilisateur = await api('GET', '/api/me');
    enregistrerUtilisateur(utilisateur);
  }
  const role = roleDe(utilisateur);
  if (!roles.includes(role)) {
    location.href = pageAccueilDuRole(role);
    return new Promise(() => {});
  }
  afficherEntete(utilisateur);
  afficherPied();
  return utilisateur;
}

/** Pour les pages publiques (accueil, connexion) : menu sans contrôle d'accès. */
export function initPagePublique() {
  afficherEntete(lireJeton() ? lireUtilisateur() : null);
  afficherPied();
}
