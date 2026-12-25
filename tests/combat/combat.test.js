import { describe, expect, it } from 'vitest';
import {
  actionsDisponibles,
  atterrir,
  calculerSoin,
  chanceEsquive,
  passerSablier,
  passerTour,
  utiliserObjet,
  calculerDegats,
  choisirActionIA,
  ciblesPossibles,
  creerCombat,
  creerHasard,
  debuterTour,
  executerAction,
  frise,
  unite,
} from '../../src/combat/index.js';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import ennemis from '../../content/fairy/ennemis.json';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const E = parId(ennemis);

function combatTest(graine = 1) {
  return creerCombat({
    heros: [H.natsu, H.grey, H.wendy],
    ennemis: [E.mage_noir, E.vulcain, E.mage_noir],
    actions,
    hasard: creerHasard(graine),
  });
}

/** Fait jouer le tour d'une unité donnée en la plaçant en tête de la frise. */
function forcerTour(etat, id) {
  for (const u of etat.unites) u.attente = u.id === id ? 0 : 9999;
  return debuterTour(etat);
}

describe('création du combat', () => {
  it('3 héros contre 3 ennemis, avec des identifiants uniques', () => {
    const etat = combatTest();
    expect(etat.unites.map((u) => u.id)).toEqual(['natsu', 'grey', 'wendy', 'mage_noir_1', 'vulcain', 'mage_noir_2']);
    expect(etat.unites.filter((u) => u.camp === 'heros')).toHaveLength(3);
    expect(etat.issue).toBeNull();
  });

  it('refuse une action inconnue dans les données', () => {
    expect(() =>
      creerCombat({ heros: [{ ...H.natsu, actions: ['inexistante'] }], ennemis: [E.vulcain], actions, hasard: creerHasard(1) }),
    ).toThrow(/inconnue/);
  });

  it('exige un générateur de hasard (combats reproductibles)', () => {
    expect(() => creerCombat({ heros: [H.natsu], ennemis: [E.vulcain], actions })).toThrow();
  });

  it('le même tirage donne le même combat', () => {
    expect(frise(combatTest(42), 10)).toEqual(frise(combatTest(42), 10));
  });
});

describe('déroulement des tours', () => {
  it("la frise commence par l'unité active", () => {
    const etat = combatTest();
    const actif = debuterTour(etat);
    const f = frise(etat, 8);
    expect(f[0]).toBe(actif.id);
    expect(f).toHaveLength(8);
  });

  it("le premier à jouer est celui que la frise annonçait", () => {
    const etat = combatTest(7);
    const annonce = frise(etat, 1)[0];
    expect(debuterTour(etat).id).toBe(annonce);
  });

  it("on ne peut pas jouer hors de son tour", () => {
    const etat = combatTest();
    forcerTour(etat, 'natsu');
    expect(() => executerAction(etat, { acteurId: 'grey', actionId: 'coup_de_poing', cibleId: 'vulcain' })).toThrow();
  });

  it("une attaque retire des PV à la cible", () => {
    const etat = combatTest();
    forcerTour(etat, 'natsu');
    const evts = executerAction(etat, { acteurId: 'natsu', actionId: 'coup_de_poing', cibleId: 'vulcain' });
    const degats = evts.find((e) => e.type === 'degats');
    expect(degats.montant).toBeGreaterThan(0);
    expect(unite(etat, 'vulcain').pv).toBe(unite(etat, 'vulcain').pvMax - degats.montant);
    expect(etat.actifId).toBeNull();
  });

  it('une cible invalide est refusée', () => {
    const etat = combatTest();
    forcerTour(etat, 'natsu');
    expect(() => executerAction(etat, { acteurId: 'natsu', actionId: 'coup_de_poing', cibleId: 'grey' })).toThrow(/Cible/);
  });
});

