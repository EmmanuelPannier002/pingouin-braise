import { describe, expect, it } from 'vitest';
import { distancesHerbe } from '../../src/worlds/fairy/lisiere.js';

describe('Lisière entre l\'herbe et les pavés', () => {
  const zone = { x1: 0, z1: 0, x2: 10, z2: 10 };
  const en = ({ d, l }, x, z) => d[Math.floor(z * 8) * l + Math.floor(x * 8)];

  it('vaut 0 dans l\'herbe et grandit en s\'éloignant du bord', () => {
    const r = distancesHerbe({ zone, sols: [{ x1: 2, z1: 0, x2: 10, z2: 10 }] });
    expect(en(r, 1, 5)).toBe(0);
    expect(en(r, 3, 5)).toBeCloseTo(1.125, 2);
    expect(en(r, 9, 5)).toBe(3);
  });

  it('ne met pas de bord entre deux dalles qui se recouvrent, ni au bord de l\'eau', () => {
    const r = distancesHerbe({ zone, sols: [{ x1: 0, z1: 0, x2: 6, z2: 5 }, { x1: 4, z1: 0, x2: 10, z2: 5 }], neutres: [{ x1: 0, z1: 5, x2: 10, z2: 10 }] });
    expect(Math.min(...r.d)).toBe(3);
  });
});
