/**
 * L'appartement de Lucy, à Magnolia : un petit deux-en-un où elle vient d'emménager. Le salon à l'ouest (cheminée,
 * canapé, tapis), la salle à manger à l'est (table ronde sous les fenêtres), et des cartons encore fermés.
 * Il y fait grand jour : deux fenêtres au nord, deux de chaque côté, et leurs taches de soleil sur le parquet.
 * Même genre de pièce que les autres intérieurs (interieursHargeon.js) ; textes et scène dans content/fairy/ville.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { objetsDecor } from './decorHargeon.js';
import { chemineeImage, piece, poser, tableRonde, tabouret, tapis } from './interieursHargeon.js';
import { toile } from './interieursVille.js';

const BOIS = '#6b4226';
const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';
const CARTON = '#c8955a';
const CARTON_OMBRE = '#a87842';

/** Le plan de la pièce : où sont les meubles, ce qui bloque le passage, et les places de la scène d'arrivée. */
export const PLAN_APPARTEMENT = {
  salle: { x1: -6, x2: 6, z1: -5, z2: 6 },
  entree: [0, 4.4],
  milieu: [0.4, 1.8], // où l'on se retrouve après la scène d'arrivée
  cheminee: { x: -2.6, z: -4.5 },
  canape: { x: -4.9, z: -1 },
  tableBasse: { x: -2.9, z: -1 },
  table: { x: 3, z: -1.1 },
  bibliotheque: { x: -5, z: -4.6 },
  buffet: { x: 4.9, z: -4.5 },
  // Fenêtres : [mur, place le long du mur]
  fenetres: [['nord', 0.6], ['nord', 3.85], ['ouest', -0.9], ['ouest', 2.7], ['est', -0.9], ['est', 2.7]],
  // Cartons : [x, z, taille, étiquette (rang dans `cartons`), ouvert ?, y]
  cartons: [
    [5.1, 2.4, 1.05, 0, false, 0],
    [5.15, 2.4, 0.8, 2, false, 1.05],
    [4.9, 3.75, 0.85, 1, true, 0],
    [-4.95, 4, 1, 3, false, 0],
    [-5.2, 2.8, 0.75, 4, false, 0],
    [0.4, -4.3, 0.85, 5, true, 0],
  ],
  // La scène d'arrivée : Lucy rentre chez elle, les deux autres sont déjà à table.
  places: {
    lucy: [0.2, 2.5, 'droite'],
    natsu: [3, -2.25, 'bas'],
    happy: [1.55, -0.9, 'droite'],
  },
  obstacles: [
    { x1: -6, z1: -5, x2: -4, z2: -4.1 },
    { x1: -4.1, z1: -5, x2: -1.1, z2: -3.8 },
    { x1: 3.7, z1: -5, x2: 6, z2: -3.95 },
    { x1: -5.7, z1: -2.15, x2: -4.3, z2: 0.15 },
    { x1: -3.5, z1: -1.7, x2: -2.3, z2: -0.3 },
    { x: 3, z: -1.1, r: 0.85 },
    { x: 4.2, z: -1.1, r: 0.3 },
    { x: 3, z: 0.1, r: 0.3 },
    { x1: 4.4, z1: 1.8, x2: 5.8, z2: 4.3 },
    { x1: -5.7, z1: 2.3, x2: -4.45, z2: 4.6 },
    { x: 0.4, z: -4.3, r: 0.55 },
    { x: 5.2, z: 0.4, r: 0.4 },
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
function parquetClair(texture) {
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
function tacheDeSoleil() {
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

/** La fenêtre : ciel et toits de la ville, croisillons, rideaux roses (dessinés d'une pièce, en gros pixels). */
function fenetre() {
  const g = new THREE.Group();
  const vue = toile(76, 60, (ctx, l, h) => {
    const r = (c, x, y, w, k) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, k);
    };
    r('#8fcdf0', 0, 0, l, h);
    r('#b9e2f6', 0, 26, l, h);
    for (const [x, y, w] of [[14, 9, 16], [18, 6, 8], [44, 15, 18], [49, 12, 8]]) r('#f4fbff', x, y, w, 4);
    // Les toits d'en face.
    for (const [x, w, y, mur, toit] of [[8, 20, 40, '#f0d4cf', '#b4523a'], [30, 16, 36, '#efe3c8', '#4f6a8f'], [47, 22, 42, '#e9c9a6', '#a8452f']]) {
      r(mur, x, y, w, h);
      for (let k = 0; k < 7; k++) r(toit, x - 1 + k, y - k, w + 2 - 2 * k, 1);
      r('#5a3a22', x + 4, y + 6, 4, 6);
      r('#5a3a22', x + w - 8, y + 6, 4, 6);
    }
    // Croisillons et cadre.
    r('#6b4226', l / 2 - 1, 0, 3, h);
    r('#6b4226', 0, 24, l, 2);
    for (const [x, y, w, k] of [[0, 0, l, 4], [0, h - 4, l, 4], [0, 0, 4, h], [l - 4, 0, 4, h]]) r('#8a5a34', x, y, w, k);
    // Rideaux retenus sur les côtés, avec leurs plis.
    for (const cote of [0, 1]) {
      for (let y = 2; y < h; y++) {
        const w = Math.round(y < 36 ? 20 - (y * y) / 110 : 8 + (y - 36) / 5);
        for (let k = 0; k < w; k++) {
          const x = cote ? l - 1 - k : k;
          r(k === w - 1 ? '#a84a68' : k % 4 === 3 ? '#cf6f8c' : '#ea98ae', x, y, 1, 1);
        }
      }
      r('#e8c070', cote ? l - 9 : 0, 35, 9, 2);
    }
  });
  const l = 2.6;
  const h = (l * 60) / 76;
  const verre = new THREE.Mesh(new THREE.PlaneGeometry(l, h), vue);
  // La lumière du dehors : la vue reste claire même loin des lampes.
  vue.emissive = new THREE.Color(0xffffff);
  vue.emissiveMap = vue.map;
  vue.emissiveIntensity = 0.22;
  const tringle = boite(l + 0.5, 0.1, 0.12, BOIS_SOMBRE);
  tringle.position.set(0, h / 2 + 0.06, 0.08);
  const appui = boite(l + 0.3, 0.1, 0.3, BOIS_CLAIR);
  appui.position.set(0, -h / 2 - 0.02, 0.12);
  g.add(verre, tringle, appui);
  return g;
}

/** Face d'un carton : kraft, bande adhésive, étiquette écrite à la main. */
function faceCarton(texte = '') {
  return toile(64, 64, (ctx, l, h) => {
    ctx.fillStyle = CARTON;
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#d4a46a';
    for (const [x, y, w] of [[6, 14, 18], [40, 20, 14], [12, 50, 22], [44, 56, 12]]) ctx.fillRect(x, y, w, 1);
    ctx.fillStyle = CARTON_OMBRE;
    ctx.fillRect(0, h - 3, l, 3);
    ctx.fillRect(0, 0, 2, h);
    ctx.fillRect(l - 2, 0, 2, h);
    ctx.fillStyle = '#e8d3a0';
    ctx.fillRect(l / 2 - 6, 0, 12, 14);
    if (!texte) return;
    ctx.fillStyle = '#f7efdc';
    ctx.fillRect(5, 24, l - 10, 22);
    ctx.fillStyle = '#4a2c3a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let taille = 15;
    do ctx.font = `bold ${taille}px sans-serif`;
    while (ctx.measureText(texte).width > l - 14 && --taille > 7);
    ctx.fillText(texte, l / 2, 36);
  });
}

/** Un carton de déménagement ; ouvert, ses rabats sont relevés et on voit ce qu'il contient. */
function carton(t, texte, ouvert) {
  const g = new THREE.Group();
  const cote = faceCarton();
  const dessus = toile(32, 32, (ctx, l, h) => {
    ctx.fillStyle = ouvert ? '#5a3a22' : '#d4a46a';
    ctx.fillRect(0, 0, l, h);
    if (ouvert) return;
    ctx.fillStyle = '#e8d3a0';
    ctx.fillRect(l / 2 - 3, 0, 6, h);
    ctx.fillStyle = CARTON_OMBRE;
    ctx.fillRect(l / 2, 0, 1, h);
  });
  const corps = new THREE.Mesh(new THREE.BoxGeometry(t, t, t), [cote, cote, dessus, cote, faceCarton(texte), cote]);
  corps.position.y = t / 2;
  g.add(corps);
  if (ouvert) {
    const rabat = faceCarton();
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const charniere = new THREE.Group();
      const r = new THREE.Mesh(new THREE.BoxGeometry(dx ? t * 0.4 : t, 0.03, dx ? t : t * 0.4), rabat);
      r.position.set(dx * t * 0.2, 0, dz * t * 0.2);
      charniere.position.set((dx * t) / 2, t, (dz * t) / 2);
      charniere.rotation.set(dz * 0.5, 0, -dx * 0.5);
      charniere.add(r);
      g.add(charniere);
    }
    // Des livres qui dépassent, rangés sur la tranche.
    ['#7a3fb0', '#3f6f8f', '#c8342c', '#e0b850', '#3f8f6a'].forEach((c, k) => {
      const livre = boite(t * 0.13, t * 0.3, t * 0.5, c);
      livre.position.set((k - 2) * t * 0.17, t * (1.04 + (k % 3) * 0.04), -t * 0.05);
      livre.rotation.z = k === 4 ? 0.2 : 0;
      g.add(livre);
    });
  }
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
}

/** Tissu du canapé : trame et plis en gros pixels. */
const tissu = (clair, moyen, sombre) =>
  toile(48, 32, (ctx, l, h) => {
    ctx.fillStyle = moyen;
    ctx.fillRect(0, 0, l, h);
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < l; x += 4) (ctx.fillStyle = clair), ctx.fillRect(x, y, 1, 1);
    ctx.fillStyle = clair;
    ctx.fillRect(0, 0, l, 2);
    ctx.fillStyle = sombre;
    ctx.fillRect(0, h - 3, l, 3);
    ctx.fillRect(l / 2, 0, 1, h);
  });

