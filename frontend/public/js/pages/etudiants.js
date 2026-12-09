// Gestion des étudiants (administrateur) : liste, recherche, filtre par niveau, ajout, modification, suppression.
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { creerListe } from '../liste.js';
import { creerFormulaireModale } from '../formulaire-modale.js';
import { html, badgeStatut, formatDate, confirmer, notifier, afficherErreur } from '../ui.js';

await initPage({ roles: ['admin'] });

let etudiants = [];

const liste = creerListe({
  route: '/api/etudiants',
  filtres: document.getElementById('filtres'),
  corps: document.getElementById('lignes'),
  pagination: document.getElementById('pagination'),
  compteur: document.getElementById('compteur'),
  colonnes: 7,
  tri: 'nom',
  ligne: (e) => html`
    <tr>
      <td class="fw-semibold">${e.nom}</td>
      <td>${e.prenom}</td>
      <td><a href="mailto:${e.email}">${e.email}</a></td>
      <td>${e.niveau}</td>
      <td>${badgeStatut(e.statut)}</td>
      <td>${formatDate(e.createdAt)}</td>
      <td class="text-end text-nowrap">
        <button type="button" class="btn btn-sm btn-outline-primary" data-modifier="${e.id}">Modifier</button>
        <button type="button" class="btn btn-sm btn-outline-danger" data-supprimer="${e.id}">Supprimer</button>
      </td>
    </tr>`,
  apres: (items) => { etudiants = items; },
});

const formulaire = creerFormulaireModale({
  modale: document.getElementById('modale-etudiant'),
  envoyer: (valeurs, id) => (id ? api('PUT', `/api/etudiants/${id}`, valeurs) : api('POST', '/api/etudiants', valeurs)),
  apres: () => liste.recharger(),
});

document.getElementById('bouton-ajouter').addEventListener('click', () => formulaire.ouvrir('Ajouter un étudiant', { statut: 'actif' }));

document.getElementById('lignes').addEventListener('click', async (e) => {
  const modifier = e.target.closest('[data-modifier]');
  const supprimer = e.target.closest('[data-supprimer]');
  if (modifier) {
    const etudiant = etudiants.find((x) => x.id === modifier.dataset.modifier);
    formulaire.ouvrir(`Modifier ${etudiant.prenom} ${etudiant.nom}`, etudiant, etudiant.id);
  }
  if (supprimer) {
    const etudiant = etudiants.find((x) => x.id === supprimer.dataset.supprimer);
    const ok = await confirmer({
      titre: 'Supprimer l’étudiant',
      message: `Supprimer définitivement ${etudiant.prenom} ${etudiant.nom} ? Cette action est irréversible.`,
      bouton: 'Supprimer',
    });
    if (!ok) return;
    try {
      await api('DELETE', `/api/etudiants/${etudiant.id}`);
      notifier('Étudiant supprimé.');
      liste.recharger();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  }
});

liste.charger();
