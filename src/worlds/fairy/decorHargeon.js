/**
 * Décors de Hargeon, la ville portuaire : la ville (rue principale, place, restaurant) et le port
 * (quais, entrepôts, caisses, longue jetée et le bateau de Bora). Les bateaux sont bâtis dans navires.js. Après le combat sur le bateau,
 * le port reste intact : seule l'épave, qui fume, remplace le navire.
 *
 * Tout est dessiné en code, avec les briques de la ville de la guilde (decorVille.js).
 * Les noms et textes sont dans content/fairy/hargeon.json.
 */
import * as THREE from 'three';
import { calerAuMonde, filtrerDecor } from '../../engine/textures.js';
import { etalEnVolume, lampadaire, ombreDouce } from './volumesVille.js';
import { arbre } from '../../engine/decor.js';
import { creerLisiere } from './lisiere.js';
import { decouper } from './alentours.js';
import { alentoursHargeon, SOLS_HARGEON, VARIANTE } from './quartiersAlentour.js';
import { briques, reglerTexturesDecor } from './decorVille.js';
import { enRelief } from './relief.js';
import { amarre, barqueEnVolume, navire, sillage } from './navires.js';
import { bloque } from '../../engine/collisions.js';
import { PORTE_CABANE, QUARTIER, ZONE_QUARTIER, construireQuartierPecheurs } from './quartierPecheurs.js';

const { HAUT_STORE, maison, enseigneEnVolume, creerEffaceur, etal, banc, reverbere, fumees, texturePixel, textureSol, plat, ombres, boite, hasardGraine, image, panneau: panneauImage, vegetal, pigeons, herbeHaute, avancerTemps } =
  briques;

/**
 * Le style de Magnolia, en version port : les façades bleues du port (facade_port_a/b) quand elles
 * existent, sinon celles de Magnolia (surtout celle aux volets bleus), légèrement bleuies.
 */
function styleFacades(textures) {
  const port = ['facade_port_a', 'facade_port_b'].filter((nom) => textures[nom]);
  if (port.length) return { facades: port };
  return { facades: ['facade_maison_a', 'facade_maison_c', 'facade_maison_a', 'facade_maison_b'], teinteFacade: '#d4e2ff' };
}

/** Sol en image (pavés, herbe…) s'il existe, sinon la texture dessinée en code. */
function texSol(nom, defaut) {
  return image(nom) ?? defaut;
}

/** Points importants de la ville. */
export const POINTS_HARGEON = {
  arrivee: [0, 22], // en venant de la carte
  depuisPort: [0, -27],
  sortieCarte: 24.5, // au-delà de ce z, on retourne sur la carte
  sortiePort: -31, // en deçà, on va au port
  foule: { x: 0, z: -4 },
  restaurant: { x: 11.5, z: -15 },
  porteRestaurant: { x: 11.5, z: -10.6 },
  boutique: { x: -12, z: -2 },
  magie: { x: -13, z: -14 },
  porteMagie: { x: -13, z: -10.9 },
  banc: { x: -8.2, z: 6.9 }, // bancs devant la fontaine-ancre
};
export const BORNES_HARGEON = { x1: -24, x2: 24, z1: -33, z2: 26 };
// Toute la ville est praticable (herbe comprise) : seuls les maisons, les objets
// et le quai bloquent, pour éviter les murs invisibles.
const ZONES_HARGEON = [{ x1: -23.5, z1: -32, x2: 23.5, z2: 25.5 }];

/** Points importants du port. */
export const POINTS_PORT = {
  arrivee: [0, 26],
  sortieVille: 28.5,
  bateau: { x: 0, z: -84 },
  devantBateau: { x: 0, z: -72 },
  bora: { x: 0, z: -58 }, // après le naufrage, Bora attend au bout du quai
  cabane: PORTE_CABANE, // la cabane de pêcheurs, dans le quartier à l'est
};
export const BORNES_PORT = { x1: -21, x2: QUARTIER.x2 + 1, z1: -76, z2: 30 };
/** Demi-largeur des quais : resserrés à la demande d'Emmanuel (l'allée entre les entrepôts était trop large). */
const QUAI = 20;
const ZONES_PORT = [
  { x1: -QUAI + 1, z1: -40, x2: QUAI - 1, z2: 30 }, // les grands quais
  { x1: -3, z1: -76, x2: 3, z2: -39 }, // la jetée
  { x1: -19, z1: -52, x2: -10.5, z2: -39 }, // ponton ouest
  { x1: 10.5, z1: -52, x2: 19, z2: -39 }, // ponton est
  ZONE_QUARTIER, // le quartier des pêcheurs, à l'est
];
/** Les lampadaires du port : deux rangées bien alignées, de part et d'autre de l'allée. */
export const LAMPADAIRES_PORT = [24, 9, -6, -21, -36].flatMap((z) => [-8.5, 8.5].map((x) => ({ x, z })));

/** Coffres du port (ce qu'ils contiennent est dans content/fairy/hargeon.json). */
export const COFFRES_PORT = {
  coffre_entrepot: { x: -16, z: 8 },
  coffre_caisses: { x: 15.5, z: -6 },
  coffre_ponton_ouest: { x: -17.9, z: -50.8 },
  coffre_ponton_est: { x: 17.9, z: -50.8 },
  coffre_jetee: { x: 2, z: -66 },
};

function lumieres(scene, { nuit = false, taille = 30 } = {}) {
  // La nuit reste lisible : un bleu profond éclairé par la lune et les réverbères.
  const ciel = nuit ? 0x1c2448 : 0xa8d8f0;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 40, 100);
  scene.add(new THREE.HemisphereLight(nuit ? 0x9aa8e0 : 0xd8ecff, nuit ? 0x2a2a40 : 0x5a5048, nuit ? 1.35 : 1.2));
  const soleil = new THREE.DirectionalLight(nuit ? 0xb8c8ff : 0xfff0d0, nuit ? 1.2 : 2.1);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -taille, right: taille, top: taille, bottom: -taille, near: 1, far: 90 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);
  return soleil;
}

