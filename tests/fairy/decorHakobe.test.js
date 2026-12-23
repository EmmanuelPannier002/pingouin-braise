import { describe, expect, it } from 'vitest';
import { PLANS_HAKOBE, semerHakobe } from '../../src/worlds/fairy/decorHakobe.js';

describe.each(Object.keys(PLANS_HAKOBE))('Décor du mont Hakobe : %s', (etage) => {
  const plan = PLANS_HAKOBE[etage];
  const avant = semerHakobe(plan, { varier: false });
  const apres = semerHakobe(plan);
  const nombre = (liste, nom) => liste.filter((o) => o.nom === nom).length;

  it('troncs et buissons remplacent des cailloux, sans objet en plus ni sapin déplacé', () => {
    const [troncs, buissons] = [nombre(apres, 'tronc_neige'), nombre(apres, 'buisson_neige')];
    expect(troncs).toBeGreaterThan(2);
    expect(buissons).toBeGreaterThan(4);
    expect(apres.length).toBeLessThanOrEqual(avant.length);
    expect(apres.filter((o) => o.nom === 'sapin_neige')).toEqual(avant.filter((o) => o.nom === 'sapin_neige'));
    // Avec mesure : les cailloux restent les plus nombreux au bord du chemin.
    expect(troncs + buissons).toBeLessThan(apres.filter((o) => o.nom === 'rocher_neige' && plan.hors(o.x, o.z) < 1.9).length);
  });

  it('aucun ne déborde sur le chemin', () => {
    for (const o of apres.filter((p) => /tronc|buisson/.test(p.nom))) expect(plan.hors(o.x, o.z)).toBeGreaterThan(0.5);
  });

  it('le décor est le même à chaque visite', () => expect(semerHakobe(plan)).toEqual(apres));
});
