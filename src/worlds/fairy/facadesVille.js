/**
 * Façades de Magnolia bâties en vrai volume à partir de leur image (demande d'Emmanuel : « ajoute du relief aux boutiques »).
 *
 * L'image de la façade n'est plus collée sur le mur : on y prend chaque élément (poutre, volet, appui, porte, pierres de l'arche…)
 * et on le sort ou on le creuse. Toutes les pièces d'un mur partagent la même image, donc un seul objet à dessiner.
 *  - le mur nu est peint sur une toile (enduit, pierres, et l'ombre portée des pièces), percé là où il y a une porte ou une vitre ;
 *  - ECH pixels d'image = 1 unité, quelle que soit la taille de la maison : une maison plus large a plus de mur, pas une porte plus grande ;
 *  - la porte a sa propre échelle, pour rester à la taille des personnages (PORTE unités de haut).
 *
 * Repères : x depuis le milieu du mur, y depuis le sol, z depuis la face du mur (positif : vers la rue).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { filtrerDecor } from '../../engine/textures.js';
import { enRelief } from './relief.js';

/** Pixels d'image par unité, et hauteur de l'ouverture d'une porte (un personnage fait environ 1,6). */
const ECH = 66;
const PORTE = 2.25;
/** Hauteur du rez-de-chaussée ; les étages se partagent le reste. */
const RDC = 3.4;

const rect = (x, y, l, h) => [[x, y], [x + l, y], [x + l, y + h], [x, y + h]];
/** Ouverture en arc (demi-ellipse posée sur deux montants), en pixels. */
const arche = (x1, x2, haut, naissance, bas, n = 14) => {
  const pts = [[x1, bas]];
  for (let k = 0; k <= n; k++) {
    const a = Math.PI * (1 - k / n);
    pts.push([(x1 + x2) / 2 + (Math.cos(a) * (x2 - x1)) / 2, naissance - Math.sin(a) * (naissance - haut)]);
  }
  pts.push([x2, bas]);
  return pts;
};

/** Où prendre chaque élément dans l'image, en pixels : [x, y, largeur, hauteur], sauf les contours (listes de points). */
const PLANS = {
  facade_maison_a: {
    boutique: true,
    enduit: [180, 126, 24, 14],
    socle: [18, 361, 258, 22],
    poutre: [160, 149, 66, 13],
    poteau: [1, 218, 12, 120],
    fenetre: {
      cadre: [264, 40, 60, 69],
      vitres: [[269, 47, 23, 24], [297, 47, 23, 24], [269, 74, 23, 31], [297, 74, 23, 31]],
      volets: [[[234, 34], [250, 34], [263, 40], [263, 110], [234, 110]], [[326, 40], [339, 34], [354, 33], [354, 110], [326, 110]]],
      linteau: [256, 30, 76, 9],
      appui: [256, 111, 77, 9],
      consoles: [[263, 121, 10, 14], [316, 121, 10, 14]],
    },
    porte: {
      axe: 323,
      bas: 373,
      ouverture: arche(291, 355, 200, 232, 373),
      dehors: arche(280, 368, 181, 226, 373),
      cle: [320, 180, 13, 15],
      ferrures: [[298, 344, 55, 11]],
      poignee: [297, 273, 20, 27],
      vitre: [310, 221, 30, 38],
      seuil: [279, 375, 90, 8],
    },
  },
  facade_maison_b: {
    enduit: [19, 338, 26, 8],
    socle: [18, 352, 112, 28],
    poutre: [22, 169, 160, 18],
    poteau: [1, 196, 16, 140],
    fenetre: {
      cadre: [54, 50, 54, 70],
      vitres: [[57, 53, 20, 27], [83, 53, 21, 27], [57, 85, 20, 24], [83, 85, 21, 24]],
      volets: [rect(28, 49, 23, 72), rect(111, 49, 22, 72)],
      linteau: [44, 39, 71, 9],
      bac: [44, 139, 70, 16],
    },
    porte: {
      axe: 191.5,
      bas: 369,
      ouverture: arche(152, 231, 211, 246, 369),
      dehors: arche(135, 249, 193, 246, 369),
      cle: [180, 193, 26, 17],
      ferrures: [[153, 246, 54, 19], [153, 316, 54, 20]],
      poignee: [209, 277, 19, 27],
      seuil: [131, 372, 120, 11],
    },
  },
  facade_maison_c: {
    enduit: [20, 100, 8, 26],
    pierre: [15, 330, 105, 50],
    poutre: [62, 180, 250, 10],
    fenetre: {
      cadre: [44, 248, 56, 68],
      vitres: [[48, 252, 21, 57], [75, 252, 21, 57]],
      volets: [rect(14, 245, 26, 74), rect(102, 245, 25, 74)],
      linteau: [34, 237, 75, 9],
      appui: [34, 317, 74, 10],
    },
    porte: {
      axe: 191.5,
      bas: 372,
      ouverture: arche(152, 233, 222, 252, 372),
      dehors: arche(134, 249, 206, 252, 372),
      cle: [183, 204, 18, 17],
      ferrures: [[153, 248, 70, 24], [153, 326, 70, 25]],
      poignee: [181, 268, 21, 26],
      seuil: [129, 374, 126, 9],
    },
    balcon: {
      ouverture: arche(154, 231, 20, 42, 178),
      dehors: arche(141, 243, 2, 40, 178),
      cle: [182, 1, 19, 16],
      volets: [[[108, 12], [124, 16], [139, 32], [139, 122], [108, 122]], [[243, 32], [258, 16], [273, 12], [273, 122], [243, 122]]],
      dalle: [62, 179, 250, 11],
      console: [94, 191, 26, 28],
      fer: [112, 126, 100, 3],
    },
  },
};

PLANS.facade_port_b = {
  // L'image du port est plus fine : 113 pixels par unité, et sa porte est déjà à la bonne taille.
  ech: 113,
  fer: [170, 198],
  enduit: [22, 12, 24, 14],
  pierre: [0, 0, 100, 100],
  poutre: [122, 226, 34, 14],
  fenetre: {
    cadre: [26, 148, 51, 74],
    vitres: [[27, 150, 22, 35], [54, 150, 22, 35], [27, 189, 22, 31], [54, 189, 22, 31]],
    volets: [],
    montants: [[10, 146, 16, 78], [77, 146, 15, 78]],
    linteau: [[6, 131], [34, 131], [34, 126], [68, 126], [68, 131], [95, 131], [95, 145], [6, 145]],
    appui: [4, 223, 14, 12],
    bac: [18, 249, 66, 17],
  },
  porte: {
    axe: 191.5,
    bas: 384,
    ouverture: arche(120, 263, 127, 184, 384),
    dehors: arche(98, 285, 104, 178, 384),
    cle: [176, 101, 32, 26],
    ferrures: [],
    seuil: [22, 12, 24, 14],
    demiSeuil: 0.8,
  },
};

PLANS.facade_port_b.port = true;

