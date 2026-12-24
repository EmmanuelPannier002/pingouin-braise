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
  composerEquipe,
  drapeauxPartie,
  equipeActive,
  equipeDeCombat,
  equipeImposee,
  equipePrincipale,
  exporterDonnees,
  ficheEquipe,
  finDeCombat,
  modeLibre,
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
const objectif = () => objectifActuel(monde.objectifs, drapeauxPartie());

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

describe('Mode libre', () => {
  const FINI = { disparition_macao: 'annoncee', colosse_vaincu: true, mage_rentre: true, appartement_lucy: true };
  const MELANGE = ['natsu', 'happy', 'mauvefeu', 'jet'];
  beforeEach(() => chargerDonnees(ancienne(FINI)));

  it('fermé avant le retour de Macao', () => {
    chargerDonnees(ancienne({ disparition_macao: 'annoncee', colosse_vaincu: true }));
    expect(modeLibre()).toBe(false);
    expect(composerEquipe(['natsu', 'jet'])).toBe(false);
    expect(partie.equipe).toEqual(PRINCIPALE);
  });

  it('ouvert dans une partie où le mont Hakobe était déjà fini ; Macao peut repartir et le reste après un rechargement', () => {
    expect(composerEquipe(['jet', 'mauvefeu', 'happy', 'natsu'])).toBe(true);
    expect(partie.equipe).toEqual(MELANGE);
    expect(equipeActive()).toBe('libre');
    chargerDonnees(JSON.parse(JSON.stringify(exporterDonnees())));
    expect(partie.equipe).toEqual(MELANGE);
    expect(equipeDeCombat()).toHaveLength(4);
    expect(partie.heros.natsu).toMatchObject({ niveau: 3, xp: 1300, pv: 77 });
  });

  it("refuse une équipe vide, trop grande, en double, ou avec quelqu'un qui n'est pas disponible", () => {
    for (const ids of [[], ['natsu', 'lucy', 'happy', 'jet', 'droy'], ['natsu', 'natsu'], ['natsu', 'grey']]) expect(composerEquipe(ids)).toBe(false);
    expect(partie.equipe).toEqual(PRINCIPALE);
  });

  it("retrouver Natsu, Lucy et Happy, c'est retrouver l'équipe de l'histoire", () => {
    composerEquipe(MELANGE);
    composerEquipe(['levy', 'droy']);
    expect(equipePrincipale()).toEqual(PRINCIPALE);
    composerEquipe(['lucy', 'happy', 'natsu']);
    expect(equipeActive()).toBeNull();
    expect(partie.equipe).toEqual(PRINCIPALE);
    expect(partie.histoire.equipe_attente).toBeNull();
  });

  it('Jet, Droy et Reby réunis sont Shadow Gear ; Makarov et Mirajane se partagent les mêmes équipes', () => {
    composerEquipe(['droy', 'levy', 'jet']);
    expect(equipeActive()).toBe('shadow_gear');
    composerEquipe(MELANGE);
    changerEquipe('shadow_gear');
    expect(partie.equipe).toEqual(SHADOW);
    changerEquipe(null);
    expect(partie.equipe).toEqual(PRINCIPALE);
  });

  it("l'étoile demande la bonne équipe pour le comte", () => {
    partie.histoire.comte_ebar = 'acceptee';
    expect(objectif().lieu).toBe('shirotsume');
    composerEquipe(MELANGE);
    expect(objectif()).toMatchObject({ lieu: 'magnolia', texte: expect.stringMatching(/Mirajane/) });
  });

  it('les drapeaux disent qui est en route', () => {
    composerEquipe(MELANGE);
    expect(drapeauxPartie()).toMatchObject({ mage_rentre: true, 'avec:happy': true, 'avec:mauvefeu': true, 'en_route:libre': true });
    expect(drapeauxPartie()['avec:lucy']).toBeUndefined();
  });

  it('chaque héros proposé existe, comme ceux des équipes toutes prêtes et des missions', () => {
    const { membres, raccourcis } = guilde.modeLibre;
    const ids = heros.map((h) => h.id);
    for (const id of membres) expect(ids).toContain(id);
    for (const id of [...raccourcis.flatMap((r) => r.membres), ...missions.flatMap((m) => [...(m.avec ?? []), ...(m.auMoins ?? [])])]) expect(membres).toContain(id);
  });
});
