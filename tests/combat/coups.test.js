import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import { creerCombat, creerHasard, debuterTour, executerAction } from '../../src/combat/index.js';
import { creerEtatHeros, definitionCombat } from '../../src/progression/progression.js';

const def = heros.find((h) => h.id === 'mauvefeu');
const mage = (niveau) => ({ ...definitionCombat(def, { ...creerEtatHeros(def), niveau }), pv: 200, pm: 80, stats: { ...definitionCombat(def, { ...creerEtatHeros(def), niveau }).stats, vitesse: 99 } });
const ennemi = (id, pv) => ({ id, nom: id, stats: { pv, esprit: 8, vitesse: 1 }, actions: ['attaque'] });

function lancer(actionId, ennemis, graine) {
  const c = creerCombat({ heros: [mage(5)], ennemis, actions, hasard: creerHasard(graine) });
  const u = debuterTour(c);
  return { c, evts: executerAction(c, { acteurId: u.id, actionId, cibleId: ennemis[0].id }) };
}

describe('le mage du mont Hakobe', () => {
  it('arrive au niveau 2 avec le coup de poing et les flammes, puis apprend le filet (3) et la pluie (5)', () => {
    expect(creerEtatHeros(def).niveau).toBe(2);
    expect(mage(2).actions).toEqual(['coup_de_poing', 'flammes_violettes', 'defense']);
    expect(mage(3).actions).toContain('filet_violet');
    expect(mage(4).actions).not.toContain('pluie_violette');
    expect(mage(5).actions).toContain('pluie_violette');
  });

  it('la pluie envoie 5 petits coups répartis au hasard, pour un peu plus d\'une attaque et demie en tout', () => {
    const moyenne = (id) => {
      let total = 0;
      for (let g = 1; g <= 200; g++) total += lancer(id, [ennemi('a', 9999), ennemi('b', 9999)], g).evts.filter((e) => e.type === 'degats').reduce((s, e) => s + e.montant, 0);
      return total / 200;
    };
    const { evts } = lancer('pluie_violette', [ennemi('a', 9999), ennemi('b', 9999)], 4);
    expect(evts.filter((e) => e.type === 'degats').map((e) => e.coup)).toEqual([0, 1, 2, 3, 4]);
    const rapport = moyenne('pluie_violette') / moyenne('flammes_violettes');
    expect(rapport).toBeGreaterThan(1.5);
    expect(rapport).toBeLessThan(1.9);
  });

  it("un ennemi tombé ne reçoit plus de coups, et la pluie s'arrête s'il n'y a plus personne", () => {
    const { c, evts } = lancer('pluie_violette', [ennemi('a', 1), ennemi('b', 1)], 2);
    expect(evts.filter((e) => e.type === 'degats')).toHaveLength(2);
    expect(c.issue).toBe('victoire');
    expect(evts.at(-1)).toEqual({ type: 'fin', issue: 'victoire' });
  });
});

describe('Filet violet', () => {
  it('blesse un seul ennemi et le ralentit', () => {
    const cible = (id) => ({ ...ennemi(id, 9999), stats: { ...ennemi(id, 9999).stats, resistance: 0 } });
    const { c, evts } = lancer('filet_violet', [cible('a'), cible('b')], 1);
    expect(evts.filter((e) => e.type === 'degats').map((e) => e.cible)).toEqual(['a']);
    expect(c.unites.find((u) => u.id === 'a').statuts.lenteur).toBe(2);
    expect(c.unites.find((u) => u.id === 'b').statuts.lenteur).toBe(0);
  });

  it("ne ralentit pas un ennemi qu'il vient de vaincre", () => {
    const { evts } = lancer('filet_violet', [ennemi('a', 1), ennemi('b', 9999)], 1);
    expect(evts.map((e) => e.type)).toEqual(['action', 'degats', 'ko']);
  });
});
