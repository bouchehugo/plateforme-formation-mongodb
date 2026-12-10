// Formations, page partagée par les trois rôles :
// - tous : catalogue avec recherche, filtres, tri et fiche détaillée ;
// - étudiant : inscription en un clic ;
// - administrateur : création, modification, suppression, liste des inscrits, inscription d'un étudiant, annulation.
import { api, query } from '../api.js';
import { initPage } from '../layout.js';
import { roleDe } from '../session.js';
import { creerListe } from '../liste.js';
import { creerFormulaireModale } from '../formulaire-modale.js';
import {
  html, brut, badgeStatut, formatDate, formatPrix, formatNote, confirmer, notifier, afficherErreur, pendant, debounce,
} from '../ui.js';

const utilisateur = await initPage({ roles: ['admin', 'formateur', 'etudiant'] });
const role = roleDe(utilisateur);
const estAdmin = role === 'admin';

// Éléments réservés à certains rôles : data-role="admin formateur".
document.querySelectorAll('[data-role]').forEach((el) => el.classList.toggle('d-none', !el.dataset.role.split(' ').includes(role)));
const voitStatut = estAdmin || role === 'formateur';

let formations = [];

// ---------- Catégories (filtre et formulaire) ----------

try {
  const categories = await api('GET', '/api/formations/categories');
  document.getElementById('filtre-categorie').insertAdjacentHTML('beforeend', categories.map((c) => html`<option>${c}</option>`).join(''));
  document.getElementById('liste-categories').innerHTML = categories.map((c) => html`<option>${c}</option>`).join('');
} catch (erreur) {
  // Route pas encore codée : on garde simplement le filtre « Toutes ».
  if (!erreur.indisponible) afficherErreur(erreur);
}

// ---------- Liste ----------

function places(f) {
  const taux = f.capaciteMax ? Math.min(100, Math.round((f.placesOccupees / f.capaciteMax) * 100)) : 0;
  const couleur = taux >= 100 ? 'bg-danger' : taux >= 80 ? 'bg-warning' : 'bg-primary';
  return html`
    <div class="small text-nowrap" style="font-variant-numeric: tabular-nums">${f.placesOccupees} / ${f.capaciteMax}</div>
    <div class="progress jauge" role="progressbar" aria-label="Places occupées" aria-valuenow="${taux}" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-bar ${couleur}" style="width: ${taux}%"></div>
    </div>`;
}

function actions(f) {
  if (estAdmin) {
    return html`
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="inscrits" data-id="${f.id}">Inscrits</button>
      <button type="button" class="btn btn-sm btn-outline-primary" data-action="modifier" data-id="${f.id}">Modifier</button>
      ${brut(f.statut !== 'archivee' ? html`<button type="button" class="btn btn-sm btn-outline-secondary" data-action="archiver" data-id="${f.id}">Archiver</button>` : '')}
      <button type="button" class="btn btn-sm btn-outline-danger" data-action="supprimer" data-id="${f.id}">Supprimer</button>`;
  }
  if (role === 'etudiant') {
    if (f.inscrit) return '<span class="badge badge-doux-success">Inscrit</span>';
    if (f.placesOccupees >= f.capaciteMax) return '<span class="badge badge-doux-secondary">Complet</span>';
    return html`<button type="button" class="btn btn-sm btn-primary" data-action="inscrire" data-id="${f.id}">S’inscrire</button>`;
  }
  return html`<button type="button" class="btn btn-sm btn-outline-secondary" data-action="detail" data-id="${f.id}">Détail</button>`;
}