describe('magies', () => {
  it('une magie coûte des PM', () => {
    const etat = combatTest();
    forcerTour(etat, 'natsu');
    executerAction(etat, { acteurId: 'natsu', actionId: 'poing_de_feu', cibleId: 'vulcain' });
    expect(unite(etat, 'natsu').pm).toBe(100 - 12);
  });

  it('sans assez de PM, la magie est grisée et refusée', () => {
    const etat = combatTest();
    forcerTour(etat, 'natsu');
    unite(etat, 'natsu').pm = 3;
    const feu = actionsDisponibles(etat, 'natsu').find((a) => a.id === 'poing_de_feu');
    expect(feu.utilisable).toBe(false);
    expect(() => executerAction(etat, { acteurId: 'natsu', actionId: 'poing_de_feu', cibleId: 'vulcain' })).toThrow(/PM/);
  });

  it('le feu fait plus mal à un ennemi qui le craint', () => {
    const etat = combatTest();
    const natsu = unite(etat, 'natsu');
    const vulcain = unite(etat, 'vulcain');
    const sansFaiblesse = { ...vulcain, resistances: {} };
    const effet = actions.poing_de_feu.effet;
    const fort = calculerDegats(natsu, vulcain, effet, () => 0.5);
    const normal = calculerDegats(natsu, sansFaiblesse, effet, () => 0.5);
    expect(fort.faiblesse).toBe(true);
    expect(fort.montant).toBeGreaterThan(normal.montant);
  });

  it('les lances de glace touchent tous les ennemis vivants', () => {
    const etat = combatTest();
    unite(etat, 'mage_noir_2').pv = 0;
    forcerTour(etat, 'grey');
    const evts = executerAction(etat, { acteurId: 'grey', actionId: 'ice_make_lances' });
    const touches = evts.filter((e) => e.type === 'degats').map((e) => e.cible);
    expect(touches).toEqual(['mage_noir_1', 'vulcain']);
  });

  it('Vernier (hâte) fait avancer un allié sur la frise', () => {
    const etat = combatTest(3);
    forcerTour(etat, 'wendy');
    const natsu = unite(etat, 'natsu');
    natsu.attente = 100;
    executerAction(etat, { acteurId: 'wendy', actionId: 'vernier', cibleId: 'natsu' });
    expect(natsu.statuts.hate).toBe(3);
    expect(natsu.attente).toBeCloseTo(50);
  });

  it('Vent contraire (lenteur) fait reculer un ennemi sur la frise', () => {
    const etat = combatTest(3);
    forcerTour(etat, 'wendy');
    const vulcain = unite(etat, 'vulcain');
    vulcain.attente = 100;
    executerAction(etat, { acteurId: 'wendy', actionId: 'vent_contraire', cibleId: 'vulcain' });
    expect(vulcain.statuts.lenteur).toBe(5);
    expect(vulcain.attente).toBeCloseTo(200);
  });

  it('la hâte se dissipe au fil des passages du sablier, pas des tours de la cible', () => {
    const etat = combatTest();
    forcerTour(etat, 'wendy');
    executerAction(etat, { acteurId: 'wendy', actionId: 'vernier', cibleId: 'natsu' });
    for (let i = 0; i < 3; i++) {
      forcerTour(etat, 'natsu');
      executerAction(etat, { acteurId: 'natsu', actionId: 'defense' });
    }
    expect(unite(etat, 'natsu').statuts.hate).toBe(3);
    for (let i = 0; i < 3; i++) passerSablier(etat.unites);
    expect(unite(etat, 'natsu').statuts.hate).toBe(0);
  });

  it('la défense divise les dégâts reçus et tombe au tour suivant', () => {
    const etat = combatTest();
    forcerTour(etat, 'grey');
    executerAction(etat, { acteurId: 'grey', actionId: 'defense' });
    const grey = unite(etat, 'grey');
    expect(grey.statuts.defense).toBe(1);
    const vulcain = unite(etat, 'vulcain');
    const effet = actions.griffes.effet;
    const protege = calculerDegats(vulcain, grey, effet, () => 0.5);
    const expose = calculerDegats(vulcain, { ...grey, statuts: { ...grey.statuts, defense: 0 } }, effet, () => 0.5);
    expect(protege.montant).toBeLessThan(expose.montant);
    forcerTour(etat, 'grey');
    expect(grey.statuts.defense).toBe(0);
  });

  it("se défendre ne change pas l'ordre des tours annoncé par la frise", () => {
    for (const id of ['natsu', 'grey', 'wendy']) {
      const etat = combatTest();
      forcerTour(etat, id);
      const annonce = frise(etat, 10);
      executerAction(etat, { acteurId: id, actionId: 'defense' });
      expect(frise(etat, 9)).toEqual(annonce.slice(1));
    }
  });
});

describe('victoire et défaite', () => {
  it('victoire quand tous les ennemis sont KO', () => {
    const etat = combatTest();
    for (const u of etat.unites) if (u.camp === 'ennemis') u.pv = 1;
    forcerTour(etat, 'grey');
    const evts = executerAction(etat, { acteurId: 'grey', actionId: 'ice_make_lances' });
    expect(evts.filter((e) => e.type === 'ko')).toHaveLength(3);
    expect(evts.at(-1)).toEqual({ type: 'fin', issue: 'victoire' });
    expect(etat.issue).toBe('victoire');
    expect(debuterTour(etat)).toBeNull();
  });

  it('défaite quand tous les héros sont KO', () => {
    const etat = combatTest();
    unite(etat, 'natsu').pv = 0;
    unite(etat, 'grey').pv = 0;
    unite(etat, 'wendy').pv = 1;
    forcerTour(etat, 'vulcain');
    executerAction(etat, { acteurId: 'vulcain', actionId: 'griffes', cibleId: 'wendy' });
    expect(etat.issue).toBe('defaite');
  });

  it("un héros KO ne peut plus être ciblé ni jouer", () => {
    const etat = combatTest();
    unite(etat, 'natsu').pv = 0;
    forcerTour(etat, 'vulcain');
    expect(ciblesPossibles(etat, 'vulcain', 'griffes')).not.toContain('natsu');
    expect(frise(etat, 20)).not.toContain('natsu');
  });
});

