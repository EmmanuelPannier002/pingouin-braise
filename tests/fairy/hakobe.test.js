import { describe, expect, it } from 'vitest';
import hakobe from '../../content/fairy/hakobe.json';
import ennemis from '../../content/fairy/ennemis.json';
import actions from '../../content/fairy/actions.json';
import equipements from '../../content/fairy/equipements.json';
import objets from '../../content/fairy/objets.json';
import { calculerDegats, creerCombat, creerHasard } from '../../src/combat/index.js';
import { chemin } from '../../src/engine/collisions.js';
import { COFFRES_HAKOBE, horsSentierHakobe, POINTS_HAKOBE } from '../../src/worlds/fairy/decorHakobe.js';
import { appliquerAction, chargerDonnees, nouvellesDonnees, partie } from '../../src/worlds/fairy/partie.js';

const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));

describe('Mont Hakobe', () => {
  it('toutes les bêtes existent, avec des attaques connues', () => {
    const ids = [...hakobe.rodeurs.flatMap((r) => r.ennemis), ...Object.values(hakobe.combats).flatMap((c) => c.ennemis)];
    for (const id of ids) for (const a of E[id].actions) expect(actions[a], a).toBeTruthy();
    for (const r of hakobe.rodeurs.filter((d) => d.boss)) expect(hakobe.combats[r.boss] && hakobe.scenes[r.boss]).toBeTruthy();
  });

  it("on peut aller à pied de l'entrée à chaque bête, chaque coffre, la lacryma et la grotte", () => {
    const { lacryma, grotte } = POINTS_HAKOBE;
    const carte = { zones: [], obstacles: [{ ...lacryma, r: 0.6 }], libre: (x, z) => horsSentierHakobe(x, z) < 0 };
    const [x, z] = POINTS_HAKOBE.arrivee;
    const buts = [...hakobe.rodeurs, ...Object.values(COFFRES_HAKOBE).map((c) => ({ x: c.x, z: c.z + 1.1 })), { x: lacryma.x + 1.1, z: lacryma.z + 0.2 }, { x: grotte.x, z: grotte.z + 1.6 }];
    for (const b of buts) expect(chemin({ x, z }, { x: b.x, z: b.z }, carte, { limite: 40000 }), JSON.stringify(b)).toBeTruthy();
    expect(Object.keys(hakobe.coffres).sort()).toEqual(Object.keys(COFFRES_HAKOBE).sort());
    const connus = new Set([...objets, ...equipements].map((o) => o.id));
    for (const c of Object.values(hakobe.coffres)) for (const id of Object.keys(c)) expect(connus.has(id)).toBe(true);
  });

  it('le blizzard retire 25 % aux dégâts de feu, et seulement au feu', () => {
    const def = { id: 'a', nom: 'A', stats: { pv: 100, force: 100, defense: 0, chance: 0 }, actions: [] };
    const { unites, meteo } = creerCombat({ heros: [def], ennemis: [{ ...def, id: 'b' }], actions, hasard: creerHasard(1), meteo: hakobe.meteo });
    const degats = (element, m) => calculerDegats(unites[0], unites[1], { base: 'force', puissance: 1, element }, () => 0.5, m).montant;
    expect(degats('feu', meteo)).toBe(75);
    expect(degats('feu')).toBe(100);
    expect(degats('glace', meteo)).toBe(100);
    expect(degats(undefined, meteo)).toBe(100);
  });

  it("Lucy enlevée quitte l'équipe, garde son niveau et son équipement, et peut revenir", () => {
    chargerDonnees({ ...nouvellesDonnees(), equipe: ['natsu', 'happy', 'lucy'] });
    const avant = structuredClone(partie.heros.lucy);
    appliquerAction({ type: 'quitter', heros: 'lucy' });
    expect(partie.equipe).toEqual(['natsu', 'happy']);
    expect(partie.heros.lucy).toEqual(avant);
    appliquerAction({ type: 'rejoindre', heros: 'lucy' });
    expect(partie.equipe).toContain('lucy');
  });
});