const liste = creerListe({
  route: '/api/formations',
  filtres: document.getElementById('filtres'),
  corps: document.getElementById('lignes'),
  pagination: document.getElementById('pagination'),
  compteur: document.getElementById('compteur'),
  colonnes: voitStatut ? 9 : 8,
  tri: 'dateDebut',
  ligne: (f) => html`
    <tr>
      <td><button type="button" class="btn btn-link p-0 text-start fw-semibold" data-action="detail" data-id="${f.id}">${f.titre}</button></td>
      <td>${f.categorie}</td>
      <td class="text-nowrap">${f.formateur ? `${f.formateur.prenom} ${f.formateur.nom}` : '—'}</td>
      <td class="text-nowrap small">${formatDate(f.dateDebut)}<br><span class="text-body-secondary">au ${formatDate(f.dateFin)}</span></td>
      <td class="nombre">${f.dureeHeures} h</td>
      <td class="nombre">${formatPrix(f.prix)}</td>
      <td style="min-width: 6rem">${brut(places(f))}</td>
      ${brut(voitStatut ? html`<td>${badgeStatut(f.statut)}</td>` : '')}
      <td class="text-end text-nowrap">${brut(actions(f))}</td>
    </tr>`,
  apres: (items) => { formations = items; },
});

// ---------- Détail ----------

function afficherDetail(f) {
  document.getElementById('titre-detail').textContent = f.titre;
  document.getElementById('contenu-detail').innerHTML = html`
    <p>${f.description}</p>
    <dl class="row mb-0">
      <dt class="col-sm-4">Catégorie</dt><dd class="col-sm-8">${f.categorie}</dd>
      <dt class="col-sm-4">Formateur</dt><dd class="col-sm-8">${f.formateur ? `${f.formateur.prenom} ${f.formateur.nom}` : '—'}</dd>
      <dt class="col-sm-4">Dates</dt><dd class="col-sm-8">du ${formatDate(f.dateDebut)} au ${formatDate(f.dateFin)}</dd>
      <dt class="col-sm-4">Durée</dt><dd class="col-sm-8">${f.dureeHeures} heures</dd>
      <dt class="col-sm-4">Prix</dt><dd class="col-sm-8">${formatPrix(f.prix)}</dd>
      <dt class="col-sm-4">Places</dt><dd class="col-sm-8">${f.placesOccupees} occupées sur ${f.capaciteMax}</dd>
      ${brut(voitStatut ? html`<dt class="col-sm-4">Statut</dt><dd class="col-sm-8">${badgeStatut(f.statut)}</dd>` : '')}
    </dl>`;
  const pied = document.getElementById('pied-detail');
  pied.innerHTML = '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Fermer</button>';
  if (role === 'etudiant') pied.insertAdjacentHTML('afterbegin', `<span class="me-auto">${actions(f)}</span>`);
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modale-detail')).show();
}

// ---------- Inscription d'un étudiant (lui-même) ----------

