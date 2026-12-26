/**
 * L'appartement de Lucy, à Magnolia : un petit deux-en-un où elle vient d'emménager. Le salon à l'ouest (cheminée,
 * canapé, tapis), la salle à manger à l'est (table ronde sous les fenêtres), et des cartons encore fermés.
 * Une porte dans le mur de gauche mène à la petite salle de bain (meubles dans salleDeBain.js).
 * Il y fait grand jour : des fenêtres au nord, à l'est, à l'ouest et dans la salle de bain, et leurs taches de soleil sur le parquet.
 * Même genre de pièce que les autres intérieurs (interieursHargeon.js) ; textes et scène dans content/fairy/ville.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { objetsDecor } from './decorHargeon.js';
import { chemineeImage, HAUTEUR, materiauTexture, piece, poser, tableRonde, tabouret, tapis } from './interieursHargeon.js';
import { toile } from './interieursVille.js';
import { enRelief, meubleEnCouches } from './relief.js';
import { baignoire, carrelage, etagereBain, faience, lavabo, panierLinge, porteServiettes } from './salleDeBain.js';

const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';

/** Le plan de la pièce : où sont les meubles, ce qui bloque le passage, et les places de la scène d'arrivée. */
export const PLAN_APPARTEMENT = {
  salle: { x1: -6, x2: 6, z1: -5, z2: 6 },
  // La petite salle de bain, derrière la cloison de gauche ; `porte` : l'ouverture (z1, z2) dans cette cloison.
  salleDeBain: { x1: -11, x2: -6.3, z1: -5, z2: 2.6 },
  porte: [0.3, 1.8],
  baignoire: { x: -9.1, z: -3.6 },
  lavabo: { x: -7.1, z: -4.6 },
  panier: { x: -10.5, z: 1.4 },
  etagereBain: -2.2, // sa place le long de la cloison
  entree: [0, 4.4],
  milieu: [0.4, 1.8], // où l'on se retrouve après la scène d'arrivée
  cheminee: { x: -2.6, z: -4.5 },
  canape: { x: -4.95, z: -0.3 },
  bureau: { x: 0.75, z: -4.45 },
  tableBasse: { x: -2.9, z: -1 },
  table: { x: 3, z: -1.1 },
  bibliotheque: { x: -5, z: -4.6 },
  buffet: { x: 4.9, z: -4.5 },
  // Fenêtres : [mur, place le long du mur, vue sur la cathédrale ?] (une seule la montre, au-dessus du bureau)
  fenetres: [['nord', 0.6, true], ['nord', 3.85], ['ouest', 4.1], ['bain', -9.1], ['est', -0.9], ['est', 2.7]],
  // Cartons : [x, z, taille, étiquette (rang dans `cartons`), ouvert ?, y]
  cartons: [
    [5.1, 2.4, 1.05, 0, false, 0],
    [5.15, 2.4, 0.8, 2, false, 0.84],
    [4.9, 3.75, 0.85, 1, true, 0],
    [-4.95, 4, 1, 3, false, 0],
    [-5.2, 2.8, 0.75, 4, false, 0],
    [2.75, -4.35, 0.8, 5, true, 0],
  ],
  // La scène d'arrivée : Lucy rentre chez elle, les deux autres sont déjà à table.
  places: {
    lucy: [0.2, 2.5, 'droite'],
    natsu: [3, -2.25, 'bas'],
    happy: [1.55, -0.9, 'droite'],
  },
  // Où l'on peut marcher : la pièce, le passage de la porte, la salle de bain.
  zones: [
    { x1: -5.75, z1: -4.4, x2: 5.5, z2: 7.2 },
    { x1: -7.2, z1: 0.35, x2: -4.8, z2: 1.75 },
    { x1: -10.8, z1: -4.4, x2: -6.5, z2: 2.4 },
  ],
  obstacles: [
    { x1: -6, z1: -5, x2: -4, z2: -4.1 },
    { x1: -4.1, z1: -5, x2: -1.1, z2: -4 },
    { x1: 3.7, z1: -5, x2: 6, z2: -3.95 },
    { x1: -6, z1: -2.2, x2: -4.05, z2: -0.3 },
    { x1: -3.5, z1: -1.7, x2: -2.3, z2: -0.3 },
    { x: 3, z: -1.1, r: 0.85 },
    { x: 4.2, z: -1.1, r: 0.3 },
    { x: 3, z: 0.1, r: 0.3 },
    { x1: 4.4, z1: 1.8, x2: 5.8, z2: 4.3 },
    { x1: -5.7, z1: 2.3, x2: -4.45, z2: 4.6 },
    { x1: -0.3, z1: -5, x2: 1.8, z2: -3.95 },
    { x: 2.75, z: -4.35, r: 0.55 },
    { x: 5.2, z: 0.4, r: 0.4 },
    { x1: -10.5, z1: -4.5, x2: -7.7, z2: -2.9 },
    { x1: -7.75, z1: -5, x2: -6.4, z2: -4.1 },
    { x1: -11, z1: -1.2, x2: -10.6, z2: 0.8 },
    { x: -10.5, z: 1.4, r: 0.42 },
    { x1: -6.85, z1: -3.1, x2: -6.3, z2: -1.3 },
  ],
};

