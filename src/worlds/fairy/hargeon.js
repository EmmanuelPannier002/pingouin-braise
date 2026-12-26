/**
 * Hargeon, la ville portuaire : la ville (Lucy, le faux Salamandre, le restaurant) et le port
 * (faux mages de Fairy Tail, coffres, le bateau de Bora, puis les ruines).
 *
 * Jeu à 2 : les dialogues de l'histoire (o.raconter, o.fondu) s'affichent chez les deux joueurs ;
 * ceux des PNJ aussi, en haut de l'écran de l'autre joueur, sans l'arrêter (voir exploration.js).
 *
 * L'avancée de l'histoire est une « étape » (partie.histoire.imposteur_hargeon) :
 *   acceptee → rencontre (Lucy et le faux Salamandre vus sur la place) → enlevement (après le restaurant)
 *   → ruines (bateau détruit, phase 1 gagnée) → terminee (Bora vaincu, Lucy dans l'équipe).
 * Textes, dialogues et personnages : content/fairy/hargeon.json.
 */
import * as THREE from 'three';
import { bloque, placeLibre } from '../../engine/collisions.js';
import { creerFlammes } from '../../engine/effets.js';
import { creerSceneExploration, el } from '../../engine/exploration.js';
import { chargerTextures } from '../../engine/textures.js';
import { BORNES_HARGEON, BORNES_PORT, construireHargeon, construirePortHargeon, COFFRES_PORT, POINTS_HARGEON, POINTS_PORT } from './decorHargeon.js';
import { VARIANTE } from './quartiersAlentour.js';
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

/** Dialogue qui renvoie une promesse (résolue quand on a tout lu). À 2, chaque joueur l'ouvre chez lui. */
export function raconter(api, lignes) {
  return new Promise((resoudre) => api.ouvrirDialogue(lignes, resoudre, { chacun: true }));
}

/** Les lignes de dialogue d'une scène (sans ses effets ni ses fondus). */
function lignes(H, cle) {
  return H.scenes[cle].filter((l) => l.qui);
}

/**
 * Joue une scène de l'histoire (content/fairy/hargeon.json) : des répliques, des fondus au noir
 * ({ fondu: texte ou clé de textes, duree }) et des effets ({ effet: nom }, joués par la scène).
 * Une réplique dont `qui` est vide est un message neutre du jeu (« Lucy a obtenu… »).
 * Les répliques qui se suivent s'affichent dans une seule boîte de dialogue. `a` : à qui elle s'adresse (engine/regards.js).
 * @param {{ raconter?, fondu?, effet?(nom) → Promise|void, textes }} o
 */
export async function jouerScene(api, H, cle, o = {}) {
  const raconterIci = o.raconter ?? raconter;
  const fonduIci = o.fondu ?? fondu;
  let paquet = [];
  const vider = async () => {
    if (!paquet.length) return;
    const p = paquet;
    paquet = [];
    await raconterIci(api, p);
  };
  for (const l of H.scenes[cle]) {
    if (l.texte) {
      paquet.push(l);
      continue;
    }
    await vider();
    if (l.fondu) await fonduIci(api, H.textes[l.fondu] ?? l.fondu, l.duree ?? 2);
    if (l.effet) await o.effet?.(l.effet);
  }
  await vider();
}

const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));

/**
 * La ville de Hargeon.
 *  - acceptee : la foule autour du faux Salamandre, sur la place (en plein jour) ;
 *  - rencontre : Lucy attend devant le Goéland Doré ; des passants se baladent ;
 *  - enlevement, ruines : la nuit. Natsu et Happy se réveillent dans la taverne (la vieille dame),
 *    on ne peut plus quitter la ville, le port est ouvert ;
 *  - terminee : encore la nuit, mais on peut partir ; au retour (drapeau « hargeon_jour »), il fait jour.
 * `recit` : une scène jouée à l'arrivée (la fin, après la victoire sur la place), puis apresRecit(api, recit).
 * @param {{ hargeon, joueurs, arrivee: 'carte'|'port'|'place'|'restaurant'|'magie', etape: () => string,
 *           avancer(etape), drapeau(cle) → bool, marquer(cle), menu, surPnj, allerCarte(), allerPort(), recharger(arrivee),
 *           entrerRestaurant(), entrerMagie(), effet(nom), enregistrerEffets(effets), meneurDeScene: boolean }} o
 */
