/**
 * Le plan de la résidence Ebar : neuf pièces de part et d'autre d'une longue galerie. Logique pure (testée dans Node).
 * x vers l'est, z vers la caméra (le sud). On arrive par le cellier, au sud-ouest.
 *
 *      chambre   |  cabinet  | trophées        z -26 à -12
 *      musique   |   hall    |  serre          z -12 à 3
 *            galerie des portraits             z 3 à 10
 *      cellier | cuisine | salle à manger      z 10 à 22
 */

export const PIECES = {
  cellier: { x1: -27, x2: -14, z1: 10, z2: 22 },
  cuisine: { x1: -14, x2: 4, z1: 10, z2: 22 },
  salle: { x1: 4, x2: 27, z1: 10, z2: 22 },
  galerie: { x1: -27, x2: 27, z1: 3, z2: 10 },
  musique: { x1: -27, x2: -10, z1: -12, z2: 3 },
  hall: { x1: -10, x2: 10, z1: -12, z2: 3 },
  serre: { x1: 10, x2: 27, z1: -12, z2: 3 },
  chambre: { x1: -27, x2: -9, z1: -26, z2: -12 },
  cabinet: { x1: -9, x2: 9, z1: -26, z2: -12 },
  trophees: { x1: 9, x2: 27, z1: -26, z2: -12 },
};

/** Les portes. `mur` : 'h' (on la passe du nord au sud) ou 'v' (d'est en ouest) ; `demi` : la moitié de sa largeur. */
export const PORTES = [
  { mur: 'h', x: -20.5, z: 10, demi: 1.1 },
  { mur: 'h', x: -5, z: 10, demi: 1.1 },
  { mur: 'h', x: 15.5, z: 10, demi: 1.5 },
  { mur: 'v', x: -14, z: 17, demi: 1.1 },
  { mur: 'v', x: 4, z: 17, demi: 1.1 },
  { mur: 'h', x: -18.5, z: 3, demi: 1.1 },
  { mur: 'h', x: 0, z: 3, demi: 1.9 },
  { mur: 'h', x: 18.5, z: 3, demi: 1.1 },
  { mur: 'v', x: -10, z: -4, demi: 1.1 },
  { mur: 'v', x: 10, z: -4, demi: 1.1 },
  { mur: 'h', x: -18.5, z: -12, demi: 1.1 },
  { mur: 'h', x: 18.5, z: -12, demi: 1.1 },
  { mur: 'h', x: 0, z: -12, demi: 1.1 },
];

export const BORNES_RESIDENCE = { x1: -27, x2: 27, z1: -26, z2: 25 };

export const COFFRES_RESIDENCE = {
  residence_cellier: { x: -25.4, z: 11.8 },
  residence_cuisine: { x: 2.2, z: 11.8 },
  residence_salle: { x: 25.4, z: 20 },
  residence_serre: { x: 25.2, z: -10.2 },
  residence_trophees: { x: 24.8, z: -24.2 },
  residence_chambre: { x: -11, z: -24.2 },
};

export const POINTS_RESIDENCE = {
  arrivee: [-20.5, 20],
  sortie: 23.4,
  lacryma: { x: 7.6, z: 0.6, cote: -1 },
  secretaire: { x: -24, z: -14.6 },
  pupitre: { x: 0, z: -20.4 },
  statue: { x: 5, z: -8.6 },
  piano: { x: -23, z: -7.4 },
  marmite: { x: -10.6, z: 11.9 },
  lit: { x: -17.6, z: -21 },
  vitrine: { x: 14.4, z: -24.9 },
  portraits: [-14, 5.4, 24],
};

/** Le boyau du passage secret, au sud du cellier. */
const BOYAU = { x1: -21.9, x2: -19.1, z1: 21, z2: 25 };

/** Où l'on marche : chaque pièce, les portes entre elles et le boyau. */
export function zonesResidence() {
  const pieces = Object.values(PIECES).map((p) => ({ x1: p.x1 + 0.2, x2: p.x2 - 0.2, z1: p.z1 + 0.35, z2: p.z2 - 0.15 }));
  return [...pieces, BOYAU, ...PORTES.map(passageDe)];
}

/** Ce qu'on traverse en passant une porte. */
export function passageDe({ mur, x, z, demi }) {
  return mur === 'h' ? { x1: x - demi, x2: x + demi, z1: z - 1.3, z2: z + 1.3 } : { x1: x - 1.3, x2: x + 1.3, z1: z - demi, z2: z + demi };
}

/** Les pans d'un mur entre ses portes : [de, à] le long de `axe`. */
function pans(debut, fin, trous) {
  const liste = [];
  let a = debut;
  for (const [t1, t2] of [...trous].sort((p, q) => p[0] - q[0])) {
    if (t1 > a) liste.push([a, t1]);
    a = t2;
  }
  if (fin > a) liste.push([a, fin]);
  return liste;
}

/**
 * Tous les pans de mur. Horizontaux : { mur: 'h', z, x1, x2, sud: la pièce dont on voit ce mur } ; verticaux, coupés en
 * tronçons : { mur: 'v', x, z1, z2, ouest, est }.
 */
export function pansDeMur() {
  const h = [];
  const v = new Map();
  for (const [id, p] of Object.entries(PIECES)) {
    const portes = PORTES.filter((q) => q.mur === 'h' && q.z === p.z1 && q.x > p.x1 && q.x < p.x2);
    for (const [x1, x2] of pans(p.x1, p.x2, portes.map((q) => [q.x - q.demi, q.x + q.demi]))) h.push({ mur: 'h', z: p.z1, x1, x2, sud: id });
    for (const [cote, x] of [['est', p.x1], ['ouest', p.x2]]) {
      const trous = PORTES.filter((q) => q.mur === 'v' && q.x === x && q.z > p.z1 && q.z < p.z2).map((q) => [q.z - q.demi, q.z + q.demi]);
      for (const [a, b] of pans(p.z1, p.z2, trous)) {
        const n = Math.max(1, Math.round((b - a) / 2.4));
        for (let k = 0; k < n; k++) {
          const [z1, z2] = [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n];
          const cle = `${x}|${z1.toFixed(2)}|${z2.toFixed(2)}`;
          if (!v.has(cle)) v.set(cle, { mur: 'v', x, z1, z2 });
          v.get(cle)[cote] = id;
        }
      }
    }
  }
  return [...h, ...v.values()];
}

/** Dans la même pièce, ou tout près l'un de l'autre (une porte les sépare). */
export const seVoient = (a, b) => pieceDe(a.x, a.z) === pieceDe(b.x, b.z) || Math.hypot(a.x - b.x, a.z - b.z) < 5;

/** La pièce où se trouve ce point (null dans l'épaisseur d'un mur, ou dehors). */
export const pieceDe = (x, z) => Object.keys(PIECES).find((id) => x > PIECES[id].x1 && x < PIECES[id].x2 && z > PIECES[id].z1 && z < PIECES[id].z2) ?? null;
