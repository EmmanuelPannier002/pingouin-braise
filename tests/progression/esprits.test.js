import { describe, expect, it } from 'vitest';
import esprits from '../../content/fairy/esprits.json';
import heros from '../../content/fairy/heros.json';
import { avancementEsprit, creerEtatEsprit, gagnerXpEsprit, statsEsprit, xpPourNiveau } from '../../src/progression/esprits.js';
import { statsAuNiveau, XP_NIVEAUX } from '../../src/progression/progression.js';

const LUCY = heros.find((h) => h.id === 'lucy');
const [taureau, aquarius] = ['tonnecorne', 'aquarius'].map((id) => esprits.find((e) => e.id === id));

describe('Niveaux des esprits', () => {
  it("il leur faut 75 % de l'expérience de Lucy", () => {
    for (const s of esprits) for (const n of [2, 3, 4, 5, 6, 7, 8]) expect(xpPourNiveau(s, n)).toBe(XP_NIVEAUX[n - 1] * 0.75);
  });

  it('au même niveau que Lucy : mêmes statistiques, sauf la magie d\'Aquarius ; le taureau est plus fort, plus solide et plus lent', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const lucy = statsAuNiveau(LUCY, n);
      const { magie, ...a } = statsEsprit(aquarius, LUCY, n);
      const { force, pv, defense, vitesse, ...t } = statsEsprit(taureau, LUCY, n);
      expect(magie).toBeGreaterThan(lucy.magie);
      expect(force).toBeGreaterThan(lucy.force);
      expect({ ...a, magie: lucy.magie }).toEqual(lucy);
      expect(pv).toBeGreaterThan(lucy.pv);
      expect(defense).toBeGreaterThan(lucy.defense);
      expect(vitesse).toBeLessThan(lucy.vitesse);
      expect({ ...t, force: lucy.force, pv: lucy.pv, defense: lucy.defense, vitesse: lucy.vitesse }).toEqual(lucy);
    }
  });

  it('ne dépasse jamais Lucy : sa barre se remplit, attend, et il monte en même temps qu\'elle', () => {
    const r = gagnerXpEsprit(taureau, LUCY, creerEtatEsprit(), 5000, 1);
    expect(r).toEqual({ etat: { niveau: 1, xp: xpPourNiveau(taureau, 2) }, montees: [] });
    expect(avancementEsprit(taureau, r.etat, 1)).toEqual({ restant: 0, part: 1, bloque: true });
    const suite = gagnerXpEsprit(taureau, LUCY, r.etat, 0, 2);
    expect(suite.etat.niveau).toBe(2);
    expect(suite.montees[0].gains.pv).toBe(16);
  });

  it('le taureau apprend Meuh love au niveau 4, et tout s\'arrête au niveau 8', () => {
    const { etat, montees } = gagnerXpEsprit(taureau, LUCY, creerEtatEsprit(), 99999, 8);
    expect(etat).toEqual({ niveau: 8, xp: xpPourNiveau(taureau, 8) });
    expect(montees.map((m) => m.nouvellesActions)).toEqual([[], [], ['meuh_love'], [], [], [], []]);
  });
});
