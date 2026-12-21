import { describe, expect, it } from 'vitest';
import {
  resistanceConnue,
  atterrir,
  choisirActionIA,
  ciblesObjet,
  ciblesPossibles,
  creerCombat,
  creerHasard,
  debuterTour,
  effetsActifs,
  executerAction,
  resistance,
  tourImpose,
  unite,
} from '../../src/combat/index.js';
import { definitionCombat, creerEtatHeros } from '../../src/progression/progression.js';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import ennemis from '../../content/fairy/ennemis.json';
import equipements from '../../content/fairy/equipements.json';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const E = parId(ennemis);
const EQ = parId(equipements);

/** Lucy avec ses clés (ids d'équipements). */
function lucy(cles = ['cle_aquarius']) {
  return definitionCombat(H.lucy, { ...creerEtatHeros(H.lucy), equipement: cles }, EQ);
}

function combat({ heros: hs, ennemis: es, graine = 3 }) {
  return creerCombat({ heros: hs, ennemis: es, actions, hasard: creerHasard(graine) });
}

function forcerTour(etat, id) {
  for (const u of etat.unites) u.attente = u.id === id ? 0 : 9999;
  return debuterTour(etat);
}

describe('Lucy et ses clés', () => {
  it('les invocations viennent des clés portées, rangées dans les sous-menus', () => {
    const d = lucy(['cle_aquarius', 'cle_plue']);
    expect(d.actions).toEqual(['coup_de_fouet', 'aquarius', 'plue', 'defense']);
    const [invocation] = d.menus;
    expect(invocation.sous.map((m) => m.actions)).toEqual([['aquarius'], ['plue']]);
    expect(lucy([]).actions).toEqual(['coup_de_fouet', 'defense']);
  });

  it('Aquarius frappe tout le monde, Lucy et ses alliés compris', () => {
    const etat = combat({ heros: [definitionCombat(H.natsu, creerEtatHeros(H.natsu)), lucy()], ennemis: [E.bandit, E.bandit] });
    forcerTour(etat, 'lucy');
    const evts = executerAction(etat, { acteurId: 'lucy', actionId: 'aquarius' });
    const touches = evts.filter((e) => e.type === 'degats').map((e) => e.cible);
    expect(touches.sort()).toEqual(['bandit_1', 'bandit_2', 'lucy', 'natsu'].sort());
    // 40 PM dépensés (sur ses PM de départ), puis un peu de PM rendus par les dégâts qu'elle a reçus (5 %).
    const recus = evts.find((e) => e.type === 'degats' && e.cible === 'lucy');
    expect(unite(etat, 'lucy').pm).toBe(H.lucy.stats.pm - 40 + (recus.pm ?? 0));
  });

  it('un héros qui prend des dégâts récupère 5 % des dégâts en PM (pas les ennemis)', () => {
    const etat = combat({ heros: [definitionCombat(H.natsu, creerEtatHeros(H.natsu))], ennemis: [E.bandit] });
    const natsu = unite(etat, 'natsu');
    natsu.pm = 0;
    natsu.stats.chance = 0;
    natsu.stats.vitesse = 0;
    forcerTour(etat, 'bandit');
    const evts = executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'natsu' });
    const coup = evts.find((e) => e.type === 'degats' && e.cible === 'natsu');
    expect(natsu.pm).toBe(Math.round(coup.montant * 0.05));
    expect(coup.pm ?? 0).toBe(natsu.pm);
    const bandit = unite(etat, 'bandit');
    const pmBandit = bandit.pm;
    forcerTour(etat, 'natsu');
    executerAction(etat, { acteurId: 'natsu', actionId: 'coup_de_poing', cibleId: 'bandit' });
    expect(bandit.pm).toBe(pmBandit);
  });

  it('Plue donne +25 de résistance à tous les éléments pendant 3 tours', () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_plue'])], ennemis: [E.bandit] });
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'plue' });
    const happy = unite(etat, 'happy');
    expect(resistance(happy, 'foudre')).toBe(-25 + 25);
    expect(resistance(happy, 'eau')).toBe(25);
    for (let i = 0; i < 3; i++) {
      forcerTour(etat, 'happy');
      executerAction(etat, { acteurId: 'happy', actionId: 'defense' });
    }
    expect(resistance(happy, 'eau')).toBe(0);
  });

  it("les effets actifs donnent leur valeur et les tours restants, jusqu'à leur fin", () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_plue'])], ennemis: [E.bandit] });
    const happy = unite(etat, 'happy');
    expect(effetsActifs(happy)).toEqual([]);
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'plue' });
    for (const tours of [3, 2, 1]) {
      expect(effetsActifs(happy)).toEqual([{ statut: 'plue', valeur: 25, tours }]);
      forcerTour(etat, 'happy');
    }
    expect(effetsActifs(happy)).toEqual([]);
    // Le mal des transports dure tout le combat : pas de compte à rebours.
    happy.statuts.malade = 99;
    expect(effetsActifs(happy)).toEqual([{ statut: 'malade' }]);
    happy.pv = 0;
    expect(effetsActifs(happy)).toEqual([]);
  });

  it('réinvoquer Plue remet le compteur à 3 tours, sans cumuler ni la durée ni la résistance', () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_plue'])], ennemis: [E.bandit] });
    const happy = unite(etat, 'happy');
    const invoquer = () => {
      unite(etat, 'lucy').pm = 99;
      forcerTour(etat, 'lucy');
      executerAction(etat, { acteurId: 'lucy', actionId: 'plue' });
    };
    const pleine = [{ statut: 'plue', valeur: 25, tours: 3 }];
    invoquer();
    invoquer();
    expect(effetsActifs(happy)).toEqual(pleine);
    forcerTour(etat, 'happy');
    forcerTour(etat, 'happy');
    expect(effetsActifs(happy)[0].tours).toBe(1);
    invoquer();
    expect(effetsActifs(happy)).toEqual(pleine);
    expect(resistance(happy, 'eau')).toBe(25);
  });

  it("Horologium : 2 tours à l'abri, ni blessé ni soigné, +10 % des PV par tour", () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_horologium'])], ennemis: [E.bandit] });
    const happy = unite(etat, 'happy');
    happy.pv = 20;
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'horologium', cibleId: 'happy' });
    expect(happy.statuts.horloge).toBe(2);
    expect(ciblesObjet(etat, 'lucy')).not.toContain('happy');
    // Le bandit frappe Happy : protégé.
    forcerTour(etat, 'bandit');
    const evts = executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'happy' });
    expect(evts.some((e) => e.type === 'protege')).toBe(true);
    expect(happy.pv).toBe(20);
    // Ses deux tours sont sautés, avec un petit soin.
    forcerTour(etat, 'happy');
    const t1 = tourImpose(etat, 'happy');
    expect(t1[0].type).toBe('tour_horloge');
    expect(happy.pv).toBe(27);
    forcerTour(etat, 'happy');
    const t2 = tourImpose(etat, 'happy');
    expect(t2.some((e) => e.type === 'liberation')).toBe(true);
    expect(happy.pv).toBe(34);
    forcerTour(etat, 'happy');
    expect(tourImpose(etat, 'happy')).toBe(null);
  });

  it("la clé d'Horologium équipée sauve une fois par combat d'un coup fatal", () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_horologium'])], ennemis: [E.bandit] });
    expect(etat.gardien).toEqual({ proprietaire: 'lucy', disponible: true });
    const happy = unite(etat, 'happy');
    happy.pv = 1;
    happy.stats.vitesse = 0; // pas d'esquive
    happy.stats.chance = 0;
    forcerTour(etat, 'bandit');
    const evts = executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'happy' });
    expect(evts.some((e) => e.type === 'horloge' && e.automatique)).toBe(true);
    expect(happy.pv).toBe(1);
    expect(happy.statuts.horloge).toBe(2);
    expect(etat.gardien.disponible).toBe(false);
  });
});

