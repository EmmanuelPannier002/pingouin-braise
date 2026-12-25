/**
 * Intérieurs de Hargeon :
 *  - le Goéland Doré (restaurant et taverne) : la scène du repas avec Lucy (étape « rencontre »),
 *    puis une taverne où le tavernier soigne l'équipe ;
 *  - le magasin de magie « Magie & Esprits » : un vendeur de pins, une vendeuse de clés.
 *
 * Une pièce : sol en parquet, trois murs (celui du sud, côté caméra, est ouvert), la porte au sud.
 * Les textes et les personnages sont dans content/fairy/hargeon.json.
 */
import { etalEnVolume } from './volumesVille.js';
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { boite, particulesFlottantes, textureInterieur } from '../../engine/decor.js';
import { ASSISE_PIXELS, feuilleAssise, MAINS } from '../../engine/assis.js';
import { creerSceneExploration } from '../../engine/exploration.js';
import { feuilleExploration, feuilleExplorationAffaiblie } from './sprites.js';
import { objetsDecor } from './decorHargeon.js';
import { tablee, vaisselle } from './vaisselle.js';

export const SALLE = { x1: -7, x2: 7, z1: -6, z2: 6 };
/** La taverne est plus grande que les autres pièces. */
const SALLE_TAVERNE = { x1: -9.5, x2: 9.5, z1: -7, z2: 6 };
export const HAUTEUR = 5;
const BOIS = '#6b4226';
const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';
/** Au-delà de ce z, on sort par la porte. */
const SORTIE = 6.4;

/** Points de la scène du repas (la table est dans le coin ouest de la salle). */
export const POINTS_REPAS = {
  table: { x: -4.3, z: 1.4 },
  natsu: [-5.8, 1.2],
  happy: [-5.6, 2.1],
  lucy: [-2.8, 1.4],
  // La nuit, la vieille dame entre réveiller Natsu et Happy endormis à table.
  vieille: [-3.4, 3.4],
};

/** Les tables rondes de la taverne : leur centre. Les clients (hargeon.json, taverne.clients) s'y assoient. */
export const TABLES_TAVERNE = [
  { x: -7.4, z: -1.4 },
  { x: 2.3, z: 0 },
  { x: 6.9, z: 1.2 },
  { x: -5.8, z: 4.6 },
  { x: 4, z: 4.1 },
];
const RAYON_TABLE = 0.75;
/** Côtés d'une table : où est le siège, et où regarde celui qui s'y assoit. */
export const COTES_TABLE = {
  nord: { dx: 0, dz: -1.05, direction: 'bas' },
  sud: { dx: 0, dz: 1.05, direction: 'haut' },
  ouest: { dx: -1.15, dz: 0, direction: 'droite' },
  est: { dx: 1.15, dz: 0, direction: 'gauche' },
};

/** Le couvert de chaque côté d'une table ronde : où vont l'assiette et la chope (sans cacher les clients). */
const COUVERTS = {
  nord: { plat: [0, -0.42], chope: [0.36, -0.34] },
  sud: { plat: [0, 0.4], chope: [-0.36, 0.3] },
  ouest: { plat: [-0.42, 0.08], chope: [-0.15, 0.38] },
  est: { plat: [0.42, 0.08], chope: [0.15, 0.38] },
};

/** Un client de la taverne ({ table, cote }) → un PNJ assis à sa place. */
export function asseoirClient(client, tables = TABLES_TAVERNE) {
  const t = tables[client.table];
  const c = COTES_TABLE[client.cote];
  return { ...client, assis: true, fixe: true, position: [t.x + c.dx, t.z + c.dz], direction: c.direction };
}

const plat = (couleur) => new THREE.MeshLambertMaterial({ color: couleur });

export function materiauTexture(type, repetX, repetY, teinte = '#ffffff') {
  // `type` peut être une texture image (planche « textures_port ») : on la répète en gros pixels.
  if (type?.isTexture) {
    const tex = type.clone();
    filtrerDecor(tex);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repetX, repetY);
    tex.needsUpdate = true;
    return new THREE.MeshLambertMaterial({ map: tex, color: teinte });
  }
  const tex = textureInterieur(type);
  tex.repeat.set(repetX, repetY);
  return new THREE.MeshLambertMaterial({ map: tex, color: teinte });
}

/** Sol, murs (nord, ouest, est), lumières chaudes ; renvoie la carte de collisions. */
/**
 * `murImage` / `solImage` : textures images du mur et du sol (sinon les textures dessinées en code) ;
 * une tuile image couvre `tuile` unités.
 */
