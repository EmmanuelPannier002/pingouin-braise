import { describe, expect, it } from 'vitest';
import { desequiper, emplacements, equiper } from '../../src/progression/equipement.js';
import { creerEtatHeros, definitionCombat, statsDuHeros } from '../../src/progression/progression.js';
import heros from '../../content/fairy/heros.json';
import equipements from '../../content/fairy/equipements.json';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const EQ = parId(equipements);

describe('Équipement', () => {
  it('3 pins et 2 bracelets ; Lucy a 1 clé d\'or et 1 d\'argent, +1 d\'argent au niveau 3, +1 d\'or au niveau 5', () => {
    expect(emplacements(H.natsu, 1)).toEqual({ pin: 3, bracelet: 2 });
    expect(emplacements(H.lucy, 1)).toEqual({ pin: 3, bracelet: 2, cle_or: 1, cle_argent: 1 });
    for (const n of [3, 4]) expect(emplacements(H.lucy, n)).toMatchObject({ cle_or: 1, cle_argent: 2 });
    expect(emplacements(H.lucy, 5)).toMatchObject({ cle_or: 2, cle_argent: 2 });
  });

  it('équiper ajoute les bonus et retire du sac ; les emplacements sont limités', () => {
    let etat = creerEtatHeros(H.natsu);
    let sac = { pin_force: 4, bracelet_ignifuge: 1 };
    for (let i = 0; i < 3; i++) {
      const r = equiper(H.natsu, etat, sac, EQ.pin_force, EQ);
      expect(r.ok).toBe(true);
      ({ etat, inventaire: sac } = r);
    }
    expect(equiper(H.natsu, etat, sac, EQ.pin_force, EQ).raison).toBe('plein');
    expect(sac.pin_force).toBe(1);
    expect(statsDuHeros(H.natsu, etat, EQ).force).toBe(H.natsu.stats.force + 9);
    const r = desequiper(etat, sac, 'pin_force');
    expect(r.inventaire.pin_force).toBe(2);
    expect(r.etat.equipement).toEqual(['pin_force', 'pin_force']);
  });

  it('les bracelets ajoutent des résistances, les clés ne vont qu\'à Lucy', () => {
    const etat = { ...creerEtatHeros(H.happy), equipement: ['bracelet_isolant'] };
    expect(definitionCombat(H.happy, etat, EQ).resistances).toEqual({});
    expect(equiper(H.natsu, creerEtatHeros(H.natsu), { cle_plue: 1 }, EQ.cle_plue, EQ).raison).toBe('pour');
    // Lucy a déjà Plue : sa place d'argent est prise, Horologium ne rentre pas avant le niveau 3.
    expect(definitionCombat(H.lucy, creerEtatHeros(H.lucy), EQ).actions).toContain('plue');
    expect(equiper(H.lucy, creerEtatHeros(H.lucy), { cle_horologium: 1 }, EQ.cle_horologium, EQ).raison).toBe('plein');
  });

  it("Lucy commence avec les clés d'Aquarius et de Plue", () => {
    expect(creerEtatHeros(H.lucy).equipement).toEqual(['cle_aquarius', 'cle_plue']);
  });
});
