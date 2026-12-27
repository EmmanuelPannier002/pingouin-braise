/**
 * Carte du monde, façon JRPG : on y marche « en grand » entre les villes (petites maquettes),
 * les forêts et les montagnes. La forme du pays, les montagnes, forêts, rivières, routes et lieux
 * viennent de content/fairy/monde.json (coordonnées en pixels de la carte de référence).
 *
 * Le relief est calculé par reliefCarte.js ; le sol, la mer, les routes et les dessins en volume viennent de
 * decorCarte.js. Ici : ce qu'on pose sur la carte, où l'on marche et ce qui se passe quand on arrive quelque part.
 */
import * as THREE from 'three';
import { dansPolygone } from '../../engine/collisions.js';
import { creerSceneExploration } from '../../engine/exploration.js';
import { creerMiniCarte } from '../../engine/minicarte.js';
import { chargerTextures } from '../../engine/textures.js';
import { avancer, creerCompteurRencontres } from '../../progression/rencontres.js';
import plansVilles from '../../../content/fairy/villesCarte.json';
import {
  IMAGES_CARTE,
  cleBatiment,
  construireMer,
  construireRoutes,
  construireSol,
  construireVille,
  dessinerSur,
  formeVolume,
  halo,
  matiereVolume,
  peindreRoyaume,
  planDeVille,
  planterVolumes,
  poserVolume,
  preparerCarte,
} from './decorCarte.js';
import { creerRelief } from './reliefCarte.js';
import { adressesTextures, feuilleExploration } from './sprites.js';

/** Les villes de villesCarte.json, avec leurs maisons empruntées à d'autres villes. */
const villes = Object.fromEntries(Object.keys(plansVilles).filter((id) => plansVilles[id].planche).map((id) => [id, planDeVille(plansVilles, id)]));

/** Images dont les villes ont besoin en plus des planches de la carte. */
const imagesVilles = Object.values(villes).flatMap((v) => [v.paves.image, ...(v.pontons ? ['sol_ponton'] : []), ...v.objets.map(([nom]) => nom)]);

/** Vrai si (x, z) est dans une des ellipses [cx, cz, rx, rz], posées autour de `centre` et agrandies de `marge`. */
const dansEllipses = (x, z, [ox, oz], ellipses, marge = 0) =>
  ellipses.some(([cx, cz, rx, rz]) => Math.hypot((x - ox - cx) / (rx + marge), (z - oz - cz) / (rz + marge)) < 1);

function hasardGraine(graine) {
  let s = graine;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Convertit les coordonnées de la carte de référence (pixels) en coordonnées du monde. */
function convertisseur(monde) {
  const [ox, oy] = monde.origine;
  const e = monde.echelle;
  return ([px, py]) => [(px - ox) * e, (py - oy) * e];
}

/** Le relief ne change pas : calculé une seule fois, au premier passage sur la carte. */
let reliefCalcule = null;

/** Le point libre le plus proche de (x, z) : une place gardée en mémoire peut être sous un nouvel arbre. */
function placeLibre(x, z, libre) {
  const tient = (a, b) => libre(a, b) && [-0.4, 0.4].every((d) => libre(a + d, b) && libre(a, b + d));
  for (let r = 0; r < 12; r += 0.5) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const p = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (tient(...p)) return p;
    }
  }
  return [x, z];
}

// ---------- Maquettes ----------

function construirePortail() {
  const g = new THREE.Group();
  const lumiere = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 24),
    new THREE.MeshStandardMaterial({ color: 0x6fc4ff, emissive: 0x3f9cff, emissiveIntensity: 1.1, transparent: true, opacity: 0.8 }),
  );
  lumiere.rotation.x = -Math.PI / 2;
  lumiere.position.y = 0.05;
  g.add(lumiere);
  return { groupe: g, lumiere };
}

