// Page d'accueil : quelques chiffres de MonCampus et la disponibilité du service.
// Données lues sur /api/health (route publique, sans connexion) ; seuls les chiffres utiles au public sont affichés.

const LIBELLES = {
  etudiants: 'Étudiants',
  formateurs: 'Formateurs',
  formations: 'Formations',
  inscriptions: 'Inscriptions',
};

function afficherStatut(disponible) {
  const badge = document.getElementById('statut-service');
  badge.className = 'badge ' + (disponible ? 'badge-doux-success' : 'badge-doux-danger');
  badge.textContent = disponible ? 'Service disponible' : 'Service indisponible';
}

function afficherCompteurs(totaux) {
  const conteneur = document.getElementById('compteurs');
  conteneur.replaceChildren();

  for (const [nom, libelle] of Object.entries(LIBELLES)) {
    const col = document.createElement('div');
    col.className = 'col';
    col.innerHTML = '<div class="compteur h-100"><div class="valeur"></div><div class="libelle"></div></div>';
    col.querySelector('.valeur').textContent = (totaux[nom] ?? 0).toLocaleString('fr-FR');
    col.querySelector('.libelle').textContent = libelle;
    conteneur.append(col);
  }
}

async function chargerEtat() {
  const message = document.getElementById('statut-message');
  const API_URL = window.APP_CONFIG.apiUrl;
  let disponible = false;

  try {
    // /api/health est public et répond 503 si la base est injoignable.
    const reponse = await fetch(`${API_URL}/api/health`, { headers: { Accept: 'application/json' } });
    const data = await reponse.json().catch(() => null);
    if (data?.mongodb === 'ok') {
      disponible = true;
      afficherCompteurs(data.collections);
    }
  } catch {
    // Service injoignable : message ci-dessous.
  }

  afficherStatut(disponible);
  if (!disponible) {
    document.getElementById('compteurs').replaceChildren();
    message.textContent = 'Le service est momentanément indisponible. Réessayez dans quelques instants.';
    message.hidden = false;
  }
}

chargerEtat();