export function piece(scene, { mur = 'brique', teinteMur = '#ffffff', ambiance = 0xffe2b8, nuit = false, salle = SALLE, murImage = null, solImage = null, teinteSol = '#ffffff', tuile = 2.5, jour = null, ouest = true }) {
  const SALLE = salle;
  scene.background = new THREE.Color(0x140e0a);
  const l = SALLE.x2 - SALLE.x1;
  const p = SALLE.z2 - SALLE.z1;
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(l, p + 2), solImage ? materiauTexture(solImage, l / tuile, (p + 2) / tuile, teinteSol) : materiauTexture('parquet', l / 2, (p + 2) / 2));
  sol.rotation.x = -Math.PI / 2;
  sol.position.set(0, 0, (SALLE.z1 + SALLE.z2) / 2 + 1);
  sol.receiveShadow = true;
  scene.add(sol);
  const motif = murImage ?? mur;
  const pas = murImage ? tuile : 2;
  if (murImage) teinteMur = '#ffffff';
  const murNord = new THREE.Mesh(new THREE.PlaneGeometry(l, HAUTEUR), materiauTexture(motif, l / pas, HAUTEUR / pas, teinteMur));
  murNord.position.set((SALLE.x1 + SALLE.x2) / 2, HAUTEUR / 2, SALLE.z1);
  const murOuest = new THREE.Mesh(new THREE.PlaneGeometry(p + 2, HAUTEUR), materiauTexture(motif, (p + 2) / pas, HAUTEUR / pas, teinteMur));
  murOuest.rotation.y = Math.PI / 2;
  murOuest.position.set(SALLE.x1, HAUTEUR / 2, (SALLE.z1 + SALLE.z2) / 2 + 1);
  const murEst = murOuest.clone();
  murEst.rotation.y = -Math.PI / 2;
  murEst.position.x = SALLE.x2;
  // Bas des murs en lambris.
  const lambris = materiauTexture(jour?.lambris ?? 'lambris', l / 2, 0.6);
  const bas = new THREE.Mesh(new THREE.PlaneGeometry(l, 1.2), lambris);
  bas.position.set(0, 0.6, SALLE.z1 + 0.01);
  scene.add(murNord, murEst, bas);
  if (ouest) scene.add(murOuest); // sinon le lieu pose sa propre cloison, avec une porte
  // Seuil de la porte, au sud.
  const seuil = boite(2.2, 0.06, 0.8, BOIS_SOMBRE);
  seuil.position.set(0, 0.03, SALLE.z2 + 0.4);
  scene.add(seuil);

  // Le plein jour (`jour: { ciel, sol, force, lampes }`) : la lumière vient du dehors, les lampes ne font qu'un appoint.
  // La nuit : lumière bleutée, lampes plus faibles.
  scene.add(new THREE.HemisphereLight(jour?.ciel ?? (nuit ? 0x9aa4d8 : ambiance), jour?.sol ?? 0x3a2a20, jour?.force ?? (nuit ? 1.0 : 1.1)));
  const lampe = new THREE.PointLight(0xffc880, jour?.lampes ?? (nuit ? 10 : 16), 16, 1.4);
  lampe.position.set(0, 4.2, -1);
  lampe.castShadow = !jour;
  scene.add(lampe);
  const lampe2 = new THREE.PointLight(0xffc880, (jour?.lampes ?? 16) / 2, 12, 1.6);
  lampe2.position.set(0, 3.5, 4);
  scene.add(lampe2);

  return {
    zones: [{ x1: SALLE.x1 + 0.5, z1: SALLE.z1 + 0.6, x2: SALLE.x2 - 0.5, z2: SALLE.z2 + 1.2 }],
    obstacles: [],
    salle: SALLE,
  };
}

export function poser(scene, objet, x, z, y = 0) {
  objet.position.set(x, y, z);
  scene.add(objet);
  return objet;
}

/** Morceaux de l'image « table_ronde » (x, y, largeur, hauteur) qui habillent la table et les tabourets en volume. */
const BOIS_TABLE_RONDE = {
  dessus: [60, 63, 100, 13],
  tranche: [95, 88, 70, 8],
  pied: [104, 104, 26, 28],
};

/** Matière d'un morceau de la table (couleur unie si l'image manque). */
function matiereTable(o, nom, couleur, repetX = 1, repetY = 1) {
  const tex = o.morceau('table_ronde', BOIS_TABLE_RONDE[nom]);
  if (!tex) return plat(couleur);
  const t = tex.clone();
  t.repeat.set(repetX, repetY);
  t.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map: t });
}

/** Cylindre : matière du tour, matière du dessus. */
function rondin(haut, bas, hauteur, tour, dessus, y) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(haut, bas, hauteur, 20), [tour, dessus, dessus]);
  m.position.y = y;
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Tabouret en volume, à la hauteur des personnages assis. */
export function tabouret(o) {
  const g = new THREE.Group();
  const h = ASSISE_PIXELS / 32;
  g.add(rondin(0.28, 0.27, 0.09, matiereTable(o, 'tranche', BOIS, 2), matiereTable(o, 'dessus', BOIS_CLAIR, 0.5, 1), h - 0.045));
  const bois = matiereTable(o, 'pied', BOIS_SOMBRE, 0.3, 0.5);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pied = new THREE.Mesh(new THREE.BoxGeometry(0.08, h - 0.06, 0.08), bois);
    pied.position.set(sx * 0.15, (h - 0.06) / 2, sz * 0.15);
    g.add(pied);
  }
  return g;
}

/** Hauteur du dessus des tables rondes. */
const PLATEAU = 0.765;

/** Où va la chope d'un client selon son image (2 lève, 3 boit), par rapport au centre du plateau ; null : sur la table. */
export function chopeEnMain(cote, image) {
  const { dx, dz, direction } = COTES_TABLE[cote];
  const pose = MAINS[direction === 'bas' ? 'face' : 'profil'][image];
  if (!pose || direction === 'haut') return null;
  const sens = direction === 'droite' ? -1 : 1;
  const [px, py] = pose.chope;
  // Juste devant le personnage ; 64 px = la case, 32 px = 1 unité.
  return { x: dx + (sens * (px - 32)) / 32, y: (64 - py) / 32 - PLATEAU, z: dz + 0.05, penche: -sens * pose.penche };
}

/** La chope suit la main de son client : de la table à sa bouche, puis retour. */
function animerChope(c, image, dt) {
  const but = chopeEnMain(c.cote, image);
  const k = 1 - Math.exp(-dt * 16);
  c.tenue += ((but ? 1 : 0) - c.tenue) * k;
  c.objet.position.lerp(but ?? c.repos, k);
  c.objet.rotation.z += ((but?.penche ?? 0) - c.objet.rotation.z) * k;
  c.objet.userData.redresser(c.tenue);
}

/** Table ronde en volume (on voit les clients derrière), avec le plat et la chope de chaque client. */
export function tableRonde(o, textures, clients) {
  const g = new THREE.Group();
  const dessus = matiereTable(o, 'dessus', BOIS_CLAIR, 1, 3);
  const tranche = matiereTable(o, 'tranche', BOIS, 5);
  const pied = matiereTable(o, 'pied', BOIS_SOMBRE, 2);
  g.add(rondin(RAYON_TABLE, RAYON_TABLE - 0.03, 0.12, tranche, dessus, 0.7));
  g.add(rondin(0.14, 0.17, 0.6, pied, pied, 0.35), rondin(0.34, 0.4, 0.1, tranche, dessus, 0.05));
  const ombre = o.ombreAuSol(1);
  ombre.position.y = 0.02;
  g.add(ombre);
  const couverts = tablee(
    textures,
    clients.map(({ cote, plat }) => [plat, ...COUVERTS[cote].plat]),
  );
  couverts.position.y = PLATEAU;
  // Les chopes à part : chaque client assis prend la sienne pour boire. L'anse est de son côté.
  g.userData.chopes = [];
  for (const { id, cote } of clients) {
    const objet = vaisselle(textures, 'chope_biere', { miroir: cote === 'ouest' });
    if (!objet) continue;
    const [x, z] = COUVERTS[cote].chope;
    objet.position.set(x, 0, z);
    couverts.add(objet);
    g.userData.chopes.push({ id, cote, objet, repos: objet.position.clone(), tenue: 0 });
  }
  g.add(couverts);
  return g;
}

