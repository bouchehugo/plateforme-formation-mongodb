// Mise en page commune : menu selon le rôle, contrôle d'accès des pages, badge du mode démo, pied de page.
import { api, demoUtilisee } from './api.js';
import { lireJeton, lireUtilisateur, enregistrerUtilisateur, viderSession, roleDe, pageAccueilDuRole } from './session.js';
import { reinitialiserDemo } from './demo/donnees.js';
import { html, brut, confirmer } from './ui.js';

const MENUS = {
  admin: [
    ['/tableau-de-bord', 'Tableau de bord'],
    ['/etudiants', 'Étudiants'],
    ['/formateurs', 'Formateurs'],
    ['/formations', 'Formations'],
    ['/inscriptions', 'Inscriptions'],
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
    : html`<a class="btn btn-primary btn-sm" href="/connexion">Se connecter</a>`;

  const entete = document.getElementById('entete');
  entete.innerHTML = html`
    <a class="visually-hidden-focusable btn btn-light m-2 position-absolute" href="#contenu">Aller au contenu</a>
    <nav class="navbar navbar-expand-xl entete" aria-label="Navigation principale">
      <div class="container">
        <a class="navbar-brand" href="${utilisateur ? pageAccueilDuRole(role) : '/'}">
          <img src="/img/logo-mark.svg" alt="" width="34" height="34">
          <span>Mon<span class="marque-campus">Campus</span></span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menu-principal"
                aria-controls="menu-principal" aria-expanded="false" aria-label="Ouvrir le menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="menu-principal">
          <ul class="navbar-nav me-auto">${brut(liens.join(''))}</ul>
          <div class="d-flex flex-column flex-xl-row align-items-xl-center gap-2 py-2 py-xl-0">
            <div class="dropdown d-none" id="badge-demo">
              <button class="btn btn-sm dropdown-toggle badge-doux-warning" type="button" data-bs-toggle="dropdown" aria-expanded="false">Démo</button>
              <div class="dropdown-menu dropdown-menu-end p-3 small" style="min-width: 18rem">
                <p class="mb-2">Certaines données de cette page sont des <strong>données de démonstration</strong> :
                  la route correspondante n'existe pas encore dans l'API Symfony.</p>
                <button type="button" class="btn btn-outline-danger btn-sm" id="bouton-reinitialiser-demo">Réinitialiser les données de démo</button>
              </div>
            </div>
            ${brut(droite)}
          </div>
        </div>
      </div>
    </nav>`;

  document.getElementById('bouton-deconnexion')?.addEventListener('click', () => {
    viderSession();
    location.href = '/connexion?deconnecte=1';
  });
  document.getElementById('bouton-reinitialiser-demo').addEventListener('click', async () => {
    const ok = await confirmer({
      titre: 'Réinitialiser la démo',
      message: 'Les ajouts, modifications, inscriptions et notes faits en mode démo seront perdus. Continuer ?',
      bouton: 'Réinitialiser',
    });
    if (ok) {
      reinitialiserDemo();
      location.reload();
    }
  });
  const montrerBadge = () => document.getElementById('badge-demo').classList.remove('d-none');
  if (demoUtilisee) montrerBadge();
  document.addEventListener('demo-utilisee', montrerBadge);
}

function afficherPied() {
  const pied = document.getElementById('pied');
  if (pied) {
    pied.className = 'pied py-3 small mt-auto';
    pied.innerHTML = '<div class="container d-flex flex-wrap justify-content-between gap-2">'
      + '<span><strong>MonCampus</strong> · Gestion des formations</span>'
      + '<span>Projet Master 1 · Base de données NoSQL MongoDB</span></div>';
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
