import { describe, expect, it } from 'vitest';
import monde from '../../content/fairy/monde.json';
import { ramenerDansCadre } from '../../src/engine/minicarte.js';
import missions from '../../content/fairy/missions.json';
import { objectifActuel, quetesADecouvrir } from '../../src/worlds/fairy/objectifs.js';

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
    // À Shirotsume : Kaby Melon d'abord, puis la tenue, puis la résidence Ebar, jusqu'au vrai livre.
    const texte = (drapeaux) => objectifActuel(monde.objectifs, { ...h, comte_ebar: 'acceptee', ...drapeaux }).texte;
    expect(texte({})).toContain('Kaby Melon');
    expect(texte({ melon_rencontre: true })).toContain('magasin de vêtements');
    const pret = { melon_rencontre: true, tenue_servante: true };
    expect(texte(pret)).toContain('résidence Ebar');
    // Une partie où la tenue était déjà achetée : Kaby Melon reste à voir.
    expect(texte({ tenue_servante: true })).toContain('Kaby Melon');
    const etapes = [{ comte_refus: true }, { comte_ebar_vaincu: true }, { vrai_livre: true }].map((d) => texte({ ...pret, comte_refus: true, ...d }));
    expect(new Set(etapes).size).toBe(3);
    expect(lieu({ ...h, ...pret, comte_ebar: 'acceptee', vrai_livre: true })).toBe('magnolia');
  });

  it('accepte une étape précise, une liste d\'étapes, ou rien', () => {
    const liste = [{ lieu: 'a', si: { q: 'deux' } }, { lieu: 'b', si: { q: ['un', 'trois'] } }];
    expect(objectifActuel(liste, { q: 'deux' }).lieu).toBe('a');
    expect(objectifActuel(liste, { q: 'trois' }).lieu).toBe('b');
    expect(objectifActuel(liste, {})).toBe(null);
  });

  it('un « ? » marque les lieux où une quête attend, jusqu\'à ce qu\'on ait vu le client', () => {
    const quetes = (histoire, accomplies = []) => quetesADecouvrir({ quetes: monde.quetes, missions, histoire, guilde: { accomplies } });
    const lieux = (...a) => quetes(...a).map((q) => q.lieu);
    const ids = monde.lieux.map((l) => l.id);
    for (const q of monde.quetes) expect(ids).toContain(q.lieu);

    expect(lieux({})).toEqual(['magnolia']); // la première annonce
    expect(lieux({ imposteur_hargeon: 'acceptee' })).toEqual([]);
    const h = { imposteur_hargeon: 'terminee', lucy_membre: true, bandits_foret: 'acceptee', disparition_macao: 'annoncee' };
    expect(lieux(h)).toEqual([]);
    // Macao rentré : « Let's Fishing » se débloque au port de Hargeon, le comte Ebar à Shirotsume.
    const apres = { ...h, mage_rentre: true };
    expect(lieux(apres)).toEqual(['magnolia', 'hargeon', 'shirotsume']);
    expect(lieux({ ...apres, lets_fishing: 'acceptee', comte_ebar: 'acceptee' })).toEqual(['hargeon', 'shirotsume']);
    // Le client a donné son indice : plus de « ? », et la cascade reste secrète.
    expect(lieux({ ...apres, lets_fishing: 'indice', comte_ebar: 'acceptee', melon_rencontre: true })).toEqual([]);
    // Une annonce déjà accomplie ne revient pas.
    const toutes = missions.map((m) => m.id);
    expect(lieux({ ...apres, lets_fishing: 'terminee', comte_ebar: 'terminee' }, toutes)).toEqual([]);
  });

  it('hors du cadre, l\'étoile reste au bord', () => {
    expect(ramenerDansCadre(50, 40, 200, 100, 10)).toEqual({ x: 50, y: 40, dehors: false });
    expect(ramenerDansCadre(500, -40, 200, 100, 10)).toEqual({ x: 190, y: 10, dehors: true });
  });
});
