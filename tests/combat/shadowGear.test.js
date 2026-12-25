import { describe, expect, it } from 'vitest';
import heros from '../../content/fairy/heros.json';
import ennemis from '../../content/fairy/ennemis.json';
import actions from '../../content/fairy/actions.json';
import foret from '../../content/fairy/foret.json';
import {
  actionsDisponibles, chanceEsquive, choisirActionIA, ciblesPossibles, creerCombat, creerHasard, debuterTour, ESQUIVE_MAX_CELERITE, executerAction,
  effetsActifs, frise, passerSablier, unite, vitesseEffective,
} from '../../src/combat/index.js';
import { creerEtatHeros, definitionCombat } from '../../src/progression/progression.js';
import { tirerGroupe } from '../../src/progression/rodeurs.js';

const H = Object.fromEntries(heros.map((h) => [h.id, h]));
const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));

function combat(ids, adversaires, niveau = 5, graine = 1) {
  const defs = ids.map((id) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau, pv: 9999, pm: 9999 }));
  return creerCombat({ heros: defs, ennemis: adversaires.map((e) => (typeof e === 'string' ? E[e] : e)), actions, hasard: creerHasard(graine) });
}
/** C'est à elle de jouer, tout de suite. */
function auTourDe(etat, id) {
  for (const u of etat.unites) u.attente = u.id === id ? 0 : 1000;
  return debuterTour(etat);
}
const connues = (id, niveau) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau }).actions;
const solide = { ...E.bandit, stats: { ...E.bandit.stats, pv: 2000 } };

describe('Shadow Gear : les techniques arrivent au bon niveau', () => {
  it.each([
    ['jet', 1, ['attaque', 'defense']],
    ['jet', 2, ['attaque', 'defense', 'dash_jet']],
    ['jet', 5, ['attaque', 'defense', 'dash_jet', 'hermes']],
    ['droy', 1, ['attaque', 'petite_graine', 'defense']],
    ['droy', 4, ['attaque', 'petite_graine', 'defense', 'boxing_plant']],
    ['levy', 1, ['attaque', 'script_silence', 'defense']],
    ['levy', 3, ['attaque', 'script_silence', 'defense', 'script_feu']],
    ['levy', 5, ['attaque', 'script_silence', 'defense', 'script_feu', 'script_foudre', 'script_pierre']],
  ])('%s au niveau %i', (id, niveau, attendues) => expect(connues(id, niveau).sort()).toEqual([...attendues].sort()));

  it('Reby range ses mots dans « Solid Script », et Droy craint le feu', () => {
    expect(H.levy.nom).toBe('Reby');
    expect(H.levy.menus[0].nom).toBe('Solid Script');
    expect(H.droy.resistances).toEqual({ feu: -25 });
  });
});

describe('Dash Jet', () => {
  it('fait rejouer aussitôt, une seule fois, sans pouvoir être relancé dans le tour en plus', () => {
    const etat = combat(['jet'], [solide, solide]);
    auTourDe(etat, 'jet');
    const evts = executerAction(etat, { acteurId: 'jet', actionId: 'dash_jet', cibleId: 'bandit_1' });
    expect(evts.some((e) => e.type === 'rejoue' && e.cible === 'jet')).toBe(true);
    expect(debuterTour(etat).id).toBe('jet');
    const dash = actionsDisponibles(etat, 'jet').find((a) => a.id === 'dash_jet');
    expect(dash).toMatchObject({ bloquee: true, utilisable: false });
    expect(() => executerAction(etat, { acteurId: 'jet', actionId: 'dash_jet', cibleId: 'bandit_1' })).toThrow();
    const suite = executerAction(etat, { acteurId: 'jet', actionId: 'attaque', cibleId: 'bandit_1' });
    expect(suite.some((e) => e.type === 'rejoue')).toBe(false);
    expect(etat.unites[0].rejoue).toBe(false);
    auTourDe(etat, 'jet');
    expect(actionsDisponibles(etat, 'jet').find((a) => a.id === 'dash_jet').utilisable).toBe(true);
    expect(frise(etat, 3)[0]).toBe('jet');
  });

  it('le tour en plus ne use pas les effets en cours', () => {
    const etat = combat(['jet'], [solide]);
    auTourDe(etat, 'jet');
    executerAction(etat, { acteurId: 'jet', actionId: 'hermes', cibleId: 'jet' });
    auTourDe(etat, 'jet');
    const avant = unite(etat, 'jet').statuts.celerite;
    executerAction(etat, { acteurId: 'jet', actionId: 'dash_jet', cibleId: 'bandit' });
    debuterTour(etat);
    expect(unite(etat, 'jet').statuts.celerite).toBe(avant);
  });
});

describe('Hermès', () => {
  it('augmente la vitesse et l\'esquive, dans une limite', () => {
    const etat = combat(['jet'], ['bandit']);
    const jet = auTourDe(etat, 'jet');
    const [vitesse, esquive] = [vitesseEffective(jet), chanceEsquive(unite(etat, 'bandit'), jet)];
    executerAction(etat, { acteurId: 'jet', actionId: 'hermes', cibleId: 'jet' });
    expect(vitesseEffective(jet)).toBeCloseTo(vitesse * 1.4);
    expect(chanceEsquive(unite(etat, 'bandit'), jet)).toBeGreaterThan(esquive);
    expect(chanceEsquive(unite(etat, 'bandit'), jet)).toBeLessThanOrEqual(ESQUIVE_MAX_CELERITE);
    expect(effetsActifs(jet)).toEqual([{ statut: 'celerite', valeur: 1.4, sabliers: 2 }]);
  });
});