export async function creerSceneHargeon(jeu, o) {
  const H = o.hargeon;
  const T = H.textes;
  const etape = o.etape();
  // La ville est bloquée la nuit de l'enlèvement et de la fuite de Bora ; après sa défaite, il fait
  // encore nuit, mais on peut partir, et au retour il fait jour.
  const bloquee = etape === 'enlevement' || etape === 'ruines';
  const nuit = bloquee || (etape === 'terminee' && !o.drapeau('hargeon_jour'));
  const scene = new THREE.Scene();
  const textures = await chargerTextures(adressesTextures);
  const decor = construireHargeon(scene, { textes: T, textures, nuit });
  const P = POINTS_HARGEON;
  const flammes = creerFlammes(scene, { couleur: '#a04bff', coeur: '#f0d0ff' });
  const histoireCommune = { raconter: o.raconter, fondu: o.fondu, effet: (nom) => o.effet?.(nom) };

  // La scène de la place : le faux Salamandre, ses flammes violettes, et tout le monde disparaît.
  let apiScene = null;
  const effets = {
    flammesMain: async () => {
      const b = apiScene?.pnjParId('bora');
      if (!b) return;
      const p = b.sprite.objet.position;
      await flammes.allumer(p.x + 0.3, p.z + 0.2, { taille: 0.5, duree: 1.6, hauteur: 1.1 });
    },
    disparition: async () => {
      const ids = ['bora', ...H.personnages.fans.map((f) => f.id)];
      const fins = ids.map(async (id, k) => {
        const f = apiScene?.pnjParId(id);
        if (!f) return;
        await attendre(k * 0.15);
        const p = f.sprite.objet.position;
        const brule = flammes.allumer(p.x, p.z, { taille: 1.1, duree: 1.4 });
        await attendre(0.7);
        apiScene.cacherPnj(id);
        await brule;
      });
      await Promise.all(fins);
    },
  };
  o.enregistrerEffets?.(effets);

  const voirFoule = async (api) => {
    await jouerScene(api, H, 'foule', histoireCommune);
    o.avancer('rencontre');
    o.recharger('place');
  };
  const entrerRestaurant = (api) => {
    if (etape === 'acceptee') return api.ouvrirDialogue([{ qui: T.enseigneRestaurant, texte: T.restaurantFerme }]);
    api.partir(o.entrerRestaurant);
  };

  let enCinematique = false;
  // Les personnages présents selon l'étape.
  const histoire = [];
  if (etape === 'acceptee') {
    histoire.push({ ...H.personnages.salamandre, position: [P.foule.x, P.foule.z - 1.4], direction: 'bas', fixe: true, action: voirFoule });
    // Admiratrices et Lucy ne quittent pas le faux Salamandre des yeux tant qu'il est là.
    H.personnages.fans.forEach((f, i) => {
      const a = (i / H.personnages.fans.length) * Math.PI * 1.2 + Math.PI * 0.9;
      histoire.push({ ...f, position: [P.foule.x + Math.cos(a) * 2.2, P.foule.z - 1.4 - Math.sin(a) * 1.8], direction: 'haut', regarde: 'bora', action: voirFoule });
    });
    // Lucy est serrée au milieu des admiratrices, entre les deux de droite, face au faux Salamandre.
    histoire.push({ ...H.personnages.lucy, position: [P.foule.x + 0.95, P.foule.z + 0.25], direction: 'haut', regarde: 'bora', action: voirFoule });
  } else if (etape === 'rencontre') {
    histoire.push({ ...H.personnages.lucy, position: [P.porteRestaurant.x - 1.8, P.porteRestaurant.z + 0.6], direction: 'droite', action: entrerRestaurant });
  }

  // La nuit, seuls les habitants qui ne se promènent pas sont dehors (la vieille dame est dans la taverne) ;
  // le jour, des passants arrivent.
  const habitants = nuit ? H.pnj.filter((p) => !p.balade) : H.pnj.concat(etape === 'acceptee' ? [] : H.passants ?? []);
  const pnjDefs = [...habitants, ...histoire];

  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
    ...pnjDefs.map((d) => feuilleExploration(d)),
  ]);

  const arrivees = {
    port: P.depuisPort,
    place: [P.foule.x + 3, P.foule.z + 4],
    restaurant: [P.porteRestaurant.x, P.porteRestaurant.z + 1.2],
    magie: [P.porteMagie.x, P.porteMagie.z + 1.2],
  };
  const depart = arrivees[o.arrivee] ?? P.arrivee;
  const directionDepart = o.arrivee === 'port' || o.arrivee === 'restaurant' || o.arrivee === 'magie' ? 'bas' : 'haut';
  const portOuvert = nuit || etape === 'terminee';

  const interactifs = [];
  if (etape === 'acceptee') {
    interactifs.push({ x: P.foule.x, z: P.foule.z + 2.2, portee: 3.2, invite: T.foule, regard: 'haut', action: voirFoule });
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
  interactifs.push({
    x: P.porteMagie.x,
    z: P.porteMagie.z,
    portee: 1.8,
    invite: T.magie,
    objet: decor.magie,
    regard: 'haut',
    action: (api) => api.partir(o.entrerMagie),
  });
  if (!portOuvert) {
    // Le port est fermé : avant le restaurant, Happy rappelle que Lucy nous attend.
    const message = etape === 'rencontre' ? { qui: T.portLucyQui, texte: T.portLucy } : { qui: H.nom, texte: T.portFerme };
    interactifs.push({ x: 0, z: -30, portee: 2.5, invite: T.sortiePort, regard: 'haut', action: (api) => api.ouvrirDialogue([message]) });
  }
  if (bloquee) {
    // La nuit, on ne quitte pas la ville : quelque chose de louche se trame.
    interactifs.push({ x: 0, z: 23.5, portee: 2.6, invite: T.nuitSortie, regard: 'bas', action: (api) => api.ouvrirDialogue([{ qui: T.nuitBloqueeQui, texte: T.nuitBloquee }]) });
  }

  const sorties = [];
  if (!bloquee) {
    sorties.push({
      invite: T.sortieCarte,
      proche: (pos) => pos.z > P.sortieCarte - 2,
      franchie: (pos) => pos.z > P.sortieCarte,
      action: o.allerCarte,
    });
  }
  if (portOuvert) {
    sorties.push({
      invite: T.sortiePort,
      proche: (pos) => pos.z < P.sortiePort + 2.5 && Math.abs(pos.x) < 6,
      franchie: (pos) => pos.z < P.sortiePort && Math.abs(pos.x) < 6,
      action: o.allerPort,
    });
  }

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    surPnj: o.surPnj,
    occupe: () => enCinematique,
    carte: decor.carte,
    mettreAJourDecor: (dt, pos, camera) => {
      decor.mettreAJour(dt, pos, camera);
      flammes.mettreAJour(dt);
    },
    bornes: bloquee ? { ...BORNES_HARGEON, z2: P.sortieCarte - 0.5 } : BORNES_HARGEON,
    limiteChemin: 30000,
    decalageCamera: new THREE.Vector3(0, 9.5, 12.5),
    // La caméra suit le joueur partout : les maisons qui le cachent deviennent transparentes (creerEffaceur).
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, VARIANTE ? -22 : -16, VARIANTE ? 22 : 16), z: Math.min(pos.z, 20) }),
    flou: [0.45, 3],
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: decaler(depart, decalage), direction: directionDepart },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: synchro.chaqueImage,
    surQuitter: () => {
      synchro.surQuitter?.();
    },
    surDemarrer: async (api) => {
      apiScene = api;
      synchro.surDemarrer?.(api);
      // Première arrivée : Natsu et Happy découvrent la ville.
      if (o.recit) {
        // Chacun des deux joueurs joue ce récit chez lui (il arrive avec le changement de lieu).
        enCinematique = true;
        await jouerScene(api, H, o.recit, { effet: (nom) => effets[nom]?.() });
        enCinematique = false;
        o.apresRecit?.(api, o.recit);
      } else if (o.meneurDeScene && etape === 'acceptee' && !o.drapeau('hargeon_arrivee')) {
        o.marquer('hargeon_arrivee');
        await o.attendreAmi();
        o.raconter(api, lignes(H, 'arrivee'));
      }
    },
    pnj: pnjDefs.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs,
    sorties,
    textes: { titre: H.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}

