// Comptes de connexion (administrateur), sur les routes /api/utilisateurs :
// liste avec recherche et filtres, création, activation / désactivation, suppression.
import { api } from '../api.js';
import { initPage } from '../layout.js';
import { creerListe } from '../liste.js';
import { creerFormulaireModale } from '../formulaire-modale.js';
import { html, badgeStatut, formatDate, confirmer, notifier, afficherErreur } from '../ui.js';

const moi = await initPage({ roles: ['admin'] });

const LIBELLES_ROLES = { ROLE_ADMIN: 'Administrateur', ROLE_FORMATEUR: 'Formateur', ROLE_ETUDIANT: 'Étudiant' };
let comptes = [];

const liste = creerListe({
  route: '/api/utilisateurs',
  filtres: document.getElementById('filtres'),
  corps: document.getElementById('lignes'),
  pagination: document.getElementById('pagination'),
  compteur: document.getElementById('compteur'),
  colonnes: 5,
  // L'API range les comptes sous "comptes" : on les remet au format attendu par la liste.
  extraire: (r) => ({ items: r.comptes, total: r.total, page: r.page, parPage: r.parPage }),
  ligne: (c) => {
    const estMoi = c.id === moi.id;
    return html`
      <tr>
        <td class="fw-semibold">${c.email}${estMoi ? ' (vous)' : ''}</td>
        <td>${(c.roles ?? []).map((r) => LIBELLES_ROLES[r] ?? r).join(', ')}</td>
        <td>${badgeStatut(c.statut)}</td>
        <td>${formatDate(c.createdAt)}</td>
        <td class="text-end text-nowrap">
          <button type="button" class="btn btn-sm btn-outline-primary" data-statut="${c.id}" ${estMoi ? 'disabled' : ''}>
            ${c.statut === 'actif' ? 'Désactiver' : 'Réactiver'}</button>
          <button type="button" class="btn btn-sm btn-outline-danger" data-supprimer="${c.id}" ${estMoi ? 'disabled' : ''}>Supprimer</button>
        </td>
      </tr>`;
  },
  apres: (items) => { comptes = items; },
});

// ---------- Création ----------

const modale = document.getElementById('modale-compte');
const champRole = modale.querySelector('[name=role]');

/** Affiche le niveau pour un étudiant, la spécialité pour un formateur. */
function adapterChampsAuRole() {
  modale.querySelectorAll('[data-pour]').forEach((bloc) => bloc.classList.toggle('d-none', bloc.dataset.pour !== champRole.value));
}
champRole.addEventListener('change', adapterChampsAuRole);

const formulaire = creerFormulaireModale({
  modale,
  // On n'envoie que les champs utiles au rôle choisi, sans les champs vides.
  preparer: (v) => {
    const donnees = { email: v.email.trim().toLowerCase(), password: v.password, role: v.role };
    for (const champ of ['nom', 'prenom']) if (v[champ].trim()) donnees[champ] = v[champ].trim();
    if (v.role === 'ROLE_ETUDIANT' && v.niveau) donnees.niveau = v.niveau;
    if (v.role === 'ROLE_FORMATEUR' && v.specialite.trim()) donnees.specialite = v.specialite.trim();
    return donnees;
  },
  envoyer: (donnees) => api('POST', '/api/utilisateurs', donnees),
  apres: () => liste.recharger(),
});

document.getElementById('bouton-ajouter').addEventListener('click', () => {
  formulaire.ouvrir('Créer un compte', { role: 'ROLE_ETUDIANT' });
  adapterChampsAuRole();
});

// ---------- Activation / suppression ----------

document.getElementById('lignes').addEventListener('click', async (e) => {
  const bouton = e.target.closest('button');
  const compte = comptes.find((c) => c.id === (bouton?.dataset.statut ?? bouton?.dataset.supprimer));
  if (!compte) return;

  if (bouton.dataset.statut) {
    const statut = compte.statut === 'actif' ? 'inactif' : 'actif';
    const ok = await confirmer({
      titre: statut === 'inactif' ? 'Désactiver le compte' : 'Réactiver le compte',
      message: statut === 'inactif'
        ? `${compte.email} ne pourra plus se connecter, et sa session en cours sera refusée.`
        : `${compte.email} pourra de nouveau se connecter.`,
      bouton: statut === 'inactif' ? 'Désactiver' : 'Réactiver',
      danger: statut === 'inactif',
    });
    if (!ok) return;
    try {
      await api('PATCH', `/api/utilisateurs/${compte.id}/statut`, { statut });
      notifier(statut === 'inactif' ? 'Compte désactivé.' : 'Compte réactivé.');
      liste.recharger();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  }

  if (bouton.dataset.supprimer) {
    const ok = await confirmer({
      titre: 'Supprimer le compte',
      message: `Supprimer définitivement le compte ${compte.email} ? Le profil (étudiant, formateur) et son historique sont conservés.`,
      bouton: 'Supprimer',
    });
    if (!ok) return;
    try {
      await api('DELETE', `/api/utilisateurs/${compte.id}`);
      notifier('Compte supprimé.');
      liste.recharger();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  }
});

liste.charger();
