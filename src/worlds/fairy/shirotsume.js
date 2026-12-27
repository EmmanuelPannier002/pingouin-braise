/**
 * Shirotsume, la petite ville du comte Ebar : on s'y promène librement (place, vigne, jardin, terrasse du manoir).
 * La quête du comte y passe par le magasin de vêtements, le petit manoir de Kaby Melon, puis la grille de la résidence Ebar
 * (index.js dit où l'on en est) ; refusés, on passe par la petite colline, à l'est, et par la fenêtre de l'annexe (`fenetre`).
 * Textes et habitants : content/fairy/shirotsume.json ; plan : planShirotsume.js ; décor : decorShirotsume.js.
 */
import * as THREE from 'three';
import { creerSceneExploration } from '../../engine/exploration.js';
import { chargerTextures } from '../../engine/textures.js';
import { construireShirotsume } from './decorShirotsume.js';
import { BORNES_SHIROTSUME, cameraShirotsume, LIEUX_SHIROTSUME as L } from './planShirotsume.js';
import { adressesTextures, feuilleExploration } from './sprites.js';

/** La découverte de la ville : la rue, la place et le manoir tout en haut. */
const PLAN_ARRIVEE = { position: new THREE.Vector3(0, 8.6, 35), cible: new THREE.Vector3(0, 6.2, -14) };
const DUREE_PLAN = 3.4;

/**
 * @param {{ shirotsume, joueurs, arrivee: 'carte'|'auberge'|'vetements'|'melon'|'fenetre' | { x, z }, decouverte: boolean, menu, surPnj,
 *           allerCarte(), entrerAuberge(), entrerVetements(),
 *           sonnerGrille(api, dire), melon: { invite(), pnj, action(api, dire) }, fenetre: { invite(), action(api, dire) },
 *           acteurs: object[], plan(): object|null, surDecor(decor) }} o   acteurs et plan : la scène à la grille (troupe.js)
 *   decouverte : première visite, la caméra montre d'abord toute la ville.
 *   sonnerGrille, melon.action : selon l'avancée de la quête ; `dire(qui, texte)` renvoie l'action qui ouvre ce dialogue.
 */
export async function creerSceneShirotsume(jeu, o) {
  const S = o.shirotsume;
  const T = S.textes;
  const scene = new THREE.Scene();
  const textures = await chargerTextures(adressesTextures);
  const decor = construireShirotsume(scene, { textes: T, textures });
  o.surDecor?.(decor);
  const pnj = [...S.pnj, ...S.passants, ...o.melon.pnj, ...(o.acteurs ?? [])];
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
    ...pnj.map((d) => feuilleExploration(d)),
  ]);
  const devant = ({ x, z }) => [x, z + 0.9];
  const [depart, direction] = { auberge: [devant(L.porteAuberge), 'bas'], vetements: [devant(L.porteVetements), 'bas'], melon: [devant(L.melon.porte), 'bas'], fenetre: [devant(L.fenetre), 'bas'] }[o.arrivee]
    ?? (typeof o.arrivee === 'object' ? [[o.arrivee.x, o.arrivee.z], 'bas'] : [L.arrivee, 'haut']);
  let resteDuPlan = o.decouverte ? DUREE_PLAN : 0;
  const dire = (qui, texte) => (api) => api.ouvrirDialogue([texte].flat().map((ligne) => ({ qui, texte: ligne })));

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    surPnj: o.surPnj,
    carte: decor.carte,
    plan: () => (resteDuPlan > 0 ? PLAN_ARRIVEE : o.plan?.()),
    occupe: () => resteDuPlan > 0,
    mettreAJourDecor: (dt, pos, camera) => {
      if (resteDuPlan > 0) resteDuPlan -= dt;
      decor.mettreAJour(dt, pos, camera);
    },
    bornes: BORNES_SHIROTSUME,
    limiteChemin: 40000,
    decalageCamera: new THREE.Vector3(0, 9.5, 12.5),
    vue: (pos) => {
      const c = cameraShirotsume(pos);
      return { decalage: new THREE.Vector3(0, c.y, c.z), hauteur: c.vise };
    },
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, -16, 38), z: Math.min(pos.z, 24) }),
    flou: [0.45, 3],
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: [depart[0] + decalage[0], depart[1] + decalage[1]], direction },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: synchro.chaqueImage,
    surQuitter: synchro.surQuitter,
    surDemarrer: synchro.surDemarrer,
    pnj: pnj.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs: [
      { ...L.porteAuberge, portee: 1.7, invite: T.auberge, objet: decor.auberge, regard: 'haut', action: (api) => api.partir(o.entrerAuberge) },
      { ...L.porteVetements, portee: 1.7, invite: T.vetements, objet: decor.vetements, regard: 'haut', action: (api) => api.partir(o.entrerVetements) },
      { x: L.fontaine.x, z: L.fontaine.z + 2.4, portee: 1.5, invite: T.fontaine, objet: decor.fontaine, regard: 'haut', action: dire(T.fontaineQui, T.fontaineTexte) },
      { x: L.vigne.x2 + 0.8, z: L.vigne.z1 + 2, portee: 1.6, invite: T.vigne, regard: 'gauche', action: dire(T.vigneQui, T.vigneTexte) },
      { x: 0, z: L.grille.z + 1.2, portee: 2, invite: T.grille, objet: decor.grille, regard: 'haut', action: (api) => o.sonnerGrille(api, dire) },
      { x: L.melon.x, z: L.melon.z + 1.2, portee: 1.8, invite: o.melon.invite, objet: decor.melon, regard: 'haut', action: (api) => o.melon.action(api, dire) },
      { x: L.fenetre.x, z: L.fenetre.z, portee: 1.5, invite: o.fenetre.invite, objet: decor.fenetre, regard: 'haut', action: (api) => o.fenetre.action(api, dire) },
    ],
    sorties: [
      {
        invite: T.sortieCarte,
        proche: (pos) => pos.z > L.sortieCarte - 2.2,
        franchie: (pos) => pos.z > L.sortieCarte,
        action: o.allerCarte,
      },
    ],
    textes: { titre: S.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
