import { describe, expect, it } from 'vitest';
import { PLANS_FORET } from '../../src/worlds/fairy/decorForet.js';
import { reliefForet } from '../../src/worlds/fairy/reliefForet.js';

describe.each(['foret', 'foret_fond'])('relief du bois (%s)', (zone) => {
  const { hors, distance, bornes } = PLANS_FORET[zone];
  const { hauteur, max } = reliefForet({ hors, distance });

  it('le sol reste entre 0 et la hauteur maximale, sans marche infranchissable là où on marche', () => {
    for (let x = bornes.x1; x < bornes.x2; x += 1) {
      for (let z = bornes.z1; z < bornes.z2; z += 1) {
        const h = hauteur(x, z);
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(max);
        if (hors(x, z) < 0) expect(Math.abs(hauteur(x + 0.25, z) - h)).toBeLessThan(0.25);
      }
    }
  });

  it('des talus bordent le chemin', () => {
    const [x, z] = PLANS_FORET[zone].points.arrivee;
    expect(hauteur(x + 7, z)).toBeGreaterThan(hauteur(x, z) + 1);
  });
});