/** Papier peint crème à fines rayures roses, semé de petites étoiles. */
function papierPeint() {
  const mat = toile(80, 80, (ctx, l, h) => {
    ctx.fillStyle = '#f0dfc4';
    ctx.fillRect(0, 0, l, h);
    for (let x = 0; x < l; x += 20) {
      ctx.fillStyle = '#e6c4b4';
      ctx.fillRect(x, 0, 6, h);
      ctx.fillStyle = '#d9ab9e';
      ctx.fillRect(x, 0, 1, h);
      ctx.fillRect(x + 5, 0, 1, h);
    }
    ctx.fillStyle = '#d3a25c';
    for (const [x, y] of [[12, 12], [32, 52], [52, 12], [72, 52]]) {
      ctx.fillRect(x, y - 2, 1, 5);
      ctx.fillRect(x - 2, y, 5, 1);
    }
  });
  return mat.map;
}

/** Le parquet de la guilde, éclairci en bois de miel : ses veines et ses joints restent, seule la couleur change. */
export function parquetClair(texture) {
  const image = texture?.image;
  if (!image) return null;
  return toile(image.width, image.height, (ctx, l, h) => {
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, l, h);
    const p = pixels.data;
    for (let i = 0; i < p.length; i += 4) {
      const clarte = Math.min(1, (p[i] * 0.5 + p[i + 1] * 0.4 + p[i + 2] * 0.1) / 125);
      p[i] = 128 + 108 * clarte;
      p[i + 1] = 82 + 112 * clarte;
      p[i + 2] = 46 + 92 * clarte;
    }
    ctx.putImageData(pixels, 0, 0);
  }).map;
}

/** Soubassement de lattes peintes en blanc cassé. */
const lambrisClair = () =>
  toile(64, 64, (ctx, l, h) => {
    ctx.fillStyle = '#e2d3bb';
    ctx.fillRect(0, 0, l, h);
    for (let x = 0; x < l; x += 16) {
      ctx.fillStyle = '#b8a284';
      ctx.fillRect(x, 0, 1, h);
      ctx.fillStyle = '#efe2cc';
      ctx.fillRect(x + 1, 0, 1, h);
      ctx.fillStyle = '#d6c5a8';
      for (let k = 0; k < 3; k++) ctx.fillRect(x + 5 + k * 3, (x * 3 + k * 23) % 50, 1, 12);
    }
  }).map;

