// Crée la base et les 6 collections du projet, dont administrateurs.
// Lancement (depuis la racine du dépôt) :
//   mongosh database/init.js
//
// Sans risque à relancer : une collection qui existe déjà est laissée telle quelle.
// Les index et les données de test viennent dans des scripts séparés (voir database/README.md).

const NOM_BASE = 'plateforme_formation';
const COLLECTIONS = ['utilisateurs', 'administrateurs', 'etudiants', 'formateurs', 'formations', 'inscriptions'];

const base = db.getSiblingDB(NOM_BASE);
const existantes = base.getCollectionNames();

for (const nom of COLLECTIONS) {
  if (existantes.includes(nom)) {
    print(`- ${nom} : existe déjà`);
  } else {
    base.createCollection(nom);
    print(`+ ${nom} : créée`);
  }
}

print(`Base "${NOM_BASE}" prête.`);
