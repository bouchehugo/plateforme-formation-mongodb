// Page d'accueil : affiche l'état de l'API et de MongoDB, et le nombre de documents par collection.

const LIBELLES = {
  utilisateurs: 'Utilisateurs',
  administrateurs: 'Administrateurs',
  etudiants: 'Étudiants',
  formateurs: 'Formateurs',
  formations: 'Formations',
  inscriptions: 'Inscriptions',
};

function afficherBadge(id, ok, texteOk, texteErreur) {
  const badge = document.getElementById(id);
  badge.className = 'badge ' + (ok ? 'badge-doux-success' : 'badge-doux-danger');
  badge.textContent = ok ? texteOk : texteErreur;
}

function afficherCompteurs(collections) {
  const conteneur = document.getElementById('compteurs');
  conteneur.replaceChildren();

  for (const [nom, total] of Object.entries(collections)) {
    const col = document.createElement('div');
    col.className = 'col';
    col.innerHTML = '<div class="compteur"><div class="valeur"></div><div class="libelle"></div></div>';
    col.querySelector('.valeur').textContent = total.toLocaleString('fr-FR');
    col.querySelector('.libelle').textContent = LIBELLES[nom] ?? nom;
    conteneur.append(col);
  }
}

async function chargerEtat() {
  const message = document.getElementById('statut-message');
  const API_URL = window.APP_CONFIG.apiUrl;

  try {
    // Appel direct, sans connexion : /api/health est public et répond 503 si MongoDB est injoignable.
    const reponse = await fetch(`${API_URL}/api/health`, { headers: { Accept: 'application/json' } });
    const status = reponse.status;
    const data = await reponse.json().catch(() => null);
    afficherBadge('statut-api', true, 'En ligne', 'Hors ligne');
    afficherBadge('statut-mongodb', data?.mongodb === 'ok', 'Connectée', 'Erreur');

    if (data?.mongodb === 'ok') {
      document.getElementById('nom-base').textContent = '(' + data.database + ')';
      afficherCompteurs(data.collections);
    } else {
      message.textContent = data?.message ?? `L'API a répondu avec le code ${status}.`;
      message.hidden = false;
    }
  } catch {
    afficherBadge('statut-api', false, 'En ligne', 'Hors ligne');
    afficherBadge('statut-mongodb', false, 'Connectée', 'Inconnue');
    message.textContent = `Impossible de joindre l'API sur ${API_URL}. Le serveur Symfony est-il lancé ?`;
    message.hidden = false;
  }
}

chargerEtat();
