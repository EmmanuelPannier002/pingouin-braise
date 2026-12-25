import { describe, expect, it } from 'vitest';
import { bloque } from '../../src/engine/collisions.js';
import { ARRIVEE, courirVers } from '../../src/engine/rejoindre.js';

const carte = { zones: [{ x1: -30, z1: -30, x2: 30, z2: 30 }], obstacles: [{ x1: -1, z1: -8, x2: 1, z2: 8 }] };
/** Court jusqu'à l'arrivée ; `bouger(t)` peut déplacer la cible. */
function courir(pos, cible, laCarte = carte, bouger = () => {}) {
  const course = {};
  const trace = [];
  for (let t = 0; t < 20; t += 1 / 60) {
    bouger(t);
    const pas = courirVers(pos, cible, laCarte, course, { dt: 1 / 60, vitesse: 9 });
    trace.push({ ...pos, pas: Math.hypot(pas.dx, pas.dz) });
    if (pas.arrive) return { t, trace };
  }
  return { t: Infinity, trace };
}

describe('Rejoindre son joueur en courant', () => {
  it('contourne un mur sans le traverser ni se téléporter', () => {
    const { t, trace } = courir({ x: -10, z: 0 }, { x: 10, z: 0 });
    expect(t).toBeLessThan(5);
    for (const p of trace) {
      expect(bloque(p.x, p.z, carte, 0.3)).toBe(false);
      expect(p.pas).toBeLessThan(0.16);
    }
  });

  it('rattrape un joueur qui marche', () => {
    const cible = { x: 5, z: 0 };
    expect(courir({ x: -10, z: 0 }, cible, carte, () => (cible.z = Math.min(25, cible.z + 4 / 60))).t).toBeLessThan(10);
  });

  it('parti de l\'intérieur d\'un obstacle, ou sans chemin possible, il arrive quand même', () => {
    expect(courir({ x: 0, z: 0 }, { x: 10, z: 0 }).t).toBeLessThan(5);
    const coupee = { ...carte, obstacles: [{ x1: -1, z1: -30, x2: 1, z2: 30 }] };
    const pos = { x: -5, z: 0 };
    expect(courir(pos, { x: 5, z: 0 }, coupee).t).toBeLessThan(5);
    expect(Math.hypot(pos.x - 5, pos.z)).toBeLessThanOrEqual(ARRIVEE);
  });
});
