import { describe, expect, it } from 'vitest';
import { bloque, glisser } from '../../src/engine/collisions.js';
import { creerBordure, creerSentier } from '../../src/worlds/fairy/sentier.js';

const { hors } = creerSentier({ lignes: [[[0, 20], [0, -20]]], largeur: 2.8, clairieres: [{ x: 0, z: 0, r: 5 }] });
const nouvelle = () => creerBordure({ hors, z1: -15, z2: 15 });
const carteDe = (b) => ({ libre: b.libre, obstaclesPres: b.obstaclesPres });

/** Marche tout droit jusqu'à être arrêté. */
function marcher(carte, x, z, dx, dz) {
  for (let k = 0; k < 400; k++) ({ x, z } = glisser(x, z, dx * 0.05, dz * 0.05, carte));
  return { x, z };
}

describe("Bordure d'un sentier", () => {
  it("on s'approche d'un rocher jusqu'à le toucher, de face comme de côté", () => {
    const b = nouvelle();
    b.pied(0, -6.4, 1.5);
    const face = marcher(carteDe(b), 0, 0, 0, -1);
    expect(face.z + 6.4).toBeLessThan(0.7); // avant : arrêté à 1,7
    b.pied(6.4, 0, 1.5);
    const cote = marcher(carteDe(b), 0, 0, 1, 0);
    expect(6.4 - 0.75 - cote.x).toBeLessThan(0.45);
  });

  it("sans rien devant soi, on entre un peu dans le décor, pas plus loin", () => {
    const p = marcher(carteDe(nouvelle()), 0, 0, 1, 0);
    expect(hors(p.x, p.z)).toBeGreaterThan(0.9); // avant : arrêté à -0,35
    expect(hors(p.x, p.z)).toBeLessThan(1.3);
  });

  it("une place où l'on tenait avant reste libre, même contre un gros rocher", () => {
    const b = nouvelle();
    for (let z = -14; z < 14; z += 1.3) for (const x of [-6, -4, 4, 6]) b.pied(x, z, 6);
    for (let x = -8; x < 8; x += 0.1) {
      for (let z = -14; z < 14; z += 0.1) {
        if (!bloque(x, z, { libre: (a, c) => hors(a, c) < 0 })) expect(bloque(x, z, carteDe(b)), `${x},${z}`).toBe(false);
      }
    }
  });
});