describe('Bora de Prominens', () => {
  it("Enfer de la protubérance : un tour de charge, puis le rayon avec éclaboussures", () => {
    const etat = combat({
      heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy()],
      ennemis: [E.bora],
    });
    forcerTour(etat, 'bora');
    const evts = executerAction(etat, { acteurId: 'bora', actionId: 'enfer_protuberance', cibleId: 'lucy' });
    expect(evts.map((e) => e.type)).toEqual(['action', 'charge']);
    expect(ciblesPossibles(etat, 'happy', 'coup_de_patte')).toContain('bora'); // il reste visible
    forcerTour(etat, 'bora');
    const tir = atterrir(etat, 'bora');
    expect(tir[0].type).toBe('declenchement');
    const lucyDegats = tir.find((e) => e.type === 'degats' && e.cible === 'lucy');
    const eclat = tir.find((e) => e.type === 'degats' && e.cible === 'happy');
    expect(eclat.eclaboussure).toBe(true);
    expect(eclat.montant).toBe(Math.max(1, Math.round(lucyDegats.montant * 0.25)));
  });

  it('Fouet de la protubérance atteint Happy en plein vol', () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy))], ennemis: [E.bora] });
    forcerTour(etat, 'happy');
    executerAction(etat, { acteurId: 'happy', actionId: 'vol', cibleId: 'bora' });
    expect(ciblesPossibles(etat, 'bora', 'tapis_ecarlate')).toEqual([]);
    expect(ciblesPossibles(etat, 'bora', 'fouet_protuberance')).toEqual(['happy']);
  });

  it('essaie le feu sur Natsu une fois ; après, plus de feu sur lui mais son attaque la plus puissante', () => {
    const etat = combat({ heros: [definitionCombat(H.natsu, creerEtatHeros(H.natsu))], ennemis: [E.bora], graine: 9 });
    const vus = new Set();
    for (let i = 0; i < 80; i++) {
      forcerTour(etat, 'bora');
      vus.add(choisirActionIA(etat, 'bora').actionId);
      etat.actifId = null;
    }
    // Il ne sait pas encore que Natsu ne craint pas le feu.
    expect(vus.has('enfer_protuberance')).toBe(true);
    // Une flamme lancée sur Natsu : il l'avale… et Bora l'a vu.
    forcerTour(etat, 'bora');
    executerAction(etat, { acteurId: 'bora', actionId: 'crane_ecarlate', cibleId: 'natsu' });
    expect(resistanceConnue(etat, 'ennemis', 'natsu', 'feu')).toBe(true);
    const apres = new Set();
    for (let i = 0; i < 60; i++) {
      forcerTour(etat, 'bora');
      apres.add(choisirActionIA(etat, 'bora').actionId);
      etat.actifId = null;
    }
    expect([...apres]).toEqual(['tapis_ecarlate']);
    const avecHappy = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy))], ennemis: [E.bora], graine: 9 });
    const bora = unite(avecHappy, 'bora');
    bora.pv = Math.floor(bora.pvMax / 2) - 1;
    const vus2 = new Set();
    for (let i = 0; i < 80; i++) {
      forcerTour(avecHappy, 'bora');
      vus2.add(choisirActionIA(avecHappy, 'bora').actionId);
      avecHappy.actifId = null;
    }
    expect(vus2.has('crane_ecarlate') && vus2.has('douche_ecarlate')).toBe(true);
  });

  it("Natsu malade : on ne peut pas le viser, il ne joue pas, et il ne compte pas pour la défaite", () => {
    const natsu = { ...definitionCombat(H.natsu, creerEtatHeros(H.natsu)), statuts: { malade: 99 } };
    const etat = combat({ heros: [natsu, definitionCombat(H.happy, creerEtatHeros(H.happy))], ennemis: [E.bora] });
    expect(ciblesPossibles(etat, 'bora', 'fouet_protuberance')).toEqual(['happy']);
    forcerTour(etat, 'natsu');
    expect(tourImpose(etat, 'natsu')[0].type).toBe('malade');
    unite(etat, 'happy').pv = 1;
    unite(etat, 'happy').stats.vitesse = 0;
    unite(etat, 'happy').stats.chance = 0;
    forcerTour(etat, 'bora');
    executerAction(etat, { acteurId: 'bora', actionId: 'fouet_protuberance', cibleId: 'happy' });
    expect(etat.issue).toBe('defaite');
  });
});

describe('Éléments', () => {
  it('le faux mage de glace craint le feu ; Happy craint la foudre et résiste un peu plus au feu à chaque niveau', () => {
    expect(E.faux_mage_glace.resistances.feu).toBe(-50);
    expect(E.faux_mage_foudre.resistances.terre).toBe(-50);
    const happy3 = definitionCombat(H.happy, { ...creerEtatHeros(H.happy), niveau: 3 });
    expect(happy3.resistances).toEqual({ foudre: -25, feu: 2 });
    expect(definitionCombat(H.happy, creerEtatHeros(H.happy)).resistances).toEqual({ foudre: -25 });
  });
});
