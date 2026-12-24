/**
 * Sol de la clairière de combat, en pixel art dessiné en code : un chemin de terre aux bords
 * irréguliers (mousse, gravier, fissures, feuilles mortes), et dessus de petites images debout
 * (herbes, cailloux, fleurs, champignons). Rien en volume : tout reste dans le style des sprites.
 * Le tirage a une graine fixe : le décor est le même à chaque combat et chez les deux joueurs.
 */
import * as THREE from 'three';
import { choisir, choisirPondere, creerHasard } from '../../combat/hasard.js';
import { filtrerDecor } from '../../engine/textures.js';

export const PX = 32; // pixels par unité, comme les sprites
export const PX_PROFONDEUR = 16; // moins en profondeur : le sol est vu de biais, les pixels paraissent ainsi carrés
const LARGEUR = 24;
const PROFONDEUR = 11.5;
const CENTRE_Z = 0.25;

const TERRE = ['#5f4430', '#6f5039', '#7f5e43', '#8d6b4c'];
const MOUSSE = ['#3c5426', '#4d6a2c', '#627f34', '#7c953e'];
const PIERRE = ['#55525a', '#77747a', '#9a968f', '#bdb8a6'];
const FEUILLES = ['#a8612c', '#c08a35', '#8a4a2a', '#8f9a3c'];
const HERBE = ['#466329', '#5f8033', '#7f9f3e', '#a9bd52']; // plus claire que la mousse, pour s'en détacher
const OMBRE = 'rgba(24, 20, 16, 0.4)';
const CONTOUR = '#241a1c';
const CONTOUR_HERBE = '#2c4220'; // un contour noir entre les brins salirait les touffes

/** Places des combattants (voir sceneCombat.js) : on n'y pose rien qui cacherait leurs pieds. */
const PLACES = [
  [2.7, -1.5], [3.3, 0.1], [3.9, 1.7], [2.1, -3.1],
  [-2.7, -1.8], [-3.2, 0.1], [-2.7, 2.0], [-2.7, 1.2], [-3.2, 2.2], [-4.6, -0.4], [-4, 1.1],
]; // prettier-ignore

export function toile(l, h) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const ctx = c.getContext('2d');
  return { c, ctx, point: (x, y, couleur, w = 1, k = 1) => ((ctx.fillStyle = couleur), ctx.fillRect(Math.round(x), Math.round(y), w, k)) };
}

