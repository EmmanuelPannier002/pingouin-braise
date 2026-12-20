import { describe, expect, it } from 'vitest';
import {
  appliquerStatutVitesse,
  avancerJusquAuProchain,
  delai,
  predireTours,
  prochaineUnite,
  replacerApresAction,
  vitesseEffective,
} from '../../src/combat/frise.js';

function u(id, vit, camp = 'heros', ordre = 0) {
  return { id, camp, ordre, pv: 10, stats: { vitesse: vit }, statuts: { hate: 0, lenteur: 0, defense: 0 }, attente: 1000 / vit };
}

describe('frise des tours', () => {
  it('la plus rapide joue en premier', () => {
    const unites = [u('lent', 5, 'heros', 0), u('rapide', 20, 'ennemis', 1)];
    expect(prochaineUnite(unites).id).toBe('rapide');
  });

  it('une unité deux fois plus rapide joue deux fois plus souvent', () => {
    const unites = [u('a', 10, 'heros', 0), u('b', 20, 'heros', 1)];
    const ordre = predireTours(unites, 12);
    const nbA = ordre.filter((id) => id === 'a').length;
    const nbB = ordre.filter((id) => id === 'b').length;
    expect(nbB).toBe(nbA * 2);
  });

  it('la prédiction ne modifie pas les unités', () => {
    const unites = [u('a', 10), u('b', 12, 'ennemis', 1)];
    const avant = JSON.stringify(unites);
    predireTours(unites, 10);
    expect(JSON.stringify(unites)).toBe(avant);
  });

  it("avancer le temps retire l'attente du suivant à tout le monde", () => {
    const unites = [u('a', 10), u('b', 20, 'ennemis', 1)]; // attentes 100 et 50
    const suivant = avancerJusquAuProchain(unites);
    expect(suivant.id).toBe('b');
    expect(unites[0].attente).toBeCloseTo(50);
    expect(unites[1].attente).toBe(0);
  });

  it("en cas d'égalité : la plus rapide, puis les héros, puis l'ordre", () => {
    const a = u('ennemi', 10, 'ennemis', 0);
    const b = u('heros', 10, 'heros', 1);
    a.attente = b.attente = 30;
    expect(prochaineUnite([a, b]).id).toBe('heros');
  });

  it('les unités KO ne jouent plus', () => {
    const unites = [u('a', 50), u('b', 5, 'ennemis', 1)];
    unites[0].pv = 0;
    expect(predireTours(unites, 3)).toEqual(['b', 'b', 'b']);
  });
});

describe('hâte et lenteur', () => {
  it('la hâte double la vitesse, la lenteur la divise par deux', () => {
    const x = u('x', 10);
    x.statuts.hate = 2;
    expect(vitesseEffective(x)).toBe(20);
    x.statuts.hate = 0;
    x.statuts.lenteur = 2;
    expect(vitesseEffective(x)).toBe(5);
  });

  it("la hâte fait avancer l'unité sur la frise immédiatement", () => {
    const x = u('x', 10);
    x.attente = 80;
    appliquerStatutVitesse(x, 'hate', 3);
    expect(x.attente).toBeCloseTo(40);
  });

  it("la lenteur fait reculer l'unité sur la frise immédiatement", () => {
    const x = u('x', 10);
    x.attente = 80;
    appliquerStatutVitesse(x, 'lenteur', 3);
    expect(x.attente).toBeCloseTo(160);
  });

  it("hâte et lenteur s'annulent", () => {
    const x = u('x', 10);
    appliquerStatutVitesse(x, 'lenteur', 3);
    appliquerStatutVitesse(x, 'hate', 3);
    expect(x.statuts.lenteur).toBe(0);
    expect(x.statuts.hate).toBe(3);
  });

  it("le rang d'une action change l'attente suivante", () => {
    const x = u('x', 10);
    replacerApresAction(x, 0.5);
    expect(x.attente).toBeCloseTo(delai(x) * 0.5);
  });

  it('une unité ralentie est doublée par une unité de même vitesse', () => {
    const a = u('a', 10, 'heros', 0);
    const b = u('b', 10, 'ennemis', 1);
    a.attente = b.attente = 100;
    appliquerStatutVitesse(b, 'lenteur', 5);
    const ordre = predireTours([a, b], 6);
    expect(ordre.filter((id) => id === 'a').length).toBeGreaterThan(ordre.filter((id) => id === 'b').length);
  });
});