/** Le canapé contre le mur ouest : on s'y assoit face à la table basse, un coussin à chaque bout. */
function canape() {
  const g = new THREE.Group();
  const rose = tissu('#f0a8b8', '#d97a92', '#a84a68');
  const clair = tissu('#fbd4da', '#ee9fb2', '#c86a84');
  const bloc = (l, h, p, mat, x, y, z, rot = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat);
    m.position.set(x, y, z);
    m.rotation.z = rot;
    g.add(m);
  };
  bloc(1.2, 0.34, 2.1, rose, 0, 0.27, 0);
  for (const z of [-0.5, 0.5]) bloc(0.95, 0.16, 0.96, clair, 0.12, 0.5, z);
  bloc(0.28, 1.15, 2.1, rose, -0.52, 0.68, 0, 0.06);
  for (const z of [-1.1, 1.1]) bloc(1.25, 0.7, 0.24, rose, 0, 0.42, z);
  const etoile = tissu('#fff2c8', '#f2d27a', '#c8962e');
  for (const z of [-0.75, 0.75]) bloc(0.18, 0.46, 0.46, etoile, -0.24, 0.8, z, 0.3);
  for (const x of [-0.5, 0.5]) for (const z of [-1.05, 1.05]) bloc(0.1, 0.12, 0.1, new THREE.MeshLambertMaterial({ color: BOIS_SOMBRE }), x, 0.06, z);
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
}

