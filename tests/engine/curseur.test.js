import { describe, expect, it } from 'vitest';
import { entreeDeDepart, entreeVoisine } from '../../src/engine/curseur.js';

const menu = (...grises) => grises.map((desactive) => ({ desactive }));

describe('curseur des menus de combat', () => {
  it('descend, remonte et tourne en rond', () => {
    const m = menu(false, false, false);
    expect(entreeVoisine(m, 0, 1)).toBe(1);
    expect(entreeVoisine(m, 2, 1)).toBe(0);
    expect(entreeVoisine(m, 0, -1)).toBe(2);
  });

  it('saute les entrées grisées', () => {
    const m = menu(false, true, true, false, true);
    expect(entreeVoisine(m, 0, 1)).toBe(3);
    expect(entreeVoisine(m, 3, 1)).toBe(0);
    expect(entreeVoisine(m, 3, -1)).toBe(0);
  });

  it('reste sur la seule entrée possible, et ne choisit rien si tout est grisé', () => {
    expect(entreeVoisine(menu(true, false), 1, 1)).toBe(1);
    expect(entreeVoisine(menu(true, true), 0, 1)).toBe(-1);
    expect(entreeVoisine([], 0, 1)).toBe(-1);
  });

  it('se souvient de sa place, sauf si elle est devenue grisée', () => {
    expect(entreeDeDepart(menu(false, false), 1)).toBe(1);
    expect(entreeDeDepart(menu(true, false, true), 2)).toBe(1);
    expect(entreeDeDepart(menu(true, false), undefined)).toBe(1);
  });
});
