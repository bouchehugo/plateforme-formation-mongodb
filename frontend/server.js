// Serveur Node.js du front.
// Il sert les pages HTML/CSS/JS du dossier public/ ; les données viennent de l'API Symfony.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = process.env.PORT || 3000;
const API_URL = process.env.API_URL || 'http://127.0.0.1:8000';
// Données de démonstration quand une route de l'API n'existe pas encore : auto | on | off (voir docs/api-contrat.md).
const MODE_DEMO = ['auto', 'on', 'off'].includes(process.env.MODE_DEMO) ? process.env.MODE_DEMO : 'auto';

const app = express();

// Bootstrap et Chart.js sont installés par npm et servis depuis node_modules (pas besoin d'internet).
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/chart.js', express.static(path.join(__dirname, 'node_modules/chart.js/dist')));
// Police Plus Jakarta Sans de la charte MonCampus, servie en local elle aussi.
app.use('/vendor/police', express.static(path.join(__dirname, 'node_modules/@fontsource/plus-jakarta-sans')));

// Donne l'adresse de l'API et le mode démo aux scripts du navigateur (voir public/js/api.js).
app.get('/config.js', (req, res) => {
  res.type('application/javascript');
  res.send(`window.APP_CONFIG = ${JSON.stringify({ apiUrl: API_URL, modeDemo: MODE_DEMO })};`);
});

// Pages du site : public/index.html est servie sur "/", public/connexion.html sur "/connexion", etc.
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public/404.html'));
});

app.listen(PORT, (erreur) => {
  if (erreur) {
    // Express 5 passe l'erreur ici au lieu de planter : sans ce test, le serveur s'arrêtait sans rien dire.
    console.error(erreur.code === 'EADDRINUSE'
      ? `Le port ${PORT} est déjà utilisé : un autre front tourne sûrement dans un autre terminal (Ctrl+C dedans pour l'arrêter).`
      : `Impossible de démarrer le front : ${erreur.message}`);
    process.exit(1);
  }
  console.log(`Front démarré : http://localhost:${PORT}  (API : ${API_URL}, mode démo : ${MODE_DEMO})`);
});