export function texture(c) {
  const t = filtrerDecor(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Bruit doux entre 0 et 1 : de grandes taches irrégulières. */
export function creerBruit(hasard) {
  const n = 64;
  const grille = Array.from({ length: n * n }, hasard);
  const lire = (x, y) => grille[(((y % n) + n) % n) * n + (((x % n) + n) % n)];
  const doux = (t) => t * t * (3 - 2 * t);
  const couche = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [doux(x - i), doux(y - j)];
    return (lire(i, j) * (1 - u) + lire(i + 1, j) * u) * (1 - v) + (lire(i, j + 1) * (1 - u) + lire(i + 1, j + 1) * u) * v;
  };
  return (x, y) => couche(x, y) * 0.65 + couche(x * 2.7 + 9, y * 2.7 + 5) * 0.35;
}

/** Quantité de mousse à cet endroit (> 0 : mousse) : forte aux bords du chemin, par îlots au milieu. */
function creerMousse(bruit) {
  return (x, z) => {
    const bord = Math.max((-3.3 - z) / 1.6, (z - 3.5) / 1.9, (Math.abs(x) - 7.2) / 5);
    return Math.max(bord + (bruit(x * 0.9, z * 1.3) - 0.5) * 1.5, (bruit(x * 0.6 + 30, z * 0.9 + 12) - 0.7) * 3);
  };
}

/** Le chemin, à plat : transparent au-delà de ses bords, où l'herbe du décor prend le relais. */
function peindreChemin(hasard, bruit, mousse, objets) {
  const l = LARGEUR * PX;
  const h = PROFONDEUR * PX_PROFONDEUR;
  const { c, point } = toile(l, h);
  const versPixel = (x, z) => [(x + LARGEUR / 2) * PX, (z - CENTRE_Z + PROFONDEUR / 2) * PX_PROFONDEUR];

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i += 2) {
      const x = i / PX - LARGEUR / 2;
      const z = j / PX_PROFONDEUR - PROFONDEUR / 2 + CENTRE_Z;
      const m = mousse(x, z) + (hasard() - 0.5) * 0.12;
      if (m > 0.95) continue;
      const grain = (hasard() - 0.5) * 0.3;
      if (m > 0) {
        point(i, j, m < 0.07 ? MOUSSE[0] : MOUSSE[Math.min(3, Math.max(0, Math.floor((bruit(x * 2, z * 3) + grain) * 4)))], 2);
      } else {
        const ton = m > -0.08 ? 0 : (bruit(x * 0.8 + 50, z * 1.4) + grain) * 4.4 - 0.2;
        point(i, j, TERRE[Math.min(3, Math.max(0, Math.floor(ton)))], 2);
      }
    }
  }

  const auHasard = () => [(hasard() - 0.5) * LARGEUR, -4.6 + hasard() * 9.4];
  // Fissures dans la terre sèche.
  for (let k = 0; k < 16; k++) {
    const [x, z] = auHasard();
    let [i, j] = versPixel(x, z);
    for (let n = 0; n < 14 && mousse(i / PX - LARGEUR / 2, z) < 0; n++) {
      point(i, j, '#49311f', 2);
      point(i, j + 1, TERRE[3], 2);
      i += 2;
      j += choisir(hasard, [-1, 0, 0, 1]);
    }
  }
  // Gravier : une lumière au-dessus, une ombre dessous.
  for (let k = 0; k < 260; k++) {
    const [x, z] = auHasard();
    if (mousse(x, z) > 0.1) continue;
    const [i, j] = versPixel(x, z);
    const w = choisir(hasard, [2, 2, 3, 4]);
    point(i, j + 1, '#49311f', w + 1);
    point(i, j, choisir(hasard, PIERRE.slice(1)), w);
  }
  // Feuilles mortes tombées des arbres.
  for (let k = 0; k < 110; k++) {
    const [i, j] = versPixel(...auHasard());
    const couleur = choisir(hasard, FEUILLES);
    point(i, j + 1, '#3a281c', 5);
    point(i, j, couleur, 4);
    point(i + 1, j - 1, couleur, 3);
  }
  // Ombre au pied de chaque petit objet, pour qu'il ne flotte pas.
  for (const o of objets) {
    const [i, j] = versPixel(o.x, o.z);
    const w = Math.round(o.dessin.pied * PX);
    point(i - w / 2, j - 1, OMBRE, w, 2);
    point(i - w / 2 + 2, j + 1, OMBRE, w - 2);
  }
  return texture(c);
}

// ---------- Petites images debout ----------

/** Entoure le dessin d'un contour sombre d'un pixel, sauf dessous (il est posé au sol). */
export function cerner({ c, ctx, point }, contour) {
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const plein = (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && data[(y * c.width + x) * 4 + 3] > 0;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (!plein(x, y) && (plein(x - 1, y) || plein(x + 1, y) || plein(x, y + 1))) point(x, y, contour);
    }
  }
  return c;
}

function herbe(hasard, l, h, brins) {
  const t = toile(l, h);
  for (let k = 0; k < brins; k++) {
    const place = (k + 0.5) / brins - 0.5; // du bord gauche au bord droit
    const haut = (h - 3) * (1 - Math.abs(place) * 0.9) * (0.65 + hasard() * 0.35);
    const penche = place * l * 0.55 + (hasard() - 0.5) * 3;
    const ton = k % 3;
    for (let y = 0; y < haut; y++) {
      const v = y / haut;
      const x = l / 2 + place * l * 0.45 + penche * v * v;
      t.point(x, h - 1 - y, HERBE[Math.min(3, Math.floor(v * 2.2) + (ton === 2 ? 1 : 0))], v < 0.55 ? 2 : 1);
    }
  }
  return t;
}

