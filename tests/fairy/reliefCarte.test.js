import { beforeAll, describe, expect, it } from 'vitest';
import { PLAINE, creerRelief, distanceLigne } from '../../src/worlds/fairy/reliefCarte.js';
import monde from '../../content/fairy/monde.json';

const [ox, oy] = monde.origine;
const e = monde.echelle;
const versMonde = ([x, y]) => [(x - ox) * e, (y - oy) * e];
const groupes = (liste) => liste.map((g) => ({ x: versMonde([g.x, g.y])[0], z: versMonde([g.x, g.y])[1], r: g.r * e }));

describe('relief de la carte du royaume', () => {
  let relief;
  beforeAll(() => {
    relief = creerRelief({
      terres: [monde.terre, ...monde.iles].map((t) => t.map(versMonde)),
      rivieres: monde.rivieres.map((r) => r.map(versMonde)),
      plats: monde.lieux.map((l) => ({ x: versMonde(l.position)[0], z: versMonde(l.position)[1], r: l.degagement ?? 8 })),
      montagnes: groupes(monde.montagnes),
      forets: groupes(monde.forets),
      emprise: { x1: -230, x2: 130, z1: -170, z2: 120 },
      pas: 1,
    });
  });

  it('les villes et les points d\'arrivée sont au sec, sur un sol presque plat', () => {
    for (const l of monde.lieux) {
      for (const p of [l.position, l.arrivee]) {
        const h = relief.hauteur(...versMonde(p));
        expect(h).toBeGreaterThan(0.2);
        expect(h).toBeLessThan(PLAINE + 1);
      }
    }
  });

  it('les rivières ont de l\'eau, assez peu pour les traverser à pied', () => {
    for (const r of monde.rivieres) {
      for (const p of r.slice(1, -1)) {
        const h = relief.hauteur(...versMonde(p));
        expect(h).toBeLessThan(0);
        expect(h).toBeGreaterThan(-0.4);
      }
    }
  });

  it('le royaume a des collines, et la mer est plus basse que le sol', () => {
    expect(Math.max(...relief.hauteurs)).toBeGreaterThan(PLAINE + 3);
    expect(relief.hauteur(...versMonde([735, 1000]))).toBeLessThan(-1);
  });

  it('les pentes restent douces sur la terre ferme', () => {
    for (let x = -200; x < 80; x += 3.1) {
      for (let z = -120; z < 50; z += 3.1) {
        if (relief.hauteur(x, z) > 0.5) expect(Math.abs(relief.hauteur(x + 1, z) - relief.hauteur(x, z))).toBeLessThan(1);
      }
    }
  });
});

describe('distanceLigne', () => {
  it('mesure la distance au segment le plus proche', () => {
    expect(distanceLigne(5, 3, [[0, 0], [10, 0]])).toBeCloseTo(3);
    expect(distanceLigne(13, 4, [[0, 0], [10, 0]])).toBeCloseTo(5);
  });
});
