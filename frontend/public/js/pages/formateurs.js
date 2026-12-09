// Gestion des formateurs (administrateur) : liste, recherche, ajout, modification, suppression et formations de chacun.
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { creerListe } from '../liste.js';
import { creerFormulaireModale } from '../formulaire-modale.js';
import { html, brut, badgeStatut, formatDate, confirmer, notifier, afficherErreur } from '../ui.js';

await initPage({ roles: ['admin'] });

let formateurs = [];

const liste = creerListe({
  route: '/api/formateurs',
  filtres: document.getElementById('filtres'),
  corps: document.getElementById('lignes'),
  pagination: document.getElementById('pagination'),
  compteur: document.getElementById('compteur'),
  colonnes: 7,
  tri: 'nom',
  ligne: (f) => html`
    <tr>
      <td class="fw-semibold">${f.nom}</td>
      <td>${f.prenom}</td>
      <td><a href="mailto:${f.email}">${f.email}</a></td>
      <td>${f.specialite}</td>
      <td class="nombre">
        <button type="button" class="btn btn-link btn-sm p-0" data-formations="${f.id}">${f.nbFormations}</button>
      </td>
      <td>${badgeStatut(f.statut)}</td>
      <td class="text-end text-nowrap">
        <button type="button" class="btn btn-sm btn-outline-primary" data-modifier="${f.id}">Modifier</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-supprimer="${f.id}">Supprimer</button>
      </td>
    </tr>`,
  apres: (items) => { formateurs = items; },
});

const formulaire = creerFormulaireModale({
  modale: document.getElementById('modale-formateur'),
  envoyer: (valeurs, id) => (id ? api('PUT', `/api/formateurs/${id}`, valeurs) : api('POST', '/api/formateurs', valeurs)),
  apres: () => liste.recharger(),
});

document.getElementById('bouton-ajouter').addEventListener('click', () => formulaire.ouvrir('Ajouter un formateur', { statut: 'actif' }));

async function afficherFormations(formateur) {
  const modale = document.getElementById('modale-formations');
  const contenu = document.getElementById('contenu-formations');
  document.getElementById('titre-formations').textContent = `Formations de ${formateur.prenom} ${formateur.nom}`;
  contenu.innerHTML = '<p class="text-body-secondary">Chargement…</p>';
  bootstrap.Modal.getOrCreateInstance(modale).show();
  try {
    const detail = await api('GET', `/api/formateurs/${formateur.id}`);
    contenu.innerHTML = detail.formations.length
      ? html`<ul class="list-group">${brut(detail.formations.map((f) => html`
          <li class="list-group-item d-flex justify-content-between align-items-center gap-2">
            <span>${f.titre}<br><span class="small text-body-secondary">Début : ${formatDate(f.dateDebut)}</span></span>
            ${badgeStatut(f.statut)}
          </li>`).join(''))}</ul>`
      : '<p class="text-body-secondary mb-0">Ce formateur n’est responsable d’aucune formation.</p>';
  } catch (erreur) {
    contenu.innerHTML = '<p class="text-danger mb-0">Impossible de charger les formations.</p>';
    afficherErreur(erreur);
  }
}

document.getElementById('lignes').addEventListener('click', async (e) => {
  const bouton = e.target.closest('button');
  if (!bouton) return;
  const id = bouton.dataset.modifier ?? bouton.dataset.supprimer ?? bouton.dataset.formations;
  const formateur = formateurs.find((x) => x.id === id);
  if (!formateur) return;

  if (bouton.dataset.formations) afficherFormations(formateur);
  if (bouton.dataset.modifier) formulaire.ouvrir(`Modifier ${formateur.prenom} ${formateur.nom}`, formateur, formateur.id);
  if (bouton.dataset.supprimer) {
    const ok = await confirmer({
      titre: 'Supprimer le formateur',
      message: `Supprimer définitivement ${formateur.prenom} ${formateur.nom} ? Cette action est irréversible.`,
      bouton: 'Supprimer',
    });
    if (!ok) return;
    try {
      await api('DELETE', `/api/formateurs/${formateur.id}`);
      notifier('Formateur supprimé.');
      liste.recharger();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  }
});

liste.charger();
