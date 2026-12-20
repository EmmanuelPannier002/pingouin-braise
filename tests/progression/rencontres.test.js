import { describe, expect, it } from 'vitest';
import { avancer, creerCompteurRencontres, tirerGroupe } from '../../src/progression/rencontres.js';
import monde from '../../content/fairy/monde.json';

describe('combats aléatoires', () => {
  it("pas de combat avant d'avoir assez marché, ni près d'une ville", () => {
    const c = creerCompteurRencontres(monde.rencontres);
    expect(avancer(c, monde.rencontres.distanceMin - 1, false, () => 0)).toBeNull();
    expect(avancer(c, 50, true, () => 0)).toBeNull();
    expect(avancer(c, 2, false, () => 0)).not.toBeNull();
    expect(c.parcouru).toBe(0);
  });

  it('en moyenne, un combat toutes les quelques dizaines de pas', () => {
    let s = 42;
    const hasard = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    const c = creerCompteurRencontres(monde.rencontres);
    let combats = 0;
    for (let i = 0; i < 10000; i++) if (avancer(c, 0.1, false, hasard)) combats++;
    // 1 000 unités parcourues : entre 10 et 60 combats.
    expect(combats).toBeGreaterThan(10);
    expect(combats).toBeLessThan(60);
  });

  it('les groupes de bandits sont tirés selon leur poids', () => {
    const g = monde.rencontres.groupes;
    expect(tirerGroupe(g, () => 0)).toEqual(g[0].ennemis);
    expect(tirerGroupe(g, () => 0.999)).toEqual(g.at(-1).ennemis);
  });
});