/**
 * Comptoir le long du mur du fond, avec ses étagères de bouteilles.
 * `o` : fabriques d'objets (objetsDecor) pour habiller le comptoir de vraies planches ; `murZ` : z du mur.
 */
export function comptoir(scene, carte, x, largeur, couleurs, o = null, murZ = SALLE.z1, etageres = true) {
  const z = murZ + 1.4;
  const planches = o?.morceau('panneau_bois', [6, 20, 176, 86]);
  let c;
  if (planches) {
    const tex = planches.clone();
    tex.repeat.set(largeur / 1.6, 1);
    tex.needsUpdate = true;
    const face = o.matImage(tex);
    const bord = plat(BOIS);
    c = new THREE.Mesh(new THREE.BoxGeometry(largeur, 1.1, 0.8), [bord, bord, bord, bord, face, bord]);
  } else c = boite(largeur, 1.1, 0.8, BOIS);
  poser(scene, c, x, z, 0.55);
  const dessus = boite(largeur + 0.2, 0.08, 0.95, BOIS_CLAIR);
  poser(scene, dessus, x, z, 1.12);
  carte.obstacles.push({ x1: x - largeur / 2, z1: z - 0.5, x2: x + largeur / 2, z2: z + 0.45 });
  if (!etageres) return;
  for (const y of [1.8, 2.7]) {
    const etagere = boite(largeur, 0.08, 0.4, BOIS_SOMBRE);
    poser(scene, etagere, x, murZ + 0.25, y);
    for (let k = 0; k < Math.floor(largeur / 0.45); k++) {
      const objet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 8), plat(couleurs[k % couleurs.length]));
      poser(scene, objet, x - largeur / 2 + 0.3 + k * 0.45, murZ + 0.25, y + 0.2);
    }
  }
}

/** Lanterne murale (volume) qui brille, avec son halo et sa lumière. */
export function lanterneMurale(scene, o, x, y, z, { lumiere = true } = {}) {
  const g = new THREE.Group();
  const fonte = plat('#2a2420');
  const bras = boite(0.08, 0.08, 0.4, '#2a2420');
  bras.position.set(0, 0.3, -0.2);
  const verre = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(1.3) }));
  const chapeau = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.2, 4), fonte);
  chapeau.rotation.y = Math.PI / 4;
  chapeau.position.y = 0.27;
  g.add(bras, verre, chapeau);
  if (o) {
    const h = o.halo(1.3, 0xffb860);
    g.add(h);
  }
  if (lumiere) {
    const l = new THREE.PointLight(0xffb060, 4, 6, 1.6);
    g.add(l);
  }
  poser(scene, g, x, z, y);
  return g;
}

/**
 * Tapis tissé, dessiné en code (32 px par unité, comme les personnages) : bordure à losanges entre deux liserés,
 * médaillon à gradins au centre, écoinçons, semis de fleurs, et le grain des fils par-dessus.
 * `couleur` : le fond ; `bord` : la bordure ; `fil` : les liserés ; `accent` : le cœur des motifs.
 */
