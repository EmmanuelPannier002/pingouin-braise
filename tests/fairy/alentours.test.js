import { describe, expect, it } from 'vitest';
import { bloque } from '../../src/engine/collisions.js';
import { couper, decouper } from '../../src/worlds/fairy/alentours.js';
import { CANAUX } from '../../src/worlds/fairy/canauxHargeon.js';
import { BORNES_HARGEON, POINTS_HARGEON, ZONES_HARGEON } from '../../src/worlds/fairy/decorHargeon.js';
import { BORNES_VILLE, ZONES_VILLE } from '../../src/worlds/fairy/decorVille.js';
import { creux, ESCALIERS, hauteurTerrasses, NIVEAUX, placesMaisons } from '../../src/worlds/fairy/planTerrasses.js';

describe('découpes', () => {
  it('un rectangle troué garde sa surface moins celle du trou', () => {
    const aire = (r) => (r.x2 - r.x1) * (r.z2 - r.z1);
    const restes = decouper({ x1: 0, z1: 0, x2: 10, z2: 10 }, [{ x1: 4, z1: 4, x2: 6, z2: 12 }]);
    expect(restes.reduce((s, r) => s + aire(r), 0)).toBeCloseTo(100 - 12);
  });

  it('un mur s’ouvre devant un escalier, dans les deux sens', () => {
    const trou = [{ x1: -5, x2: 0, z1: -2, z2: 2 }];
    expect(couper([0, 9], [0, -9], trou)).toEqual([[[0, 9], [0, 2]], [[0, -2], [0, -9]]]);
    expect(couper([-9, 2], [9, 2], trou)).toEqual([[[-9, 2], [-5, 2]], [[0, 2], [9, 2]]]);
    expect(couper([3, 9], [3, -9], trou)).toEqual([[[3, 9], [3, -9]]]);
  });
});

describe('terrasses de Magnolia', () => {
  it('le joueur ne peut ni monter ni entrer dans un mur : la zone de marche s’arrête au pied', () => {
    for (let x = BORNES_VILLE.x1 - 5; x <= BORNES_VILLE.x2 + 5; x += 0.5)
      for (let z = BORNES_VILLE.z1; z <= BORNES_VILLE.z2; z += 0.5)
        if (!bloque(x, z, { zones: ZONES_VILLE })) expect(hauteurTerrasses(x, z), `${x}, ${z}`).toBe(0);
  });

  it('chaque escalier monte sans saut, de son pied au niveau suivant', () => {
    for (const e of ESCALIERS) {
      const r = creux(e);
      const point = (t) => (e.sens === 'n' ? [e.x, r.z2 + (r.z1 - r.z2) * t] : [r.x2 + (r.x1 - r.x2) * t, e.z]);
      let avant = hauteurTerrasses(...point(-0.02));
      expect(avant).toBe(e.bas);
      for (let t = 0; t <= 1.02; t += 0.02) {
        const h = hauteurTerrasses(...point(t));
        expect(h - avant).toBeGreaterThanOrEqual(-1e-6);
        expect(h - avant).toBeLessThan(0.2);
        avant = h;
      }
      expect(avant).toBeCloseTo(e.y);
    }
  });

  it('chaque maison tient entière sur sa terrasse, sans toucher une autre maison ni un escalier', () => {
    const maisons = placesMaisons();
    for (const m of maisons) {
      const y = hauteurTerrasses(m.x, m.z);
      expect(NIVEAUX).toContain(y);
      for (const [dx, dz] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]]) expect(hauteurTerrasses(m.x + dx, m.z + dz), `${m.x}, ${m.z}`).toBe(y);
      for (const n of maisons) if (n !== m) expect(Math.max(Math.abs(n.x - m.x), Math.abs(n.z - m.z)), `${m.x}, ${m.z}`).toBeGreaterThan(7);
    }
  });
});

describe('canaux de Hargeon', () => {
  it('le joueur s’arrête avant l’eau, et toute la ville reste ouverte', () => {
    const carte = { zones: ZONES_HARGEON };
    for (const c of CANAUX) for (let z = BORNES_HARGEON.z1; z <= BORNES_HARGEON.z2; z++) for (const x of [c.x1, c.x2]) expect(bloque(x, z, carte)).toBe(true);
    // Une ancienne position, au bord de l'ancienne zone, reste valable.
    for (const [x, z] of [[-23, 0], [23, 0], POINTS_HARGEON.arrivee]) expect(bloque(x, z, carte)).toBe(false);
  });
});
