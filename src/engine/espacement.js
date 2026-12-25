/**
 * Pendant un dialogue, personne ne se tient dans un autre : à l'écran, chacun doit se voir en entier.
 * Logique pure (ni rendu ni DOM) : exploration.js l'applique au joueur et à ses compagnons.
 */
import { RAYON_PERSONNAGE, bloque, ligneLibre } from './collisions.js';

/**
 * Écart voulu entre deux personnages côte à côte, et l'un derrière l'autre : la caméra, en hauteur, les décale moins, et le nom de
 * celui de devant ne doit pas s'écrire sur l'autre. On s'écarte donc plutôt sur le côté.
 */
export const ECART_COTE = 1.35;
export const ECART_FOND = 2.2;

/** 1 ou plus : bien séparés à l'écran ; 0 : au même endroit. `l` : largeur, 1 pour un personnage normal, 2 pour un colosse. */
export function separation(a, b, fond = ECART_FOND) {
  const l = ((a.l ?? 1) + (b.l ?? 1)) / 2;
  return Math.hypot((a.x - b.x) / ECART_COTE, (a.z - b.z) / fond) / l;
}

/** Séparation avec le plus proche des autres. */
const isolement = (p, autres, fond) => Math.min(Infinity, ...autres.map((a) => separation(p, a, fond)));

/**
 * Où ce personnage doit se mettre pour ne plus se confondre avec les autres : la place libre la plus proche, qu'il
 * atteint en ligne droite. À l'étroit (ponton, couloir), celle qui l'écarte le plus.
 * @param {{ x, z, l? }} p
 * @param {{ x, z, l? }[]} autres
 * @param {(p: { x, z }) => boolean} [o.permis]  écarte d'autres places (une sortie…)
 * @param {number} [o.fond]  l'écart voulu l'un derrière l'autre
 * @returns {{ x, z } | null}  null : il est bien où il est, ou rien n'est mieux
 */
export function placeEcartee(p, autres, carte, { permis = () => true, portee = 3, rayon = RAYON_PERSONNAGE, fond = ECART_FOND } = {}) {
  const ici = isolement(p, autres, fond);
  if (ici >= 1) return null;
  // En suivant le joueur de près, il a pu finir dans un obstacle : il doit pouvoir en sortir.
  const coince = bloque(p.x, p.z, carte, rayon);
  let mieux = null;
  let ecartMieux = ici + 0.1; // pour moins que ça, il ne se dérange pas
  for (let r = 0.2; r <= portee; r += 0.2) {
    let choix = null;
    let ecartChoix = 0;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, l: p.l };
      const ecart = isolement(q, autres, fond);
      if (ecart <= Math.max(ecartChoix, Math.min(ecartMieux, 1 - 1e-9))) continue;
      if (bloque(q.x, q.z, carte, rayon) || !permis(q) || !(coince || ligneLibre(p, q, carte, rayon))) continue;
      choix = { x: q.x, z: q.z };
      ecartChoix = ecart;
    }
    if (!choix) continue;
    if (ecartChoix >= 1) return choix;
    mieux = choix;
    ecartMieux = ecartChoix;
  }
  return mieux;
}