export function tapis(l, p, couleur, bord, { fil = '#c99a4e', accent = '#2f4a5c' } = {}) {
  const t = document.createElement('canvas');
  const L = (t.width = Math.round(l * 32));
  const H = (t.height = Math.round(p * 32));
  const ctx = t.getContext('2d', { willReadFrequently: true });
  const rect = (c, k) => {
    ctx.fillStyle = c;
    ctx.fillRect(k, k, L - 2 * k, H - 2 * k);
  };
  /** Losange à gradins (marches de 2 px), comme sur un vrai tissage. */
  const losange = (cx, cy, rx, ry, c) => {
    ctx.fillStyle = c;
    for (let y = -ry; y < ry; y += 2) {
      const demi = Math.round((rx * (1 - Math.abs(y + 1) / ry)) / 2) * 2;
      if (demi > 0) ctx.fillRect(cx - demi, cy + y, demi * 2, 2);
    }
  };
  const [cx, cy] = [Math.round(L / 2), Math.round(H / 2)];
  // La bordure, entre deux liserés.
  rect(bord, 0);
  rect(fil, 2);
  rect(bord, 3);
  rect(fil, 13);
  rect(bord, 14);
  rect(couleur, 16);
  // Ses losanges, à intervalles réguliers : ils tombent juste dans les coins.
  const frise = (long, poser) => {
    const n = Math.round((long - 16) / 12);
    for (let k = 0; k <= n; k++) poser(8 + Math.round((k * (long - 16)) / n), k % 2);
  };
  const motif = (x, y, pair) => {
    losange(x, y, 4, 4, pair ? fil : couleur);
    losange(x, y, 2, 2, pair ? accent : fil);
  };
  frise(L, (x, pair) => [8, H - 8].forEach((y) => motif(x, y, pair)));
  frise(H, (y, pair) => y > 10 && y < H - 10 && [8, L - 8].forEach((x) => motif(x, y, pair)));
  // Semis de petites fleurs sur le fond.
  for (let y = 24, r = 0; y < H - 20; y += 9, r++) {
    for (let x = 24 + (r % 2) * 8; x < L - 20; x += 16) {
      ctx.fillStyle = bord;
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillStyle = fil;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Écoinçons, puis le médaillon (le fond est borné au champ central).
  ctx.save();
  ctx.beginPath();
  ctx.rect(16, 16, L - 32, H - 32);
  ctx.clip();
  const r = Math.round((H - 32) * 0.36);
  for (const x of [16, L - 16]) {
    for (const y of [16, H - 16]) {
      losange(x, y, Math.round(r * 1.5), r, fil);
      losange(x, y, Math.round(r * 1.5) - 3, r - 2, bord);
      losange(x, y, Math.round(r * 0.8), Math.round(r * 0.5), accent);
    }
  }
  const ry = Math.round((H - 32) * 0.42);
  const rx = Math.min(Math.round(ry * 1.9), Math.round((L - 32) * 0.36));
  for (const [k, c] of [[1, fil], [0.92, bord], [0.74, fil], [0.68, couleur], [0.42, fil], [0.35, accent], [0.14, fil]]) losange(cx, cy, Math.round(rx * k), Math.round(ry * k), c);
  for (const s of [-1, 1]) {
    // Un pendentif de chaque côté du médaillon.
    losange(cx + s * (rx + 7), cy, 6, 6, fil);
    losange(cx + s * (rx + 7), cy, 4, 4, accent);
  }
  ctx.restore();
  // Le grain : fils croisés, et des bandes un peu passées. Toujours le même d'une visite à l'autre.
  const image = ctx.getImageData(0, 0, L, H);
  const d = image.data;
  for (let y = 0; y < H; y++) {
    const bande = 1 + Math.sin(y * 0.7) * 0.03 + Math.sin(y * 0.13) * 0.04;
    for (let x = 0; x < L; x++) {
      const alea = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 0.07;
      const k = bande * ((x + y) % 2 ? 1.05 : 0.9) + alea;
      for (let c = 0; c < 3; c++) d[(y * L + x) * 4 + c] *= k;
    }
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(t);
  filtrerDecor(tex, { grosPixels: true });
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, p), new THREE.MeshLambertMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.receiveShadow = true;
  return m;
}

const EPAISSEUR_TAPIS = 0.045;
/**
 * Pose un tapis épais, avec sa tranche et ses franges aux deux bouts. Les personnages montent dessus
 * (carte.hauteurSol), sinon leur ombre passerait dessous. `enLong` : franges au nord et au sud (tapis d'allée).
 */
export function poserTapisEpais(scene, carte, dessus, l, p, bord, franges, x, z, { enLong = false } = {}) {
  poser(scene, boite(l, EPAISSEUR_TAPIS, p, bord), x, z, EPAISSEUR_TAPIS / 2);
  poser(scene, dessus, x, z, EPAISSEUR_TAPIS + 0.002);
  const [long, bout] = enLong ? [l, p] : [p, l];
  const n = Math.round(long / 0.09);
  const brins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.02, 0.045), plat(franges), n * 2);
  const m = new THREE.Matrix4();
  for (let k = 0; k < n * 2; k++) {
    const cote = k < n ? -1 : 1;
    const i = k % n;
    m.makeRotationY(Math.sin(i * 5.3 + cote) * 0.18 + (enLong ? Math.PI / 2 : 0));
    const [loin, rang] = [cote * (bout / 2 + 0.06), ((i + 0.5) * long) / n - long / 2];
    m.setPosition(x + (enLong ? rang : loin), 0.014, z + (enLong ? loin : rang));
    brins.setMatrixAt(k, m);
  }
  scene.add(brins);
  const sol = carte.hauteurSol ?? (() => 0);
  carte.hauteurSol = (px, pz) => (Math.abs(px - x) < l / 2 && Math.abs(pz - z) < p / 2 ? EPAISSEUR_TAPIS : sol(px, pz));
}

/** Barre de gouvernail accrochée au mur (volume). */
function gouvernail() {
  const g = new THREE.Group();
  const bois = plat(BOIS_CLAIR);
  const roue = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 16), bois);
  const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 8), plat(BOIS_SOMBRE));
  moyeu.rotation.x = Math.PI / 2;
  g.add(roue, moyeu);
  for (let k = 0; k < 8; k++) {
    const rayon = boite(0.05, 1.5, 0.05, BOIS_CLAIR);
    rayon.rotation.z = (k * Math.PI) / 8;
    g.add(rayon);
  }
  return g;
}

/** Cheminée en pierre avec un feu qui crépite (lumière vacillante). */
function cheminee(o) {
  const g = new THREE.Group();
  const pierres = o?.image('bord_canal', 1.5, 1.2);
  const matPierre = pierres ? o.matImage(pierres) : plat('#7a746a');
  const corps = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.9), matPierre);
  corps.position.y = 1.1;
  const foyer = boite(1.5, 1.1, 0.2, '#140a06');
  foyer.position.set(0, 0.6, 0.38);
  const manteau = boite(3, 0.22, 1.1, BOIS_SOMBRE);
  manteau.position.y = 2.25;
  const conduit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 0.7), matPierre);
  conduit.position.set(0, 3.7, -0.1);
  g.add(corps, foyer, manteau, conduit);
  const flammes = [];
  for (let k = 0; k < 3; k++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - k * 0.04, 0.7 - k * 0.12, 6), new THREE.MeshBasicMaterial({ color: [0xffb040, 0xff7a20, 0xffe080][k], transparent: true, opacity: 0.9 }));
    f.position.set(-0.3 + k * 0.3, 0.45, 0.42);
    g.add(f);
    flammes.push(f);
  }
  const feu = new THREE.PointLight(0xff8a30, 10 * force, 9, 1.5);
  feu.position.set(0, 0.8, 1);
  g.add(feu);
  if (o) {
    const h = o.halo(2.2 * taille, 0xff8a30);
    h.position.set(0, 0.6, 0.5);
    g.add(h);
  }
  g.userData.animer = (t) => {
    flammes.forEach((f, k) => {
      f.scale.y = 1 + Math.sin(t * 11 + k * 2) * 0.25;
      f.scale.x = 1 + Math.sin(t * 7 + k) * 0.12;
    });
    feu.intensity = force * (9 + Math.sin(t * 13) * 1.5 + Math.sin(t * 7.3) * 1.2);
  };
  return g;
}

/** Cheminée en image (planche « objets_taverne ») : le feu peint, avec une lumière et un halo qui vacillent. */
/** `force` : éclat du feu (1 le soir ; moins en plein jour, sinon le mur derrière devient tout blanc). */
export function chemineeImage(o, force = 1) {
  const g = o.objetPort('cheminee', 3);
  const taille = Math.sqrt(force);
  const feu = new THREE.PointLight(0xff8a30, 10 * force, 9, 1.5);
  feu.position.set(0, 0.8, 1);
  const h = o.halo(2.2 * taille, 0xff8a30);
  h.position.set(0, 0.8, 0.15);
  g.add(feu, h);
  g.userData.animer = (t) => {
    feu.intensity = force * (9 + Math.sin(t * 13) * 1.5 + Math.sin(t * 7.3) * 1.2);
    h.scale.setScalar((2.1 + Math.sin(t * 9) * 0.12) * taille);
  };
  return g;
}