/** Les feuilles du roman, étalées sur la table basse. */
function manuscrit() {
  const g = new THREE.Group();
  const page = toile(20, 26, (ctx, l, h) => {
    ctx.fillStyle = '#fbf6e6';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#6a6a86';
    for (let y = 4; y < h - 3; y += 3) ctx.fillRect(3, y, y % 2 ? 14 : 11, 1);
  });
  for (const [x, z, r, y] of [[-0.16, -0.25, 0.3, 0], [0.12, 0.02, -0.2, 0.006], [-0.1, 0.32, 0.08, 0.012]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.46), page);
    m.rotation.set(-Math.PI / 2, 0, r);
    m.position.set(x, y, z);
    g.add(m);
  }
  const encrier = boite(0.12, 0.14, 0.12, '#2a3a6a');
  encrier.position.set(0.32, 0.07, -0.4);
  g.add(encrier);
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
  const carte = piece(scene, {
    salle: S,
    murImage: papierPeint(),
    solImage: parquetClair(textures.parquet_taverne),
    // Grand jour dehors (demande d'Emmanuel) : lumière blanche et forte, lampes presque éteintes.
    jour: { ciel: 0xffffff, sol: 0xcdb89c, force: 1.95, lampes: 2, lambris: lambrisClair() },
  });
  carte.obstacles.push(...P.obstacles.map((ob) => ({ ...ob })));
  // Le jour entre côté caméra : sans lui, les personnages éclairés de dos seraient noirs.
  const jour = new THREE.DirectionalLight(0xfff6e4, 1.1);
  jour.position.set(3, 6, 10);
  scene.add(jour);

  // ---------- Les fenêtres ----------
  for (const [mur, place] of P.fenetres) {
    const f = fenetre();
    const tache = tacheDeSoleil();
    if (mur === 'nord') {
      poser(scene, f, place, S.z1 + 0.05, 2.75);
      poser(scene, tache, place, S.z1 + 2.5, 0.02);
      continue;
    }
    const cote = mur === 'ouest' ? 1 : -1;
    f.rotation.y = (cote * Math.PI) / 2;
    poser(scene, f, (mur === 'ouest' ? S.x1 : S.x2) + cote * 0.05, place, 2.75);
    tache.rotation.z = Math.PI / 2;
    poser(scene, tache, (mur === 'ouest' ? S.x1 : S.x2) + cote * 2.4, place + 0.3, 0.021);
  }

  // ---------- Le salon ----------
  const feu = o.panneau('cheminee', 1) ? chemineeImage(o, 0.25) : null;
  if (feu) poser(scene, feu, P.cheminee.x, P.cheminee.z);
  const livres = o.objetPort('bibliotheque', 1.8);
  if (livres) poser(scene, livres, P.bibliotheque.x, P.bibliotheque.z);
  poser(scene, tapis(4, 3.4, '#8a4a6a', '#e8c9a0'), P.tableBasse.x - 0.3, P.tableBasse.z, 0.012);
  poser(scene, canape(), P.canape.x, P.canape.z);
  const planches = o.morceau('panneau_bois', [6, 20, 176, 86]);
  const bois = planches ? new THREE.MeshLambertMaterial({ map: planches }) : BOIS_CLAIR;
  const B = P.tableBasse;
  poser(scene, boite(1.05, 0.1, 1.3, bois), B.x, B.z, 0.45);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) poser(scene, boite(0.1, 0.4, 0.1, BOIS_SOMBRE), B.x + sx * 0.42, B.z + sz * 0.54, 0.2);
  const roman = manuscrit();
  poser(scene, roman, B.x, B.z, 0.515);

  // ---------- La salle à manger ----------
  const T = P.table;
  poser(scene, tapis(3.6, 3.2, '#5a7a8a', '#d8c8a0'), T.x, T.z, 0.013);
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
  poser(scene, boite(2, 1, 0.8, bois), F.x, F.z, 0.5);
  poser(scene, boite(2.12, 0.08, 0.92, BOIS_CLAIR), F.x, F.z, 1.04);
  for (const x of [-0.5, 0.5]) {
    poser(scene, boite(0.86, 0.74, 0.04, BOIS), F.x + x, F.z + 0.42, 0.5);
    poser(scene, boite(0.08, 0.08, 0.06, '#e0b850'), F.x + x - Math.sign(x) * 0.32, F.z + 0.46, 0.5);
  }
  for (const [nom, l, dx] of [['pile_assiettes_5', 0.5, -0.55], ['massif_fleurs', 0.8, 0.45]]) {
    const objet = o.panneau(nom, l, { ombre: false });
    if (objet) poser(scene, objet, F.x + dx, F.z + 0.1, 1.08);
  }
  const plante = o.objetPort('plante_pot', 1.2);
  if (plante) poser(scene, plante, 5.2, 0.4);

  // ---------- Les cartons ----------
  const cartons = P.cartons.map(([x, z, t, i, ouvert, y], k) => {
    const c = carton(t, etiquettes[i], ouvert);
    c.rotation.y = [0.06, -0.12, 0.1, -0.08, 0.14, -0.05][k];
    return poser(scene, c, x, z, y);
  });

  const poussieres = particulesFlottantes({ nombre: 25, boite: [10, 3, 9], centre: [0, 2, 0], couleur: 0xffe8c0, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    carte,
    salle: S,
    cartons,
    roman,
    mettreAJour(dt) {
      temps += dt;
      feu?.userData.animer(temps);
      poussieres.mettreAJour(dt);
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
