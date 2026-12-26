import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import ennemis from '../../content/fairy/ennemis.json';
import { atterrir, aUneActionEnAttente, choisirActionIA, creerCombat, creerHasard, debuterTour, estEnrage, executerAction, passerTour, tourImpose, unite } from '../../src/combat/index.js';

const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));
const natsu = { id: 'natsu', nom: 'Natsu', stats: { pv: 9999, pm: 999, force: 60, vitesse: 12 }, actions: ['attaque', 'poing_acier_dragon', 'defense'] };
const lucy = { id: 'lucy', nom: 'Lucy', genre: 'feminin', stats: { pv: 9999, pm: 200, force: 40, vitesse: 12 }, actions: ['attaque', 'defense'] };
const combat = (heros, ids, o = {}) => creerCombat({ heros, ennemis: ids.map((id) => E[id]), actions, hasard: creerHasard(5), renforts: { virgo_comte: E.virgo_comte }, ...o });

/** Un tour ; `choix(u)` : ce que fait un héros (rien : il se défend). */
function jouer(c, choix = () => null) {
  const u = debuterTour(c);
  if (aUneActionEnAttente(u)) return { u, evts: atterrir(c, u.id) };
  const a = u.camp === 'ennemis' ? choisirActionIA(c, u.id) : { acteurId: u.id, actionId: 'defense', cibleId: u.id, ...choix(u) };
  return { u, evts: a.actionId ? executerAction(c, a) : passerTour(c, u.id) };
}
const jusqua = (c, id, choix) => {
  for (;;) {
    const t = jouer(c, choix);
    if (t.u.id === id) return t;
  }
};
const types = (evts) => evts.map((e) => e.type);

describe('les frères Vanish', () => {
  const contre = (actionId, cibleId = 'frere_poele') => () => ({ actionId, cibleId });

  it('la poêle arrête tout, sauf le Poing d\'acier du dragon ; la garde revient au bout de cinq de ses tours', () => {
    const c = combat([natsu], ['frere_poele', 'frere_sauteur']);
    const grand = unite(c, 'frere_poele');
    expect(types(jusqua(c, 'natsu', contre('attaque')).evts)).toContain('bloque');
    expect(grand.pv).toBe(grand.pvMax);
    const { evts } = jusqua(c, 'natsu', contre('poing_acier_dragon'));
    expect(types(evts)).toEqual(expect.arrayContaining(['brise', 'degats']));
    expect(grand.pv).toBeLessThan(grand.pvMax);
    const tours = [];
    while (!grand.protection) tours.push(jouer(c));
    expect(tours.filter((t) => t.u.id === 'frere_poele')).toHaveLength(5);
    expect(types(tours.at(-1).evts)).toContain('garde_reprise');
  });

  it('on ne peut étourdir ni l\'un ni l\'autre', () => {
    const c = combat([natsu], ['frere_poele', 'frere_sauteur']);
    unite(c, 'frere_sauteur').pv = 550;
    let evts;
    do ({ evts } = jusqua(c, 'natsu', () => (unite(c, 'frere_sauteur').envol ? null : contre('poing_acier_dragon', 'frere_sauteur')())));
    while (!types(evts).includes('degats'));
    expect(types(evts)).toContain('immunise');
    expect(unite(c, 'frere_sauteur').statuts.sonne).toBe(0);
  });

  it('le dernier debout entre en furie, jamais avant', () => {
    for (const [tombe, reste] of [['frere_poele', 'frere_sauteur'], ['frere_sauteur', 'frere_poele']]) {
      const c = combat([natsu], ['frere_poele', 'frere_sauteur']);
      unite(c, reste).pv = 5; // même presque battu, il reste calme tant que son frère est là
      expect(estEnrage(unite(c, reste))).toBe(false);
      unite(c, reste).pv = unite(c, reste).pvMax;
      Object.assign(unite(c, tombe), { pv: 1, protection: 0 });
      while (unite(c, tombe).pv > 0) jusqua(c, 'natsu', () => (unite(c, tombe).envol ? null : contre('attaque', tombe)()));
      expect(estEnrage(unite(c, reste))).toBe(true);
    }
  });
});

describe('Lucy lit en se battant', () => {
  it('elle joue un tour sur deux, et commence par jouer ; les autres jouent toujours', () => {
    const c = combat([natsu, { ...lucy, lecture: true }], ['frere_sauteur']);
    unite(c, 'frere_sauteur').stats.force = 1;
    const tours = { natsu: [], lucy: [] };
    while (tours.lucy.length < 6) {
      const u = debuterTour(c);
      const evts = tourImpose(c, u.id) ?? (aUneActionEnAttente(u) ? atterrir(c, u.id) : executerAction(c, u.camp === 'ennemis' ? choisirActionIA(c, u.id) : { acteurId: u.id, actionId: 'defense', cibleId: u.id }));
      tours[u.id]?.push(evts[0].type);
    }
    expect(tours.lucy).toEqual(['action', 'tour_lecture', 'action', 'tour_lecture', 'action', 'tour_lecture']);
    expect(new Set(tours.natsu)).toEqual(new Set(['action']));
  });
});

describe('le comte Ebar', () => {
  const arrivee = { avec: 'virgo_comte', heros: natsu };

  it('n\'appelle Virgo que sous 70 % de ses PV, et Natsu arrive avec elle, une seule fois', () => {
    const c = combat([lucy], ['comte_ebar'], { arrivee });
    const comte = unite(c, 'comte_ebar');
    comte.pv = Math.ceil(comte.pvMax * 0.7);
    for (let k = 0; k < 30; k++) expect(types(jouer(c).evts)).not.toContain('renfort');
    comte.pv -= 1;
    let evts;
    do ({ evts } = jouer(c));
    while (!types(evts).includes('renfort'));
    expect(evts.find((e) => e.type === 'rejoint').cible).toBe('natsu');
    expect(unite(c, 'natsu')).toMatchObject({ camp: 'heros', pv: natsu.stats.pv, pm: natsu.stats.pm });
    const virgo = unite(c, evts.find((e) => e.type === 'renfort').cible);
    expect(virgo.camp).toBe('ennemis');
    // Trois de ses tours, puis elle repart ; il la rappelle plus tard, sans que Natsu arrive deux fois.
    let tours = 0;
    while (virgo.pv > 0) if (jouer(c).u === virgo) tours += 1;
    expect(tours).toBe(3);
    do ({ evts } = jouer(c));
    while (!types(evts).includes('renfort'));
    expect(types(evts)).not.toContain('rejoint');
    // Ce n'est pas un esprit de Lucy : elle ne lui fait rien gagner.
    expect(c.apparus).toEqual([]);
  });

  it('battu, il emmène Virgo : le combat est gagné', () => {
    const c = combat([lucy], ['comte_ebar'], { arrivee });
    const comte = unite(c, 'comte_ebar');
    comte.pv = 500;
    while (!c.unites.some((u) => u.modele === 'virgo_comte')) jouer(c);
    comte.pv = 1;
    while (!c.issue) jouer(c, () => (comte.envol ? null : { actionId: 'attaque', cibleId: 'comte_ebar' }));
    expect(c.issue).toBe('victoire');
  });
});