/**
 * Le Goéland Doré : une taverne de marins (filets, bouée, gouvernail), comptoir, cheminée, tables.
 * `clients` : ceux qui sont attablés (hargeon.json, taverne.clients).
 */
export function construireRestaurant(scene, { nuit = false, textures = {}, clients = [] } = {}) {
  const o = objetsDecor(textures);
  const S = SALLE_TAVERNE;
  const carte = piece(scene, { mur: 'brique', teinteMur: '#c8b09a', nuit, salle: S, murImage: textures.mur_taverne, solImage: textures.parquet_taverne, teinteSol: '#e6d2bf' });
  // Le comptoir et les étagères de bouteilles en image (planche « objets_taverne »), sinon en volumes.
  if (o.panneau('comptoir', 1)) {
    for (const x of [-1.6, 1.6]) {
      poser(scene, o.panneau('etagere_bouteilles', 3, { ombre: false }), x, S.z1 + 0.08);
      poser(scene, o.objetPort('comptoir', 3.2), x, S.z1 + 1.4);
    }
    carte.obstacles.push({ x1: -3.2, z1: S.z1, x2: 3.2, z2: S.z1 + 1.85 });
    for (const x of [-4, 4]) {
      poser(scene, o.objetPort('tonneau_robinet', 1.3), x, S.z1 + 1.1);
      carte.obstacles.push({ x, z: S.z1 + 1.1, r: 0.6 });
    }
  } else comptoir(scene, carte, 0, 6, ['#d9b45a', '#7a3a2a', '#3f6f8f', '#e8e2d4', '#5a8a3a'], o, S.z1);
  // Tonneaux en piles derrière et à côté du comptoir, caisses dans les coins.
  for (const [x, z, h] of [
    [-8.6, -6.2, 1.3],
    [-7.6, -6.3, 1.2],
    [-8.2, -5.2, 1.1],
    [8.6, -6.2, 1.3],
    [7.7, -6.3, 1.2],
  ]) {
    poser(scene, o.tonneau(h), x, z);
    carte.obstacles.push({ x, z, r: 0.55 });
  }
  poser(scene, o.caisse(1.5), 8.3, 4.6);
  carte.obstacles.push({ x: 8.3, z: 4.6, r: 1.2 });
  for (const [nom, l, x, z, r] of [
    ['caisse_poissons', 1.3, 3.8, -5.6, 0.6],
    ['cordage', 1.2, -8.4, 4.8, 0.5],
    ['casier', 1.4, -8.3, 3.2, 0.6],
  ]) {
    const objet = o.objetPort(nom, l);
    if (!objet) continue;
    poser(scene, objet, x, z);
    carte.obstacles.push({ x, z, r });
  }
  // Décor des murs. Avec les images : la cheminée et le tableau d'affiches au mur du fond,
  // le décor marin (filet, gouvernail, ancre) au mur est. Sinon l'ancien agencement en volumes.
  const enImages = !!o.panneau('cheminee', 1);
  if (enImages) {
    for (const [nom, l, x, y] of [
      ['tableau_affiches', 2, 5.6, 1.3],
      ['bouee', 1.1, 7.8, 2.4],
    ])
      poser(scene, o.panneau(nom, l, { ombre: false }), x, S.z1 + 0.06, y);
    for (const [nom, l, z, y] of [
      ['filet', 3, -3.6, 1.6],
      ['gouvernail', 1.5, 3.2, 1.6],
      ['ancre', 1.3, 5, 1.2],
    ]) {
      const deco = o.panneau(nom, l, { ombre: false });
      if (!deco) continue;
      deco.rotation.y = -Math.PI / 2;
      poser(scene, deco, S.x2 - 0.06, z, y);
    }
  } else {
    for (const [nom, l, x, y] of [
      ['filet', 3, -5.6, 2.2],
      ['bouee', 1.2, 5.4, 2.6],
      ['ancre', 1.4, 7.8, 1.9],
    ]) {
      const deco = o.panneau(nom, l, { ombre: false });
      if (deco) poser(scene, deco, x, S.z1 + 0.06, y);
    }
    const barre = gouvernail();
    poser(scene, barre, -8.2, S.z1 + 0.15, 3);
  }
  // Une barque accrochée au mur ouest, la cheminée au mur est.
  const barque = o.panneau('barque_rames', 3.6, { ombre: false });
  if (barque) {
    barque.rotation.y = Math.PI / 2;
    poser(scene, barque, S.x1 + 0.08, 0.6, 3.1);
  }
  const feu = enImages ? chemineeImage(o) : cheminee(o);
  if (enImages) {
    poser(scene, feu, -5.8, S.z1 + 0.5);
    carte.obstacles.push({ x1: -7.4, z1: S.z1, x2: -4.2, z2: S.z1 + 1.1 });
  } else {
    feu.rotation.y = -Math.PI / 2;
    poser(scene, feu, S.x2 - 0.45, 0.4);
    carte.obstacles.push({ x1: S.x2 - 1, z1: -1, x2: S.x2, z2: 1.8 });
  }
  // Le lustre aux bougies, au-dessus de la salle.
  const lustre = o.panneau('lustre', 2, { ombre: false });
  if (lustre) {
    poser(scene, lustre, 5.2, 0.4, 3.3);
    const lumiereLustre = new THREE.PointLight(0xffc070, 6, 9, 1.6);
    lumiereLustre.position.set(5.2, 3.8, 0.6);
    scene.add(lumiereLustre);
  }
  // Lanternes aux murs, tapis devant le comptoir.
  for (const [x, z] of [
    [-3.4, S.z1 + 0.35],
    [3.4, S.z1 + 0.35],
  ])
    lanterneMurale(scene, o, x, 3.3, z);
  poserTapisEpais(scene, carte, tapis(5, 2.4, '#8a2f2a', '#3a1a1c'), 5, 2.4, '#3a1a1c', '#c9a878', 0, -2.1);
  // La grande table du repas (dans le coin ouest) et des tables rondes, avec leurs clients.
  const T = POINTS_REPAS.table;
  const planches = o.morceau('panneau_bois', [6, 20, 176, 86]);
  const table = boite(1.8, 0.1, 1.4, planches ? new THREE.MeshLambertMaterial({ map: planches }) : BOIS_CLAIR);
  poser(scene, table, T.x, T.z, 0.8);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const pied = boite(0.1, 0.8, 0.1, BOIS_SOMBRE);
    poser(scene, pied, T.x + sx * 0.75, T.z + sz * 0.55, 0.4);
  }
  carte.obstacles.push({ x1: T.x - 0.95, z1: T.z - 0.75, x2: T.x + 0.95, z2: T.z + 0.75 });
  // Deux lampes côté caméra : sans elles, les clients du sud sont éclairés de dos, donc noirs.
  for (const x of [-5.5, 4.5]) {
    const lampeSud = new THREE.PointLight(0xffc880, nuit ? 7 : 12, 9, 1.4);
    lampeSud.position.set(x, 2.8, 7.4);
    scene.add(lampeSud);
  }
  const occupes = new Set(clients.map((c) => `${c.table} ${c.cote}`));
  const chopes = [];
  TABLES_TAVERNE.forEach(({ x, z }, i) => {
    const table = poser(scene, tableRonde(o, textures, clients.filter((c) => c.table === i)), x, z);
    chopes.push(...table.userData.chopes);
    carte.obstacles.push({ x, z, r: 0.85 });
    // Un tabouret à chaque côté : les places libres montrent qu'on peut encore s'asseoir.
    for (const [cote, { dx, dz }] of Object.entries(COTES_TABLE)) {
      const occupe = occupes.has(`${i} ${cote}`);
      if (!occupe && cote !== 'ouest' && cote !== 'est') continue;
      // Le siège est juste derrière un client de profil ou de face, et devant celui qui tourne le dos.
      poser(scene, tabouret(o), x + dx, z + dz + (occupe ? (cote === 'sud' ? 0.06 : -0.12) : 0));
      if (!occupe) carte.obstacles.push({ x: x + dx, z: z + dz, r: 0.3 });
    }
  });
  // Le repas : quelques plats pleins… puis des piles d'assiettes vides.
  const repas = tablee(textures, [
    ['plat_poulet', -0.55, -0.38],
    ['plat_omelette', 0.02, -0.42],
    ['plat_spaghettis', 0.58, -0.36],
    ['plat_salade', -0.28, 0.22],
    ['plat_poulet', 0.32, 0.24],
    ['chope_biere', -0.7, 0.2],
    ['chope_biere', 0.74, 0.2],
  ]);
  poser(scene, repas, T.x, T.z, 0.855);
  const piles = tablee(textures, [
    ['pile_assiettes_11', -0.58, -0.4],
    ['pile_assiettes_14', 0.02, -0.42],
    ['pile_assiettes_8', 0.6, -0.4],
    ['pile_assiettes_5', -0.3, 0.2],
    ['assiette_os', 0.28, 0.02],
    ['assiette_arete', 0.55, 0.34],
    ['chope_biere', -0.74, 0.3],
  ]);
  piles.visible = false;
  poser(scene, piles, T.x, T.z, 0.855);
  const poussieres = particulesFlottantes({ nombre: 40, boite: [16, 3, 11], centre: [0, 2, 0], couleur: 0xffe0a0, taille: 0.05 });
  scene.add(poussieres.objet ?? poussieres);
  let temps = 0;
  return {
    carte,
    salle: S,
    repas,
    piles,
    chopes,
    mettreAJour(dt) {
      temps += dt;
      poussieres.mettreAJour?.(dt);
      feu.userData.animer(temps);
    },
  };
}

