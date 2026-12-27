/**
 * Les canaux de Hargeon : un bras de mer de chaque côté de la ville, bordé d'une balustrade, et la ville qui continue
 * sur l'autre quai. Le joueur s'arrête à la balustrade.
 */
import { creerAlentours, TOUR } from './alentours.js';

/** Les bras d'eau, creusés dans le sol. */
export const CANAUX = [
  { x1: -29.8, z1: -34, x2: -25.2, z2: 60 },
  { x1: 25.2, z1: -34, x2: 29.8, z2: 60 },
];
/** Les quartiers d'en face, tout en pavés. */
export const QUARTIERS = [
  { x1: -80, z1: -34, x2: -29.8, z2: 60 },
  { x1: 29.8, z1: -34, x2: 80, z2: 60 },
];
/** La place va jusqu'aux balustrades. */
export const BOUTS_DE_PLACE = [
  { x1: -25.2, z1: -5, x2: -18, z2: 2 },
  { x1: 18, z1: -5, x2: 25.2, z2: 2 },
];
/** Barques amarrées dans les canaux (voir flotte dans decorHargeon.js) : cap le long de l'eau. */
export const BARQUES = [
  { x: 28, z: 13, dessin: 'barque_rames', largeur: 3.6 },
  { x: 26.9, z: 4 },
  { x: 28.2, z: -9.5, dessin: 'barque_rames', largeur: 3.6 },
  { x: 27, z: -21 },
  { x: -28.1, z: 15 },
  { x: -26.9, z: 5.5, dessin: 'barque_rames', largeur: 3.6 },
  { x: -28.2, z: -8 },
  { x: -27, z: -19.5, dessin: 'barque_rames', largeur: 3.6 },
].map((b, i) => ({ type: 'barque', cap: i % 2 ? Math.PI / 2 : -Math.PI / 2, largeur: 3, ...b }));

/** @param o  { modeles, lampadaire(), vegetal(nom, largeur, options?), pierre(), quai() } */
export function construireCanaux(scene, o) {
  const A = creerAlentours(scene, o);
  const maisons = [];
  const lampes = [];
  const arbres = [];
  for (const s of [-1, 1]) {
    A.quai([s * 25.2, -34], [s * 25.2, 60]);
    A.quai([s * 29.8, -34], [s * 29.8, 60]);
    A.quai([s * 29.8, -34], [s * 80, -34]);
    A.ligne('balustrade', [s * 24.8, -33.5], [s * 24.8, 36]);
    // Une rangée au bord de l'eau, face à la ville, puis deux rangées derrière.
    for (const z of [27.5, 19.8, 12.1, 4.4, -7.6, -15.3, -23]) maisons.push({ x: s * 36.2, z, tour: TOUR[s < 0 ? 'est' : 'ouest'] });
    for (const z of [12.9, 5.2, -6.8, -14.5, -22.4]) maisons.push({ x: s * 45.4, z, tour: TOUR.sud });
    for (const z of [-7.4, -15, -23]) maisons.push({ x: s * 54, z, tour: TOUR.sud });
    for (const z of [23.6, 8.2, -11.5, -28.4]) lampes.push({ x: s * 32, z });
    for (const x of [41, 50]) lampes.push({ x: s * x, z: -29.4 });
    for (const x of [35, 40.6, 49.6]) arbres.push({ x: s * x, z: -1.5 });
  }
  A.lotir(o.modeles, maisons);
  A.copier(o.lampadaire(), lampes);
  A.copier(o.vegetal('cerisier', 3.6, { loin: true }), arbres);
  A.finir();
}
