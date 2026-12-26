/**
 * Les lieux où l'on suit un sentier : des ennemis rôdent, un chef attend au bout.
 *  - le bois de Magnolia (« Chasse aux bandits »), en deux zones : content/fairy/foret.json, decorForet.js ;
 *  - le mont Hakobe, ses hauteurs et sa grotte : content/fairy/hakobe.json, decorHakobe.js, decorGrotte.js ;
 *  - le grand manoir du comte Ebar : content/fairy/residence.json, decorResidence.js ;
 *  - la Cascade des poissons volants, un endroit caché : content/fairy/peche.json, decorCascade.js.
 */
import * as THREE from 'three';
import { creerSceneExploration } from '../../engine/exploration.js';
import { bloque, placeLibre } from '../../engine/collisions.js';
import { chargerTextures } from '../../engine/textures.js';
import { construireCascade, PLAN_CASCADE } from './decorCascade.js';
import { construireForet, PLANS_FORET } from './decorForet.js';
import { BORNES_GROTTE, COFFRES_GROTTE, construireGrotte, POINTS_GROTTE } from './decorGrotte.js';
import { construireHakobe, PLANS_HAKOBE } from './decorHakobe.js';
import { BORNES_RESIDENCE, COFFRES_RESIDENCE, construireResidence, POINTS_RESIDENCE } from './decorResidence.js';
import { jouerScene } from './hargeon.js';
import { seVoient } from './planResidence.js';
import { adressesTextures, feuilleExploration, feuilleExplorationAffaiblie } from './sprites.js';

/** Le décor de chaque lieu ; `arrivee` : clé de la scène jouée à la première visite (et de son drapeau). */
const DECORS = {
  foret: { construire: construireForet, ...PLANS_FORET.foret, camera: 27, drapeau: 'foret_arrivee' },
  foret_fond: { construire: (scene, o) => construireForet(scene, { ...o, zone: 'foret_fond' }), ...PLANS_FORET.foret_fond, camera: 27, drapeau: 'foret_fond_arrivee' },
  hakobe: { construire: construireHakobe, ...PLANS_HAKOBE.hakobe, camera: 32, drapeau: 'hakobe_arrivee' },
  hauteurs: { construire: (scene, o) => construireHakobe(scene, { ...o, etage: 'hauteurs' }), ...PLANS_HAKOBE.hauteurs, camera: 32, drapeau: 'hauteurs_arrivee' },
  grotte: { construire: construireGrotte, bornes: BORNES_GROTTE, coffres: COFFRES_GROTTE, points: POINTS_GROTTE, camera: 21, drapeau: 'grotte_arrivee' },
  residence: { construire: construireResidence, bornes: BORNES_RESIDENCE, coffres: COFFRES_RESIDENCE, points: POINTS_RESIDENCE, camera: 19, drapeau: 'residence_arrivee', ombres: true, rodeurVisible: seVoient },
  cascade: { construire: construireCascade, ...PLAN_CASCADE, camera: 17, drapeau: 'cascade_arrivee' },
};

/**
 * `decor` : une clé de DECORS ; `passage` : { invite, action } pour la sortie du nord, vers la zone suivante ; `lieu` : ses textes, scènes et ennemis ; `interactifs(decor)` : objets en plus (lacryma…) ; `pnj`, `effets`, `optionsDecor` : idem ;
 * `effetsRecit` : { nom: (api, decor) => Promise }, les effets du récit d'arrivée, joués par chacun chez soi ; `plan` : cadrage d'une scène (voir exploration.js).
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ decor, lieu, interactifs?, joueurs, arrivee?: {x, z}, recit?: string, drapeau(cle), marquer(cle), menu, rodeurs(defs) → Promise<hooks>,
 *           coffreOuvert(id), ouvrirCoffre(id) → texte, sortir(), et optionsHistoire() pour le jeu à 2 }} o
 */
export async function creerSceneSentier(jeu, o) {
  const F = o.lieu;
  const D = DECORS[o.decor];
  const T = F.textes;
  const scene = new THREE.Scene();
  const decor = D.construire(scene, { textures: await chargerTextures(adressesTextures), ...o.optionsDecor });
  for (const [id, c] of Object.entries(decor.coffres)) if (o.coffreOuvert(id)) c.userData.ouvrir();
  // Un coffre s'ouvre sous les yeux des deux joueurs.
  o.enregistrerEffets({ ...o.effets, ...Object.fromEntries(Object.entries(decor.coffres).map(([id, c]) => [`coffre:${id}`, () => c.userData.ouvrir()])) });
  const rodeurs = await o.rodeurs(F.rodeurs);

  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
  ]);
  const pnj = o.pnj ?? [];
  const feuillesPnj = await Promise.all(pnj.map((d) => (d.pose === 'affaibli' ? feuilleExplorationAffaiblie(d) : feuilleExploration(d))));
  const depart = typeof o.arrivee === 'object' ? [o.arrivee.x, o.arrivee.z] : D.points.arrivee;
  // Une partie en cours peut reprendre là où se trouve maintenant un tronc ou un buisson : on se pose juste à côté.
  const voulue = { x: depart[0] + decalage[0], z: depart[1] + decalage[1] };
  const place = placeLibre(voulue.x, voulue.z, decor.carte) ?? voulue;

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    carte: decor.carte,
    mettreAJourDecor: decor.mettreAJour,
    bornes: D.bornes,
    limiteChemin: 40000,
    vitesse: 5,
    decalageCamera: new THREE.Vector3(0, 10, 12.5),
    cadrer: (pos) => ({ x: pos.x, z: Math.min(pos.z, D.camera) }),
    flou: [0.45, 3],
    plan: o.plan,
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: [place.x, place.z], direction: 'haut' },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    rodeurs: rodeurs.rodeurs,
    rodeurVisible: D.rodeurVisible,
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      rodeurs.chaqueImage(api, dt, (x, z) => !bloque(x, z, decor.carte));
    },
    surQuitter: () => {
      if (D.ombres) jeu.rendu.renderer.shadowMap.enabled = false;
      synchro.surQuitter?.();
      rodeurs.surQuitter();
    },
    surDemarrer: async (api) => {
      if (D.ombres) jeu.rendu.renderer.shadowMap.enabled = true;
      synchro.surDemarrer?.(api);
      rodeurs.surDemarrer(api);
      // Chacun des deux joueurs joue ce récit chez lui (il arrive avec le changement de lieu).
      if (o.recit) {
        // Une scène : on ne bouge pas entre deux répliques.
        await api.jouerScene(() => jouerScene(api, F, o.recit, { effet: (nom) => o.effetsRecit?.[nom]?.(api, decor) }));
        o.apresRecit?.(api, o.recit);
      } else if (o.meneurDeScene && !o.drapeau(D.drapeau)) {
        // À 2, l'hôte lance cette scène pour les deux.
        o.marquer(D.drapeau);
        await o.attendreAmi();
        await jouerScene(api, F, 'arrivee', { raconter: o.raconter, fondu: o.fondu });
      }
    },
    pnj: pnj.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs: [...(o.interactifs?.(decor, D.points) ?? []), ...Object.entries(D.coffres).map(([id, p]) => ({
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
    }))],
    sorties: [
      {
        invite: o.inviteSortie ?? T.sortie,
        proche: (pos) => pos.z > D.points.sortie - 2.5,
        franchie: (pos) => pos.z > D.points.sortie,
        action: o.sortir,
      },
      ...(o.passage ? [{ ...o.passage, proche: (pos) => pos.z < D.points.passage + 2.5, franchie: (pos) => pos.z < D.points.passage }] : []),
    ],
    textes: { titre: F.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
