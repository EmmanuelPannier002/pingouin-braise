import { beforeEach, describe, expect, it } from 'vitest';
import foret from '../../content/fairy/foret.json';
import guilde from '../../content/fairy/guilde.json';
import heros from '../../content/fairy/heros.json';
import missions from '../../content/fairy/missions.json';
import monde from '../../content/fairy/monde.json';
import { objectifActuel } from '../../src/worlds/fairy/objectifs.js';
import {
  chargerDonnees,
  changerEquipe,
  equipeActive,
  equipeDeCombat,
  equipeImposee,
  equipePrincipale,
  exporterDonnees,
  ficheEquipe,
  finDeCombat,
  nouvellesDonnees,
  partie,
} from '../../src/worlds/fairy/partie.js';

const SHADOW = ['jet', 'droy', 'levy'];
const PRINCIPALE = ['natsu', 'happy', 'lucy'];
/** Une partie d'avant cette mise à jour : pas de Jet, Droy ni Levy dans les héros, pas d'équipe en attente. */
function ancienne(histoire = {}, equipe = PRINCIPALE) {
  const d = nouvellesDonnees();
  for (const id of SHADOW) delete d.heros[id];
  d.equipe = [...equipe];
  d.heros.natsu = { ...d.heros.natsu, niveau: 3, xp: 1300, pv: 77 };
  d.histoire = { ...d.histoire, lucy_membre: true, ...histoire };
  return JSON.parse(JSON.stringify(d));
}
const objectif = () => objectifActuel(monde.objectifs, partie.histoire);

describe('Shadow Gear', () => {
  beforeEach(() => chargerDonnees(ancienne()));

  it('part au niveau 1, et la première équipe revient comme elle était', () => {
    changerEquipe('shadow_gear');
    expect(partie.equipe).toEqual(SHADOW);
    expect(equipeActive()).toBe('shadow_gear');
    expect(equipePrincipale()).toEqual(PRINCIPALE);
    expect(equipeDeCombat().map((h) => h.niveau)).toEqual([1, 1, 1]);
    changerEquipe(null);
    expect(partie.equipe).toEqual(PRINCIPALE);
    expect(equipeActive()).toBeNull();
    expect(partie.heros.natsu).toMatchObject({ niveau: 3, xp: 1300, pv: 77 });
  });

  it("l'expérience va à l'équipe qui se bat, et chacune garde ses niveaux", () => {
    changerEquipe('shadow_gear');
    const unites = SHADOW.map((modele) => ({ camp: 'heros', modele, pv: 50, pm: 10, statuts: {} }));
    finDeCombat({ issue: 'victoire', unites }, [{ xp: 450 }]);
    expect(SHADOW.map((id) => partie.heros[id].niveau)).toEqual([2, 2, 2]);
    expect(PRINCIPALE.map((id) => partie.heros[id].xp)).toEqual([1300, 0, 0]);
    changerEquipe(null);
    changerEquipe('shadow_gear');
    expect(partie.heros.levy.niveau).toBe(2);
    expect(ficheEquipe('shadow_gear')).toMatchObject({ active: true, membres: [{ niveau: 2 }, { niveau: 2 }, { niveau: 2 }] });
  });

  it('garde le point de sauvegarde et la composition de ceux qui attendent (Lucy enlevée au mont Hakobe)', () => {
    chargerDonnees(ancienne({ point_controle: 'hakobe', disparition_macao: 'annoncee' }, ['natsu', 'happy']));
    changerEquipe('shadow_gear');
    expect(partie.histoire.point_controle).toBeNull();
    // On sauvegarde, on ferme, on recharge.
    chargerDonnees(JSON.parse(JSON.stringify(exporterDonnees())));
    expect(partie.equipe).toEqual(SHADOW);
    changerEquipe(null);
    expect(partie.equipe).toEqual(['natsu', 'happy']);
    expect(partie.histoire.point_controle).toBe('hakobe');
  });

  it('demander deux fois la même équipe, ou une équipe inconnue, ne change rien', () => {
    changerEquipe('shadow_gear');
    changerEquipe('shadow_gear');
    changerEquipe('inconnue');
    changerEquipe('principale');
    expect(equipePrincipale()).toEqual(PRINCIPALE);
    expect(partie.equipe).toEqual(SHADOW);
  });
});

describe('Chasse aux bandits et anciennes parties', () => {
  it('la mission impose une équipe qui existe, avec des héros et des répliques', () => {
    const m = missions.find((x) => x.id === foret.mission);
    const ids = heros.map((h) => h.id);
    for (const id of guilde.equipes[m.equipe].membres) expect(ids).toContain(id);
    expect(Object.keys(foret.scenesEquipe[m.equipe])).toEqual(Object.keys(foret.scenes));
  });

  it("quête déjà en cours : aucune équipe imposée, on la finit avec l'équipe qu'on avait", () => {
    chargerDonnees(ancienne({ bandits_foret: 'acceptee', foret_arrivee: true }));
    expect(equipeImposee(foret.mission)).toBeNull();
    expect(partie.equipe).toEqual(PRINCIPALE);
    expect(objectif().lieu).toBe('foret');
  });

  it('quête déjà finie : rien ne change, et Shadow Gear peut quand même partir', () => {
    chargerDonnees(ancienne({ bandits_foret: 'acceptee', chef_bandits_vaincu: true }));
    expect(partie.equipe).toEqual(PRINCIPALE);
    expect(partie.heros.natsu.xp).toBe(1300);
    expect(objectif().texte).toMatch(/nouvelle quête/);
    changerEquipe('shadow_gear');
    expect(partie.equipe).toEqual(SHADOW);
  });

  it("l'étoile de la carte suit l'équipe en route", () => {
    chargerDonnees(ancienne({ bandits_foret: 'acceptee', 'equipe:bandits_foret': 'shadow_gear' }));
    expect(objectif().lieu).toBe('magnolia');
    changerEquipe('shadow_gear');
    expect(objectif().lieu).toBe('foret');
    partie.histoire.chef_bandits_vaincu = true;
    expect(objectif().texte).toMatch(/Makarov/);
  });
});

describe('Macao parti pendant que son équipe attendait', () => {
  it("il ne revient pas avec elle", () => {
    chargerDonnees(ancienne({ lucy_membre: true }));
    partie.equipe = ['natsu', 'happy', 'lucy', 'mauvefeu'];
    changerEquipe('shadow_gear');
    partie.histoire = { ...partie.histoire, mage_parti: true };
    changerEquipe(null);
    expect(partie.equipe).toEqual(['natsu', 'happy', 'lucy']);
  });
});
