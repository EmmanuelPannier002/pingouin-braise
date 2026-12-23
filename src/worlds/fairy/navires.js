/**
 * Les bateaux de Hargeon en vrai volume (demande d'Emmanuel : « du relief plutôt qu'une image collée ») : le navire de Bora,
 * son épave, les voiliers marchands, les bateaux de pêche et les barques.
 * Rien n'est redessiné : chaque face reprend un morceau du dessin d'origine (bateau_bora, epave_bora, barque_*). Toutes les
 * places sont données en pixels de ce dessin ; vu de face, le bateau garde donc la silhouette du dessin :
 *  - la coque est galbée (pointue à la proue, ronde au milieu), le dessin projeté sur ses flancs ;
 *  - lisses dorées en saillie, balustres, hublots, pont en planches, cabine avec son toit, mâts et vigies tournés ;
 *  - voiles gonflées, tournées vers la caméra ; haubans et guirlandes tendus d'un bord à l'autre.
 * Un bateau = trois ou quatre formes fusionnées. Il est posé sur y = 0 (le bas du dessin), proue vers la gauche, centré.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { creerForme, lirePixels } from './volumesVille.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;

/** Ligne brisée [[x, y], …] triée en x : y à cet endroit. */
function suivre(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let k = 1; k < points.length; k++) {
    const [[x0, y0], [x1, y1]] = [points[k - 1], points[k]];
    if (x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return points[points.length - 1][1];
}

/** Point à la part t (0 à 1) d'une ligne brisée quelconque. */
function long(points, t) {
  const k = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
  const f = t * (points.length - 1) - k;
  return [lerp(points[k][0], points[k + 1][0], f), lerp(points[k][1], points[k + 1][1], f)];
}

/** Surface tendue entre quatre bords (haut et bas de gauche à droite, gauche et droite de haut en bas). */
function tendre({ haut, bas, gauche, droite }) {
  return (a, b) => {
    const [h, d, g, r] = [long(haut, a), long(bas, a), long(gauche, b), long(droite, b)];
    const [hg, hd, bg, bd] = [haut[0], haut[haut.length - 1], bas[0], bas[bas.length - 1]];
    return [0, 1].map((i) => lerp(h[i], d[i], b) + lerp(g[i], r[i], a) - lerp(lerp(hg[i], hd[i], a), lerp(bg[i], bd[i], a), b));
  };
}

// ---------------------------------------------------------------------------
// Les plans (en pixels du dessin)
// ---------------------------------------------------------------------------

const BORA = {
  image: 'bateau_bora',
  taille: [496, 400],
  coques: [
    {
      x: [96, 484],
      bas: 399,
      lisse: [[96, 303], [120, 308], [176, 311], [186, 320], [222, 321], [300, 325], [356, 326], [369, 311], [484, 311]],
      etrave: [[300, 96], [340, 100], [360, 108], [380, 119], [399, 136]],
      poupe: [[311, 484], [322, 474], [337, 455], [360, 441], [380, 432], [399, 421]],
      main: [[112, 288], [133, 285], [180, 285], [190, 294], [275, 297], [352, 301], [362, 289], [484, 289]],
    },
  ],
  ceinture: { x: [124, 436], y: 357, h: 8 },
  hublots: [[205, 346], [252, 346], [302, 346], [352, 346]],
  figure: [64, 274, 46, 72],
  beaupre: [[3, 227], [138, 281]],
  cabine: { murs: [[366, 249], [472, 249], [472, 288], [366, 288]], pied: 311, profondeur: 0.6, toits: [[352, 424, 246, 223], [410, 488, 244, 212]] },
  mats: [
    { pied: [209, 322], haut: [209, 0], vigie: 40, haubans: 246 },
    { pied: [337, 326], haut: [337, 21], vigie: 60, haubans: 372 },
  ],
  vergues: [
    { mat: 0, de: [140, 107], a: [254, 95] },
    { mat: 0, de: [140, 190], a: [214, 175], fin: true },
    { mat: 1, de: [275, 128], a: [385, 120] },
  ],
  voiles: [
    { mat: 0, haut: [[145, 111], [192, 106], [241, 103]], bas: [[130, 190], [150, 176], [180, 168], [205, 171], [229, 178]], gauche: [[145, 111], [133, 135], [127, 160], [130, 190]], droite: [[241, 103], [232, 135], [227, 160], [229, 178]] },
    { mat: 0, haut: [[80, 251], [100, 226], [125, 206], [165, 190], [211, 181]], bas: [[80, 251], [120, 254], [160, 264], [196, 281]], gauche: [[80, 251], [80, 251]], droite: [[211, 181], [200, 215], [193, 245], [196, 281]] },
    { mat: 1, haut: [[284, 132], [330, 128], [376, 125]], bas: [[265, 242], [290, 222], [315, 217], [345, 222], [370, 231]], gauche: [[284, 132], [265, 165], [260, 200], [265, 242]], droite: [[376, 125], [365, 160], [362, 200], [370, 231]] },
  ],
  guirlandes: [
    { de: [18, 226], a: [188, 62], creux: 16, lanternes: [[0.16, 1], [0.32, 0], [0.47, 1], [0.62, 0]] },
    { de: [236, 48], a: [312, 64], creux: 14, lanternes: [[0.18, 1], [0.48, 0], [0.8, 0]] },
    { de: [362, 74], a: [447, 186], creux: 22, lanternes: [[0.35, 0], [0.58, 0], [0.8, 1]] },
  ],
  pendantes: [[28, 262, 0], [485, 248, 1]],
};

const EPAVE = {
  image: 'epave_bora',
  taille: [486, 362],
  brise: true,
  coques: [
    {
      x: [92, 246],
      bas: 349,
      lisse: [[92, 266], [130, 273], [180, 291], [205, 298], [246, 317]],
      etrave: [[266, 92], [290, 99], [310, 106], [330, 114], [349, 124]],
      poupe: [[298, 246], [320, 250], [349, 232]],
      main: [[112, 240], [150, 249], [205, 262]],
      bouge: { lacet: 0.16, gite: -0.13 },
      ouvert: 'droite',
    },
    {
      x: [252, 482],
      bas: 355,
      lisse: [[252, 322], [300, 315], [380, 299], [396, 284], [440, 274], [482, 263]],
      etrave: [[263, 252], [322, 252], [340, 268], [355, 300]],
      poupe: [[263, 482], [280, 478], [310, 462], [340, 455], [355, 440]],
      main: [[326, 285], [362, 278], [372, 267], [430, 255], [478, 242]],
      bouge: { lacet: -0.12, gite: 0.05 },
      ouvert: 'gauche',
    },
  ],
  hublots: [[199, 321], [366, 322]],
  figure: null,
  beaupre: [[3, 194], [128, 252]],
  cabine: { murs: [[348, 236], [462, 203], [466, 247], [352, 272]], pied: 298, profondeur: 0.6, coque: 1, toits: [] },
  mats: [
    { pied: [139, 278], haut: [195, 2], vigie: 0.13, coque: 0 },
    { pied: [281, 318], haut: [326, 44], vigie: 0.16, coque: 1 },
  ],
  vergues: [
    { mat: 0, de: [118, 83], a: [236, 118] },
    { mat: 1, de: [278, 140], a: [320, 155], fin: true },
  ],
  voiles: [
    { mat: 0, haut: [[118, 88], [170, 102], [226, 121]], bas: [[84, 188], [140, 205], [200, 216]], gauche: [[118, 88], [98, 125], [84, 188]], droite: [[226, 121], [218, 160], [200, 216]] },
    { mat: 1, haut: [[262, 152], [280, 150], [300, 148]], bas: [[184, 262], [235, 258], [304, 232]], gauche: [[262, 152], [232, 200], [184, 262]], droite: [[300, 148], [300, 190], [304, 232]] },
  ],
  guirlandes: [
    { de: [18, 196], a: [168, 58], creux: 20, lanternes: [[0.4, 1]] },
    { de: [212, 50], a: [292, 80], creux: 26, lanternes: [] },
  ],
  pendantes: [[34, 248, 1], [465, 200, 1]],
};

/** Barques : le bord supérieur de la coque, au-dessus duquel le dessin montre déjà l'intérieur. */
const BARQUES = {
  barque_rames: { taille: [384, 109], droite: true, x: [4, 380], bas: 107, lisse: [[4, 38], [50, 46], [110, 52], [200, 57], [290, 50], [340, 34], [380, 4]], etrave: [[4, 3], [40, 4], [70, 12], [107, 34]], poupe: [[4, 381], [35, 368], [70, 342], [107, 296]] },
  barque_bleue: { taille: [192, 89], x: [4, 188], bas: 87, lisse: [[4, 10], [30, 36], [60, 46], [110, 46], [188, 43]], etrave: [[10, 4], [36, 12], [60, 20], [87, 31]], poupe: [[43, 188], [60, 185], [87, 180]] },
};
BARQUES.barque_bois = BARQUES.barque_bleue;

// ---------------------------------------------------------------------------
// Couleurs : les voiliers du port reprennent le navire de Bora, repeint
// ---------------------------------------------------------------------------

/** voile et bande : couleurs du tissu ; lisse : ce qui était doré ; coque : peinture du flanc. */
const PEINTURES = {
  marchand: { voile: '#f3e6c8', bande: '#c4483a', lisse: '#c98a4a', coque: '#3f6d9c' },
  goelette: { voile: '#f6efe0', bande: '#4d86b8', lisse: '#d8b27a', coque: '#a8443a' },
  cotre: { voile: '#e9c98f', bande: null, lisse: '#e8dcc0', coque: '#3f7a62' },
};

const repeintes = new WeakMap();
function repeindre(texture, nom) {
  if (!repeintes.has(texture)) repeintes.set(texture, {});
  const faites = repeintes.get(texture);
  if (faites[nom]) return faites[nom];
  const P = PEINTURES[nom];
  const { image } = texture;
  const t = document.createElement('canvas');
  t.width = image.width;
  t.height = image.height;
  const ctx = t.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const lu = ctx.getImageData(0, 0, t.width, t.height);
  const d = lu.data;
  const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  const [voile, bande, lisse, coque] = [P.voile, P.bande, P.lisse, P.coque].map((c) => c && rgb(c));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [r, v, b] = [d[i], d[i + 1], d[i + 2]];
    const [x, y] = [(i / 4) % t.width, Math.floor(i / 4 / t.width)];
    const max = Math.max(r, v, b);
    let vers = null;
    let force = 0;
    // Le mât, dont une bande habille tous les bois ronds, garde sa couleur.
    const mat = x >= 200 && x <= 220 && y > 182;
    const tissu = !mat && max > 45 && (b > v + 14 || (y < 285 && b > v * 0.95 && r > v * 1.25));
    if (tissu) {
      // Le tissu violet : du clair au foncé, avec des bandes de couleur sur les voiles ; le toit prend celle des bandes.
      const toit = x > 350 && y > 205;
      vers = bande && (toit || Math.floor((x + y * 0.12) / 17) % 3 === 0) ? bande : voile;
      force = 0.36 + 0.72 * Math.min(1, max / 215);
    } else if (r > 120 && r > b * 1.9 && !(max > 235 && v > 175)) {
      vers = lisse;
      force = 0.25 + 0.8 * (max / 255);
    } else if (y > 326 && y < 358 && max > 40 && max < 150) {
      vers = coque;
      force = 0.25 + 1.05 * (max / 165);
    }
    if (!vers) continue;
    for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, vers[k] * force);
  }
  ctx.putImageData(lu, 0, 0);
  const tex = filtrerDecor(new THREE.CanvasTexture(t));
  tex.colorSpace = THREE.SRGBColorSpace;
  return (faites[nom] = tex);
}

