// Fenêtre (modale Bootstrap) contenant un formulaire d'ajout ou de modification.
// Gère l'ouverture, le remplissage, la validation, l'envoi à l'API et l'affichage des erreurs par champ.
import { remplirFormulaire, lireFormulaire, validerFormulaire, viderErreursChamps, afficherErreur, notifier, pendant } from './ui.js';

/**
 * @param {object} o
 * @param {HTMLElement} o.modale            élément .modal contenant un <form> et un titre [data-titre]
 * @param {(valeurs, id) => Promise} o.envoyer appel API (POST si id est null, PUT sinon)
 * @param {(resultat) => void} o.apres     appelé après un enregistrement réussi
 * @param {(valeurs) => object} [o.preparer] transforme les valeurs du formulaire avant l'envoi
 */
export function creerFormulaireModale(o) {
  const formulaire = o.modale.querySelector('form');
  const instance = bootstrap.Modal.getOrCreateInstance(o.modale);
  let idCourant = null;

  formulaire.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validerFormulaire(formulaire)) return;
    const valeurs = o.preparer ? o.preparer(lireFormulaire(formulaire)) : lireFormulaire(formulaire);
    await pendant(o.modale.querySelector('[type=submit]'), async () => {
      try {
        const resultat = await o.envoyer(valeurs, idCourant);
        instance.hide();
        notifier(idCourant ? 'Modifications enregistrées.' : 'Ajout enregistré.');
        o.apres?.(resultat);
      } catch (erreur) {
        afficherErreur(erreur, formulaire);
      }
    });
  });

  o.modale.addEventListener('shown.bs.modal', () => formulaire.querySelector('input, select, textarea')?.focus());

  return {
    /** Ouvre la fenêtre : sans id pour un ajout, avec id et valeurs pour une modification. */
    ouvrir(titre, valeurs = {}, id = null) {
      idCourant = id;
      o.modale.querySelector('[data-titre]').textContent = titre;
      formulaire.reset();
      viderErreursChamps(formulaire);
      remplirFormulaire(formulaire, valeurs);
      instance.show();
    },
  };
}
