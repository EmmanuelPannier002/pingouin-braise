import { describe, expect, it } from 'vitest';
import foret from '../../content/fairy/foret.json';
import ennemis from '../../content/fairy/ennemis.json';
import actions from '../../content/fairy/actions.json';
import guilde from '../../content/fairy/guilde.json';
import missions from '../../content/fairy/missions.json';
import { chargerDonnees, nouvellesDonnees, partie } from '../../src/worlds/fairy/partie.js';
import { chemin } from '../../src/engine/collisions.js';
import { PLANS_FORET } from '../../src/worlds/fairy/decorForet.js';

const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));

describe('Bois de Magnolia', () => {
  it('tous les bandits existent, avec des attaques connues', () => {
    const rodeurs = [...foret.rodeurs, ...foret.fond.rodeurs];
    const ids = [...rodeurs.flatMap((r) => r.ennemis ?? foret.groupes[r.groupe].parmi), ...foret.combats.chef_bandits.ennemis];
    for (const id of ids) for (const a of E[id].actions) expect(actions[a]).toBeTruthy();
    expect(missions.some((m) => m.id === foret.mission)).toBe(true);
  });

  it.each([['foret', foret], ['foret_fond', foret.fond]])("%s : on peut aller à pied de l'entrée à chaque bandit, à chaque coffre et au bout", (zone, lieu) => {
    const { points, coffres, hors } = PLANS_FORET[zone];
    const carte = { zones: [], obstacles: [], libre: (x, z) => hors(x, z) < 0 };
    const [x, z] = points.arrivee;
    const buts = [...lieu.rodeurs, ...Object.values(coffres).map((c) => ({ x: c.x, z: c.z + 1.1 }))];
    if (points.passage) buts.push({ x: 0, z: points.passage });
    if (points.lacryma) buts.push({ x: points.lacryma.x - 1.1, z: points.lacryma.z + 0.6 });
    for (const b of buts) expect(chemin({ x, z }, { x: b.x, z: b.z }, carte, { limite: 40000 }), JSON.stringify(b)).toBeTruthy();
    expect(Object.keys(lieu.coffres)).toEqual(Object.keys(coffres));
  });

  it('les coffres déjà ouverts dans une ancienne partie gardent leur nom', () => {
    expect(Object.keys(foret.coffres)).toEqual(['foret_ouest', 'foret_est']);
  });

  it('la lacryma est à l\'écart du chef : on peut souffler', () => {
    const { lacryma } = PLANS_FORET.foret_fond.points;
    const chef = foret.fond.rodeurs.find((r) => r.boss);
    expect(Math.hypot(lacryma.x - chef.x, lacryma.z - chef.z)).toBeGreaterThan(12);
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