/** Points du bateau de Bora (la cale). */
export const POINTS_BATEAU = {
  lacryma: { x: -4.6, z: 2.4 },
  // Bora (à gauche) et Lucy (assise sur le canapé, à droite) se font face.
  bora: [-0.6, -4],
  lucy: [1.5, -4],
  canape: { x: 1.75, z: -4 },
  // Assise : le sprite descend un peu, l'accoudoir de devant cache ses jambes.
  lucyAssise: -0.12,
  // Natsu, malade, accroupi près de l'entrée.
  natsu: [2.6, 3.4],
  // Au-delà (vers le nord), on arrive face à Bora : la scène et le combat se lancent.
  limiteBora: -1.2,
};

/** Une lacryma : un cristal qui flotte et brille (sprite définitif plus tard). */
export function lacryma(o) {
  const g = new THREE.Group();
  // En images (planche « decors_port ») : le socle de pierre, et le cristal au-dessus qui flotte.
  const socleImage = o?.panneau('lacryma_socle', 1.3, { ombre: false });
  const cristalImage = o?.panneau('lacryma_cristal', 1.02, { ombre: false });
  if (socleImage && cristalImage) {
    const porteur = new THREE.Group();
    porteur.add(cristalImage);
    porteur.position.y = 0.72;
    const halo = o.halo(1.8, 0x7fd4ff);
    halo.position.set(0, 0.7, 0.05);
    porteur.add(halo);
    const lueur = new THREE.PointLight(0x7fd4ff, 6, 6, 1.6);
    lueur.position.set(0, 1.3, 0.4);
    g.add(o.ombreAuSol(0.7), socleImage, porteur, lueur);
    g.userData.cristal = porteur;
    g.userData.hauteurCristal = 0.72;
    g.userData.image = true;
    return g;
  }
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.5, 8), plat('#4a3a2a'));
  socle.position.y = 0.25;
  const cristal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38),
    new THREE.MeshLambertMaterial({ color: '#8fe0ff', emissive: '#2aa8ff', emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }),
  );
  cristal.scale.y = 1.5;
  cristal.position.y = 1.25;
  const lueur = new THREE.PointLight(0x7fd4ff, 6, 6, 1.6);
  lueur.position.y = 1.3;
  g.add(socle, cristal, lueur);
  g.userData.cristal = cristal;
  return g;
}

