import { describe, expect, it } from 'vitest';

/** Noms refusés par Emmanuel, et celui qu'il a donné à la place. Les `id` (en minuscules) ne changent jamais : les sauvegardes s'en servent. */
const ANCIENS_NOMS = { Vulcain: 'Balkan', Tonnecorne: 'Tauros' };

const contenus = import.meta.glob('../../content/fairy/*.json', { eager: true, query: '?raw', import: 'default' });

describe('Noms affichés', () => {
  it.each(Object.entries(ANCIENS_NOMS))('« %s » ne revient pas dans les textes du jeu (on dit « %s »)', (ancien) => {
    const fautifs = Object.entries(contenus).filter(([, texte]) => texte.includes(ancien)).map(([fichier]) => fichier);
    expect(Object.keys(contenus).length).toBeGreaterThan(5);
    expect(fautifs).toEqual([]);
  });
});