/** Pour l'épave : seulement le tissu violet des voiles déchirées, sans le mât ni les cordages dessinés derrière. */
const tissus = new WeakMap();
function tissuSeul(texture) {
  if (tissus.has(texture)) return tissus.get(texture);
  const { l, h, data } = lirePixels(texture.image);
  const violet = new Uint8Array(l * h);
  for (let k = 0; k < l * h; k++) violet[k] = data[k * 4 + 3] > 127 && data[k * 4 + 2] > data[k * 4 + 1] + 16 ? 1 : 0;
  const t = document.createElement('canvas');
  t.width = l;
  t.height = h;
  const ctx = t.getContext('2d');
  const sortie = ctx.createImageData(l, h);
  sortie.data.set(data);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < l; x++) {
      let garde = false;
      for (let dy = -2; dy <= 2 && !garde; dy++) for (let dx = -2; dx <= 2 && !garde; dx++) garde = Boolean(violet[(y + dy) * l + x + dx]);
      if (!garde) sortie.data[(y * l + x) * 4 + 3] = 0;
    }
  }
  ctx.putImageData(sortie, 0, 0);
  const tex = filtrerDecor(new THREE.CanvasTexture(t));
  tex.colorSpace = THREE.SRGBColorSpace;
  tissus.set(texture, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Morceaux communs
// ---------------------------------------------------------------------------

/** La coque d'un plan : ses mesures, du bord du pont jusqu'à la quille. */
function mesurer(C, demi, { poupe = 0.82, fond = 0.42 } = {}) {
  /** Demi-largeur à la part a de la longueur (0 = proue) et b de la hauteur (0 = pont). */
  const demiLargeur = (a, b) => {
    // Une épave est coupée net au milieu : la cassure reste large.
    const avant = C.ouvert === 'gauche' ? 1 : Math.sqrt(Math.max(0, 1 - (1 - clamp(a / 0.42, 0, 1)) ** 2));
    const arriere = C.ouvert === 'droite' ? 1 : lerp(1, poupe, smoothstep(a, 0.65, 1));
    return demi * avant * arriere * (1 - fond * b ** 2.8);
  };
  const lisse = (px) => suivre(C.lisse, px);
  const bords = (py) => [suivre(C.etrave, py), suivre(C.poupe, py)];
  return {
    demiLargeur,
    lisse,
    bords,
    /** Demi-largeur au droit d'un pixel du dessin. */
    en(px, py = lisse(px)) {
      const [g, d] = bords(py);
      return demiLargeur(clamp((px - g) / (d - g), 0, 1), clamp((py - lisse(px)) / (C.bas - lisse(px)), 0, 1));
    },
  };
}

/** Outils de dessin d'une forme, en pixels du dessin (x vers la droite, y vers le bas) et en unités pour la profondeur z. */
function outils(f, [l, h], u) {
  const p3 = (px, py, z) => [(px - l / 2) * u, (h - py) * u, z];
  const flanc = (C, M) => {
    for (const cote of [1, -1]) {
      f.grille(36, 10, (a, b) => {
        // De l'autre bord, on tourne dans l'autre sens : la face reste vers l'extérieur.
        const s = cote > 0 ? a : 1 - a;
        const py = lerp(M.lisse(lerp(C.x[0], C.x[1], s)), C.bas, b);
        const [g, d] = M.bords(py);
        const px = lerp(g, d, s);
        return { p: p3(px, py, cote * M.demiLargeur(s, b)), px: [clamp(px, g + 2.5, d - 2.5), py], t: 1.12 - 0.3 * b };
      });
    }
    // Le tableau arrière, fermé d'un bord à l'autre.
    if (C.ouvert === 'droite') return;
    f.grille(8, 6, (a, b) => {
      const py = lerp(M.lisse(C.x[1]), C.bas, b);
      const px = M.bords(py)[1];
      return { p: p3(px, py, lerp(1, -1, a) * M.demiLargeur(1, b)), px: [px - 6 - 44 * Math.abs(a - 0.5) * 2, Math.min(py, C.bas - 3)], t: 0.85 };
    });
  };
  /** Une lisse en saillie le long des deux bords : y(px) en haut, h de haut, e d'épaisseur. */
  const lisse = (M, x0, x1, y, haut, e, { prise = null, t = 1.15 } = {}) => {
    const n = Math.max(6, Math.round((x1 - x0) / 9));
    for (const cote of [1, -1]) {
      f.grille(n, 4, (a, b) => {
        const px = lerp(x0, x1, a);
        const py = y(px);
        const z = M.en(px, Math.max(py, M.lisse(px)));
        const [dy, dz, ligne] = [[0, -e, 0.1], [0, e, 0.3], [haut, e, 0.9], [haut, -e, 1], [0, -e, 0.1]][Math.round(b * 4)];
        const image = prise ? [prise[0] + ((px - x0) % prise[2]), prise[1] + ligne * prise[3]] : [px, py + ligne * haut];
        return { p: p3(px, py + dy, cote * Math.max(0.02, z + dz)), px: image, t: b < 0.3 ? t * 1.25 : t };
      });
    }
  };
  /** Barre ronde entre deux points de l'espace, prise dans une bande [x, y, l, h] du dessin. */
  const barre = (A, B, r0, r1, [x, y, dl, dh], { faces = 7, pas = null, t = 1.1 } = {}) => {
    const [a3, b3] = [new THREE.Vector3(...A), new THREE.Vector3(...B)];
    const axe = b3.clone().sub(a3);
    const longueur = axe.length();
    axe.normalize();
    const cote = new THREE.Vector3(0, 0, 1).cross(axe);
    if (cote.lengthSq() < 0.01) cote.set(1, 0, 0);
    cote.normalize();
    const face = axe.clone().cross(cote).normalize();
    const n = pas ? Math.max(1, Math.round(longueur / pas)) : 1;
    // Un bout de bande par tronçon : le dessin n'est pas étiré sur toute la longueur.
    for (let k = 0; k < n; k++) {
      f.grille(faces, 1, (s, b) => {
        const v = (k + b) / n;
        const angle = s * Math.PI * 2;
        const r = lerp(r0, r1, v);
        const q = a3.clone().addScaledVector(axe, v * longueur).addScaledVector(cote, Math.cos(angle) * r).addScaledVector(face, -Math.sin(angle) * r);
        return { p: q.toArray(), px: [x + (0.5 + 0.45 * Math.cos(angle)) * dl, y + (k % 2 ? 1 - b : b) * dh], t };
      });
    }
  };
  /** Forme tournée autour d'un axe vertical : profil [[py, rayon en px], …], le dessin projeté de face. */
  const tourner = (axe, z, profil, { faces = 14, decale = [0, 0], t = 1.15 } = {}) => {
    f.grille(faces, profil.length - 1, (a, b) => {
      const [py, r] = profil[Math.round(b * (profil.length - 1))];
      const angle = (a - 0.5) * Math.PI * 2;
      return { p: p3(axe + decale[0] + Math.sin(angle) * r, py + decale[1], z + Math.cos(angle) * r * u), px: [axe + Math.sin(angle) * r * 0.88, py], t };
    });
  };
  return { p3, flanc, lisse, barre, tourner };
}

/** Matières d'un bateau. La nuit, ses lanternes l'éclairent : sans cela, il est tout noir devant la mer. */
function matiere(map, nuit, options = {}) {
  return new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, ...(nuit ? { emissiveMap: map, emissive: new THREE.Color(nuit) } : {}), ...options });
}