/** Cadrage du ponton avec l'épave au fond, à droite. */
const PLAN_EPAVE = { position: new THREE.Vector3(-0.8, 2.4, -37.6), cible: new THREE.Vector3(2.2, 0.3, -57) };

/** La caméra s'arrête aux bords du grand quai, puis rattrape le joueur quand il entre dans le quartier des pêcheurs. */
const cadrerPort = (x) => THREE.MathUtils.clamp(x < 12 ? x : Math.max(12, Math.min(x, 12 + (x - 17) * 1.5)), -12, 35);

/**
 * Le port de Hargeon (après le bateau, le même avec l'épave qui fume).
 * @param {{ hargeon, joueurs, arrivee: 'ville'|{x,z}, etape(), recit?: string, drapeau, marquer, coffreOuvert(id), ouvrirCoffre(id) → texte,
 *           cabane: { textes, entrer() }, rodeurs?(defs) → Promise<hooks>, menu, allerVille(), entrerBateau(api), affronterBora(api), apresRecit?(api) }} o
 */
export async function creerScenePort(jeu, o) {
  const H = o.hargeon;
  const T = H.textes;
  const etape = o.etape();
  const ruines = etape === 'ruines' || etape === 'terminee';
  const scene = new THREE.Scene();
  const textures = await chargerTextures(adressesTextures);
  // Après la défaite de Bora, il fait encore nuit jusqu'à ce qu'on quitte Hargeon (drapeau « hargeon_jour »).
  const nuit = etape === 'enlevement' || etape === 'ruines' || (etape === 'terminee' && !o.drapeau('hargeon_jour'));
  const decor = construirePortHargeon(scene, { textes: T, textures, ruines, nuit });
  const P = POINTS_PORT;
  for (const [id, c] of Object.entries(decor.coffres)) if (o.coffreOuvert(id)) c.userData.ouvrir();
  const flammes = creerFlammes(scene, { couleur: '#a04bff', coeur: '#f0d0ff' });
  let apiScene = null;
  // Après la cinématique du naufrage : l'équipe sur le ponton, l'épave au fond, le temps de la scène.
  let plan = o.recit === 'apresBateau' ? PLAN_EPAVE : null;
  const effets = {
    // Les flammes violettes de Bora s'abattent sur Natsu… qui les avale.
    flammesNatsu: async () => {
      // Natsu n'est pas forcément le personnage qu'on dirige (à 2).
      const { meneur, suite, distants = [] } = o.joueurs;
      const p = apiScene?.positionPersonnage(Math.max(0, [meneur, ...suite, ...distants].findIndex((d) => d.id === 'natsu')));
      if (p) await flammes.allumer(p.x, p.z, { taille: 1.2, duree: 1.6 });
    },
  };
  // Un coffre s'ouvre sous les yeux des deux joueurs.
  for (const [id, c] of Object.entries(decor.coffres)) effets[`coffre:${id}`] = () => c.userData.ouvrir();
  o.enregistrerEffets?.(effets);

  const pnjDefs = [];
  // Des faux mages rôdent la nuit : avant le bateau, puis (plus nombreux) après : Bora rôde avec eux,
  // furieux, accompagné de deux faux mages (le combat contre lui est le dernier de l'histoire).
  const defsRodeurs = { enlevement: H.rodeursPort, ruines: H.rodeursRuines }[etape];
  const rodeurs = defsRodeurs && o.rodeurs ? await o.rodeurs(defsRodeurs) : null;

  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
    ...pnjDefs.map((d) => feuilleExploration(d)),
  ]);
  // Une position gardée d'avant un changement du décor peut tomber dans un mur, une caisse ou l'eau : on se pose juste à côté.
  const reprendre = ({ x, z }) => {
    const p = placeLibre(x, z, decor.carte);
    return p ? [p.x, p.z] : P.arrivee;
  };
  const depart = typeof o.arrivee === 'object' ? reprendre(o.arrivee) : o.arrivee === 'bateau' ? [P.devantBateau.x, P.devantBateau.z + 2] : P.arrivee;

  const interactifs = Object.entries(COFFRES_PORT).map(([id, p]) => ({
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
  }));
  interactifs.push({
    x: P.cabane.x,
    z: P.cabane.z,
    portee: 1.7,
    invite: o.cabane.textes.entrer,
    objet: decor.cabane,
    regard: 'haut',
    // La nuit, le pêcheur dort.
    action: (api) => (nuit ? api.ouvrirDialogue([{ qui: o.cabane.textes.fermeeQui, texte: o.cabane.textes.fermee }]) : api.partir(o.cabane.entrer)),
  });
  if (etape === 'enlevement') {
    interactifs.push({
      x: P.devantBateau.x,
      z: P.devantBateau.z,
      portee: 3,
      invite: T.bateau,
      objet: decor.bateau,
      regard: 'haut',
      action: async (api) => {
        // Les faux mages du ponton gardent le bateau : il faut d'abord les battre.
        if (!o.drapeau('ponton_vaincu')) return api.ouvrirDialogue([{ qui: T.pontonGardeQui, texte: T.pontonGarde }]);
        o.entrerBateau(api);
      },
    });
  }

  return creerSceneExploration(jeu, {
    scene,
    menu: o.menu,
    carte: decor.carte,
    mettreAJourDecor: (dt, pos, camera) => {
      decor.mettreAJour(dt, pos, camera);
      flammes.mettreAJour(dt);
    },
    bornes: BORNES_PORT,
    limiteChemin: 40000,
    vitesse: 5,
    decalageCamera: new THREE.Vector3(0, 10.5, 13),
    cadrer: (pos) => ({ x: cadrerPort(pos.x), z: Math.min(pos.z, 24) }),
    plan: () => plan,
    flou: [0.45, 3],
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: reprendre({ x: depart[0] + decalage[0], z: depart[1] + decalage[1] }), direction: 'haut' },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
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
      apiScene = api;
      synchro.surDemarrer?.(api);
      rodeurs?.surDemarrer(api);
      if (o.recit) {
        // Chacun des deux joueurs joue ce récit chez lui (il arrive avec le changement de lieu).
        await jouerScene(api, H, o.recit, { effet: (nom) => effets[nom]?.() });
        plan = null;
        o.apresRecit?.(api, o.recit);
      } else if (o.meneurDeScene && etape === 'enlevement' && !o.drapeau('port_arrivee')) {
        o.marquer('port_arrivee');
        await o.attendreAmi();
        o.raconter(api, lignes(H, 'port'));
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
    textes: { titre: T.titrePort, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
