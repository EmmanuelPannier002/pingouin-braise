import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import esprits from '../../content/fairy/esprits.json';
import { actionsDisponibles, atterrir, calculerDegats, coutAction, creerCombat, debuterTour, effetsActifs, executerAction, passerSablier, passerTour, resistance, tourImpose } from '../../src/combat/index.js';
import { espritsAuCombat } from '../../src/progression/esprits.js';
import { actionsAuNiveau, statsAuNiveau } from '../../src/progression/progression.js';

const H = Object.fromEntries(heros.map((h) => [h.id, h]));
const milieu = () => 0.5;
const natsu = { ...H.natsu, stats: { ...statsAuNiveau(H.natsu, 5), vitesse: 50 }, actions: ['poing_acier_dragon', 'coup_de_poing'] };
const cible = (plus = {}) => ({ id: 'brute', nom: 'Brute', stats: { pv: 9999, force: 20, defense: 10, resistance: 999, vitesse: 40, chance: 0 }, actions: ['attaque', 'enfer_protuberance'], ...plus });

/** Natsu vient de lancer le Poing d'acier du dragon sur l'ennemi. */
function frapper(plus) {
  const c = creerCombat({ heros: [natsu], ennemis: [cible(plus)], actions, hasard: milieu });
  const [n, e] = c.unites;
  const tourDe = (u) => {
    let actif = debuterTour(c);
    while (actif !== u) {
      if (!tourImpose(c, actif.id)) passerTour(c, actif.id);
      actif = debuterTour(c);
    }
  };
  tourDe(n);
  const evts = executerAction(c, { acteurId: n.id, actionId: 'poing_acier_dragon', cibleId: e.id });
  return { c, n, e, evts, types: evts.map((x) => x.type), tourDe };
}

describe("Poing d'acier du dragon", () => {
  it("s'apprend au niveau 5, y compris dans une partie déjà à ce niveau, et tient dans les PM de Natsu", () => {
    expect(actionsAuNiveau(H.natsu, 4)).not.toContain('poing_acier_dragon');
    for (const n of [5, 6, 8]) expect(actionsAuNiveau(H.natsu, n)).toContain('poing_acier_dragon');
    expect(statsAuNiveau(H.natsu, 5).pm).toBeGreaterThanOrEqual(2 * actions.poing_acier_dragon.cout);
  });

  it("sonne toujours un ennemi sans protection : il passe un seul tour, puis rejoue", () => {
    const { c, e, types } = frapper();
    expect(types).toEqual(['action', 'degats', 'statut']);
    expect(effetsActifs(e)).toEqual([{ statut: 'sonne', tours: 1 }]);
    let actif = debuterTour(c);
    while (actif !== e) {
      passerTour(c, actif.id);
      actif = debuterTour(c);
    }
    expect(tourImpose(c, e.id)).toEqual([{ type: 'tour_sonne', acteur: e.id, cibles: [] }]);
    expect(e.statuts.sonne).toBe(0);
    actif = debuterTour(c);
    while (actif !== e) {
      passerTour(c, actif.id);
      actif = debuterTour(c);
    }
    expect(tourImpose(c, e.id)).toBeNull();
  });

  it('un ennemi immunisé prend les dégâts mais joue normalement', () => {
    const { e, types } = frapper({ immunites: ['sonne'] });
    expect(types).toEqual(['action', 'degats', 'immunise']);
    expect(e.statuts.sonne).toBe(0);
  });

  it('brise une protection au lieu de sonner, et le coup porte en entier', () => {
    const nu = frapper();
    const protege = frapper({ protection: 0.5 });
    expect(protege.types).toEqual(['action', 'brise', 'degats']);
    expect(protege.e.protection).toBe(0);
    expect(protege.e.statuts.sonne).toBe(0);
    expect(protege.e.pv).toBe(nu.e.pv);
    // Le coup suivant, sans protection, sonne.
    protege.tourDe(protege.n);
    const suite = executerAction(protege.c, { acteurId: protege.n.id, actionId: 'poing_acier_dragon', cibleId: protege.e.id });
    expect(suite.map((x) => x.type)).toContain('statut');
  });

  it('une attaque ordinaire ne brise pas la protection : elle fait moins de dégâts', () => {
    const { n, e } = frapper();
    const coup = (protection) => calculerDegats(n, { ...e, protection }, actions.coup_de_poing.effet, milieu).montant;
    expect(coup(0.5) / coup(0)).toBeCloseTo(0.5, 1);
  });

  it("fait perdre à l'ennemi l'attaque qu'il chargeait", () => {
    const { c, n, e, tourDe } = frapper({ immunites: ['sonne'] });
    tourDe(e);
    executerAction(c, { acteurId: e.id, actionId: 'enfer_protuberance', cibleId: n.id });
    expect(e.charge).toBeTruthy();
    e.immunites = [];
    tourDe(n);
    executerAction(c, { acteurId: n.id, actionId: 'poing_acier_dragon', cibleId: e.id });
    expect(e.charge).toBeNull();
    expect(() => atterrir(c, e.id)).toThrow();
  });
});