describe('Petite graine', () => {
  it('prend un peu de PV à chaque tour de l\'ennemi et les rend à Droy', () => {
    const etat = combat(['droy'], [solide, solide], 1);
    const droy = auTourDe(etat, 'droy');
    executerAction(etat, { acteurId: 'droy', actionId: 'petite_graine', cibleId: 'bandit_1' });
    expect(ciblesPossibles(etat, 'droy', 'petite_graine')).toEqual(['bandit_2']);
    droy.pv = 50;
    const bandit = auTourDe(etat, 'bandit_1');
    const avant = bandit.pv;
    const evts = executerAction(etat, { acteurId: 'bandit_1', actionId: 'attaque', cibleId: 'droy' }).filter((e) => e.graine);
    const montant = Math.round(droy.stats.magie * 0.3);
    expect(evts.map((e) => [e.type, e.cible, e.montant])).toEqual([['degats', 'bandit_1', montant], ['soin', 'droy', montant]]);
    expect(bandit.pv).toBe(avant - montant);
  });

  it('peut achever le dernier ennemi : le combat est gagné', () => {
    const etat = combat(['droy'], ['bandit'], 1);
    auTourDe(etat, 'droy');
    executerAction(etat, { acteurId: 'droy', actionId: 'petite_graine', cibleId: 'bandit' });
    auTourDe(etat, 'bandit').pv = 2;
    const evts = executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'droy' });
    expect(etat.issue).toBe('victoire');
    expect(evts.at(-1).type).toBe('fin');
  });
});

describe('Boxing Plant', () => {
  it('frappe tous les ennemis à 80 % d\'une attaque normale', () => {
    const total = (actionId) => {
      let somme = 0;
      for (let g = 0; g < 200; g++) {
        const etat = combat(['droy'], [solide, solide], 4, g);
        auTourDe(etat, 'droy');
        const evts = executerAction(etat, { acteurId: 'droy', actionId, cibleId: 'bandit_1' });
        somme += evts.filter((e) => e.type === 'degats' && e.cible === 'bandit_1').reduce((s, e) => s + e.montant, 0);
        if (actionId === 'boxing_plant') expect(evts[0].cibles).toEqual(['bandit_1', 'bandit_2']);
      }
      return somme;
    };
    expect(total('boxing_plant') / total('attaque')).toBeCloseTo(0.8, 1);
  });
});

describe('Solid Script Silence', () => {
  it('ne laisse que l\'attaque de base, même à un mage qui n\'attaque jamais, puis s\'arrête', () => {
    const etat = combat(['levy'], ['mage_bandit'], 1);
    const mage = unite(etat, 'mage_bandit');
    mage.statuts.silence = 3;
    for (let k = 0; k < 3; k++) {
      auTourDe(etat, 'mage_bandit');
      expect(actionsDisponibles(etat, 'mage_bandit').filter((a) => a.utilisable).map((a) => a.id)).toEqual(['attaque']);
      const choix = choisirActionIA(etat, 'mage_bandit');
      expect(choix).toEqual({ acteurId: 'mage_bandit', actionId: 'attaque', cibleId: 'levy' });
      unite(etat, 'levy').pv = 82;
      executerAction(etat, choix);
      passerSablier(etat.unites);
    }
    expect(mage.statuts.silence).toBe(0);
    auTourDe(etat, 'mage_bandit');
    expect(choisirActionIA(etat, 'mage_bandit').actionId).toMatch(/^sort_/);
  });
});

describe('Bandits du bois', () => {
  it('le mage bandit lance au hasard le feu, la glace ou la foudre', () => {
    const vus = new Set();
    for (let g = 0; g < 60; g++) {
      const etat = combat(['jet', 'droy', 'levy'], ['mage_bandit'], 1, g);
      auTourDe(etat, 'mage_bandit');
      vus.add(actions[choisirActionIA(etat, 'mage_bandit').actionId].effet.element);
    }
    expect([...vus].sort()).toEqual(['feu', 'foudre', 'glace']);
  });

  it('à la lisière, toujours trois ; au fond, surtout quatre, parfois trois', () => {
    const hasard = creerHasard(3);
    const tailles = (nom) => Array.from({ length: 1000 }, () => tirerGroupe({ groupe: foret.groupes[nom] }, hasard).length);
    expect(new Set(tailles('lisiere'))).toEqual(new Set([3]));
    const fond = tailles('fond');
    expect(new Set(fond)).toEqual(new Set([3, 4]));
    expect(fond.filter((n) => n === 3).length).toBeLessThan(250);
    for (const g of Object.values(foret.groupes)) expect(new Set(g.parmi)).toEqual(new Set(['bandit', 'bandit_costaud', 'mage_bandit']));
  });

  it('les trois mots élémentaires de Reby ont le même prix et la même force : seul l\'élément change', () => {
    const mots = ['script_feu', 'script_foudre', 'script_pierre'].map((id) => actions[id]);
    for (const m of mots) expect([m.cout, m.effet.puissance]).toEqual([15, 1.7]);
    expect(mots.map((m) => m.effet.element)).toEqual(['feu', 'foudre', 'terre']);
  });
});
