import { describe, expect, it } from 'vitest';
import { chargerDonnees, derniereAuberge, nouvellesDonnees, partie, seReposer, subirGameOver } from '../../src/worlds/fairy/partie.js';

const textes = { repose: 'Reposés ({prix})', pasAssez: 'Pas assez ({prix})', enForme: 'En forme' };

describe('Partie : auberge et game over', () => {
  it("dormir à l'auberge retient le lieu (on y reprendra la partie)", () => {
    chargerDonnees(nouvellesDonnees());
    expect(derniereAuberge()).toBeNull();
    partie.heros.natsu = { ...partie.heros.natsu, pv: 1 };
    expect(seReposer(100, textes, 'hargeon').ok).toBe(true);
    expect(derniereAuberge()).toBe('hargeon');
  });

  it('game over : -10 % des joyaux, équipe soignée', () => {
    chargerDonnees(nouvellesDonnees());
    partie.guilde = { ...partie.guilde, joyaux: 1234 };
    const pvMax = partie.heros.natsu.pv;
    partie.heros.natsu = { ...partie.heros.natsu, pv: 0 };
    expect(subirGameOver()).toBe(123);
    expect(partie.guilde.joyaux).toBe(1111);
    expect(partie.heros.natsu.pv).toBe(pvMax);
  });
});
