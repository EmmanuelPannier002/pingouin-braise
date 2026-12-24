import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import monde from '../../content/fairy/monde.json';
import shirotsume from '../../content/fairy/shirotsume.json';
import villes from '../../content/fairy/villesCarte.json';
import { BORNES_SHIROTSUME, cameraShirotsume, HAUT, hauteurShirotsume, LIEUX_SHIROTSUME as L } from '../../src/worlds/fairy/planShirotsume.js';
import { repeindrePixel, versRvb, versTsl } from '../../src/worlds/fairy/repeindre.js';

const habitants = [
  ...shirotsume.pnj,
  ...shirotsume.passants,
  shirotsume.auberge.aubergiste,
  ...shirotsume.auberge.clients,
  ...shirotsume.magasinVetements.personnages,
];

describe('Shirotsume : le plan', () => {
  it('le manoir domine la ville : terrasse en haut de l\'escalier, sans marche brusque', () => {
    expect(hauteurShirotsume(0, 5)).toBe(0);
    expect(hauteurShirotsume(0, L.grille.z + 1)).toBe(HAUT);
    for (let z = L.escalier.bas + 1; z > L.escalier.haut - 1; z -= 0.1) {
      expect(Math.abs(hauteurShirotsume(0, z - 0.1) - hauteurShirotsume(0, z))).toBeLessThan(0.12);
    }
  });

  it('la caméra glisse sans à-coup de l\'entrée jusqu\'à la grille', () => {
    for (let z = 28; z > -26; z -= 0.1) {
      const [a, b] = [cameraShirotsume({ x: 0, z }), cameraShirotsume({ x: 0, z: z - 0.1 })];
      for (const cle of ['y', 'z', 'vise']) expect(Math.abs(a[cle] - b[cle]), `${cle} en z = ${z}`).toBeLessThan(0.2);
    }
  });

  it('on arrive dans la ville, avant sa sortie', () => {
    const [x, z] = L.arrivee;
    expect(x).toBeGreaterThan(BORNES_SHIROTSUME.x1);
    expect(z).toBeLessThan(L.sortieCarte - 2);
    expect(L.sortieCarte).toBeLessThan(BORNES_SHIROTSUME.z2);
  });
});

describe('Shirotsume : les habitants', () => {
  it('chacun a un nom à lui, son image et quelque chose à dire', () => {
    expect(new Set(habitants.map((h) => h.id)).size).toBe(habitants.length);
    for (const h of habitants) {
      expect(h.dialogue.length, h.id).toBeGreaterThan(0);
      expect(existsSync(`assets/sprites/fairy/${h.sprite}_exploration.png`) || existsSync(`assets/sprites/fairy/${h.sprite}.png`), h.sprite).toBe(true);
    }
  });
});

describe('Shirotsume sur la carte du royaume', () => {
  it('son chemin part de celui du mont Hakobe et finit devant la ville', () => {
    const lieu = monde.lieux.find((l) => l.id === 'shirotsume');
    const route = monde.routes[monde.recents.routes[0]];
    expect(monde.routes[4]).toContainEqual(route[0]);
    expect(Math.hypot(route.at(-1)[0] - lieu.position[0], route.at(-1)[1] - lieu.position[1]) * monde.echelle).toBeLessThan(8);
  });

  it('les maisons empruntées existent dans leur ville', () => {
    for (const { reprend } of Object.values(villes.shirotsume.batiments)) if (reprend) expect(villes[reprend[0]].batiments).toHaveProperty(reprend[1]);
  });
});

describe('repeindre', () => {
  it('aller-retour des couleurs', () => {
    for (const c of [[200, 40, 40], [30, 90, 200], [128, 128, 128], [250, 240, 210]]) versRvb(...versTsl(...c)).forEach((v, k) => expect(Math.abs(v - c[k])).toBeLessThanOrEqual(1));
  });

  it('ne change que la teinte demandée', () => {
    const regles = [{ quand: { teinte: [190, 240], s: [0.35, 1] }, vers: { t: 10 } }];
    const [r, , b] = repeindrePixel([40, 90, 200], regles);
    expect(r).toBeGreaterThan(b);
    expect(repeindrePixel([200, 180, 90], regles)).toEqual([200, 180, 90]);
  });
});
