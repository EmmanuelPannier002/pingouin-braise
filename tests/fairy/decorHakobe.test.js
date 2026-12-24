import { describe, expect, it } from 'vitest';
import { PLANS_HAKOBE, prise, semerHakobe } from '../../src/worlds/fairy/decorHakobe.js';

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

  it('presque aucun sapin ne sort d’un rocher, et aucun ne s’avance vers le chemin', () => {
    const rochers = apres.filter((o) => o.nom === 'rocher_neige');
    const sapins = apres.filter((o) => o.nom === 'sapin_neige');
    const pris = sapins.filter((s) => rochers.some((r) => prise(r, s) === 2));
    expect(pris.length).toBeLessThanOrEqual(sapins.length * 0.03);
    for (const s of sapins) expect(plan.hors(s.x, s.z)).toBeGreaterThanOrEqual(2.1);
  });

  it('le décor est le même à chaque visite', () => expect(semerHakobe(plan)).toEqual(apres));
});
