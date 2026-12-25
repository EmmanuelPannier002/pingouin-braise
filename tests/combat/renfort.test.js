import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import esprits from '../../content/fairy/esprits.json';
import { actionsDisponibles, atterrir, ciblesPossibles, creerCombat, creerHasard, debuterTour, executerAction, frise, unite } from '../../src/combat/index.js';
import { espritsAuCombat, statsEsprit } from '../../src/progression/esprits.js';

const lucy = { id: 'lucy', nom: 'Lucy', genre: 'feminin', stats: { pv: 500, pm: 200, magie: 30, vitesse: 11 }, actions: ['tonnecorne', 'defense'] };
const mur = { id: 'mur', nom: 'Mur', stats: { pv: 9999, force: 1, vitesse: 5 }, actions: ['attaque'] };
const LUCY = heros.find((h) => h.id === 'lucy');
const taureau = esprits.find((e) => e.id === 'tonnecorne');
const renforts = (niveau) => espritsAuCombat(esprits, { tonnecorne: { niveau, xp: 0 }, aquarius: { niveau, xp: 0 } }, { lucy: LUCY });
const combat = (niveau = 1, ennemis = [mur], h = lucy) => creerCombat({ heros: [h], ennemis, actions, hasard: creerHasard(3), renforts: renforts(niveau) });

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
    expect(unite(c, id).pvMax).toBe(LUCY.stats.pv + taureau.ecart.pv);
    expect(unite(c, 'lucy').pm).toBe(200 - actions.tonnecorne.cout);
    expect(actionsDisponibles(c, 'lucy').find((a) => a.id === 'tonnecorne').utilisable).toBe(false);
    const tours = [];
    while (unite(c, id).pv > 0) tours.push(jouer(c));
    expect(tours.filter((t) => t.id === id)).toHaveLength(3);
    expect(tours.at(-1).evts.some((e) => e.type === 'depart')).toBe(true);
    expect(c.issue).toBe(null);
    // Il se repose : Lucy joue d'abord un tour sans lui.
    while (jouer(c).id !== 'lucy');
    expect(invoquer(c).find((e) => e.type === 'renfort').cible).not.toBe(id);
  });

  it('une fois reparti ou tombé, il faut attendre un tour de Lucy pour le rappeler ; un autre esprit peut venir', () => {
    for (const fin of ['depart', 'ko']) {
      const c = combat(1, [mur], { ...lucy, actions: ['tonnecorne', 'aquarius', 'defense'] });
      const id = invoquer(c).find((e) => e.type === 'renfort').cible;
      if (fin === 'ko') {
        unite(c, id).pv = 1;
        while (debuterTour(c).id !== 'mur') executerAction(c, { acteurId: c.actifId, actionId: 'defense' });
        executerAction(c, { acteurId: 'mur', actionId: 'attaque', cibleId: id });
      } else while (unite(c, id).pv > 0) jouer(c);
      const menu = () => {
        while (debuterTour(c).id !== 'lucy') executerAction(c, { acteurId: c.actifId, actionId: 'attaque', cibleId: 'lucy' });
        return Object.fromEntries(actionsDisponibles(c, 'lucy').map((a) => [a.id, a]));
      };
      const premier = menu();
      expect(premier.tonnecorne).toMatchObject({ enRepos: true, utilisable: false });
      expect(premier.aquarius.utilisable).toBe(true);
      expect(() => executerAction(c, { acteurId: 'lucy', actionId: 'tonnecorne' })).toThrow('se repose');
      executerAction(c, { acteurId: 'lucy', actionId: 'defense' });
      expect(menu().tonnecorne).toMatchObject({ enRepos: false, utilisable: true });
    }
  });

  it('se bat avec les statistiques de son propre niveau', () => {
    const c = combat(3);
    const u = unite(c, invoquer(c).find((e) => e.type === 'renfort').cible);
    expect(u.niveau).toBe(3);
    expect(u.stats).toEqual(statsEsprit(taureau, LUCY, 3));
    expect(c.apparus).toEqual(['tonnecorne']);
  });

  it("l'ordre des tours annonce ses tours, et seulement eux", () => {
    const c = combat();
    const id = invoquer(c).find((e) => e.type === 'renfort').cible;
    const prevu = frise(c, 9);
    expect(prevu.filter((x) => x === id)).toHaveLength(3);
    expect(Array.from({ length: 9 }, () => jouer(c).id)).toEqual(prevu);
  });

  it("si Lucy tombe, son esprit disparaît aussitôt ; sauvée par l'horloge, elle le garde", () => {
    const natsu = { id: 'natsu', nom: 'Natsu', stats: { pv: 9999, vitesse: 1 }, actions: ['defense'] };
    for (const horlogeAuto of [false, true]) {
      const c = creerCombat({ heros: [{ ...lucy, horlogeAuto }, natsu], ennemis: [mur], actions, hasard: creerHasard(3), renforts: renforts(1) });
      const id = invoquer(c).find((e) => e.type === 'renfort').cible;
      unite(c, 'lucy').pv = 1;
      unite(c, 'lucy').stats.chance = 0;
      unite(c, 'mur').stats = { ...unite(c, 'mur').stats, force: 500, vitesse: 11 };
      while (debuterTour(c).id !== 'mur') executerAction(c, { acteurId: c.actifId, actionId: 'defense' });
      const evts = executerAction(c, { acteurId: 'mur', actionId: 'attaque', cibleId: 'lucy' });
      expect(evts.some((e) => e.type === 'depart' && e.cible === id)).toBe(!horlogeAuto);
      expect(unite(c, id).pv > 0).toBe(horlogeAuto);
      expect(frise(c, 8).includes(id)).toBe(horlogeAuto);
      expect(c.issue).toBe(null);
    }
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

describe('Meuh love', () => {
  /** Avance jusqu'au tour de l'esprit (Lucy se défend, les ennemis tapent Lucy). */
  function jusquA(c, id) {
    const evts = [];
    for (;;) {
      const u = debuterTour(c);
      if (u.id === id) return evts;
      evts.push(...executerAction(c, { acteurId: u.id, actionId: u.camp === 'heros' ? 'defense' : u.actions[0], cibleId: 'lucy' }));
    }
  }
  const preparer = (...args) => {
    const c = combat(...args);
    const id = invoquer(c).find((e) => e.type === 'renfort').cible;
    jusquA(c, id);
    return { c, id };
  };

  it("n'est connue qu'au niveau 4", () => {
    expect(renforts(3).tonnecorne.actions).not.toContain('meuh_love');
    expect(renforts(4).tonnecorne.actions).toContain('meuh_love');
  });

  it("prend les dégâts de Lucy jusqu'à son prochain tour, et coûte des PM à Lucy, pas à lui", () => {
    const { c, id } = preparer(4, [{ ...mur, stats: { ...mur.stats, vitesse: 30 } }]);
    const { cout } = actions.meuh_love;
    const [pm, pmLucy] = [unite(c, id).pm, unite(c, 'lucy').pm];
    unite(c, 'lucy').pm = cout - 1;
    expect(actionsDisponibles(c, id).find((a) => a.id === 'meuh_love')).toMatchObject({ utilisable: false, payeur: 'Lucy' });
    expect(() => executerAction(c, { acteurId: id, actionId: 'meuh_love' })).toThrow("Lucy n'a pas assez de PM");
    unite(c, 'lucy').pm = pmLucy;
    executerAction(c, { acteurId: id, actionId: 'meuh_love' });
    expect(unite(c, id).pm).toBe(pm);
    expect(unite(c, 'lucy').pm).toBe(pmLucy - cout);
    const pv = unite(c, 'lucy').pv;
    const evts = jusquA(c, id);
    expect(evts.some((e) => e.type === 'interpose' && e.protege === 'lucy')).toBe(true);
    expect(evts.filter((e) => e.type === 'degats').every((e) => e.cible === id)).toBe(true);
    expect(unite(c, 'lucy').pv).toBe(pv);
    // Son tour est arrivé : il ne la protège plus.
    expect(unite(c, id).garde).toBe(null);
  });

  it("prend les coups qui visent toutes les filles de l'équipe, pas ceux qui visent les garçons", () => {
    const H = Object.fromEntries(heros.map((h) => [h.id, h]));
    expect(['lucy', 'levy', 'wendy', 'natsu', 'happy', 'mauvefeu', 'jet', 'droy', 'grey'].filter((id) => H[id].genre === 'feminin')).toEqual(['lucy', 'levy', 'wendy']);
    const allie = (id) => ({ id, nom: id, genre: H[id].genre, stats: { pv: 9999, vitesse: 1, chance: 0 }, actions: ['defense'] });
    const c = creerCombat({ heros: [lucy, allie('levy'), allie('natsu')], ennemis: [{ ...mur, stats: { ...mur.stats, vitesse: 30 } }], actions, hasard: creerHasard(3), renforts: renforts(4) });
    const id = invoquer(c).find((e) => e.type === 'renfort').cible;
    unite(c, id).stats = { ...unite(c, id).stats, vitesse: 0, chance: 0 };
    jusquA(c, id);
    const garde = executerAction(c, { acteurId: id, actionId: 'meuh_love' }).find((e) => e.type === 'garde');
    expect(garde).toMatchObject({ cible: id, protege: ['lucy', 'levy'] });
    const touche = (cibleId) => {
      Object.assign(c, { actifId: 'mur' });
      const evts = executerAction(c, { acteurId: 'mur', actionId: 'attaque', cibleId });
      return [evts[0].cibles[0], evts.find((e) => e.type === 'degats')?.cible];
    };
    expect(['lucy', 'levy', 'natsu'].map(touche)).toEqual([[id, id], [id, id], ['natsu', 'natsu']]);
  });

  it("prend aussi le coup d'un ennemi qui retombe d'un bond, et se lance pendant qu'il est en l'air", () => {
    const { c, id } = preparer(4, [{ ...mur, stats: { ...mur.stats, vitesse: 30 }, actions: ['attaque', 'bond_colosse'] }]);
    unite(c, id).stats = { ...unite(c, id).stats, vitesse: 0, chance: 0 };
    unite(c, 'mur').envol = { actionId: 'bond_colosse', cibleId: 'lucy' };
    expect(actionsDisponibles(c, id).find((a) => a.id === 'meuh_love').utilisable).toBe(true);
    executerAction(c, { acteurId: id, actionId: 'meuh_love' });
    const evts = atterrir(c, 'mur');
    expect(evts[0]).toMatchObject({ type: 'atterrissage', cibles: [id] });
    expect(evts.find((e) => e.type === 'degats').cible).toBe(id);
  });

  it("une attaque sur toute l'équipe le touche deux fois, et une seule s'il tombe", () => {
    const zone = { ...mur, actions: ['raz'] };
    const toutes = { ...actions, raz: { nom: 'Raz', cible: 'tous_ennemis', effet: { type: 'degats', base: 'magie', puissance: 1 } } };
    for (const [pv, coups] of [[1000, 2], [1, 1]]) {
      const c = creerCombat({ heros: [lucy], ennemis: [zone], actions: toutes, hasard: creerHasard(3), renforts: renforts(4) });
      let id;
      while (!id) {
        const u = debuterTour(c);
        const evts = executerAction(c, { acteurId: u.id, actionId: u.id === 'lucy' ? 'tonnecorne' : 'raz' });
        id = evts.find((e) => e.type === 'renfort')?.cible;
      }
      while (debuterTour(c).id !== id) executerAction(c, { acteurId: c.actifId, actionId: c.actifId === 'lucy' ? 'defense' : 'raz' });
      executerAction(c, { acteurId: id, actionId: 'meuh_love' });
      unite(c, id).pv = pv;
      while (debuterTour(c).id !== 'mur') executerAction(c, { acteurId: c.actifId, actionId: 'defense' });
      const evts = executerAction(c, { acteurId: 'mur', actionId: 'raz' });
      expect(evts.filter((e) => e.type === 'degats').map((e) => e.cible)).toEqual(Array(coups).fill(id));
      expect(evts.filter((e) => e.type === 'ko')).toHaveLength(pv === 1 ? 1 : 0);
    }
  });

  it('est impossible à son dernier tour', () => {
    const { c, id } = preparer(4);
    const utilisable = () => actionsDisponibles(c, id).find((a) => a.id === 'meuh_love').utilisable;
    expect(utilisable()).toBe(true);
    for (let k = 0; k < 2; k++) {
      executerAction(c, { acteurId: id, actionId: 'defense' });
      jusquA(c, id);
    }
    expect(utilisable()).toBe(false);
    expect(() => executerAction(c, { acteurId: id, actionId: 'meuh_love' })).toThrow();
  });
});

describe('Aquarius', () => {
  it('se repose aussi un tour après son passage', () => {
    const c = combat(1, [mur], { ...lucy, actions: ['aquarius', 'defense'] });
    const prete = () => {
      while (debuterTour(c).id !== 'lucy') executerAction(c, { acteurId: 'mur', actionId: 'attaque', cibleId: 'lucy' });
      return actionsDisponibles(c, 'lucy')[0].utilisable;
    };
    expect(prete()).toBe(true);
    executerAction(c, { acteurId: 'lucy', actionId: 'aquarius' });
    expect(prete()).toBe(false);
    executerAction(c, { acteurId: 'lucy', actionId: 'defense' });
    expect(prete()).toBe(true);
  });

  it("frappe avec sa propre magie, celle de son niveau", () => {
    const degats = (niveau) => {
      const c = combat(niveau, [mur], { ...lucy, actions: ['aquarius', 'defense'] });
      while (debuterTour(c).id !== 'lucy') executerAction(c, { acteurId: 'mur', actionId: 'attaque', cibleId: 'lucy' });
      const evts = executerAction(c, { acteurId: 'lucy', actionId: 'aquarius' });
      expect(c.apparus).toEqual(['aquarius']);
      return evts.find((e) => e.type === 'degats' && e.cible === 'mur').montant;
    };
    expect(degats(5)).toBeGreaterThan(degats(1));
  });
});