/** La tache de soleil d'une fenêtre sur le parquet, avec l'ombre des croisillons. */
export function tacheDeSoleil() {
  const { map } = toile(40, 48, (ctx) => {
    ctx.fillStyle = 'rgba(255, 226, 140, 0.6)';
    for (const [x, y, w, h] of [[4, 4, 14, 17], [21, 4, 14, 17], [4, 24, 14, 20], [21, 24, 14, 20]]) {
      ctx.fillRect(x, y, w, h);
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.3), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.55, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/**
 * La fenêtre d'Emmanuel. Une seule donne sur la cathédrale ; les autres ont la même vue sans elle (ciel et toits),
 * sinon on verrait plusieurs cathédrales (retour d'Emmanuel).
 */
export function fenetre(o, textures, cathedrale) {
  const g = new THREE.Group();
  const l = 2.6;
  // Trois épaisseurs : la vue au fond, le cadre ajouré devant, les rideaux et la tringle encore devant.
  const vue = o.panneau(cathedrale ? 'fenetre_cathedrale' : 'fenetre_toits', l, { ombre: false });
  const cadre = enRelief(textures.fenetre_cadre, { largeur: l, profondeur: 0.16, eclat: 0.12 });
  const rideaux = enRelief(textures.fenetre_rideaux, { largeur: l, profondeur: 0.16, bosses: 0.09, eclat: 0.12 });
  if (!vue || !cadre || !rideaux) return vue;
  // La lumière du dehors : la vue reste claire même loin des lampes.
  Object.assign(vue.material, { emissive: new THREE.Color(0xffffff), emissiveMap: vue.material.map, emissiveIntensity: 0.3 });
  vue.position.z = 0.01;
  rideaux.position.z = 0.2;
  const u = l / 230;
  const appui = enRelief(o.morceau('fenetre_cathedrale', [52, 175, 126, 20]), { largeur: 126 * u, profondeur: 0.34, eclat: 0.12 });
  appui.position.set(0, (205 - 195) * u, 0);
  g.add(vue, cadre, rideaux, appui);
  return g;
}

/** La cheminée : le foyer en retrait entre ses piliers, le manteau et le socle qui avancent. */
export const COUCHES_CHEMINEE = [
  [[0, 0, 232, 210], 0, 0.34],
  [[14, 56, 42, 126], 0.3, 0.14],
  [[176, 56, 42, 126], 0.3, 0.14],
  [[0, 24, 232, 36], 0.3, 0.28],
  [[0, 178, 232, 32], 0.3, 0.28],
];

/** La bibliothèque : les livres en retrait entre les montants, la corniche et le bas qui avancent. */
export const COUCHES_BIBLIOTHEQUE = [
  [[0, 0, 198, 240], 0, 0.42],
  [[4, 38, 22, 160], 0.38, 0.14],
  [[172, 38, 22, 160], 0.38, 0.14],
  [[0, 0, 198, 42], 0.38, 0.22],
  [[0, 195, 198, 45], 0.38, 0.2],
  [[26, 86, 146, 7], 0.38, 0.12],
  [[26, 138, 146, 7], 0.38, 0.12],
];

/** Le buffet : un vrai caisson, avec ses portes, ses colonnes et son plateau qui débordent. */
export function buffet(o, textures) {
  const l = 2;
  const g = meubleEnCouches(o, 'buffet', textures.buffet, l, [
    [[4, 22, 228, 140], 0, 0.68],
    [[4, 28, 24, 104], 0.64, 0.12],
    [[208, 28, 24, 104], 0.64, 0.12],
    [[28, 36, 84, 95], 0.64, 0.08],
    [[124, 36, 84, 95], 0.64, 0.08],
    [[2, 131, 232, 16], 0.64, 0.14],
  ]);
  if (!g) return null;
  const dessus = new THREE.MeshLambertMaterial({ map: o.morceau('buffet', [26, 3, 184, 11]) });
  const tranche = new THREE.MeshLambertMaterial({ map: o.morceau('buffet', [4, 16, 228, 9]) });
  const plateau = new THREE.Mesh(new THREE.BoxGeometry(l + 0.08, 0.1, 0.86), [tranche, tranche, dessus, tranche, tranche, tranche]);
  plateau.position.set(0, (140 * l) / 236, 0.42);
  g.add(plateau);
  for (const x of [-0.105, 0.105]) {
    const bouton = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshLambertMaterial({ color: '#f0c050' }));
    bouton.position.set(x, (78 * l) / 236, 0.75);
    g.add(bouton);
  }
  return ombrer(g);
}

/** Le bureau : quatre vrais pieds, un tiroir, un plateau où sont posés les feuilles, l'encrier et la plume. */
export function bureau(o, textures) {
  const l = 1.9;
  const p = 0.85;
  const u = l / 238;
  const face = textures.bureau_face;
  if (!face) return null;
  const g = new THREE.Group();
  const pose = (rect, profondeur, z) => {
    const m = enRelief(o.morceau('bureau_face', rect), { largeur: rect[2] * u, profondeur });
    m.position.set((rect[0] + rect[2] / 2 - 119) * u, (face.image.height - rect[1] - rect[3]) * u, z);
    g.add(m);
  };
  pose([8, 10, 222, 29], p - 0.1, 0.05);
  pose([74, 13, 90, 22], 0.06, p - 0.06);
  for (const x of [12, 202]) for (const z of [0.03, p - 0.2]) pose([x, 37, 24, 81], 0.17, z);
  const dessus = new THREE.MeshLambertMaterial({ map: textures.bureau_dessus });
  const tranche = new THREE.MeshLambertMaterial({ map: o.morceau('bureau_face', [6, 3, 226, 7]) });
  const plateau = new THREE.Mesh(new THREE.BoxGeometry(l, 0.08, p), [tranche, tranche, dessus, tranche, tranche, tranche]);
  const haut = (face.image.height - 5) * u;
  plateau.position.set(0, haut, p / 2);
  g.add(plateau);
  const encrier = enRelief(textures.encrier_plume, { largeur: 66 * u, profondeur: 0.1, bosses: 0.04 });
  if (encrier) {
    encrier.position.set(0.62, haut + 0.04 - 3 * u, 0.4);
    g.add(encrier);
  }
  return ombrer(g);
}

/** Le canapé : son profil sur toute la longueur de l'assise, un accoudoir à chaque bout et deux paires de coussins. */
export function canape(o, textures) {
  const l = 1.75;
  const long = 1.85;
  const u = l / 211;
  const corps = enRelief(textures.canape_corps, { largeur: l, profondeur: long, bosses: 0.05 });
  if (!corps) return null;
  const g = new THREE.Group();
  g.add(corps);
  // L'accoudoir du devant ressort ; celui du fond dépasse de l'assise.
  for (const [z, p] of [[long - 0.05, 0.14], [0, 0.3]]) {
    const bras = enRelief(o.morceau('canape_rose', [23, 110, 72, 82]), { largeur: 72 * u, profondeur: p, bosses: z ? 0.04 : 0 });
    bras.position.set((23 + 36 - 105.5) * u, (216 - 192) * u, z);
    g.add(bras);
  }
  for (const z of [long - 0.32, 0.45]) {
    const c = enRelief(textures.canape_coussins, { largeur: 85 * u, profondeur: 0.26, bosses: 0.08 });
    c.position.set((53 + 42.5 - 105.5) * u, (216 - 129) * u, z);
    g.add(c);
  }
  return g;
}

/** Un tapis épais : le motif dessus, la tranche en dessous. */
function poserTapis(scene, dessus, l, p, bord, x, z) {
  poser(scene, boite(l, 0.045, p, bord), x, z, 0.0225);
  poser(scene, dessus, x, z, 0.047);
}

/** Boiseries du salon, en vrai volume : plinthe, lattes du soubassement, cimaise et corniche, au nord et à l'est. */
function boiseries(scene, S) {
  const [l, p] = [S.x2 - S.x1, S.z2 + 2 - S.z1];
  const [cx, cz] = [(S.x1 + S.x2) / 2, S.z1 + p / 2];
  for (const [y, h, e, c] of [[0.1, 0.2, 0.14, '#c4ae8c'], [1.22, 0.1, 0.16, '#d2bf9f'], [HAUTEUR - 0.14, 0.28, 0.26, BOIS_CLAIR]]) {
    poser(scene, boite(l, h, e, c), cx, S.z1 + e / 2, y);
    poser(scene, boite(e, h, p, c), S.x2 - e / 2, cz, y);
  }
  // Les lattes, un panneau sur deux en saillie.
  const lattes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.86, 0.07), new THREE.MeshLambertMaterial({ map: lambrisClair() }), 64);
  const m = new THREE.Matrix4();
  let n = 0;
  for (let x = S.x1 + 0.3; x < S.x2; x += 0.5) lattes.setMatrixAt(n++, m.makeTranslation(x, 0.68, S.z1 + 0.05));
  for (let z = S.z1 + 0.3; z < S.z2 + 2 && n < 64; z += 0.5) lattes.setMatrixAt(n++, m.makeRotationY(Math.PI / 2).setPosition(S.x2 - 0.05, 0.68, z));
  lattes.count = n;
  lattes.castShadow = lattes.receiveShadow = true;
  scene.add(lattes);
}

