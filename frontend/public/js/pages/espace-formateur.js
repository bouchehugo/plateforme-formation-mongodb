// Espace formateur : ses formations (GET /api/formateur/formations), leurs inscrits et la saisie des notes.
// L'API refuse (403) une note sur une formation dont il n'est pas responsable.
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { html, brut, badgeStatut, formatDate, formatNote, notifier, afficherErreur, pendant } from '../ui.js';

await initPage({ roles: ['formateur'] });

const liste = document.getElementById('liste-formations');
const zoneInscrits = document.getElementById('inscrits');
let formations = [];
let courante = null;

async function chargerFormations() {
  try {
    ({ items: formations } = await api('GET', '/api/formateur/formations'));
    if (!formations.length) {
      liste.innerHTML = '<div class="list-group-item text-body-secondary">Vous n’êtes responsable d’aucune formation.</div>';
      return;
    }
    liste.innerHTML = formations.map((f) => html`
      <button type="button" class="list-group-item list-group-item-action${brut(f.id === courante?.id ? ' active' : '')}" data-id="${f.id}"
              ${brut(f.id === courante?.id ? 'aria-current="true"' : '')}>
        <div class="d-flex justify-content-between gap-2">
          <span class="fw-semibold">${f.titre}</span>
          ${badgeStatut(f.statut)}
        </div>
        <div class="small">Début ${formatDate(f.dateDebut)} · ${f.nbInscrits} inscrit${f.nbInscrits > 1 ? 's' : ''} · moyenne ${formatNote(f.moyenne)}</div>
      </button>`).join('');
  } catch (erreur) {
    if (erreur.indisponible) {
      liste.innerHTML = html`<div class="list-group-item text-body-secondary">${erreur.message}</div>`;
    } else {
      liste.innerHTML = '<div class="list-group-item text-danger">Impossible de charger vos formations.</div>';
      afficherErreur(erreur);
    }
  }
}

async function afficherInscrits(formation) {
  courante = formation;
  liste.querySelectorAll('[data-id]').forEach((b) => {
    const actif = b.dataset.id === formation.id;
    b.classList.toggle('active', actif);
    if (actif) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  document.getElementById('titre-formation').textContent = formation.titre;
  document.getElementById('infos-formation').textContent =
    `Du ${formatDate(formation.dateDebut)} au ${formatDate(formation.dateFin)} · ${formation.placesOccupees} / ${formation.capaciteMax} places`;
  zoneInscrits.innerHTML = '<p class="text-body-secondary">Chargement…</p>';

  try {
    // GET /api/formations/{id}/inscrits : refusé (403) par l'API si ce formateur n'est pas responsable de la formation.
    const { inscrits: actives } = await api('GET', `/api/formations/${formation.id}/inscrits`);
    if (!actives.length) {
      zoneInscrits.innerHTML = '<p class="text-body-secondary mb-0">Aucun étudiant inscrit à cette formation.</p>';
      return;
    }
    zoneInscrits.innerHTML = html`
      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead><tr><th scope="col">Étudiant</th><th scope="col">Niveau</th><th scope="col" style="width: 13rem">Note / 20</th></tr></thead>
          <tbody>${brut(actives.map((i) => html`
            <tr>
              <td>${i.prenom} ${i.nom}<br><span class="small text-body-secondary">${i.email}</span></td>
              <td>${i.niveau}</td>
              <td>
                <form class="d-flex gap-2" data-inscription="${i.inscriptionId}" novalidate>
                  <label class="visually-hidden" for="note-${i.inscriptionId}">Note de ${i.prenom} ${i.nom}</label>
                  <input type="number" class="form-control form-control-sm" id="note-${i.inscriptionId}" name="note"
                         min="0" max="20" step="0.25" value="${i.note ?? ''}" inputmode="decimal" style="max-width: 6rem">
                  <button type="submit" class="btn btn-sm btn-outline-primary">Enregistrer</button>
                </form>
              </td>
            </tr>`).join(''))}</tbody>
        </table>
      </div>`;
  } catch (erreur) {
    zoneInscrits.innerHTML = '<p class="text-danger mb-0">Impossible de charger les inscrits.</p>';
    afficherErreur(erreur);
  }
}

liste.addEventListener('click', (e) => {
  const bouton = e.target.closest('[data-id]');
  const formation = formations.find((f) => f.id === bouton?.dataset.id);
  if (formation) afficherInscrits(formation);
});

zoneInscrits.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formulaire = e.target;
  const champ = formulaire.elements.note;
  const valeur = champ.value.trim();

  champ.classList.remove('is-invalid');
  const note = Number(valeur);
  if (valeur === '' || Number.isNaN(note) || note < 0 || note > 20) {
    champ.classList.add('is-invalid');
    notifier('La note doit être comprise entre 0 et 20.', 'error');
    return;
  }

  await pendant(formulaire.querySelector('[type=submit]'), async () => {
    try {
      await api('PUT', `/api/inscriptions/${formulaire.dataset.inscription}/note`, { note });
      notifier(`Note enregistrée : ${formatNote(note)}.`);
      await chargerFormations();
    } catch (erreur) {
      champ.classList.add('is-invalid');
      afficherErreur(erreur);
    }
  });
});

await chargerFormations();
if (formations.length) afficherInscrits(formations[0]);
