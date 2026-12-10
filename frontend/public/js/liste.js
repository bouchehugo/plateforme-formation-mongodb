// Liste paginée réutilisable : recherche, filtres, tri par colonne, pagination et compteur de résultats.
// Utilisée par les pages Étudiants, Formateurs, Formations et Inscriptions.
import { api, query } from './api.js';
import { afficherPagination, debounce, afficherErreur, echapper } from './ui.js';

/**
 * @param {object} o
 * @param {string} o.route           ex. '/api/etudiants'
 * @param {HTMLFormElement} o.filtres formulaire de recherche/filtres (champs name = paramètres de l'API)
 * @param {HTMLElement} o.corps       <tbody> à remplir
 * @param {HTMLElement} o.pagination  conteneur de la pagination
 * @param {HTMLElement} o.compteur    élément qui affiche « 42 résultats »
 * @param {(item) => string} o.ligne  HTML d'une ligne <tr> (penser à échapper : html`...`)
 * @param {number} o.colonnes         nombre de colonnes du tableau (pour les messages vides)
 * @param {string} o.tri              tri par défaut
 * @param {'asc'|'desc'} [o.ordre='asc'] sens du tri par défaut
 * @param {number} [o.parPage=20]
 * @param {(items) => void} [o.apres] appelé après chaque affichage (pour brancher les boutons)
 * @param {(reponse) => {items, total, page, parPage}} [o.extraire] adapte la réponse de l'API si besoin
 */
export function creerListe(o) {
  const etat = { page: 1, tri: o.tri, ordre: o.ordre ?? 'asc', parPage: o.parPage ?? 20 };
  const table = o.corps.closest('table');

  const message = (texte, classe = 'text-body-secondary') => {
    o.corps.innerHTML = `<tr><td colspan="${o.colonnes}" class="text-center py-4 ${classe}">${echapper(texte)}</td></tr>`;
  };

  async function charger() {
    const params = { ...Object.fromEntries(new FormData(o.filtres).entries()), page: etat.page, parPage: etat.parPage, tri: etat.tri, ordre: etat.ordre };
    table?.setAttribute('aria-busy', 'true');
    try {
      const reponse = await api('GET', o.route + query(params));
      // Une route peut ranger ses éléments sous un autre nom (ex. "comptes") : o.extraire remet au format {items, total...}.
      const resultat = o.extraire ? o.extraire(reponse) : reponse;
      if (!resultat.items.length) {
        message('Aucun résultat. Modifiez la recherche ou les filtres.');
      } else {
        o.corps.innerHTML = resultat.items.map(o.ligne).join('');
      }
      o.compteur.textContent = `${resultat.total.toLocaleString('fr-FR')} résultat${resultat.total > 1 ? 's' : ''}`;
      afficherPagination(o.pagination, resultat, (page) => { etat.page = page; charger(); });
      o.apres?.(resultat.items);
    } catch (e) {
      if (e.indisponible) {
        // Route pas encore codée dans l'API : message neutre dans le tableau, pas d'alerte rouge.
        message(e.message);
        o.compteur.textContent = '';
        o.pagination.replaceChildren();
      } else {
        message('Impossible de charger la liste.', 'text-danger');
        afficherErreur(e);
      }
    } finally {
      table?.removeAttribute('aria-busy');
    }
  }

  // Recherche et filtres : on revient à la page 1.
  const relancer = () => { etat.page = 1; charger(); };
  o.filtres.addEventListener('input', debounce(relancer, 300));
  o.filtres.addEventListener('submit', (e) => { e.preventDefault(); relancer(); });
  o.filtres.addEventListener('reset', () => setTimeout(relancer));

  // Tri : clic sur un en-tête <th data-tri="nom">.
  table?.querySelectorAll('th[data-tri]').forEach((th) => {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'btn btn-link p-0 text-reset fw-semibold text-decoration-none tri';
    bouton.textContent = th.textContent;
    th.replaceChildren(bouton);
    bouton.addEventListener('click', () => {
      etat.ordre = etat.tri === th.dataset.tri && etat.ordre === 'asc' ? 'desc' : 'asc';
      etat.tri = th.dataset.tri;
      majIndicateursTri();
      relancer();
    });
  });

  function majIndicateursTri() {
    table?.querySelectorAll('th[data-tri]').forEach((th) => {
      const actif = th.dataset.tri === etat.tri;
      th.setAttribute('aria-sort', actif ? (etat.ordre === 'asc' ? 'ascending' : 'descending') : 'none');
      th.querySelector('.tri').dataset.sens = actif ? etat.ordre : '';
    });
  }
  majIndicateursTri();

  return { charger, recharger: charger };
}