/** Le pont en planches, d'un bord à l'autre, en suivant les marches de la lisse. */
function pontDePlanches(C, M, [l, h], u, baisse = 3) {
  const f = creerForme(1, 1);
  const n = 48;
  f.grille(n, 2, (a, b) => {
    const px = lerp(C.x[0] + 2, C.x[1] - 1, a);
    const z = lerp(-1, 1, b) * M.en(px) * 0.99;
    // Un carreau de planches pour 4 unités ; les planches courent le long du bateau.
    return { p: [(px - l / 2) * u, (h - M.lisse(px) - baisse) * u, z], px: [z / 4, (px * u) / 4], t: 0.8 + 0.35 * Math.min(1, 1 - Math.abs(b - 0.5)) };
  });
  return f.finir(0.4);
}

/**
 * Écume et ombre à la ligne de flottaison, à poser sur l'eau (elle ne tangue pas avec le bateau).
 * longueur, largeur : celles de la coque au ras de l'eau ; proue à gauche.
 */
export function sillage(longueur, largeur, nuit = false) {
  const g = new THREE.Group();
  // L'ombre sur l'eau, puis l'écume : opaque contre la coque, elle se fond vers le large.
  for (const [marge, couleur, force, y] of [[1.1, '#05304f', 0.55, 0.02], [0.24, nuit ? '#7fa6cf' : '#d4f0fa', nuit ? 0.45 : 0.7, 0.035]]) {
    const n = 72;
    const [pos, col, ind] = [[], [], []];
    const c = new THREE.Color(couleur);
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const [cos, sin] = [-Math.cos(a), Math.sin(a)];
      // Une amande : pointue vers la proue, plus carrée à la poupe.
      const x = cos * (longueur / 2);
      const z = Math.sign(sin) * Math.abs(sin) ** (cos > 0 ? 0.55 : 0.9) * (largeur / 2);
      const m = marge * (1 + 0.22 * Math.sin(a * 9) + 0.13 * Math.sin(a * 16 + 1));
      for (const [e, dehors, o] of [[0.82, 0, force], [1, 0, force], [1, m * 0.45, force * 0.5], [1, m, 0]]) {
        pos.push(x * e + cos * dehors, 0, z * e + sin * dehors);
        col.push(c.r, c.g, c.b, o);
      }
      if (k < n) for (let r = 0; r < 3; r++) ind.push(k * 4 + r, k * 4 + r + 1, k * 4 + r + 4, k * 4 + r + 4, k * 4 + r + 1, k * 4 + r + 5);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geo.setIndex(ind);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.position.y = y;
    m.renderOrder = y * 10;
    g.add(m);
  }
  return g;
}

