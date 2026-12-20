/**
 * Hargeon, la ville portuaire : la ville (Lucy, le faux Salamandre, le restaurant) et le port
 * (faux mages de Fairy Tail, coffres, le bateau de Bora, puis les ruines).
 *
 * Jeu à 2 : les dialogues de l'histoire (o.raconter, o.fondu) s'affichent chez les deux joueurs ;
 * ceux des PNJ seulement chez celui qui leur parle.
 *
 * L'avancée de l'histoire est une « étape » (partie.histoire.imposteur_hargeon) :
 *   acceptee → rencontre (Lucy et le faux Salamandre vus sur la place) → enlevement (après le restaurant)
 *   → ruines (bateau détruit, phase 1 gagnée) → terminee (Bora vaincu, Lucy dans l'équipe).
 * Textes, dialogues et personnages : content/fairy/hargeon.json.
 */
import * as THREE from 'three';
import { bloque } from '../../engine/collisions.js';
import { creerSceneExploration, el } from '../../engine/exploration.js';
import { chargerTextures } from '../../engine/textures.js';
import { BORNES_HARGEON, BORNES_PORT, construireHargeon, construirePortHargeon, COFFRES_PORT, POINTS_HARGEON, POINTS_PORT } from './decorHargeon.js';
import { adressesTextures, feuilleExploration } from './sprites.js';

const decaler = ([x, z], [dx, dz]) => [x + dx, z + dz];

/** Écran noir avec un texte (« Le soir venu… »), le temps d'une ellipse. */
export function fondu(api, texte, duree = 2.2) {
  return new Promise((resoudre) => {
    const voile = el('div', 'fondu-noir');
    voile.append(el('div', 'fondu-texte', texte));
    api.ui.append(voile);
    requestAnimationFrame(() => voile.classList.add('visible'));
    setTimeout(() => {
      voile.classList.remove('visible');
      setTimeout(() => voile.remove(), 700);
      resoudre();
    }, duree * 1000);
  });
}

/** Dialogue qui renvoie une promesse (résolue quand on a tout lu). */
export function raconter(api, lignes) {
  return new Promise((resoudre) => api.ouvrirDialogue(lignes, resoudre));
}

/** Les lignes d'une scène, avec les noms des personnages pour les « qui ». */
function lignes(H, cle) {
  return H.scenes[cle].map((l) => ({ qui: l.qui, texte: l.texte }));
}

/**
 * La ville de Hargeon.
 * @param {{ hargeon, joueurs, arrivee: 'carte'|'port'|'place', etape: () => string, avancer(etape), drapeau(cle) → bool,
 *           marquer(cle), menu, surPnj, allerCarte(), allerPort(), recharger() }} o
 */