const ombrer = (g) => {
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
};

/** Ce qui est sur les murs de l'ouest, d'où vient le soleil, barrerait la pièce de grandes ombres. */
const sansOmbre = (g) => g.traverse((m) => (m.castShadow = false));

/** Tapis de bain rose, à franges et liseré. */
const tapisDeBain = () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.1), toile(76, 44, (ctx, l, h) => {
    for (const [c, k] of [['#e8cfca', 0], ['#c96a82', 3], ['#e8cfca', 6], ['#d98a9c', 8]]) (ctx.fillStyle = c), ctx.fillRect(k, k, l - 2 * k, h - 2 * k);
    for (let y = 10; y < h - 9; y += 3) for (let x = 10 + (y % 2) * 2; x < l - 10; x += 4) (ctx.fillStyle = (x + y) % 3 ? '#e4a0ae' : '#c97a8e'), ctx.fillRect(x, y, 2, 1);
  }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
};

/** La cloison entre le salon et la salle de bain : papier peint d'un côté, faïence de l'autre, et l'encadrement de la porte. */
function cloison(scene, S, B, [p1, p2], papier) {
  const haut = 2.7;
  const bout = S.z2 + 2;
  const e = S.x1 - B.x2;
  const bord = new THREE.MeshLambertMaterial({ color: '#a8794a' });
  const pan = (z1, z2, y1, y2) => {
    const [l, h] = [z2 - z1, y2 - y1];
    const mur = (texture, taille) => {
      const m = materiauTexture(texture, l / taille, h / taille);
      m.map.offset.set(z1 / taille, y1 / taille);
      return m;
    };
    const m = new THREE.Mesh(new THREE.BoxGeometry(e, h, l), [mur(papier, 2.5), mur(faience(), 1.6), bord, bord, bord, bord]);
    m.position.set((S.x1 + B.x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    m.receiveShadow = true;
    scene.add(m);
  };
  pan(S.z1, p1, 0, HAUTEUR);
  pan(p2, bout, 0, HAUTEUR);
  pan(p1, p2, haut, HAUTEUR);
  const x = (S.x1 + B.x2) / 2;
  for (const z of [p1, p2]) sansOmbre(poser(scene, boite(e + 0.16, haut, 0.14, BOIS_CLAIR), x, z, haut / 2));
  sansOmbre(poser(scene, boite(e + 0.16, 0.16, p2 - p1 + 0.3, BOIS_CLAIR), x, (p1 + p2) / 2, haut));
  poser(scene, boite(e + 0.1, 0.03, p2 - p1, BOIS_CLAIR), x, (p1 + p2) / 2, 0.015);
}

/** Morceaux des images de cartons (x, y, largeur, hauteur) : la face avant et le dessus. */
const CARTON_FERME = { avant: [7, 50, 170, 113], dessus: [32, 5, 120, 44], cote: [112, 50, 62, 113] };
// Étiquettes à la main : une bande claire collée sous le ruban adhésif.
function etiquette(texte, largeur) {
  const t = toile(96, 28, (ctx, l, h) => {
    ctx.fillStyle = '#3a2414';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#f7efdc';
    ctx.fillRect(2, 2, l - 4, h - 4);
    ctx.fillStyle = '#4a2c3a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let taille = 20;
    do ctx.font = `bold ${taille}px sans-serif`;
    while (ctx.measureText(texte).width > l - 12 && --taille > 7);
    ctx.fillText(texte, l / 2, h / 2 + 1);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(largeur, (largeur * 28) / 96), t);
}

/**
 * Un carton de déménagement. Fermé : un volume habillé de l'image d'Emmanuel (on tourne autour, on les empile).
 * Ouvert : l'image debout, avec ses rabats et ses livres.
 */
function carton(o, t, texte, ouvert) {
  const g = new THREE.Group();
  let devant = t / 2;
  let y = t * 0.24;
  if (ouvert) {
    // Le devant du carton et son rabat, le caisson derrière, puis les livres et les autres rabats à l'intérieur.
    const u = (t * 1.5) / 244;
    const morceau = (rect, profondeur, z) => {
      const m = enRelief(o.morceau('carton_ouvert', rect), { largeur: rect[2] * u, profondeur });
      if (!m) return;
      m.position.set((rect[0] + rect[2] / 2 - 122) * u, (180 - rect[1] - rect[3]) * u, z);
      g.add(m);
    };
    morceau([34, 126, 176, 54], t * 0.7, -t * 0.35);
    morceau([26, 90, 190, 36], 0.07, t * 0.33);
    morceau([0, 0, 244, 96], 0.12, t * 0.12);
    devant = t * 0.35;
    y = t * 0.15;
  } else {
    const matiere = (nom) => {
      const tex = o.morceau('carton_ferme', CARTON_FERME[nom]);
      return new THREE.MeshLambertMaterial(tex ? { map: tex } : { color: '#c8955a' });
    };
    const [avant, dessus, cote] = ['avant', 'dessus', 'cote'].map(matiere);
    const corps = new THREE.Mesh(new THREE.BoxGeometry(t, t * 0.8, t * 0.9), [cote, cote, dessus, cote, avant, cote]);
    corps.position.y = t * 0.4;
    corps.castShadow = corps.receiveShadow = true;
    g.add(corps);
    devant = t * 0.45;
  }
  if (texte) {
    const e = etiquette(texte, t * 0.72);
    e.position.set(0, y, devant + 0.012);
    g.add(e);
  }
  return g;
}

/**
 * @param {{ textures?: Record<string, THREE.Texture>, etiquettes?: string[], festin?: boolean }} o
 *   `etiquettes` : ce qui est écrit sur les cartons ; `festin` : Natsu et Happy ont vidé le garde-manger.
 */
export function construireAppartement(scene, { textures = {}, etiquettes = [], festin = false } = {}) {
  const o = objetsDecor(textures);
  const P = PLAN_APPARTEMENT;
  const S = P.salle;
  const papier = papierPeint();
  const carte = piece(scene, {
    salle: S,
    murImage: papier,
    solImage: parquetClair(textures.parquet_taverne),
    // Grand jour dehors (demande d'Emmanuel) : lumière blanche et forte, lampes presque éteintes.
    ouest: false,
    jour: { ciel: 0xffffff, sol: 0xcdb89c, force: 1.7, lampes: 2, lambris: lambrisClair() },
  });
  carte.zones = P.zones.map((zone) => ({ ...zone }));
  carte.obstacles.push(...P.obstacles.map((ob) => ({ ...ob })));
  // Le jour entre côté caméra : sans lui, les personnages éclairés de dos seraient noirs.
  // Il vient de côté et porte des ombres : c'est ce qui fait ressortir le relief des meubles et des rideaux.
  const jour = new THREE.DirectionalLight(0xfff6e4, 2);
  jour.position.set(-7.5, 11, 8);
  jour.target.position.set(-2.5, 0, 0);
  jour.castShadow = true;
  jour.shadow.mapSize.set(2048, 2048);
  Object.assign(jour.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 40 });
  jour.shadow.bias = -0.0008;
  jour.shadow.normalBias = 0.02;
  scene.add(jour, jour.target);
  scene.traverse((m) => m.isMesh && (m.receiveShadow = true));

  // ---------- La salle de bain ----------
  const B2 = P.salleDeBain;
  cloison(scene, S, B2, P.porte, papier);
  const [lb, pb] = [B2.x2 - B2.x1, B2.z2 - B2.z1];
  const solBain = new THREE.Mesh(new THREE.PlaneGeometry(lb, pb), materiauTexture(carrelage(), lb / 1.4, pb / 1.4));
  solBain.rotation.x = -Math.PI / 2;
  const nordBain = new THREE.Mesh(new THREE.PlaneGeometry(lb, HAUTEUR), materiauTexture(faience(), lb / 1.6, HAUTEUR / 1.6));
  const ouestBain = new THREE.Mesh(new THREE.PlaneGeometry(pb + 5, HAUTEUR), materiauTexture(faience(), (pb + 5) / 1.6, HAUTEUR / 1.6));
  ouestBain.rotation.y = Math.PI / 2;
  poser(scene, solBain, (B2.x1 + B2.x2) / 2, (B2.z1 + B2.z2) / 2);
  poser(scene, nordBain, (B2.x1 + B2.x2) / 2, B2.z1, HAUTEUR / 2);
  poser(scene, ouestBain, B2.x1, (B2.z1 + B2.z2) / 2 + 2.5, HAUTEUR / 2);
  for (const m of [solBain, nordBain, ouestBain]) m.receiveShadow = true;
  // Un muret ferme la pièce côté caméra ; plinthes et frises donnent du relief aux murs.
  const muret = new THREE.Mesh(new THREE.BoxGeometry(lb, 0.55, 0.2), materiauTexture(faience(), lb / 1.6, 0.34));
  poser(scene, muret, (B2.x1 + B2.x2) / 2, B2.z2 + 0.1, 0.275);
  poser(scene, boite(lb, 0.08, 0.3, BOIS_CLAIR), (B2.x1 + B2.x2) / 2, B2.z2 + 0.1, 0.59);
  for (const [y, e, h, c] of [[0.09, 0.08, 0.18, '#6f97a8'], [1.18, 0.07, 0.1, '#c9808f'], [HAUTEUR - 0.12, 0.2, 0.24, BOIS_CLAIR]]) {
    poser(scene, boite(lb, h, e, c), (B2.x1 + B2.x2) / 2, B2.z1 + e / 2, y);
    sansOmbre(poser(scene, boite(e, h, pb + 5, c), B2.x1 + e / 2, (B2.z1 + B2.z2) / 2 + 2.5, y));
  }
  poserTapis(scene, tapisDeBain(), 1.9, 1.1, '#b8909a', P.baignoire.x, P.baignoire.z + 1.75);
  // Sans la planche de meubles (image absente), la pièce reste vide mais praticable.
  let bain = null;
  if (textures.meubles_salle_de_bain?.image) {
    bain = poser(scene, baignoire(o), P.baignoire.x, P.baignoire.z);
    poser(scene, lavabo(o), P.lavabo.x, B2.z1);
    poser(scene, panierLinge(o), P.panier.x, P.panier.z).rotation.y = 0.25;
    poser(scene, porteServiettes(o), B2.x1, -0.2).rotation.y = Math.PI / 2;
    poser(scene, etagereBain(o), B2.x2, P.etagereBain).rotation.y = -Math.PI / 2;
  }
  const vapeur = particulesFlottantes({ nombre: 14, boite: [2, 1.4, 0.8], centre: [P.baignoire.x, 1.6, P.baignoire.z], couleur: 0xffffff, taille: 0.09 });
  scene.add(vapeur.objet);

  boiseries(scene, S);

  // ---------- Les fenêtres ----------
  for (const [mur, place, cathedrale] of P.fenetres) {
    const f = fenetre(o, textures, cathedrale);
    const tache = tacheDeSoleil();
    if (mur === 'nord' || mur === 'bain') {
      if (f) poser(scene, f, place, S.z1, 1.35);
      poser(scene, tache, place, S.z1 + (mur === 'bain' ? 4.6 : 2.5), 0.02);
      continue;
    }
    const cote = mur === 'ouest' ? 1 : -1;
    const x = mur === 'ouest' ? S.x1 : S.x2;
    if (f) {
      f.rotation.y = (cote * Math.PI) / 2;
      poser(scene, f, x, place, 1.6);
      if (cote > 0) sansOmbre(f);
    }
    tache.rotation.z = Math.PI / 2;
    poser(scene, tache, x + cote * 2.4, place + 0.3, 0.021);
  }

  // ---------- Le salon ----------
  const feu = o.panneau('cheminee', 1) ? chemineeImage(o, 0.25) : null;
  if (feu) {
    poser(scene, feu, P.cheminee.x, S.z1 + 0.3);
    poser(scene, meubleEnCouches(o, 'cheminee', textures.cheminee, 3, COUCHES_CHEMINEE), P.cheminee.x, S.z1);
  }
  const livres = meubleEnCouches(o, 'bibliotheque', textures.bibliotheque, 1.8, COUCHES_BIBLIOTHEQUE);
  if (livres) poser(scene, livres, P.bibliotheque.x, S.z1);
  poserTapis(scene, tapis(4, 3.4, '#8a4a6a', '#e8c9a0'), 4, 3.4, '#b89a78', P.tableBasse.x - 0.3, P.tableBasse.z);
  const sofa = canape(o, textures);
  if (sofa) poser(scene, sofa, P.canape.x, P.canape.z - 1.85);
  const planches = o.morceau('panneau_bois', [6, 20, 176, 86]);
  const bois = planches ? new THREE.MeshLambertMaterial({ map: planches }) : BOIS_CLAIR;
  const B = P.tableBasse;
  poser(scene, boite(1.05, 0.1, 1.3, bois), B.x, B.z, 0.45);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) poser(scene, boite(0.1, 0.4, 0.1, BOIS_SOMBRE), B.x + sx * 0.42, B.z + sz * 0.54, 0.2);
  const fleurs = enRelief(textures.massif_fleurs, { largeur: 0.7, profondeur: 0.14, bosses: 0.1 });
  if (fleurs) poser(scene, fleurs, B.x, B.z - 0.15, 0.5);

  // Le bureau sous la fenêtre, avec les feuilles du roman, l'encrier et la plume.
  const roman = bureau(o, textures);
  if (roman) poser(scene, roman, P.bureau.x, P.bureau.z - 0.4);

  // ---------- La salle à manger ----------
  const T = P.table;
  poserTapis(scene, tapis(3.6, 3.2, '#5a7a8a', '#d8c8a0'), 3.6, 3.2, '#a89a78', T.x, T.z);
  const couverts = festin
    ? [
        { cote: 'nord', plat: 'plat_poulet' },
        { cote: 'ouest', plat: 'assiette_arete' },
        { cote: 'est', plat: 'pile_assiettes_8' },
        { cote: 'sud', plat: 'assiette_os' },
      ]
    : [
        { cote: 'ouest', plat: 'assiette_vide' },
        { cote: 'est', plat: 'assiette_vide' },
      ];
  poser(scene, tableRonde(o, textures, couverts), T.x, T.z);
  poser(scene, tabouret(o), T.x + 1.2, T.z);
  poser(scene, tabouret(o), T.x, T.z + 1.2);
  // Le buffet, contre le mur, avec la vaisselle déjà déballée.
  const F = P.buffet;
  const vaisselier = buffet(o, textures);
  if (vaisselier) poser(scene, vaisselier, F.x, S.z1 + 0.02);
  for (const [nom, l, dx] of [['pile_assiettes_5', 0.5, -0.55], ['chope_biere', 0.32, 0.35], ['chope_biere', 0.32, 0.7]]) {
    const objet = enRelief(textures[nom], { largeur: l, profondeur: 0.08, bosses: 0.04 });
    if (objet) poser(scene, objet, F.x + dx, F.z - 0.1, 1.23);
  }
  const plante = enRelief(textures.plante_pot, { largeur: 1.2, profondeur: 0.3, bosses: 0.14 });
  if (plante) poser(scene, plante, 5.2, 0.4);

  // ---------- Les cartons ----------
  const cartons = P.cartons.map(([x, z, t, i, ouvert, y], k) => {
    const c = carton(o, t, etiquettes[i], ouvert);
    if (!ouvert) c.rotation.y = [0.06, -0.12, 0, -0.08, 0.14, 0][k];
    return poser(scene, c, x, z, y);
  });

  const poussieres = particulesFlottantes({ nombre: 25, boite: [10, 3, 9], centre: [0, 2, 0], couleur: 0xffe8c0, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    carte,
    salle: { ...S, x1: P.salleDeBain.x1 },
    salleDe: ({ x }) => (x < P.salleDeBain.x2 + 0.15 ? P.salleDeBain : S),
    bain,
    cartons,
    roman,
    mettreAJour(dt) {
      temps += dt;
      feu?.userData.animer(temps);
      poussieres.mettreAJour(dt);
      vapeur.mettreAJour(dt);
    },
  };
}

/** Boîte aux lettres devant la maison de Lucy, une fois qu'elle y habite. */
export function boiteAuxLettres(nom) {
  const g = new THREE.Group();
  const face = toile(40, 28, (ctx, l, h) => {
    ctx.fillStyle = '#d97a92';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#a84a68';
    ctx.fillRect(0, h - 3, l, 3);
    ctx.fillRect(8, 5, l - 16, 3);
    ctx.fillStyle = '#fbf6e6';
    ctx.fillRect(4, 11, l - 8, 12);
    ctx.fillStyle = '#4a2c3a';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nom, l / 2, 17.5);
  });
  const poteau = boite(0.12, 0.9, 0.12, BOIS_SOMBRE);
  poteau.position.y = 0.45;
  const caisson = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 0.4), face);
  caisson.position.y = 1.1;
  const toit = boite(0.87, 0.08, 0.52, '#a84a68');
  toit.position.y = 1.4;
  g.add(poteau, caisson, toit);
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
}
