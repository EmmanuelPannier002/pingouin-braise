import { describe, expect, it } from 'vitest';
import { actualiserGroupes, creerRodeurs, mettreAJourRodeurs, nomRodeur, REGLAGES, renvoyerRodeur, repousserRodeur, tirerGroupe, vaincreRodeur } from '../../src/progression/rodeurs.js';
import { creerHasard } from '../../src/combat/hasard.js';

const hasard = creerHasard(5);
const unPas = (rodeurs, joueurs, maintenant = 0, dt = 0.1) => mettreAJourRodeurs(rodeurs, { dt, maintenant, joueurs, hasard });

describe('Rôdeurs', () => {
  it('se baladent près de chez eux quand personne n\'est là', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    for (let i = 0; i < 300; i++) unPas(r, [{ x: 50, z: 50 }]);
    expect(Math.hypot(r[0].x, r[0].z)).toBeLessThanOrEqual(REGLAGES.balade + 0.01);
  });

  it('foncent sur un joueur proche et le touchent', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    let touche = null;
    for (let i = 0; i < 50 && !touche; i++) touche = unPas(r, [{ x: 4, z: 0 }]);
    expect(touche?.id).toBe('a');
  });

  it("n'importe lequel des joueurs peut être touché (jeu à 2)", () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    let touche = null;
    for (let i = 0; i < 50 && !touche; i++) touche = unPas(r, [{ x: 40, z: 0 }, { x: 0, z: 3 }]);
    expect(touche?.id).toBe('a');
  });

  it('abandonnent la poursuite trop loin de chez eux', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    unPas(r, [{ x: 5, z: 0 }]);
    expect(r[0].poursuit).toBe(true);
    unPas(r, [{ x: REGLAGES.poursuite + 1, z: 0 }]);
    expect(r[0].poursuit).toBe(false);
  });

  it("vaincus, ils reviennent après 2 minutes d'exploration, pas sous le nez du joueur", () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    vaincreRodeur(r, 'a', 10);
    unPas(r, [{ x: 50, z: 0 }], 100);
    expect(r[0].vivant).toBe(false);
    unPas(r, [{ x: 2, z: 0 }], 131);
    expect(r[0].vivant).toBe(false);
    unPas(r, [{ x: 50, z: 0 }], 131);
    expect(r[0].vivant).toBe(true);
  });

  it('groupes tirés au hasard : de 2 à 3 ennemis parmi la liste', () => {
    const def = { id: 'a', x: 0, z: 0, groupe: { parmi: ['faux_mage_feu', 'faux_mage_glace'], min: 2, max: 3 } };
    const tailles = new Set();
    for (let i = 0; i < 50; i++) {
      const g = tirerGroupe(def, hasard);
      tailles.add(g.length);
      expect(g.every((id) => def.groupe.parmi.includes(id))).toBe(true);
    }
    expect([...tailles].sort()).toEqual([2, 3]);
  });

  describe('surprise à chaque fois', () => {
    const def = { id: 'a', x: 0, z: 0, groupe: { parmi: ['feu', 'glace', 'foudre', 'terre'], min: 2, max: 2 } };
    const cle = (r) => [...r[0].ennemis].sort().join();
    const reapparaitre = (r, h) => {
      vaincreRodeur(r, 'a', 0);
      mettreAJourRodeurs(r, { dt: 0.1, maintenant: 121, joueurs: [{ x: 50, z: 0 }], hasard: h });
      expect(r[0].vivant).toBe(true);
    };

    it.each([['après 2 minutes', reapparaitre], ['après une défaite', (r, h) => renvoyerRodeur(r, 'a', h)], ['après une fuite', (r, h) => repousserRodeur(r, 'a', { x: 1, z: 0 }, { hasard: h })]])(
      '%s : jamais deux fois de suite le même groupe, et les 10 paires sortent (doublons compris)',
      (_, revenir) => {
        const h = creerHasard(7);
        const r = creerRodeurs([def], h);
        const vus = new Set();
        for (let i = 0; i < 300; i++) {
          const avant = cle(r);
          revenir(r, h);
          expect(cle(r)).not.toBe(avant);
          vus.add(cle(r));
        }
        expect(vus.size).toBe(10);
      },
    );
  });

  it('un rôdeur unique (les gardes du ponton) ne revient jamais', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'], unique: true }]);
    vaincreRodeur(r, 'a', 0);
    unPas(r, [{ x: 50, z: 0 }], 10000);
    expect(r[0].vivant).toBe(false);
  });

  it('après une fuite : repoussé loin du joueur, sonné 3 secondes, puis il reprend la chasse', () => {
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'] }]);
    const joueur = { x: 0.5, z: 0 };
    repousserRodeur(r, 'a', joueur);
    let touche = null;
    for (let i = 0; i < 28; i++) touche = touche ?? unPas(r, [joueur]);
    expect(touche).toBeNull();
    expect(r[0].x).toBeLessThan(-3);
    for (let i = 0; i < 40 && !touche; i++) touche = unPas(r, [joueur]);
    expect(touche?.id).toBe('a');
  });

  it('ne marche pas indéfiniment contre un obstacle', () => {
    // Un tonneau entre lui et tous ses buts à l'est.
    const libre = (x, z) => !(x > 0.5 && x < 1.5 && Math.abs(z) < 3);
    const r = creerRodeurs([{ id: 'a', x: 0, z: 0, ennemis: ['bandit'], rayon: 3 }]);
    r[0].but = { x: 2.5, z: 0 };
    r[0].pause = 0;
    for (let i = 0; i < 20; i++) mettreAJourRodeurs(r, { dt: 0.1, maintenant: 0, joueurs: [{ x: 50, z: 50 }], libre, hasard });
    expect(r[0].but?.x === 2.5 && r[0].but?.z === 0).toBe(false);
  });

  it('tire la taille d\'un groupe selon des poids (3 le plus souvent, puis 4, puis 2)', () => {
    const def = { id: 'g', x: 0, z: 0, groupe: { parmi: ['a', 'b'], tailles: { 3: 5, 4: 3, 2: 2 } } };
    const h = creerHasard(11);
    const compte = { 2: 0, 3: 0, 4: 0 };
    for (let i = 0; i < 3000; i++) compte[tirerGroupe(def, h).length] += 1;
    expect(compte[3]).toBeGreaterThan(compte[4]);
    expect(compte[4]).toBeGreaterThan(compte[2]);
    expect(compte[2]).toBeGreaterThan(0);
  });

  it('un chef est toujours en tête du groupe (Bora et deux faux mages)', () => {
    const def = { id: 'bora', x: 0, z: 0, chef: 'bora_furieux', groupe: { parmi: ['a', 'b'], min: 2, max: 2 } };
    const groupe = tirerGroupe(def, creerHasard(3));
    expect(groupe).toHaveLength(3);
    expect(groupe[0]).toBe('bora_furieux');
  });
});

