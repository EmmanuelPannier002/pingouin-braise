import { describe, expect, it } from 'vitest';
import monde from '../../content/fairy/monde.json';
import { ramenerDansCadre } from '../../src/engine/minicarte.js';
import { objectifActuel } from '../../src/worlds/fairy/objectifs.js';

const lieu = (histoire) => objectifActuel(monde.objectifs, histoire)?.lieu ?? null;

describe('objectif de la mini-carte', () => {
  it('chaque objectif montre un lieu qui existe sur la carte', () => {
    const ids = monde.lieux.map((l) => l.id);
    // Sans lieu : pas d'étoile sur la carte (on cherche un endroit caché).
    for (const o of monde.objectifs) if (o.lieu) expect(ids).toContain(o.lieu);
  });

  it('suit l\'histoire : guilde, Hargeon, guilde, bois, guilde', () => {
    expect(lieu({})).toBe('magnolia');
    for (const etape of ['acceptee', 'rencontre', 'enlevement', 'ruines']) expect(lieu({ imposteur_hargeon: etape })).toBe('hargeon');
    const h = { imposteur_hargeon: 'terminee' };
    expect(lieu(h)).toBe('magnolia');
    expect(lieu({ ...h, lucy_membre: true })).toBe('magnolia');
    expect(lieu({ ...h, lucy_membre: true, bandits_foret: 'acceptee' })).toBe('foret');
    expect(lieu({ ...h, lucy_membre: true, bandits_foret: 'acceptee', chef_bandits_vaincu: true })).toBe('magnolia');
    expect(lieu({ ...h, lucy_membre: true, chef_bandits_vaincu: true, bandits_foret: 'acceptee', disparition_macao: 'annoncee' })).toBe('hakobe');
  });

  it('après le mont Hakobe : la nouvelle quête à la guilde, puis Shirotsume', () => {
    const h = { imposteur_hargeon: 'terminee', lucy_membre: true, disparition_macao: 'annoncee', colosse_vaincu: true, mage_rentre: true, appartement_lucy: true };
    expect(lieu(h)).toBe('magnolia');
    expect(lieu({ ...h, comte_ebar: 'acceptee' })).toBe('shirotsume');
    expect(lieu({ ...h, comte_ebar: 'acceptee', equipe_active: 'shadow_gear' })).toBe('magnolia');
    // À Shirotsume : le magasin de vêtements, puis Kaby Melon, puis la résidence Ebar.
    const texte = (drapeaux) => objectifActuel(monde.objectifs, { ...h, comte_ebar: 'acceptee', ...drapeaux }).texte;
    expect(texte({})).toContain('magasin de vêtements');
    expect(texte({ tenue_servante: true })).toContain('Kaby Melon');
    expect(texte({ tenue_servante: true, melon_rencontre: true })).toContain('résidence Ebar');
  });

  it('accepte une étape précise, une liste d\'étapes, ou rien', () => {
    const liste = [{ lieu: 'a', si: { q: 'deux' } }, { lieu: 'b', si: { q: ['un', 'trois'] } }];
    expect(objectifActuel(liste, { q: 'deux' }).lieu).toBe('a');
    expect(objectifActuel(liste, { q: 'trois' }).lieu).toBe('b');
    expect(objectifActuel(liste, {})).toBe(null);
  });

  it('hors du cadre, l\'étoile reste au bord', () => {
    expect(ramenerDansCadre(50, 40, 200, 100, 10)).toEqual({ x: 50, y: 40, dehors: false });
    expect(ramenerDansCadre(500, -40, 200, 100, 10)).toEqual({ x: 190, y: 10, dehors: true });
  });
});
