import { describe, expect, it } from 'vitest';
import { bloque, glisser } from '../../src/engine/collisions.js';
import { creerBordure, creerSentier } from '../../src/worlds/fairy/sentier.js';

const { hors } = creerSentier({ lignes: [[[0, 20], [0, -20]]], largeur: 2.8, clairieres: [{ x: 0, z: 0, r: 5 }] });
const nouvelle = () => creerBordure({ hors, bornes: { x1: -8, x2: 8 }, z1: -15, z2: 15 });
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

  it('aucun trou : ce qui arrête le joueur est toujours un objet, jamais le vide', () => {
    const b = nouvelle();
    const poses = [];
    b.fermer((x, z) => {
      poses.push([x, z]);
      b.pied(x, z, 1.4);
    });
    expect(poses.length).toBeGreaterThan(5);
    const seulsObjets = { obstaclesPres: b.obstaclesPres };
    for (let a = 0; a < 48; a++) {
      const angle = (a / 48) * Math.PI * 2;
      if (Math.abs(Math.cos(angle)) < 0.5) continue; // les deux bouts du sentier sont des sorties
      const p = marcher(seulsObjets, 0, 0, Math.cos(angle), Math.sin(angle));
      expect(hors(p.x, p.z), `${p.x},${p.z}`).toBeLessThan(2);
    }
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
