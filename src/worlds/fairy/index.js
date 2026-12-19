/**
 * Monde Fairy Tail : on arrive dans la guilde, on prend une mission au mur de quêtes,
 * et la mission lance un combat. Tout le contenu de l'univers (noms, magies, textes) est dans content/fairy/.
 *
 * L'état du mage (joyaux, missions accomplies) vit le temps de la session de jeu :
 * il sera sauvegardé avec les comptes (étape 2).
 */
import actions from '../../../content/fairy/actions.json';
import heros from '../../../content/fairy/heros.json';
import ennemis from '../../../content/fairy/ennemis.json';
import guilde from '../../../content/fairy/guilde.json';
import missions from '../../../content/fairy/missions.json';
import { creerSceneCombat } from '../../engine/sceneCombat.js';
import { construireDecorClairiere } from './decorCombat.js';
import { creerSceneGuilde } from './guilde.js';
import { creerEtatGuilde, formaterJoyaux, terminerMission } from './missions.js';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const E = parId(ennemis);

let etat = creerEtatGuilde();
let dejaAccueilli = false;

export function creerScene(jeu, { retourHub }) {
  return sceneGuilde(jeu, { retourHub, arrivee: 'porte' });
}

function sceneGuilde(jeu, { retourHub, arrivee }) {
  const accueil = !dejaAccueilli;
  dejaAccueilli = true;
  return creerSceneGuilde(jeu, {
    guilde,
    missions,
    ennemisParId: E,
    etat: () => etat,
    arrivee,
    accueil,
    retourHub,
    lancerMission: (mission) => jeu.changerScene((j) => sceneMission(j, mission, retourHub)),
  });
}

function sceneMission(jeu, mission, retourHub) {
  const T = guilde.textes;
  return creerSceneCombat(jeu, {
    heros: guilde.equipe.map((id) => H[id]),
    ennemis: mission.combat.ennemis.map((id) => E[id]),
    actions,
    intro: mission.combat.intro,
    textes: {
      victoire: T.victoireCombat,
      defaite: T.defaite,
      retour: T.retourGuilde,
      recommencer: T.recommencer,
    },
    construireDecor: construireDecorClairiere,
    surFin: (issue) => {
      if (issue !== 'victoire') return null;
      etat = terminerMission(etat, mission);
      return T.victoireMission.replace('{joyaux}', formaterJoyaux(mission.recompense));
    },
    retourHub: () => jeu.changerScene((j) => sceneGuilde(j, { retourHub, arrivee: 'tableau' })),
  });
}
