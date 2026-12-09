// Page de connexion : POST /api/login renvoie un jeton JWT, puis GET /api/me donne le rôle pour choisir la page d'arrivée.
import { api } from '../api.js';
import { initPagePublique } from '../layout.js';
import { enregistrerSession, enregistrerUtilisateur, viderSession, roleDe, pageAccueilDuRole } from '../session.js';
import { lireFormulaire, validerFormulaire, pendant } from '../ui.js';

initPagePublique();

const formulaire = document.getElementById('formulaire-connexion');
const message = document.getElementById('message-connexion');
const params = new URLSearchParams(location.search);

function afficherMessage(texte, type) {
  message.className = `alert alert-${type}`;
  message.textContent = texte;
}

if (params.has('expire')) afficherMessage('Votre session a expiré. Reconnectez-vous.', 'warning');
if (params.has('deconnecte')) afficherMessage('Vous êtes déconnecté.', 'info');

if (window.APP_CONFIG.modeDemo !== 'off') {
  const aide = document.getElementById('aide-demo');
  aide.classList.remove('d-none');
  aide.querySelectorAll('[data-email]').forEach((bouton) => bouton.addEventListener('click', () => {
    formulaire.elements.email.value = bouton.dataset.email;
    formulaire.elements.password.value = 'demo';
    formulaire.elements.password.focus();
  }));
}

/** N'accepte qu'un chemin interne (/formations...) pour éviter une redirection vers un autre site. */
function retourSur(chemin) {
  return chemin && chemin.startsWith('/') && !chemin.startsWith('//') ? chemin : null;
}

formulaire.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validerFormulaire(formulaire)) return;
  const { email, password } = lireFormulaire(formulaire);

  await pendant(formulaire.querySelector('[type=submit]'), async () => {
    try {
      viderSession();
      const { token } = await api('POST', '/api/login', { email: email.trim().toLowerCase(), password });
      enregistrerSession(token);
      const utilisateur = await api('GET', '/api/me');
      enregistrerUtilisateur(utilisateur);
      location.href = retourSur(params.get('retour')) ?? pageAccueilDuRole(roleDe(utilisateur));
    } catch (erreur) {
      viderSession();
      afficherMessage(erreur.status === 401 ? 'Email ou mot de passe incorrect.' : erreur.message, 'danger');
      formulaire.elements.password.select();
    }
  });
});