async function inscrire(f, bouton) {
  const ok = await confirmer({
    titre: 'Confirmer l’inscription',
    message: `S’inscrire à « ${f.titre} » (du ${formatDate(f.dateDebut)} au ${formatDate(f.dateFin)}, ${formatPrix(f.prix)}) ?`,
    bouton: 'S’inscrire',
    danger: false,
  });
  if (!ok) return;
  await pendant(bouton, async () => {
    try {
      // POST /api/inscriptions : l'API inscrit toujours l'étudiant connecté lui-même.
      await api('POST', '/api/inscriptions', { formationId: f.id });
      notifier('Inscription enregistrée. Retrouvez-la dans « Mes inscriptions ».');
      bootstrap.Modal.getInstance(document.getElementById('modale-detail'))?.hide();
      liste.recharger();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  });
}

// ---------- Administration ----------

let formulaire;
if (estAdmin) {
  const formateurs = await api('GET', `/api/formateurs${query({ parPage: 100, tri: 'nom', statut: 'actif' })}`).catch((e) => { if (!e.indisponible) afficherErreur(e); return { items: [] }; });
  document.getElementById('formateurId').insertAdjacentHTML('beforeend',
    formateurs.items.map((f) => html`<option value="${f.id}">${f.nom} ${f.prenom} · ${f.specialite}</option>`).join(''));

  formulaire = creerFormulaireModale({
    modale: document.getElementById('modale-formation'),
    preparer: (v) => ({ ...v, prix: Number(v.prix), dureeHeures: Number(v.dureeHeures), capaciteMax: Number(v.capaciteMax) }),
    envoyer: (valeurs, id) => (id ? api('PUT', `/api/formations/${id}`, valeurs) : api('POST', '/api/formations', valeurs)),
    apres: () => liste.recharger(),
  });

  document.getElementById('bouton-ajouter').addEventListener('click', () => formulaire.ouvrir('Créer une formation', { statut: 'brouillon', capaciteMax: 20 }));
}

let formationInscrits = null;
/** Étudiants déjà inscrits (actifs) à la formation ouverte : ils ne sont pas proposés à l'inscription. */
let dejaInscrits = new Set();

/** Formation complète : on désactive le formulaire d'inscription et on l'indique. */
function majFormulaireInscription(complete) {
  const formulaire = document.getElementById('formulaire-inscrire');
  formulaire.querySelectorAll('input, select, button').forEach((champ) => { champ.disabled = complete; });
  formulaire.querySelector('[type=submit]').textContent = complete ? 'Formation complète' : 'Inscrire';
}

async function chargerInscrits() {
  const contenu = document.getElementById('contenu-inscrits');
  contenu.innerHTML = '<p class="text-body-secondary">Chargement…</p>';
  try {
    // GET /api/formations/{id}/inscrits : inscriptions actives avec le nom de l'étudiant (pipeline $lookup côté API).
    const { inscrits: items, moyenne } = await api('GET', `/api/formations/${formationInscrits.id}/inscrits`);
    const actives = items.length;
    dejaInscrits = new Set(items.map((i) => i.etudiantId));
    majFormulaireInscription(actives >= formationInscrits.capaciteMax);
    chercherEtudiants(document.getElementById('recherche-etudiant').value.trim());
    contenu.innerHTML = items.length
      ? html`
        <p class="small text-body-secondary">${actives} inscription${actives > 1 ? 's' : ''} active${actives > 1 ? 's' : ''} sur ${formationInscrits.capaciteMax} place${formationInscrits.capaciteMax > 1 ? 's' : ''} · moyenne ${formatNote(moyenne)}.</p>
        <div class="table-responsive"><table class="table table-sm align-middle">
          <thead><tr><th scope="col">Étudiant</th><th scope="col">Niveau</th><th scope="col">Inscrit le</th><th scope="col">Statut</th><th scope="col" class="nombre">Note</th><th scope="col"></th></tr></thead>
          <tbody>${brut(items.map((i) => html`
            <tr>
              <td>${i.prenom} ${i.nom}<br><span class="small text-body-secondary">${i.email}</span></td>
              <td>${i.niveau}</td>
              <td>${formatDate(i.dateInscription)}</td>
              <td>${badgeStatut('active')}</td>
              <td class="nombre">${formatNote(i.note)}</td>
              <td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger" data-annuler="${i.inscriptionId}">Annuler</button></td>
            </tr>`).join(''))}</tbody>
        </table></div>`
      : '<p class="text-body-secondary mb-0">Aucun étudiant inscrit pour l’instant.</p>';
  } catch (erreur) {
    contenu.innerHTML = '<p class="text-danger mb-0">Impossible de charger les inscrits.</p>';
    afficherErreur(erreur);
  }
}

function ouvrirInscrits(f) {
  formationInscrits = f;
  document.getElementById('titre-inscrits').textContent = `Inscrits · ${f.titre}`;
  document.getElementById('formulaire-inscrire').reset();
  dejaInscrits = new Set();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modale-inscrits')).show();
  chargerInscrits();
}

async function chercherEtudiants(q) {
  const select = document.getElementById('etudiantId');
  try {
    const { items } = await api('GET', `/api/etudiants${query({ q, statut: 'actif', parPage: 20, tri: 'nom' })}`);
    // On ne propose pas les étudiants déjà inscrits à cette formation.
    const proposables = items.filter((e) => !dejaInscrits.has(e.id));
    select.innerHTML = '<option value="">Choisir un étudiant…</option>'
      + proposables.map((e) => html`<option value="${e.id}">${e.nom} ${e.prenom} (${e.niveau}) · ${e.email}</option>`).join('');
  } catch (erreur) {
    if (erreur.indisponible) {
      select.innerHTML = '<option value="">Liste des étudiants indisponible pour le moment</option>';
    } else {
      afficherErreur(erreur);
    }
  }
}

if (estAdmin) {
  document.getElementById('recherche-etudiant').addEventListener('input', debounce((e) => chercherEtudiants(e.target.value.trim())));

  document.getElementById('formulaire-inscrire').addEventListener('submit', async (e) => {
    e.preventDefault();
    const etudiantId = document.getElementById('etudiantId').value;
    if (!etudiantId) {
      notifier('Choisissez d’abord un étudiant.', 'warning');
      return;
    }
    await pendant(e.submitter ?? e.target.querySelector('[type=submit]'), async () => {
      try {
        await api('POST', '/api/inscriptions', { formationId: formationInscrits.id, etudiantId });
        notifier('Étudiant inscrit.');
        e.target.reset();
        chargerInscrits();
        liste.recharger();
      } catch (erreur) {
        afficherErreur(erreur);
      }
    });
  });

  document.getElementById('contenu-inscrits').addEventListener('click', async (e) => {
    const bouton = e.target.closest('[data-annuler]');
    if (!bouton) return;
    const ok = await confirmer({ titre: 'Annuler l’inscription', message: 'Annuler cette inscription ? La place sera libérée.', bouton: 'Annuler l’inscription' });
    if (!ok) return;
    try {
      await api('PATCH', `/api/inscriptions/${bouton.dataset.annuler}/annulation`);
      notifier('Inscription annulée.');
      chargerInscrits();
      liste.recharger();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  });
}

// ---------- Clics sur les boutons de la liste et de la fiche ----------

async function surClic(e) {
  const bouton = e.target.closest('[data-action]');
  if (!bouton) return;
  const f = formations.find((x) => x.id === bouton.dataset.id);
  if (!f) return;

  switch (bouton.dataset.action) {
    case 'detail': afficherDetail(f); break;
    case 'inscrire': inscrire(f, bouton); break;
    case 'inscrits': ouvrirInscrits(f); break;
    case 'modifier':
      formulaire.ouvrir(`Modifier « ${f.titre} »`, { ...f, formateurId: f.formateur?.id }, f.id);
      break;
    case 'supprimer': {
      const ok = await confirmer({
        titre: 'Supprimer la formation',
        message: `Supprimer définitivement « ${f.titre} » ? Si elle a des inscriptions, la suppression sera refusée : archivez-la plutôt.`,
        bouton: 'Supprimer',
      });
      if (!ok) return;
      try {
        await api('DELETE', `/api/formations/${f.id}`);
        notifier('Formation supprimée.');
        liste.recharger();
      } catch (erreur) {
        afficherErreur(erreur);
      }
      break;
    }
    case 'archiver': {
      // RG07 : une formation qui a des inscriptions ne se supprime pas, on l'archive (elle garde son historique).
      const ok = await confirmer({
        titre: 'Archiver la formation',
        message: `Archiver « ${f.titre} » ? Elle ne sera plus proposée aux étudiants, mais ses inscriptions et ses notes sont conservées.`,
        bouton: 'Archiver',
        danger: false,
      });
      if (!ok) return;
      try {
        await api('PATCH', `/api/formations/${f.id}/archivage`);
        notifier('Formation archivée.');
        liste.recharger();
      } catch (erreur) {
        afficherErreur(erreur);
      }
      break;
    }
    default:
  }
}

document.getElementById('lignes').addEventListener('click', surClic);
document.getElementById('pied-detail').addEventListener('click', surClic);

liste.charger();
