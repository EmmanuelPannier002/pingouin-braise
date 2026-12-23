import { describe, expect, it } from 'vitest';
import { chemin } from '../../src/engine/collisions.js';
import { ZONES_VILLE } from '../../src/worlds/fairy/decorVille.js';
import { geometrieRelief, hauteurMarches, MARCHES, profondeursFacade, ventBanniere } from '../../src/worlds/fairy/reliefGuilde.js';

const carte = profondeursFacade(() => [225, 190, 150]); // une façade toute en pierre
const profondeur = (x, y) => carte[y * 576 + x];

describe('façade de la guilde en relief', () => {
  it('les poutres et l’arche avancent, les vitres et la porte reculent', () => {
    expect(profondeur(100, 124)).toBeGreaterThan(0.1); // poutre
    expect(profondeur(209, 300)).toBeGreaterThan(0.1); // pilier de la porte
    expect(profondeur(57, 80)).toBeLessThan(0); // vitre
    expect(profondeur(288, 340)).toBeLessThan(0); // porte
  });

  it('le mur en volume reste assez léger, sans point invalide', () => {
    const g = geometrieRelief(carte, [[0, 576]]);
    expect(g.index.count / 3).toBeLessThan(40000);
    expect(g.attributes.position.array.every(Number.isFinite)).toBe(true);
  });

  it('la bannière reste accrochée en haut et n’entre jamais dans le mur', () => {
    for (let t = 0; t < 120; t += 0.37) {
      for (const cote of [-1, 0, 1]) {
        expect(ventBanniere(cote, 0, t).z).toBeCloseTo(0);
        for (const bas of [0.3, 0.6, 1]) expect(ventBanniere(cote, bas, t).z).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('on monte les marches jusqu’à la porte', () => {
    expect(hauteurMarches(0, -40)).toBe(0);
    expect(hauteurMarches(0, -41.9)).toBeCloseTo(3 * MARCHES.hauteur);
    expect(hauteurMarches(5, -41.9)).toBe(0);
    const murs = [-1, 1].map((s) => ({ x1: s > 0 ? 2.2 : -11.6, z1: -43, x2: s > 0 ? 11.6 : -2.2, z2: -42 }));
    expect(chemin({ x: 0, z: -38 }, { x: 0, z: -41.9 }, { zones: ZONES_VILLE, obstacles: murs })).not.toBeNull();
  });
});
