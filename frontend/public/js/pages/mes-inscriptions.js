// Espace étudiant : ses inscriptions, ses notes et sa moyenne générale (GET /api/mes-inscriptions).
// L'API ne renvoie que les inscriptions de l'étudiant connecté : il ne peut pas voir les notes des autres.
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { html, brut, badgeStatut, formatDate, formatNote, confirmer, notifier, afficherErreur } from '../ui.js';

await initPage({ roles: ['etudiant'] });

const corps = document.getElementById('lignes');

async function charger() {
  try {
    const { items, moyenne } = await api('GET', '/api/mes-inscriptions');
    document.getElementById('moyenne').textContent = formatNote(moyenne);
    document.getElementById('nb-actives').textContent = items.filter((i) => i.statut === 'active').length;
    document.getElementById('nb-notes').textContent = items.filter((i) => i.statut === 'active' && i.note !== null).length;

    if (!items.length) {
      corps.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-body-secondary">Aucune inscription. <a href="/formations">Voir les formations</a></td></tr>';
      return;
    }
    const maintenant = new Date();
    corps.innerHTML = items.map((i) => {
      const annulable = i.statut === 'active' && new Date(i.formation?.dateDebut) > maintenant;
      return html`
        <tr>
          <td class="fw-semibold">${i.formation?.titre}</td>
          <td class="small text-nowrap">${formatDate(i.formation?.dateDebut)}<br><span class="text-body-secondary">au ${formatDate(i.formation?.dateFin)}</span></td>
          <td>${formatDate(i.dateInscription)}</td>
          <td>${badgeStatut(i.statut)}</td>
          <td class="nombre fw-semibold">${formatNote(i.note)}</td>
          <td class="text-end">${brut(annulable ? html`<button type="button" class="btn btn-sm btn-outline-danger" data-annuler="${i.id}" data-titre="${i.formation?.titre}">Annuler</button>` : '')}</td>
        </tr>`;
    }).join('');
  } catch (erreur) {
    corps.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">Impossible de charger vos inscriptions.</td></tr>';
    afficherErreur(erreur);
  }
}

corps.addEventListener('click', async (e) => {
  const bouton = e.target.closest('[data-annuler]');
  if (!bouton) return;
  const ok = await confirmer({
    titre: 'Annuler mon inscription',
    message: `Annuler votre inscription à « ${bouton.dataset.titre} » ?`,
    bouton: 'Annuler l’inscription',
  });
  if (!ok) return;
  try {
    await api('POST', `/api/inscriptions/${bouton.dataset.annuler}/annulation`);
    notifier('Inscription annulée.');
    charger();
  } catch (erreur) {
    afficherErreur(erreur);
  }
});

charger();
