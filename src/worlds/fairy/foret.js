/**
 * Le bois de Magnolia (quête secondaire « Chasse aux bandits ») : on suit le sentier, des bandits rôdent,
 * et leur chef attend au camp. Textes, scènes et ennemis : content/fairy/foret.json.
 */
import * as THREE from 'three';
import { creerSceneExploration } from '../../engine/exploration.js';
import { bloque } from '../../engine/collisions.js';
import { chargerTextures } from '../../engine/textures.js';
import { BORNES_FORET, COFFRES_FORET, construireForet, POINTS_FORET } from './decorForet.js';
import { jouerScene } from './hargeon.js';
import { adressesTextures, feuilleExploration } from './sprites.js';

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ foret, joueurs, arrivee?: {x, z}, recit?: string, drapeau(cle), marquer(cle), menu, rodeurs(defs) → Promise<hooks>,
 *           coffreOuvert(id), ouvrirCoffre(id) → texte, sortir(), et optionsHistoire() pour le jeu à 2 }} o
 */
export async function creerSceneForet(jeu, o) {
  const F = o.foret;
  const T = F.textes;
  const scene = new THREE.Scene();
  const decor = construireForet(scene, { textures: await chargerTextures(adressesTextures) });
  for (const [id, c] of Object.entries(decor.coffres)) if (o.coffreOuvert(id)) c.userData.ouvrir();
  // Un coffre s'ouvre sous les yeux des deux joueurs.
  o.enregistrerEffets(Object.fromEntries(Object.entries(decor.coffres).map(([id, c]) => [`coffre:${id}`, () => c.userData.ouvrir()])));
  const rodeurs = await o.rodeurs(F.rodeurs);

  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
  ]);
  const depart = typeof o.arrivee === 'object' ? [o.arrivee.x, o.arrivee.z] : POINTS_FORET.arrivee;

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    carte: decor.carte,
    mettreAJourDecor: decor.mettreAJour,
    bornes: BORNES_FORET,
    limiteChemin: 40000,
    vitesse: 5,
    decalageCamera: new THREE.Vector3(0, 10, 12.5),
    cadrer: (pos) => ({ x: pos.x, z: Math.min(pos.z, 27) }),
    flou: [0.45, 3],
    joueur: { feuille: feuilleJoueur, nom: meneur.nom, position: [depart[0] + decalage[0], depart[1] + decalage[1]], direction: 'haut' },
    compagnons: suite.map((def, i) => ({ nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ nom: def.nom, feuille: feuillesDistants[i] })),
    rodeurs: rodeurs.rodeurs,
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      rodeurs.chaqueImage(api, dt, (x, z) => !bloque(x, z, decor.carte));
    },
    surQuitter: () => {
      synchro.surQuitter?.();
      rodeurs.surQuitter();
    },
    surDemarrer: async (api) => {
      synchro.surDemarrer?.(api);
      rodeurs.surDemarrer(api);
      // Chacun des deux joueurs joue ce récit chez lui (il arrive avec le changement de lieu).
      if (o.recit) await jouerScene(api, F, o.recit);
      else if (o.meneurDeScene && !o.drapeau('foret_arrivee')) {
        // À 2, l'hôte lance cette scène pour les deux.
        o.marquer('foret_arrivee');
        await o.attendreAmi();
        await jouerScene(api, F, 'arrivee', { raconter: o.raconter, fondu: o.fondu });
      }
    },
    pnj: [],
    interactifs: Object.entries(COFFRES_FORET).map(([id, p]) => ({
      x: p.x,
      z: p.z + 1.1,
      portee: 1.6,
      invite: T.coffre,
      objet: decor.coffres[id],
      regard: 'haut',
      action: (api) => {
        if (o.coffreOuvert(id)) return api.ouvrirDialogue([{ qui: T.coffreQui, texte: T.coffreVide }]);
        o.effet(`coffre:${id}`);
        api.ouvrirDialogue([{ qui: T.coffreQui, texte: o.ouvrirCoffre(id) }]);
      },
    })),
    sorties: [
      {
        invite: T.sortie,
        proche: (pos) => pos.z > POINTS_FORET.sortie - 2.5,
        franchie: (pos) => pos.z > POINTS_FORET.sortie,
        action: o.sortir,
      },
    ],
    textes: { titre: F.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
