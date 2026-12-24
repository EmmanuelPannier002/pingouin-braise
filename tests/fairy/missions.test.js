import { describe, expect, it } from 'vitest';
import missions from '../../content/fairy/missions.json';
import ennemis from '../../content/fairy/ennemis.json';
import {
  creerEtatGuilde,
  equipeConvient,
  estAccomplie,
  FILTRES,
  filtrerMissions,
  formaterJoyaux,
  missionsDuTableau,
  peutAccepter,
  peutMonterALEtage,
  recompenseMission,
  terminerMission,
} from '../../src/worlds/fairy/missions.js';

const m = (id, rang, recompense, etage = 'rez') => ({ id, rang, recompense, etage });

describe('missions de guilde', () => {
  it('le mur de quêtes et l\'étage ont chacun leurs missions, triées par rang', () => {
    const liste = [m('b', 'B', 10), m('d', 'D', 5), m('s', 'S', 99, 'etage'), m('c', 'C', 1)];
    expect(missionsDuTableau(liste, 'rez').map((x) => x.id)).toEqual(['d', 'c', 'b']);
    expect(missionsDuTableau(liste, 'etage').map((x) => x.id)).toEqual(['s']);
  });

  it('un nouveau mage ne peut ni monter à l\'étage ni prendre une quête S', () => {
    const etat = creerEtatGuilde();
    expect(peutMonterALEtage(etat)).toBe(false);
    expect(peutAccepter(m('s', 'S', 1, 'etage'), etat)).toEqual({ ok: false, raison: 'rang_s' });
    expect(peutAccepter(m('d', 'D', 1), etat).ok).toBe(true);
    expect(peutAccepter(m('s', 'S', 1, 'etage'), { ...etat, rang: 'S' }).ok).toBe(true);
  });

  it('une mission réussie rapporte sa récompense, sans modifier l\'ancien état', () => {
    const etat = creerEtatGuilde();
    const mission = m('d', 'D', 20000);
    const apres = terminerMission(etat, mission);
    expect(apres.joyaux).toBe(20000);
    expect(estAccomplie(mission, apres)).toBe(true);
    expect(estAccomplie(mission, etat)).toBe(false);
    const encore = terminerMission(apres, mission);
    expect(encore.joyaux).toBe(40000);
    expect(encore.accomplies).toEqual(['d']);
  });

  it('la récompense du comte passe à 2 millions une fois Kaby Melon rencontré', () => {
    const comte = missions.find((m) => m.id === 'comte_ebar');
    expect(recompenseMission(comte)).toBe(200000);
    expect(recompenseMission(comte, { melon_rencontre: true })).toBe(2000000);
    expect(terminerMission(creerEtatGuilde(), comte, { melon_rencontre: true }).joyaux).toBe(2000000);
  });

  it('formate les joyaux par milliers', () => {
    expect(formaterJoyaux(150000)).toBe('150\u202f000');
    expect(formaterJoyaux(500)).toBe('500');
  });

  it('le tableau montre d\'abord ce qui n\'est pas terminé, puis les terminées ou toutes', () => {
    const liste = [m('a', 'D', 1), m('b', 'D', 2), m('c', 'C', 3)];
    const etat = { ...creerEtatGuilde(), accomplies: ['b'] };
    const ids = (filtre) => filtrerMissions(liste, filtre, etat).map((x) => x.id);
    expect(FILTRES[0]).toBe('en_cours');
    expect(ids('en_cours')).toEqual(['a', 'c']);
    expect(ids('terminees')).toEqual(['b']);
    expect(ids('toutes')).toEqual(['a', 'b', 'c']);
  });

  it('les missions du contenu sont valides', () => {
    const idsEnnemis = new Set(ennemis.map((e) => e.id));
    const ids = new Set();
    for (const mission of missions) {
      expect(ids.has(mission.id)).toBe(false);
      ids.add(mission.id);
      expect(['D', 'C', 'B', 'A', 'S']).toContain(mission.rang);
      expect(mission.recompense).toBeGreaterThan(0);
      // Une mission de l'histoire n'a pas de combat direct : on part en voyage.
      if (mission.histoire) continue;
      expect(mission.combat.ennemis.length).toBeGreaterThan(0);
      for (const e of mission.combat.ennemis) expect(idsEnnemis.has(e)).toBe(true);
    }
    // Au début, un seul avis au tableau : l'imposteur de Hargeon. Deux autres quand Lucy est dans la guilde.
    expect(missionsDuTableau(missions, 'rez').map((m) => m.id)).toEqual(['imposteur_hargeon']);
    expect(missionsDuTableau(missions, 'rez', { lucy_membre: true }).map((m) => m.id)).toEqual(['bandits_foret', 'imposteur_hargeon', 'disparition_macao']);
    // La quête du comte arrive une fois Macao rentré, aussi dans les parties où le mont Hakobe était déjà fini.
    const apres = missionsDuTableau(missions, 'rez', { lucy_membre: true, mage_rentre: true });
    expect(apres.map((m) => m.id)).toEqual(['bandits_foret', 'imposteur_hargeon', 'lets_fishing', 'disparition_macao', 'comte_ebar']);
    const comte = apres.at(-1);
    expect(comte.recompense).toBe(200000);
    expect(comte.avec).toEqual(['natsu', 'lucy', 'happy']);
    // L'affiche ne dit rien du caractère du comte : c'est Lucy qui réagit en acceptant.
    expect(`${comte.titre} ${comte.description}`).not.toMatch(/pervers|obsédé/);
    expect(comte.histoire.scene.some((l) => l.qui === 'Lucy' && /pervers obsédé/.test(l.texte))).toBe(true);
  });
});

describe("l'équipe exigée par une mission", () => {
  it('« avec » : exactement ces héros, dans n\'importe quel ordre', () => {
    const mission = { avec: ['natsu', 'lucy', 'happy'] };
    expect(equipeConvient(mission, ['happy', 'natsu', 'lucy'])).toBe(true);
    expect(equipeConvient(mission, ['natsu', 'lucy'])).toBe(false);
    expect(equipeConvient(mission, ['natsu', 'lucy', 'happy', 'jet'])).toBe(false);
    expect(equipeConvient(mission, ['natsu', 'lucy', 'jet'])).toBe(false);
  });

  it('« auMoins » : ces héros, et qui on veut avec eux', () => {
    const mission = { auMoins: ['happy'] };
    expect(equipeConvient(mission, ['jet', 'happy', 'droy', 'levy'])).toBe(true);
    expect(equipeConvient(mission, ['natsu', 'lucy'])).toBe(false);
  });

  it('sans exigence, toutes les équipes conviennent', () => {
    expect(equipeConvient({}, ['jet'])).toBe(true);
  });
});
