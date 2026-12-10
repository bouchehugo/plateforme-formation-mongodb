// Petites fonctions d'affichage partagées : échappement, formats, messages, confirmation, pagination, formulaires.

/**
 * Échappe le texte avant de l'insérer en HTML (équivalent JS de htmlspecialchars()).
 * Règle du projet : toute donnée venant de l'API ou de l'utilisateur passe par echapper()
 * ou par element.textContent, jamais directement dans innerHTML.
 */
export function echapper(texte) {
  return String(texte ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/**
 * Gabarit HTML qui échappe automatiquement les valeurs : html`<td>${nom}</td>`.
 * Pour insérer du HTML déjà construit (un autre html`...`, un badge), l'entourer de brut().
 */
const BRUT = Symbol('brut');
export const brut = (s) => ({ [BRUT]: String(s) });
export function html(morceaux, ...valeurs) {
  return morceaux.reduce((acc, morceau, i) => {
    if (i === 0) return morceau;
    const v = valeurs[i - 1];
    const rendu = Array.isArray(v) ? v.map((x) => (x?.[BRUT] ?? echapper(x))).join('') : (v?.[BRUT] ?? echapper(v));
    return acc + rendu + morceau;
  }, '');
}

// ---------- Formats ----------

export const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '—');
export const formatPrix = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }));
export const formatNote = (n) => (n === null || n === undefined ? '—' : `${Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} / 20`);
export const formatNombre = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 1 }));
/** "2026-01-15T10:00:00Z" → "2026-01-15" pour un <input type="date">. */
export const versDateInput = (iso) => (iso ? iso.slice(0, 10) : '');

const STATUTS = {
  actif: ['Actif', 'success'], inactif: ['Inactif', 'secondary'],
  brouillon: ['Brouillon', 'warning'], publiee: ['Publiée', 'success'], archivee: ['Archivée', 'secondary'],
  active: ['Active', 'success'], annulee: ['Annulée', 'danger'],
};
export function badgeStatut(statut) {
  const [libelle, couleur] = STATUTS[statut] ?? [statut, 'secondary'];
  return brut(`<span class="badge badge-doux-${couleur}">${echapper(libelle)}</span>`);
}

// ---------- Messages (toasts Bootstrap) ----------