function cailloux(liste, l, h) {
  const t = toile(l, h);
  for (const [cx, rx, ry, moussu] of liste) {
    for (let y = -ry; y <= 0; y++) {
      const demi = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.6)) ** 2));
      for (let x = -demi; x <= demi; x++) {
        const clarte = -x / rx - (y / ry) * 1.5; // lumière en haut à gauche
        const ton = clarte > 1.35 ? 3 : clarte > 0.7 ? 2 : clarte > 0 ? 1 : 0;
        const vert = moussu && y < -ry * 0.55 + ((x * 7) % 3) * 0.8;
        t.point(cx + x, h - 1 + y, (vert ? MOUSSE : PIERRE)[ton]);
      }
    }
  }
  return t;
}

function fleurs(hasard, petale, coeur) {
  const t = herbe(hasard, 20, 17, 7);
  for (const [x, y] of [[5, 7], [11, 4], [16, 8]]) { // prettier-ignore
    t.point(x, y + 1, HERBE[1], 1, 16 - y);
    t.point(x - 1, y, petale, 3);
    t.point(x, y - 1, petale, 1, 3);
    t.point(x, y, coeur);
  }
  return t;
}

/** Dessin en lettres : une lettre = une couleur, un point = transparent. */
function depuisLettres(lignes, couleurs) {
  const t = toile(lignes[0].length, lignes.length);
  lignes.forEach((ligne, y) => [...ligne].forEach((s, x) => couleurs[s] && t.point(x, y, couleurs[s])));
  return t;
}

const CHAMPIGNONS = [
  '................',
  '.....rrrr.......',
  '...rrRwrrr......',
  '..rwRrrrwrd.....',
  '..rrrrwrrdd.....',
  '...ddccsdd.rrr..',
  '.....ccs..rRwrd.',
  '.....ccs..rrrdd.',
  '.....ccs....cs..',
  '....cccs....cs..',
];

const BRANCHE = [
  '......................',
  '.............bb.......',
  '..bb........bb....BB..',
  '...bbBBBBBBBBBBBBBBbb.',
  '.bbbbbbbbbbbbbbbbbb...',
  '..dddddd..ddddddd.....',
];

/** Les dessins : `poids` = fréquence, `pied` = largeur de l'ombre, `partout` = peut pousser hors de la mousse. */
export function dessinerPlantes(hasard) {
  const d = (t, poids, pied, partout = false, contour = CONTOUR) => ({ image: cerner(t, contour), poids, pied, partout });
  const v = (t, poids, pied, partout = false) => d(t, poids, pied, partout, CONTOUR_HERBE);
  return {
    herbeHaute: v(herbe(hasard, 28, 24, 13), 4, 0.5),
    herbeLarge: v(herbe(hasard, 36, 16, 16), 5, 0.75),
    touffe: v(herbe(hasard, 18, 13, 8), 6, 0.35, true),
    brins: v(herbe(hasard, 11, 9, 5), 5, 0.2, true),
    caillou: d(cailloux([[7, 5, 6]], 15, 9), 3, 0.4, true),
    cailloux: d(cailloux([[8, 6, 8], [18, 4, 4]], 25, 11), 3, 0.75, true),
    pierreMoussue: d(cailloux([[13, 11, 12, true], [27, 5, 5]], 35, 15), 1.5, 1),
    fleursBlanches: v(fleurs(hasard, '#e8e4d0', '#d9a531'), 1.5, 0.4),
    fleursBleues: v(fleurs(hasard, '#7f8fd8', '#ecd98a'), 1.5, 0.4),
    champignons: d(depuisLettres(CHAMPIGNONS, { r: '#a83a2c', R: '#cf5a3c', d: '#702428', w: '#efe3c8', c: '#d8c7a0', s: '#9c8662' }), 1, 0.35),
    branche: d(depuisLettres(BRANCHE, { b: '#6b4a30', B: '#94693f', d: '#3f2a1f' }), 1, 0.6, true),
  }; // prettier-ignore
}

