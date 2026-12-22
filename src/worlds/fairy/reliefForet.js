/**
 * Le relief du bois : un terrain vallonné, un sentier creusé par les pas, et des talus qui montent dès qu'on sort
 * du chemin. Sans rendu : sert au sol, à la marche et à la pose des objets.
 */
import { Float32BufferAttribute } from 'three';

export const PAS_SOL = 0.5;

const doux = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * `hors(x, z)` : distance à la zone où l'on marche ; `distance(x, z)` : au milieu du sentier ;
 * `plat` : { x, z, r } un endroit à garder plat (le camp).
 * @returns {{ hauteur(x, z), max: number }}
 */
export function reliefForet({ hors, distance, plat }) {
  const calcul = (x, z) => {
    const vallons = 0.8 + Math.sin(x * 0.21 + z * 0.13) * 0.17 + Math.sin(z * 0.27 - x * 0.08) * 0.16;
    const calme = plat ? 1 - doux(plat.r, plat.r + 4, Math.hypot(x - plat.x, z - plat.z)) : 0;
    const sol = vallons + (0.7 - vallons) * calme;
    const creux = 0.42 * (1 - doux(0.95, 1.7, distance(x, z))) * (1 - calme);
    const d = hors(x, z);
    const bosses = 1 + 0.35 * Math.sin(x * 0.55 + 1.3) * Math.sin(z * 0.47);
    return sol - creux + doux(0, 2.2, d) * 1.45 * bosses + doux(4, 13, d) * 1.3;
  };
  // Mêmes carreaux que le sol affiché, coupés dans la même diagonale : rien ne flotte ni ne s'enfonce.
  const memoire = new Map();
  const coin = (i, j) => {
    const cle = i * 4096 + j;
    let h = memoire.get(cle);
    if (h === undefined) memoire.set(cle, (h = calcul(i * PAS_SOL, j * PAS_SOL)));
    return h;
  };
  const hauteur = (x, z) => {
    const i = Math.floor(x / PAS_SOL);
    const j = Math.floor(z / PAS_SOL);
    const u = x / PAS_SOL - i;
    const v = z / PAS_SOL - j;
    const [b, c] = [coin(i, j + 1), coin(i + 1, j)];
    if (u + v <= 1) {
      const a = coin(i, j);
      return a + (c - a) * u + (b - a) * v;
    }
    const d = coin(i + 1, j + 1);
    return d + (b - d) * (1 - u) + (c - d) * (1 - v);
  };
  return { hauteur, max: 4.7 };
}

/**
 * Donne au sol (plan couché, en carreaux de PAS_SOL) la forme du relief, et de l'ombre aux creux et aux pentes
 * (sinon, vu de haut, le relief se devine à peine).
 */
export function epouserRelief(maillage, hauteur) {
  const p = maillage.geometry.getAttribute('position');
  const { x, z } = maillage.position;
  for (let k = 0; k < p.count; k++) p.setZ(k, hauteur(x + p.getX(k), z - p.getY(k)));
  maillage.geometry.computeVertexNormals();
  const n = maillage.geometry.getAttribute('normal');
  const couleurs = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) {
    const [px, pz, h] = [x + p.getX(k), z - p.getY(k), p.getZ(k)];
    const autour = (hauteur(px - 1, pz) + hauteur(px + 1, pz) + hauteur(px, pz - 1) + hauteur(px, pz + 1)) / 4;
    const jour = Math.max(0.45, Math.min(1.25, 1 + (h - autour) * 1.5)); // un creux est sombre, une bosse prend la lumière
    const pente = doux(0.05, 0.3, 1 - n.getZ(k)); // la terre affleure sur les pentes
    couleurs.set([jour * (1 + pente * 0.5), jour * (1 - pente * 0.22), jour * (1 - pente * 0.3)], k * 3);
  }
  maillage.geometry.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  maillage.material.vertexColors = true;
  maillage.geometry.computeBoundingSphere();
}