describe("intelligence de l'ordinateur", () => {
  it('choisit toujours une action et une cible valides', () => {
    for (let graine = 1; graine <= 30; graine++) {
      const etat = combatTest(graine);
      const actif = forcerTour(etat, 'mage_noir_1');
      const choix = choisirActionIA(etat, actif.id);
      expect(() => executerAction(etat, choix)).not.toThrow();
    }
  });

  it('ne relance pas la lenteur sur un héros déjà ralenti', () => {
    const etat = combatTest(5);
    for (const h of ['natsu', 'grey', 'wendy']) unite(etat, h).statuts.lenteur = 2;
    unite(etat, 'mage_noir_1').ia = { chaines_lentes: 100, attaque: 0.001 };
    const actif = forcerTour(etat, 'mage_noir_1');
    for (const h of ['natsu', 'grey', 'wendy']) unite(etat, h).statuts.lenteur = 2;
    expect(choisirActionIA(etat, actif.id).actionId).not.toBe('chaines_lentes');
  });

  it('un combat joué entièrement par l’ordinateur se termine', () => {
    for (let graine = 1; graine <= 50; graine++) {
      const etat = combatTest(graine);
      let tours = 0;
      while (!etat.issue && tours < 500) {
        const actif = debuterTour(etat);
        executerAction(etat, choisirActionIA(etat, actif.id));
        tours++;
      }
      expect(['victoire', 'defaite']).toContain(etat.issue);
    }
  });
});

describe('cibles de l’ordinateur', () => {
  it('les attaques des ennemis touchent toute l’équipe, pas seulement le plus fragile', () => {
    const touches = new Set();
    for (let graine = 1; graine <= 60; graine++) {
      const etat = creerCombat({ heros: [H.natsu, H.grey, H.wendy], ennemis: [E.bandit], actions, hasard: creerHasard(graine) });
      const bandit = etat.unites.find((u) => u.camp === 'ennemis');
      const choix = choisirActionIA(etat, bandit.id);
      if (choix.cibleId) touches.add(choix.cibleId);
    }
    expect([...touches].sort()).toEqual(['grey', 'natsu', 'wendy']);
  });
});

