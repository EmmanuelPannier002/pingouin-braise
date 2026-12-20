import { describe, expect, it } from 'vitest';
import hargeon from '../../content/fairy/hargeon.json';
import ennemis from '../../content/fairy/ennemis.json';
import objets from '../../content/fairy/objets.json';
import equipements from '../../content/fairy/equipements.json';
import missions from '../../content/fairy/missions.json';
import monde from '../../content/fairy/monde.json';
import { COFFRES_PORT } from '../../src/worlds/fairy/decorHargeon.js';

const idsEnnemis = new Set(ennemis.map((e) => e.id));
const articles = new Set([...objets, ...equipements].map((o) => o.id));

describe('Hargeon (contenu)', () => {
  it('la mission de l\'histoire existe', () => {
    expect(missions.find((m) => m.id === hargeon.mission)?.histoire).toBeTruthy();
  });

  it('les ennemis visibles (port et carte) existent', () => {
    for (const r of [...hargeon.rodeursPort, ...monde.rodeurs]) for (const e of r.ennemis) expect(idsEnnemis.has(e)).toBe(true);
    for (const c of Object.values(hargeon.combats)) for (const e of c.ennemis) expect(idsEnnemis.has(e)).toBe(true);
  });

  it('les coffres et la boutique ne contiennent que des objets connus', () => {
    expect(Object.keys(hargeon.coffres).sort()).toEqual(Object.keys(COFFRES_PORT).sort());
    for (const contenu of Object.values(hargeon.coffres)) for (const id of Object.keys(contenu)) expect(articles.has(id)).toBe(true);
    for (const id of hargeon.boutique.articles) expect(articles.has(id)).toBe(true);
  });

  it('toutes les scènes de dialogue existent', () => {
    for (const cle of ['arrivee', 'foule', 'restaurant', 'enlevement', 'port', 'bateau', 'apresBateau', 'ruines', 'fin', 'defaite']) {
      expect(hargeon.scenes[cle]?.length).toBeGreaterThan(0);
    }
  });
});