const LANTERNES = [new THREE.Color('#ff6fc4'), new THREE.Color('#ffc84a')];

// ---------------------------------------------------------------------------
// Les navires
// ---------------------------------------------------------------------------

/**
 * Un voilier en volume. Renvoie null si son dessin manque.
 * @param {Record<string, THREE.Texture>} TX
 * @param {{ epave?: boolean, largeur?: number, peinture?: 'marchand'|'goelette'|'cotre', nuit?: boolean, vent?: number }} o
 *   largeur : celle du dessin entier, beaupré compris ; vent : orientation des voiles (radians), 0 = face à la caméra.
 */
export function navire(TX, { epave = false, largeur = 17, peinture = null, nuit = false, vent = 0.38 } = {}) {
  const D = epave ? EPAVE : BORA;
  if (!TX[D.image]?.image || !TX.bateau_bora?.image) return null;
  const [l, h] = D.taille;
  const u = largeur / l;
  const demi = largeur * 0.15;
  const peint = (t) => (peinture ? repeindre(t, peinture) : t);
  const map = peint(TX[D.image]);
  const lueur = nuit ? (peinture ? '#4c4a60' : '#8a7f9a') : null;
  const corps = new THREE.Group();

  // Chaque moitié de l'épave a sa propre inclinaison : tout ce qu'elle porte (mât, cabine) penche avec elle.
  D.coques.forEach((C, moitie) => {
    const M = mesurer(C, demi, D.brise ? { fond: 0.3 } : {});
    const f = creerForme(l, h);
    const O = outils(f, D.taille, u);
    // Mâts, vergues et cordages : pris dans le dessin du navire intact, où ils sont droits.
    const bois = creerForme(...BORA.taille);
    const B = outils(bois, BORA.taille, u);
    const deBois = (px, py, z = 0) => O.p3(px, py, z);
    const lumiere = creerForme(1, 1);
    const tissu = creerForme(l, h);
    const ici = (o) => !D.brise || (o.coque ?? 0) === moitie;
    const MAT = [204, 216, 12, 48];
    const OR = [160, 100, 60, 7];
    const CORDE = [165, 101, 40, 4];

    O.flanc(C, M);
    // La grosse lisse du pont, et la main courante sur ses balustres.
    O.lisse(M, C.x[0] + 1, C.x[1], (px) => M.lisse(px) - 1, 8, 0.13);
    const main = (px) => suivre(C.main, px);
    const [m0, m1] = [C.main[0][0], C.main[C.main.length - 1][0]];
    O.lisse(M, m0, m1, main, 5, 0.09);
    const ecart = 10.5;
    for (let px = m0 + 4; px < m1; px += ecart) {
      const z = M.en(px);
      // Dans l'épave, il manque des balustres.
      const manque = D.brise && Math.sin(px * 7.3) > 0.55;
      for (const cote of [1, -1]) if (!manque) B.barre(deBois(px, main(px) + 3, cote * z), deBois(px, M.lisse(px), cote * z), 0.075 * (largeur / 17), 0.095 * (largeur / 17), [291, 304, 6, 16], { faces: 5, t: 1.25 });
    }
    if (D.ceinture) O.lisse(M, D.ceinture.x[0], D.ceinture.x[1], () => D.ceinture.y, D.ceinture.h, 0.07);

    // Hublots : un anneau en saillie, une vitre qui brille.
    for (const [px, py] of D.hublots) {
      if (px < C.x[0] || px > C.x[1]) continue;
      const z = M.en(px, py);
      f.grille(14, 3, (a, b) => {
        const angle = a * Math.PI * 2;
        const [r, dz] = [[11, 0], [10, 0.16], [7, 0.16], [6, 0.02]][Math.round(b * 3)];
        return { p: O.p3(px - Math.cos(angle) * r, py - Math.sin(angle) * r, z + dz), px: [px - Math.cos(angle) * Math.max(r, 7), py - Math.sin(angle) * Math.max(r, 7)], t: 1.25 };
      });
      f.grille(1, 1, (a, b) => ({ p: O.p3(px + (a - 0.5) * 13, py + (b - 0.5) * 13, z + 0.05), px: [px + (a - 0.5) * 11, py + (b - 0.5) * 11], t: D.brise ? 0.8 : 1.5 }));
    }

    // Les volutes de la proue : une pièce sculptée, épaisse, dans l'axe du bateau.
    if (D.figure) {
      const [x, y, dl, dh] = D.figure;
      for (let k = 0; k <= 5; k++) f.grille(1, 1, (a, b) => ({ p: O.p3(x + a * dl, y + b * dh, (k / 5 - 0.5) * 0.44), px: [x + a * dl, y + b * dh], t: k === 5 ? 1.15 : 0.6 }));
    }
    if (moitie === 0) {
      const [de, a] = D.beaupre;
      B.barre(deBois(de[0], de[1]), deBois(a[0], a[1]), 0.14 * (largeur / 17), 0.36 * (largeur / 17), MAT, { pas: 1.8, t: 1.35 });
      B.barre(deBois(de[0], de[1]), deBois(lerp(de[0], a[0], 0.09), lerp(de[1], a[1], 0.09)), 0.2 * (largeur / 17), 0.2 * (largeur / 17), OR, { t: 1.3 });
    }

    // Cabine : quatre murs, une corniche dorée, un toit en croupe.
    const K = D.cabine;
    if (K && ici(K)) {
      const prof = demi * K.profondeur;
      const [HG, HD, BD, BG] = K.murs;
      const mur = (px0, px1, z0, z1, prise0, prise1, t) => {
        f.grille(4, 2, (a, b) => {
          const px = lerp(px0, px1, a);
          const s = (px - HG[0]) / (HD[0] - HG[0]);
          const [hy, by] = [lerp(HG[1], HD[1], s), lerp(BG[1], BD[1], s)];
          const [py, image] = b < 0.4 ? [hy, 0] : b < 0.9 ? [by, 1] : [Math.max(by, M.lisse(px) + 4), 0.72];
          const si = lerp(prise0, prise1, a);
          return { p: O.p3(px, py, lerp(z0, z1, a)), px: [lerp(HG[0], HD[0], si), lerp(lerp(HG[1], HD[1], si), lerp(BG[1], BD[1], si), image)], t };
        });
      };
      mur(HG[0], HD[0], prof, prof, 0, 1, 1.2);
      mur(HD[0], HG[0], -prof, -prof, 0, 1, 0.9);
      mur(HD[0], HD[0], prof, -prof, 0.5, 1, 0.95);
      mur(HG[0], HG[0], -prof, prof, 0, 0.5, 0.95);
      // Montants d'angle et entre les fenêtres.
      for (const s of D.brise ? [0, 0.62, 1] : [0, 0.5, 1]) {
        const px = lerp(HG[0], HD[0], s);
        const [hy, by] = [lerp(HG[1], HD[1], s), Math.max(lerp(BG[1], BD[1], s), M.lisse(px))];
        for (const z of [prof, -prof]) B.barre(deBois(px, hy, z), deBois(px, by, z), 0.1 * (largeur / 17), 0.1 * (largeur / 17), OR, { faces: 5, t: 1.2 });
      }
      // Corniche.
      const [g0, g1] = [HG[0] - 9, HD[0] + 11];
      const yc = (px) => lerp(HG[1], HD[1], (px - HG[0]) / (HD[0] - HG[0])) - 5;
      const zc = prof + 0.22 * (largeur / 17);
      for (const [A, Z] of [[[g0, zc], [g1, zc]], [[g0, -zc], [g1, -zc]], [[g0, -zc], [g0, zc]], [[g1, -zc], [g1, zc]]]) {
        B.barre(deBois(A[0], yc(A[0]), A[1]), deBois(Z[0], yc(Z[0]), Z[1]), 0.14 * (largeur / 17), 0.14 * (largeur / 17), OR, { faces: 6, pas: 1.6, t: 1.2 });
      }
      for (const [x0, x1, bas, haut] of K.toits) {
        const [zb, zh] = [zc, zc * 0.16];
        const retrait = (x1 - x0) * 0.2;
        // Les quatre pans ; les tuiles violettes du dessin se répètent en miroir.
        for (const [A, Z, Ah, Zh] of [
          [[x0, zb], [x1, zb], [x0 + retrait, zh], [x1 - retrait, zh]],
          [[x1, -zb], [x0, -zb], [x1 - retrait, -zh], [x0 + retrait, -zh]],
          [[x0, -zb], [x0, zb], [x0 + retrait, -zh], [x0 + retrait, zh]],
          [[x1, zb], [x1, -zb], [x1 - retrait, zh], [x1 - retrait, -zh]],
          [[x0 + retrait, zh], [x1 - retrait, zh], [x0 + retrait, -zh], [x1 - retrait, -zh]],
        ]) {
          const plat = Math.abs(Ah[1]) === Math.abs(A[1]);
          f.grille(8, 4, (a, b) => {
            const bas3 = [lerp(A[0], Z[0], a), lerp(A[1], Z[1], a)];
            const haut3 = [lerp(Ah[0], Zh[0], a), lerp(Ah[1], Zh[1], a)];
            // Le toit se relève au bord, comme sur le dessin.
            const monte = plat || (A[1] === zh && Ah[1] === -zh) ? 1 : (1 - b) ** 0.8;
            return { p: O.p3(lerp(haut3[0], bas3[0], b), lerp(bas, haut, monte), lerp(haut3[1], bas3[1], b)), px: [432 + 40 * Math.abs(((a * 2.5) % 2) - 1), 223 + 15 * Math.abs(((b * 2 + 0.05) % 2) - 1)], t: 1.25 - 0.3 * b };
          });
          B.barre(deBois(A[0], bas, A[1]), deBois(Ah[0], haut, Ah[1]), 0.09 * (largeur / 17), 0.09 * (largeur / 17), OR, { faces: 5, t: 1.2 });
        }
      }
      if (!D.brise) {
        B.tourner(447, 0, [[178, 2], [184, 8], [190, 8], [196, 4], [203, 6], [212, 6]]);
        for (const z of [zc, -zc]) B.tourner(478, z, [[200, 2], [206, 7], [212, 7], [218, 4], [244, 4]]);
      } else {
        // Le toit effondré : des chevrons cassés, et un pan de tuiles qui pend encore.
        for (let k = 0; k < 7; k++) {
          const s = k / 6;
          const px = lerp(HG[0] - 4, HD[0], s);
          const y = yc(px);
          const casse = 0.45 + 0.5 * Math.abs(Math.sin(k * 2.7));
          B.barre(deBois(px, y, zc), deBois(px + 5 * Math.sin(k), y - 34 * casse, zc * (1 - casse)), 0.11, 0.07, MAT, { faces: 5, t: 1.2 });
          if (k % 2) B.barre(deBois(px, y, -zc), deBois(px - 4, y - 24 * casse, -zc * (1 - casse * 0.7)), 0.11, 0.07, MAT, { faces: 5, t: 1.1 });
        }
        f.grille(6, 3, (a, b) => ({ p: O.p3(lerp(352, 392, a) - b * 3, lerp(204, yc(lerp(352, 392, a)), b) - a * 8 * (1 - b), lerp(0.25, 1, b) * zc), px: [lerp(352, 372, a), lerp(200, 218, b)], t: 1.1 }), (a, b) => b > 0.35 || Math.sin(a * 17) > -0.2);
      }
    }

    // Mâts et vigies.
    D.mats.forEach((mat) => {
      if (!ici(mat)) return;
      const pied = [mat.pied[0], M.lisse(mat.pied[0]) + 4];
      const e = largeur / 17;
      if (!D.brise) {
        const x = mat.pied[0];
        const y = mat.haut[1];
        const v = mat.vigie;
        // Le dessin du mât, là où aucune voile ne le cache, sert pour toute sa hauteur.
        B.barre(deBois(x, pied[1]), deBois(x, y + 18), 0.3 * e, 0.24 * e, MAT, { faces: 10, pas: 2.1 * e, t: 1.25 });
        B.tourner(x, 0, [[y + 1, 2], [y + 5, 6], [y + 11, 9], [y + 16, 7], [y + 21, 4], [y + 27, 6], [y + 30, 6]]);
        B.tourner(x, 0, [[v - 1, 8], [v - 1, 27], [v + 4, 28], [v + 6, 20], [v + 19, 19], [v + 20, 23], [v + 25, 22], [v + 27, 8]], { faces: 18 });
        B.tourner(x, 0, [[pied[1] - 30, 9], [pied[1] - 28, 12], [pied[1] - 20, 11], [pied[1] - 18, 13], [pied[1] - 2, 15]], { decale: [0, 0] });
        // Haubans : quatre cordes de la vigie à chaque bord, et leurs échelons.
        for (const cote of [1, -1]) {
          const bas = [0, 1, 2, 3].map((k) => {
            const px = mat.haubans - 34 + k * 17;
            return deBois(px, suivre(C.main, px), cote * M.en(px));
          });
          const haut = [0, 1, 2, 3].map((k) => deBois(x - 9 + k * 6, v + 26, cote * 0.3 * e));
          bas.forEach((p, k) => B.barre(haut[k], p, 0.035 * e, 0.045 * e, CORDE, { faces: 4, t: 1.3 }));
          for (let r = 2; r < 17; r++) {
            const s = r / 17;
            const [A, Z] = [0, 3].map((k) => haut[k].map((c, i) => lerp(c, bas[k][i], s)));
            B.barre(A, Z, 0.025 * e, 0.025 * e, CORDE, { faces: 3, t: 1.1 });
          }
        }
        return;
      }
      // Épave : le mât penche ; sa vigie avec lui, à moitié arrachée.
      const [P, H] = [deBois(...pied), deBois(...mat.haut)];
      B.barre(P, H, 0.36, 0.2, MAT, { faces: 9, pas: 2.1, t: 1.15 });
      const milieu = P.map((c, i) => lerp(H[i], c, mat.vigie));
      const penche = Math.atan2(H[0] - P[0], H[1] - P[1]);
      const v = 40;
      const profil = [[0, 8], [0, 26], [5, 26], [6, 19], [19, 18], [20, 21], [25, 20], [26, 8]];
      bois.grille(16, profil.length - 1, (a, b) => {
        const [py, r] = profil[Math.round(b * (profil.length - 1))];
        const angle = (a - 0.5) * Math.PI * 2;
        const [dx, dy] = [Math.sin(angle) * r * u, -py * u];
        return { p: [milieu[0] + dx * Math.cos(penche) + dy * Math.sin(penche), milieu[1] - dx * Math.sin(penche) + dy * Math.cos(penche), Math.cos(angle) * r * u], px: [209 + Math.sin(angle) * r * 0.9, v + py], t: 1 };
      }, (a, b) => b > 0.75 || a < 0.72 || a > 0.9);
      // Deux éclats de bois à la cime, et des cordages rompus.
      B.barre(H, [H[0] + 0.5, H[1] + 0.45, 0.2], 0.09, 0.02, MAT, { faces: 4 });
      B.barre(H, [H[0] - 0.12, H[1] + 0.6, -0.1], 0.1, 0.02, MAT, { faces: 4 });
      for (const [dx, cote] of [[-26, 1], [18, 1], [30, -1], [-14, -1]]) {
        const px = clamp(mat.pied[0] + dx, C.x[0] + 12, C.x[1] - 12);
        B.barre([milieu[0], milieu[1] - 0.8, 0], deBois(px, M.lisse(px), cote * M.en(px)), 0.035, 0.045, CORDE, { faces: 4, t: 1.2 });
      }
    });

    // Voiles et vergues, tournées autour de leur mât ; le vent les gonfle.
    const autour = (mat, px, py, avance) => {
      const s = clamp((mat.pied[1] - py) / (mat.pied[1] - mat.haut[1]), 0, 1);
      const x0 = lerp(mat.pied[0], mat.haut[0], s);
      const d = (px - x0) * u;
      const [cos, sin] = [Math.cos(vent), Math.sin(vent)];
      const [cx, cy] = O.p3(x0, py, 0);
      return [cx + d * cos - avance * sin, cy, d * sin + avance * cos];
    };
    const devant = 0.42 * (largeur / 17);
    for (const V of D.vergues) {
      const mat = D.mats[V.mat];
      if (!ici(mat)) continue;
      const r = (V.fin ? 0.1 : 0.17) * (largeur / 17);
      const [A, Z] = [V.de, V.a].map(([px, py]) => autour(mat, px, py + 3, devant));
      B.barre(A, Z, r, r, OR, { faces: 8, pas: 2.2, t: 1.2 });
      for (const [P, Q] of [[A, Z], [Z, A]]) B.barre(P, P.map((c, i) => lerp(c, Q[i], 0.05)), r * 1.5, r * 1.3, OR, { faces: 8, t: 1.35 });
      const cime = autour(mat, lerp(mat.pied[0], mat.haut[0], 0.8), Math.min(V.de[1], V.a[1]) - 32, 0);
      if (!V.fin) for (const P of [A, Z]) B.barre(P, cime, 0.03, 0.03, CORDE, { faces: 3, t: 1.2 });
    }
    for (const V of D.voiles) {
      const mat = D.mats[V.mat];
      if (!ici(mat)) continue;
      const surface = tendre(V);
      const gonfle = (D.brise ? 0.55 : 1.15) * (largeur / 17);
      tissu.grille(18, 14, (a, b) => {
        const [px, py] = surface(a, b);
        const ventre = Math.sin(Math.PI * clamp(a, 0, 1)) ** 0.7 * Math.sin(Math.PI * (0.08 + b * 0.8)) ** 0.8;
        // Des plis qui descendent de la vergue.
        const plis = Math.sin(a * 24) * 0.05 * (1 - b * 0.6);
        return { p: autour(mat, px, py, devant + gonfle * ventre + plis), px: [px, py], t: 1 + 0.16 * ventre + plis * 2 };
      });
    }

    // Guirlandes de lanternes.
    const lanterne = ([x, y, z], c, taille = 1) => {
      const k = taille * (largeur / 17);
      const couleur = LANTERNES[c];
      B.barre([x, y + 0.3 * k, z], [x, y + 0.17 * k, z], 0.05 * k, 0.15 * k, OR, { faces: 6, t: 1 });
      lumiere.grille(8, 4, (a, b) => {
        const r = [0.13, 0.2, 0.19, 0.11, 0.01][Math.round(b * 4)] * k;
        const angle = a * Math.PI * 2;
        return { p: [x + Math.cos(angle) * r, y + (0.17 - b * 0.5) * k, z + Math.sin(angle) * r], px: [c, 0], t: b > 0.2 && b < 0.8 ? 1.5 : 0.9 };
      });
      return couleur;
    };
    if (moitie === 0 && !peinture) {
      for (const G of D.guirlandes) {
        const point = (t) => O.p3(lerp(G.de[0], G.a[0], t), lerp(G.de[1], G.a[1], t) + G.creux * 4 * t * (1 - t), 0.3 * Math.sin(Math.PI * t));
        for (let k = 0; k < 10; k++) B.barre(point(k / 10), point((k + 1) / 10), 0.04, 0.04, CORDE, { faces: 4, t: 1.2 });
        for (const [t, c] of G.lanternes) {
          const [x, y, z] = point(t);
          lanterne([x, y - 0.32, z], c);
        }
      }
    } else if (moitie === 0) {
      // Un bateau de travail : un étai, sans lampions.
      B.barre(deBois(18, 228), deBois(200, 64), 0.04, 0.04, CORDE, { faces: 4, t: 1.2 });
      B.barre(deBois(236, 50), deBois(312, 66), 0.04, 0.04, CORDE, { faces: 4, t: 1.2 });
    }
    for (const [px, py, c] of D.pendantes) {
      if ((px > l / 2 ? D.coques.length - 1 : 0) !== moitie) continue;
      if (peinture && px < l / 2) continue; // pas de lampion rose à la proue d'un bateau de travail
      const [x, y, z] = O.p3(px, py, px > l / 2 ? demi * 0.6 : 0);
      B.barre([x, y, z], [x, y - 0.6 * (largeur / 17), z], 0.03, 0.03, CORDE, { faces: 3 });
      lanterne([x, y - 0.85 * (largeur / 17), z], c, 1.5);
    }

    // Cassure de l'épave : les couples (l'ossature courbe) et des bordés arrachés dépassent dans le vide.
    if (C.ouvert) {
      const sens = C.ouvert === 'droite' ? 1 : -1;
      const x0 = C.ouvert === 'droite' ? C.x[1] - 14 : C.x[0] + 20;
      for (let k = 0; k < 4; k++) {
        const px = x0 - sens * k * 13;
        const w = M.en(px) * 0.96;
        for (const cote of [1, -1]) {
          let avant = null;
          for (let s = 0; s <= 6; s++) {
            const t = s / 6;
            const p = deBois(px, lerp(C.bas - 2, M.lisse(px) - 14 - 12 * Math.abs(Math.sin(k * 3 + cote)), t), cote * w * Math.sin(lerp(0.15, Math.PI / 2, t)));
            if (avant) B.barre(avant, p, 0.12, 0.1, MAT, { faces: 5, t: 0.95 });
            avant = p;
          }
        }
      }
      for (let k = 0; k < 6; k++) {
        const [cote, t] = [k % 2 ? 1 : -1, 0.15 + 0.13 * k];
        const px = x0 + sens * 4;
        const py = lerp(M.lisse(px), C.bas, t);
        const z = cote * M.en(px, py);
        B.barre(deBois(px - sens * 14, py, z), deBois(px + sens * (18 + 9 * Math.sin(k * 5)), py + 7 * Math.cos(k * 4), z * 0.86), 0.1, 0.05, MAT, { faces: 4, t: 1.05 });
      }
    }

    const m = new THREE.Group();
    const detoure = { alphaTest: 0.5, alphaToCoverage: true };
    m.add(new THREE.Mesh(f.finir(0.3), matiere(map, lueur, detoure)));
    m.add(new THREE.Mesh(bois.finir(0.25), matiere(peint(TX.bateau_bora), lueur, { color: D.brise ? '#b8a8a0' : '#ffffff' })));
    m.add(new THREE.Mesh(tissu.finir(0.5), matiere(D.brise ? tissuSeul(TX.epave_bora) : map, lueur, detoure)));
    const planches = TX.sol_ponton ?? map;
    m.add(new THREE.Mesh(pontDePlanches(C, M, D.taille, u), matiere(planches, nuit ? '#3a3848' : null, { color: D.brise ? '#8a7568' : '#d8b48c' })));
    // Les lampions : la couleur vient d'une image de deux pixels (rose, or).
    m.add(new THREE.Mesh(lumiere.finir(0), new THREE.MeshBasicMaterial({ map: couleursLanternes(), vertexColors: true, side: THREE.DoubleSide })));
    if (C.bouge) {
      // La moitié pivote sur sa quille, autour de son milieu.
      const pivot = new THREE.Group();
      const cx = ((C.x[0] + C.x[1]) / 2 - l / 2) * u;
      pivot.position.x = cx;
      m.position.x = -cx;
      pivot.rotation.set(C.bouge.gite, C.bouge.lacet, 0);
      pivot.add(m);
      corps.add(pivot);
    } else corps.add(m);
  });
  const g = new THREE.Group();
  g.add(corps);
  g.userData.demiLargeur = demi;
  return g;
}