// ---------- La scène ----------

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ monde, nomVille, guilde, joueurs, arrivee: 'magnolia'|'hargeon'|'foret'|'shirotsume'|{ x, z }, menu?, entrerVille(), entrerShirotsume(), retourHub(),
 *           rencontre?(ennemis, position), rodeurs?(defs) => Promise<{ rodeurs, surDemarrer, chaqueImage, surQuitter }>,
 *           hargeonOuvert?: boolean, entrerHargeon?(), foretOuverte?: boolean, foretFermee?: [textes], hakobeFerme?: [textes], entrerForet?(),
 *           secrets?, objectif?() => { lieu, texte } | null, quetes?() => { lieu, texte }[] }} options
 *   secrets : { id de monde.secrets: { invite, action(api) } }, seulement ceux que le joueur a le droit de trouver.
 *   objectif : le lieu où aller (étoile de la mini-carte), relu en continu.
 *   quetes : les lieux où une quête attend (« ? » de la mini-carte), relus en continu.
 *   rencontre : si elle est donnée, on tombe parfois sur des bandits en marchant (combat aléatoire).
 *   rodeurs : ennemis visibles (monde.rodeurs, convertis en coordonnées du monde) qui viennent vers nous.
 */
export async function creerSceneCarte(jeu, options) {
  const { monde, guilde } = options;
  const T = monde.textes;
  const versMonde = convertisseur(monde);
  const hasard = hasardGraine(42);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa8d4f0);
  scene.fog = new THREE.Fog(0xa8d4f0, 60, 140);
  scene.add(new THREE.HemisphereLight(0xd8ecff, 0x4a5a38, 1.2));
  const soleil = new THREE.DirectionalLight(0xfff0d0, 2.0);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -38, right: 38, top: 38, bottom: -34, near: 1, far: 120 });
  soleil.shadow.bias = -0.0008;
  scene.add(soleil, soleil.target);

  // Emprise du monde (toute la terre) et zone jouable.
  const terre = monde.terre.map(versMonde);
  const xs = terre.map((p) => p[0]);
  const zs = terre.map((p) => p[1]);
  const emprise = { x1: Math.min(...xs) - 20, x2: Math.max(...xs) + 20, z1: Math.min(...zs) - 20, z2: Math.max(...zs) + 30 };
  const [jx1, jz1] = versMonde([monde.jouable.x1, monde.jouable.y1]);
  const [jx2, jz2] = versMonde([monde.jouable.x2, monde.jouable.y2]);
  const bornes = { x1: jx1, x2: jx2, z1: jz1, z2: jz2 };

  const dessins = await chargerTextures(Object.fromEntries([...IMAGES_CARTE, 'panneau_bois', ...imagesVilles].map((nom) => [nom, adressesTextures[nom]])));

  // Lieux (en coordonnées du monde) : on garde leurs abords plats, libres de montagnes et d'arbres.
  const lieux = Object.fromEntries(
    monde.lieux.map((l) => [l.id, { ...l, pos: versMonde(l.position), arr: versMonde(l.arrivee ?? l.position) }]),
  );
  const portail = versMonde(monde.portail);
  const groupes = (liste) => liste.map((g) => {
    const [x, z] = versMonde([g.x, g.y]);
    return { x, z, r: g.r * monde.echelle };
  });
  reliefCalcule ??= creerRelief({
    terres: [monde.terre, ...(monde.iles ?? [])].map((t) => t.map(versMonde)),
    rivieres: monde.rivieres.map((r) => r.map(versMonde)),
    plats: [...Object.values(lieux).map((l) => ({ x: l.pos[0], z: l.pos[1], r: l.degagement ?? 8 })), { x: portail[0], z: portail[1], r: 3 }],
    etangs: Object.values(lieux).flatMap((l) => (villes[l.id]?.etangs ?? []).map(([x, z, r]) => ({ x: l.pos[0] + x, z: l.pos[1] + z, r }))),
    buttes: Object.values(lieux).flatMap((l) => (villes[l.id]?.buttes ?? []).map(([x, z, r, h]) => ({ x: l.pos[0] + x, z: l.pos[1] + z, r, h }))),
    montagnes: groupes(monde.montagnes),
    forets: groupes(monde.forets),
    emprise,
  });
  const relief = reliefCalcule;
  const uniformes = preparerCarte(relief);
  scene.add(construireSol(relief, dessins, uniformes));
  const eau = construireMer(dessins, uniformes);
  scene.add(eau.mer);
  // Routes : des courbes douces qui passent par les points de monde.json.
  const tracer = (r) => {
    const courbe = new THREE.CatmullRomCurve3(r.map(versMonde).map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    return courbe.getSpacedPoints(Math.ceil(courbe.getLength() / 0.6)).map((q) => [q.x, q.z]);
  };
  const traces = monde.routes.map(tracer);
  // Chemins dessinés : certains continuent en s'effaçant (monde.fondus). Les arbres et les montagnes, eux, sont semés
  // d'après `traces` : allonger un chemin ne déplace donc rien sur la carte.
  const chemins = [...traces];
  const longueursFondus = {};
  for (const { route, suite, longueur } of monde.fondus ?? []) {
    chemins[route] = [...traces[route], ...tracer([monde.routes[route].at(-1), ...suite]).slice(1)];
    longueursFondus[route] = longueur;
  }
  scene.add(construireRoutes(chemins, relief, dessins, hasard, longueursFondus));

  // Grille de ce qui est praticable (1 case = 0,5 unité) : terre ferme, hors montagnes et villes.
  const PAS = 0.5;
  const gx = Math.ceil((bornes.x2 - bornes.x1) / PAS);
  const gz = Math.ceil((bornes.z2 - bornes.z1) / PAS);
  const praticable = new Uint8Array(gx * gz);
  for (let j = 0; j < gz; j++) {
    for (let i = 0; i < gx; i++) {
      praticable[j * gx + i] = dansPolygone(bornes.x1 + (i + 0.5) * PAS, bornes.z1 + (j + 0.5) * PAS, terre) ? 1 : 0;
    }
  }
  const bloquerDisque = (x, z, r) => {
    for (let j = Math.floor((z - r - bornes.z1) / PAS); j <= Math.ceil((z + r - bornes.z1) / PAS); j++) {
      for (let i = Math.floor((x - r - bornes.x1) / PAS); i <= Math.ceil((x + r - bornes.x1) / PAS); i++) {
        if (i < 0 || j < 0 || i >= gx || j >= gz) continue;
        const cx = bornes.x1 + (i + 0.5) * PAS;
        const cz = bornes.z1 + (j + 0.5) * PAS;
        if (Math.hypot(cx - x, cz - z) < r) praticable[j * gx + i] = 0;
      }
    }
  };
  /** Rectangle infranchissable (un quai : on ne marche ni dessus ni dessous). */
  const bloquerRectangle = (x1, z1, x2, z2) => {
    for (let j = 0; j < gz; j++) {
      for (let i = 0; i < gx; i++) {
        const [x, z] = [bornes.x1 + (i + 0.5) * PAS, bornes.z1 + (j + 0.5) * PAS];
        if (x > x1 && x < x2 && z > z1 && z < z2) praticable[j * gx + i] = 0;
      }
    }
  };
  /** On entre dans une ville en touchant sa place : l'intérieur est fermé, un trajet au clic la contourne donc. */
  const bloquerPlace = (centre, ellipses) => {
    for (let j = 0; j < gz; j++) {
      for (let i = 0; i < gx; i++) {
        if (dansEllipses(bornes.x1 + (i + 0.5) * PAS, bornes.z1 + (j + 0.5) * PAS, centre, ellipses)) praticable[j * gx + i] = 0;
      }
    }
  };
  const libre = (x, z) => {
    const i = Math.floor((x - bornes.x1) / PAS);
    const j = Math.floor((z - bornes.z1) / PAS);
    return i >= 0 && j >= 0 && i < gx && j < gz && praticable[j * gx + i] === 1;
  };

  // Un lieu ou une route ajoutés après coup (monde.recents) ne changent pas le tirage au hasard : les montagnes et les
  // arbres que le joueur connaît restent où ils étaient, on enlève à la fin ceux qui gênent.
  const recents = { lieux: monde.recents?.lieux ?? [], routes: monde.recents?.routes ?? [] };
  const lieuxAnciens = Object.values(lieux).filter((l) => !recents.lieux.includes(l.id));
  const lieuxRecents = recents.lieux.map((id) => lieux[id]);
  const pointsRoutes = traces.filter((_, k) => !recents.routes.includes(k)).flat();
  const pointsRecents = recents.routes.flatMap((k) => traces[k]);
  // Les passages secrets : rien ne les signale, trois rochers parmi d'autres.
  const secrets = Object.entries(monde.secrets ?? {}).filter(([, s]) => s.position).map(([id, s]) => ({ id, ...s, pos: versMonde(s.position) }));
  const gene = (x, z, marge) =>
    secrets.some((s) => Math.hypot(x - s.pos[0], z - s.pos[1]) < 3 + marge) ||
    lieuxRecents.some((l) => Math.hypot(x - l.pos[0], z - l.pos[1]) < (l.degagement ?? 9) + marge) ||
    pointsRecents.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 1.8 + marge);
  const departsRodeurs = (monde.rodeurs ?? []).map((r) => versMonde(r.position));
  const reserve = (x, z, marge) =>
    lieuxAnciens.some((l) => Math.hypot(x - l.pos[0], z - l.pos[1]) < (l.degagement ?? 9) + marge) ||
    Math.hypot(x - portail[0], z - portail[1]) < 4 + marge ||
    pointsRoutes.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 1.8 + marge) ||
    departsRodeurs.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 1 + marge) ||
    !dansPolygone(x, z, terre);

  // Chaque dessin en volume est posé un peu enfoncé : sur une pente, aucun coin ne flotte.
  const places = {};
  const poser = (nom, x, z, l) => {
    const y = Math.min(relief.hauteur(x - l * 0.35, z), relief.hauteur(x, z), relief.hauteur(x + l * 0.35, z)) - 0.04 * l;
    (places[nom] ??= []).push({ x, y, z, l });
  };
  /** Points tirés au hasard dans un groupe (massif, bois) de monde.json. */
  const semer = (groupe, nombre, essaisMax, placer) => {
    const [cx, cz] = versMonde([groupe.x, groupe.y]);
    const rayon = groupe.r * monde.echelle;
    for (let k = 0, essais = 0; k < nombre && essais < essaisMax; essais++) {
      const a = hasard() * Math.PI * 2;
      const d = Math.sqrt(hasard()) * rayon;
      if (placer(cx + Math.cos(a) * d, cz + Math.sin(a) * d)) k++;
    }
  };

  // Montagnes : grands pics enneigés, crêtes, rochers au pied.
  const terreNue = praticable.slice();
  const sommets = [];
  for (const m of monde.montagnes) {
    semer(m, m.n, m.n * 12, (x, z) => {
      const r = 2.4 + hasard() * 2.4;
      // Les dessins se chevauchent un peu, sans se cacher.
      if (reserve(x, z, r) || relief.hauteur(x, z + r + 2) < 0.45 || sommets.some((s) => Math.hypot(x - s.x, (z - s.z) * 1.3) < (r + s.r) * 0.62)) return false;
      const nom = r > 3.5 ? (hasard() < 0.5 ? 'pic' : 'doublePic') : ['colline', 'rocher', 'doublePic'][Math.floor(hasard() * 3)];
      sommets.push({ x, z, r, nom });
      bloquerDisque(x, z, r * 0.85);
      return true;
    });
  }

  // Forêts (on peut y passer : ce sont des bois clairsemés), puis quelques arbres isolés dans les prairies.
  const arbres = [];
  const planter = (x, z, noms) => {
    if (reserve(x, z, 0.4) || !libre(x, z) || relief.hauteur(x, z) < 0.45 || arbres.some((a) => Math.hypot(x - a.x, z - a.z) < 1.5)) return false;
    const l = 2 + hasard() * 0.9;
    const nom = noms[Math.floor(hasard() * noms.length)];
    arbres.push({ x, z, l, nom });
    bloquerDisque(x, z, 0.45);
    return true;
  };
  monde.forets.forEach((f, k) => {
    const noms = k % 2 ? ['sapin', 'sapins', 'sapins', 'arbreSombre'] : ['arbreSombre', 'arbreSombre', 'arbreClair', 'sapin'];
    semer(f, f.n, f.n * 3, (x, z) => planter(x, z, noms));
  });
  const prairie = { x: (monde.jouable.x1 + monde.jouable.x2) / 2, y: (monde.jouable.y1 + monde.jouable.y2) / 2, r: monde.jouable.x2 - monde.jouable.x1 };
  semer(prairie, 170, 2600, (x, z) => planter(x, z, ['arbreClair', 'arbreClair', 'arbreSombre', 'sapin']));

  // Tout est tiré : on pose ce qui ne gêne pas les lieux récents.
  praticable.set(terreNue);
  const garder = (liste, marge) => liste.splice(0, liste.length, ...liste.filter((q) => !gene(q.x, q.z, marge(q))));
  garder(sommets, (s) => s.r);
  garder(arbres, () => 0.4);
  for (const { x, z, r, nom } of sommets) {
    poser(nom, x, z + r * 0.55, r * (nom === 'rocher' ? 1.5 : 2.3));
    bloquerDisque(x, z, r * 0.85);
  }
  for (const { x, z, l, nom } of arbres) {
    poser(nom, x, z + 0.1, nom === 'sapin' ? l * 0.8 : l);
    bloquerDisque(x, z, 0.45);
  }

  for (const { pos: [x, z], rochers } of secrets) {
    for (const [dx, dz, l] of rochers) {
      poser('rocher', x + dx, z + dz, l);
      bloquerDisque(x + dx, z + dz - 0.2, l * 0.42);
    }
  }

  /** Une ville découpée en bâtiments (villesCarte.json) : ses maisons, ses arbres et ce qu'on ne traverse pas. */
  const batir = (id) => {
    const [x, z] = lieux[id].pos;
    const plan = villes[id];
    const { groupe, maisons, lueurs } = construireVille(plan, dessins, uniformes, relief, [x, z]);
    scene.add(groupe);
    for (const m of maisons) bloquerDisque(m.x, m.z - 0.5, m.l * 0.4);
    bloquerPlace([x, z], plan.entree);
    for (const [x1, z1, x2, z2] of plan.pontons ?? []) bloquerRectangle(x + x1, z + z1, x + x2, z + z2);
    for (const [dx, dz, r] of plan.bloquer) bloquerDisque(x + dx, z + dz, r);
    for (const [nom, dx, dz, l] of plan.arbres) {
      poser(nom, x + dx, z + dz, l);
      bloquerDisque(x + dx, z + dz, 0.45);
    }
    return { groupe, lueurs };
  };

  const magnolia = lieux.magnolia;
  batir('magnolia');

  const hargeon = lieux.hargeon;
  const { groupe: port, lueurs: [lueur] } = batir('hargeon');
  const surPlaceHargeon = (pos) => dansEllipses(pos.x, pos.z, hargeon.pos, villes.hargeon.entree, 0.9);

  const shirotsume = lieux.shirotsume;
  batir('shirotsume');

  const anneau = construirePortail();
  anneau.groupe.position.set(portail[0], relief.hauteur(...portail), portail[1]);
  scene.add(anneau.groupe);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    poser('rocher', portail[0] + Math.cos(a) * 1.45, portail[1] + Math.sin(a) * 1.35, 0.95);
  }
  bloquerDisque(portail[0], portail[1], 0.9);

  /** Panneau de bois au bord d'un lieu. */
  const panneauBois = (x, z) => {
    const { width, height } = dessins.panneau_bois.image;
    const h = 1.7;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry((h * width) / height, h).translate(0, h / 2, 0),
      new THREE.MeshLambertMaterial({ map: dessins.panneau_bois, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }),
    );
    m.position.set(x, relief.hauteur(x, z) - 0.05, z);
    m.castShadow = true;
    scene.add(m);
    return m;
  };

  // L'entrée du bois : de grands arbres serrés et un panneau au bord du sentier.
  const foret = lieux.foret;
  const [fx, fz] = foret.pos;
  for (const [nom, dx, dz, l] of [['sapins', 0.2, -1.8, 4], ['arbreSombre', 2.6, -0.4, 4.2], ['sapins', 0.8, 2.2, 3.8], ['sapin', 3.4, 1.6, 3]]) {
    poser(nom, fx + dx, fz + dz, l);
    bloquerDisque(fx + dx, fz + dz, 0.8);
  }
  const entreeForet = panneauBois(fx - 1.7, fz - 1.4);

  // Le pied du mont Hakobe : les plus hauts pics du royaume, quelques sapins et un panneau.
  const hakobe = lieux.hakobe;
  const [mx, mz] = hakobe.pos;
  for (const [nom, dx, dz, l] of [['pic', 0.2, 0.2, 9.5], ['doublePic', -4, 1.2, 6.5], ['pic', 4, 1, 5.6], ['sapins', -2.6, 2.2, 2.4], ['sapin', 2.9, 2.2, 2]]) poser(nom, mx + dx, mz + dz, l);
  bloquerDisque(mx, mz - 1.2, 3.4);
  bloquerDisque(mx - 4, mz - 0.4, 2.2);
  bloquerDisque(mx + 4, mz - 0.4, 2);
  const piedHakobe = panneauBois(mx - 1.2, mz + 2.4);

  for (const [nom, liste] of Object.entries(places)) {
    const arbre = nom.startsWith('arbre') || nom.startsWith('sapin');
    const forme = formeVolume(nom, dessins, arbre ? { grille: 14, epaisseur: 0.28, penche: 0.35 } : { grille: 36, epaisseur: 0.22, penche: 0.4 });
    scene.add(planterVolumes(forme, matiereVolume(nom, dessins, uniformes, { vent: arbre }), liste));
  }

  // Héros.
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = options.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
  ]);
  const arr =
    typeof options.arrivee === 'object' ? [options.arrivee.x, options.arrivee.z] : (lieux[options.arrivee] ?? magnolia).arr;
  const depart = placeLibre(arr[0] + decalage[0], arr[1] + decalage[1], libre);

  // Ennemis visibles sur la carte (bandits…).
  const rodeurs = options.rodeurs
    ? await options.rodeurs((monde.rodeurs ?? []).map((r) => {
        const [x, z] = versMonde(r.position);
        return { ...r, x, z };
      }))
    : null;

  const nomVille = options.nomVille;
  // L'image de la mini-carte : le relief peint, avec les mêmes dessins que sur la carte.
  function peindreMiniCarte() {
    const toile = peindreRoyaume(relief, chemins, 2000);
    const ctx = toile.getContext('2d');
    const e = toile.width / (emprise.x2 - emprise.x1);
    const dessins2 = [
      ...arbres.map((a) => ({ ...a, l: a.l * 1.3 })),
      ...sommets.map((s) => ({ ...s, l: s.r * 2.6 })),
      { nom: 'pic', x: hakobe.pos[0], z: hakobe.pos[1], l: 12 },
      { nom: 'magnolia', x: magnolia.pos[0], z: magnolia.pos[1] + 5, l: 15 },
      { nom: 'hargeon', x: hargeon.pos[0], z: hargeon.pos[1] + 5, l: 13 },
      // Le manoir et deux maisons, en grand : la ville se reconnaît même en tout petit.
      { nom: 'shirotsume', x: shirotsume.pos[0], z: shirotsume.pos[1] + 0.5, l: 14 },
      { nom: cleBatiment(villes.shirotsume, 'grande'), x: shirotsume.pos[0] - 3.4, z: shirotsume.pos[1] + 5, l: 17 },
      { nom: cleBatiment(villes.shirotsume, 'basse'), x: shirotsume.pos[0] + 1.5, z: shirotsume.pos[1] + 5.1, l: 17 },
    ];
    for (const d of dessins2.sort((a, b) => a.z - b.z)) dessinerSur(ctx, dessins, d.nom, (d.x - emprise.x1) * e, (d.z - emprise.z1) * e, d.l * e);
    return toile;
  }
  // Mini-carte : tous les lieux de monde.json y sont, un nouveau lieu s'y ajoute donc tout seul.
  const miniCarte = creerMiniCarte({
    fond: peindreMiniCarte(),
    emprise,
    zone: bornes,
    lieux: Object.values(lieux).map((l) => ({ ...l, nom: l.nom ?? nomVille, x: l.pos[0], z: l.pos[1] })),
    objectif: options.objectif ?? (() => null),
    quetes: options.quetes ?? (() => []),
    // À 2 : l'ami, tant qu'il est sur la carte.
    ami: () => options.ami?.() ?? null,
    textes: T.miniCarte,
  });
  let temps = 0;
  // Combats aléatoires : on compte la distance parcourue (rien près des villes et du portail).
  const compteur = monde.rencontres && options.rencontre ? creerCompteurRencontres(monde.rencontres) : null;
  const pointsCalmes = [...Object.values(lieux).map((l) => l.pos), portail];
  let dernierePos = null;
  let apiCarte = null;
  if (import.meta.env?.DEV) window.__rencontres = compteur;
  function verifierRencontre(pos) {
    if (!compteur || !apiCarte) return;
    const avant = dernierePos;
    dernierePos = { x: pos.x, z: pos.z };
    if (!avant) return;
    const d = Math.hypot(pos.x - avant.x, pos.z - avant.z);
    if (d > 3) return; // téléportation, pas de la marche
    const calme = pointsCalmes.some(([x, z]) => Math.hypot(pos.x - x, pos.z - z) < monde.rencontres.loinDesLieux);
    const groupe = avancer(compteur, d, calme, Math.random);
    if (groupe) {
      const position = { x: pos.x, z: pos.z };
      apiCarte.partir(() => options.rencontre(groupe, position));
    }
  }
  return creerSceneExploration(jeu, {
    scene,
    carte: { zones: [], obstacles: [], libre, hauteurSol: relief.hauteur, hauteurMax: 6 },
    menu: options.menu,
    mettreAJourDecor: (dt, pos) => {
      temps += dt;
      uniformes.uTemps.value = temps;
      eau.suivre(pos.x, pos.z);
      lueur.material.opacity = 0.65 + Math.sin(temps * 2.5) * 0.35;
      anneau.lumiere.material.opacity = 0.6 + Math.sin(temps * 3) * 0.2;
      verifierRencontre(pos);
      soleil.position.set(pos.x + 26, 34, pos.z + 16);
      soleil.target.position.set(pos.x, 0, pos.z);
    },
    bornes,
    pasChemin: 1,
    limiteChemin: 40000,
    vitesse: 6,
    // Vue de haut, le joueur toujours au milieu de l'écran, même sur une colline ou au bord de la carte.
    decalageCamera: new THREE.Vector3(0, 20, 14),
    avanceCamera: 0,
    recentrage: 0,
    cameraCentree: true,
    flou: [0.5, 1.2],
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: depart, direction: 'bas' },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    rodeurs: rodeurs?.rodeurs,
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      rodeurs?.chaqueImage(api, dt, libre);
      miniCarte.chaqueImage(dt);
    },
    surQuitter: () => {
      jeu.rendu.renderer.shadowMap.enabled = false;
      synchro.surQuitter?.();
      rodeurs?.surQuitter();
    },
    surDemarrer: (api) => {
      apiCarte = api;
      // Ombres portées des montagnes, des arbres et des villes : seulement ici, les autres lieux sont réglés sans.
      jeu.rendu.renderer.shadowMap.enabled = true;
      synchro.surDemarrer?.(api);
      rodeurs?.surDemarrer(api);
      miniCarte.surDemarrer(api);
    },
    surTouche: (e) => miniCarte.surTouche(e),
    pnj: [],
    interactifs: [
      {
        x: hargeon.pos[0] + villes.hargeon.porte[0],
        z: hargeon.pos[1] + villes.hargeon.porte[1],
        portee: 5,
        invite: T.hargeon,
        objet: port,
        regard: 'bas',
        // Hargeon s'ouvre quand on a accepté la mission de l'imposteur.
        action: (api) =>
          options.hargeonOuvert
            ? api.partir(options.entrerHargeon)
            : api.ouvrirDialogue(T.hargeonTexte.map((texte) => ({ qui: T.hargeonQui, texte }))),
      },
      {
        x: foret.arr[0],
        z: foret.arr[1],
        portee: 2.6,
        invite: T.foret,
        objet: entreeForet,
        regard: 'droite',
        // Le bois s'ouvre quand on a accepté la chasse aux bandits.
        action: (api) =>
          options.foretOuverte ? api.partir(options.entrerForet) : api.ouvrirDialogue((options.foretFermee ?? T.foretTexte).map((texte) => ({ qui: T.foretQui, texte }))),
      },
      {
        x: hakobe.arr[0],
        z: hakobe.arr[1],
        portee: 2.6,
        invite: T.hakobe,
        objet: piedHakobe,
        regard: 'haut',
        // La montagne s'ouvre quand on a accepté l'avis de recherche.
        action: (api) =>
          options.hakobeOuvert ? api.partir(options.entrerHakobe) : api.ouvrirDialogue((options.hakobeFerme ?? T.hakobeTexte).map((texte) => ({ qui: T.hakobeQui, texte }))),
      },
      // Un passage secret ne s'offre qu'à qui sait qu'il existe, et seulement de tout près.
      ...secrets.filter((s) => options.secrets?.[s.id]).map(({ id, pos, portee }) => ({
        x: pos[0],
        z: pos[1],
        portee,
        invite: options.secrets[id].invite,
        regard: 'haut',
        action: options.secrets[id].action,
      })),
      {
        x: portail[0],
        z: portail[1] + 1.6,
        portee: 2.2,
        invite: T.portail,
        objet: anneau.groupe,
        regard: 'haut',
        action: (api) => api.partir(options.retourHub),
      },
    ],
    sorties: [
      {
        invite: T.entrerVille.replace('{nom}', nomVille),
        proche: (pos) => dansEllipses(pos.x, pos.z, magnolia.pos, villes.magnolia.entree, 1.9),
        franchie: (pos) => dansEllipses(pos.x, pos.z, magnolia.pos, villes.magnolia.entree, 0.9),
        action: options.entrerVille,
      },
      {
        invite: T.entrerVille.replace('{nom}', shirotsume.nom),
        proche: (pos) => dansEllipses(pos.x, pos.z, shirotsume.pos, villes.shirotsume.entree, 1.9),
        franchie: (pos) => dansEllipses(pos.x, pos.z, shirotsume.pos, villes.shirotsume.entree, 0.9),
        action: options.entrerShirotsume,
      },
      // L'invite vient de l'objet ci-dessus ; une fois la ville ouverte, toucher sa place suffit.
      ...(options.hargeonOuvert
        ? [{ invite: T.hargeon, proche: surPlaceHargeon, franchie: surPlaceHargeon, action: options.entrerHargeon }]
        : []),
    ],
    textes: { titre: monde.nom, aide: T.aide, parler: '{nom}', suivant: T.suivant },
  });
}
