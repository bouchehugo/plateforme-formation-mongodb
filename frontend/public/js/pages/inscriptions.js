// Toutes les inscriptions (administrateur) : recherche par étudiant ou formation, filtre par statut, annulation.
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { creerListe } from '../liste.js';
import { html, brut, badgeStatut, formatDate, formatNote, confirmer, notifier, afficherErreur } from '../ui.js';

await initPage({ roles: ['admin'] });

const liste = creerListe({
  route: '/api/inscriptions',
  filtres: document.getElementById('filtres'),
  corps: document.getElementById('lignes'),
  pagination: document.getElementById('pagination'),
  compteur: document.getElementById('compteur'),
  colonnes: 6,
  tri: 'dateInscription',
  ordre: 'desc',
  ligne: (i) => html`
    <tr>
      <td>${i.etudiant?.prenom} ${i.etudiant?.nom}<br><span class="small text-body-secondary">${i.etudiant?.email}</span></td>
      <td>${i.formation?.titre}<br><span class="small text-body-secondary">Début : ${formatDate(i.formation?.dateDebut)}</span></td>
      <td>${formatDate(i.dateInscription)}</td>
      <td>${badgeStatut(i.statut)}${brut(i.dateAnnulation ? html`<br><span class="small text-body-secondary">le ${formatDate(i.dateAnnulation)}</span>` : '')}</td>
      <td class="nombre">${formatNote(i.note)}</td>
      <td class="text-end">${brut(i.statut === 'active' ? html`<button type="button" class="btn btn-sm btn-outline-danger" data-annuler="${i.id}">Annuler</button>` : '')}</td>
    </tr>`,
});

document.getElementById('lignes').addEventListener('click', async (e) => {
  const bouton = e.target.closest('[data-annuler]');
  if (!bouton) return;
  const ok = await confirmer({ titre: 'Annuler l’inscription', message: 'Annuler cette inscription ? La place sera libérée.', bouton: 'Annuler l’inscription' });
  if (!ok) return;
  try {
    await api('PATCH', `/api/inscriptions/${bouton.dataset.annuler}/annulation`);
    notifier('Inscription annulée.');
    liste.recharger();
  } catch (erreur) {
    afficherErreur(erreur);
  }
});

liste.charger();
