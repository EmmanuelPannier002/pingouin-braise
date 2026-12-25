import { describe, expect, it } from 'vitest';
import { desequiper, emplacements, equiper, rangerEnTrop } from '../../src/progression/equipement.js';
import { creerEtatHeros, definitionCombat, statsDuHeros } from '../../src/progression/progression.js';
import heros from '../../content/fairy/heros.json';
import equipements from '../../content/fairy/equipements.json';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const EQ = parId(equipements);

describe('Équipement', () => {
  it('chaque héros a ses propres emplacements', () => {
    expect(emplacements(H.happy, 5)).toEqual({ pin: 3, baluchon: 1, foulard: 1 });
    expect(emplacements(H.mauvefeu, 2)).toEqual({ pin: 3, bracelet: 1, cigarette: 1 });
    expect(emplacements(H.grey, 1)).toEqual({ pin: 3, bracelet: 2 });
    const essai = (id, objet) => equiper(H[id], { ...creerEtatHeros(H[id]), equipement: [] }, { [objet]: 1 }, EQ[objet], EQ);
    expect(essai('lucy', 'fouet_tresse').ok).toBe(true);
    expect(essai('mauvefeu', 'cigarette_macao').ok).toBe(true);
    for (const [id, objet] of [['natsu', 'fouet_tresse'], ['lucy', 'cigarette_macao'], ['happy', 'bracelet_pierre'], ['lucy', 'bracelet_pierre']]) {
      expect(essai(id, objet).raison).toBe('pour');
    }
  });

  it("ce qui ne rentre plus retourne dans le sac, sans rien perdre", () => {
    const etat = { ...creerEtatHeros(H.mauvefeu), equipement: ['bracelet_pierre', 'pin_force', 'bracelet_pierre', 'inconnu'] };
    const r = rangerEnTrop(H.mauvefeu, etat, { bracelet_pierre: 1 }, EQ);
    expect(r.etat.equipement).toEqual(['bracelet_pierre', 'pin_force', 'inconnu']);
    expect(r.inventaire).toEqual({ bracelet_pierre: 2 });
  });

  it('Natsu : 3 pins et 2 bracelets ; Lucy a un fouet, 1 clé d\'or et 1 d\'argent, +1 d\'argent au niveau 3, +1 d\'or au niveau 5', () => {
    expect(emplacements(H.natsu, 1)).toEqual({ pin: 3, bracelet: 2 });
    expect(emplacements(H.lucy, 1)).toEqual({ pin: 3, fouet: 1, cle_or: 1, cle_argent: 1 });
    for (const n of [3, 4]) expect(emplacements(H.lucy, n)).toMatchObject({ cle_or: 1, cle_argent: 2 });
    expect(emplacements(H.lucy, 5)).toMatchObject({ cle_or: 2, cle_argent: 2 });
  });

  it('équiper ajoute les bonus et retire du sac ; les emplacements sont limités', () => {
    let etat = creerEtatHeros(H.natsu);
    let sac = { pin_force: 2, pin_garde: 1, pin_mana: 1, pin_eclair: 1 };
    for (const id of ['pin_force', 'pin_garde', 'pin_mana']) {
      const r = equiper(H.natsu, etat, sac, EQ[id], EQ);
      expect(r.ok).toBe(true);
      ({ etat, inventaire: sac } = r);
    }
    expect(equiper(H.natsu, etat, sac, EQ.pin_eclair, EQ).raison).toBe('plein');
    expect(sac.pin_force).toBe(1);
    expect(statsDuHeros(H.natsu, etat, EQ).force).toBe(H.natsu.stats.force + 3);
    const r = desequiper(etat, sac, 'pin_force');
    expect(r.inventaire.pin_force).toBe(2);
    expect(r.etat.equipement).toEqual(['pin_garde', 'pin_mana']);
  });

  it('jamais deux fois le même pin sur un héros, mais un pin « plus » va avec le pin normal, et les bracelets se doublent', () => {
    const plus = { ...EQ.pin_mana, id: 'pin_mana_plus' };
    const catalogue = { ...EQ, pin_mana_plus: plus };
    const etat = { ...creerEtatHeros(H.natsu), equipement: ['pin_mana', 'bracelet_pierre'] };
    const sac = { pin_mana: 1, pin_mana_plus: 1, bracelet_pierre: 1 };
    const refus = equiper(H.natsu, etat, sac, EQ.pin_mana, catalogue);
    expect(refus).toMatchObject({ ok: false, raison: 'double', inventaire: sac });
    expect(equiper(H.natsu, etat, sac, plus, catalogue).ok).toBe(true);
    expect(equiper(H.natsu, etat, sac, EQ.bracelet_pierre, catalogue).ok).toBe(true);
  });

  it("ancienne partie : les pins en double et les 4e et 5e pins de Happy retournent dans le sac, sans rien perdre", () => {
    const porte = ['pin_endurance', 'pin_endurance', 'pin_force', 'pin_eclair', 'pin_mana'];
    const r = rangerEnTrop(H.happy, { ...creerEtatHeros(H.happy), equipement: porte }, { pin_mana: 1 }, EQ);
    expect(r.etat.equipement).toEqual(['pin_endurance', 'pin_force', 'pin_eclair']);
    expect(r.inventaire).toEqual({ pin_mana: 2, pin_endurance: 1 });
  });

  it('les bracelets ajoutent des résistances, les clés ne vont qu\'à Lucy', () => {
    const etat = { ...creerEtatHeros(H.natsu), equipement: ['bracelet_isolant'] };
    expect(definitionCombat(H.natsu, etat, EQ).resistances).toEqual({ feu: 150, foudre: 25 });
    expect(equiper(H.natsu, creerEtatHeros(H.natsu), { cle_plue: 1 }, EQ.cle_plue, EQ).raison).toBe('pour');
    // Lucy a déjà Plue : sa place d'argent est prise, Horologium ne rentre pas avant le niveau 3.
    expect(definitionCombat(H.lucy, creerEtatHeros(H.lucy), EQ).actions).toContain('plue');
    expect(equiper(H.lucy, creerEtatHeros(H.lucy), { cle_horologium: 1 }, EQ.cle_horologium, EQ).raison).toBe('plein');
  });

  it("Lucy commence avec les clés d'Aquarius et de Plue, et un vieux fouet", () => {
    expect(creerEtatHeros(H.lucy).equipement).toEqual(['cle_aquarius', 'cle_plue', 'fouet_use']);
  });
});
