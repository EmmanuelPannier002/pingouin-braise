import { describe, expect, it } from 'vitest';
import { actionsDisponibles, atterrir, chanceEsquive, creerCombat, debuterTour, executerAction, unite } from '../../src/combat/index.js';
import { equiper } from '../../src/progression/equipement.js';
import { creerEtatHeros, definitionCombat, statsDuHeros } from '../../src/progression/progression.js';
import actions from '../../content/fairy/actions.json';
import equipements from '../../content/fairy/equipements.json';
import ennemis from '../../content/fairy/ennemis.json';
import heros from '../../content/fairy/heros.json';
import shirotsume from '../../content/fairy/shirotsume.json';
import ville from '../../content/fairy/ville.json';
import hargeon from '../../content/fairy/hargeon.json';

const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const EQ = parId(equipements);
const bandit = parId(ennemis).bandit;
const FOULARDS = equipements.filter((e) => e.type === 'foulard').map((e) => e.id);

/** Happy seul contre un bandit, avec ce foulard (ou rien) ; il connaît déjà la Lévitation. */
function combat(foulard) {
  const etat = { ...creerEtatHeros(H.happy), niveau: 4, pv: 999, pm: 999, equipement: foulard ? [foulard] : [] };
  return creerCombat({ heros: [definitionCombat(H.happy, etat, EQ)], ennemis: [{ ...bandit, stats: { ...bandit.stats, pv: 999, vitesse: 1 } }], actions, hasard: () => 0.5 });
}

describe('Les foulards de Happy', () => {
  it('seul Happy les porte, un à la fois', () => {
    expect(FOULARDS).toHaveLength(4);
    for (const id of FOULARDS) {
      const vide = (h) => ({ ...creerEtatHeros(H[h]), equipement: [] });
      expect(equiper(H.natsu, vide('natsu'), { [id]: 1 }, EQ[id], EQ).raison).toBe('pour');
      expect(equiper(H.happy, vide('happy'), { [id]: 1 }, EQ[id], EQ).ok).toBe(true);
      expect(equiper(H.happy, { ...vide('happy'), equipement: ['foulard_leger'] }, { [id]: 1 }, EQ[id], EQ).raison).toBe('plein');
    }
  });

  it('seul le douillet est en vente, à 2 000 joyaux, à Shirotsume', () => {
    const couturiere = shirotsume.magasinVetements.personnages.find((p) => p.service === 'tenue');
    expect(couturiere.articles).toEqual(['foulard_douillet']);
    expect(EQ.foulard_douillet.prix).toBe(2000);
    const ailleurs = JSON.stringify([ville, hargeon]);
    for (const id of FOULARDS) expect(ailleurs).not.toContain(id);
  });

  it('douillet : +4 en défense et en esprit', () => {
    const nu = creerEtatHeros(H.happy);
    const [a, b] = [nu, { ...nu, equipement: ['foulard_douillet'] }].map((e) => statsDuHeros(H.happy, e, EQ));
    expect(b).toEqual({ ...a, defense: a.defense + 4, esprit: a.esprit + 4 });
  });

  it("courants d'air : +10 points d'esquive, sans dépasser le maximum", () => {
    const [sans, avec] = [null, 'foulard_courants_air'].map((f) => unite(combat(f), 'happy'));
    const attaquant = { stats: { vitesse: 20 } };
    expect(chanceEsquive(attaquant, avec) - chanceEsquive(attaquant, sans)).toBeCloseTo(0.1);
    expect(chanceEsquive({ stats: { vitesse: -99 } }, avec)).toBe(0.3);
  });

  it('aviateur : le Vol fait 25 % de dégâts en plus, pas le Coup de patte', () => {
    const degats = (foulard, actionId) => {
      const etat = combat(foulard);
      debuterTour(etat);
      let evts = executerAction(etat, { acteurId: 'happy', actionId, cibleId: 'bandit' });
      if (actionId === 'vol') {
        while (debuterTour(etat).id !== 'happy') executerAction(etat, { acteurId: 'bandit', actionId: 'defense', cibleId: 'bandit' });
        evts = atterrir(etat, 'happy');
      }
      return evts.find((e) => e.type === 'degats').montant;
    };
    expect(degats('foulard_aviateur', 'coup_de_patte')).toBe(degats(null, 'coup_de_patte'));
    expect(degats('foulard_aviateur', 'vol') / degats(null, 'vol')).toBeCloseTo(1.25, 1);
  });

  it('léger : Vol et Lévitation coûtent un quart de moins, à la liste comme au lancement', () => {
    const etat = combat('foulard_leger');
    debuterTour(etat);
    const cout = Object.fromEntries(actionsDisponibles(etat, 'happy').map((a) => [a.id, a.cout]));
    expect(cout).toMatchObject({ vol: 6, levitation: 12, poisson: actions.poisson.cout });
    const { pm } = unite(etat, 'happy');
    executerAction(etat, { acteurId: 'happy', actionId: 'levitation', cibleId: 'happy' });
    expect(unite(etat, 'happy').pm).toBe(pm - 12);
  });
});
