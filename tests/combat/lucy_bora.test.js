import { describe, expect, it } from 'vitest';
import {
  resistanceConnue,
  atterrir,
  aUneActionEnAttente,
  calculerDegats,
  choisirActionIA,
  actionsDisponibles,
  ciblesObjet,
  ciblesPossibles,
  creerCombat,
  creerHasard,
  debuterTour,
  effetsActifs,
  executerAction,
  frise,
  passerSablier,
  passerTour,
  pmDuCoup,
  predireTours,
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

  it('au niveau 1, son attaque normale fait environ 8 dégâts aux ennemis courants', () => {
    const etat = combat({ heros: [lucy()], ennemis: [E.bandit, E.bandit_costaud, E.faux_mage_feu] });
    for (const cible of etat.unites.filter((u) => u.camp !== 'heros')) {
      // Hasard à 0,5 : dégâts moyens, sans coup critique.
      const { montant } = calculerDegats(unite(etat, 'lucy'), cible, actions.coup_de_fouet.effet, () => 0.5);
      expect(montant).toBeGreaterThanOrEqual(8);
      expect(montant).toBeLessThanOrEqual(9);
    }
  });

  it('Lucy reste la plus lente de son équipe, mais joue presque aussi souvent que Bora au port', () => {
    for (const niveau of [1, 3, 5]) {
      const equipe = ['natsu', 'happy', 'lucy'].map((id) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau }, EQ));
      const [natsu, happy, l] = equipe.map((d) => d.stats.vitesse);
      expect(l).toBeLessThan(Math.min(natsu, happy));
      const etat = combat({ heros: equipe, ennemis: [E.faux_mage_glace, E.bora_furieux, E.faux_mage_foudre] });
      const ordre = predireTours(etat.unites, 200);
      const tours = (id) => ordre.filter((x) => x === id).length;
      expect(tours('lucy')).toBeGreaterThanOrEqual(tours('bora_furieux') * 0.85);
    }
  });

  it('Aquarius frappe tout le monde, Lucy et ses alliés compris', () => {
    const etat = combat({ heros: [definitionCombat(H.natsu, creerEtatHeros(H.natsu)), lucy()], ennemis: [E.bandit, E.bandit] });
    forcerTour(etat, 'lucy');
    const evts = executerAction(etat, { acteurId: 'lucy', actionId: 'aquarius' });
    const touches = evts.filter((e) => e.type === 'degats').map((e) => e.cible);
    expect(touches.sort()).toEqual(['bandit_1', 'bandit_2', 'lucy', 'natsu'].sort());
    // 50 PM dépensés (sur ses PM de départ), puis un peu de PM rendus par les dégâts qu'elle a reçus (5 %).
    const recus = evts.find((e) => e.type === 'degats' && e.cible === 'lucy');
    expect(unite(etat, 'lucy').pm).toBe(H.lucy.stats.pm - 50 + (recus.pm ?? 0));
  });

  it('un héros qui prend des dégâts récupère des PM selon la part de vie perdue (pas les ennemis)', () => {
    const etat = combat({ heros: [definitionCombat(H.natsu, creerEtatHeros(H.natsu))], ennemis: [E.bandit] });
    const natsu = unite(etat, 'natsu');
    natsu.pm = 0;
    natsu.stats.chance = 0;
    natsu.stats.vitesse = 0;
    forcerTour(etat, 'bandit');
    const evts = executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'natsu' });
    const coup = evts.find((e) => e.type === 'degats' && e.cible === 'natsu');
    expect(natsu.pm).toBe(Math.max(1, Math.round(natsu.pmMax * (coup.montant / natsu.pvMax) * 0.25)));
    expect(coup.pm ?? 0).toBe(natsu.pm);
    const bandit = unite(etat, 'bandit');
    const pmBandit = bandit.pm;
    forcerTour(etat, 'natsu');
    executerAction(etat, { acteurId: 'natsu', actionId: 'coup_de_poing', cibleId: 'bandit' });
    expect(bandit.pm).toBe(pmBandit);
  });

  it('perdre 20 % de sa vie rend 5 % du mana total, au moins 1 PM par coup, sans dépasser la jauge', () => {
    expect(pmDuCoup({ pvMax: 100, pmMax: 100, pm: 0 }, 20)).toBe(5);
    expect(pmDuCoup({ pvMax: 116, pmMax: 111, pm: 0 }, 23)).toBe(6);
    expect(pmDuCoup({ pvMax: 200, pmMax: 40, pm: 0 }, 2)).toBe(1);
    expect(pmDuCoup({ pvMax: 100, pmMax: 100, pm: 98 }, 50)).toBe(2);
    expect(pmDuCoup({ pvMax: 100, pmMax: 100, pm: 100 }, 50)).toBe(0);
    expect(pmDuCoup({ pvMax: 100, pmMax: 0, pm: 0 }, 50)).toBe(0);
    expect(pmDuCoup({ pvMax: 100, pmMax: 100, pm: 0 }, 0)).toBe(0);
  });

  it('Plue donne +25 de résistance à tous les éléments pendant 3 passages du sablier', () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_plue'])], ennemis: [E.bandit] });
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'plue' });
    const happy = unite(etat, 'happy');
    expect(resistance(happy, 'foudre')).toBe(-25 + 25);
    expect(resistance(happy, 'eau')).toBe(25);
    for (let i = 0; i < 3; i++) passerSablier(etat.unites);
    expect(resistance(happy, 'eau')).toBe(0);
  });

  it("les effets actifs donnent leur valeur et les passages restants du sablier, jusqu'à leur fin", () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_plue'])], ennemis: [E.bandit] });
    const happy = unite(etat, 'happy');
    expect(effetsActifs(happy)).toEqual([]);
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'plue' });
    for (const sabliers of [3, 2, 1]) {
      expect(effetsActifs(happy)).toEqual([{ statut: 'plue', valeur: 25, sabliers }]);
      passerSablier(etat.unites);
    }
    expect(effetsActifs(happy)).toEqual([]);
    // Le mal des transports dure tout le combat : pas de compte à rebours.
    happy.statuts.malade = 99;
    expect(effetsActifs(happy)).toEqual([{ statut: 'malade' }]);
    happy.pv = 0;
    expect(effetsActifs(happy)).toEqual([]);
  });

  it('réinvoquer Plue remet le compteur à 3, sans cumuler ni la durée ni la résistance', () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_plue'])], ennemis: [E.bandit] });
    const happy = unite(etat, 'happy');
    const invoquer = () => {
      unite(etat, 'lucy').pm = 99;
      forcerTour(etat, 'lucy');
      executerAction(etat, { acteurId: 'lucy', actionId: 'plue' });
    };
    const pleine = [{ statut: 'plue', valeur: 25, sabliers: 3 }];
    invoquer();
    invoquer();
    expect(effetsActifs(happy)).toEqual(pleine);
    passerSablier(etat.unites);
    passerSablier(etat.unites);
    expect(effetsActifs(happy)[0].sabliers).toBe(1);
    invoquer();
    expect(effetsActifs(happy)).toEqual(pleine);
    expect(resistance(happy, 'eau')).toBe(25);
  });

  it("Horologium : 1 tour à l'abri, ni blessé ni soigné, +20 % des PV", () => {
    const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy(['cle_horologium'])], ennemis: [E.bandit] });
    const happy = unite(etat, 'happy');
    happy.pv = 20;
    happy.pm = 30;
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'horologium', cibleId: 'happy' });
    expect(happy.statuts.horloge).toBe(1);
    expect(ciblesObjet(etat, 'lucy')).not.toContain('happy');
    // Le bandit ne peut même pas viser Happy.
    forcerTour(etat, 'bandit');
    expect(ciblesPossibles(etat, 'bandit', 'attaque')).toEqual(['lucy']);
    expect(() => executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'happy' })).toThrow();
    executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'lucy' });
    expect(happy.pv).toBe(20);
    // Son tour est sauté, avec un soin.
    forcerTour(etat, 'happy');
    const t1 = tourImpose(etat, 'happy');
    expect(t1[0].type).toBe('tour_horloge');
    expect(t1.some((e) => e.type === 'liberation')).toBe(true);
    expect(happy.pv).toBe(20 + Math.round(happy.pvMax * 0.2));
    expect(happy.pm).toBe(30 + Math.round(happy.pmMax * 0.1));
    // Horlogium ne rend jamais plus de magie à Lucy qu'il ne lui en coûte.
    expect(unite(etat, 'lucy').pmMax * 0.1).toBeLessThan(actions.horologium.cout);
    // Une invocation normale n'use pas le sauvetage, et on peut recommencer.
    expect(etat.gardien.disponible).toBe(true);
    expect(actionsDisponibles(etat, 'lucy').find((a) => a.id === 'horologium').utilisable).toBe(true);
    forcerTour(etat, 'happy');
    expect(tourImpose(etat, 'happy')).toBe(null);
  });

  it("Lucy seule dans l'horloge : l'ennemi la frappe pour rien, sans bloquer le combat", () => {
    const etat = combat({ heros: [lucy(['cle_horologium'])], ennemis: [E.bandit] });
    const l = unite(etat, 'lucy');
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'horologium', cibleId: 'lucy' });
    forcerTour(etat, 'bandit');
    expect(choisirActionIA(etat, 'bandit').actionId).toBe(null);
    const evts = passerTour(etat, 'bandit');
    expect(evts).toEqual([{ type: 'passe', acteur: 'bandit', vise: 'lucy' }, { type: 'insensible', cible: 'lucy' }]);
    expect(l.pv).toBe(l.pvMax);
    expect(etat.issue).toBe(null);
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
    // 20 % des PV à chacun des deux tours sautés.
    for (const pv of [1, 2].map((k) => 1 + k * Math.round(happy.pvMax * 0.2))) {
      forcerTour(etat, 'happy');
      expect(tourImpose(etat, 'happy')).not.toBe(null);
      expect(happy.pv).toBe(pv);
    }
    // Horologium ne revient plus : ni invocation, ni 2e sauvetage.
    forcerTour(etat, 'lucy');
    expect(actionsDisponibles(etat, 'lucy').find((a) => a.id === 'horologium')).toMatchObject({ utilisable: false, epuisee: true });
    expect(() => executerAction(etat, { acteurId: 'lucy', actionId: 'horologium', cibleId: 'happy' })).toThrow();
    happy.pv = 1;
    forcerTour(etat, 'bandit');
    executerAction(etat, { acteurId: 'bandit', actionId: 'attaque', cibleId: 'happy' });
    expect(happy.pv).toBe(0);
  });

  it("sauvée au milieu de Marteler, Lucy ne reçoit plus aucun coup ; une attaque déjà lancée sur elle se perd", () => {
    for (let graine = 1; graine <= 40; graine++) {
      const etat = creerCombat({ heros: [lucy(['cle_horologium'])], ennemis: [E.colosse_furieux], actions, hasard: creerHasard(graine) });
      const cible = unite(etat, 'lucy');
      cible.pv = 1;
      cible.stats.chance = 0;
      forcerTour(etat, 'colosse_furieux');
      const evts = executerAction(etat, { acteurId: 'colosse_furieux', actionId: 'marteler', cibleId: 'lucy' });
      const sauvee = evts.findIndex((e) => e.type === 'horloge');
      if (sauvee < 0) continue; // trois esquives
      expect(evts.slice(sauvee + 1).filter((e) => e.cible === 'lucy')).toEqual([]);
      expect(ciblesPossibles(etat, 'colosse_furieux', 'souffle_givre')).toEqual([]);
      const colosse = unite(etat, 'colosse_furieux');
      colosse.charge = { actionId: 'poing_avalanche', cibleId: 'lucy' };
      forcerTour(etat, 'colosse_furieux');
      expect(atterrir(etat, 'colosse_furieux')[0].cibles).toEqual([]);
      expect(cible.pv).toBe(1);
    }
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

  it("Enfer de la protubérance : environ 60 PV à Lucy avec Plue, jamais mortel d'un coup, même au pire", () => {
    // Bora du bateau contre Lucy niveau 1 ; Bora furieux du port contre Lucy niveaux 1 à 4.
    for (const [bora, actionId, niveau] of [
      [E.bora, 'enfer_protuberance', 1],
      ...[1, 2, 3, 4].map((n) => [E.bora_furieux, 'enfer_protuberance_furieux', n]),
    ]) {
      const etat = combat({ heros: [definitionCombat(H.lucy, { ...creerEtatHeros(H.lucy), niveau, pv: 999 })], ennemis: [bora] });
      const l = unite(etat, 'lucy');
      const b = unite(etat, bora.id);
      b.stats.chance = 9999; // un coup critique, s'il était possible
      const degats = (plue, defense, h) => {
        Object.assign(l.statuts, { plue, defense });
        const r = calculerDegats(b, l, actions[actionId].effet.puis, () => h);
        expect(r.critique).toBe(false);
        return r.montant;
      };
      expect(degats(3, 0, 0.49)).toBeGreaterThanOrEqual(56);
      expect(degats(3, 0, 0.49)).toBeLessThanOrEqual(64);
      expect(degats(3, 0, 1)).toBeLessThan(l.pvMax - 10);
      // Se défendre en plus divise encore par deux ; sans aucune protection, l'attaque reste redoutable.
      expect(degats(3, 1, 0.49)).toBeLessThanOrEqual(32);
      expect(degats(0, 0, 0.49)).toBeGreaterThanOrEqual(75);
    }
  });

  it("Enfer de la protubérance : Happy en vol n'est pas touché, ni comme cible ni par les éclaboussures", () => {
    for (const bora of [E.bora, E.bora_furieux]) {
      for (const vise of ['happy', 'lucy']) {
        const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy()], ennemis: [bora] });
        forcerTour(etat, bora.id);
        executerAction(etat, { acteurId: bora.id, actionId: bora.actions.find((x) => actions[x].effet.type === 'charge'), cibleId: vise });
        forcerTour(etat, 'happy');
        executerAction(etat, { acteurId: 'happy', actionId: 'vol', cibleId: bora.id });
        const { pv } = unite(etat, 'happy');
        forcerTour(etat, bora.id);
        const tir = atterrir(etat, bora.id);
        expect(tir.some((e) => e.type === 'degats' && e.cible === 'happy')).toBe(false);
        expect(tir.some((e) => e.type === 'degats' && e.cible === 'lucy')).toBe(true); // il vise alors quelqu'un d'autre
        expect(unite(etat, 'happy')).toMatchObject({ pv, envol: { actionId: 'vol' } });
      }
    }
  });

  it("une charge est toujours suivie de l'attaque, même si la cible visée est tombée entre-temps", () => {
    for (const bora of [E.bora, E.bora_furieux]) {
      const enfer = bora.actions.find((a) => actions[a].effet.type === 'charge');
      const etat = combat({ heros: [definitionCombat(H.happy, creerEtatHeros(H.happy)), lucy()], ennemis: [bora] });
      forcerTour(etat, bora.id);
      executerAction(etat, { acteurId: bora.id, actionId: enfer, cibleId: 'lucy' });
      unite(etat, 'lucy').pv = 0;
      forcerTour(etat, bora.id);
      expect(aUneActionEnAttente(unite(etat, bora.id))).toBe(true);
      expect(atterrir(etat, bora.id)[0]).toMatchObject({ type: 'declenchement', action: enfer, cibles: ['happy'] });
      expect(aUneActionEnAttente(unite(etat, bora.id))).toBe(false);
    }
  });

  it('au port, Bora joue un peu plus vite quand ses deux faux mages sont tombés, et la frise suit', () => {
    const etat = combat({
      heros: [definitionCombat(H.natsu, creerEtatHeros(H.natsu)), lucy()],
      ennemis: [E.bora_furieux, E.faux_mage_glace, E.faux_mage_terre],
    });
    const b = unite(etat, 'bora_furieux');
    expect(b.pvMax).toBe(350);
    const tomber = (id) => {
      const mage = unite(etat, id);
      mage.pv = 1;
      mage.stats.vitesse = 0;
      mage.stats.chance = 0;
      forcerTour(etat, 'natsu');
      return executerAction(etat, { acteurId: 'natsu', actionId: 'coup_de_poing', cibleId: id });
    };
    // Rejoue le même coup si le mage l'a esquivé.
    const abattre = (id) => {
      let evts;
      do evts = tomber(id);
      while (unite(etat, id).pv > 0);
      return evts;
    };
    expect(abattre('faux_mage_glace').some((e) => e.type === 'acceleration')).toBe(false);
    expect(b.stats.vitesse).toBe(12);
    const evts = abattre('faux_mage_terre');
    expect(evts).toContainEqual({ type: 'acceleration', cible: 'bora_furieux' });
    expect(b.stats.vitesse).toBe(14);
    expect(b.attente).toBeCloseTo(9999 * (12 / 14)); // il avance tout de suite sur la frise
    // Une seule fois.
    forcerTour(etat, 'lucy');
    executerAction(etat, { acteurId: 'lucy', actionId: 'defense' });
    expect(b.stats.vitesse).toBe(14);
  });

  it('Douche écarlate se sent sur Lucy et Happy, sans dépasser le Crâne écarlate', () => {
    for (const [bora, niveau] of [[E.bora, 1], [E.bora, 3], [E.bora_furieux, 3], [E.bora_furieux, 5]]) {
      const etat = combat({ heros: ['happy', 'lucy'].map((id) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau, pv: 999 }, EQ)), ennemis: [bora] });
      for (const id of ['happy', 'lucy']) {
        const cible = unite(etat, id);
        const degats = (action) => calculerDegats(unite(etat, bora.id), cible, actions[action].effet, () => 0.5).montant;
        expect(degats('douche_ecarlate')).toBeGreaterThanOrEqual(cible.pvMax * 0.09);
        expect(degats('douche_ecarlate')).toBeLessThan(degats('crane_ecarlate') * 0.7);
      }
    }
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