/** Une façade qui reprend le découpage d'une autre, avec une image repeinte (voir repeindre.js) et quelques `reglages`. */
export function declarerPlan(nom, modele, reglages = {}) {
  PLANS[nom] = { ...PLANS[modele], ...reglages };
}

/** Les images qu'il faut pour bâtir cette façade sont-elles là ? */
export const facadeEnRelief = (T, nom) => Boolean(PLANS[nom] && T[nom] && T.facade_maison_a && T.vitrine_potions && T.vitrine_armes);

/**
 * Assemble les pièces d'un mur. Chaque pièce garde sa place dans l'image (uv) ; ses tranches reprennent les couleurs du bord.
 * La teinte par sommet assombrit ce qui est en retrait.
 */
function atelier(texture, echelle = ECH, fer = [2, 170]) {
  const { width: L, height: H } = texture.image;
  const geometries = [];
  const ombres = [];

  const ajouter = (positions, uvs, indices, teinte) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.map((v, i) => (i % 2 ? 1 - v / H : v / L)), 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(positions.map(() => teinte), 3));
    g.setIndex(indices);
    const plate = g.toNonIndexed(); // arêtes franches
    plate.computeVertexNormals();
    geometries.push(plate);
    return plate;
  };

  const A = {
    ombres,
    fer,
    echelle,
    /**
     * Un contour de l'image (en pixels), épaissi. `ref` : le pixel qui tombe en (x, y).
     *  - z, ep : dos et épaisseur ; trous : contours évidés ; miroir : retourné de gauche à droite ;
     *  - pivot [pixel x, angle] : tourne comme un volet autour de cette verticale ; ombre : longueur de l'ombre peinte sur le mur.
     */
    piece(contour, { ref, x, y, z = 0, ep = 0.1, ech = echelle, trous = [], miroir = false, pivot, teinte = 1, ombre = 0 }) {
      const s = miroir ? -1 : 1;
      const monde = ([px, py]) => [x + (s * (px - ref[0])) / ech, y + (ref[1] - py) / ech];
      // Contours dans le sens direct (y vers le haut), trous dans l'autre sens.
      const sens = (pts, direct) => {
        const aire = THREE.ShapeUtils.area(pts.map((p) => new THREE.Vector2(...monde(p))));
        return aire > 0 === direct ? pts : [...pts].reverse();
      };
      const dehors = sens(contour, true);
      const dedans = trous.map((t) => sens(t, false));
      const tous = [dehors, ...dedans].flat();
      const positions = [];
      const uvs = [];
      const indices = [];
      for (const p of tous) {
        positions.push(...monde(p), z + ep);
        uvs.push(...p);
      }
      const v2 = (liste) => liste.map((p) => new THREE.Vector2(...monde(p)));
      for (const f of THREE.ShapeUtils.triangulateShape(v2(dehors), dedans.map(v2))) indices.push(...f);
      // Une tranche profonde se découpe en bandes, une sur deux en miroir : la matière ne s'étire pas.
      const bandes = Math.max(1, Math.round((ep * ech) / 8));
      const marge = Math.min(8, ep * ech);
      for (const pts of [dehors, ...dedans]) {
        pts.forEach((a, k) => {
          const b = pts[(k + 1) % pts.length];
          const [ax, ay] = monde(a);
          const [bx, by] = monde(b);
          const d = Math.hypot(bx - ax, by - ay) || 1;
          // Vers l'intérieur de la matière, en pixels d'image.
          const ix = (s * -(by - ay) * marge) / d;
          const iy = (-(bx - ax) * marge) / d;
          for (let q = 0; q < bandes; q++) {
            const n = positions.length / 3;
            const [z1, z2] = [z + ep * (1 - (q + 1) / bandes), z + ep * (1 - q / bandes)];
            const [m1, m2] = q % 2 ? [0.15, 1] : [1, 0.15];
            positions.push(ax, ay, z1, bx, by, z1, bx, by, z2, ax, ay, z2);
            uvs.push(a[0] + ix * m1, a[1] + iy * m1, b[0] + ix * m1, b[1] + iy * m1, b[0] + ix * m2, b[1] + iy * m2, a[0] + ix * m2, a[1] + iy * m2);
            indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
          }
        });
      }
      const g = ajouter(positions, uvs, indices, teinte);
      if (pivot) {
        const px = monde([pivot[0], 0])[0];
        g.translate(-px, 0, -z).rotateY(s * pivot[1]).translate(px, 0, z);
      }
      if (ombre) ombres.push({ points: dehors.map(monde), d: ombre });
      return A;
    },

    /** Un rectangle de l'image posé par son centre bas en (x, y). */
    bloc([px, py, l, h], o) {
      return A.piece(rect(px, py, l, h), { ref: [px + l / 2, py + h], ...o });
    },

    /** Poutre de (xa, ya) à (xb, yb), sans étirer le bois : le morceau d'image `src` se répète (`debout` : ses fibres sont verticales). */
    poutre(src, [xa, ya], [xb, yb], { larg = 0.2, z = 0, ep = 0.1, debout = false, teinte = 1, ombre = 0.06 }) {
      const [sx, sy, sl, sh] = src;
      const long = Math.hypot(xb - xa, yb - ya);
      const [ux, uy] = [(xb - xa) / long, (yb - ya) / long];
      const [nx, ny] = [-uy, ux];
      const fibre = debout ? sh : sl;
      const travers = debout ? sl : sh;
      const pas = fibre / echelle;
      // t : le long de la poutre (pixels), v : en travers (0 en haut, 1 en bas).
      const uv = (t, v) => (debout ? [sx + v * travers, sy + t] : [sx + t, sy + v * travers]);
      for (let d = 0; d < long - 0.001; d += pas) {
        const f = Math.min(long, d + pas);
        const P = (t, c, zz) => [xa + ux * t + nx * c * larg, ya + uy * t + ny * c * larg, zz];
        const T = (f - d) * echelle;
        const positions = [];
        const uvs = [];
        const indices = [];
        const face = (coins) => {
          const n = positions.length / 3;
          for (const [p, c] of coins) {
            positions.push(...p);
            uvs.push(...c);
          }
          indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
        };
        const [z1, z2] = [z, z + ep];
        face([[P(d, -0.5, z2), uv(0, 1)], [P(f, -0.5, z2), uv(T, 1)], [P(f, 0.5, z2), uv(T, 0)], [P(d, 0.5, z2), uv(0, 0)]]);
        face([[P(d, 0.5, z2), uv(0, 0.1)], [P(f, 0.5, z2), uv(T, 0.1)], [P(f, 0.5, z1), uv(T, 0.4)], [P(d, 0.5, z1), uv(0, 0.4)]]);
        face([[P(d, -0.5, z1), uv(0, 0.6)], [P(f, -0.5, z1), uv(T, 0.6)], [P(f, -0.5, z2), uv(T, 0.9)], [P(d, -0.5, z2), uv(0, 0.9)]]);
        if (d === 0) face([[P(0, -0.5, z1), uv(0, 1)], [P(0, -0.5, z2), uv(6, 1)], [P(0, 0.5, z2), uv(6, 0)], [P(0, 0.5, z1), uv(0, 0)]]);
        if (f === long) face([[P(f, -0.5, z2), uv(0, 1)], [P(f, -0.5, z1), uv(6, 1)], [P(f, 0.5, z1), uv(6, 0)], [P(f, 0.5, z2), uv(0, 0)]]);
        ajouter(positions, uvs, indices, teinte);
      }
      if (ombre) {
        const c = (t, k) => [xa + ux * t + nx * k * larg, ya + uy * t + ny * k * larg];
        ombres.push({ points: [c(0, -0.5), c(long, -0.5), c(long, 0.5), c(0, 0.5)], d: ombre });
      }
      return A;
    },

    /** Une forme toute faite (barre, volute), peinte de la couleur du pixel (px, py). */
    forme(geometrie, [px, py], teinte = 1) {
      const g = geometrie.index ? geometrie.toNonIndexed() : geometrie;
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 1 - py / H : px / L)), 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(teinte), 3));
      geometries.push(g);
      return A;
    },

    objet(materiau) {
      const m = new THREE.Mesh(mergeGeometries(geometries), materiau);
      m.castShadow = m.receiveShadow = true;
      return m;
    },
  };
  return A;
}

