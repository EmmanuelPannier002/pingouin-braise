import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import esprits from '../../content/fairy/esprits.json';
import { actionsDisponibles, ciblesPossibles, creerCombat, creerHasard, debuterTour, executerAction, frise, unite } from '../../src/combat/index.js';
import { statsAuNiveau } from '../../src/progression/progression.js';

const lucy = { id: 'lucy', nom: 'Lucy', stats: { pv: 500, pm: 200, magie: 30, vitesse: 11 }, actions: ['tonnecorne', 'defense'] };
const mur = { id: 'mur', nom: 'Mur', stats: { pv: 9999, force: 1, vitesse: 5 }, actions: ['attaque'] };
const combat = () => creerCombat({ heros: [lucy], ennemis: [mur], actions, hasard: creerHasard(3), renforts: Object.fromEntries(esprits.map((e) => [e.id, e])) });

/** Joue jusqu'au tour de Lucy, puis elle invoque. */
function invoquer(c) {
  for (;;) {
    const u = debuterTour(c);
    if (u.id === 'lucy') return executerAction(c, { acteurId: 'lucy', actionId: 'tonnecorne' });
    executerAction(c, { acteurId: u.id, actionId: 'attaque', cibleId: 'lucy' });
  }
}
/** Un tour quelconque. */
function jouer(c) {
  const u = debuterTour(c);
  const actionId = u.modele === 'tonnecorne' ? 'hache_tonnecorne' : u.id === 'lucy' ? 'defense' : 'attaque';
  return { id: u.id, evts: executerAction(c, { acteurId: u.id, actionId, cibleId: ciblesPossibles(c, u.id, actionId)[0] }) };
}

describe("esprit en renfort", () => {
  it('se bat exactement 3 de ses tours, avec ses propres PV, puis repart', () => {
    const c = combat();
    const id = invoquer(c).find((e) => e.type === 'renfort').cible;
    expect(unite(c, id).pvMax).toBe(60 + 90);
    expect(unite(c, 'lucy').pm).toBe(200 - actions.tonnecorne.cout);
    expect(actionsDisponibles(c, 'lucy').find((a) => a.id === 'tonnecorne').utilisable).toBe(false);
    const tours = [];
    while (unite(c, id).pv > 0) tours.push(jouer(c));
    expect(tours.filter((t) => t.id === id)).toHaveLength(3);
    expect(tours.at(-1).evts.some((e) => e.type === 'depart')).toBe(true);
    expect(c.issue).toBe(null);
    expect(invoquer(c).find((e) => e.type === 'renfort').cible).not.toBe(id);
  });

  it('grandit avec Lucy : défense de Happy, et 2 de vitesse de moins qu\'elle', () => {
    const c = creerCombat({ heros: [{ ...lucy, niveau: 4 }], ennemis: [mur], actions, hasard: creerHasard(3), renforts: Object.fromEntries(esprits.map((e) => [e.id, e])) });
    const { stats } = unite(c, invoquer(c).find((e) => e.type === 'renfort').cible);
    expect(stats.defense).toBe(statsAuNiveau(heros.find((h) => h.id === 'happy'), 4).defense);
    expect(stats.vitesse).toBe(lucy.stats.vitesse - 2);
  });

  it("l'ordre des tours annonce ses tours, et seulement eux", () => {
    const c = combat();
    const id = invoquer(c).find((e) => e.type === 'renfort').cible;
    const prevu = frise(c, 9);
    expect(prevu.filter((x) => x === id)).toHaveLength(3);
    expect(Array.from({ length: 9 }, () => jouer(c).id)).toEqual(prevu);
  });

  it("si Lucy tombe, l'esprit ne continue pas seul", () => {
    const c = combat();
    invoquer(c);
    unite(c, 'lucy').pv = 1;
    unite(c, 'mur').stats.force = 500;
    for (let k = 0; k < 30 && !c.issue; k++) {
      const u = debuterTour(c);
      const actionId = u.camp === 'heros' ? 'defense' : 'attaque';
      executerAction(c, { acteurId: u.id, actionId, cibleId: u.camp === 'heros' ? u.id : 'lucy' });
    }
    expect(c.issue).toBe('defaite');
  });
});
