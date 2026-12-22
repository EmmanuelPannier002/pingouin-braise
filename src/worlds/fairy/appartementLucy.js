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

const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';

/** Le plan de la pièce : où sont les meubles, ce qui bloque le passage, et les places de la scène d'arrivée. */
export const PLAN_APPARTEMENT = {
  salle: { x1: -6, x2: 6, z1: -5, z2: 6 },
  entree: [0, 4.4],
  milieu: [0.4, 1.8], // où l'on se retrouve après la scène d'arrivée
  cheminee: { x: -2.6, z: -4.5 },
  canape: { x: -4.95, z: -0.6 },
  bureau: { x: 0.75, z: -4.35 },
  tableBasse: { x: -2.9, z: -1 },
  table: { x: 3, z: -1.1 },
  bibliotheque: { x: -5, z: -4.6 },
  buffet: { x: 4.9, z: -4.5 },
  // Fenêtres : [mur, place le long du mur]
  fenetres: [['nord', 0.6], ['nord', 3.85], ['ouest', -0.9], ['ouest', 2.7], ['est', -0.9], ['est', 2.7]],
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
  obstacles: [
    { x1: -6, z1: -5, x2: -4, z2: -4.1 },
    { x1: -4.1, z1: -5, x2: -1.1, z2: -3.8 },
    { x1: 3.7, z1: -5, x2: 6, z2: -3.95 },
    { x1: -6, z1: -2, x2: -4.05, z2: -0.3 },
    { x1: -3.5, z1: -1.7, x2: -2.3, z2: -0.3 },
    { x: 3, z: -1.1, r: 0.85 },
    { x: 4.2, z: -1.1, r: 0.3 },
    { x: 3, z: 0.1, r: 0.3 },
    { x1: 4.4, z1: 1.8, x2: 5.8, z2: 4.3 },
    { x1: -5.7, z1: 2.3, x2: -4.45, z2: 4.6 },
    { x1: -0.3, z1: -5, x2: 1.8, z2: -4 },
    { x: 2.75, z: -4.35, r: 0.55 },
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

/**
 * La fenêtre d'Emmanuel. Au nord, elle donne sur la cathédrale ; sur les côtés, la même vue sans elle (ciel et toits),
 * pour ne pas voir la cathédrale dans trois directions à la fois.
 */
function fenetre(o, mur) {
  const f = o.panneau(mur === 'nord' ? 'fenetre_cathedrale' : 'fenetre_toits', 2.6, { ombre: false });
  // La lumière du dehors : la vue reste claire même loin des lampes.
  if (f) Object.assign(f.material, { emissive: new THREE.Color(0xffffff), emissiveMap: f.material.map, emissiveIntensity: 0.22 });
  return f;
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
    const image = o.objetPort('carton_ouvert', t * 1.5);
    if (image) g.add(image);
    devant = 0;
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
    const f = fenetre(o, mur);
    const tache = tacheDeSoleil();
    if (mur === 'nord') {
      if (f) poser(scene, f, place, S.z1 + 0.05, 1.35);
      poser(scene, tache, place, S.z1 + 2.5, 0.02);
      continue;
    }
    const cote = mur === 'ouest' ? 1 : -1;
    if (f) {
      f.rotation.y = (cote * Math.PI) / 2;
      poser(scene, f, (mur === 'ouest' ? S.x1 : S.x2) + cote * 0.05, place, 1.6);
    }
    tache.rotation.z = Math.PI / 2;
    poser(scene, tache, (mur === 'ouest' ? S.x1 : S.x2) + cote * 2.4, place + 0.3, 0.021);
  }

  // ---------- Le salon ----------
  const feu = o.panneau('cheminee', 1) ? chemineeImage(o, 0.25) : null;
  if (feu) poser(scene, feu, P.cheminee.x, P.cheminee.z);
  const livres = o.objetPort('bibliotheque', 1.8);
  if (livres) poser(scene, livres, P.bibliotheque.x, P.bibliotheque.z);
  poser(scene, tapis(4, 3.4, '#8a4a6a', '#e8c9a0'), P.tableBasse.x - 0.3, P.tableBasse.z, 0.012);
  const canape = o.objetPort('canape_rose', 1.75);
  if (canape) poser(scene, canape, P.canape.x, P.canape.z);
  const planches = o.morceau('panneau_bois', [6, 20, 176, 86]);
  const bois = planches ? new THREE.MeshLambertMaterial({ map: planches }) : BOIS_CLAIR;
  const B = P.tableBasse;
  poser(scene, boite(1.05, 0.1, 1.3, bois), B.x, B.z, 0.45);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) poser(scene, boite(0.1, 0.4, 0.1, BOIS_SOMBRE), B.x + sx * 0.42, B.z + sz * 0.54, 0.2);
  const fleurs = o.panneau('massif_fleurs', 0.7, { ombre: false });
  if (fleurs) poser(scene, fleurs, B.x, B.z, 0.5);

  // Le bureau sous la fenêtre, avec les feuilles du roman, l'encrier et la plume.
  const roman = o.objetPort('bureau', 1.9);
  if (roman) poser(scene, roman, P.bureau.x, P.bureau.z);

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
  const buffet = o.objetPort('buffet', 2);
  if (buffet) poser(scene, buffet, F.x, F.z);
  for (const [nom, l, dx] of [['pile_assiettes_5', 0.5, -0.55], ['chope_biere', 0.32, 0.35], ['chope_biere', 0.32, 0.7]]) {
    const objet = o.panneau(nom, l, { ombre: false });
    if (objet) poser(scene, objet, F.x + dx, F.z + 0.02, 1.2);
  }
  const plante = o.objetPort('plante_pot', 1.2);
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