export function notifier(message, type = 'success') {
  let zone = document.getElementById('zone-notifications');
  if (!zone) {
    zone = document.createElement('div');
    zone.id = 'zone-notifications';
    zone.className = 'toast-container position-fixed top-0 end-0 p-3';
    zone.setAttribute('aria-live', 'polite');
    document.body.append(zone);
  }
  const couleur = { success: 'success', error: 'danger', warning: 'warning', info: 'primary' }[type] ?? 'primary';
  const toast = document.createElement('div');
  // Fond pâle et texte foncé de la même teinte (charte MonCampus : rien de criard).
  toast.className = `toast align-items-center badge-doux-${couleur}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = '<div class="d-flex"><div class="toast-body fw-medium"></div><button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Fermer"></button></div>';
  toast.querySelector('.toast-body').textContent = message;
  zone.append(toast);
  const instance = new bootstrap.Toast(toast, { delay: type === 'error' ? 7000 : 4000 });
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
  instance.show();
}

/** Affiche une erreur d'API : message en toast, erreurs de champs sous le formulaire si on le passe. */
export function afficherErreur(erreur, formulaire) {
  // Doublon refusé par l'index unique MongoDB (409 « … existe déjà avec cet email ») : on l'affiche sous le champ email.
  if (formulaire?.elements?.email && erreur.status === 409 && /email/i.test(erreur.message)) {
    erreur.erreurs = { ...erreur.erreurs, email: erreur.message };
  }
  if (formulaire && erreur.erreurs && Object.keys(erreur.erreurs).length) {
    afficherErreursChamps(formulaire, erreur.erreurs);
    notifier('Vérifiez les champs signalés en rouge.', 'error');
  } else {
    notifier(erreur.message || 'Une erreur est survenue.', 'error');
  }
}

// ---------- Confirmation ----------

/** Fenêtre de confirmation Bootstrap. Renvoie une promesse : true si l'utilisateur confirme. */
export function confirmer({ titre = 'Confirmer', message, bouton = 'Confirmer', danger = true }) {
  return new Promise((resolve) => {
    const modale = document.createElement('div');
    modale.className = 'modal fade';
    modale.tabIndex = -1;
    modale.innerHTML = html`
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header"><h2 class="modal-title h5">${titre}</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fermer"></button></div>
          <div class="modal-body"><p class="mb-0">${message}</p></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Annuler</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${bouton}</button>
          </div>
        </div>
      </div>`;
    document.body.append(modale);
    const instance = new bootstrap.Modal(modale);
    let reponse = false;
    modale.querySelector('[data-ok]').addEventListener('click', () => { reponse = true; instance.hide(); });
    modale.addEventListener('hidden.bs.modal', () => { modale.remove(); resolve(reponse); });
    instance.show();
  });
}

// ---------- Formulaires ----------

/** Lit les champs d'un formulaire en objet { nom: valeur }. */
export function lireFormulaire(formulaire) {
  return Object.fromEntries(new FormData(formulaire).entries());
}

/** Remplit un formulaire à partir d'un objet (les champs absents sont vidés). */
export function remplirFormulaire(formulaire, valeurs) {
  for (const champ of formulaire.elements) {
    if (!champ.name) continue;
    const v = valeurs?.[champ.name];
    champ.value = champ.type === 'date' ? versDateInput(v) : (v ?? '');
  }
}

export function viderErreursChamps(formulaire) {
  formulaire.querySelectorAll('.is-invalid').forEach((c) => c.classList.remove('is-invalid'));
  formulaire.querySelectorAll('.invalid-feedback[data-auto]').forEach((e) => e.remove());
}

export function afficherErreursChamps(formulaire, erreurs) {
  viderErreursChamps(formulaire);
  for (const [nom, message] of Object.entries(erreurs)) {
    const champ = formulaire.elements[nom];
    if (!champ) continue;
    champ.classList.add('is-invalid');
    const retour = document.createElement('div');
    retour.className = 'invalid-feedback';
    retour.dataset.auto = '';
    retour.textContent = message;
    champ.after(retour);
  }
  formulaire.querySelector('.is-invalid')?.focus();
}

/**
 * Vérifie le formulaire avec la validation HTML5 (required, min, max, type=email...) avant l'envoi,
 * et affiche les messages sous les champs. Renvoie true si tout est valide.
 * La vraie vérification reste côté API : celle-ci évite juste un aller-retour inutile.
 */
export function validerFormulaire(formulaire) {
  viderErreursChamps(formulaire);
  const erreurs = {};
  for (const champ of formulaire.elements) {
    if (champ.name && !champ.checkValidity()) erreurs[champ.name] = champ.validationMessage;
  }
  if (Object.keys(erreurs).length) {
    afficherErreursChamps(formulaire, erreurs);
    return false;
  }
  return true;
}

/** Désactive un bouton pendant une requête et affiche un indicateur de chargement. */
export async function pendant(bouton, action) {
  const texte = bouton.innerHTML;
  bouton.disabled = true;
  bouton.innerHTML = '<span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>' + texte;
  try {
    return await action();
  } finally {
    bouton.disabled = false;
    bouton.innerHTML = texte;
  }
}

// ---------- Pagination ----------

export function afficherPagination(conteneur, { page, total, parPage }, surChangement) {
  const nbPages = Math.max(1, Math.ceil(total / parPage));
  if (nbPages <= 1) {
    conteneur.replaceChildren();
    return;
  }
  const numeros = new Set([1, nbPages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= nbPages));
  const liste = [...numeros].sort((a, b) => a - b);
  let precedent = 0;
  let items = '';
  const item = (n, libelle, actif = false, desactive = false) =>
    `<li class="page-item${actif ? ' active' : ''}${desactive ? ' disabled' : ''}"><button type="button" class="page-link" data-page="${n}"${actif ? ' aria-current="page"' : ''}>${libelle}</button></li>`;
  items += item(page - 1, '&laquo;<span class="visually-hidden"> Précédent</span>', false, page === 1);
  for (const n of liste) {
    if (n - precedent > 1) items += '<li class="page-item disabled"><span class="page-link">…</span></li>';
    items += item(n, n, n === page);
    precedent = n;
  }
  items += item(page + 1, '&raquo;<span class="visually-hidden"> Suivant</span>', false, page === nbPages);
  conteneur.innerHTML = `<nav aria-label="Pagination"><ul class="pagination pagination-sm mb-0">${items}</ul></nav>`;
  conteneur.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => surChangement(Number(b.dataset.page))));
}

export function debounce(fn, delai = 300) {
  let minuteur;
  return (...args) => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => fn(...args), delai);
  };
}
