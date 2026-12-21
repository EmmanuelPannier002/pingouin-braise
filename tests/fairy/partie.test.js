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

  it("parler à l'aubergiste suffit pour y revenir, même en pleine forme ou sans assez de joyaux", () => {
    chargerDonnees(nouvellesDonnees());
    expect(seReposer(100, textes, 'hargeon')).toEqual({ ok: false, texte: 'En forme' });
    expect(derniereAuberge()).toBe('hargeon');
    partie.heros.natsu = { ...partie.heros.natsu, pv: 1 };
    partie.guilde = { ...partie.guilde, joyaux: 0 };
    expect(seReposer(100, textes, 'magnolia').ok).toBe(false);
    expect(derniereAuberge()).toBe('magnolia');
    expect(partie.heros.natsu.pv).toBe(1);
  });

  it("l'auberge remplace le point de sauvegarde de la lacryma (le dernier touché compte)", () => {
    chargerDonnees(nouvellesDonnees());
    partie.histoire = { ...partie.histoire, point_controle: 'bateau' };
    seReposer(100, textes, 'hargeon');
    expect(partie.histoire.point_controle).toBeNull();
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

describe('Partie : mana après un combat', () => {
  it('chaque héros retrouve au moins 80 % de ses PM', async () => {
    const { finDeCombat } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    const pmMax = partie.heros.natsu.pm;
    const etatCombat = { issue: 'victoire', unites: [{ camp: 'heros', modele: 'natsu', pv: 50, pm: 0, statuts: {} }] };
    finDeCombat(etatCombat, []);
    expect(partie.heros.natsu.pm).toBe(Math.round(pmMax * 0.8));
    // Au-dessus de 80 %, on garde ce qu'on a.
    finDeCombat({ ...etatCombat, unites: [{ ...etatCombat.unites[0], pm: pmMax }] }, []);
    expect(partie.heros.natsu.pm).toBe(pmMax);
  });
});

describe('Partie : Lucy', () => {
  it('avant le bateau, Lucy est soignée mais reste à son niveau (niveau 1)', async () => {
    const { preparerLucy } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    partie.heros.happy = { ...partie.heros.happy, xp: 5000, niveau: 4 };
    partie.heros.lucy = { ...partie.heros.lucy, pv: 1 };
    preparerLucy();
    expect(partie.heros.lucy.niveau).toBe(1);
    expect(partie.heros.lucy.pv).toBeGreaterThan(1);
  });

  it("anciennes sauvegardes : Lucy (pas encore dans l'équipe) repart du niveau 1, l'histoire ne recule pas", () => {
    const d = nouvellesDonnees();
    d.histoire = { version_hargeon: 2, imposteur_hargeon: 'enlevement' };
    d.heros.lucy = { ...d.heros.lucy, niveau: 3, xp: 900 };
    chargerDonnees(d);
    expect(partie.heros.lucy.niveau).toBe(1);
    expect(partie.heros.lucy.equipement).toEqual(d.heros.lucy.equipement);
    expect(partie.histoire.imposteur_hargeon).toBe('enlevement');
  });

  it('anciennes sauvegardes arrêtées dans les ruines : Lucy fait déjà équipe', () => {
    const d = nouvellesDonnees();
    d.histoire = { version_hargeon: 3, imposteur_hargeon: 'ruines' };
    d.equipe = ['natsu', 'happy'];
    chargerDonnees(d);
    expect(partie.equipe).toContain('lucy');
  });
});