function sol(scene, tex, x1, z1, x2, z2, couleur = '#ffffff', y = 0) {
  calerAuMonde(tex, x1, z1, x2, z2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshLambertMaterial({ map: tex, color: couleur }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

function textureEau() {
  const hasard = hasardGraine(11);
  const tex = texturePixel(64, 64, (ctx, W, H) => {
    ctx.fillStyle = '#2f78a8';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = hasard() < 0.5 ? '#4b93c4' : '#9fd2f0';
      ctx.fillRect(Math.floor(hasard() * W), Math.floor(hasard() * H), 3 + Math.floor(hasard() * 5), 1);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function textureBois() {
  const hasard = hasardGraine(7);
  const tex = texturePixel(32, 32, (ctx, W, H) => {
    for (let y = 0; y < H; y += 4) {
      ctx.fillStyle = ['#8a5a34', '#7a4e2c', '#94643c'][Math.floor(hasard() * 3)];
      ctx.fillRect(0, y, W, 4);
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(0, y + 3, W, 1);
      ctx.fillRect(Math.floor(hasard() * W), y, 1, 3);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function mer(scene, x1, z1, x2, z2) {
  const tex = image('eau_canal') ?? textureEau();
  sol(scene, tex, x1, z1, x2, z2, '#ffffff', -0.35);
  return tex;
}

/** Objet du port en image (assets/textures/fairy/, planche d'objets de ChatGPT). */
function objetPort(nom, largeur) {
  const p = panneauImage(nom, largeur);
  if (!p) return null;
  // Une ombre douce au sol : l'image ne « flotte » plus.
  const g = new THREE.Group();
  g.add(ombreAuSol(largeur * 0.45), p);
  return g;
}

/** Tache d'ombre ronde posée au sol (sous les objets en image). */
let texOmbre = null;
function ombreAuSol(rayon) {
  texOmbre ??= (() => {
    const t = document.createElement('canvas');
    t.width = t.height = 64;
    const ctx = t.getContext('2d');
    const d = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    d.addColorStop(0, 'rgba(0,0,0,0.55)');
    d.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = d;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(t);
  })();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rayon * 2, rayon * 1.3), new THREE.MeshBasicMaterial({ map: texOmbre, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

/**
 * L'ancre couchée à plat sur les pavés (une ancre ne tient jamais debout toute seule) : l'image, épaisse et arrondie,
 * est posée sur le dos, avec une ombre à sa forme. Centrée sur l'origine, anneau vers le nord.
 */
function ancreCouchee(largeur) {
  const o = enRelief(TX.ancre, { largeur, profondeur: 0.18, bombe: 0.2, eclat: 0.12 });
  if (!o) return null;
  const { image } = TX.ancre;
  const hauteur = (largeur * image.height) / image.width;
  o.rotation.x = -Math.PI / 2;
  o.position.z = hauteur / 2;
  // Ombre floue : seule l'ombre portée du dessin est gardée, le dessin lui-même reste hors de la toile.
  const marge = 24;
  const t = document.createElement('canvas');
  t.width = image.width + marge * 2;
  t.height = image.height + marge * 2;
  const ctx = t.getContext('2d');
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = t.width;
  ctx.drawImage(image, marge - t.width, marge);
  const u = largeur / image.width;
  const ombre = new THREE.Mesh(
    new THREE.PlaneGeometry(t.width * u, t.height * u),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(t), transparent: true, depthWrite: false }),
  );
  ombre.rotation.x = -Math.PI / 2;
  ombre.position.y = 0.03;
  const g = new THREE.Group();
  g.add(ombre, o);
  return g;
}

/**
 * Morceau d'une image de décor (rectangle [x, y, l, h] en pixels), en texture répétable.
 * Sert à habiller de vrais volumes (caisses, tonneaux, panneaux) avec le pixel art de ChatGPT.
 */
const cacheMorceaux = new Map();
function morceau(textures, nom, [x, y, l, h]) {
  const cle = `${nom}|${x}|${y}|${l}|${h}`;
  if (cacheMorceaux.has(cle)) return cacheMorceaux.get(cle);
  const src = textures[nom]?.image;
  if (!src) return null;
  const t = document.createElement('canvas');
  t.width = l;
  t.height = h;
  t.getContext('2d').drawImage(src, x, y, l, h, 0, 0, l, h);
  const tex = new THREE.CanvasTexture(t);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  cacheMorceaux.set(cle, tex);
  return tex;
}

/** Matériau de volume habillé d'une image, avec relief (la texture sert aussi de carte de relief). */
function matImage(map, couleur = '#ffffff') {
  const mat = new THREE.MeshLambertMaterial({ map, color: couleur });
  const relief = map.clone();
  relief.colorSpace = THREE.NoColorSpace;
  relief.needsUpdate = true;
  mat.bumpMap = relief;
  mat.bumpScale = 2;
  return mat;
}

let TX = {};

/** Caisse en vrai volume (un cube habillé de l'image de la caisse), sinon en boîtes. */
function caisse(taille = 1, couleur = '#9a6a3c') {
  const tex = morceau(TX, 'caisse', [0, 0, 170, 192]);
  const teinte = couleur === '#9a6a3c' ? '#ffffff' : '#8a7a70';
  if (tex) {
    const g = new THREE.Group();
    const cube = (t, x, y, z, ry = 0) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(t, t, t), matImage(tex, teinte));
      c.position.set(x, y + t / 2, z);
      c.rotation.y = ry;
      g.add(c);
    };
    if (taille > 1.25) {
      // Une pile : deux caisses en bas, une en haut.
      const t = taille * 0.62;
      cube(t, -t * 0.52, 0, 0, 0.05);
      cube(t, t * 0.52, 0, 0.08, -0.06);
      cube(t * 0.9, 0.05, t, 0.02, 0.12);
    } else cube(taille, 0, 0, 0);
    return ombres(g);
  }
  const g = new THREE.Group();
  const c = boite(taille, taille, taille, couleur);
  c.position.y = taille / 2;
  const bande = boite(taille + 0.04, 0.12, taille + 0.04, '#5a3a22');
  bande.position.y = taille * 0.75;
  g.add(c, bande);
  return ombres(g);
}

/** Tonneau en vrai volume (bombé, habillé de l'image du tonneau), sinon en cylindres. */
function tonneau(hauteur = 1.25) {
  const tex = morceau(TX, 'tonneau', [30, 18, 80, 156]);
  const g = new THREE.Group();
  if (tex) {
    const r = hauteur * 0.36;
    const profil = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      profil.push(new THREE.Vector2(r * (0.84 + 0.16 * Math.sin(Math.PI * t)), t * hauteur));
    }
    const corps = new THREE.LatheGeometry(profil, 18);
    const map = tex.clone();
    map.repeat.set(4, 1);
    map.needsUpdate = true;
    const t = new THREE.Mesh(corps, matImage(map));
    const couvercle = new THREE.Mesh(new THREE.CircleGeometry(r * 0.84, 18), plat('#7a4e2c'));
    couvercle.rotation.x = -Math.PI / 2;
    couvercle.position.y = hauteur - 0.01;
    const cercle = new THREE.Mesh(new THREE.TorusGeometry(r * 0.84, 0.035, 4, 18), plat('#3a3a44'));
    cercle.rotation.x = Math.PI / 2;
    cercle.position.y = hauteur;
    g.add(t, couvercle, cercle);
    return ombres(g);
  }
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1, 10), plat('#8a5a34'));
  t.position.y = 0.5;
  for (const y of [0.2, 0.8]) {
    const cercle = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.07, 10), plat('#3a3a40'));
    cercle.position.y = y;
    g.add(cercle);
  }
  g.add(t);
  return ombres(g);
}

/** Bitte d'amarrage en fonte (volume), un cordage enroulé autour. */
function bitte() {
  const g = new THREE.Group();
  const profil = [
    [0.36, 0],
    [0.36, 0.08],
    [0.2, 0.12],
    [0.17, 0.5],
    [0.24, 0.62],
    [0.3, 0.7],
    [0.26, 0.78],
    [0, 0.8],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const fonte = new THREE.Mesh(new THREE.LatheGeometry(profil, 14), new THREE.MeshLambertMaterial({ color: '#6a6f7e' }));
  const corde = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.05, 6, 14), plat('#c09a5c'));
  corde.rotation.x = Math.PI / 2;
  corde.position.y = 0.3;
  const corde2 = corde.clone();
  corde2.position.y = 0.4;
  g.add(fonte, corde, corde2);
  return ombres(g);
}

/** Coffre fermé (ou ouvert : couvercle relevé). */
export function coffre() {
  const ferme = objetPort('coffre_ferme', 1.3);
  const ouvert = objetPort('coffre_ouvert', 1.2);
  if (ferme && ouvert) {
    const g = new THREE.Group();
    ouvert.visible = false;
    g.add(ferme, ouvert);
    g.userData.ouvrir = () => {
      ferme.visible = false;
      ouvert.visible = true;
    };
    return g;
  }
  const g = new THREE.Group();
  const corps = boite(1, 0.6, 0.7, '#8a4a24');
  corps.position.y = 0.3;
  const couvercle = new THREE.Group();
  const dessus = boite(1.02, 0.25, 0.72, '#9a5a2c');
  dessus.position.set(0, 0.12, 0.36);
  couvercle.add(dessus);
  couvercle.position.set(0, 0.6, -0.36);
  const serrure = boite(0.16, 0.2, 0.05, '#f0c850');
  serrure.position.set(0, 0.55, 0.37);
  const bandes = boite(1.04, 0.08, 0.74, '#f0c850');
  bandes.position.y = 0.45;
  g.add(corps, couvercle, serrure, bandes);
  g.userData.ouvrir = () => (couvercle.rotation.x = -1.2);
  return ombres(g);
}

/** Halo lumineux (sprite additif) autour d'une lanterne. */
let texHalo = null;
function halo(taille, couleur = 0xffc878) {
  texHalo ??= (() => {
    const t = document.createElement('canvas');
    t.width = t.height = 64;
    const ctx = t.getContext('2d');
    const d = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(255,255,255,0.9)');
    d.addColorStop(0.25, 'rgba(255,255,255,0.35)');
    d.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = d;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(t);
  })();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo, color: couleur, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(taille);
  return s;
}

/** Lampadaire de port en fonte (volume) : socle, fût, lanterne vitrée qui brille, et son halo. */
function lampadaireMarin() {
  const g = new THREE.Group();
  const tourne = lampadaire('lampadaire_port', TX.lampadaire_port, 1.22);
  if (tourne) {
    const lueur = halo(1.6);
    lueur.position.y = 2.98;
    g.add(tourne, lueur, ombreDouce(1.7, 1.2, 0.55));
    return g;
  }
  const fonte = new THREE.MeshLambertMaterial({ color: '#23262e' });
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.45, 8), fonte);
  socle.position.y = 0.22;
  const fut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.9, 8), fonte);
  fut.position.y = 1.85;
  const bague = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8), fonte);
  bague.position.y = 3.25;
  const verre = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.34), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(1.25) }));
  verre.position.y = 3.56;
  g.add(socle, fut, bague, verre);
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const montant = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), fonte);
    montant.position.set(x * 0.18, 3.56, z * 0.18);
    g.add(montant);
  }
  const chapeau = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.3, 4), fonte);
  chapeau.rotation.y = Math.PI / 4;
  chapeau.position.y = 3.94;
  const pointe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), fonte);
  pointe.position.y = 4.12;
  const lueur = halo(1.6);
  lueur.position.y = 3.56;
  g.add(chapeau, pointe, lueur);
  ombres(g);
  verre.castShadow = false;
  return g;
}

