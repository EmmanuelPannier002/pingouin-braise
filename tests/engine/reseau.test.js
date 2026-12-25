import { describe, expect, it } from 'vitest';
import { creerCourrier } from '../../src/engine/reseau.js';

describe('courrier du jeu à 2', () => {
  it("garde un message arrivé avant qu'on l'attende, même si quelqu'un en attend un autre", async () => {
    const c = creerCourrier();
    const tour1 = c.attendre('choix', (d) => d.tour === 1);
    c.livrer({ type: 'choix', donnees: { tour: 2 } });
    expect(await c.attendre('choix', (d) => d.tour === 2)).toEqual({ tour: 2 });
    c.livrer({ type: 'choix', donnees: { tour: 1 } });
    expect(await tour1).toEqual({ tour: 1 });
  });

  it('livre aux abonnés ce qui est arrivé avant eux, dans l\'ordre', () => {
    const c = creerCourrier();
    const recus = [];
    c.livrer({ type: 'a', donnees: 1 });
    c.livrer({ type: 'a', donnees: 2 });
    const arreter = c.sur('a', (d) => recus.push(d));
    c.livrer({ type: 'a', donnees: 3 });
    arreter();
    c.livrer({ type: 'a', donnees: 4 });
    expect(recus).toEqual([1, 2, 3]);
  });

  it('oublie les choix du combat précédent', () => {
    const c = creerCourrier();
    const recus = [];
    c.livrer({ type: 'choix', donnees: 1 });
    c.vider('choix');
    c.sur('choix', (d) => recus.push(d));
    expect(recus).toEqual([]);
  });
});
