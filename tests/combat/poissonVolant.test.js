import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import ennemis from '../../content/fairy/ennemis.json';
import heros from '../../content/fairy/heros.json';
import { atterrir, calculerDegats, choisirActionIA, ciblesPossibles, creerCombat, creerHasard, debuterTour, executerAction, passerTour } from '../../src/combat/index.js';
import { actionsDuHeros, apprendreTechnique, creerEtatHeros, definitionCombat, statsAuNiveau } from '../../src/progression/progression.js';

const H = Object.fromEntries(heros.map((h) => [h.id, h]));
const milieu = () => 0.5;
const poisson = ennemis.find((e) => e.id === 'poisson_volant');
const sage = { id: 'sage', nom: 'Sage', stats: { pv: 9999, vitesse: 10 }, actions: ['attaque'] };
const happyQuiSait = (niveau = 5) => definitionCombat(H.happy, { ...apprendreTechnique(creerEtatHeros(H.happy), 'poisson_volant'), niveau, pv: 9999, pm: 9999 });

/** Joue jusqu'au tour de `u` : les autres passent. */
function tourDe(c, u) {
  let actif = debuterTour(c);
  while (actif !== u) {
    passerTour(c, actif.id);
    actif = debuterTour(c);
  }
}

describe('Poisson volant', () => {
  const lancer = (cible = 'natsu') => {
    const natsu = definitionCombat(H.natsu, { ...creerEtatHeros(H.natsu), niveau: 5, pv: 10, pm: 50 });
    const c = creerCombat({ heros: [happyQuiSait(), natsu], ennemis: [sage], actions, hasard: milieu });
    const [happy, ami] = c.unites;
    happy.pv = 5;
    const pm = happy.pm;
    tourDe(c, happy);
    executerAction(c, { acteurId: 'happy', actionId: 'poisson_volant', cibleId: cible });
    return { c, happy, ami, cout: pm - happy.pm };
  };

  it("s'envole, lâche un premier poisson sans se poser, puis un deuxième en se posant", () => {
    const { c, happy, ami, cout } = lancer();
    expect(cout).toBe(2 * actions.poisson.cout);
    expect(happy.envol).toBeTruthy();
    const soin = 3 * happy.stats.magie;

    tourDe(c, happy);
    const premier = atterrir(c, 'happy');
    expect(premier[0]).toMatchObject({ type: 'atterrissage', reste: true, cibles: ['natsu'] });
    expect(ami.pv).toBe(10 + soin);
    expect(happy.envol).toBeTruthy();
    expect(ciblesPossibles({ ...c, actifId: 'sage' }, 'sage', 'attaque')).not.toContain('happy');

    tourDe(c, happy);
    const second = atterrir(c, 'happy');
    expect(second[0].reste).toBeUndefined();
    expect(ami.pv).toBe(10 + 2 * soin);
    expect(happy.envol).toBeNull();
  });

  it("se rabat sur lui-même si l'allié est tombé entre deux poissons, et vaut le double sur lui", () => {
    const { c, happy, ami } = lancer();
    tourDe(c, happy);
    ami.pv = 0;
    const evts = atterrir(c, 'happy');
    expect(evts[0].cibles).toEqual(['happy']);
    expect(happy.pv).toBe(Math.min(happy.pvMax, 5 + 6 * happy.stats.magie));
  });

  it('un envol ordinaire se pose toujours au premier retour', () => {
    const c = creerCombat({ heros: [happyQuiSait()], ennemis: [sage], actions, hasard: milieu });
    const [happy] = c.unites;
    tourDe(c, happy);
    executerAction(c, { acteurId: 'happy', actionId: 'vol', cibleId: 'sage' });
    tourDe(c, happy);
    expect(atterrir(c, 'happy')[0].reste).toBeUndefined();
    expect(happy.envol).toBeNull();
  });

  it("ne s'apprend que par la quête, à aucun niveau, et une seule fois", () => {
    const neuf = { ...creerEtatHeros(H.happy), niveau: 8 };
    expect(actionsDuHeros(H.happy, neuf)).not.toContain('poisson_volant');
    const instruit = apprendreTechnique(neuf, 'poisson_volant');
    expect(actionsDuHeros(H.happy, instruit)).toContain('poisson_volant');
    expect(actionsDuHeros(H.happy, instruit).at(-1)).toBe('defense');
    expect(apprendreTechnique(instruit, 'poisson_volant')).toBe(instruit);
  });
});

describe('Les poissons volants sauvages', () => {
  const equipe = (niveau) => ['natsu', 'happy', 'lucy', 'levy'].map((id) => definitionCombat(H[id], { ...creerEtatHeros(H[id]), niveau, pv: 9999, pm: 9999 }));

  it("s'envolent puis frappent, sans jamais rester au sol pour gifler", () => {
    const c = creerCombat({ heros: equipe(8), ennemis: Array(8).fill(poisson), actions, hasard: creerHasard(3) });
    let actif = debuterTour(c);
    while (actif.camp === 'heros') {
      passerTour(c, actif.id);
      actif = debuterTour(c);
    }
    expect(choisirActionIA(c, actif.id).actionId).toBe('plongeon_poisson');
  });

  it('ne craignent aucun sort de terre', () => {
    const c = creerCombat({ heros: equipe(8), ennemis: [poisson], actions, hasard: milieu });
    expect(calculerDegats(c.unites[3], c.unites[4], actions.script_pierre.effet, milieu).montant).toBe(0);
  });

  it("à huit, une seule vague couche une équipe de niveau 3, mais pas une équipe de niveau 7", () => {
    const vague = (niveau) => {
      const c = creerCombat({ heros: equipe(niveau), ennemis: [poisson], actions, hasard: milieu });
      const cibles = c.unites.slice(0, 4);
      const coup = cibles.reduce((s, u) => s + calculerDegats(c.unites[4], u, actions.plongeon_poisson.effet.puis, milieu).montant, 0) / 4;
      return { coup, pv: cibles.reduce((s, u) => s + u.pvMax, 0) };
    };
    const faible = vague(3);
    const prete = vague(7);
    expect(8 * faible.coup).toBeGreaterThan(faible.pv);
    expect(8 * prete.coup).toBeLessThan(prete.pv);
    // Personne ne tombe d'un seul coup à ce niveau.
    for (const id of ['natsu', 'happy', 'lucy', 'levy']) expect(statsAuNiveau(H[id], 7).pv).toBeGreaterThan(prete.coup);
  });
});
