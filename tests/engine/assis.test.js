import { describe, expect, it } from 'vitest';
import { asseoirCase } from '../../src/engine/assis.js';

const T = 64;
/** Un bonhomme simple : un bloc plein de la tête (y = 20) aux pieds (y = 59). */
function debout() {
  const d = new Uint8ClampedArray(T * T * 4);
  for (let y = 20; y < 60; y++) for (let x = 26; x < 38; x++) d.set([200, 100, 50, 255], (y * T + x) * 4);
  return d;
}
const plein = (d, x, y) => d[(y * T + x) * 4 + 3] > 0;
const haut = (d) => [...Array(T).keys()].find((y) => plein(d, 32, y));

describe('personnages assis', () => {
  it('le buste descend, et encore un peu en respirant', () => {
    expect(haut(asseoirCase(debout(), T, 'profil', 0))).toBe(24);
    expect(haut(asseoirCase(debout(), T, 'profil', 1))).toBe(25);
  });

  it('de profil, les jambes passent devant (à gauche) et rien ne reste sous le siège', () => {
    const d = asseoirCase(debout(), T, 'profil', 0);
    expect(plein(d, 20, 58)).toBe(true);
    expect(plein(d, 36, 58)).toBe(false);
  });

  it('de dos, le siège remplace les jambes', () => {
    const d = asseoirCase(debout(), T, 'dos', 0);
    expect(plein(d, 32, 45)).toBe(true);
    expect(plein(d, 32, 57)).toBe(false);
  });

  it('la feuille debout reste intacte', () => {
    const source = debout();
    asseoirCase(source, T, 'face', 3);
    expect(source).toEqual(debout());
  });
});