/**
 * Face avant du panneau : les planches avec l'emblème de la guilde peint dessus
 * (image `embleme_guilde`, tirée de la bannière de la guilde ; sans elle, planches nues).
 */
function facePanneau(planches) {
  const src = planches?.image;
  const embleme = TX.embleme_guilde?.image;
  if (!src || !embleme) return planches;
  const t = document.createElement('canvas');
  t.width = src.width;
  t.height = src.height;
  const ctx = t.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0);
  // Emblème à 80 % de la hauteur, centré, avec une ombre sombre comme de la peinture un peu usée.
  const h = Math.round(t.height * 0.8);
  const l = Math.round((embleme.width * h) / embleme.height);
  const x = Math.round((t.width - l) / 2);
  const y = Math.round((t.height - h) / 2);
  ctx.globalAlpha = 0.55;
  ctx.filter = 'brightness(0.2)';
  ctx.drawImage(embleme, x + 2, y + 2, l, h);
  ctx.filter = 'none';
  ctx.globalAlpha = 0.9;
  ctx.drawImage(embleme, x, y, l, h);
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(t);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Panneau de bois sur son poteau (volume habillé de l'image du panneau, emblème de la guilde devant). */
function panneauBois() {
  const tex = morceau(TX, 'panneau_bois', [6, 18, 178, 90]);
  const g = new THREE.Group();
  const bois = plat('#6b4426');
  const poteau = boite(0.16, 2, 0.16, '#6b4426');
  poteau.position.y = 1;
  const planche = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.86, 0.1), tex ? [bois, bois, bois, bois, matImage(facePanneau(tex)), matImage(tex)] : bois);
  planche.position.set(0, 1.65, 0.1);
  g.add(poteau, planche);
  return ombres(g);
}

/** Texture du ponton : rangées de planches tirées de l'image du panneau de bois, avec des joints sombres. */
function texturePonton() {
  // La vraie texture du ponton (planches cloutées, planche « textures_port ») si elle existe.
  if (TX.sol_ponton) {
    const tex = TX.sol_ponton.clone();
    filtrerDecor(tex);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }
  const src = TX.panneau_bois?.image;
  if (!src) return textureBois();
  const t = document.createElement('canvas');
  t.width = 256;
  t.height = 128;
  const ctx = t.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(0, 0, 256, 128);
  const hasard = hasardGraine(5);
  for (let y = 0; y < 128; y += 32) {
    let x = -Math.floor(hasard() * 120);
    while (x < 256) {
      const l = 90 + Math.floor(hasard() * 70);
      const sx = 12 + Math.floor(hasard() * (160 - Math.min(l, 150)));
      ctx.drawImage(src, sx, 24 + Math.floor(hasard() * 50), Math.min(l, 150), 30, x, y + 1, l - 2, 30);
      x += l;
    }
  }
  const tex = new THREE.CanvasTexture(t);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Où sont posés le navire (en image) et son épave : la cinématique du naufrage les y retrouve. */
export const NAVIRE_PORT = { intact: { x: 0, z: -80.4 }, epave: { x: 14, z: -64 } };
/** Hauteur de l'eau, sous les quais. */
const MER = -0.35;

/** Le grand bateau de Bora (ou son épave). Les textures sont celles du dernier décor construit. */
export function navireDeBora({ epave = false, nuit = false } = {}) {
  const g = new THREE.Group();
  // En volume, à partir de son dessin (navires.js) : la proue à gauche, la coque dans l'eau.
  const enVolume = navire(TX, { epave, nuit, largeur: epave ? 16 : 17 });
  if (enVolume) {
    enVolume.position.y = epave ? -1.05 : -1.8;
    g.add(enVolume);
    g.userData.image = true;
    return g;
  }
  const bois = new THREE.MeshLambertMaterial({ map: textureBois() });
  bois.map.repeat.set(4, 1);
  const coque = new THREE.Mesh(new THREE.BoxGeometry(7, 2.6, 18), bois);
  coque.position.y = 0.8;
  const proue = new THREE.Mesh(new THREE.ConeGeometry(3.5, 5, 4), bois);
  proue.rotation.x = -Math.PI / 2;
  proue.rotation.y = Math.PI / 4;
  proue.scale.set(1, 1, 0.55);
  proue.position.set(0, 0.8, -11.4);
  const pont = boite(6.6, 0.15, 17.6, '#c9a46a');
  pont.position.y = 2.1;
  const bord = boite(7.2, 0.5, 0.3, '#5a3a22');
  bord.position.set(0, 2.4, 8.9);
  g.add(coque, proue, pont, bord);
  if (!epave) {
    // Mâts, voiles violettes (les couleurs de Bora), lanternes de fête.
    for (const [z, h] of [
      [-4, 11],
      [4, 9],
    ]) {
      const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, h, 8), plat('#5a3a22'));
      mat.position.set(0, 2 + h / 2, z);
      const voile = new THREE.Mesh(new THREE.PlaneGeometry(5.5, h * 0.55), new THREE.MeshLambertMaterial({ color: '#7a3fb0', side: THREE.DoubleSide }));
      voile.position.set(0, 2 + h * 0.6, z + 0.25);
      g.add(mat, voile);
    }
    for (let k = 0; k < 8; k++) {
      const lanterne = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff7ad0 : 0xffd060 }));
      lanterne.position.set(k % 2 ? 3.2 : -3.2, 3.2, -7 + k * 2);
      g.add(lanterne);
    }
    const cabine = boite(4, 2.2, 4, '#6a3a5a');
    cabine.position.set(0, 3.2, 6);
    g.add(cabine);
  } else {
    // Épave : coque penchée, mât cassé, planches.
    g.rotation.z = 0.25;
    g.rotation.x = -0.08;
    const tronçon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 4, 8), plat('#3a2a1a'));
    tronçon.position.set(0, 4, -2);
    tronçon.rotation.z = 0.7;
    g.add(tronçon);
  }
  return ombres(g);
}