/** Tire la place des petits objets : surtout dans la mousse, peu dans la terre, jamais sur un combattant. */
function semer(hasard, mousse, dessins) {
  const objets = [];
  const poids = (partout) => Object.fromEntries(Object.entries(dessins).map(([nom, d]) => [nom, !partout || d.partout ? d.poids : 0]));
  const [dansMousse, dansTerre] = [poids(false), poids(true)];
  for (let essai = 0; essai < 900 && objets.length < 150; essai++) {
    const x = (hasard() - 0.5) * 22;
    const z = -5.4 + hasard() * 10.8;
    const vert = mousse(x, z) > 0.1;
    if (!vert && hasard() > 0.22) continue;
    if (PLACES.some(([px, pz]) => Math.abs(x - px) < 0.95 && z > pz - 0.35 && z < pz + 1.1)) continue;
    if (objets.some((o) => Math.hypot(o.x - x, (o.z - z) * 1.4) < 0.62)) continue;
    const dessin = dessins[choisirPondere(hasard, vert ? dansMousse : dansTerre)];
    objets.push({ x, z, dessin, miroir: hasard() < 0.5 });
  }
  return objets;
}

/** Toutes les petites images réunies en un seul maillage (un seul dessin pour la carte graphique). */
export function planterObjets(dessins, objets, Matiere = THREE.MeshLambertMaterial, couleur = '#ffffff') {
  const marge = 2;
  const liste = Object.values(dessins);
  const l = liste.reduce((s, d) => s + d.image.width + marge, 0);
  const h = Math.max(...liste.map((d) => d.image.height)) + marge;
  const { c, ctx } = toile(l, h);
  let gauche = 0;
  for (const d of liste) {
    ctx.drawImage(d.image, gauche, h - d.image.height);
    d.uv = [gauche / l, (gauche + d.image.width) / l, d.image.height / h];
    gauche += d.image.width + marge;
  }
  const positions = [];
  const uvs = [];
  const normales = [];
  const indices = [];
  objets.forEach(({ x, y = 0, z, dessin, miroir }, k) => {
    const demi = dessin.image.width / PX / 2;
    const haut = dessin.image.height / PX;
    let [u0, u1] = dessin.uv;
    if (miroir) [u0, u1] = [u1, u0];
    positions.push(x - demi, y, z, x + demi, y, z, x + demi, y + haut, z, x - demi, y + haut, z);
    uvs.push(u0, 0, u1, 0, u1, dessin.uv[2], u0, dessin.uv[2]);
    for (let n = 0; n < 4; n++) normales.push(0, 1, 0); // éclairés comme le sol, pour s'y fondre
    indices.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  geo.setIndex(indices);
  return new THREE.Mesh(geo, new Matiere({ map: texture(c), color: couleur, alphaTest: 0.5, alphaToCoverage: true }));
}

/** Le chemin de terre et tout ce qui pousse dessus, à ajouter sur l'herbe du décor. */
export function solClairiere(graine = 11) {
  const hasard = creerHasard(graine);
  const bruit = creerBruit(hasard);
  const mousse = creerMousse(bruit);
  const dessins = dessinerPlantes(hasard);
  const objets = semer(hasard, mousse, dessins);

  const chemin = new THREE.Mesh(
    new THREE.PlaneGeometry(LARGEUR, PROFONDEUR),
    new THREE.MeshLambertMaterial({ map: peindreChemin(hasard, bruit, mousse, objets), alphaTest: 0.5, alphaToCoverage: true }),
  );
  chemin.rotation.x = -Math.PI / 2;
  chemin.position.set(0, 0.02, CENTRE_Z);
  chemin.receiveShadow = true;

  const groupe = new THREE.Group();
  groupe.add(chemin, planterObjets(dessins, objets));
  return groupe;
}