let texLanternes = null;
function couleursLanternes() {
  if (texLanternes) return texLanternes;
  const donnees = new Uint8Array(LANTERNES.flatMap((c) => [...c.clone().convertLinearToSRGB().toArray().map((v) => Math.round(v * 255)), 255]));
  texLanternes = new THREE.DataTexture(donnees, 2, 1);
  texLanternes.colorSpace = THREE.SRGBColorSpace;
  texLanternes.needsUpdate = true;
  return texLanternes;
}

// ---------------------------------------------------------------------------
// Barques et bateaux de pêche
// ---------------------------------------------------------------------------

/**
 * Une barque creuse : flancs galbés, intérieur en planches, bancs, plat-bord épais. `peche` : pontée, avec une cabine, un mât,
 * une voile ferlée et des caisses de poissons.
 * userData.versDroite : la proue du dessin regarde à droite.
 */
export function barqueEnVolume(TX, nom, { largeur = 3, peche = false, nuit = false } = {}) {
  const C = BARQUES[nom];
  if (!C || !TX[nom]?.image || !TX.bateau_bora?.image) return null;
  const [l, h] = C.taille;
  const u = largeur / l;
  const demi = largeur * (peche ? 0.17 : 0.18);
  // Pointue aux deux bouts pour la barque à rames ; la bleue a un arrière droit.
  const base = mesurer(C, demi, { poupe: 0.8, fond: 0.45 });
  const M = C.droite ? { ...base, demiLargeur: (a, b) => base.demiLargeur(1 - a, b) } : base;
  if (C.droite) {
    M.en = (px, py = M.lisse(px)) => {
      const [g, d] = M.bords(py);
      return M.demiLargeur(clamp((px - g) / (d - g), 0, 1), clamp((py - M.lisse(px)) / (C.bas - M.lisse(px)), 0, 1));
    };
  }
  const f = creerForme(l, h);
  const O = outils(f, C.taille, u);
  O.flanc(C, M);
  if (C.droite) {
    // Le tableau arrière est à gauche.
    f.grille(6, 4, (a, b) => {
      const py = lerp(M.lisse(C.x[0]), C.bas, b);
      return { p: O.p3(M.bords(py)[0], py, lerp(-1, 1, a) * M.demiLargeur(0, b)), px: [M.bords(py)[0] + 8 + 40 * Math.abs(a - 0.5), py - 2], t: 0.9 };
    });
  }
  // L'intérieur : le même flanc, en retrait et plus sombre, jusqu'au plancher.
  const fond = peche ? 0.12 : 0.6;
  for (const cote of [1, -1]) {
    f.grille(24, 3, (a, b) => {
      const py = lerp(M.lisse(lerp(C.x[0], C.x[1], a)), C.bas, b * fond);
      const [g, d] = M.bords(py);
      const px = lerp(g + 3, d - 3, a);
      return { p: O.p3(px, py, cote * Math.max(0, M.demiLargeur(a, b * fond) - 0.06)), px: [clamp(px, g + 4, d - 4), lerp(M.lisse(px) + 12, C.bas - 8, b)], t: 0.62 };
    });
  }
  O.lisse(M, C.x[0] + 1, C.x[1] - 1, (px) => M.lisse(px) - 1, 6 * (l / 384 + 0.5), 0.07, { t: 1.2 });
  const g = new THREE.Group();
  const lueur = nuit ? '#4c4a60' : null;
  g.add(new THREE.Mesh(f.finir(0.3), matiere(TX[nom], lueur, { alphaTest: 0.4 })));
  const planches = TX.sol_ponton ?? TX[nom];
  const baisse = (C.bas - M.lisse((C.x[0] + C.x[1]) / 2)) * fond * u; // en unités
  const plancher = creerForme(1, 1);
  plancher.grille(24, 2, (a, b) => {
    const niveau = M.lisse((C.x[0] + C.x[1]) / 2) + baisse / u;
    const [g0, g1] = M.bords(niveau);
    const px = lerp(g0 + 3, g1 - 3, a);
    const z = lerp(-1, 1, b) * Math.max(0, M.en(px, Math.max(niveau, M.lisse(px))) - 0.05);
    return { p: O.p3(px, niveau, z), px: [z / 3, (px * u) / 3], t: 0.95 };
  });
  g.add(new THREE.Mesh(plancher.finir(0.4), matiere(planches, nuit ? '#3a3848' : null, { color: '#d8b48c' })));

  // Bancs, mât, cabine : du bois pris sur le navire.
  const bois = creerForme(...BORA.taille);
  const B = outils(bois, BORA.taille, u);
  const MAT = [204, 216, 12, 48];
  const CORDE = [165, 101, 40, 4];
  const milieu = (C.x[0] + C.x[1]) / 2;
  const pont = (h - M.lisse(milieu)) * u - baisse;
  const X = (part) => (lerp(C.x[0], C.x[1], part) - l / 2) * u;
  const Z = (part) => M.en(lerp(C.x[0], C.x[1], part));
  const poutre = (A, Q, r, t = 1.2) => B.barre(A, Q, r, r, MAT, { faces: 6, pas: 1.5, t });
  if (!peche) {
    for (const part of [0.3, 0.52, 0.74]) for (const dx of [-0.09, 0.09]) poutre([X(part) + dx, pont + 0.26, -Z(part) * 0.93], [X(part) + dx, pont + 0.26, Z(part) * 0.93], 0.08, 1.45);
    // Les rames, posées sur les bancs.
    for (const z of [-0.12, 0.14]) {
      poutre([X(0.24), pont + 0.4, z * 2], [X(0.82), pont + 0.42, z], 0.035, 1.7);
      poutre([X(0.16), pont + 0.4, z * 2.2], [X(0.26), pont + 0.4, z * 2], 0.085, 1.6);
    }
  } else {
    const sens = C.droite ? 1 : -1; // vers la proue
    const mat = X(0.5 + sens * 0.14);
    const haut = pont + largeur * 0.62;
    poutre([mat, pont, 0], [mat, haut, 0], 0.11, 1.35);
    // Une bôme, avec la voile roulée dessus.
    const bout = [mat - sens * largeur * 0.36, pont + 1.95, 0.12];
    poutre([mat, pont + 1.75, 0], bout, 0.07, 1.4);
    const voile = creerForme(1, 1);
    voile.grille(10, 14, (a, b) => {
      const angle = a * Math.PI * 2;
      const r = 0.2 * Math.sin(Math.PI * (0.06 + b * 0.88)) ** 0.5 * (0.88 + 0.2 * Math.abs(Math.sin(b * 22)));
      return { p: [lerp(mat, bout[0], b), lerp(pont + 1.95, bout[1] + 0.2, b) + Math.cos(angle) * r, 0.06 + Math.sin(angle) * r], px: [0, 0], t: 0.82 + 0.26 * Math.abs(Math.sin(b * 22)) };
    });
    g.add(new THREE.Mesh(voile.finir(0.35), new THREE.MeshLambertMaterial({ color: '#efe2c4', vertexColors: true, side: THREE.DoubleSide, ...(nuit ? { emissive: '#3a3848' } : {}) })));
    for (const [part, z] of [[0.5 + sens * 0.48, 0], [0.5 - sens * 0.48, 0], [0.5 + sens * 0.14, 0.97], [0.5 + sens * 0.14, -0.97]].map(([part, w]) => [part, w * Z(part)])) B.barre([mat, haut - 0.1, 0], [X(part), (h - M.lisse(lerp(C.x[0], C.x[1], part))) * u, z], 0.025, 0.025, CORDE, { faces: 3, t: 1.3 });
    // La cabine de pilotage, prise dans celle du navire : murs à fenêtres et toit débordant.
    const [cx, cl, cp, ch] = [X(0.5 - sens * 0.27), largeur * 0.12, demi * 0.62, 1.65];
    const [prise, y0] = [[366, 249, 52, 39], pont];
    for (const [A, Q, t] of [[[-1, 1], [1, 1], 1.25], [[1, -1], [-1, -1], 0.9], [[1, 1], [1, -1], 1], [[-1, -1], [-1, 1], 1]]) {
      bois.grille(1, 1, (a, b) => ({ p: [cx + lerp(A[0], Q[0], a) * cl, y0 + ch * (1 - b), lerp(A[1], Q[1], a) * cp], px: [prise[0] + a * prise[2], prise[1] + b * prise[3]], t }));
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) poutre([cx + sx * cl, y0, sz * cp], [cx + sx * cl, y0 + ch, sz * cp], 0.07, 1.3);
    // Toit bombé, en planches épaisses ; dessous et tranches compris.
    const [tl, tp] = [cl + 0.24, cp + 0.24];
    const cintre = (v) => y0 + ch + 0.2 - 0.16 * v * v;
    const toit = creerForme(1, 1);
    for (const [y, t, sens2] of [[0.09, 1.15, 1], [-0.02, 0.6, -1]]) toit.grille(8, 1, (a2, v) => ({ p: [cx + lerp(-tl, tl, a2) * sens2, cintre(a2 * 2 - 1) + y, lerp(-tp, tp, v)], px: [(v * tp * 2) / 3, (a2 * tl * 2) / 3], t }));
    for (const z of [tp, -tp]) toit.grille(8, 1, (a2, v) => ({ p: [cx + lerp(-tl, tl, a2) * Math.sign(z), cintre(a2 * 2 - 1) + 0.09 - v * 0.11, z], px: [a2, 0.3 + v * 0.03], t: 1.3 }));
    for (const x of [tl, -tl]) toit.grille(1, 1, (a2, v) => ({ p: [cx + x, cintre(1) + 0.09 - v * 0.11, lerp(tp, -tp, a2) * Math.sign(x)], px: [a2, 0.3 + v * 0.03], t: 1.1 }));
    g.add(new THREE.Mesh(toit.finir(0.3), matiere(planches, nuit ? '#3a3848' : null, { color: '#e0a878' })));
    // Des caisses de poissons et un rouleau de cordage sur le pont.
    const poisson = creerForme(1, 1);
    for (const [part, z] of [[0.5, 0.35], [0.42, -0.4]]) {
      const [x, c] = [X(part), 0.34];
      for (const [A, Q] of [[[-c, c], [c, c]], [[-c, -c], [c, -c]], [[-c, -c], [-c, c]], [[c, -c], [c, c]]]) for (const y of [0.1, 0.26]) poutre([x + A[0], pont + y, z * demi + A[1] * 0.8], [x + Q[0], pont + y, z * demi + Q[1] * 0.8], 0.085, 1.5);
for (let k = 0; k < 5; k++) {
        poisson.grille(6, 4, (a2, v) => {
          const [angle, r] = [a2 * Math.PI * 2, [0.01, 0.05, 0.06, 0.02, 0.05][Math.round(v * 4)]];
          return { p: [x - 0.24 + k * 0.12 + Math.cos(angle) * r, pont + 0.3 + Math.sin(angle) * r * 0.7, z * demi + (v - 0.5) * 0.42], px: [0, 0], t: 0.85 + 0.35 * (k % 2) };
        });
      }
    }
    g.add(new THREE.Mesh(poisson.finir(0.2), new THREE.MeshLambertMaterial({ color: '#a9c3d6', vertexColors: true, side: THREE.DoubleSide })));
  }
  g.add(new THREE.Mesh(bois.finir(0.3), matiere(TX.bateau_bora, lueur)));
  g.userData.demiLargeur = demi;
  g.userData.versDroite = Boolean(C.droite);
  return g;
}

/** Une amarre qui pend entre deux points du monde. */
export function amarre(de, a, creux = 0.5) {
  const [A, B] = [new THREE.Vector3(...de), new THREE.Vector3(...a)];
  const points = [];
  for (let k = 0; k <= 8; k++) {
    const p = A.clone().lerp(B, k / 8);
    p.y -= creux * 4 * (k / 8) * (1 - k / 8);
    points.push(p);
  }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.05, 5), new THREE.MeshLambertMaterial({ color: '#c09a5c' }));
}