/**
 * Pose les bateaux d'un lieu sur l'eau, chacun avec son écume, et les fait tanguer.
 * places : [{ type: 'navire'|'peche'|'barque', x, z, cap?, largeur?, ... }] ; cap : rotation (0 = proue vers l'ouest).
 */
function flotte(scene, places, nuit) {
  const bateaux = [];
  for (const { type, x, z, cap = 0, dessin = 'barque_bleue', ...o } of places) {
    const grand = type === 'navire';
    const largeur = o.largeur ?? (grand ? 15 : type === 'peche' ? 7 : 3);
    const b = grand ? navire(TX, { ...o, largeur, nuit }) : barqueEnVolume(TX, dessin, { largeur, peche: type === 'peche', nuit });
    if (!b) continue;
    const g = new THREE.Group();
    g.add(b);
    // La coque trempe dans l'eau ; l'écume, elle, reste à plat.
    b.position.y = MER - largeur * (grand ? 0.085 : 0.05);
    const ecume = sillage(largeur * (grand ? 0.7 : 0.86), b.userData.demiLargeur * 1.8, nuit);
    if (grand) ecume.position.x = largeur * 0.05;
    if (b.userData.versDroite) ecume.rotation.y = Math.PI;
    ecume.position.y = MER;
    g.add(ecume);
    g.position.set(x, 0, z);
    g.rotation.y = cap;
    scene.add(g);
    bateaux.push({ b, y: b.position.y, phase: x * 1.7 + z, ampleur: grand ? 0.012 : type === 'peche' ? 0.025 : 0.05 });
  }
  return {
    mettreAJour(temps) {
      for (const { b, y, phase, ampleur } of bateaux) {
        b.position.y = y + Math.sin(temps * 1.4 + phase) * 0.05;
        b.rotation.z = Math.sin(temps * 1.1 + phase) * ampleur;
        b.rotation.x = Math.sin(temps * 0.8 + phase * 2) * ampleur;
      }
    },
  };
}

/** Le ciel de nuit au loin derrière la mer : le haut du tableau de combat du port, prolongé en miroir sur les côtés. */
function cielDeNuit(scene) {
  const img = TX.fond_port_nuit?.image;
  if (!img) return;
  const horizon = 0.44; // plus bas, c'est la mer du tableau
  const map = new THREE.Texture(img);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.wrapS = THREE.MirroredRepeatWrapping;
  map.repeat.set(3, horizon);
  map.offset.set(-1, 1 - horizon);
  map.needsUpdate = true;
  const l = 124;
  const h = (l * horizon * img.height) / img.width;
  const ciel = new THREE.Mesh(new THREE.PlaneGeometry(l * 3, h), new THREE.MeshBasicMaterial({ map, fog: false }));
  ciel.position.set(4, h / 2 - 0.4, -128);
  scene.add(ciel);
}

function phare(nuit = false) {
  const g = new THREE.Group();
  // Tourné d'après son dessin, sur un îlot de pierre, avec un halo sur la lanterne ; sinon en volumes simples.
  const img = lampadaire('phare', TX.phare, 5);
  if (img) {
    const h = (5 * TX.phare.image.height) / TX.phare.image.width;
    const lueur = halo(3.5);
    lueur.position.set(0, h * 0.76, 2);
    const pierre = image('sol_paves', 5, 0.5);
    const ilot = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.7, 1.2, 14), pierre ? matImage(pierre, '#b9b4ac') : plat('#8f8a80'));
    ilot.position.y = -0.55;
    const ecume = sillage(7.4, 7.4, nuit);
    ecume.position.y = MER;
    g.add(ilot, ecume, img, lueur);
    g.userData.lueur = lueur;
    return g;
  }
  const tour = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 9, 10), plat('#f2efe8'));
  tour.position.y = 4.5;
  const bande = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 1.4, 10), plat('#c8342c'));
  bande.position.y = 5.5;
  const feu = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffd050, emissiveIntensity: 1.6 }));
  feu.position.y = 9.6;
  const toit = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.4, 8), plat('#c8342c'));
  toit.position.y = 10.9;
  g.add(tour, bande, feu, toit);
  g.userData.feu = feu;
  return ombres(g);
}

/**
 * Bord de quai : un mur de pierre (image bord_canal) qui descend du sol jusque dans l'eau,
 * sans rebord qui dépasse (on passe à plat du quai aux pontons).
 */
function bordure(scene, carte, x1, z1, x2, z2) {
  const l = x2 - x1;
  const tex = image('bord_canal', l / 1.5, 0.5);
  const mat = tex ? matImage(tex) : plat('#8f8a80');
  const b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.75, z2 - z1), mat);
  b.position.set((x1 + x2) / 2, -0.37, (z1 + z2) / 2);
  b.receiveShadow = true;
  scene.add(b);
}

/** Place d'une maison posée en (x, z), pour l'effaceur (voir creerEffaceur dans decorVille.js). */
const emprise = (m, x, z) => ({ x1: x - m.largeurX / 2, x2: x + m.largeurX / 2, z1: z - m.profondeurZ / 2, z2: z + m.profondeurZ / 2, hauteur: m.hauteur });

/**
 * Ornements des maisons du port (voir ornerMur dans decorVille.js) : de vrais tonneaux devant
 * ceux peints sur les façades, une lanterne et quelques caisses près des portes.
 */
function ornementsPort(placer, { tonneaux, porte, face }) {
  // Devant la porte, seulement les deux tonneaux peints à côté d'elle ; ailleurs, un pan sur deux.
  const choisis = porte ? tonneaux.slice(0, 2) : tonneaux.filter((t, k) => k % 2 === 0);
  for (const t of choisis) placer(tonneau(1.15), t.u, 0, 0.5);
  if (!porte) return;
  const droite = porte.droite[1];
  const gauche = porte.gauche[0];
  // Lanterne murale à côté de la porte.
  const lanterne = new THREE.Group();
  const verre = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(1.2) }));
  const chapeau = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 4), plat('#23262e'));
  chapeau.rotation.y = Math.PI / 4;
  chapeau.position.y = 0.25;
  const potence = boite(0.06, 0.06, 0.32, '#23262e');
  potence.position.set(0, 0.32, -0.16);
  lanterne.add(verre, chapeau, potence, halo(1, 0xffc070));
  placer(lanterne, droite + 0.35, porte.haut - 0.2, 0.3);
  // Pas de tonneaux peints (façade de bois) : un tonneau et une caisse de part et d'autre de la porte.
  if (!tonneaux.length && face === 'avant') {
    placer(tonneau(1.1), gauche - 0.55, 0, 0.55);
    placer(caisse(0.8), droite + 0.75, 0, 0.6);
  }
}

/**
 * La ville de Hargeon.
 * @returns {{ carte, restaurant, foule, mettreAJour(dt, joueur) }}
 */
