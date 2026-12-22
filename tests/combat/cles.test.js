import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import esprits from '../../content/fairy/esprits.json';
import heros from '../../content/fairy/heros.json';
import { affinites, texteAffinite } from '../../src/engine/panneauEnnemi.js';
import {
  actionsDisponibles, calculerDegats, chanceEsquive, ciblesPossibles, coutAction, creerCombat, creerHasard, debuterTour, dureeRenfort, effetsActifs, executerAction, passerTour, unite,
} from '../../src/combat/index.js';
import { espritsAuCombat } from '../../src/progression/esprits.js';
import { statsAuNiveau } from '../../src/progression/progression.js';

const H = Object.fromEntries(heros.map((h) => [h.id, h]));
const milieu = () => 0.5;
const NIVEAU = 5;
const renforts = (niveau = NIVEAU) => espritsAuCombat(esprits, Object.fromEntries(esprits.map((e) => [e.id, { niveau, xp: 0 }])), H);
const heroine = (plus = {}) => ({ ...H.lucy, niveau: NIVEAU, stats: { ...statsAuNiveau(H.lucy, NIVEAU), vitesse: 50 }, actions: ['kross', 'lyra', 'cancer', 'coup_de_fouet', 'defense'], ...plus });
const natsu = (plus = {}) => ({ ...H.natsu, niveau: NIVEAU, stats: statsAuNiveau(H.natsu, NIVEAU), ...plus });
const mur = { id: 'mur', nom: 'Mur', stats: { pv: 9999, pm: 7, force: 1, vitesse: 1 }, actions: ['attaque'], resistances: { feu: -50, glace: 100, eau: 25 } };
const combat = ({ lucy = {}, allie = {}, ennemis = [mur, mur], hasard = milieu } = {}) => creerCombat({ heros: [heroine(lucy), natsu(allie)], ennemis, actions, hasard, renforts: renforts() });

/** Passe les tours jusqu'à celui de cette unité. */
function tourDe(c, id) {
  let u = debuterTour(c);
  while (u.id !== id) {
    passerTour(c, u.id);
    u = debuterTour(c);
  }
  return u;
}
const lancer = (c, actionId, cibleId, acteurId = 'lucy') => {
  tourDe(c, acteurId);
  return executerAction(c, { acteurId, actionId, cibleId: cibleId ?? ciblesPossibles(c, acteurId, actionId)[0] });
};

describe('Kross', () => {
  it("analyse l'ennemi choisi, et lui seul, jusqu'à la fin du combat", () => {
    const c = combat();
    const evts = lancer(c, 'kross', 'mur_1');
    expect(evts.map((e) => e.type)).toEqual(['action', 'analyse']);
    expect(unite(c, 'mur_1').analyse).toBe(true);
    expect(unite(c, 'mur_2').analyse).toBe(false);
    expect(ciblesPossibles(c, 'lucy', 'kross')).toEqual(['mur_2']);
  });

  it('le panneau donne les faiblesses et les résistances', () => {
    const { faiblesses, resistances } = affinites(unite(combat(), 'mur_1'));
    expect(faiblesses).toEqual([{ element: 'feu', valeur: -50 }]);
    expect(resistances.map((r) => r.element).sort()).toEqual(['eau', 'glace']);
    expect([-50, 25, 100, 150].map((valeur) => texteAffinite({ valeur }))).toEqual(['+50\u00a0% de dégâts', '−25\u00a0% de dégâts', 'aucun dégât', 'le soigne']);
  });
});

describe('Lyra', () => {
  const effetTire = (nom) => actions.lyra.effet.tirages.find((t) => t.nom === nom).effet;

  it('tire une seule musique pour toute l\'équipe, la valse (esquive) étant la plus rare et la berceuse la plus fréquente', () => {
    const compte = {};
    for (let graine = 1; graine <= 2000; graine++) {
      const evts = lancer(combat({ hasard: creerHasard(graine) }), 'lyra');
      const { nom } = evts.find((e) => e.type === 'tirage');
      compte[nom] = (compte[nom] ?? 0) + 1;
      expect(evts.filter((e) => ['statut', 'soin'].includes(e.type)).map((e) => e.cible)).toEqual(['lucy', 'natsu']);
    }
    const tri = Object.entries(compte).sort((a, b) => a[1] - b[1]).map(([nom]) => nom);
    expect(tri).toHaveLength(4);
    expect(tri[0]).toBe('Valse du vent');
    expect(tri.at(-1)).toBe('Berceuse de guérison');
  });

  it('renforce les bonnes statistiques', () => {
    const c = combat();
    const [lucy, n, e] = c.unites;
    const coup = (a, b, base) => calculerDegats(a, b, { type: 'degats', base, puissance: 1 }, milieu).montant;
    const avant = [coup(n, e, 'force'), coup(lucy, e, 'magie'), coup(e, n, 'force'), chanceEsquive(e, n)];
    for (const u of [lucy, n]) u.statuts.chant_attaque = 3;
    expect(coup(n, e, 'force')).toBeGreaterThan(avant[0]);
    expect(coup(lucy, e, 'magie')).toBeGreaterThan(avant[1]);
    const brute = { ...e, stats: { ...e.stats, force: 60 } };
    const nu = coup(brute, n, 'force');
    n.statuts.chant_defense = 3;
    expect(coup(brute, n, 'force')).toBeLessThan(nu);
    n.statuts.chant_esquive = 3;
    expect(chanceEsquive({ stats: { vitesse: 20 } }, n) - chanceEsquive({ stats: { vitesse: 20 } }, { ...n, statuts: {} })).toBeCloseTo(0.15);
  });

  it('un bonus dure 3 passages du sablier, pour tout le monde en même temps', () => {
    const seule = { ...actions, lyra: { ...actions.lyra, effet: { type: 'hasard', tirages: [{ nom: 'x', poids: 1, effet: effetTire('Chant de bravoure') }] } } };
    const c = creerCombat({ heros: [heroine(), natsu()], ennemis: [mur], actions: seule, hasard: milieu, renforts: renforts() });
    lancer(c, 'lyra');
    for (const id of ['lucy', 'natsu']) expect(effetsActifs(unite(c, id))).toEqual([{ statut: 'chant_attaque', valeur: 0.15, sabliers: 3 }]);
    let passages = 0;
    while (passages < 3) {
      for (const id of ['lucy', 'natsu']) expect(unite(c, id).statuts.chant_attaque).toBe(3 - passages);
      const u = debuterTour(c);
      passages += c.passages.length;
      passerTour(c, u.id);
    }
    for (const id of ['lucy', 'natsu']) expect(unite(c, id).statuts.chant_attaque).toBe(0);
  });

  it('peut être appelée 2 ou 3 fois par combat, même après un esprit de clé d\'or', () => {
    const pm = statsAuNiveau(H.lucy, NIVEAU).pm;
    expect(pm).toBeGreaterThanOrEqual(3 * actions.lyra.cout);
    expect(pm - coutAction(actions.tonnecorne, renforts())).toBeGreaterThanOrEqual(2 * actions.lyra.cout);
  });
});

