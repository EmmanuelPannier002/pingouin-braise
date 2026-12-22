import { describe, expect, it } from 'vitest';
import { grilleIcone, NOMS_ICONES } from '../../src/engine/icones.js';
import { ELEMENTS } from '../../src/engine/libelles.js';
import { emplacements } from '../../src/progression/equipement.js';
import heros from '../../content/fairy/heros.json';

describe('Icônes', () => {
  it('chaque élément et chaque emplacement a la sienne, en 12 × 12', () => {
    const attendues = [...Object.keys(ELEMENTS), ...heros.flatMap((h) => Object.keys(emplacements(h, 5)))];
    expect(NOMS_ICONES).toEqual(expect.arrayContaining(attendues));
    for (const nom of NOMS_ICONES) expect(grilleIcone(nom).map((l) => l.length), nom).toEqual(Array(12).fill(12));
  });
});
