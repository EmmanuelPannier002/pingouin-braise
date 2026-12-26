import { describe, expect, it } from 'vitest';
import {
  actionsAuNiveau,
  avancementXp,
  creerEtatHeros,
  definitionCombat,
  gagnerXp,
  NIVEAU_MAX,
  niveauPourXp,
  statsAuNiveau,
  terminerCombat,
  XP_NIVEAUX,
} from '../../src/progression/progression.js';
import { acheter, objetUtile, retirerObjet, utiliserObjetHorsCombat } from '../../src/progression/inventaire.js';
import heros from '../../content/fairy/heros.json';
import objets from '../../content/fairy/objets.json';

const H = Object.fromEntries(heros.map((d) => [d.id, d]));
const O = Object.fromEntries(objets.map((d) => [d.id, d]));

describe('niveaux et expérience', () => {
  it('on commence au niveau 1, le niveau maximum est 8', () => {
    expect(creerEtatHeros(H.natsu)).toMatchObject({ niveau: 1, xp: 0, pv: H.natsu.stats.pv, pm: H.natsu.stats.pm });
    expect(NIVEAU_MAX).toBe(8);
    expect(niveauPourXp(0)).toBe(1);
    expect(niveauPourXp(XP_NIVEAUX[1] - 1)).toBe(1);
    expect(niveauPourXp(XP_NIVEAUX[1])).toBe(2);
    expect(niveauPourXp(999999)).toBe(8);
  });

  it('la courbe est lente : chaque niveau coûte plus que le précédent', () => {
    for (let i = 2; i < XP_NIVEAUX.length; i++) {
      expect(XP_NIVEAUX[i] - XP_NIVEAUX[i - 1]).toBeGreaterThan(XP_NIVEAUX[i - 1] - XP_NIVEAUX[i - 2]);
    }
  });

  it("gagner un niveau augmente les stats et les PV actuels", () => {
    const depart = creerEtatHeros(H.natsu);
    const { etat, montees } = gagnerXp(H.natsu, depart, XP_NIVEAUX[1]);
    expect(etat.niveau).toBe(2);
    expect(montees).toHaveLength(1);
    expect(montees[0].gains.force).toBe(H.natsu.croissance.force[0]);
    expect(etat.pv).toBe(depart.pv + H.natsu.croissance.pv[0]);
    expect(depart.niveau).toBe(1); // l'ancien état n'est pas modifié
  });

  it("on peut gagner plusieurs niveaux d'un coup, sans dépasser le niveau 8", () => {
    const { etat, montees } = gagnerXp(H.natsu, creerEtatHeros(H.natsu), 1e9);
    expect(etat.niveau).toBe(8);
    expect(montees.map((m) => m.niveau)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(avancementXp(etat).prochain).toBeNull();
  });

  it('Natsu apprend Souffle de feu au niveau 3, Happy Poisson au niveau 2', () => {
    expect(actionsAuNiveau(H.natsu, 1)).toEqual(['coup_de_poing', 'poing_de_feu', 'defense']);
    expect(actionsAuNiveau(H.natsu, 3)).toEqual(['coup_de_poing', 'poing_de_feu', 'souffle_de_feu', 'defense']);
    expect(actionsAuNiveau(H.happy, 1)).toContain('vol');
    expect(actionsAuNiveau(H.happy, 1)).not.toContain('poisson');
    expect(actionsAuNiveau(H.happy, 2)).toContain('poisson');
    const { montees } = gagnerXp(H.happy, creerEtatHeros(H.happy), XP_NIVEAUX[2]);
    expect(montees[0].nouvellesActions).toEqual(['poisson']);
  });

  it('Natsu a plus de force que de défense ; Happy est rapide mais faible', () => {
    const n = statsAuNiveau(H.natsu, 1);
    const h = statsAuNiveau(H.happy, 1);
    expect(n.force).toBeGreaterThan(n.defense);
    expect(h.vitesse).toBeGreaterThan(n.vitesse);
    expect(h.force).toBeLessThan(n.force / 2);
  });

  it('la définition de combat reprend les PV actuels du héros', () => {
    const etat = { ...creerEtatHeros(H.natsu), pv: 40, pm: 5 };
    const def = definitionCombat(H.natsu, etat);
    expect(def).toMatchObject({ pv: 40, pm: 5, niveau: 1 });
    expect(def.stats.pv).toBe(H.natsu.stats.pv);
  });
});

describe('fin de combat', () => {
  const defs = H;
  const etats = { natsu: creerEtatHeros(H.natsu), happy: creerEtatHeros(H.happy), grey: creerEtatHeros(H.grey) };

  it("seuls les héros partis en mission et debout gagnent l'expérience", () => {
    const unites = [
      { modele: 'natsu', camp: 'heros', pv: 50, pm: 3 },
      { modele: 'happy', camp: 'heros', pv: 0, pm: 10 },
      { modele: 'bandit', camp: 'ennemis', pv: 0, pm: 0 },
    ];
    const { etats: apres, bilan } = terminerCombat({ defs, etats, unites, xp: 105 });
    expect(apres.natsu).toMatchObject({ xp: 105, pv: 50, pm: 3 });
    expect(apres.happy).toMatchObject({ xp: 0, pv: 1 }); // K.O. : se relève avec 1 PV, sans XP
    expect(apres.grey).toBe(etats.grey); // resté à la guilde
    expect(bilan.map((b) => [b.id, b.xp])).toEqual([
      ['natsu', 105],
      ['happy', 0],
    ]);
  });
});

describe('objets', () => {
  it('les potions rendent 50, 150 et 500 PV ; les éthers 25, 50, 75 et 100 % des PM', () => {
    expect([O.potion, O.super_potion, O.giga_potion].map((o) => o.effet.pv)).toEqual([50, 150, 500]);
    expect([O.ether, O.ether_plus, O.ether_x, O.ether_max].map((o) => o.effet.partPm)).toEqual([0.25, 0.5, 0.75, 1]);
    const vide = { ...creerEtatHeros(H.lucy), pm: 0 };
    expect(utiliserObjetHorsCombat(O.ether, H.lucy, vide).pm).toBe(30);
    expect(utiliserObjetHorsCombat(O.ether_max, H.lucy, { ...vide, pm: 100 }).pm).toBe(20);
  });

  it('une potion ne soigne pas au-delà du maximum', () => {
    const etat = { ...creerEtatHeros(H.natsu), pv: H.natsu.stats.pv - 20 };
    const r = utiliserObjetHorsCombat(O.potion, H.natsu, etat);
    expect(r.pv).toBe(20);
    expect(r.etat.pv).toBe(H.natsu.stats.pv);
    expect(objetUtile(O.potion, H.natsu, r.etat)).toBe(false);
    expect(objetUtile(O.ether, H.natsu, { ...r.etat, pm: 0 })).toBe(true);
  });

  it("on n'achète pas sans assez de joyaux", () => {
    expect(acheter({}, 100, O.potion).ok).toBe(false);
    const r = acheter({ potion: 1 }, 1000, O.potion, 2);
    expect(r).toMatchObject({ ok: true, joyaux: 1000 - 2 * O.potion.prix, inventaire: { potion: 3 } });
  });

  it("on ne retire pas un objet qu'on n'a pas", () => {
    expect(retirerObjet({ potion: 1 }, 'potion')).toEqual({});
    expect(() => retirerObjet({}, 'potion')).toThrow();
  });
});

describe('Profil de Lucy', () => {
  const parId = Object.fromEntries(heros.map((h) => [h.id, h]));
  const L = parId.lucy.stats;
  const autres = heros.filter((h) => h.id !== 'lucy').map((h) => h.stats);
  it('beaucoup de mana (plus que tout le monde), peu de PV (un peu plus que Happy)', () => {
    for (const s of autres) expect(L.pm).toBeGreaterThan(s.pm);
    expect(L.pv).toBeGreaterThan(parId.happy.stats.pv);
    for (const s of autres.filter((s) => s !== parId.happy.stats)) expect(L.pv).toBeLessThan(s.pv);
  });
  it('grosse magie et gros esprit, mais faible force et défense, et lente', () => {
    expect(L.magie).toBeGreaterThanOrEqual(Math.max(...autres.map((s) => s.magie)));
    expect(L.esprit).toBeGreaterThanOrEqual(Math.max(...autres.map((s) => s.esprit)));
    expect(L.force).toBeLessThan(parId.natsu.stats.force);
    expect(L.defense).toBeLessThan(parId.natsu.stats.defense);
    expect(L.vitesse).toBeLessThan(parId.natsu.stats.vitesse);
  });
});

describe('mana fixe', () => {
  it('100 pour Natsu et Happy, 120 pour Lucy, sans gain à chaque niveau, puis +10 tous les 10 niveaux', () => {
    const pm = (id, n) => statsAuNiveau(H[id], n).pm;
    expect(['natsu', 'happy', 'lucy'].map((id) => pm(id, 1))).toEqual([100, 100, 120]);
    for (const id of Object.keys(H)) {
      expect(pm(id, 9)).toBe(pm(id, 1));
      expect([10, 19, 20, 100].map((n) => pm(id, n) - pm(id, 1))).toEqual([10, 10, 20, 100]);
    }
  });
});

describe('gains différents selon le niveau', () => {
  it("Lucy gagne plus de PV à partir du niveau 4 : elle dépasse un Happy à deux Pins d'endurance, et reste sous Natsu", () => {
    const pv = (id, n) => statsAuNiveau(H[id], n).pv;
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => pv('lucy', n))).toEqual([80, 92, 104, 128, 152, 170, 188, 206]);
    for (const n of [5, 6, 7, 8]) expect(pv('lucy', n)).toBeGreaterThan(pv('happy', n) + 2 * 20);
    for (const n of [4, 5, 6, 7, 8]) expect(pv('lucy', n)).toBeLessThan(pv('natsu', n));
  });

  it('Natsu est complet : force et magie montent presque autant, avec des gains qui varient', () => {
    const courbe = (stat) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => statsAuNiveau(H.natsu, n)[stat]);
    expect(courbe('force')).toEqual([20, 23, 26, 29, 31, 34, 37, 40]);
    expect(courbe('magie')).toEqual([16, 19, 21, 24, 27, 29, 32, 34]);
    // Une partie commencée ne perd ni PV, ni défense, ni esprit par rapport à l'ancienne courbe régulière.
    const avant = { pv: [120, 22], defense: [11, 2], esprit: [10, 2] };
    for (const [stat, [base, gain]] of Object.entries(avant)) courbe(stat).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(base + gain * i));
  });

  it('Macao est un Natsu en moins fort, et sa magie reste loin derrière celle de Lucy et de Reby', () => {
    const [natsu, macao, lucy, reby] = ['natsu', 'mauvefeu', 'lucy', 'levy'].map((id) => statsAuNiveau(H[id], NIVEAU_MAX));
    for (const stat of ['pv', 'force', 'defense']) expect(macao[stat]).toBeLessThan(natsu[stat]);
    expect(macao.force + macao.magie).toBeLessThan(natsu.force + natsu.magie);
    expect(macao.magie).toBeLessThan(Math.min(lucy.magie, reby.magie) * 0.7);
  });

  it('chaque héros a des gains qui varient, et la liste recommence au-delà de sa fin', () => {
    for (const def of Object.values(H)) {
      for (const [stat, gains] of Object.entries(def.croissance)) {
        expect(gains, `${def.id} ${stat}`).toHaveLength(NIVEAU_MAX - 1);
        expect(new Set(gains).size, `${def.id} ${stat}`).toBeGreaterThan(1);
      }
    }
    expect(statsAuNiveau({ stats: { force: 10 }, croissance: { force: [1, 3] } }, 6).force).toBe(19);
  });

  it('la force de Happy suit la liste de ses gains', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => statsAuNiveau(H.happy, n).force)).toEqual([6, 7, 9, 11, 12, 14, 15, 17]);
  });
});
