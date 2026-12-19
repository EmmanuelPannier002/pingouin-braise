/**
 * Monde Fairy Tail. Pour l'étape 1 : seulement le combat de test.
 * Tout le contenu de l'univers (noms, magies, textes) est dans content/fairy/.
 */
import actions from '../../../content/fairy/actions.json';
import heros from '../../../content/fairy/heros.json';
import ennemis from '../../../content/fairy/ennemis.json';
import combatTest from '../../../content/fairy/combat_test.json';
import { creerSceneCombat } from '../../engine/sceneCombat.js';
import { construireDecorClairiere } from './decorCombat.js';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));

export function creerScene(jeu, { retourHub }) {
  const H = parId(heros);
  const E = parId(ennemis);
  return creerSceneCombat(jeu, {
    heros: combatTest.heros.map((id) => H[id]),
    ennemis: combatTest.ennemis.map((id) => E[id]),
    actions,
    textes: combatTest.textes,
    intro: combatTest.intro,
    construireDecor: construireDecorClairiere,
    retourHub,
  });
}
