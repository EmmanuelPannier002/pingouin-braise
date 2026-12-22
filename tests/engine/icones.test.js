import { describe, expect, it } from 'vitest';
import { COTE_PLANCHE, ORDRE_ICONES } from '../../src/engine/icones.js';

describe('Icônes des états', () => {
  it('la planche a 64 cases, toutes différentes', () => {
    expect(ORDRE_ICONES).toHaveLength(COTE_PLANCHE ** 2);
    expect(new Set(ORDRE_ICONES).size).toBe(64);
  });
});
