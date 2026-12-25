import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import ennemis from '../../content/fairy/ennemis.json';
import { atterrir, choisirActionIA, creerCombat, creerHasard, debuterTour, effetsActifs, estEnrage, executerAction, passerTour } from '../../src/combat/index.js';
import { calculerDegats, resistanceConnue } from '../../src/combat/combat.js';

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

  it("sous 60 % de ses PV, il entre en furie : deux actions par tour", () => {
    const { c, balkan } = combat();
    expect(estEnrage(balkan)).toBe(false);
    balkan.pv = Math.floor(balkan.pvMax * 0.59);
    expect(estEnrage(balkan)).toBe(true);
    tourDe(c, balkan);
    executerAction(c, { acteurId: balkan.id, actionId: 'poing_colosse', cibleId: 'a' });
    expect(debuterTour(c)).toBe(balkan);
  });

  it('en furie, il ne peut faire Marteler qu\'une fois par tour, et le retrouve au tour suivant', () => {
    const { c, balkan } = combat();
    balkan.pv = Math.floor(balkan.pvMax * 0.55);
    const choix = () => new Set(Array.from({ length: 80 }, () => choisirActionIA(c, balkan.id).actionId));
    tourDe(c, balkan);
    expect(choix()).toContain('marteler');
    executerAction(c, { acteurId: balkan.id, actionId: 'marteler', cibleId: 'a' });
    expect(debuterTour(c)).toBe(balkan);
    expect(choix()).not.toContain('marteler');
    expect(() => executerAction(c, { acteurId: balkan.id, actionId: 'marteler', cibleId: 'a' })).toThrow();
    executerAction(c, { acteurId: balkan.id, actionId: 'poing_colosse', cibleId: 'a' });
    tourDe(c, balkan);
    expect(choix()).toContain('marteler');
    // Une autre attaque d'abord : Marteler reste possible en deuxième.
    executerAction(c, { acteurId: balkan.id, actionId: 'poing_colosse', cibleId: 'a' });
    debuterTour(c);
    expect(choix()).toContain('marteler');
  });

  it("le Poing de l'avalanche n'arrive que sous la moitié de ses PV, un tour après avoir été annoncé", () => {
    const { c, balkan } = combat();
    const choix = () => Array.from({ length: 80 }, () => choisirActionIA(c, balkan.id).actionId);
    tourDe(c, balkan);
    expect(choix()).not.toContain('poing_avalanche');
    balkan.pv = Math.floor(balkan.pvMax * 0.49);
    balkan.rejoue = true; // deuxième action de son tour
    expect(choix()).toContain('poing_avalanche');
    const evts = executerAction(c, { acteurId: balkan.id, actionId: 'poing_avalanche', cibleId: 'a' });
    expect(evts.some((e) => e.type === 'degats')).toBe(false);
    expect(balkan.charge.cibleId).toBe('a');
    const [declenche, ...suite] = atterrir(c, balkan.id);
    expect(declenche.type).toBe('declenchement');
    const recus = Object.fromEntries(suite.filter((e) => e.type === 'degats').map((e) => [e.cible, e.montant]));
    expect(recus.a).toBeGreaterThan(3 * recus.b);
    expect(recus.b).toBeGreaterThan(0);
  });

  it("ne peut pas être sonné : le Poing d'acier du dragon n'annule pas son attaque", () => {
    const { c, balkan } = combat({ equipe: [{ ...heros('a'), stats: { ...heros('a').stats, pm: 99, vitesse: 200 }, actions: ['poing_acier_dragon'] }, heros('b')] });
    tourDe(c, c.unites.find((u) => u.id === 'a'));
    balkan.charge = { actionId: 'poing_avalanche', cibleId: 'a' };
    const evts = executerAction(c, { acteurId: 'a', actionId: 'poing_acier_dragon', cibleId: balkan.id });
    expect(evts.some((e) => e.type === 'immunise')).toBe(true);
    expect(balkan.charge).not.toBeNull();
  });

  it('ses attaques de terre sont le Bond, le Poing de l\'avalanche et le Séisme ; le reste garde son élément', () => {
    const element = (id) => (actions[id].effet.puis ?? actions[id].effet).element;
    expect(def('colosse_furieux').actions.filter((id) => element(id) === 'terre').sort()).toEqual(['bond_colosse', 'poing_avalanche', 'seisme']);
    expect(element('souffle_givre')).toBe('glace');
    for (const id of ['poing_colosse', 'marteler', 'cri_guerre']) expect(element(id)).toBeUndefined();
  });

  it('le Séisme touche toute l\'équipe, et la Lévitation le réduit de moitié pour celui qui flotte', () => {
    const { c, balkan } = combat();
    const [a, b] = c.unites;
    const montant = (cible) => calculerDegats(balkan, cible, actions.seisme.effet, () => 0.5).montant;
    a.statuts.levitation = 3;
    expect(montant(a) / montant(b)).toBeCloseTo(0.5, 1);
    tourDe(c, balkan);
    const evts = executerAction(c, { acteurId: balkan.id, actionId: 'seisme', cibleId: 'a' });
    expect(new Set(evts.filter((e) => ['degats', 'esquive'].includes(e.type)).map((e) => e.cible))).toEqual(new Set(['a', 'b', 'c']));
  });

  it('se défendre et léviter se cumulent contre le Poing de l\'avalanche', () => {
    const { c, balkan } = combat();
    const [a, b] = c.unites;
    a.statuts.levitation = 3;
    a.statuts.defense = 1;
    const montant = (cible) => calculerDegats(balkan, cible, actions.poing_avalanche.effet.puis, () => 0.5).montant;
    expect(montant(a) / montant(b)).toBeCloseTo(0.25, 1);
  });

  it('têtu : il continue ses attaques de terre sur un héros qui lévite, sans en changer', () => {
    const { c, balkan } = combat({ equipe: [heros('a')] });
    c.unites[0].statuts.levitation = 3;
    for (const actionId of ['seisme', 'poing_colosse']) {
      tourDe(c, balkan);
      executerAction(c, { acteurId: balkan.id, actionId, cibleId: 'a' });
    }
    expect(resistanceConnue(c, 'ennemis', 'a', 'terre')).toBe(false);
    const choix = new Set(Array.from({ length: 150 }, () => choisirActionIA(c, balkan.id).actionId));
    for (const id of ['seisme', 'bond_colosse', 'poing_colosse']) expect(choix).toContain(id);
  });
});