describe('Bora au port : attaques variées et furie sous 35 % de ses PV', () => {
  const equipe = () => ['natsu', 'happy', 'lucy'].map((id) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau: 4, pv: 999 }, EQ));
  const port = (graine = 1) => creerCombat({ heros: equipe(), ennemis: [E.bora_furieux], actions, hasard: creerHasard(graine) });

  it('à 100 % de ses PV il a toutes ses attaques, et Tapis écarlate reste minoritaire même sur Natsu', () => {
    const etat = port();
    etat.connaissances.ennemis.natsu = ['feu'];
    const compte = {};
    for (let i = 0; i < 600; i++) {
      const { actionId } = choisirActionIA(etat, 'bora_furieux');
      compte[actionId] = (compte[actionId] ?? 0) + 1;
    }
    expect(Object.keys(compte).sort()).toEqual([...E.bora_furieux.actions].sort());
    expect(compte.tapis_ecarlate).toBeLessThan(600 * 0.15);
  });

  it('au bateau et au port, avoir vu Happy résister un peu au feu ne le fait pas revenir au Tapis écarlate', () => {
    for (const bora of [E.bora, E.bora_furieux]) {
      const happy = definitionCombat(H.happy, { ...creerEtatHeros(H.happy), niveau: 3, pv: 999 });
      const etat = creerCombat({ heros: [{ ...happy, stats: { ...happy.stats, vitesse: 0, chance: 0 } }], ennemis: [bora], actions, hasard: creerHasard(5) });
      forcerTour(etat, bora.id);
      executerAction(etat, { acteurId: bora.id, actionId: 'crane_ecarlate', cibleId: 'happy' });
      expect(resistanceConnue(etat, 'ennemis', 'happy', 'feu')).toBe(false);
      forcerTour(etat, bora.id);
      let tapis = 0;
      for (let i = 0; i < 600; i++) if (choisirActionIA(etat, bora.id).actionId === 'tapis_ecarlate') tapis += 1;
      expect(tapis).toBeLessThan(600 * 0.27);
    }
  });

  it('en furie, pas deux Crânes écarlates dans le même tour', () => {
    const etat = port();
    const b = unite(etat, 'bora_furieux');
    b.pv = 100;
    const choix = () => new Set(Array.from({ length: 100 }, () => choisirActionIA(etat, b.id).actionId));
    forcerTour(etat, b.id);
    expect(choix()).toContain('crane_ecarlate');
    executerAction(etat, { acteurId: b.id, actionId: 'crane_ecarlate', cibleId: 'lucy' });
    expect(debuterTour(etat).id).toBe(b.id);
    expect(choix()).not.toContain('crane_ecarlate');
    executerAction(etat, { acteurId: b.id, actionId: 'fouet_protuberance', cibleId: 'happy' });
    forcerTour(etat, b.id);
    expect(choix()).toContain('crane_ecarlate');
  });

  it('sous 35 % de ses PV, deux actions de suite, annoncées sur la frise ; au-dessus, une seule', () => {
    const etat = port();
    const b = unite(etat, 'bora_furieux');
    const jouer = () => executerAction(etat, { acteurId: b.id, actionId: 'fouet_protuberance', cibleId: 'natsu' });
    b.pv = Math.ceil(b.pvMax * 0.35);
    forcerTour(etat, b.id);
    expect(jouer().some((e) => e.type === 'rejoue')).toBe(false);
    b.pv = Math.ceil(b.pvMax * 0.35) - 1;
    forcerTour(etat, b.id);
    const ordre = frise(etat, 4);
    expect(ordre).toHaveLength(4);
    expect(ordre.slice(0, 2)).toEqual([b.id, b.id]);
    expect(jouer().some((e) => e.type === 'rejoue')).toBe(true);
    expect(debuterTour(etat).id).toBe(b.id);
    expect(jouer().some((e) => e.type === 'rejoue')).toBe(false);
    expect(b.rejoue).toBe(false);
  });

  it("enragé, il ne s'envole ni ne se concentre à sa première action, ni juste après avoir atterri", () => {
    const etat = port(3);
    const b = unite(etat, 'bora_furieux');
    b.pv = 50;
    forcerTour(etat, b.id);
    const differee = (id) => Boolean(actions[id].effet.puis);
    for (let i = 0; i < 100; i++) expect(differee(choisirActionIA(etat, b.id).actionId)).toBe(false);
    executerAction(etat, { acteurId: b.id, actionId: 'fouet_protuberance', cibleId: 'natsu' });
    debuterTour(etat);
    executerAction(etat, { acteurId: b.id, actionId: 'tapis_ecarlate', cibleId: 'natsu' });
    forcerTour(etat, b.id);
    expect(atterrir(etat, b.id).some((e) => e.type === 'rejoue')).toBe(true);
    expect(debuterTour(etat).id).toBe(b.id);
    for (let i = 0; i < 100; i++) expect(differee(choisirActionIA(etat, b.id).actionId)).toBe(false);
  });
});
