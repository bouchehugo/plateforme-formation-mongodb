// Fonctions partagées par toutes les pages pour parler à l'API Symfony.
// Inclure après /config.js :  <script src="/config.js"></script> <script src="/js/api.js"></script>

const API_URL = window.APP_CONFIG.apiUrl;

/**
 * Appelle l'API et renvoie { ok, status, data }.
 * Le jeton de connexion (JWT) sera ajouté ici quand l'authentification existera.
 */
async function apiFetch(chemin, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const reponse = await fetch(API_URL + chemin, { ...options, headers });
  let data = null;
  try {
    data = await reponse.json();
  } catch {
    // Réponse sans JSON (ex. 204) : on laisse data à null.
  }
  return { ok: reponse.ok, status: reponse.status, data };
}

/**
 * Échappe le texte avant de l'insérer en HTML (équivalent JS de htmlspecialchars()).
 * À utiliser dès qu'on construit du HTML avec des données venant de l'API ou de l'utilisateur.
 * Quand c'est possible, préférer element.textContent = valeur, qui n'interprète jamais le HTML.
 */
function echapperHtml(texte) {
  return String(texte)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