/** La cale du bateau de Bora, la nuit : planches, tonneaux, caisses, lanternes, et une lacryma. */
export function construireCaleBateau(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  const carte = piece(scene, { mur: 'lambris', teinteMur: '#a88a6a', nuit: true });
  for (const [x, z] of [
    [-6, -5],
    [-5, -5.2],
    [6, -5],
    [6.1, -3.9],
    [6, 3.5],
  ]) {
    poser(scene, o.tonneau(1.2), x, z);
    carte.obstacles.push({ x, z, r: 0.5 });
  }
  for (const [x, z, t] of [
    [-6, 4.6, 1.5],
    [5.6, 1.2, 1.1],
    [-6.1, -2.6, 1],
  ]) {
    poser(scene, o.caisse(t), x, z);
    carte.obstacles.push({ x, z, r: t * 0.75 });
  }
  // Le canapé de Lucy, vu de côté : dossier à droite, accoudoirs devant et derrière.
  const C = POINTS_BATEAU.canape;
  const velours = '#8a1f2e';
  const canape = new THREE.Group();
  const assise = boite(1.3, 0.34, 1.1, velours);
  assise.position.set(0, 0.24, 0);
  const coussin = boite(1.2, 0.12, 1, '#a8323e');
  coussin.position.set(-0.03, 0.46, 0);
  const dossier = boite(0.28, 1.25, 1.2, velours);
  dossier.position.set(0.66, 0.72, 0);
  canape.add(assise, coussin, dossier);
  for (const dz of [-0.62, 0.62]) {
    const accoudoir = boite(1.5, 0.56, 0.2, velours);
    accoudoir.position.set(0.06, 0.28, dz);
    const bourrelet = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.5, 10), plat('#a8323e'));
    bourrelet.rotation.z = Math.PI / 2;
    bourrelet.position.set(0.06, 0.58, dz);
    canape.add(accoudoir, bourrelet);
    for (const dx of [-0.6, 0.7]) {
      const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.14, 6), plat('#c8a040'));
      pied.position.set(dx, 0.07, dz);
      canape.add(pied);
    }
  }
  canape.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  poser(scene, canape, C.x, C.z);
  carte.obstacles.push({ x1: C.x - 0.8, z1: C.z - 0.75, x2: C.x + 0.85, z2: C.z + 0.75 });
  // Le mât traverse la cale.
  poser(scene, new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5, 10), plat(BOIS_SOMBRE)), -3, 0.6, 2.5);
  carte.obstacles.push({ x: -3, z: 0.6, r: 0.45 });
  const L = POINTS_BATEAU.lacryma;
  const cristal = lacryma(o);
  poser(scene, cristal, L.x, L.z);
  carte.obstacles.push({ x: L.x, z: L.z, r: 0.6 });
  const poussieres = particulesFlottantes({ nombre: 30, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xbfe8ff, taille: 0.05 });
  scene.add(poussieres.objet ?? poussieres);
  let temps = 0;
  return {
    carte,
    lacryma: cristal,
    mettreAJour(dt) {
      temps += dt;
      poussieres.mettreAJour?.(dt);
      cristal.userData.cristal.position.y = (cristal.userData.hauteurCristal ?? 1.25) + Math.sin(temps * 2) * 0.08;
      // Le cristal en volume tourne sur lui-même ; l'image, elle, reste de face.
      if (!cristal.userData.image) cristal.userData.cristal.rotation.y += dt;
      // La cale tangue doucement.
      scene.rotation.z = Math.sin(temps * 0.8) * 0.012;
    },
  };
}

/** Magie & Esprits : deux stands (pins à gauche, clés à droite), boule de cristal, bougies, tapis. */
export function construireMagasinMagie(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  const carte = piece(scene, { mur: 'brique', teinteMur: '#b8a8d8', ambiance: 0xe0d0ff, murImage: textures.mur_magie, solImage: textures.parquet_taverne, teinteSol: '#ddd0d8' });
  // Les stands en image derrière les vendeurs (sinon des comptoirs à étagères).
  for (const [x, nom, couleurs] of [
    [-3.2, 'etal_goodies', ['#f0c850', '#c8342c', '#9fe3ff', '#7a3fb0']],
    [3.2, 'etal_magie', ['#e8d8a0', '#c0c0d0', '#e0b850', '#a0743a']],
  ]) {
    const stand = etalEnVolume(nom, textures[nom], 3.8);
    if (stand) {
      poser(scene, stand, x, -4.7);
      carte.obstacles.push({ x1: x - 1.8, z1: -5.4, x2: x + 1.8, z2: -4.2 });
    } else comptoir(scene, carte, x, 3.2, couleurs);
  }
  // Étagères de grimoires et de fioles au mur du fond, entre et autour des stands
  // (en image si possible : bibliothèques et, au milieu, le présentoir de clés).
  const enImages = !!o.panneau('bibliotheque', 1);
  if (enImages) {
    for (const [nom, l, x] of [
      ['bibliotheque', 2, -6.2],
      ['presentoir_cles', 1.8, 0],
      ['bibliotheque', 2, 6.2],
    ])
      poser(scene, o.objetPort(nom, l), x, SALLE.z1 + 0.4);
  }
  for (const x of enImages ? [] : [-6.2, 0, 6.2]) {
    const meuble = boite(1.3, 3.2, 0.5, BOIS_SOMBRE);
    poser(scene, meuble, x, SALLE.z1 + 0.3, 1.6);
    for (let y = 0.5; y < 3; y += 0.75) {
      const planche = boite(1.2, 0.06, 0.5, BOIS_CLAIR);
      poser(scene, planche, x, SALLE.z1 + 0.35, y);
      for (let k = 0; k < 5; k++) {
        const livre = boite(0.14, 0.4 + (k % 3) * 0.06, 0.3, ['#7a3fb0', '#3f6f8f', '#c8342c', '#e0b850', '#3f8f6a'][(k + Math.round(y * 4)) % 5]);
        poser(scene, livre, x - 0.45 + k * 0.22, SALLE.z1 + 0.42, y + 0.23);
      }
    }
  }
  carte.obstacles.push({ x1: -7, z1: SALLE.z1, x2: 7, z2: SALLE.z1 + 0.7 });
  // Boule de cristal au centre, sur un guéridon (verre, lueur qui pulse, halo).
  const bouleImage = o.objetPort('boule_cristal', 1.5);
  if (bouleImage) poser(scene, bouleImage, 0, 0.2);
  const gueridon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.9, 10), plat('#3a2a5a'));
  const nappe = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.18, 12), plat('#6a3a9a'));
  if (!bouleImage) {
    poser(scene, gueridon, 0, 0.2, 0.45);
    poser(scene, nappe, 0, 0.2, 0.92);
  }
  const boule = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 20, 14),
    new THREE.MeshLambertMaterial({ color: 0xc8b0ff, emissive: 0x7a50ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }),
  );
  if (!bouleImage) poser(scene, boule, 0, 0.2, 1.38);
  const aura = o.halo(2, 0xa070ff);
  poser(scene, aura, 0, 0.3, bouleImage ? 1.45 : 1.38);
  const lueur = new THREE.PointLight(0xb08aff, 10, 6, 1.5);
  lueur.position.set(0, 1.6, 0.2);
  scene.add(lueur);
  carte.obstacles.push({ x: 0, z: 0.2, r: 0.7 });
  poserTapisEpais(scene, carte, tapis(4, 3, '#4a2a7a', '#2a1648', { accent: '#7a3a6a' }), 4, 3, '#2a1648', '#b8a0c8', 0, 0.6);
  // Bougies sur pieds dans les coins, lanternes aux murs.
  const flammes = [];
  for (const [x, z] of [
    [-6.2, 3.6],
    [6.2, 3.6],
    [-6.2, -2.2],
    [6.2, -2.2],
  ]) {
    const chandelier = o.objetPort('chandelier', 1);
    if (chandelier) poser(scene, chandelier, x, z);
    else {
      const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 1.4, 6), plat('#c8a040'));
      poser(scene, pied, x, z, 0.7);
      const bougie = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 6), plat('#f4ecd8'));
      poser(scene, bougie, x, z, 1.52);
    }
    const f = o.halo(0.7, 0xffc870);
    poser(scene, f, x, z + 0.05, chandelier ? 1.6 : 1.72);
    flammes.push(f);
    carte.obstacles.push({ x, z, r: 0.3 });
  }
  const etincelles = particulesFlottantes({ nombre: 50, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xd0b0ff, taille: 0.06 });
  scene.add(etincelles.objet ?? etincelles);
  let temps = 0;
  return {
    carte,
    mettreAJour(dt) {
      temps += dt;
      boule.material.emissiveIntensity = 0.5 + Math.sin(temps * 2) * 0.25;
      aura.scale.setScalar(1.9 + Math.sin(temps * 2) * 0.2);
      lueur.intensity = 9 + Math.sin(temps * 2) * 3;
      flammes.forEach((f, k) => f.scale.setScalar(0.65 + Math.sin(temps * 9 + k * 1.7) * 0.06));
      etincelles.mettreAJour?.(dt);
    },
  };
}