describe('Cancer', () => {
  it('est un peu plus rapide que Lucy, et tape plus fort qu\'elle mais bien moins que Natsu', () => {
    for (const n of [1, 4, 5, 8]) {
      const { cancer } = renforts(n);
      const [l, na] = [statsAuNiveau(H.lucy, n), statsAuNiveau(H.natsu, n)];
      expect(cancer.stats.vitesse).toBeGreaterThan(l.vitesse);
      expect(cancer.stats.force).toBeGreaterThan(l.force * 1.1);
      expect(cancer.stats.force).toBeLessThan(na.force * 0.85);
    }
  });

  it('rend 80 % des PV et 50 % des PM à un allié, pour tous ses PM', () => {
    const c = combat({ allie: { pv: 1, pm: 0 } });
    const id = lancer(c, 'cancer').find((e) => e.type === 'renfort').cible;
    tourDe(c, id);
    const cancer = unite(c, id);
    const n = unite(c, 'natsu');
    expect(ciblesPossibles(c, id, 'renaissance_capillaire')).not.toContain(id);
    executerAction(c, { acteurId: id, actionId: 'renaissance_capillaire', cibleId: 'natsu' });
    expect(n.pv).toBe(1 + Math.round(n.pvMax * 0.8));
    expect(n.pm).toBe(Math.round(n.pmMax * 0.5));
    expect(cancer.pm).toBe(0);
    cancer.pm = cancer.pmMax - 1;
    expect(actionsDisponibles(c, id).find((a) => a.id === 'renaissance_capillaire').utilisable).toBe(false);
  });

  it('rend à Lucy moins de PM qu\'il n\'en coûte : pas de magie infinie', () => {
    for (let n = 1; n <= 8; n++) expect(coutAction(actions.cancer, renforts(n))).toBeGreaterThan(statsAuNiveau(H.lucy, n).pm * 0.5);
  });

  it("un seul esprit de clé d'or à la fois : Cancer, Tauros et Aquarius s'excluent, les clés d'argent viennent toujours", () => {
    const or = ['cancer', 'tonnecorne', 'aquarius'];
    const pretes = (c) => actionsDisponibles(c, 'lucy').filter((a) => a.utilisable).map((a) => a.id);
    for (const premier of ['cancer', 'tonnecorne']) {
      const c = combat({ lucy: { actions: [...or, 'kross', 'lyra', 'plue'] } });
      const lucy = unite(c, 'lucy');
      const id = lancer(c, premier).find((e) => e.type === 'renfort').cible;
      lucy.pm = lucy.pmMax;
      expect(pretes(c)).toEqual(['kross', 'lyra', 'plue']);
      expect(actionsDisponibles(c, 'lucy').find((a) => a.id === 'aquarius').espritEnPlace).toBe(unite(c, id).nom);
      tourDe(c, 'lucy');
      const pm = lucy.pm;
      for (const autre of or) expect(() => executerAction(c, { acteurId: 'lucy', actionId: autre, cibleId: 'lucy' })).toThrow('déjà sur le terrain');
      expect(lucy.pm).toBe(pm);
      unite(c, id).pv = 0;
      expect(pretes(c)).toEqual(expect.arrayContaining(or));
    }
  });

  it('reste 3 tours, et un de plus tous les 10 niveaux de Lucy, comme Tauros', () => {
    for (const id of ['cancer', 'tonnecorne']) expect([1, 9, 10, 19, 20].map((n) => dureeRenfort(actions[id].effet, n))).toEqual([3, 3, 4, 4, 5]);
    const c = combat({ lucy: { niveau: 10 } });
    const id = lancer(c, 'cancer').find((e) => e.type === 'renfort').cible;
    expect(unite(c, id).toursRestants).toBe(4);
  });
});
