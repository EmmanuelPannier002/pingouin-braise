/**
 * Monde Fairy Tail : on arrive par la porte de la ville, on se promène jusqu'à la guilde,
 * on prend une mission au mur de quêtes, et la mission lance un combat. En sortant de la ville,
 * on arrive sur la carte du royaume. Tout le contenu de l'univers (noms, magies, textes) est dans content/fairy/.
 *
 * La partie (joyaux, missions, niveaux, objets) vit le temps de la session de jeu (voir partie.js) :
 * elle sera sauvegardée avec les comptes (étape 2).
 */
import actions from '../../../content/fairy/actions.json';
import heros from '../../../content/fairy/heros.json';
import ennemis from '../../../content/fairy/ennemis.json';
import guilde from '../../../content/fairy/guilde.json';
import missions from '../../../content/fairy/missions.json';
import ville from '../../../content/fairy/ville.json';
import monde from '../../../content/fairy/monde.json';
import { creerSceneCombat } from '../../engine/sceneCombat.js';
import { construireDecorClairiere } from './decorCombat.js';
import { creerSceneGuilde } from './guilde.js';
import { creerSceneCarte } from './carte.js';
import { formaterJoyaux, terminerMission } from './missions.js';
import { equipeDeCombat, finDeCombat, menuPartie, objetsDeCombat, ouvrirBoutique, partie, preparerPortraits, seReposer } from './partie.js';
import { feuillesCombat } from './sprites.js';
import { creerSceneVille } from './ville.js';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const E = parId(ennemis);

let dejaAccueilli = false;

export async function creerScene(jeu, { retourHub }) {
  await preparerPortraits();
  // Pour tester : …/?monde=fairy&lieu=carte arrive directement sur la carte du royaume.
  const params = new URLSearchParams(location.search);
  if (params.get('lieu') === 'carte') return sceneCarte(jeu, { retourHub, arrivee: 'magnolia' });
  // En développement seulement : …&lieu=mission&mission=<id> lance directement un combat.
  if (import.meta.env?.DEV && params.get('lieu') === 'mission') {
    const mission = missions.find((m) => m.id === params.get('mission')) ?? missions[0];
    if (params.has('xp')) for (const id of guilde.equipe) partie.heros[id] = { ...partie.heros[id], xp: Number(params.get('xp')) - 1 };
    return sceneMission(jeu, mission, retourHub);
  }
  return sceneVille(jeu, { retourHub, arrivee: 'porte' });
}

/** PNJ « de service » de la ville : la boutique et l'auberge. */
function surPnjVille(def, api) {
  const S = ville.services;
  if (def.service === 'boutique') {
    ouvrirBoutique(api, { titre: def.nom, accueil: S.boutiqueAccueil });
    return true;
  }
  if (def.service === 'auberge') {
    api.ouvrirDialogue([{ qui: def.nom, texte: seReposer(S.prixAuberge, S) }]);
    return true;
  }
  return false;
}

function sceneVille(jeu, { retourHub, arrivee }) {
  return creerSceneVille(jeu, {
    ville,
    guilde,
    herosParId: H,
    arrivee,
    menu: menuPartie,
    surPnj: surPnjVille,
    entrerGuilde: () => jeu.changerScene((j) => sceneGuilde(j, { retourHub, arrivee: 'porte' })),
    quitterVille: () => jeu.changerScene((j) => sceneCarte(j, { retourHub, arrivee: 'magnolia' })),
  });
}

function sceneCarte(jeu, { retourHub, arrivee }) {
  return creerSceneCarte(jeu, {
    monde,
    nomVille: ville.nom,
    guilde,
    herosParId: H,
    arrivee,
    menu: menuPartie,
    entrerVille: () => jeu.changerScene((j) => sceneVille(j, { retourHub, arrivee: 'porte' })),
    retourHub,
  });
}

function sceneGuilde(jeu, { retourHub, arrivee }) {
  const accueil = !dejaAccueilli;
  dejaAccueilli = true;
  return creerSceneGuilde(jeu, {
    guilde,
    missions,
    ennemisParId: E,
    herosParId: H,
    etat: () => partie.guilde,
    arrivee,
    accueil,
    menu: menuPartie,
    sortir: () => jeu.changerScene((j) => sceneVille(j, { retourHub, arrivee: 'guilde' })),
    lancerMission: (mission) => jeu.changerScene((j) => sceneMission(j, mission, retourHub)),
  });
}

async function sceneMission(jeu, mission, retourHub) {
  const T = guilde.textes;
  // Seuls les héros de l'équipe partent (et gagnent de l'expérience), à leur niveau et avec leurs PV actuels.
  const herosMission = equipeDeCombat();
  const ennemisMission = mission.combat.ennemis.map((id) => E[id]);
  return creerSceneCombat(jeu, {
    heros: herosMission,
    ennemis: ennemisMission,
    feuilles: await feuillesCombat(herosMission, ennemisMission),
    actions,
    objets: objetsDeCombat,
    intro: mission.combat.intro,
    textes: {
      victoire: T.victoireCombat,
      defaite: T.defaite,
      retour: T.retourGuilde,
      recommencer: T.recommencer,
    },
    construireDecor: construireDecorClairiere,
    surFin: (issue, etatCombat) => {
      const bilan = finDeCombat(etatCombat, ennemisMission);
      if (issue !== 'victoire') return { bilan };
      partie.guilde = terminerMission(partie.guilde, mission);
      return { texte: T.victoireMission.replace('{joyaux}', formaterJoyaux(mission.recompense)), bilan };
    },
    retourHub: () => jeu.changerScene((j) => sceneGuilde(j, { retourHub, arrivee: 'tableau' })),
  });
}
