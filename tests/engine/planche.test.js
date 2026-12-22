import { describe, expect, it } from 'vitest';
import { reperesVictoire, zonesVisibles } from '../../src/engine/planche.js';

/** Une planche vide où l'on remplit des rectangles. */
function planche(l, h, rectangles) {
  const data = new Uint8ClampedArray(l * h * 4);
  for (const r of rectangles) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.l; x++) data[(y * l + x) * 4 + 3] = 255;
  return zonesVisibles(data, l, h);
}

const ELEMENTS = {
  banniere: { x: 268, y: 30, l: 1000, h: 160 },
  carte: { x: 60, y: 230, l: 640, h: 260 },
  recompense: { x: 803, y: 241, l: 560, h: 250 },
  barrePv: { x: 100, y: 540, l: 480, h: 40 },
  barrePm: { x: 101, y: 630, l: 480, h: 41 },
  barreXp: { x: 99, y: 720, l: 480, h: 40 },
  ruban: { x: 400, y: 850, l: 700, h: 120 },
};

describe("planche de l'écran de victoire", () => {
  it('retrouve chaque élément au pixel près, sans les poussières', () => {
    expect(reperesVictoire(planche(1536, 1024, [...Object.values(ELEMENTS), { x: 5, y: 5, l: 3, h: 3 }]))).toEqual(ELEMENTS);
  });

  it('accepte des barres rangées en ligne', () => {
    const barres = { barrePv: { x: 20, y: 600, l: 480, h: 40 }, barrePm: { x: 530, y: 604, l: 480, h: 40 }, barreXp: { x: 1040, y: 598, l: 480, h: 40 } };
    expect(reperesVictoire(planche(1536, 1024, Object.values({ ...ELEMENTS, ...barres })))).toEqual({ ...ELEMENTS, ...barres });
  });

  it("refuse une planche où il manque un élément", () => {
    expect(reperesVictoire(planche(1536, 1024, Object.values(ELEMENTS).slice(1)))).toBeNull();
  });
});
