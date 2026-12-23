import { describe, expect, it } from 'vitest';
import { bloque, chemin, glisser, ligneLibre, placeLibre } from '../../src/engine/collisions.js';

const carte = {
  zones: [
    { x1: -10, z1: -10, x2: 10, z2: 10 },
    { x1: -2, z1: 9, x2: 2, z2: 14 }, // la porte
  ],
  obstacles: [
    { x: 0, z: 0, r: 1 },
    { x1: 4, z1: -2, x2: 6, z2: 2 },
  ],
};

describe('collisions', () => {
  it('on marche librement dans une zone', () => {
    expect(bloque(-5, -5, carte)).toBe(false);
  });
  it('les murs bloquent, sauf par la porte', () => {
    expect(bloque(9.9, 0, carte)).toBe(true);
    expect(bloque(5, 12, carte)).toBe(true);
    expect(bloque(0, 12, carte)).toBe(false);
  });
  it('les obstacles ronds et rectangulaires bloquent', () => {
    expect(bloque(0.5, 0.5, carte)).toBe(true);
    expect(bloque(3.8, 0, carte)).toBe(true);
    expect(bloque(5, 0, carte)).toBe(true);
    expect(bloque(3.5, 0, carte)).toBe(false);
  });
  it('on glisse le long d\'un obstacle au lieu de s\'arrêter net', () => {
    const p = glisser(3.5, 0, 0.3, 0.3, carte);
    expect(p.x).toBe(3.5);
    expect(p.z).toBeCloseTo(0.3);
  });
});

describe('recherche de chemin', () => {
  const salle = {
    zones: [{ x1: -10, z1: -10, x2: 10, z2: 10 }],
    obstacles: [{ x1: -6, z1: -1, x2: 6, z2: 1 }], // une longue table au milieu
  };

  it('contourne la table au lieu de foncer dedans', () => {
    const c = chemin({ x: 0, z: 5 }, { x: 0, z: -5 }, salle);
    expect(c).not.toBeNull();
    const fin = c[c.length - 1];
    expect(fin.x).toBeCloseTo(0);
    expect(fin.z).toBeCloseTo(-5);
    // Chaque segment est praticable.
    let p = { x: 0, z: 5 };
    for (const q of c) {
      expect(ligneLibre(p, q, salle)).toBe(true);
      p = q;
    }
    expect(c.length).toBeGreaterThan(1);
  });

  it('va en ligne droite quand rien ne gêne', () => {
    expect(chemin({ x: -8, z: 5 }, { x: 8, z: 5 }, salle)).toEqual([{ x: 8, z: 5 }]);
  });

  it('vise la case libre la plus proche si la cible est dans un obstacle', () => {
    const c = chemin({ x: 0, z: 5 }, { x: 0, z: 0 }, salle);
    const fin = c[c.length - 1];
    expect(fin.z).toBeGreaterThan(1);
  });
});

describe('reprendre une partie dans un décor qui a changé', () => {
  const quai = { zones: [{ x1: -5, z1: -5, x2: 5, z2: 5 }], obstacles: [{ x: 0, z: 0, r: 1 }] };

  it('garde une position praticable telle quelle', () => {
    expect(placeLibre(3, 3, quai)).toEqual({ x: 3, z: 3 });
  });

  it('sort le personnage du mur, de la caisse ou de l\'eau, tout près', () => {
    for (const [x, z] of [[0, 0], [8, 2], [-7, -7]]) {
      const p = placeLibre(x, z, quai);
      expect(bloque(p.x, p.z, quai)).toBe(false);
      expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(4);
    }
  });

  it('rend null si tout est bloqué autour', () => {
    expect(placeLibre(100, 100, quai)).toBe(null);
  });
});
