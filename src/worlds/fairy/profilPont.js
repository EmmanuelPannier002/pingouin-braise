/**
 * Forme des ponts bombés de la ville : hauteur du tablier et de l'arche le long du pont (axe z).
 * Logique pure (sans Three.js) : le décor s'en sert pour dessiner le pont, l'exploration pour faire
 * monter et descendre les personnages, et les tests pour vérifier que les barques passent dessous.
 */
export const PONT = {
  z1: 12, // pied nord, sur le quai
  z2: 21, // pied sud
  sommet: 1.7, // hauteur du tablier au milieu
  largeur: 5.2, // parapets compris
  passage: 4.4, // entre les parapets
  arche: { z1: 14.3, z2: 18.7, bas: -0.75, haut: 1.32 }, // ouverture au-dessus de l'eau
};

/** Axes (x) des ponts : le principal et celui de l'ouest. */
export const PONTS_X = [0, -20];

const demiLongueur = (PONT.z2 - PONT.z1) / 2;
const milieu = (PONT.z1 + PONT.z2) / 2;

/** Hauteur du tablier : une bosse douce, qui part à plat du quai (0 en dehors du pont). */
export function hauteurTablier(z) {
  const u = (z - milieu) / demiLongueur;
  return Math.abs(u) >= 1 ? 0 : (PONT.sommet * (1 + Math.cos(Math.PI * u))) / 2;
}

/** Hauteur du dessous de l'arche (null en dehors de l'ouverture). */
export function hauteurArche(z) {
  const { z1, z2, bas, haut } = PONT.arche;
  const u = (z - (z1 + z2) / 2) / ((z2 - z1) / 2);
  return Math.abs(u) > 1 ? null : bas + (haut - bas) * Math.sqrt(1 - u * u);
}

/** Hauteur du sol de la ville en (x, z) : 0 partout, sauf sur les ponts. */
export function hauteurSolVille(x, z) {
  return PONTS_X.some((xc) => Math.abs(x - xc) <= PONT.largeur / 2) ? hauteurTablier(z) : 0;
}
