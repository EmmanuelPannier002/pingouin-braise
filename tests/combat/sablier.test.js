import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import ennemis from '../../content/fairy/ennemis.json';
import heros from '../../content/fairy/heros.json';
import { creerCombat, creerHasard, debuterTour, delai, friseAvecSablier, passerTour, SABLIER, unite, vitesseEffective } from '../../src/combat/index.js';
import { creerEtatHeros, definitionCombat, NIVEAU_MAX, statsAuNiveau } from '../../src/progression/progression.js';

const H = Object.fromEntries(heros.map((d) => [d.id, d]));
const E = Object.fromEntries(ennemis.map((d) => [d.id, d]));
const equipe = (niveau, ids = ['natsu', 'happy', 'lucy']) => ids.map((id) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau }));
const combat = (niveau = 5, adversaires = ['ours_blanc', 'faux_mage_terre'], graine = 1, ids) =>
  creerCombat({ heros: equipe(niveau, ids), ennemis: adversaires.map((id) => E[id]), actions, hasard: creerHasard(graine) });

describe('Le sablier', () => {
  it('passe à un rythme fixe, que ni la hâte ni la lenteur ne changent', () => {
    const compter = (statuts) => {
      const c = combat();
      const depart = c.sablier.periode;
      let temps = 0;
      let passages = 0;
      while (passages < 20) {
        Object.assign(unite(c, 'happy').statuts, statuts);
        const avant = c.sablier.attente;
        const u = debuterTour(c);
        temps += avant - c.sablier.attente + c.passages.length * c.sablier.periode;
        passages += c.passages.length;
        passerTour(c, u.id);
      }
      expect(c.sablier.periode).toBe(depart);
      return temps / passages / depart;
    };
    expect(compter({})).toBeCloseTo(1, 0);
    expect(compter({ hate: 9 })).toBeCloseTo(1, 0);
  });

  it('fait perdre 1 à tout le monde en même temps, alliés et ennemis, bonus et malus', () => {
    const c = combat();
    unite(c, 'happy').statuts.levitation = 3;
    unite(c, 'lucy').statuts.plue = 1;
    unite(c, 'ours_blanc').statuts.lenteur = 4;
    let u;
    do {
      u = debuterTour(c);
      if (!c.passages.length) passerTour(c, u.id);
    } while (!c.passages.length);
    expect(c.passages).toEqual([[
      { cible: 'happy', statut: 'levitation', reste: 2 },
      { cible: 'lucy', statut: 'plue', reste: 0 },
      { cible: 'ours_blanc', statut: 'lenteur', reste: 3 },
    ]]);
  });

  it("l'ordre des tours annonce exactement ses passages, même quand un sort de vitesse s'arrête en route", () => {
    for (let graine = 1; graine <= 20; graine++) {
      const c = combat(5, undefined, graine);
      unite(c, 'natsu').statuts.hate = 2;
      unite(c, 'ours_blanc').statuts.lenteur = 1;
      const prevu = friseAvecSablier(c, 12);
      expect(prevu).toContain(SABLIER);
      const vus = [];
      while (vus.filter((x) => x !== SABLIER).length < 12) {
        const u = debuterTour(c);
        vus.push(...c.passages.map(() => SABLIER), u.id);
        // Un tour normal : une action de rang 1.
        passerTour(c, u.id);
        u.attente = delai(u);
      }
      expect(vus).toEqual(prevu);
    }
  });

  it('la Défense s\'arrête au prochain tour du personnage, pas au passage du sablier', () => {
    const c = combat();
    const lucy = unite(c, 'lucy');
    lucy.statuts.defense = 1;
    let passages = 0;
    for (;;) {
      const u = debuterTour(c);
      passages += c.passages.length;
      if (u === lucy) break;
      expect(lucy.statuts.defense).toBe(1);
      passerTour(c, u.id);
      if (passages > 5) throw new Error('Lucy ne joue jamais');
    }
    expect(lucy.statuts.defense).toBe(0);
  });
});

describe('La limite de vitesse', () => {
  it('hors sorts, personne ne joue 3 fois de suite avant qu\'un autre ait joué une fois', () => {
    for (let niveau = 1; niveau <= NIVEAU_MAX; niveau++) {
      for (const adversaires of [['ours_blanc', 'ours_blanc'], ['mini_yeti', 'tigre_sabre'], ['bandit', 'mage_bandit']]) {
        const c = combat(niveau, adversaires, niveau);
        const ordre = friseAvecSablier(c, 80).filter((id) => id !== SABLIER);
        for (const lent of c.unites) {
          let compte = {};
          for (const id of ordre) {
            if (id === lent.id) compte = {};
            else expect((compte[id] = (compte[id] ?? 0) + 1), `niveau ${niveau}, ${id} avant ${lent.id}`).toBeLessThanOrEqual(2);
          }
        }
      }
    }
  });

  it('les sorts de vitesse la dépassent', () => {
    const c = combat(8);
    const happy = unite(c, 'happy');
    const limite = vitesseEffective(happy);
    expect(limite).toBe(2 * E.faux_mage_terre.stats.vitesse);
    happy.statuts.celerite = 2;
    expect(vitesseEffective(happy)).toBeCloseTo(limite * 1.4);
  });

  it('Happy : même vitesse jusqu\'au niveau 3, puis une courbe plus douce', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => statsAuNiveau(H.happy, n).vitesse)).toEqual([20, 22, 24, 25, 27, 28, 29, 30]);
  });
});
