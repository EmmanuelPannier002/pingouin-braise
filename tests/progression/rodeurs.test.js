import { describe, expect, it } from 'vitest';
import { creerRodeurs, mettreAJourRodeurs, REGLAGES, vaincreRodeur } from '../../src/progression/rodeurs.js';
import { creerHasard } from '../../src/combat/hasard.js';

const hasard = creerHasard(5);
const unPas = (rodeurs, joueurs, maintenant = 0, dt = 0.1) => mettreAJourRodeurs(rodeurs, { dt, maintenant, joueurs, hasard });

describe('Rôdeurs', () => {
  it('se baladent près de chez eux quand personne n\'est là', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    for (let i = 0; i < 300; i++) unPas(r, [{ x: 50, z: 50 }]);
    expect(Math.hypot(r[0].x, r[0].z)).toBeLessThanOrEqual(REGLAGES.balade + 0.01);
  });

  it('foncent sur un joueur proche et le touchent', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    let touche = null;
    for (let i = 0; i < 50 && !touche; i++) touche = unPas(r, [{ x: 4, z: 0 }]);
    expect(touche?.id).toBe('a');
  });

  it("n'importe lequel des joueurs peut être touché (jeu à 2)", () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    let touche = null;
    for (let i = 0; i < 50 && !touche; i++) touche = unPas(r, [{ x: 40, z: 0 }, { x: 0, z: 3 }]);
    expect(touche?.id).toBe('a');
  });

  it('abandonnent la poursuite trop loin de chez eux', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    unPas(r, [{ x: 5, z: 0 }]);
    expect(r[0].poursuit).toBe(true);
    unPas(r, [{ x: REGLAGES.poursuite + 1, z: 0 }]);
    expect(r[0].poursuit).toBe(false);
  });

  it("vaincus, ils reviennent après 2 minutes d'exploration, pas sous le nez du joueur", () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    vaincreRodeur(r, 'a', 10);
    unPas(r, [{ x: 50, z: 0 }], 100);
    expect(r[0].vivant).toBe(false);
    unPas(r, [{ x: 2, z: 0 }], 131);
    expect(r[0].vivant).toBe(false);
    unPas(r, [{ x: 50, z: 0 }], 131);
    expect(r[0].vivant).toBe(true);
  });
});
