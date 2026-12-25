import { describe, expect, it } from 'vitest';
import hakobe from '../../content/fairy/hakobe.json';
import ville from '../../content/fairy/ville.json';
import { bloque } from '../../src/engine/collisions.js';
import { placeEcartee, separation } from '../../src/engine/espacement.js';

const vide = {};

describe('espacement des personnages pendant un dialogue', () => {
  it('celui qui est bien placé ne bouge pas', () => {
    expect(placeEcartee({ x: 0, z: 0 }, [{ x: 1.5, z: 0 }], vide)).toBeNull();
    expect(placeEcartee({ x: 0, z: 0 }, [], vide)).toBeNull();
  });

  it('deux personnages l’un dans l’autre se séparent, même exactement au même endroit', () => {
    for (const p of [{ x: 0.4, z: 0.3 }, { x: 0, z: 0 }]) {
      const q = placeEcartee(p, [{ x: 0, z: 0 }], vide);
      expect(separation(q, { x: 0, z: 0 })).toBeGreaterThanOrEqual(1);
      expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(1.7);
    }
  });

  it('il ne se met pas dans un troisième, et laisse plus de place à un colosse', () => {
    const autres = [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: -2.5, z: 0, l: 2 }];
    const q = placeEcartee({ x: 0.3, z: 0.2 }, autres, vide);
    for (const a of autres) expect(separation(q, a)).toBeGreaterThanOrEqual(1);
  });

  it('il reste sur le ponton, sans traverser l’eau ni prendre la sortie', () => {
    const ponton = { zones: [{ x1: -1.2, z1: -10, x2: 1.2, z2: 10 }] };
    const q = placeEcartee({ x: 0.2, z: 0 }, [{ x: 0, z: 0 }], ponton, { permis: (p) => p.z < 0.5 });
    expect(bloque(q.x, q.z, ponton)).toBe(false);
    expect(q.z).toBeLessThan(0.5);
    expect(separation(q, { x: 0, z: 0 })).toBeGreaterThanOrEqual(1);
  });

  it('à l’étroit, il s’écarte le plus possible ; sans place du tout, il ne bouge pas', () => {
    const recoin = { zones: [{ x1: -0.9, z1: -0.9, x2: 0.9, z2: 0.9 }] };
    const q = placeEcartee({ x: 0.1, z: 0 }, [{ x: 0, z: 0 }], recoin);
    expect(separation(q, { x: 0, z: 0 })).toBeGreaterThan(0.4);
    expect(placeEcartee({ x: 0, z: 0 }, [{ x: 0.1, z: 0 }], { zones: [{ x1: -0.4, z1: -0.4, x2: 0.4, z2: 0.4 }] })).toBeNull();
  });

  it('dans les scènes mises en place à la main, personne n’en cache un autre', () => {
    const { sceneCle, sceneMur } = hakobe.grotte;
    const scenes = {
      debut: Object.values(ville.debut.places),
      retrouvailles: hakobe.devantGuilde.places,
      cle: sceneCle.equipe,
      mur: Object.values(sceneMur.heros).map((h) => h.fin),
    };
    for (const [nom, places] of Object.entries(scenes)) {
      const points = places.map(([x, z]) => ({ x, z }));
      points.forEach((a, i) => points.slice(i + 1).forEach((b) => expect(separation(a, b), nom).toBeGreaterThanOrEqual(1)));
    }
  });
});