export async function creerSceneHargeon(jeu, o) {
  const H = o.hargeon;
  const T = H.textes;
  const etape = o.etape();
  const soir = etape !== 'acceptee' && etape !== 'rencontre';
  const scene = new THREE.Scene();
  const textures = await chargerTextures(adressesTextures);
  const decor = construireHargeon(scene, { textes: T, textures, soir });
  const P = POINTS_HARGEON;

  // Les scènes de l'histoire : on les lance en parlant à la foule ou à ses personnages, ou en entrant au restaurant.
  const voirFoule = async (api) => {
    await (o.raconter ?? raconter)(api, lignes(H, 'foule'));
    o.avancer('rencontre');
    o.recharger('place');
  };
  const entrerRestaurant = async (api) => {
    if (etape !== 'rencontre') return api.ouvrirDialogue([{ qui: T.enseigneRestaurant, texte: T.restaurantFerme }]);
    await (o.fondu ?? fondu)(api, T.auRestaurant, 1.6);
    await (o.raconter ?? raconter)(api, lignes(H, 'restaurant'));
    await (o.fondu ?? fondu)(api, T.plusTard, 2.2);
    await (o.raconter ?? raconter)(api, lignes(H, 'enlevement'));
    o.avancer('enlevement');
    o.recharger('place');
  };

  // Les personnages de l'histoire présents selon l'étape.
  const histoire = [];
  if (etape === 'acceptee') {
    histoire.push({ ...H.personnages.salamandre, position: [P.foule.x, P.foule.z - 1.4], direction: 'bas', action: voirFoule });
    H.personnages.fans.forEach((f, i) => {
      const a = (i / H.personnages.fans.length) * Math.PI * 1.2 + Math.PI * 0.9;
      histoire.push({ ...f, position: [P.foule.x + Math.cos(a) * 2.2, P.foule.z - 1.4 - Math.sin(a) * 1.8], direction: 'haut', action: voirFoule });
    });
    histoire.push({ ...H.personnages.lucy, position: [P.foule.x + 2.6, P.foule.z + 1], direction: 'haut', action: voirFoule });
  } else if (etape === 'rencontre') {
    histoire.push({
      ...H.personnages.lucy,
      position: [P.porteRestaurant.x - 1.8, P.porteRestaurant.z + 0.6],
      direction: 'droite',
      action: entrerRestaurant,
    });
  }
  const pnjDefs = [...H.pnj, ...histoire];

  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
    ...pnjDefs.map((d) => feuilleExploration(d)),
  ]);

  const depart = o.arrivee === 'port' ? P.depuisPort : o.arrivee === 'place' ? [P.foule.x + 3, P.foule.z + 4] : P.arrivee;
  const portOuvert = soir;

  const interactifs = [];
  if (etape === 'acceptee') {
    interactifs.push({
      x: P.foule.x,
      z: P.foule.z + 2.2,
      portee: 3.2,
      invite: T.foule,
      regard: 'haut',
      action: voirFoule,
    });
  }
  interactifs.push({
    x: P.porteRestaurant.x,
    z: P.porteRestaurant.z,
    portee: 1.8,
    invite: T.restaurant,
    objet: decor.restaurant,
    regard: 'haut',
    action: entrerRestaurant,
  });
  if (!portOuvert) {
    interactifs.push({
      x: 0,
      z: -30,
      portee: 2.5,
      invite: T.sortiePort,
      regard: 'haut',
      action: (api) => api.ouvrirDialogue([{ qui: H.nom, texte: T.portFerme }]),
    });
  }

  const sorties = [
    {
      invite: T.sortieCarte,
      proche: (pos) => pos.z > P.sortieCarte - 2,
      franchie: (pos) => pos.z > P.sortieCarte,
      action: o.allerCarte,
    },
  ];
  if (portOuvert) {
    sorties.push({
      invite: T.sortiePort,
      proche: (pos) => pos.z < P.sortiePort + 2 && Math.abs(pos.x) < 5,
      franchie: (pos) => pos.z < P.sortiePort && Math.abs(pos.x) < 5,
      action: o.allerPort,
    });
  }

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    surPnj: o.surPnj,
    carte: decor.carte,
    mettreAJourDecor: (dt, pos) => decor.mettreAJour(dt, pos),
    bornes: BORNES_HARGEON,
    limiteChemin: 30000,
    decalageCamera: new THREE.Vector3(0, 9.5, 12.5),
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, -16, 16), z: Math.min(pos.z, 20) }),
    flou: [0.45, 3],
    joueur: { feuille: feuilleJoueur, nom: meneur.nom, position: decaler(depart, decalage), direction: o.arrivee === 'port' ? 'bas' : 'haut' },
    compagnons: suite.map((def, i) => ({ nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: synchro.chaqueImage,
    surQuitter: synchro.surQuitter,
    surDemarrer: (api) => {
      synchro.surDemarrer?.(api);
      // Première arrivée : Natsu et Happy découvrent la ville.
      if (etape === 'acceptee' && !o.drapeau('hargeon_arrivee')) {
        o.marquer('hargeon_arrivee');
        api.ouvrirDialogue(lignes(H, 'arrivee'));
      }
    },
    pnj: pnjDefs.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs,
    sorties,
    textes: { titre: H.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}

/**
 * Le port de Hargeon (normal, ou en ruines après le bateau).
 * @param {{ hargeon, joueurs, arrivee: 'ville'|{x,z}, etape(), recit?: string, drapeau, marquer, coffreOuvert(id), ouvrirCoffre(id) → texte,
 *           rodeurs?(defs) → Promise<hooks>, menu, allerVille(), monterABord(api), affronterBora(api), apresRecit?(api) }} o
 */
export async function creerScenePort(jeu, o) {
  const H = o.hargeon;
  const T = H.textes;
  const etape = o.etape();
  const ruines = etape === 'ruines' || etape === 'terminee';
  const scene = new THREE.Scene();
  const textures = await chargerTextures(adressesTextures);
  const decor = construirePortHargeon(scene, { textes: T, textures, ruines });
  const P = POINTS_PORT;
  for (const [id, c] of Object.entries(decor.coffres)) if (o.coffreOuvert(id)) c.userData.ouvrir();

  // Bora attend dans les ruines : lui parler (ou s'approcher) lance la 2e phase.
  const affronterBora = async (api) => {
    await (o.raconter ?? raconter)(api, lignes(H, 'ruines'));
    o.affronterBora(api);
  };
  const pnjDefs = etape === 'ruines' ? [{ ...H.personnages.bora, position: [P.bora.x, P.bora.z], direction: 'bas', action: affronterBora }] : [];
  const rodeurs = etape === 'enlevement' && o.rodeurs ? await o.rodeurs(H.rodeursPort) : null;

  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
    ...pnjDefs.map((d) => feuilleExploration(d)),
  ]);
  const depart = typeof o.arrivee === 'object' ? [o.arrivee.x, o.arrivee.z] : o.arrivee === 'bateau' ? [P.devantBateau.x, P.devantBateau.z + 2] : P.arrivee;

  const interactifs = Object.entries(COFFRES_PORT).map(([id, p]) => ({
    x: p.x,
    z: p.z + 1.1,
    portee: 1.6,
    invite: T.coffre,
    objet: decor.coffres[id],
    regard: 'haut',
    action: (api) => {
      if (o.coffreOuvert(id)) return api.ouvrirDialogue([{ qui: T.coffreQui, texte: T.coffreVide }]);
      decor.coffres[id].userData.ouvrir();
      api.ouvrirDialogue([{ qui: T.coffreQui, texte: o.ouvrirCoffre(id) }]);
    },
  }));
  if (etape === 'enlevement') {
    interactifs.push({
      x: P.devantBateau.x,
      z: P.devantBateau.z,
      portee: 3,
      invite: T.bateau,
      objet: decor.bateau,
      regard: 'haut',
      action: async (api) => {
        await (o.raconter ?? raconter)(api, lignes(H, 'bateau'));
        o.monterABord(api);
      },
    });
  }
  if (etape === 'ruines') {
    interactifs.push({
      x: P.bora.x,
      z: P.bora.z + 2,
      portee: 3,
      invite: T.bora,
      regard: 'haut',
      action: affronterBora,
    });
  }

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    carte: decor.carte,
    mettreAJourDecor: (dt, pos) => decor.mettreAJour(dt, pos),
    bornes: BORNES_PORT,
    limiteChemin: 40000,
    vitesse: 5,
    decalageCamera: new THREE.Vector3(0, 10.5, 13),
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, -16, 16), z: Math.min(pos.z, 24) }),
    flou: [0.45, 3],
    joueur: { feuille: feuilleJoueur, nom: meneur.nom, position: decaler(depart, decalage), direction: 'haut' },
    compagnons: suite.map((def, i) => ({ nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ nom: def.nom, feuille: feuillesDistants[i] })),
    rodeurs: rodeurs?.rodeurs,
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      rodeurs?.chaqueImage(api, dt, (x, z) => !bloque(x, z, decor.carte));
    },
    surQuitter: () => {
      synchro.surQuitter?.();
      rodeurs?.surQuitter();
    },
    surDemarrer: async (api) => {
      synchro.surDemarrer?.(api);
      rodeurs?.surDemarrer(api);
      if (o.recit) {
        await raconter(api, lignes(H, o.recit));
        o.apresRecit?.(api, o.recit);
      } else if (etape === 'enlevement' && !o.drapeau('port_arrivee')) {
        o.marquer('port_arrivee');
        api.ouvrirDialogue(lignes(H, 'port'));
      }
    },
    pnj: pnjDefs.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs,
    sorties: [
      {
        invite: T.retourVille,
        proche: (pos) => pos.z > P.sortieVille - 2,
        franchie: (pos) => pos.z > P.sortieVille,
        action: o.allerVille,
      },
    ],
    textes: { titre: ruines ? T.titreRuines : T.titrePort, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
