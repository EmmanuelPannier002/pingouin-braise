import { beforeEach, describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import ennemis from '../../content/fairy/ennemis.json';
import missions from '../../content/fairy/missions.json';
import monde from '../../content/fairy/monde.json';
import peche from '../../content/fairy/peche.json';
import { bloque } from '../../src/engine/collisions.js';
import { PLAN_CASCADE } from '../../src/worlds/fairy/decorCascade.js';
import { equipeConvient, missionsDuTableau } from '../../src/worlds/fairy/missions.js';
import { objectifActuel } from '../../src/worlds/fairy/objectifs.js';
import { avancerHistoire, chargerDonnees, composerEquipe, drapeauxPartie, equipeDeCombat, exporterDonnees, nouvellesDonnees, partie, rendreMission } from '../../src/worlds/fairy/partie.js';
import { ZONE_QUARTIER, PORTE_CABANE, CABANE } from '../../src/worlds/fairy/quartierPecheurs.js';

const mission = missions.find((m) => m.id === peche.mission);
/** Une partie d'avant cette quête, le mont Hakobe fini. */
const ancienne = () => {
  const d = nouvellesDonnees();
  d.equipe = ['natsu', 'happy', 'lucy'];
  d.histoire = { ...d.histoire, imposteur_hargeon: 'terminee', hargeon_jour: true, lucy_membre: true, disparition_macao: 'annoncee', colosse_vaincu: true, mage_rentre: true, appartement_lucy: true };
  for (const h of Object.values(d.heros)) delete h.techniques;
  return JSON.parse(JSON.stringify(d));
};
const happy = () => equipeDeCombat().find((h) => h.id === 'happy');
const objectif = () => objectifActuel(monde.objectifs, drapeauxPartie());

describe("Let's Fishing", () => {
  beforeEach(() => chargerDonnees(ancienne()));

  it("l'annonce n'apparaît qu'une fois le mont Hakobe fini, aussi dans une ancienne partie", () => {
    const ids = (histoire) => missionsDuTableau(missions, 'rez', histoire).map((m) => m.id);
    expect(ids({ lucy_membre: true })).not.toContain(peche.mission);
    expect(ids(partie.histoire)).toContain(peche.mission);
    expect(mission.recompense).toBe(3000);
  });

  it('il faut Happy, et les autres places sont libres', () => {
    expect(equipeConvient(mission, ['happy', 'jet', 'levy', 'droy'])).toBe(true);
    expect(equipeConvient(mission, ['natsu', 'lucy'])).toBe(false);
  });

  it('huit poissons volants, immunisés contre la terre, qui volent puis frappent', () => {
    const poisson = ennemis.find((e) => e.id === 'poisson_volant');
    expect(peche.combats.poissons_volants.ennemis).toEqual(Array(8).fill('poisson_volant'));
    expect(poisson.resistances?.terre ?? poisson.resistancesElements?.terre).toBe(100);
    expect(actions.plongeon_poisson.effet.type).toBe('envol');
  });

  it('la récompense : 3 000 joyaux, 5 potions et le sort de Happy, une seule fois', () => {
    const avant = { joyaux: partie.guilde.joyaux, potions: partie.objets.potion ?? 0 };
    expect(happy().actions ?? []).not.toContain('poisson_volant');
    rendreMission(peche.mission);
    rendreMission(peche.mission);
    expect(partie.guilde.joyaux).toBe(avant.joyaux + 3000);
    expect(partie.objets.potion).toBe(avant.potions + 5);
    expect(partie.heros.happy.techniques).toEqual(['poisson_volant']);
    expect(happy().actions).toContain('poisson_volant');
    // Le sort survit à la sauvegarde et au changement d'équipe.
    chargerDonnees(JSON.parse(JSON.stringify(exporterDonnees())));
    expect(composerEquipe(['jet', 'happy'])).toBe(true);
    expect(happy().actions).toContain('poisson_volant');
  });

  it("l'objectif guide chez le client, mais jamais vers la cascade", () => {
    avancerHistoire(peche.mission, 'acceptee');
    expect(objectif().lieu).toBe('hargeon');
    avancerHistoire(peche.mission, 'indice');
    expect(objectif().texte).toContain('indice');
    expect(objectif().lieu).toBeUndefined();
    avancerHistoire(peche.mission, 'poissons');
    expect(objectif().lieu).toBe('hargeon');
    avancerHistoire(peche.mission, 'terminee');
    expect(objectif().texte).not.toContain('Fishing');
  });

  it("la cascade n'est pas un lieu de la carte, et elle est loin de tout", () => {
    expect(monde.lieux.some((l) => /cascade/i.test(`${l.id} ${l.nom}`))).toBe(false);
    const [x, y] = monde.secrets.cascade.position;
    for (const l of monde.lieux) expect(Math.hypot(l.position[0] - x, l.position[1] - y)).toBeGreaterThan(150);
    for (const r of monde.routes.flat()) expect(Math.hypot(r[0] - x, r[1] - y)).toBeGreaterThan(20);
    // À la source de la rivière de l'ouest, comme le dit la chanson.
    const source = monde.rivieres[1][0];
    expect(Math.hypot(source[0] - x, source[1] - y)).toBeLessThan(20);
    // On passe entre les rochers : aucun ne bouche l'entrée.
    for (const [dx, dz, l] of monde.secrets.cascade.rochers) expect(Math.hypot(dx, dz - 0.2)).toBeGreaterThan(l * 0.42 + 0.3);
  });

  it('les personnages qui parlent sont toujours là : Happy, le client et Mirajane', () => {
    const presents = ['Happy', peche.client.nom, 'Mirajane'];
    for (const l of [...Object.values(peche.scenes).flat(), ...mission.histoire.scene].filter((r) => r.qui)) {
      expect(presents).toContain(l.qui);
      for (const a of [l.a ?? []].flat().filter(Boolean)) expect(presents).toContain(a);
    }
  });

  it("on parle au client par-dessus son établi, sans avoir à en faire le tour", () => {
    const devant = 1.4 - 0.4; // le bord de l'établi (z = -1.4), moins la place du joueur
    expect(peche.client.portee).toBeGreaterThan(-peche.client.position[1] - devant + 0.3);
  });

  it('on peut marcher jusqu\'à la porte de la cabane et au bord du bassin', () => {
    const { x, z } = PORTE_CABANE;
    expect(bloque(x, z, { zones: [ZONE_QUARTIER], obstacles: [] })).toBe(false);
    expect(z).toBeGreaterThan(CABANE.z + CABANE.p / 2 + 0.6);
    expect(PLAN_CASCADE.points.bassin.z).toBeGreaterThan(PLAN_CASCADE.bornes.z1);
  });
});
