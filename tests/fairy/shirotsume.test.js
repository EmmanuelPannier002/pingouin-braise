import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import monde from '../../content/fairy/monde.json';
import shirotsume from '../../content/fairy/shirotsume.json';
import villes from '../../content/fairy/villesCarte.json';
import { BORNES_SHIROTSUME, cameraShirotsume, HAUT, hauteurShirotsume, LIEUX_SHIROTSUME as L } from '../../src/worlds/fairy/planShirotsume.js';
import { appliquerAction, chargerDonnees, nouvellesDonnees, partie, tenuePortee } from '../../src/worlds/fairy/partie.js';
import { repeindrePixel, versRvb, versTsl } from '../../src/worlds/fairy/repeindre.js';

const habitants = [
  ...shirotsume.pnj,
  ...shirotsume.passants,
  shirotsume.auberge.aubergiste,
  ...shirotsume.auberge.clients,
  ...shirotsume.magasinVetements.personnages,
  shirotsume.melon.client,
  shirotsume.melon.epouse,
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

describe('Shirotsume : le petit manoir de Kaby Melon', () => {
  const { x, z, perron, cloture, porte } = L.melon;
  it('est dans la ville, à l\'est, et on peut marcher jusqu\'à sa porte', () => {
    expect(cloture.x2).toBeLessThan(BORNES_SHIROTSUME.x2);
    const ouvert = (px, pz) => L.zones.some((zone) => px > zone.x1 && px < zone.x2 && pz > zone.z1 && pz < zone.z2);
    for (let px = 14; px < x; px += 0.5) expect(ouvert(px, 7), `x = ${px}`).toBe(true);
    for (let pz = 7; pz > porte.z; pz -= 0.5) expect(ouvert(x, pz), `z = ${pz}`).toBe(true);
  });

  it('on monte sur son perron sans marche brusque', () => {
    expect(hauteurShirotsume(x, z + 1)).toBe(perron.haut);
    for (let d = perron.bas + 1; d > 0.2; d -= 0.1) expect(Math.abs(hauteurShirotsume(x, z + d - 0.1) - hauteurShirotsume(x, z + d))).toBeLessThan(0.12);
  });

  it('la caméra glisse sans à-coup le long de la rue et jusqu\'à la porte', () => {
    const pas = [];
    for (let px = 0; px < x; px += 0.1) pas.push([{ x: px, z: 7 }, { x: px + 0.1, z: 7 }]);
    for (let pz = 7; pz > z + 1; pz -= 0.1) pas.push([{ x, z: pz }, { x, z: pz - 0.1 }]);
    for (const [a, b] of pas) for (const cle of ['y', 'z', 'vise']) expect(Math.abs(cameraShirotsume(a)[cle] - cameraShirotsume(b)[cle])).toBeLessThan(0.25);
  });
});

describe('Shirotsume : la tenue de servante', () => {
  const { tenue, scenes } = shirotsume;
  it('a ses deux images, et ne coûte jamais plus que ce que l\'on a au début du jeu', () => {
    for (const type of ['exploration', 'combat']) expect(existsSync(`assets/sprites/fairy/${tenue.heros}_${tenue.image}_${type}.png`)).toBe(true);
    expect(tenue.prix).toBeLessThanOrEqual(1000);
  });

  it('s\'achète une fois, se porte aussitôt, et se retire', () => {
    chargerDonnees({ ...nouvellesDonnees(), guilde: { rang: 'D', joyaux: tenue.prix - 1, accomplies: [] } });
    expect(appliquerAction({ type: 'acheterTenue' }).ok).toBe(false);
    expect(tenuePortee('lucy')).toBe(null);
    partie.guilde.joyaux = 5000;
    expect(appliquerAction({ type: 'acheterTenue' }).ok).toBe(true);
    expect(partie.guilde.joyaux).toBe(5000 - tenue.prix);
    expect(tenuePortee('lucy')).toBe('servante');
    expect(tenuePortee('natsu')).toBe(null);
    expect(appliquerAction({ type: 'acheterTenue' }).ok).toBe(false);
    appliquerAction({ type: 'histoire', cle: tenue.drapeaux.portee, valeur: false });
    expect(tenuePortee('lucy')).toBe(null);
    expect(partie.histoire[tenue.drapeaux.achetee]).toBe(true);
  });

  it('dans chaque scène, on sait toujours à qui l\'on parle', () => {
    for (const lignes of Object.values(scenes)) for (const l of lignes) if (l.texte) expect(l, l.texte).toHaveProperty('a');
  });
});

describe('Shirotsume : les habitants', () => {
  it('chacun a un nom à lui, son image et quelque chose à dire', () => {
    expect(new Set(habitants.map((h) => h.id)).size).toBe(habitants.length);
    for (const h of habitants) {
      expect(h.dialogue.length, h.id).toBeGreaterThan(0);
      expect(existsSync(`assets/sprites/fairy/${h.sprite ?? h.id}_exploration.png`) || existsSync(`assets/sprites/fairy/${h.sprite}.png`), h.sprite).toBe(true);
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
