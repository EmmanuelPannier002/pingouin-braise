import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import hargeon from '../../content/fairy/hargeon.json';
import ennemis from '../../content/fairy/ennemis.json';
import objets from '../../content/fairy/objets.json';
import equipements from '../../content/fairy/equipements.json';
import missions from '../../content/fairy/missions.json';
import monde from '../../content/fairy/monde.json';
import { COFFRES_PORT } from '../../src/worlds/fairy/decorHargeon.js';
import { asseoirClient, chopeEnMain, TABLES_TAVERNE } from '../../src/worlds/fairy/interieursHargeon.js';
import { VAISSELLE } from '../../src/worlds/fairy/vaisselle.js';

const idsEnnemis = new Set(ennemis.map((e) => e.id));
const articles = new Set([...objets, ...equipements].map((o) => o.id));

describe('Hargeon (contenu)', () => {
  it('la mission de l\'histoire existe', () => {
    expect(missions.find((m) => m.id === hargeon.mission)?.histoire).toBeTruthy();
  });

  it('les ennemis visibles (port et carte) existent', () => {
    for (const r of [...hargeon.rodeursPort, ...monde.rodeurs]) for (const e of r.ennemis ?? r.groupe.parmi) expect(idsEnnemis.has(e)).toBe(true);
    for (const c of Object.values(hargeon.combats)) for (const e of c.ennemis) expect(idsEnnemis.has(e)).toBe(true);
  });

  it('les coffres et la boutique ne contiennent que des objets connus', () => {
    expect(Object.keys(hargeon.coffres).sort()).toEqual(Object.keys(COFFRES_PORT).sort());
    for (const contenu of Object.values(hargeon.coffres)) for (const id of Object.keys(contenu)) expect(articles.has(id)).toBe(true);
    for (const id of hargeon.boutique.articles) expect(articles.has(id)).toBe(true);
  });

  it("les faux mages du port : 2 et 2 à l'entrée, 2 puis 3 plus loin, 3 sur le ponton ouest ; le ponton, 3 gardes uniques, tous au hasard", () => {
    const ponton = hargeon.rodeursPort.find((r) => r.drapeau === 'ponton_vaincu');
    expect([ponton.groupe.min, ponton.groupe.max]).toEqual([3, 3]);
    // Les 4 éléments sont possibles partout, et la carte ne révèle pas ceux du groupe.
    for (const r of [...hargeon.rodeursPort, ...hargeon.rodeursRuines]) {
      const types = r.groupe.parmi.map((id) => id.replace('_frele', ''));
      expect(types.sort()).toEqual(['faux_mage_feu', 'faux_mage_foudre', 'faux_mage_glace', 'faux_mage_terre']);
      if (!r.boss) expect(hargeon.personnages[r.apparence]).toBeTruthy();
    }
    expect(ponton.unique).toBe(true);
    const tailles = Object.fromEntries(hargeon.rodeursPort.filter((x) => x !== ponton).map((r) => [r.id, [r.groupe.min, r.groupe.max]]));
    expect(tailles).toEqual({ faux_1: [2, 2], faux_2: [2, 2], faux_3: [2, 2], faux_4: [3, 3], faux_6: [3, 3] });
  });

  it('les faux mages ont 95 PV tant que Natsu et Happy sont seuls, 115 dès que Lucy est là, et rien d\'autre ne change', () => {
    const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));
    const pv = (rodeurs) => [...new Set(rodeurs.flatMap((r) => r.groupe.parmi).map((id) => E[id].stats.pv))];
    expect(pv(hargeon.rodeursPort)).toEqual([95]);
    expect(pv(hargeon.rodeursRuines)).toEqual([115]);
    for (const id of ['faux_mage_feu', 'faux_mage_glace', 'faux_mage_foudre', 'faux_mage_terre']) {
      const fort = E[id];
      expect(E[`${id}_frele`]).toEqual({ ...fort, id: `${id}_frele`, stats: { ...fort.stats, pv: 95 } });
      expect(fort.stats.pv).toBe(115);
    }
  });

  it('les clients de la taverne ont chacun leur place à une table, et la nuit il en reste', () => {
    const { clients } = hargeon.taverne;
    expect(new Set(clients.map((c) => `${c.table} ${c.cote}`)).size).toBe(clients.length);
    expect(new Set(clients.map((c) => c.id)).size).toBe(clients.length);
    // Aucune table vide, et des clients aussi la nuit.
    expect(new Set(clients.map((c) => c.table)).size).toBe(TABLES_TAVERNE.length);
    expect(clients.some((c) => c.nuit)).toBe(true);
    for (const c of clients) {
      const { position, direction, assis } = asseoirClient(c);
      const t = TABLES_TAVERNE[c.table];
      expect(assis).toBe(true);
      expect(Math.hypot(position[0] - t.x, position[1] - t.z)).toBeLessThan(1.3);
      expect(direction).toBeTruthy();
      expect(c.dialogue.length).toBeGreaterThan(0);
    }
  });

  it('chaque client a un plat, et toute la vaisselle a son image', () => {
    for (const c of hargeon.taverne.clients) expect(VAISSELLE).toContain(c.plat);
    for (const nom of VAISSELLE) expect(existsSync(`assets/textures/fairy/${nom}.png`)).toBe(true);
  });

  it('la chope tenue en main reste au-dessus de la table, du côté du buveur', () => {
    for (const cote of ['nord', 'ouest', 'est']) {
      expect(chopeEnMain(cote, 0)).toBe(null);
      expect(chopeEnMain(cote, 1)).toBe(null);
      for (const image of [2, 3]) expect(chopeEnMain(cote, image).y).toBeGreaterThan(cote === 'nord' ? -0.05 : 0.05);
    }
    // Est et ouest : la même pose, en miroir.
    expect(chopeEnMain('ouest', 3).x).toBeCloseTo(-chopeEnMain('est', 3).x);
    expect(chopeEnMain('est', 3).x).toBeGreaterThan(0.5);
  });

  it('toutes les scènes de dialogue existent', () => {
    for (const cle of ['arrivee', 'foule', 'restaurant', 'enlevement', 'port', 'entreeBateau', 'bateau', 'naufrage', 'apresBateau', 'ruines', 'defaiteBora', 'fin', 'defaite']) {
      expect(hargeon.scenes[cle]?.length).toBeGreaterThan(0);
    }
  });

  it("l'arrivée sur le bateau commence dans la cale par le message, sans réplique avant", () => {
    expect(hargeon.scenes.entreeBateau[0].fondu).toMatch(/^Dans la cale/);
    expect(hargeon.scenes.entreeBateau.filter((l) => l.fondu)).toHaveLength(1);
  });

  it("pas de boîte « Narration » : les scènes n'ont que des répliques, des fondus et des effets connus", () => {
    const effets = new Set(['flammesMain', 'disparition', 'assiettes', 'departLucy', 'flammesNatsu', 'bora', 'lucy', 'cle', 'verseau', 'vague', 'naufrage', 'chute', 'equipe', 'etincelles']);
    for (const lignes of Object.values(hargeon.scenes)) {
      for (const l of lignes) {
        expect(l.qui).not.toBe('Narration');
        expect(Boolean(l.qui && l.texte) || Boolean(l.fondu) || effets.has(l.effet)).toBe(true);
      }
    }
  });

  it("le bateau n'est détruit qu'à la fin de la cinématique, après l'invocation ; le récit du ponton ne la rejoue pas", () => {
    const effets = hargeon.scenes.naufrage.filter((l) => l.effet).map((l) => l.effet);
    expect(effets).toEqual(['bora', 'lucy', 'cle', 'verseau', 'vague', 'naufrage']);
    expect(hargeon.scenes.naufrage.at(-1).effet).toBe('naufrage');
    expect(hargeon.scenes.apresBateau.some((l) => /porte du Verseau/.test(l.texte ?? ''))).toBe(false);
  });

  it('Bora vaincu : il tombe, parle à terre, et ne disparaît qu\'à la toute fin ; le récit du port ne le fait plus parler', () => {
    const scene = hargeon.scenes.defaiteBora;
    expect(scene[0].effet).toBe('chute');
    expect(scene.at(-1).effet).toBe('disparition');
    expect(scene.filter((l) => l.effet === 'disparition')).toHaveLength(1);
    expect(hargeon.scenes.fin.some((l) => l.qui === 'Bora')).toBe(false);
  });

  it('le marchand ne vend que des objets ; le magasin de magie, des pins et Horologium', () => {
    const idsObjets = new Set(objets.map((o) => o.id));
    for (const id of hargeon.boutique.articles) expect(idsObjets.has(id)).toBe(true);
    const [pins, cles] = hargeon.magasinMagie.vendeurs;
    const E = Object.fromEntries(equipements.map((e) => [e.id, e]));
    for (const id of pins.articles) expect(E[id]?.type).toBe('pin');
    expect(cles.articles).toEqual(['cle_horologium']);
    expect(hargeon.taverne.prix).toBe(100);
  });

  it('après le bateau : des groupes de 2 à 4 faux mages, et Bora qui rôde avec deux faux mages', () => {
    const bora = hargeon.rodeursRuines.find((r) => r.boss);
    expect(bora.boss).toBe('ruines');
    expect(bora.chef).toBe('bora_furieux');
    expect([bora.groupe.min, bora.groupe.max]).toEqual([2, 2]);
    for (const r of hargeon.rodeursRuines.filter((d) => !d.boss)) {
      expect(Object.keys(r.groupe.tailles).map(Number).sort()).toEqual([2, 3, 4]);
      for (const id of r.groupe.parmi) expect(idsEnnemis.has(id)).toBe(true);
    }
  });

  it('les deux combats contre Bora : le pont du bateau, puis le port', () => {
    expect(hargeon.combats.bateau.ennemis).toEqual(['bora']);
    expect(hargeon.combats.bateau.decor).toBe('pont');
    expect(hargeon.combats.ruines.ennemis).toContain('bora_furieux');
    expect(hargeon.scenes.lucyGuilde.length).toBeGreaterThan(0);
  });
});
