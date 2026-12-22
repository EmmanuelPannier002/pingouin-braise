import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import ennemis from '../../content/fairy/ennemis.json';
import { choisirActionIA, creerCombat, creerHasard, debuterTour, effetsActifs, executerAction, passerTour } from '../../src/combat/index.js';
import { calculerDegats } from '../../src/combat/combat.js';

const def = (id) => ennemis.find((e) => e.id === id);
const heros = (id, pv = 9999) => ({ id, nom: id, stats: { pv, defense: 10, esprit: 10, vitesse: 1, chance: 0 }, actions: ['attaque'] });

function combat({ graine = 1, equipe = [heros('a'), heros('b'), heros('c')] } = {}) {
  const balkan = { ...def('colosse_furieux'), stats: { ...def('colosse_furieux').stats, vitesse: 90 } };
  const c = creerCombat({ heros: equipe, ennemis: [balkan, def('ours_blanc')], actions, hasard: creerHasard(graine) });
  return { c, balkan: c.unites.find((u) => u.modele === 'colosse_furieux'), ours: c.unites.find((u) => u.modele === 'ours_blanc') };
}

/** Avance jusqu'au tour de Balkan ; les autres passent. */
function tourDe(c, u) {
  let actif = debuterTour(c);
  while (actif !== u) {
    passerTour(c, actif.id);
    actif = debuterTour(c);
  }
}

describe('Balkan, troisième combat', () => {
  it('est le seul à connaître Cri de guerre et Marteler', () => {
    for (const a of ['cri_guerre', 'marteler']) expect(ennemis.filter((e) => e.actions.includes(a)).map((e) => e.id)).toEqual(['colosse_furieux']);
  });

  it("le Cri de guerre donne +15 % d'attaque physique à toute sa bande, pas aux héros", () => {
    const { c, balkan, ours } = combat();
    const degats = (u, id) => calculerDegats(u, { ...c.unites[0], stats: { ...c.unites[0].stats, defense: 0, esprit: 0 } }, { ...actions[id].effet, puissance: 100 }, () => 0.5).montant;
    const avant = [balkan, ours].map((u) => degats(u, 'poing_colosse'));
    const givre = degats(balkan, 'souffle_givre');
    tourDe(c, balkan);
    executerAction(c, { acteurId: balkan.id, actionId: 'cri_guerre', cibleId: balkan.id });
    [balkan, ours].forEach((u, i) => expect(degats(u, 'poing_colosse') / avant[i]).toBeCloseTo(1.15, 2));
    expect(degats(balkan, 'souffle_givre')).toBe(givre);
    expect(c.unites.filter((u) => u.camp === 'heros').every((u) => !(u.statuts.attaque > 0))).toBe(true);
    expect(effetsActifs(balkan)).toEqual([{ statut: 'attaque', valeur: 0.15, sabliers: 3 }]);
  });

  it('dure 3 passages du sablier, sans être relancé, puis il peut recommencer', () => {
    const { c, balkan } = combat();
    tourDe(c, balkan);
    executerAction(c, { acteurId: balkan.id, actionId: 'cri_guerre', cibleId: balkan.id });
    let passages = 0;
    while (balkan.statuts.attaque > 0) {
      const u = debuterTour(c);
      passages += c.passages.length;
      expect(balkan.statuts.attaque).toBe(3 - passages);
      if (u === balkan && passages < 3) for (let k = 0; k < 40; k++) expect(choisirActionIA(c, balkan.id).actionId).not.toBe('cri_guerre');
      passerTour(c, u.id);
    }
    expect(balkan.statuts.attaque).toBe(0);
    tourDe(c, balkan);
    expect(Array.from({ length: 60 }, () => choisirActionIA(c, balkan.id).actionId)).toContain('cri_guerre');
  });

  it('Marteler donne 3 coups, chacun sur un héros au hasard', () => {
    const touches = new Set();
    for (let graine = 1; graine <= 30; graine++) {
      const { c, balkan } = combat({ graine });
      tourDe(c, balkan);
      const evts = executerAction(c, { acteurId: balkan.id, actionId: 'marteler', cibleId: 'a' });
      const coups = evts.filter((e) => e.coup !== undefined && ['degats', 'esquive'].includes(e.type));
      expect(coups.map((e) => e.coup)).toEqual([0, 1, 2]);
      coups.forEach((e) => touches.add(e.cible));
    }
    expect([...touches].sort()).toEqual(['a', 'b', 'c']);
  });
});