/** Parois d'un renfoncement (de la face du mur jusqu'à z = -prof), prises dans le bois `src`. */
function parois(A, src, x1, x2, y1, y2, prof, teinte = 0.6) {
  const o = { z: -prof, ep: prof, teinte, ombre: 0, larg: 0.08 };
  A.poutre(src, [x1 - 0.04, y1], [x1 - 0.04, y2], o);
  A.poutre(src, [x2 + 0.04, y1], [x2 + 0.04, y2], o);
  A.poutre(src, [x1, y1 - 0.04], [x2, y1 - 0.04], o);
  A.poutre(src, [x1, y2 + 0.04], [x2, y2 + 0.04], o);
}

/** Une fenêtre : vitres au fond, croisillons, linteau, appui et volets entrouverts. (x, y) : milieu du bas du cadre. */
function fenetre(A, P, trous, x, y) {
  const F = P.fenetre;
  const [cx, cy, cl, ch] = F.cadre;
  const ref = [cx + cl / 2, cy + ch];
  const o = { ref, x, y };
  const [l, h] = [cl / A.echelle, ch / A.echelle];
  trous.push([[x - l / 2, y], [x + l / 2, y], [x + l / 2, y + h], [x - l / 2, y + h]]);
  A.piece(rect(...F.cadre), { ...o, z: -0.2, ep: 0.02, teinte: 0.92 });
  A.piece(rect(...F.cadre), { ...o, z: -0.18, ep: 0.12, trous: F.vitres.map((v) => rect(...v)) });
  parois(A, P.poutre, x - l / 2, x + l / 2, y, y + h, 0.2);
  A.piece(F.linteau[0].length ? F.linteau : rect(...F.linteau), { ...o, ep: 0.16, ombre: 0.1 });
  F.volets.forEach((v, k) => {
    const gonds = k ? Math.min(...v.map((p) => p[0])) : Math.max(...v.map((p) => p[0]));
    A.piece(v, { ...o, z: 0.03, ep: 0.06, pivot: [gonds, k ? -0.3 : 0.3], ombre: 0.14 });
  });
  for (const m of F.montants ?? []) A.piece(rect(...m), { ...o, z: -0.2, ep: 0.3, ombre: 0.1 });
  if (F.appui) A.piece(rect(...F.appui), { ...o, ep: 0.26, ombre: 0.14 });
  for (const c of F.consoles ?? []) A.piece(rect(...c), { ...o, ep: 0.16, ombre: 0.08 });
  if (F.bac) A.piece(rect(...F.bac), { ...o, z: 0.02, ep: 0.32, ombre: 0.2 });
}

/** La porte, en retrait dans son arche, à la taille des personnages. */
function porte(A, P, trous, x) {
  const D = P.porte;
  const haut = Math.min(...D.ouverture.map((p) => p[1]));
  const ech = (D.bas - haut) / PORTE;
  const sol = 0.12;
  const o = { ref: [D.axe, D.bas], x, y: sol, ech };
  trous.push(D.ouverture.map(([px, py]) => [x + (px - D.axe) / ech, py === D.bas ? 0 : sol + (D.bas - py) / ech]));
  const xs = D.ouverture.map((p) => p[0]);
  const [x1, x2] = [Math.min(...xs) - 2, Math.max(...xs) + 2];
  A.piece(rect(x1, haut - 2, x2 - x1, D.bas - haut + 2), { ...o, z: -0.3, ep: 0.04, teinte: 0.9 });
  // L'arche : son épaisseur fait aussi le tour du renfoncement.
  A.piece([...D.dehors, ...[...D.ouverture].reverse()], { ...o, z: -0.3, ep: 0.46, ombre: 0.14 });
  A.piece(rect(...D.cle), { ...o, z: 0, ep: 0.24, ombre: 0.06 });
  for (const f of D.ferrures) if (P.boutique) A.piece(rect(...f), { ...o, z: -0.26, ep: 0.05 });
  if (D.vitre) {
    const [vx, vy, vl, vh] = D.vitre;
    A.piece(rect(vx, vy, vl, vh), { ...o, z: -0.26, ep: 0.06, trous: [rect(vx + 3, vy + 4, vl - 6, vh - 9)] });
  }
  // Seuil et marche.
  const large = D.demiSeuil ?? D.seuil[2] / ech / 2;
  A.poutre(D.seuil, [x - large, sol - 0.06], [x + large, sol - 0.06], { larg: 0.12, z: -0.3, ep: 0.62, ombre: 0 });
  return { x1: x - large, x2: x + large };
}

/** Au-dessus de tous les stores et de leur barre : c'est là que commence une enseigne. */
export const HAUT_STORE = 3.16;
/** Grain du store : pixels par unité, hauteur de la toile et du lambrequin, largeur d'une bande (en pixels). */
const STORE = { grain: 32, toile: 24, volant: 11, bande: 10 };
const OR_STORE = ['#7a4a10', '#d8941e', '#ffe27a'];
const toilesStore = new Map();

/** Cinq tons francs d'une couleur, du plus sombre (qui tire vers le violet) au plus clair. */
function tons(couleur) {
  const c = new THREE.Color(couleur);
  const nuit = new THREE.Color('#3a1c48');
  const jour = new THREE.Color('#fff4d0');
  return [[nuit, 0.72], [nuit, 0.42], [nuit, 0.18], [c, 0], [jour, 0.42]].map(([vers, t]) => `#${c.clone().lerp(vers, t).getHexString()}`);
}

