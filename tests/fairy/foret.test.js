import { describe, expect, it } from 'vitest';
import foret from '../../content/fairy/foret.json';
import ennemis from '../../content/fairy/ennemis.json';
import actions from '../../content/fairy/actions.json';
import guilde from '../../content/fairy/guilde.json';
import missions from '../../content/fairy/missions.json';
import { chargerDonnees, nouvellesDonnees, partie } from '../../src/worlds/fairy/partie.js';
import { chemin } from '../../src/engine/collisions.js';
import { COFFRES_FORET, horsSentier, POINTS_FORET } from '../../src/worlds/fairy/decorForet.js';

const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));

describe('Bois de Magnolia', () => {
  it('tous les bandits existent, avec des attaques connues', () => {
    const ids = [...foret.rodeurs.flatMap((r) => r.ennemis), ...foret.combats.chef_bandits.ennemis];
    for (const id of ids) for (const a of E[id].actions) expect(actions[a]).toBeTruthy();
    expect(missions.some((m) => m.id === foret.mission)).toBe(true);
  });

  it("on peut aller à pied de l'entrée à chaque bandit et à chaque coffre", () => {
    const carte = { zones: [], obstacles: [], libre: (x, z) => horsSentier(x, z) < 0 };
    const [x, z] = POINTS_FORET.arrivee;
    const buts = [...foret.rodeurs, ...Object.values(COFFRES_FORET).map((c) => ({ x: c.x, z: c.z + 1.1 }))];
    for (const b of buts) expect(chemin({ x, z }, { x: b.x, z: b.z }, carte, { limite: 40000 }), JSON.stringify(b)).toBeTruthy();
    expect(Object.keys(foret.coffres)).toEqual(Object.keys(COFFRES_FORET));
  });
});

describe('Guilde après Hargeon', () => {
  it('Erza et Wendy sont absentes, Elfman, Loki, Jet et Droy sont là', () => {
    const presents = guilde.pnj.filter((p) => !p.absent).map((p) => p.id);
    expect(presents).not.toContain('erza');
    expect(presents).not.toContain('wendy');
    expect(presents).toEqual(expect.arrayContaining(['elfman', 'loki', 'jet', 'droy']));
  });

  it('une ancienne sauvegarde où Hargeon est rendue voit les nouvelles quêtes', () => {
    const d = nouvellesDonnees();
    d.guilde.accomplies = ['imposteur_hargeon'];
    chargerDonnees(d);
    expect(partie.histoire.lucy_membre).toBe(true);
  });
});