describe('Lévitation', () => {
  it("s'apprend au niveau 4 et donne +50 en terre seulement, pendant 3 passages du sablier", () => {
    expect(actionsAuNiveau(H.happy, 3)).not.toContain('levitation');
    expect(actionsAuNiveau(H.happy, 4)).toContain('levitation');
    const happy = { ...H.happy, stats: { ...H.happy.stats, vitesse: 60 }, actions: ['levitation'] };
    const c = creerCombat({ heros: [happy, { ...natsu, resistances: {} }], ennemis: [cible({ stats: { pv: 99, vitesse: 1 } })], actions, hasard: milieu });
    const [h, n] = c.unites;
    let actif = debuterTour(c);
    while (actif !== h) {
      passerTour(c, actif.id);
      actif = debuterTour(c);
    }
    executerAction(c, { acteurId: h.id, actionId: 'levitation', cibleId: n.id });
    expect(['terre', 'feu', 'foudre'].map((x) => resistance(n, x))).toEqual([50, 0, 0]);
    expect(effetsActifs(n)).toEqual([{ statut: 'levitation', valeur: 50, sabliers: 3 }]);
    for (const reste of [2, 1, 0]) {
      passerSablier(c.unites);
      expect(n.statuts.levitation).toBe(reste);
    }
    expect(resistance(n, 'terre')).toBe(0);
  });
});

describe('Coût des invocations', () => {
  const renforts = (niveau) => espritsAuCombat(esprits, Object.fromEntries(esprits.map((e) => [e.id, { niveau, xp: 0 }])), H);

  it("monte avec le niveau de l'esprit ; les clés d'argent, sans niveau, ne changent pas", () => {
    for (const id of ['aquarius', 'tonnecorne']) {
      const couts = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => coutAction(actions[id], renforts(n)));
      expect(couts[0]).toBe(actions[id].cout);
      couts.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(couts[i]));
    }
    for (const id of ['plue', 'horologium']) expect(coutAction(actions[id], renforts(8))).toBe(actions[id].cout);
  });

  it('Tauros coûte environ la moitié de la mana de Lucy jusqu\'au niveau 15, puis de moins en moins', () => {
    const part = (n) => coutAction(actions.tonnecorne, { tonnecorne: { niveau: n } }) / statsAuNiveau(H.lucy, n).pm;
    for (let n = 2; n <= 15; n++) expect(part(n)).toBeGreaterThan(0.49);
    for (let n = 3; n <= 15; n++) expect(part(n)).toBeLessThanOrEqual(0.5);
    expect(part(25)).toBeLessThan(0.4);
    expect([1, 3, 5, 8].map((n) => coutAction(actions.tonnecorne, { tonnecorne: { niveau: n } }))).toEqual([45, 49, 62, 81]);
  });

  it('Lucy peut toujours appeler Tauros deux fois au niveau 3 (combat où elle est seule)', () => {
    expect(statsAuNiveau(H.lucy, 3).pm).toBeGreaterThanOrEqual(2 * coutAction(actions.tonnecorne, renforts(3)));
  });

  it('est vraiment payé en combat, et bloque la commande quand il manque des PM', () => {
    const cout = coutAction(actions.aquarius, renforts(5));
    const lucy = (pm) => ({ ...H.lucy, stats: { ...statsAuNiveau(H.lucy, 5), vitesse: 60 }, pm, actions: ['aquarius', 'defense'] });
    const combat = (pm) => creerCombat({ heros: [lucy(pm)], ennemis: [cible({ stats: { pv: 9999, vitesse: 1 } })], actions, hasard: milieu, renforts: renforts(5) });
    const c = combat(cout + 1);
    debuterTour(c);
    expect(actionsDisponibles(c, 'lucy')[0]).toMatchObject({ cout, utilisable: true });
    const evts = executerAction(c, { acteurId: 'lucy', actionId: 'aquarius', cibleId: 'lucy' });
    const rendus = evts.reduce((s, e) => s + (e.pm ?? 0), 0);
    expect(c.unites[0].pm).toBe(1 + rendus);
    const pauvre = combat(cout - 1);
    debuterTour(pauvre);
    expect(actionsDisponibles(pauvre, 'lucy')[0].utilisable).toBe(false);
  });
});