describe('Groupes changés par l\'histoire', () => {
  it('un lieu déjà visité retire ses groupes, sans ranimer les vaincus ni toucher aux autres', () => {
    const [petit, grand] = [{ parmi: ['ours'], min: 2 }, { parmi: ['tigre'], min: 4 }];
    const defs = [{ id: 'a', x: 0, z: 0, groupe: grand }, { id: 'b', x: 9, z: 0, groupe: grand }, { id: 'c', x: 20, z: 0, ennemis: ['boss'] }];
    const r = creerRodeurs(defs);
    vaincreRodeur(r, 'b', 5);
    r[0].x = 2;
    const avant = r.map((x) => x.ennemis);
    actualiserGroupes(r, defs.map((d) => ({ ...d })));
    expect(r.map((x) => x.ennemis)).toEqual(avant);
    actualiserGroupes(r, defs.map((d) => (d.groupe ? { ...d, groupe: petit } : d)));
    expect(r.map((x) => x.ennemis)).toEqual([['ours', 'ours'], ['ours', 'ours'], ['boss']]);
    expect([r[0].x, r[0].vivant, r[1].vivant, r[1].mortA]).toEqual([2, true, false, 5]);
    // Les tirages suivants (fuite, retour) suivent aussi le nouveau groupe.
    renvoyerRodeur(r, 'a');
    expect(r[0].ennemis).toHaveLength(2);
  });
});

describe('Nom affiché au-dessus d\'un groupe', () => {
  const noms = { ours: { nom: 'Ours blanc' }, tigre: { nom: 'Tigre' } };

  it('ne dit jamais combien ils sont : même nom de 1 à 4 ennemis, mélangés ou non', () => {
    for (const ids of [['ours'], ['ours', 'ours'], ['ours', 'tigre', 'ours'], ['ours', 'tigre', 'tigre', 'ours']]) {
      expect(nomRodeur({}, ids, noms)).toBe('Ours blanc');
      expect(nomRodeur({ nom: 'Bandits' }, ids, noms)).toBe('Bandits');
    }
  });
});
