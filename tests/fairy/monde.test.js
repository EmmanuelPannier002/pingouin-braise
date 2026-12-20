import { describe, expect, it } from 'vitest';
import { dansPolygone } from '../../src/engine/collisions.js';
import monde from '../../content/fairy/monde.json';

const lieu = (id) => monde.lieux.find((l) => l.id === id);

describe('carte du royaume', () => {
  it('les villes et les points d\'arrivée sont sur la terre ferme, dans la zone jouable', () => {
    const j = monde.jouable;
    for (const l of monde.lieux) {
      for (const [x, y] of [l.position, l.arrivee]) {
        expect(dansPolygone(x, y, monde.terre)).toBe(true);
        expect(x > j.x1 && x < j.x2 && y > j.y1 && y < j.y2).toBe(true);
      }
    }
  });

  it('Hargeon est au sud de la ville de la guilde', () => {
    expect(lieu('hargeon').position[1]).toBeGreaterThan(lieu('magnolia').position[1]);
  });

  it('la carte est grande (plus de 250 unités d\'ouest en est)', () => {
    expect((monde.jouable.x2 - monde.jouable.x1) * monde.echelle).toBeGreaterThan(250);
  });
});

describe('dansPolygone', () => {
  it('reconnaît l\'intérieur et l\'extérieur d\'un carré', () => {
    const carre = [[0, 0], [10, 0], [10, 10], [0, 10]];
    expect(dansPolygone(5, 5, carre)).toBe(true);
    expect(dansPolygone(15, 5, carre)).toBe(false);
  });
});
