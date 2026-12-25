import { describe, expect, it } from 'vitest';
import { positionsEnnemis } from '../../src/engine/sceneCombat.js';

const groupe = (...ids) => ids.map((id) => ({ id, taille: id.startsWith('grand') ? 'grand' : 'normal' }));

describe('places des ennemis en combat', () => {
  it('met A devant et B derrière, où que soient les identiques dans le groupe', () => {
    for (const ids of [['a', 'a'], ['a', 'b', 'a'], ['b', 'a', 'a'], ['a', 'a', 'b'], ['a', 'b', 'c', 'a'], ['grand', 'grand'], ['a', 'grand', 'a']]) {
      const pos = positionsEnnemis(groupe(...ids));
      const double = ids.find((id, i) => ids.indexOf(id) !== i);
      const [A, B] = pos.filter((_, i) => ids[i] === double);
      expect(A[1], ids.join()).toBeGreaterThan(B[1]);
    }
  });

  it('ne donne jamais deux fois la même place', () => {
    for (const n of [2, 3, 4, 8]) {
      const pos = positionsEnnemis(groupe(...Array(n).fill('a')));
      expect(new Set(pos.map(String)).size).toBe(n);
    }
  });
});