/**
 * Une scène d'intérieur jouable (le joueur entre par la porte du sud).
 * @param {{ decor, titre, joueurs, pnj: def[], menu, surPnj, sortir(), textes, depart?: [x, z], direction?,
 *           surDemarrer?(api), occupe?(), interactifs?, chaqueImage?(api, dt) }} o
 */
export async function creerSceneInterieur(jeu, o) {
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  // `pose: 'affaibli'` : un personnage figé, accroupi (Natsu malade dans le bateau).
  // `assis` : le même personnage, sur un tabouret (client de la taverne).
  const feuillePour = async (d) => (d.pose === 'affaibli' ? feuilleExplorationAffaiblie(d) : d.assis ? feuilleAssise(await feuilleExploration(d)) : feuilleExploration(d));
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuillePour(meneur),
    Promise.all(suite.map(feuillePour)),
    Promise.all(distants.map(feuillePour)),
    ...o.pnj.map(feuillePour),
  ]);
  const depart = o.depart ?? [0, 4.4];
  const T = o.textes;
  const salle = o.decor.salle ?? SALLE;
  return creerSceneExploration(jeu, {
    scene: o.scene,
    menu: o.menu,
    surPnj: o.surPnj,
    occupe: o.occupe,
    plan: o.plan,
    vitesse: o.vitesse,
    carte: o.decor.carte,
    mettreAJourDecor: (dt) => o.decor.mettreAJour(dt),
    bornes: { x1: salle.x1 + 0.5, x2: salle.x2 - 0.5, z1: salle.z1 + 0.5, z2: SORTIE + 1 },
    decalageCamera: new THREE.Vector3(0, 6.2, 8.2),
    cadrer: (pos) => {
      // Plusieurs pièces (`salleDe`) : la caméra reste dans celle où l'on est ; une pièce étroite est vue en son milieu.
      const s = o.decor.salleDe?.(pos) ?? salle;
      const milieu = (s.x1 + s.x2) / 2;
      const marge = Math.min(3.6, (s.x2 - s.x1) / 2);
      const x = marge < 3.6 ? milieu : THREE.MathUtils.clamp(pos.x, s.x1 + marge, s.x2 - marge);
      return { x, z: THREE.MathUtils.clamp(pos.z, salle.z1 + 4.5, 4) };
    },
    recentrage: (c) => THREE.MathUtils.clamp(4 - c.z, 0, 2.5),
    avanceCamera: 0.5,
    flou: [0.45, 2.5],
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: [depart[0] + decalage[0], depart[1] + decalage[1]], direction: o.direction ?? 'haut' },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      o.chaqueImage?.(api, dt);
      for (const c of o.decor.chopes ?? []) {
        const client = api.pnjParId(c.id);
        if (client) animerChope(c, client.sprite.image, dt);
      }
    },
    surQuitter: () => {
      if (o.ombres) jeu.rendu.renderer.shadowMap.enabled = false;
      synchro.surQuitter?.();
    },
    surDemarrer: (api) => {
      // Ombres portées : seulement là où l'éclairage est réglé pour (appartement de Lucy, armurerie).
      if (o.ombres) jeu.rendu.renderer.shadowMap.enabled = true;
      synchro.surDemarrer?.(api);
      o.surDemarrer?.(api);
    },
    pnj: o.pnj.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs: o.interactifs ?? [],
    sorties: [
      {
        invite: T.sortie,
        proche: (pos) => pos.z > SORTIE - 1.6 && Math.abs(pos.x) < 2,
        franchie: (pos) => pos.z > SORTIE,
        action: o.sortir,
      },
    ],
    textes: { titre: o.titre, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
