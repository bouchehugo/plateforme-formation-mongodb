// Tableau de bord administrateur : GET /api/statistiques (pipelines d'agrégation côté API).
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { html, brut, formatPrix, formatNombre, formatNote, afficherErreur } from '../ui.js';

await initPage({ roles: ['admin'] });
// Attendre la police de la charte : Chart.js mesure les libellés au moment du dessin,
// sinon ils sont calculés avec la police de secours puis coupés.
await document.fonts.ready;

const couleur = getComputedStyle(document.documentElement).getPropertyValue('--graphique-1').trim();
const encre = getComputedStyle(document.body).getPropertyValue('--bs-secondary-color').trim();
const grille = getComputedStyle(document.body).getPropertyValue('--bs-border-color-translucent').trim();

Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
Chart.defaults.color = encre;

/** Barres horizontales, une seule teinte : ce sont des quantités, pas des catégories à distinguer. */
function barresHorizontales(canvas, libelles, valeurs, unite) {
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels: libelles,
      datasets: [{
        data: valeurs,
        backgroundColor: couleur,
        borderRadius: 4,
        borderSkipped: 'start',
        maxBarThickness: 22,
      }],
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.parsed.x} ${unite}${ctx.parsed.x > 1 ? 's' : ''}` } },
      },
      scales: {
        x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: grille }, border: { display: false } },
        y: { grid: { display: false }, border: { display: false } },
      },
    },
  });
}

/** Tableau de données sous chaque graphique (accessibilité : l'information n'est pas que visuelle). */
function tableauDonnees(cle, enTetes, lignes) {
  document.querySelector(`[data-tableau="${cle}"]`).innerHTML = html`
    <table class="table table-sm mt-2 mb-0">
      <thead><tr>${brut(enTetes.map((t, i) => html`<th scope="col" class="${i ? 'nombre' : ''}">${t}</th>`).join(''))}</tr></thead>
      <tbody>${brut(lignes.map(([a, b]) => html`<tr><td>${a}</td><td class="nombre">${b}</td></tr>`).join(''))}</tbody>
    </table>`;
}

try {
  const s = await api('GET', '/api/statistiques');

  const chiffres = [
    ['Étudiants', formatNombre(s.totaux.etudiants)],
    ['Formateurs', formatNombre(s.totaux.formateurs)],
    ['Formations', formatNombre(s.totaux.formations)],
    ['Inscriptions', formatNombre(s.totaux.inscriptions)],
    ['Prix moyen', formatPrix(s.prixMoyen)],
    ['Note moyenne', formatNote(s.noteMoyenne)],
  ];
  document.getElementById('chiffres').innerHTML = chiffres.map(([libelle, valeur]) => html`
    <div class="col"><div class="compteur h-100"><div class="valeur">${valeur}</div><div class="libelle">${libelle}</div></div></div>`).join('');

  const parFormation = [...s.inscriptionsParFormation].sort((a, b) => b.total - a.total);
  barresHorizontales(document.getElementById('graphique-par-formation'), parFormation.map((x) => x.titre), parFormation.map((x) => x.total), 'inscription');
  tableauDonnees('par-formation', ['Formation', 'Inscriptions'], parFormation.map((x) => [x.titre, x.total]));

  const parCategorie = [...s.formationsParCategorie].sort((a, b) => b.total - a.total);
  barresHorizontales(document.getElementById('graphique-par-categorie'), parCategorie.map((x) => x.categorie), parCategorie.map((x) => x.total), 'formation');
  tableauDonnees('par-categorie', ['Catégorie', 'Formations'], parCategorie.map((x) => [x.categorie, x.total]));

  barresHorizontales(document.getElementById('graphique-top-formations'), s.topFormations.map((x) => x.titre), s.topFormations.map((x) => x.total), 'inscription');
  tableauDonnees('top-formations', ['Formation', 'Inscriptions'], s.topFormations.map((x) => [x.titre, x.total]));

  document.getElementById('top-etudiants').innerHTML = s.topEtudiants.length
    ? html`<ol class="list-group list-group-numbered list-group-flush">${brut(s.topEtudiants.map((e) => html`
        <li class="list-group-item d-flex justify-content-between align-items-start px-0">
          <span class="ms-2 me-auto">${e.prenom} ${e.nom}</span>
          <span class="fw-semibold" style="font-variant-numeric: tabular-nums">${formatNote(e.moyenne)}</span>
        </li>`).join(''))}</ol>`
    : '<p class="text-body-secondary mb-0">Aucune note attribuée pour l’instant.</p>';
} catch (e) {
  if (e.indisponible) {
    // Les pipelines d'agrégation des statistiques ne sont pas encore codés dans l'API.
    document.getElementById('chiffres').innerHTML = html`<div class="col-12"><div class="alert alert-secondary mb-0">${e.message}</div></div>`;
    document.querySelectorAll('.zone-graphique').forEach((zone) => {
      zone.innerHTML = '<p class="text-body-secondary small mb-0">Statistiques indisponibles pour le moment.</p>';
      zone.style.minHeight = 'auto';
      zone.style.height = 'auto';
    });
  } else {
    document.getElementById('chiffres').innerHTML = '<div class="col-12"><div class="alert alert-danger mb-0">Impossible de charger les statistiques.</div></div>';
    afficherErreur(e);
  }
}
