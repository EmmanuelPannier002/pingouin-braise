import { describe, expect, it } from 'vitest';
import { placesDeCombat } from '../../src/engine/sceneCombat.js';
import { creerHasard } from '../../src/combat/hasard.js';
import { reliefGrotte, reliefNeige, cacheQuelquUn, semerAutour } from '../../src/worlds/fairy/solHakobe.js';

describe.each([['grotte', reliefGrotte], ['neige', reliefNeige]])('sol de combat en relief : %s', (_, relief) => {
  const { lire } = relief();

  it('reste à plat sous chaque combattant : personne ne s\'enfonce', () => {
    for (const [x, z] of placesDeCombat()) expect(lire.hauteurSol(x, z)).toBeLessThan(0.005);
  });

  it('se soulève vraiment au premier plan et sur les côtés', () => {
    expect(lire.hauteurSol(0, 6)).toBeGreaterThan(0.1);
    expect(lire.hauteurSol(-11, 0)).toBeGreaterThan(0.1);
  });

  it('a du relief au milieu aussi', () => {
    const hauteurs = Array.from({ length: 200 }, (_, k) => lire(-3 + (k % 20) * 0.3, -3 + Math.floor(k / 20) * 0.6).h);
    expect(Math.max(...hauteurs) - Math.min(...hauteurs)).toBeGreaterThan(0.1);
  });

  it('est le même chez les deux joueurs', () => {
    expect(relief().lire(1.3, 0.7)).toEqual(lire(1.3, 0.7));
  });
});

it('aucun objet ne cache un combattant, même tombé à terre', () => {
  const objets = semerAutour(creerHasard(5), { pierre: { poids: 1, partout: true, image: { height: 38 } } }, 34);
  expect(objets.length).toBeGreaterThan(10);
  for (const o of objets) expect(cacheQuelquUn(o.x, o.z, 38 / 32, placesDeCombat())).toBe(false);
});