describe('kits de Natsu et Happy', () => {
  const flamme = { nom: 'Flamme', cible: 'ennemi', effet: { type: 'degats', base: 'magie', puissance: 3, element: 'feu' } };
  function combatNH(graine = 5, ennemisDefs = [E.bandit, E.bandit]) {
    return creerCombat({ heros: [H.natsu, H.happy], ennemis: ennemisDefs, actions: { ...actions, flamme_test: flamme }, hasard: creerHasard(graine) });
  }

  it('le Poing de feu fait un peu plus mal que le coup de poing', () => {
    const etat = combatNH();
    const natsu = unite(etat, 'natsu');
    const bandit = unite(etat, 'bandit_1');
    const poing = calculerDegats(natsu, bandit, actions.coup_de_poing.effet, () => 0.5).montant;
    const feu = calculerDegats(natsu, bandit, actions.poing_de_feu.effet, () => 0.5).montant;
    expect(feu).toBeGreaterThan(poing);
    expect(feu).toBeLessThan(poing * 1.45);
  });

  it('Natsu mange le feu : avec 150 de résistance, le feu le soigne (PV, et un peu de PM)', () => {
    const etat = combatNH(5, [{ ...E.mage_noir, actions: ['flamme_test'] }]);
    const natsu = unite(etat, 'natsu');
    natsu.pv = 50;
    natsu.pm = 0;
    forcerTour(etat, 'mage_noir');
    const evts = executerAction(etat, { acteurId: 'mage_noir', actionId: 'flamme_test', cibleId: 'natsu' });
    expect(evts.find((e) => e.type === 'degats')).toBeUndefined();
    const absorbe = evts.find((e) => e.type === 'absorbe');
    expect(absorbe.pv).toBeGreaterThan(0);
    expect(absorbe.pm).toBe(Math.round(absorbe.pv * 0.5));
    expect(natsu.pv).toBe(50 + absorbe.pv);
  });

  it('les résistances par élément : faiblesse, résistance, immunité', () => {
    const etat = combatNH();
    const natsu = unite(etat, 'natsu');
    const bandit = unite(etat, 'bandit_1');
    const effet = { type: 'degats', base: 'force', puissance: 1, element: 'glace' };
    const normal = calculerDegats(natsu, bandit, effet, () => 0.5).montant;
    const faible = calculerDegats(natsu, { ...bandit, resistances: { glace: -50 } }, effet, () => 0.5);
    const resiste = calculerDegats(natsu, { ...bandit, resistances: { glace: 50 } }, effet, () => 0.5);
    const immunise = calculerDegats(natsu, { ...bandit, resistances: { glace: 100 } }, effet, () => 0.5);
    expect(faible.faiblesse).toBe(true);
    expect(faible.montant).toBeGreaterThan(normal);
    expect(resiste.montant).toBeLessThan(normal);
    expect(immunise.montant).toBe(0);
  });

  it("l'esquive dépend de la vitesse et de la chance, sans dépasser 30 %", () => {
    const etat = combatNH();
    const happy = unite(etat, 'happy');
    const natsu = unite(etat, 'natsu');
    const bandit = unite(etat, 'bandit_1');
    expect(chanceEsquive(bandit, happy)).toBeGreaterThan(chanceEsquive(bandit, natsu));
    expect(chanceEsquive(bandit, { ...happy, stats: { ...happy.stats, vitesse: 999 } })).toBe(0.3);
  });

  it('une attaque esquivée ne fait pas de dégâts', () => {
    const etat = combatNH();
    etat.hasard = () => 0; // tout réussit : l'esquive aussi
    forcerTour(etat, 'bandit_1');
    const evts = executerAction(etat, { acteurId: 'bandit_1', actionId: 'attaque', cibleId: 'happy' });
    expect(evts.map((e) => e.type)).toEqual(['action', 'esquive']);
    expect(unite(etat, 'happy').pv).toBe(unite(etat, 'happy').pvMax);
  });

  it('Vol : Happy disparaît, ne peut plus être visé, puis frappe à 1,7× en revenant', () => {
    const etat = combatNH();
    forcerTour(etat, 'happy');
    const evts = executerAction(etat, { acteurId: 'happy', actionId: 'vol', cibleId: 'bandit_1' });
    expect(evts.map((e) => e.type)).toEqual(['action', 'envol']);
    expect(ciblesPossibles(etat, 'bandit_1', 'attaque')).toEqual(['natsu']);
    const tour = forcerTour(etat, 'happy');
    expect(tour.envol).not.toBeNull();
    const retour = atterrir(etat, 'happy');
    expect(retour[0]).toMatchObject({ type: 'atterrissage', cibles: ['bandit_1'] });
    expect(retour.find((e) => e.type === 'degats').montant).toBeGreaterThan(0);
    expect(unite(etat, 'happy').envol).toBeNull();
    expect(ciblesPossibles(etat, 'bandit_1', 'attaque')).toContain('happy');
  });

  it('Poisson : Happy se soigne deux fois plus que quand il soigne un allié', () => {
    const etat = combatNH();
    const happy = unite(etat, 'happy');
    const natsu = unite(etat, 'natsu');
    expect(calculerSoin(happy, happy, actions.poisson.effet.puis)).toBe(2 * calculerSoin(happy, natsu, actions.poisson.effet.puis));
  });

  it('Poisson : le soin suit la magie de Happy (3 × magie)', () => {
    const etat = combatNH();
    const happy = unite(etat, 'happy');
    const natsu = unite(etat, 'natsu');
    const avant = calculerSoin(happy, natsu, actions.poisson.effet.puis);
    expect(avant).toBe(3 * happy.stats.magie);
    happy.stats.magie += 2;
    expect(calculerSoin(happy, natsu, actions.poisson.effet.puis)).toBe(avant + 6);
  });

  it("l'ordinateur passe son tour quand personne n'est visable", () => {
    const etat = combatNH(5, [E.bandit]);
    unite(etat, 'natsu').pv = 0;
    unite(etat, 'happy').envol = { actionId: 'vol', cibleId: 'bandit' };
    forcerTour(etat, 'bandit');
    const choix = choisirActionIA(etat, 'bandit');
    expect(choix.actionId).toBeNull();
    expect(passerTour(etat, 'bandit')[0].type).toBe('passe');
  });

  it('une potion en combat soigne un allié', () => {
    const etat = combatNH();
    unite(etat, 'natsu').pv = 10;
    forcerTour(etat, 'happy');
    const evts = utiliserObjet(etat, { acteurId: 'happy', objet: { id: 'potion', nom: 'Potion', effet: { pv: 50 } }, cibleId: 'natsu' });
    expect(evts.find((e) => e.type === 'soin').montant).toBe(50);
    expect(unite(etat, 'natsu').pv).toBe(60);
    expect(etat.actifId).toBeNull();
  });
});
