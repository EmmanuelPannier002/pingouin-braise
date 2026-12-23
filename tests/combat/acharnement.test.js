import { describe, expect, it } from 'vitest';
import {
  atterrir, aUneActionEnAttente, choisirActionIA, ciblesPossibles, creerCombat, creerHasard, debuterTour, executerAction, passerTour, tourImpose, unite, VISEES_DE_SUITE_MAX,
} from '../../src/combat/index.js';
import actions from '../../content/fairy/actions.json';
import heros from '../../content/fairy/heros.json';
import ennemis from '../../content/fairy/ennemis.json';

const H = Object.fromEntries(heros.map((d) => [d.id, d]));
const E = Object.fromEntries(ennemis.map((d) => [d.id, d]));
const solide = (d) => ({ ...d, stats: { ...d.stats, pv: 99999 } });

const combat = (graine, listeEnnemis, equipe = ['natsu', 'happy', 'lucy']) =>
  creerCombat({ heros: equipe.map((id) => solide(H[id])), ennemis: listeEnnemis.map((id) => solide(E[id])), actions, hasard: creerHasard(graine) });

function forcerTour(etat, id) {
  for (const u of etat.unites) u.attente = u.id === id ? 0 : 9999;
  return debuterTour(etat);
}

/** Joue `tours` tours (Happy s'envole dès qu'il peut) ; renvoie les héros frappés seuls, dans l'ordre. */
function frappes(etat, tours = 150) {
  const vus = [];
  for (let i = 0; i < tours && !etat.issue; i++) {
    const u = debuterTour(etat);
    if (tourImpose(etat, u.id)) continue;
    if (aUneActionEnAttente(u)) {
      const [e] = atterrir(etat, u.id);
      if (u.camp === 'ennemis') vus.push(e.cibles[0]);
    } else if (u.camp === 'heros') {
      const vol = u.modele === 'happy' && ciblesPossibles(etat, u.id, 'vol')[0];
      if (vol && u.pm >= actions.vol.cout) executerAction(etat, { acteurId: u.id, actionId: 'vol', cibleId: vol });
      else passerTour(etat, u.id);
    } else {
      const choix = choisirActionIA(etat, u.id);
      if (!choix.actionId) passerTour(etat, u.id);
      else {
        executerAction(etat, choix);
        const a = actions[choix.actionId];
        if (a.cible === 'ennemi' && !a.effet.puis) vus.push(choix.cibleId);
      }
    }
  }
  return vus;
}

const plusLongueSerie = (liste) => {
  let max = 0;
  let n = 0;
  liste.forEach((id, i) => {
    n = id === liste[i - 1] ? n + 1 : 1;
    max = Math.max(max, n);
  });
  return max;
};

describe('les ennemis ne s’acharnent pas sur un héros', () => {
  it.each([
    ['un ours et deux tigres', ['ours_blanc', 'tigre_sabre', 'tigre_sabre']],
    ['le Balkan, qui bondit', ['colosse_neige']],
    ['le Balkan furieux, qui se concentre, et ses ours', ['ours_blanc', 'colosse_furieux', 'ours_blanc']],
    ['Bora furieux et deux faux mages, dont le feu ne peut rien contre Natsu', ['faux_mage_feu', 'bora_furieux', 'faux_mage_feu']],
  ])('%s : jamais plus de deux attaques ciblées de suite', (_, liste) => {
    for (let graine = 1; graine <= 40; graine++) {
      const etat = combat(graine, liste);
      // Affaiblis dès le départ : les boss utilisent aussi leurs attaques préparées.
      for (const u of etat.unites) if (u.camp === 'ennemis') u.pv = Math.round(u.pvMax * 0.45);
      const vus = frappes(etat);
      expect(vus.length).toBeGreaterThan(8);
      expect(plusLongueSerie(vus)).toBeLessThanOrEqual(VISEES_DE_SUITE_MAX);
    }
  });

  it('un héros seul reste visé à chaque fois', () => {
    expect(new Set(frappes(combat(3, ['tigre_sabre'], ['lucy']), 40))).toEqual(new Set(['lucy']));
  });

  it('un héros affaibli n’est pas visé plus souvent que les autres', () => {
    let lucy = 0;
    for (let graine = 1; graine <= 1500; graine++) {
      const etat = combat(graine, ['tigre_sabre']);
      unite(etat, 'lucy').pv = 5;
      forcerTour(etat, 'tigre_sabre');
      if (choisirActionIA(etat, 'tigre_sabre').cibleId === 'lucy') lucy += 1;
    }
    expect(lucy / 1500).toBeGreaterThan(0.28);
    expect(lucy / 1500).toBeLessThan(0.39);
  });
});
