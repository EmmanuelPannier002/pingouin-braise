import { describe, expect, it } from 'vitest';
import ennemis from '../../content/fairy/ennemis.json';
import esprits from '../../content/fairy/esprits.json';
import heros from '../../content/fairy/heros.json';
import { regardeADroite } from '../../src/worlds/fairy/sprites.js';

describe('Sens des feuilles de combat', () => {
  it.each(ennemis.map((d) => [d.id, d]))("l'ennemi « %s » est dessiné vers la droite", (_, d) => {
    expect(regardeADroite(d)).toBe(true);
  });

  it.each([...heros, ...esprits].map((d) => [d.id, d]))('« %s », dans l’équipe, est dessiné vers la gauche', (_, d) => {
    expect(regardeADroite(d)).toBe(false);
  });

  it('un habitant qui emprunte la feuille d’un ennemi en garde le sens', () => {
    expect(regardeADroite({ id: 'passant', sprite: 'faux_mage' })).toBe(true);
    expect(regardeADroite({ id: 'passant', sprite: 'macao' })).toBe(false);
  });
});