/** La toile d'un store de `n` bandes, dessinée pixel par pixel : plis, galon doré, lambrequin à festons et pompons. */
function toileStore(rayures, n) {
  const cle = `${rayures}|${n}`;
  if (toilesStore.has(cle)) return toilesStore.get(cle);
  const { toile: H, volant, bande: B } = STORE;
  const t = document.createElement('canvas');
  t.width = n * B;
  t.height = H + volant;
  const ctx = t.getContext('2d');
  const palettes = rayures.map(tons);
  const p = (x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  };
  // Les festons, en marches d'escalier ; les pompons pendent entre deux.
  const feston = [5, 7, 8, 9, 9, 9, 9, 8, 7, 5];
  for (let i = 0; i < n; i++) {
    const c = palettes[i % 2];
    for (let x = 0; x < B; x++) {
      for (let y = 0; y < H; y++) {
        // Ombre sous la barre et au-dessus du galon ; un reflet le long du pli, à gauche de chaque bande.
        let ton = y < 2 ? 1 : y < 4 || y > 18 ? 2 : 3;
        if ((x === 2 || x === 3) && y > 3 && y < 16 - (x - 2) * 4) ton = 4;
        if (x === B - 2) ton = Math.min(ton, 2);
        if (x === B - 1) ton = 1;
        p(i * B + x, y, y === H - 3 ? OR_STORE[2] : y === H - 2 ? OR_STORE[1] : y === H - 1 ? OR_STORE[0] : c[ton]);
      }
      for (let y = 0; y < feston[x]; y++) {
        const ton = y === feston[x] - 1 ? 0 : y === 0 ? 1 : x < 2 ? 4 : x > 7 ? 2 : y > 5 ? 2 : 3;
        p(i * B + x, H + y, c[ton]);
      }
    }
    if (i) for (const [x, y, k] of [[-1, 5, 1], [0, 5, 1], [-1, 6, 2], [0, 6, 1], [-1, 7, 1], [0, 7, 0], [-1, 8, 2], [0, 8, 1], [-1, 9, 1], [0, 9, 0]]) p(i * B + x, H + y, OR_STORE[k]);
  }
  const tex = filtrerDecor(new THREE.CanvasTexture(t), { grosPixels: true });
  tex.colorSpace = THREE.SRGBColorSpace;
  toilesStore.set(cle, tex);
  return tex;
}

/** Le store : une toile rayée tendue en pente, fermée sur les côtés, et son lambrequin qui fait le tour. */
function store(rayures, x1, x2, yHaut, yBas, avance) {
  const { grain, toile, volant, bande } = STORE;
  const impair = (l) => Math.max(1, 2 * Math.round(((l * grain) / bande - 1) / 2) + 1);
  const n = impair(x2 - x1);
  const map = toileStore(rayures, n);
  const v0 = 1 - toile / (toile + volant);
  const chute = volant / grain;
  const z0 = 0.06;
  const positions = [];
  const uvs = [];
  const indices = [];
  const face = (coins) => {
    const k = positions.length / 3;
    for (const [x, y, z, u, v] of coins) {
      positions.push(x, y, z);
      uvs.push(u, v);
    }
    indices.push(k, k + 1, k + 2);
    if (coins.length > 3) indices.push(k, k + 2, k + 3);
  };
  // Le dessus, puis le lambrequin de devant.
  face([[x1, yBas, avance, 0, v0], [x2, yBas, avance, 1, v0], [x2, yHaut, z0, 1, 1], [x1, yHaut, z0, 0, 1]]);
  face([[x1, yBas - chute, avance + 0.01, 0, 0], [x2, yBas - chute, avance + 0.01, 1, 0], [x2, yBas, avance, 1, v0], [x1, yBas, avance, 0, v0]]);
  // Les deux joues, et le lambrequin qui revient jusqu'au mur.
  const u = Math.max(1, Math.round(((avance - z0) * grain) / bande)) / n;
  for (const [x, s] of [[x1, 0], [x2, 1]]) {
    const U = (a) => (s ? 1 - a : a);
    face([[x, yBas, z0, U(u), v0], [x, yBas, avance, U(0), v0], [x, yHaut, z0, U(u), 1]]);
    face([[x, yBas - chute, z0, U(u), 0], [x, yBas - chute, avance, U(0), 0], [x, yBas, avance, U(0), v0], [x, yBas, z0, U(u), v0]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5 }));
  m.name = 'store';
  m.castShadow = true;
  return m;
}

const decoupes = new Map();
/** `cases` colonnes d'une planche de marchandises (quatre par planche), à partir de la colonne `debut`. */
function marchandises(T, nom, cases, debut) {
  const cle = `${nom}|${cases}|${debut}`;
  if (!decoupes.has(cle)) {
    const { image } = T[nom];
    const t = document.createElement('canvas');
    t.width = (image.width / 4) * cases;
    t.height = image.height;
    t.getContext('2d').drawImage(image, (-image.width / 4) * debut, 0);
    const tex = new THREE.CanvasTexture(t);
    filtrerDecor(tex);
    tex.colorSpace = THREE.SRGBColorSpace;
    decoupes.set(cle, tex);
  }
  return decoupes.get(cle);
}

/** Planches de marchandises : hauteur (part de la vitrine) de chaque étagère, et ce qui pend sous la dernière. */
const ETALAGES = {
  vitrine_potions: { etageres: [1 / 3, 2 / 3], haut: 111 },
  vitrine_armes: { etageres: [68 / 178], haut: 178 },
  vitrine_vetements: { etageres: [41 / 134], haut: 134 },
};

/**
 * Une vitrine creusée dans le mur, ses étagères garnies et son store. `bois` et `montant` : morceaux de bois de l'image de l'atelier.
 * Renvoie les objets à ajouter en plus des pièces de l'atelier.
 */
