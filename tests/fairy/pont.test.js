import { describe, expect, it } from 'vitest';
import { hauteurArche, hauteurSolVille, hauteurTablier, PONT } from '../../src/worlds/fairy/profilPont.js';

describe('ponts bombés de la ville', () => {
  it('part à plat des quais et culmine au milieu', () => {
    expect(hauteurTablier(PONT.z1)).toBe(0);
    expect(hauteurTablier(PONT.z2)).toBe(0);
    expect(hauteurTablier((PONT.z1 + PONT.z2) / 2)).toBeCloseTo(PONT.sommet);
  });
  it("le sol n'est relevé que sur les ponts", () => {
    expect(hauteurSolVille(0, 16.5)).toBeCloseTo(PONT.sommet);
    expect(hauteurSolVille(-20, 16.5)).toBeCloseTo(PONT.sommet);
    expect(hauteurSolVille(-10, 16.5)).toBe(0);
    expect(hauteurSolVille(0, 0)).toBe(0);
  });
  it('les barques passent sous l’arche, et l’arche reste sous le tablier', () => {
    // Le haut de la plus haute barque est à 0,6 au-dessus du quai (vagues comprises).
    for (const z of [15.4, 17.6]) expect(hauteurArche(z)).toBeGreaterThan(0.75);
    for (let z = PONT.arche.z1; z <= PONT.arche.z2; z += 0.1) expect(hauteurArche(z)).toBeLessThan(hauteurTablier(z) - 0.1);
  });
});
