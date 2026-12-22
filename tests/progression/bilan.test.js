import { describe, expect, it } from 'vitest';
import { etapesXp, etatXp, gainsApres } from '../../src/progression/bilan.js';
import heros from '../../content/fairy/heros.json';
import { avancementXp, creerEtatHeros, gagnerXp, NIVEAU_MAX } from '../../src/progression/progression.js';

describe("barre d'expérience de l'écran de victoire", () => {
  it('avance dans le même niveau', () => {
    const etapes = etapesXp({ niveau: 2, part: 0.2 }, { niveau: 2, part: 0.6 });
    expect(etatXp(etapes, 0)).toEqual({ niveau: 2, part: 0.2 });
    expect(etatXp(etapes, 0.5).part).toBeCloseTo(0.4);
    expect(etatXp(etapes, 1)).toEqual({ niveau: 2, part: 0.6 });
  });

  it('se remplit, puis repart de zéro à chaque niveau gagné', () => {
    const etapes = etapesXp({ niveau: 1, part: 0.5 }, { niveau: 3, part: 0.5 });
    expect(etapes.map((e) => e.niveau)).toEqual([1, 2, 3]);
    expect(etatXp(etapes, 0.2)).toMatchObject({ niveau: 1 });
    expect(etatXp(etapes, 0.5)).toEqual({ niveau: 2, part: 0.5 });
    expect(etatXp(etapes, 1)).toEqual({ niveau: 3, part: 0.5 });
  });

  it("ne bouge pas sans expérience, et affiche le niveau gagné même s'il ne reste rien à remplir", () => {
    expect(etatXp(etapesXp({ niveau: 2, part: 0.3 }, { niveau: 2, part: 0.3 }), 0.5)).toEqual({ niveau: 2, part: 0.3 });
    // Un esprit dont la barre était déjà pleine, et qui attendait son maître.
    expect(etatXp(etapesXp({ niveau: 1, part: 1 }, { niveau: 2, part: 0 }), 0.5)).toEqual({ niveau: 2, part: 0 });
  });

  it('additionne les gains des niveaux pas encore montrés', () => {
    const montees = [{ niveau: 2, gains: { force: 1, pv: 10 } }, { niveau: 3, gains: { force: 2 } }];
    expect(gainsApres(montees, 1)).toEqual({ force: 3, pv: 10 });
    expect(gainsApres(montees, 2)).toEqual({ force: 2 });
    expect(gainsApres(montees, 3)).toEqual({});
  });
});

describe('Niveaux sans compétence (6 à 8)', () => {
  it('la barre traverse les niveaux et reste pleine au niveau maximum', () => {
    const natsu = heros.find((h) => h.id === 'natsu');
    const { etat, montees } = gagnerXp(natsu, { ...creerEtatHeros(natsu), niveau: 5, xp: 9900 }, 99999);
    expect(etat.niveau).toBe(NIVEAU_MAX);
    expect(montees.map((m) => m.niveau)).toEqual([6, 7, 8]);
    expect(montees.every((m) => m.nouvellesActions.length === 0 && m.gains.pv > 0)).toBe(true);
    const etapes = etapesXp({ niveau: 5, part: 0.9 }, { niveau: 8, part: avancementXp(etat).part });
    expect(etatXp(etapes, 1)).toEqual({ niveau: 8, part: 1 });
  });
});