function vitrine(A, T, trous, { x1, x2, y1 = 0.92, y2 = 2.5, bois, etalage = 'vitrine_potions', debut = 0, rayures = ['#f7b90c', '#f3ead9'], avance = 0.68, yStore = 3.06 }) {
  const l = x2 - x1;
  const h = y2 - y1;
  const prof = 0.42;
  const cases = Math.max(2, Math.min(4, Math.round(l / 1.3)));
  trous.push([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
  // Le fond de planches, les parois et l'encadrement.
  for (let y = y1 + 0.1; y < y2 + 0.1; y += 0.2) A.poutre(bois, [x1, y], [x2, y], { larg: 0.2, z: -prof - 0.05, ep: 0.05, teinte: 0.42, ombre: 0 });
  parois(A, bois, x1, x2, y1, y2, prof, 0.6);
  for (const x of [x1 - 0.07, x2 + 0.07]) A.poutre(bois, [x, y1 - 0.05], [x, y2 + 0.1], { larg: 0.18, ep: 0.12, ombre: 0.08 });
  A.poutre(bois, [x1 - 0.16, y2 + 0.08], [x2 + 0.16, y2 + 0.08], { larg: 0.16, ep: 0.12, ombre: 0 });
  const E = ETALAGES[etalage];
  for (const part of E.etageres) A.poutre(bois, [x1, y2 - h * part - 0.03], [x2, y2 - h * part - 0.03], { larg: 0.06, z: -prof, ep: 0.34, teinte: 0.95, ombre: 0 });
  for (let k = 1; k < cases; k++) A.poutre(bois, [x1 + (l * k) / cases, y1], [x1 + (l * k) / cases, y2], { larg: 0.09, z: -prof, ep: 0.4, teinte: 0.85, ombre: 0 });
  // La tablette sur laquelle on se penche, et ses consoles.
  A.poutre(bois, [x1 - 0.22, y1 - 0.08], [x2 + 0.22, y1 - 0.08], { larg: 0.17, z: -0.02, ep: 0.4, ombre: 0.2 });
  for (let k = 0; k <= cases; k++) {
    const x = x1 + 0.1 + ((l - 0.2) * k) / cases;
    A.poutre(bois, [x, y1 - 0.4], [x, y1 - 0.16], { larg: 0.15, ep: 0.2, ombre: 0.08 });
  }
  // Marchandises découpées, posées en avant du fond.
  const objets = [];
  const tex = marchandises(T, etalage, cases, Math.min(debut, 4 - cases));
  const objet = enRelief(tex, { largeur: l, profondeur: 0.1, eclat: 0.22 });
  const u = l / tex.image.width;
  // Même taille en hauteur qu'en largeur, sauf si la vitrine est trop basse pour elles.
  const ey = h / (E.haut * u);
  objet.scale.y = ey;
  objet.position.set((x1 + x2) / 2, y1 - (tex.image.height - E.haut) * u * ey, -prof + 0.2);
  objets.push(objet);
  objets.push(storeMonte(A, rayures, x1 - 0.22, x2 + 0.22, yStore, avance));
  return objets;
}

/** Le store avec ses deux bras de fer et son ombre sur le mur. */
function storeMonte(A, rayures, x1, x2, yHaut, avance) {
  const yBas = yHaut - 0.46;
  const fin = avance - 0.06;
  for (const x of [x1 + 0.1, x2 - 0.1]) {
    const bras = new THREE.BoxGeometry(0.05, 0.05, Math.hypot(fin, 0.3));
    bras.rotateX(-Math.atan2(0.3, fin)).translate(x, yBas - 0.2, fin / 2);
    A.forme(bras, A.fer, 0.5);
  }
  // La barre de bois qui tient la toile au mur.
  const barre = new THREE.BoxGeometry(x2 - x1 + 0.1, 0.1, 0.14).translate((x1 + x2) / 2, yHaut + 0.02, 0.07);
  A.forme(barre, A.fer, 1.6);
  A.ombres.push({ points: [[x1, yBas - 0.1], [x2, yBas - 0.1], [x2, yHaut], [x1, yHaut]], d: 0.25 });
  return store(rayures, x1, x2, yHaut, yBas, avance);
}

/** Colombages d'un étage : poteaux, croix de Saint-André au milieu, contrefiches dans les coins. */
function colombages(A, P, l, y1, y2, xs) {
  const o = { larg: 0.2, ep: 0.1 };
  const montant = (x) => A.poutre(P.poteau, [x, y1], [x, y2], { ...o, larg: 0.19, debout: true });
  const d = 0.95; // demi-largeur d'une fenêtre, volets compris
  for (let k = 0; k + 1 < xs.length; k++) {
    const [a, b] = [xs[k] + d + 0.12, xs[k + 1] - d - 0.12];
    if (b - a < 0.5) {
      if (b - a > -0.1) montant((a + b) / 2);
      continue;
    }
    montant(a);
    montant(b);
    A.poutre(P.poutre, [a + 0.08, y1 + 0.04], [b - 0.08, y2 - 0.04], { ...o, larg: 0.17, ep: 0.07 });
    A.poutre(P.poutre, [a + 0.08, y2 - 0.04], [b - 0.08, y1 + 0.04], { ...o, larg: 0.17, ep: 0.09 });
  }
  const bord = l / 2 - xs.at(-1) - d;
  if (bord > 0.3) {
    for (const s of [-1, 1]) {
      const [ext, int] = [s * (l / 2 - 0.1), s * (l / 2 - Math.min(0.75, bord + 0.25))];
      A.poutre(P.poutre, [ext, y1 + 0.5], [int, y1 + 0.02], { ...o, larg: 0.14, ep: 0.05 });
    }
  }
}

/** Le balcon de la maison rose : porte-fenêtre en retrait, dalle, consoles et garde-corps en fer forgé. */
function balcon(A, P, trous, l, y) {
  const B = P.balcon;
  const ech = 76;
  const o = { ref: [192.5, 178], x: 0, y, ech };
  trous.push(B.ouverture.map(([px, py]) => [(px - 192.5) / ech, y + (178 - py) / ech]));
  A.piece(rect(150, 18, 86, 104), { ...o, z: -0.3, ep: 0.04, teinte: 0.9 });
  A.piece(rect(150, 60, 86, 58), { ...o, y: y - 0.05, ref: [192.5, 118], z: -0.3, ep: 0.02, teinte: 0.7 });
  A.piece([...B.dehors, ...[...B.ouverture].reverse()].map(([px, py]) => [px, Math.min(py, 122)]), { ...o, z: -0.3, ep: 0.42, ombre: 0.12 });
  for (const c of [[141, 60, 13, 62], [231, 60, 12, 62]]) A.piece(rect(...c), { ...o, ref: [192.5, 122], z: -0.3, ep: 0.42, ombre: 0.12 });
  A.piece(rect(...B.cle), { ...o, ep: 0.2 });
  B.volets.forEach((v, k) => {
    const gonds = k ? 243 : 139;
    A.piece(v, { ...o, z: 0.03, ep: 0.06, pivot: [gonds, k ? -0.3 : 0.3], ombre: 0.16 });
    A.piece(rect(k ? 243 : 108, 60, 31, 58), { ...o, ref: [192.5, 118], z: 0.03, ep: 0.06, pivot: [gonds, k ? -0.3 : 0.3], ombre: 0.16 });
  });
  const demi = Math.min(2.6, l / 2 - 0.45);
  const avance = 0.85;
  A.poutre(B.dalle, [-demi, y - 0.09], [demi, y - 0.09], { larg: 0.18, ep: avance, ombre: 0.4 });
  for (const s of [-1, 1]) A.bloc(B.console, { x: s * demi * 0.62, y: y - 0.62, ep: 0.5, ombre: 0.2 });
  // Garde-corps : poteaux, lisses, barreaux et volutes, devant et sur les deux côtés.
  const fer = [B.fer[0] + 20, B.fer[1] + 1];
  const barre = (lx, ly, lz, x, yy, z) => A.forme(new THREE.BoxGeometry(lx, ly, lz).translate(x, yy, z), fer);
  const zf = avance - 0.07;
  for (const [yy, e] of [[y + 0.78, 0.07], [y + 0.1, 0.045]]) {
    barre(demi * 2, e, e, 0, yy, zf);
    for (const s of [-1, 1]) barre(e, e, zf, s * (demi - 0.03), yy, zf / 2);
  }
  const n = Math.round(demi * 2 / 0.62);
  const pas = (demi * 2 - 0.06) / n;
  for (let k = 0; k <= n; k++) {
    const x = -demi + 0.03 + k * pas;
    const gros = k === 0 || k === n || k % 3 === 0;
    barre(gros ? 0.08 : 0.04, gros ? 0.86 : 0.7, gros ? 0.08 : 0.04, x, y + (gros ? 0.43 : 0.44), zf);
    if (gros) A.forme(new THREE.SphereGeometry(0.075, 8, 6).translate(x, y + 0.9, zf), fer);
    if (k === n) break;
    for (const [s, r, dy] of [[-1, 0.13, 0.3], [1, 0.13, 0.3], [-1, 0.085, 0.58], [1, 0.085, 0.58]]) {
      const v = new THREE.TorusGeometry(r, 0.019, 5, 14, Math.PI * 1.6);
      v.rotateZ(s > 0 ? -0.6 : Math.PI - 0.95).translate(x + pas / 2 + s * (r + 0.015), y + dy, zf);
      A.forme(v, fer);
    }
  }
  return { demi, avance };
}

/** Les écailles d'enduit d'une façade, détourées : tout ce qui, dans ces coins du dessin, n'a pas la couleur du mur nu. */
const ecaillesFaites = new WeakMap();
function ecailles(image, { enduit: [ex, ey, el, eh], ecailles: coins }) {
  if (ecaillesFaites.has(image)) return ecaillesFaites.get(image);
  const lire = ([x, y, l, h]) => {
    const toile = document.createElement('canvas');
    toile.width = l;
    toile.height = h;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, -x, -y);
    return [toile, ctx, ctx.getImageData(0, 0, l, h)];
  };
  const nu = lire([ex, ey, el, eh])[2].data;
  const moyenne = [0, 1, 2].map((c) => nu.reduce((s, v, i) => (i % 4 === c ? s + v : s), 0) / (nu.length / 4));
  const motifs = coins.map((coin) => {
    const [toile, ctx, d] = lire(coin);
    for (let i = 0; i < d.data.length; i += 4) {
      const ecart = moyenne.reduce((s, v, c) => s + Math.abs(d.data[i + c] - v), 0);
      if (ecart < 34) d.data[i + 3] = 0;
    }
    ctx.putImageData(d, 0, 0);
    return toile;
  });
  ecaillesFaites.set(image, motifs);
  return motifs;
}

/** Sème ces écailles au hasard sur toute la toile. */
function semerEcailles(ctx, image, plan, hasard) {
  const { width, height } = ctx.canvas;
  const motifs = ecailles(image, plan);
  for (let k = 0; k < (width * height) / 9000; k++) {
    const m = motifs[Math.floor(hasard() * motifs.length)];
    ctx.drawImage(m, Math.floor((hasard() * (width + 60)) / 2) * 2 - 60, Math.floor((hasard() * (height + 60)) / 2) * 2 - 60);
  }
}

/** Les écailles d'enduit d'une façade sur un mur peint ailleurs (les pignons) ; rien si elle n'en a pas. */
export function ecaillerMur(ctx, T, nom, hasard) {
  if (PLANS[nom]?.ecailles) semerEcailles(ctx, T[nom].image, PLANS[nom], hasard);
}

const oculusFaits = new Map();
/**
 * Lucarne ovale d'un pignon : l'arc de pierre de la porte, complété par son reflet, autour du vitrage de la petite fenêtre.
 * `arche` : { x, y } milieu de la naissance de l'arc, `dehors` et `dedans` ses demi-axes, `cle` la demi-largeur et le haut de la clé (en pixels).
 * `vitre` : rectangle du vitrage. Dos en z = 0, centrée sur y = 0.
 */
export function oculus(T, nom, { arche, vitre }, largeur) {
  const { x, y, dehors, dedans, cle } = arche;
  if (!oculusFaits.has(nom)) {
    const { image } = T[nom];
    const toile = (dessin) => {
      const t = document.createElement('canvas');
      t.width = dehors[0] * 2;
      t.height = cle[1] * 2;
      const ctx = t.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.translate(dehors[0], cle[1]);
      dessin(ctx);
      const map = filtrerDecor(new THREE.CanvasTexture(t));
      map.colorSpace = THREE.SRGBColorSpace;
      return map;
    };
    const pierre = toile((ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, dehors[0], dehors[1], 0, 0, Math.PI * 2);
      ctx.rect(-cle[0], -cle[1], cle[0] * 2, cle[1] * 2);
      ctx.clip();
      for (const s of [1, -1]) {
        ctx.scale(1, s);
        ctx.drawImage(image, x - dehors[0], y - cle[1], dehors[0] * 2, cle[1], -dehors[0], -cle[1], dehors[0] * 2, cle[1]);
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.ellipse(0, 0, dedans[0], dedans[1], 0, 0, Math.PI * 2);
      ctx.fill();
    });
    const verre = toile((ctx) => {
      ctx.beginPath();
      ctx.ellipse(0, 0, dedans[0] + 3, dedans[1] + 3, 0, 0, Math.PI * 2);
      ctx.clip();
      const [vx, vy, vl, vh] = vitre;
      for (const s of [-1, 0]) ctx.drawImage(image, vx, vy, vl, vh, s * vl, -vh / 2, vl, vh);
      // L'ombre de l'encadrement, en haut.
      ctx.strokeStyle = 'rgba(30, 14, 20, 0.55)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 1, dedans[0] + 1, dedans[1] + 1, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    });
    oculusFaits.set(nom, { pierre, verre });
  }
  const { pierre, verre } = oculusFaits.get(nom);
  const g = new THREE.Group();
  g.add(enRelief(pierre, { largeur, profondeur: 0.16, bosses: 0.04 }), enRelief(verre, { largeur, profondeur: 0.03 }));
  for (const m of g.children) m.position.y = (-cle[1] * largeur) / (dehors[0] * 2);
  return g;
}

/** Peint le mur nu : enduit ou pierres, soubassement, et les ombres portées des pièces (la lumière vient d'en haut à gauche). */
function peindreMur(T, nom, l, h, ombres, { pierreJusqua = 0 }) {
  const P = PLANS[nom];
  const { image } = T[nom];
  const t = document.createElement('canvas');
  const ech = P.ech ?? ECH;
  t.width = Math.round(l * ech);
  t.height = Math.round(h * ech);
  const ctx = t.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  let g = 17;
  const hasard = () => (g = (g * 16807) % 2147483647) / 2147483647;
  // Enduit par touches prises au hasard : aucun motif ne se répète.
  const [sx, sy, sl, sh] = P.enduit;
  for (let y = 0; y < t.height; y += 4) {
    for (let x = 0; x < t.width; x += 4) {
      ctx.drawImage(image, sx + Math.floor(hasard() * (sl - 4)), sy + Math.floor(hasard() * (sh - 4)), 4, 4, x, y, 4, 4);
    }
  }
  // Larges taches un peu plus sombres : l'enduit n'est pas d'une seule couleur.
  for (let k = 0; k < (t.width * t.height) / 2600; k++) {
    ctx.fillStyle = `rgba(90, 50, 30, ${0.03 + hasard() * 0.05})`;
    const [x, y] = [Math.floor((hasard() * t.width) / 4) * 4, Math.floor((hasard() * t.height) / 4) * 4];
    for (let j = 0; j < 4; j++) ctx.fillRect(x + Math.floor(hasard() * 5) * 4, y + j * 4, 12 + Math.floor(hasard() * 7) * 4, 4);
  }
  // Les écailles de l'enduit : celles du dessin, décollées de leur fond, semées sur tout le mur.
  if (P.ecailles) {
    semerEcailles(ctx, image, P, hasard);
  }
  if (P.pierre && pierreJusqua) {
    const [px, py, pl, ph] = P.pierre;
    const haut = Math.round(t.height - pierreJusqua * ech);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, haut, t.width, t.height - haut);
    ctx.clip();
    for (let y = t.height - ph, j = 0; y > haut - ph; y -= ph, j++) {
      for (let x = -(j % 2) * Math.round(pl / 2); x < t.width; x += pl) ctx.drawImage(image, px, py, pl, ph, x, y, pl, ph);
    }
    ctx.restore();
  }
  // Ombres : deux passes, la plus large plus légère.
  for (const [k, a] of [[1, 0.2], [0.55, 0.24]]) {
    ctx.fillStyle = `rgba(48, 24, 40, ${a})`;
    for (const { points, d } of ombres) {
      ctx.beginPath();
      points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x + l / 2 + d * k * 0.8) * ech, (h - y + d * k) * ech));
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(t);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Le mur, percé de ses ouvertures. */
function murPerce(l, h, trous, materiau) {
  const forme = new THREE.Shape([[-l / 2, 0], [l / 2, 0], [l / 2, h], [-l / 2, h]].map((p) => new THREE.Vector2(...p)));
  // Un trou ne doit pas toucher le bord de la forme.
  forme.holes = trous.map((t) => new THREE.Path(t.map(([x, y]) => new THREE.Vector2(x, Math.max(0.002, y)))));
  const g = new THREE.ShapeGeometry(forme);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / l + 0.5, p.getY(i) / h);
  const m = new THREE.Mesh(g, materiau);
  m.receiveShadow = true;
  return m;
}

/**
 * Un mur complet de l × h, tourné vers +z.
 * @param {{ T: object, nom: string, l: number, h: number, etages: number, devant: boolean, etalage?: string, materiauMur: Function }} o
 *   devant : le mur de la porte ; sinon un côté ou l'arrière, avec seulement des fenêtres.
 *   libre : [x1, x2], la partie du mur que rien ne cache (une tour, une aile) : aucune fenêtre n'en dépasse, volets compris ;
 *   aveugle : un mur sans fenêtre ;
 *   etalage : ce qu'il y a en vitrine ('vitrine_potions', 'vitrine_armes') ; rayures : les deux couleurs du store.
 */
export function construireFacade({ T, nom, l, h, etages, devant, etalage, rayures, libre, aveugle, materiauMur }) {
  const P = PLANS[nom];
  const A = atelier(T[nom], P.ech, P.fer);
  const port = Boolean(P.port);
  // Grand bâtiment (manoir) : une travée tous les 2,6 au lieu de deux fenêtres par étage.
  const large = devant && !port && l > 9;
  const travees = (demi) => {
    const n = Math.max(1, Math.floor((l / 2 - demi - 0.2) / 2.5));
    const pas = (l / 2 - demi - 0.2) / n;
    return Array.from({ length: n }, (_, i) => demi + pas * (i + 0.5)).flatMap((x) => [-x, x]).sort((a, b) => a - b);
  };
  // Les vitrines du port sont en bois de Magnolia : une autre image, donc un autre atelier.
  const V = port && etalage ? atelier(T.facade_maison_a) : null;
  const g = new THREE.Group();
  const trous = [];
  const objets = [];
  const jardinieres = [];
  const F = P.fenetre;
  const hFenetre = F.cadre[3] / A.echelle;
  const hEtage = etages > 1 ? (h - RDC) / (etages - 1) : 0;
  const bas = P.pierre ? null : P.socle;
  // Une fenêtre trop près d'une tour est écartée ; si elle toucherait alors ce qui est au milieu (de demi-largeur `milieu`), elle est retirée.
  const demiFenetre = Math.max(...F.volets.flat().map(([px]) => Math.abs(px - F.cadre[0] - F.cadre[2] / 2))) / A.echelle + 0.04;
  const degager = (xs, milieu = 0) => {
    if (aveugle) return [];
    if (!libre) return xs;
    return xs.map((x) => Math.max(libre[0] + demiFenetre, Math.min(libre[1] - demiFenetre, x))).filter((x) => x === 0 || !milieu || Math.abs(x) >= milieu + demiFenetre);
  };
  let passage = null; // le soubassement s'arrête à la porte
  const placerFenetre = (x, y) => {
    fenetre(A, P, trous, x, y);
    if (F.bac) jardinieres.push([x, port ? y - 0.22 : y - 0.1, 0.3]);
  };
  const rangee = (y1, hauteur) => {
    const n = devant && port ? 3 : devant ? 2 : Math.max(1, Math.floor(l / 2.5));
    const xs = large ? [...travees(1.3), 0].sort((a, b) => a - b) : devant && !port ? [-(l / 4 + 0.3), l / 4 + 0.3] : Array.from({ length: n }, (_, i) => (l / n) * (i + 0.5 - n / 2));
    const y = y1 + (hauteur - hFenetre) / 2 + (port ? 0.34 : F.bac ? 0.16 : 0.08);
    // Au-dessus d'une boutique, pas de fenêtre au milieu : c'est la place de l'enseigne.
    const places = degager(devant && port ? xs.filter((x) => x) : xs);
    for (const x of places) placerFenetre(x, y);
    return places;
  };

  if (devant && P.boutique) {
    const xp = l / 2 - 1.3;
    passage = porte(A, P, trous, xp);
    objets.push(...vitrine(A, T, trous, { x1: -l / 2 + 0.45, x2: xp - 0.95, bois: P.poutre, etalage }));
    // Le poinçon au-dessus de l'arche.
    A.poutre(P.poteau, [xp, 2.7], [xp, RDC], { larg: 0.19, ep: 0.1, debout: true });
  } else if (devant && port) {
    // Boutique du port : deux vitrines sous leur store, ou deux fenêtres sous un store de chaque côté de la porte.
    passage = porte(A, P, trous, 0);
    for (const s of [-1, 1]) {
      const [a, b] = [1.3, l / 2 - 0.42].map((x) => s * x).sort((u, v) => u - v);
      if (V) objets.push(...vitrine(V, T, trous, { x1: a, x2: b, bois: PLANS.facade_maison_a.poutre, etalage, debut: s > 0 ? 2 : 0, rayures }));
      else {
        for (const x of [1.75, 3.05]) placerFenetre(s * x, 1.35);
        objets.push(storeMonte(A, rayures, Math.min(s * 1.2, s * (l / 2 - 0.25)), Math.max(s * 1.2, s * (l / 2 - 0.25)), 3.0, 0.6));
      }
    }
  } else if (devant) {
    passage = porte(A, P, trous, 0);
    for (const x of degager(large ? travees(1.5) : [-(l / 4 + 0.45), l / 4 + 0.45], 0.85)) placerFenetre(x, 1.2);
    if (P.poteau) for (const s of [-1, 1]) A.poutre(P.poteau, [s * 0.98, 0.4], [s * 0.98, RDC], { larg: 0.18, ep: 0.1, debout: true });
  } else {
    const xs = rangee(0.35, RDC - 0.4);
    if (P.poteau) colombages(A, P, l, 0.4, RDC - 0.1, xs);
  }

  for (let e = 1; e < etages; e++) {
    const y1 = RDC + (e - 1) * hEtage;
    if (devant && P.balcon && e === 1) {
      const { demi, avance } = balcon(A, P, trous, l, y1);
      if (large) for (const x of degager(travees(demi), demi)) placerFenetre(x, y1 + 0.1 + (hEtage - 0.15 - hFenetre) / 2 + 0.08);
      if (P.geraniums) objets.push(...geraniums(T, demi, y1 + 0.5, avance));
      else if (T.panier_fleuri) objets.push(fleurir(T, 'panier_fleuri', [-1, 1].map((s) => bouquet(T, 'panier_fleuri', 0.95, s * (demi - 0.6), y1 + 0.42, avance + 0.02, s > 0))));
      continue;
    }
    const xs = rangee(y1 + 0.1, hEtage - 0.15);
    if (P.poteau) {
      A.poutre(P.poutre, [-l / 2, y1], [l / 2, y1], { larg: 0.24, ep: 0.16, ombre: 0.12 });
      for (const x of [-l / 2 + 0.4, 0, l / 2 - 0.4]) A.bloc([5, 150, 10, 9], { x, y: y1 - 0.07, z: 0.16, ep: 0.05 });
      colombages(A, P, l, y1 + 0.12, y1 + hEtage - 0.12, xs);
    }
  }

  if (bas) {
    const [d, f] = [passage?.x1 ?? 0, passage?.x2 ?? 0];
    for (const [a, b] of [[-l / 2, d], [f, l / 2]]) if (b - a > 0.05) A.poutre(bas, [a, 0.19], [b, 0.19], { larg: 0.38, ep: 0.13, ombre: 0 });
  }
  if (passage) {
    const marche = port ? [22, 12, 24, 10] : P.pierre || P.chaines ? P.poutre : [20, 363, 100, 18];
    A.poutre(marche, [passage.x1 - 0.12, 0.04], [passage.x2 + 0.12, 0.04], { larg: 0.09, ep: 0.68, ombre: 0 });
  }
  // Chaînes de pierre aux angles de la maison rose.
  if ((P.balcon || P.chaines) && devant) {
    for (let y = 0, k = 0; y < h - 0.3; y += 0.29, k++) {
      const large = k % 2 ? 0.2 : 0.3;
      for (const s of [-1, 1]) A.piece(rect(0, k % 2 ? 58 : 38, 12 + (k % 2 ? 0 : 6), 17), { ref: [0, k % 2 ? 75 : 55], x: s * (l / 2), y, miroir: s > 0, ep: large / 3 + 0.04, ombre: 0.05 });
    }
  }
  // Deux rangs de fleurs par jardinière, l'un derrière l'autre, l'un retourné : un vrai massif.
  if (T.jardiniere_fleurs) {
    objets.push(fleurir(T, 'jardiniere_fleurs', jardinieres.flatMap(([x, y, z]) => [
      bouquet(T, 'jardiniere_fleurs', 1.2, x, y - 0.18, z + 0.03),
      bouquet(T, 'jardiniere_fleurs', 1.1, x, y - 0.06, z - 0.16, true),
    ])));
  }

  const texture = peindreMur(T, nom, l, h, [...A.ombres, ...(V?.ombres ?? [])], { pierreJusqua: !P.pierre ? 0 : (P.pierreJusqua ?? (devant && !port ? 2.75 : h)) });
  const mur = materiauMur(texture);
  mur.bumpScale = 2; // un enduit presque lisse : le relief vient des pièces
  g.add(murPerce(l, h, trous, mur));
  const matiere = materiauMur(T[nom]);
  matiere.vertexColors = true;
  matiere.side = THREE.DoubleSide;
  if (!aveugle || bas) g.add(A.objet(matiere)); // un mur aveugle sans soubassement n'a aucune pièce en relief
  if (V) {
    const bois = materiauMur(T.facade_maison_a);
    bois.vertexColors = true;
    bois.side = THREE.DoubleSide;
    g.add(V.objet(bois));
  }
  for (const o of objets) if (o) g.add(o);
  return g;
}

/**
 * Un massif de fleurs bombé : quelques facettes suffisent (avec enRelief, les tranches de toutes les jardinières de la ville
 * feraient 700 000 sommets de plus à chaque image).
 */
function bouquet(T, nom, largeur, x, y, z, miroir = false) {
  const { width, height } = T[nom].image;
  const h = (largeur * height) / width;
  const g = new THREE.PlaneGeometry(largeur, h, 10, 5);
  const [p, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [uv.getX(i), uv.getY(i)];
    p.setZ(i, 0.2 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v + 0.15)) + 0.035 * Math.sin(u * 37 + v * 23));
    if (miroir) uv.setX(i, 1 - u);
  }
  g.computeVertexNormals();
  return g.translate(x, y + h / 2, z);
}

/** Deux jardinières de géraniums accrochées au garde-corps d'un balcon : le bac de pierre et ses fleurs, en deux rangs bombés. */
function geraniums(T, demi, y, avance) {
  const l = Math.min(1.3, demi * 0.7);
  const bacs = [-1, 1].map((s) => {
    const bac = new THREE.Mesh(new THREE.BoxGeometry(l * 0.78, 0.22, 0.3), new THREE.MeshLambertMaterial({ color: '#d8ab6c' }));
    bac.position.set(s * (demi - l * 0.55), y + 0.1, avance + 0.12);
    bac.castShadow = true;
    return bac;
  });
  const rangs = [-1, 1].flatMap((s) => [
    bouquet(T, 'geraniums', l, s * (demi - l * 0.55), y, avance + 0.2, s > 0),
    bouquet(T, 'geraniums', l * 0.92, s * (demi - l * 0.55), y + 0.08, avance + 0.02, s < 0),
  ]);
  return [...bacs, fleurir(T, 'geraniums', rangs)];
}

/** Tous les bouquets d'un mur en un seul objet par image. */
function fleurir(T, nom, geometries) {
  if (!T[nom] || !geometries.length) return null;
  const m = new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshLambertMaterial({ map: T[nom], alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}
