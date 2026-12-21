import { describe, expect, it } from 'vitest';
import { creerVolee } from '../../src/engine/volee.js';

const options = { nombre: 6, centre: [0, 0], rayon: 2 };
const LOIN = { x: 50, z: 50 };

describe('volée de pigeons à deux', () => {
  it("s'envole quand l'un ou l'autre des joueurs approche", () => {
    for (const joueurs of [[{ x: 0, z: 0 }, LOIN], [LOIN, { x: 0, z: 0 }]]) {
      const v = creerVolee(options);
      v.mettreAJour(0.1, joueurs);
      expect(v.oiseaux.every((p) => p.etat === 'vole')).toBe(true);
    }
  });

  it("l'invité voit les mêmes oiseaux que l'hôte, au même endroit et en vol", () => {
    const hote = creerVolee(options);
    const invite = creerVolee(options);
    invite.appliquer(hote.exporter(true));
    const comparer = () =>
      hote.oiseaux.forEach((p, i) => {
        const a = hote.position(p);
        const b = invite.position(invite.oiseaux[i]);
        expect(invite.oiseaux[i].etat).toBe(p.etat);
        if (!a) return expect(b).toBeNull();
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.3);
      });
    for (let k = 0; k < 400; k++) {
      // Le joueur approche au milieu, puis repart.
      const joueurs = [k > 200 && k < 230 ? { x: 0, z: 0 } : LOIN];
      hote.mettreAJour(0.05, joueurs);
      invite.mettreAJour(0.05, joueurs, false);
      invite.appliquer(hote.exporter());
      comparer();
    }
  });

  it("l'invité ne décide rien tout seul", () => {
    const v = creerVolee(options);
    v.mettreAJour(0.1, [{ x: 0, z: 0 }], false);
    expect(v.oiseaux.some((p) => p.etat === 'vole')).toBe(false);
  });
});