export function construireHargeon(scene, { textes, textures = {}, nuit = false }) {
  reglerTexturesDecor(textures);
  TX = textures;
  const soleil = lumieres(scene, { nuit, taille: 28 });
  const carte = { zones: ZONES_HARGEON, obstacles: [] };
  const P = POINTS_HARGEON;
  const cheminees = [];
  const effaceur = creerEffaceur();

  const poser = (objet, x, z, y = 0) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };
  const style = styleFacades(textures);
  // avec : ce qui s'efface en même temps que la maison (enseigne).
  const poserMaison = (def, x, z, avec = []) => {
    const m = maison({ ...style, ornements: ornementsPort, ...def });
    poser(m.objet, x, z);
    m.objet.updateMatrixWorld(true);
    if (m.objet.userData.cheminee) cheminees.push(m.objet.localToWorld(m.objet.userData.cheminee.clone()));
    // Un peu plus large que les murs : tonneaux, jardinières et marches dépassent.
    carte.obstacles.push({ x1: x - m.largeurX / 2 - 0.6, z1: z - m.profondeurZ / 2 - 0.6, x2: x + m.largeurX / 2 + 0.6, z2: z + m.profondeurZ / 2 + 0.6 });
    effaceur.ajouter([m.objet, ...avec], emprise(m, x, z));
    return m;
  };

  // Sols : herbe, pavés de la ville, quai de pierre, mer au nord.
  const paves = (graine) => texSol('sol_paves', textureSol('pave', 64, graine));
  const teintePave = (c) => (image('sol_paves') ? '#ffffff' : c);
  const alentour = SOLS_HARGEON[VARIANTE];
  for (const r of decouper({ x1: -80, z1: -34, x2: 80, z2: 60 }, alentour?.trous ?? [])) sol(scene, texSol('sol_herbe', textureSol('herbe', 64, 5)), r.x1, r.z1, r.x2, r.z2);
  for (const r of alentour?.paves ?? []) sol(scene, paves(3), r.x1, r.z1, r.x2, r.z2, '#ffffff', 0.008);
  sol(scene, paves(3), -5, -32, 5, 30, teintePave('#efe6d8'), 0.01);
  // Ces dalles se recouvrent : chacune a sa hauteur, sinon le sol tremble quand la caméra bouge.
  sol(scene, paves(4), -18, -10, 18, 7, teintePave('#efe6d8'), 0.0115);
  sol(scene, paves(6), 5, -13, 18, -7, teintePave('#efe6d8'), 0.013);
  sol(scene, paves(8), alentour ? -25.2 : -26, -34, alentour ? 25.2 : 26, -24.5, teintePave('#d8d4cc'), 0.0145);
  const eau = mer(scene, -80, -90, 80, -34);
  bordure(scene, carte, -26, -34.4, 26, -33.8);

  // Maisons le long de la grand-rue (toits bleus et ocre de bord de mer).
  const toits = ['#4f6a8f', '#b4523a', '#4f6a8f', '#c0663f'];
  let graine = 40;
  // (16,8 et 10 : les deux toits se touchent, sinon on voit le pignon dans la fente)
  for (const z of [16.8, 10]) {
    poserMaison({ l: 6, p: 5, etages: 2, face: 'est', graine: graine++, toit: toits[graine % 4] }, -8, z);
    poserMaison({ l: 6, p: 5, etages: 2, face: 'ouest', graine: graine++, toit: toits[graine % 4] }, 8, z);
  }
  poserMaison({ l: 6.5, p: 5, etages: 2, face: 'sud', graine: graine++, toit: toits[graine % 4] }, -21, -14);
  graine++;
  // Le magasin de magie (Magie & Esprits) : toit violet et enseigne.
  const panneauMagie = enseigneEnVolume('magie');
  const magie = poserMaison({ l: 6.5, p: 5, etages: 2, face: 'sud', graine: 91, couleur: '#e4dcf0', toit: '#5a3a9a', etalage: 'vitrine_potions', rayures: ['#6b46b4', '#efe6f4'] }, P.magie.x, P.magie.z, [panneauMagie]);
  panneauMagie.position.set(P.magie.x, 2.85, P.magie.z + 2.6);
  scene.add(panneauMagie);
  poserMaison({ l: 6, p: 5, etages: 3, face: 'est', graine: graine++, toit: '#4f6a8f' }, -8, -20);
  poserMaison({ l: 6, p: 5, etages: 2, face: 'ouest', graine: graine++, toit: '#b4523a' }, 8, -21);
  for (const x of [-21, 21]) poserMaison({ l: 6, p: 5, etages: 2, face: 'nord', graine: graine++ }, x, 12);
  poserMaison({ l: 7, p: 5, etages: 2, face: 'nord', graine: graine++, toit: '#c0663f' }, 13, 12);
  poserMaison({ l: 7, p: 5, etages: 2, face: 'nord', graine: graine++, toit: '#4f6a8f' }, -13, 12);

  // Le restaurant : grande maison à enseigne, terrasse.
  const panneau = enseigneEnVolume('restaurant');
  const resto = poserMaison({ l: 8, p: 6, etages: 2, face: 'sud', graine: 77, couleur: '#f3d9b1', toit: '#a8452f', rayures: ['#2f5fb8', '#f1ead8'] }, P.restaurant.x, P.restaurant.z, [panneau]);
  panneau.position.set(P.restaurant.x, HAUT_STORE, P.restaurant.z + 3.1);
  scene.add(panneau);
  for (const dx of [-3, 3]) {
    // En image (table_parasol_rouge / _bleu) si elle existe, sinon en volumes.
    const enImage = panneauImage(dx < 0 ? 'table_parasol_rouge' : 'table_parasol_bleu', 2.6) ?? panneauImage('table_parasol', 2.6);
    if (enImage) {
      poser(enImage, P.restaurant.x + dx, -9.6);
      carte.obstacles.push({ x: P.restaurant.x + dx, z: -9.6, r: 0.7 });
      continue;
    }
    const table = new THREE.Group();
    const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 10), plat('#f4efe2'));
    plateau.position.y = 0.8;
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), plat('#3a3a40'));
    pied.position.y = 0.4;
    const parasol = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.6, 8), plat(dx < 0 ? '#c8342c' : '#3f6f8f'));
    parasol.position.y = 2.3;
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), plat('#5a3a22'));
    mat.position.y = 1.2;
    table.add(plateau, pied, parasol, mat);
    poser(ombres(table), P.restaurant.x + dx, -9.6);
    carte.obstacles.push({ x: P.restaurant.x + dx, z: -9.6, r: 0.7 });
  }

  // Place : fontaine-ancre, étal du marchand d'équipement, bancs, réverbères.
  const ancre = new THREE.Group();
  const pierres = image('bord_canal', 4, 0.4);
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, 0.6, 16), pierres ? matImage(pierres) : plat('#b8b2a6'));
  socle.position.y = 0.3;
  const tige = boite(0.35, 2.6, 0.35, '#3a3a48');
  tige.position.y = 1.9;
  const barre = boite(1.6, 0.3, 0.3, '#3a3a48');
  barre.position.y = 2.9;
  const bras = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 6, 12, Math.PI), plat('#3a3a48'));
  bras.rotation.z = Math.PI;
  bras.position.y = 1.2;
  // L'ancre en image (planche d'objets du port) sur son socle, sinon en volumes.
  const ancreImage = panneauImage('ancre', 2.6);
  if (ancreImage) {
    ancreImage.position.y = 0.6;
    ancre.add(socle, ancreImage);
  } else ancre.add(socle, tige, barre, bras);
  poser(ombres(ancre), -6, 3.5);
  carte.obstacles.push({ x: -6, z: 3.5, r: 2.1 });

  const boutique = etalEnVolume('etal_armes', TX.etal_armes, 3.6) ?? etal('#3f6f8f', '#f4efe2', ['#f0c850', '#c8342c', '#9fe3ff', '#7a3fb0']);
  poser(boutique, P.boutique.x, P.boutique.z - 1.2);
  carte.obstacles.push({ x1: P.boutique.x - 1.7, z1: P.boutique.z - 2, x2: P.boutique.x + 1.7, z2: P.boutique.z - 0.4 });
  // Deux bancs devant la fontaine-ancre (pas de banc isolé au milieu de la rue).
  for (const [x, z] of [
    [P.banc.x, P.banc.z],
    [P.banc.x + 4.4, P.banc.z],
  ]) {
    poser(panneauImage('banc', 2) ?? banc(), x, z);
    carte.obstacles.push({ x1: x - 0.95, z1: z - 0.35, x2: x + 0.95, z2: z + 0.3 });
  }
  for (const [x, z] of [
    [-5, 20],
    [5, 14],
    [-5, -16],
    [5, -24],
    [16, -6],
    [-16, -6],
  ]) {
    poser(lampadaireMarin(), x, z);
    carte.obstacles.push({ x, z, r: 0.2 });
    if (nuit) {
      const lampe = new THREE.PointLight(0xffd8a0, 14, 11, 1.6);
      lampe.position.set(x, 3, z);
      scene.add(lampe);
    }
  }
  // Quai : caisses, tonneaux, barques sur l'eau, mouettes… et le phare au loin.
  for (const [x, z, t] of [
    [-20, -27, 1.5],
    [-18.2, -27.4, 1.05],
    [18, -27, 1.15],
    [21, -28.5, 1.5],
  ]) {
    poser(caisse(t), x, z);
    carte.obstacles.push({ x, z, r: t * 0.75 });
  }
  for (const [x, z] of [
    [-15, -28],
    [14.6, -28.4],
  ]) {
    poser(tonneau(), x, z);
    carte.obstacles.push({ x, z, r: 0.45 });
  }
  // Au mouillage devant le quai : deux voiliers, un bateau de pêche, et des barques.
  const bateaux = flotte(
    scene,
    [
      { type: 'navire', peinture: 'marchand', x: -14, z: -38.6, largeur: 15 },
      { type: 'navire', peinture: 'goelette', x: 17, z: -48, largeur: 14 },
      { type: 'peche', x: 12, z: -37.4, largeur: 7.5 },
      { type: 'barque', dessin: 'barque_rames', x: 2.4, z: -39, largeur: 3.6 },
      { type: 'barque', x: 20.5, z: -37.2, largeur: 3 },
    ],
    nuit,
  );
  // Les amarres, du bord du quai aux bateaux.
  for (const [x, cible] of [
    [-21, [-17.9, 1.35, -38]],
    [-8.4, [-9, 1.6, -36.6]],
    [8.6, [9.4, 0.9, -37]],
    [15.4, [15, 0.6, -36.4]],
  ]) {
    poser(bitte(), x, -33.2);
    carte.obstacles.push({ x, z: -33.2, r: 0.4 });
    scene.add(amarre([x, 0.4, -33.2], cible, 0.25));
  }
  const tour = phare(nuit);
  poser(tour, 30, -48);
  for (const [x, z] of [
    [-20, 22],
    [20, 22],
    ...(alentour ? [] : [[-24, 4], [24, -2]]),
  ]) {
    const nom = x < 0 ? 'saule_pleureur' : 'cerisier';
    const a = vegetal(nom, 4.4) ?? arbre?.(1.2);
    if (a) {
      poser(a, x, z);
      carte.obstacles.push({ x, z, r: 0.6 });
    }
  }
  // Buissons au pied des maisons et pigeons sur la place.
  for (const [x, z, nom, l] of [
    [-4.4, 12.6, 'buisson_rond', 1.4],
    [4.4, 8.4, 'buisson_fleuri', 2],
    [-4.4, -18.6, 'buisson_baies', 2],
    [4.4, -18, 'buisson_rond', 1.4],
    [-17.2, 6.2, 'buisson_fleuri', 2],
    [17.2, 6.2, 'buisson_rond', 1.4],
  ]) {
    const b = vegetal(nom, l);
    if (!b) continue;
    poser(b, x, z);
    carte.obstacles.push({ x, z, r: 0.55 });
  }
  const pigeonsPlace = pigeons(7, [2.5, 1], 2);
  scene.add(pigeonsPlace.objet);

  // L'herbe déborde sur les pavés, au lieu de s'arrêter en ligne droite.
  if (image('sol_herbe') && image('sol_paves')) {
    const { voile, touffes } = creerLisiere({
      zone: { x1: -30, z1: -34, x2: 30, z2: 34 },
      sols: [...[[-5, -32, 5, 30], [-18, -10, 18, 7], [5, -13, 18, -7], [-26, -34, 26, -24.5]].map(([x1, z1, x2, z2]) => ({ x1, z1, x2, z2 })), ...(alentour?.paves ?? [])],
      neutres: alentour?.trous ?? [],
      herbe: image('sol_herbe'),
      paves: image('sol_paves'),
    });
    scene.add(voile, herbeHaute({ points: touffes, exclure: carte.obstacles, taille: 0.3, graine: 23 }));
  }

  if (alentour) {
    const st = styleFacades(textures);
    const modeles = [[2, 0, '#b4523a'], [3, 1, '#4f6a8f'], [2, 1, '#b4523a'], [3, 0, '#4f6a8f'], [2, 0, '#4f6a8f'], [3, 1, '#b4523a']].map(([etages, facade, toit], i) => maison({ ...st, ornements: ornementsPort, l: 6.5, p: 5, etages, face: 'sud', graine: facade + 2 * (i + 20), toit }).objet);
    alentoursHargeon(scene, {
      modeles, reverbere: lampadaireMarin, vegetal,
      barque: () => barqueEnVolume(TX, 'barque_bleue', { largeur: 3 }),
      matiere: (nom, rx, ry) => matImage(image(nom, rx, ry)),
      pierre: (l, h, teinte) => { const m = briques.matPierre(l, h, teinte); m.color.set(teinte).lerp(new THREE.Color('#ffffff'), 0.5); return m; },
      sol: (nom, r, y) => sol(scene, image(nom), r.x1, r.z1, r.x2, r.z2, '#ffffff', y),
      eau: (r) => matImage(calerAuMonde(image('eau_canal'), r.x1, r.z1, r.x2, r.z2, 5)),
    }, VARIANTE);
  }

  // Herbe haute en volume sur les pelouses (pas sur les pavés, ni sous les maisons et les objets).
  const marge = (r) => ({ x1: r[0] - 0.3, z1: r[1] - 0.3, x2: r[2] + 0.3, z2: r[3] + 0.3 });
  scene.add(
    herbeHaute({
      zone: { x1: -40, z1: -24.5, x2: 40, z2: 40 },
      exclure: [
        marge([-5, -32, 5, 30]),
        marge([-18, -10, 18, 7]),
        marge([5, -13, 18, -7]),
        ...(alentour ? [...alentour.paves, { x1: -80, x2: -25, z1: -40, z2: 60 }, { x1: 25, x2: 80, z1: -40, z2: 60 }] : []),
        { x: P.magie.x, z: P.magie.z + 3, r: 1.2 },
        ...carte.obstacles.map((o) => ('r' in o ? { x: o.x, z: o.z, r: o.r + 0.4 } : o)),
      ],
      densite: 3,
    }),
  );

  const fumee = fumees(cheminees);
  scene.add(fumee.objet);

  let temps = 0;
  return {
    carte,
    restaurant: resto.objet,
    magie: magie.objet,
    boutique,
    ancre,
    mettreAJour(dt, joueur, camera) {
      temps += dt;
      effaceur.mettreAJour(dt, joueur, camera);
      avancerTemps(dt);
      pigeonsPlace.mettreAJour(dt, joueur);
      eau.offset.set((temps * 0.02) % 1, (temps * 0.01) % 1);
      bateaux.mettreAJour(temps);
      if (tour.userData.feu) tour.userData.feu.material.emissiveIntensity = 1.4 + Math.sin(temps * 2.5) * 0.7;
      tour.userData.lueur?.scale.setScalar(3.3 + Math.sin(temps * 2.5) * 0.4);
      fumee.mettreAJour(dt);
      if (joueur) {
        soleil.position.set(joueur.x + 14, 30, joueur.z + 12);
        soleil.target.position.set(joueur.x, 0, joueur.z);
      }
    },
  };
}

