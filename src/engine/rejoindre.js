/**
 * Un personnage court rejoindre son joueur, où qu'il soit, en contournant les obstacles. Logique pure : se teste dans Node.
 */
import { chemin, ligneLibre, placeLibre } from './collisions.js';

/** Il est arrivé quand il est à cette distance : il reprend alors sa place derrière son joueur. */
export const ARRIVEE = 1.2;
/** On ne recalcule le chemin que si le joueur s'est éloigné de sa fin, et pas plus souvent que ça (secondes). */
const ECART_CHEMIN = 1.5;
const PATIENCE = 0.6;

/**
 * Fait courir `pos` vers `cible` pendant `dt`.
 * @param {{ x, z }} pos       modifié sur place
 * @param {object} course      mémoire de la course ({} au départ), à redonner à chaque image
 * @returns {{ dx, dz, arrive }}  le pas fait, et s'il est arrivé
 */
export function courirVers(pos, cible, carte, course, { dt, vitesse, options = {} }) {
  course.attente = (course.attente ?? 0) - dt;
  const loinDuBut = !course.but || Math.hypot(cible.x - course.but.x, cible.z - course.but.z) > ECART_CHEMIN;
  if (course.attente <= 0 && (loinDuBut || !course.points?.length)) {
    course.attente = PATIENCE;
    const ancien = course.but;
    course.but = { x: cible.x, z: cible.z };
    const but = [course.but];
    if (ligneLibre(pos, cible, carte)) course.points = but;
    // Le joueur marche pendant ce temps : on prolonge le chemin, bien moins long à calculer qu'un nouveau.
    else if (course.points?.length && ligneLibre(ancien, cible, carte)) course.points.push(course.but);
    else {
      // En suivant son joueur de près, il a pu finir dans un obstacle : il part de la place libre d'à côté.
      const depart = placeLibre(pos.x, pos.z, carte, { portee: 3 }) ?? pos;
      const trouve = chemin(depart, cible, carte, options);
      // Aucun chemin : il y va tout droit, il ne doit jamais rester en arrière.
      course.points = trouve ? [depart, ...trouve] : but;
    }
  }
  const avant = { x: pos.x, z: pos.z };
  let reste = vitesse * dt;
  while (reste > 0 && course.points?.length) {
    const p = course.points[0];
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    const part = d > reste ? reste / d : 1;
    pos.x += (p.x - pos.x) * part;
    pos.z += (p.z - pos.z) * part;
    reste -= d;
    if (part === 1) course.points.shift();
    if (Math.hypot(cible.x - pos.x, cible.z - pos.z) <= ARRIVEE) break;
  }
  return { dx: pos.x - avant.x, dz: pos.z - avant.z, arrive: Math.hypot(cible.x - pos.x, cible.z - pos.z) <= ARRIVEE };
}
