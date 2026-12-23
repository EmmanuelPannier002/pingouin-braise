import { describe, expect, it } from 'vitest';
import { bloque, chemin } from '../../src/engine/collisions.js';
import { POINTS_VILLE, ZONES_VILLE } from '../../src/worlds/fairy/decorVille.js';
import ville from '../../content/fairy/ville.json';
import equipements from '../../content/fairy/equipements.json';

const carte = { zones: ZONES_VILLE, obstacles: [] };
const point = ([x, z]) => ({ x, z });

describe('plan de la ville', () => {
  it('on peut aller de la porte de la ville jusqu’à la guilde', () => {
    const trajet = chemin(point(POINTS_VILLE.arriveePorte), point(POINTS_VILLE.devantGuilde), carte, { limite: 30000 });
    expect(trajet).not.toBeNull();
    expect(trajet.at(-1).z).toBeLessThan(-39);
  });

  it('on peut aller au marché, à la gare et au parc', () => {
    for (const but of [
      [-26, 0],
      [-17, 25],
      [20, 23.5],
      [POINTS_VILLE.equipement.x, POINTS_VILLE.equipement.z],
      [POINTS_VILLE.appartement.x, POINTS_VILLE.appartement.z],
    ]) {
      expect(chemin(point(POINTS_VILLE.devantGuilde), point(but), carte, { limite: 30000 })).not.toBeNull();
    }
  });

  it("le magasin d'équipement ne vend que des pins", () => {
    const { articles } = ville.magasinEquipement.personnages.find((p) => p.service === 'boutique');
    expect(articles.length).toBeGreaterThan(0);
    for (const id of articles) expect(equipements.find((e) => e.id === id)).toMatchObject({ type: 'pin', prix: expect.any(Number) });
    for (const id of articles) expect(equipements.find((e) => e.id === id).prix).toBeGreaterThan(0);
  });

  it('Natsu et Happy commencent sur le parvis, avec un chemin jusqu’à la guilde', () => {
    for (const [x, z] of [POINTS_VILLE.debut, ...Object.values(ville.debut.places)]) {
      expect(bloque(x, z, carte)).toBe(false);
      expect(chemin(point([x, z]), point(POINTS_VILLE.devantGuilde), carte)).not.toBeNull();
    }
  });

  it('on ne marche pas sur l’eau du canal', () => {
    expect(bloque(10, 16.5, carte)).toBe(true);
    expect(bloque(0, 16.5, carte)).toBe(false); // le pont
  });

  it('chaque habitant est sur une zone où l’on marche, avec au moins une réplique', () => {
    for (const p of ville.pnj) {
      expect(bloque(p.position[0], p.position[1], carte, 0.2), p.id).toBe(false);
      expect(p.dialogue.length, p.id).toBeGreaterThan(0);
    }
  });
});