/**
 * Le port de Hargeon.
 * @param ruines  après le combat sur le bateau : l'épave fumante à la place du navire, rien d'autre ne change.
 * @returns {{ carte, bateau, coffres: Record<id, objet>, mettreAJour(dt, joueur) }}
 */
export function construirePortHargeon(scene, { textes, textures = {}, ruines = false, nuit = false }) {
  reglerTexturesDecor(textures);
  TX = textures;
  const soleil = lumieres(scene, { nuit, taille: 32 });
  const carte = { zones: ZONES_PORT, obstacles: [] };
  const P = POINTS_PORT;
  const hasard = hasardGraine(21);
  const effaceur = creerEffaceur();
  const poser = (objet, x, z, y = 0) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };

  // Sols : quais de pierre, pontons et jetée en bois, la mer autour.
  const eau = mer(scene, -120, -140, 120, 60);
  if (nuit) cielDeNuit(scene);
  const quai = image('sol_paves');
  sol(scene, quai ?? textureSol('pave', 64, 12), -QUAI, -41, QUAI, 32, quai ? '#ffffff' : '#d8d4cc', 0.01);
  // Pontons : un plateau de planches épais (pas une simple feuille posée sur l'eau).
  for (const [x1, z1, x2, z2] of [
    [-3.2, -77, 3.2, -41],
    [-20, -53, -10, -41],
    [10, -53, 20, -41],
  ]) {
    const tex = texturePonton();
    // Avec la vraie texture, une tuile couvre toute la largeur de la jetée (les clous tombent sur les bords).
    if (TX.sol_ponton) tex.repeat.set((x2 - x1) / 6.4, (z2 - z1) / 6.4);
    else tex.repeat.set((x2 - x1) / 4, (z2 - z1) / 2);
    const dessus = matImage(tex);
    const flanc = plat('#4a3020');
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, 0.3, z2 - z1), [flanc, flanc, dessus, flanc, flanc, flanc]);
    plateau.position.set((x1 + x2) / 2, -0.13, (z1 + z2) / 2);
    plateau.receiveShadow = true;
    scene.add(plateau);
  }
  // Piliers de la jetée.
  for (let z = -76; z <= -42; z += 4) {
    for (const x of [-3, 3]) {
      const pilier = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.4, 6), plat('#4a3020'));
      poser(pilier, x, z, -0.5);
    }
  }
  // Bord du quai (mur de pierre dans l'eau, entre les pontons).
  bordure(scene, carte, -10, -41.3, -3.2, -40.9);
  bordure(scene, carte, 3.2, -41.3, 10, -40.9);
  // (à l'est, le bord s'interrompt : le quai continue jusqu'au quartier des pêcheurs)
  for (const [x, z1, z2] of [[-QUAI, -41, 32], [QUAI, -41, QUARTIER.z1], [QUAI, QUARTIER.z2, 32]]) bordure(scene, carte, x - 0.2, z1, x + 0.2, z2); // prettier-ignore

  // Entrepôts sur les côtés.
  let graine = 120;
  for (const [x, z, face] of [
    [-17, 18, 'est'],
    [-17, 2, 'est'],
    [-17, -16, 'est'],
    [17, 16, 'ouest'],
    [17, -14, 'ouest'],
  ]) {
    const m = maison({ ...styleFacades(textures), ornements: ornementsPort, l: 9, p: 7, etages: 2, face, graine: graine++, colombages: false, couleur: '#c9b79a', toit: '#4f6a8f', cheminee: false });
    poser(m.objet, x, z);
    effaceur.ajouter([m.objet], emprise(m, x, z));
    // Un peu plus large que les murs : tonneaux, jardinières et marches dépassent.
    carte.obstacles.push({ x1: x - m.largeurX / 2 - 0.6, z1: z - m.profondeurZ / 2 - 0.6, x2: x + m.largeurX / 2 + 0.6, z2: z + m.profondeurZ / 2 + 0.6 });
  }
  const panneau = enseigneEnVolume('port', 4.5);
  panneau.position.set(0, 2.45, 28.5);
  scene.add(panneau);
  // La traverse qui le porte, d'un poteau à l'autre.
  poser(boite(5, 0.2, 0.16, '#5a3a22'), 0, 28.42, 3.25);
  for (const x of [-2.4, 2.4]) {
    const poteau = boite(0.2, 3.5, 0.2, '#5a3a22');
    poser(poteau, x, 28.5);
    poteau.position.y = 1.75;
  }

  // Caisses et tonneaux (des allées pour slalomer entre les faux mages).
  const tas = [
    // le long des entrepôts et des lampadaires
    [-10.9, 21.5], [-10.7, 13.6], [-11.2, 6.2], [-10.6, -2.2], [-11.2, -3.8], [-10.8, -12], [-13.6, -26], [-13.1, -30.7], [-14, -31.4],
    [11, 20.5], [10.8, 12.4], [11.3, 5.6], [14.4, 3.8], [13.4, 2.9], [10.9, -9.8], [11.1, -18.6], [12.6, -26], [14.4, -33], [13, -32.4],
    [-14, 27], [14, 27],
    // quelques-uns dans l'allée, pour slalomer entre les faux mages
    [-5, 14.5], [5.4, 17], [5.8, 3], [-5.8, -9.5], [5.6, -13], [-5.4, -26], [5.8, -29],
  ];
  for (const [x, z] of tas) {
    const t = 1.0 + hasard() * 0.75;
    const c = caisse(t, '#9a6a3c');
    c.rotation.y = (hasard() - 0.5) * 0.5;
    poser(c, x, z);
    carte.obstacles.push({ x, z, r: t > 1.25 ? t * 0.85 : t * 0.72 });
  }
  for (const { x, z } of LAMPADAIRES_PORT) {
    poser(lampadaireMarin(), x, z);
    carte.obstacles.push({ x, z, r: 0.2 });
    if (nuit) {
      const lampe = new THREE.PointLight(0xffd8a0, 14, 11, 1.6);
      lampe.position.set(x, 3, z);
      scene.add(lampe);
    }
  }
  for (let k = 0; k < 22; k++) {
    const x = (hasard() < 0.5 ? -1 : 1) * (6 + hasard() * 9);
    const z = 24 - hasard() * 58;
    // Ni dans un entrepôt, ni contre une caisse ou un lampadaire.
    if (bloque(x + 0.4, z, carte, 1.7)) continue;
    poser(tonneau(), x, z);
    // Souvent un deuxième tonneau à côté.
    if (hasard() < 0.5) poser(tonneau(1.1), x + 0.95, z + 0.2);
    carte.obstacles.push({ x: x + 0.4, z, r: 0.95 });
  }

  const quartier = construireQuartierPecheurs(scene, carte, {
    textures, maison, styleFacades, ornementsPort, enseigneEnVolume, sol, bordure, image, matImage, plat, texturePonton, objetPort, tonneau, caisse, bitte, lampadaireMarin, emprise, effaceur, nuit, morceau: (nom, rect) => morceau(textures, nom, rect),
  }); // prettier-ignore

  // Le long du quai : bittes d'amarrage, cordages, filets, casiers, bouée, caisse de poissons.
  for (const [x, z] of [
    [-4.6, -40.2],
    [4.6, -40.2],
    [-9.2, -40.2],
    [9.2, -40.2],
  ]) {
    poser(bitte(), x, z);
    carte.obstacles.push({ x, z, r: 0.4 });
  }
  poser(panneauBois(), 2.5, -40.1);
  carte.obstacles.push({ x: 2.5, z: -40.1, r: 0.3 });
  for (const [nom, largeur, x, z, r] of [
    ['cordage', 1.3, -5.8, -39.5, 0.5],
    ['caisse_poissons', 1.4, 6, -39.2, 0.6],
    ['caisse_poissons', 1.3, -16, -36, 0.6],
    ['casier', 1.5, -7.6, -39.1, 0.6],
    ['casier', 1.4, 16.6, -36.5, 0.6],
    ['filet', 2.4, 7.8, -38.9, 0.7],
    ['bouee', 1.1, 18.2, -24, 0.4],
    ['cordage', 1.3, -17.6, 25, 0.5],
    ['casier', 1.5, 17.6, 23.4, 0.6],
  ]) {
    const o = objetPort(nom, largeur);
    if (!o) continue;
    poser(o, x, z);
    carte.obstacles.push({ x, z, r });
  }

  // L'ancre, couchée en travers du quai : un cercle pour les bras, un pour le jas et l'anneau.
  const ancre = ancreCouchee(2.2);
  if (ancre) {
    poser(ancre, -17.4, -28.6).rotation.y = -1.05;
    carte.obstacles.push({ x: -17.9, z: -28.3, r: 0.85 }, { x: -16.7, z: -29, r: 0.65 });
  }

  // Coffres.
  const coffres = {};
  for (const [id, p] of Object.entries(COFFRES_PORT)) {
    const c = coffre();
    poser(c, p.x, p.z);
    coffres[id] = c;
    carte.obstacles.push({ x: p.x, z: p.z, r: 0.55 });
  }

  // Le bateau au bout de la jetée (ou son épave, échouée près du quai).
  const bateauBora = navireDeBora({ epave: ruines, nuit });
  if (bateauBora.userData.image) {
    // Le navire en image est amarré de côté au bout de la jetée ; l'épave échoue près du quai.
    const place = ruines ? NAVIRE_PORT.epave : NAVIRE_PORT.intact;
    poser(bateauBora, place.x, place.z);
  } else if (ruines) {
    poser(bateauBora, 14, -62, -0.6);
    bateauBora.rotation.y = 0.8;
  } else poser(bateauBora, P.bateau.x, P.bateau.z);
  carte.obstacles.push({ x1: -4, z1: -96, x2: 4, z2: -74.5 });
  const ecumeBora = sillage(ruines ? 11.4 : 12, ruines ? 4.7 : 4.9, nuit);
  const placeBora = ruines ? NAVIRE_PORT.epave : NAVIRE_PORT.intact;
  poser(ecumeBora, placeBora.x + (ruines ? 1.4 : 0.9), placeBora.z, MER);
  // La passerelle, du bout de la jetée au pont du navire.
  let passerelle = null;
  if (!ruines) {
    passerelle = new THREE.Group();
    const planche = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 2.6), matImage(texturePonton(), '#ffe2b8'));
    passerelle.add(planche);
    for (const z of [-0.95, -0.32, 0.32, 0.95]) {
      const tasseau = boite(1.5, 0.08, 0.1, '#5a3a22');
      tasseau.position.set(0, 0.1, z);
      passerelle.add(tasseau);
    }
    // Deux mains courantes en corde sur leurs piquets.
    for (const x of [-0.66, 0.66]) {
      for (const z of [-1.15, 1.15]) {
        const piquet = boite(0.1, 0.8, 0.1, '#8a5a34');
        piquet.position.set(x, 0.4, z);
        passerelle.add(piquet);
      }
      passerelle.add(amarre([x, 0.76, 1.15], [x, 0.76, -1.15], 0.12));
    }
    poser(passerelle, 0, -77.1, 0.55).rotation.x = 0.42;
  }
  // Les autres bateaux du port : à quai, le long des pontons et derrière les entrepôts.
  const bateaux = flotte(
    scene,
    [
      { type: 'navire', peinture: 'marchand', x: -14, z: -57.4, largeur: 15 },
      ...quartier.barques,
      { type: 'navire', peinture: 'goelette', x: 25.5, z: -26, largeur: 14, cap: -Math.PI / 2, vent: 1.2 },
      { type: 'navire', peinture: 'cotre', x: -31, z: -80, largeur: 14 },
      { type: 'peche', x: -6.6, z: -44, largeur: 6.4 },
      { type: 'peche', x: 22.6, z: -46, largeur: 7.5, cap: -Math.PI / 2 },
      { type: 'peche', x: -22.6, z: -31, largeur: 7, cap: -Math.PI / 2 },
      { type: 'barque', dessin: 'barque_rames', x: 6.6, z: -43.8, largeur: 3.8 },
    ],
    nuit,
  );
  scene.add(amarre([-4.6, 0.4, -40.2], [-4.3, 0.7, -43], 0.2), amarre([-9.2, 0.4, -40.2], [-9.1, 1, -43.6], 0.2), amarre([4.6, 0.4, -40.2], [5, 0.3, -43.6], 0.2));
  const tour = phare(nuit);
  poser(tour, -32, -60);

  // Après le naufrage, seule l'épave fume : le reste du port est intact (ni flammes, ni débris).
  const fumeeEpave = ruines ? fumees([new THREE.Vector3(14, 2, -62)]) : null;
  if (fumeeEpave) scene.add(fumeeEpave.objet);

  let temps = 0;
  return {
    carte,
    bateau: bateauBora,
    /** Ce qui tient au navire amarré : la cinématique du naufrage l'emporte avec lui. */
    amarrage: [ecumeBora, passerelle].filter(Boolean),
    coffres,
    cabane: quartier.cabane,
    mettreAJour(dt, joueur, camera) {
      temps += dt;
      effaceur.mettreAJour(dt, joueur, camera);
      eau.offset.set((temps * 0.02) % 1, (temps * 0.01) % 1);
      if (!ruines) bateauBora.rotation.z = Math.sin(temps * 0.9) * 0.02;
      if (tour.userData.feu) tour.userData.feu.material.emissiveIntensity = 1.4 + Math.sin(temps * 2.5) * 0.7;
      tour.userData.lueur?.scale.setScalar(3.3 + Math.sin(temps * 2.5) * 0.4);
      bateaux.mettreAJour(temps);
      fumeeEpave?.mettreAJour(dt);
      if (joueur) {
        soleil.position.set(joueur.x + 14, 30, joueur.z + 12);
        soleil.target.position.set(joueur.x, 0, joueur.z);
      }
    },
  };
}

/**
 * Les objets de décor du port (caisses, tonneaux, objets en image, halos…), pour d'autres lieux
 * (intérieurs de Hargeon) : règle les textures puis renvoie les fabriques.
 */
export function objetsDecor(textures) {
  reglerTexturesDecor(textures);
  TX = textures;
  return {
    caisse,
    tonneau,
    objetPort,
    halo,
    ombreAuSol,
    bitte,
    image,
    panneau: panneauImage,
    matImage,
    morceau: (nom, rect) => morceau(TX, nom, rect),
  };
}
