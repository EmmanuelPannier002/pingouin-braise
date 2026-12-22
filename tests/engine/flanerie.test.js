import { describe, expect, it } from 'vitest';
import { choisirBut, flaner, isolement, placeLibre } from '../../src/engine/flanerie.js';
import { bloque } from '../../src/engine/collisions.js';
import guilde from '../../content/fairy/guilde.json';

/** Hasard reproductible. */
function graine(n) {
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

/** La salle de la guilde, en simplifié : six tables et le bar. */
const salle = () => ({
  zones: [{ x1: -12, z1: -10, x2: 12, z2: 12 }],
  obstacles: [
    ...[-4.9, 3.9].flatMap((x) => [-5.5, 0, 5.5].map((z) => ({ x1: x - 2.2, x2: x + 2.2, z1: z - 1.2, z2: z + 1.2 }))),
    { x1: 8.15, x2: 9.05, z1: -9, z2: 3 },
  ],
  promenade: { zones: [{ x1: -11, z1: -9, x2: 7.3, z2: 11 }], interdits: [{ x: 0, z: 11, r: 3 }] },
});
const fiche = (def) => ({ def, x: def.position[0], z: def.position[1], maison: { x: def.position[0], z: def.position[1] }, but: null, attente: 1, dir: 'bas', bouge: false });
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function simuler(secondes, mesurer, n = 7, options = () => ({})) {
  const carte = salle();
  const hasard = graine(n);
  const tous = guilde.pnj.filter((p) => !p.absent && !p.si).map(fiche);
  const par = Object.fromEntries(tous.map((p) => [p.def.id, p]));
  for (let t = 0; t < secondes; t += 0.05) {
    for (const p of tous) if (p.def.flane) flaner(p, 0.05, { tous, carte, hasard, ...options(t) });
    mesurer(par, t, carte);
  }
  return par;
}

describe('Mages qui flânent dans la guilde', () => {
  it('Jet et Droy ne se quittent jamais, et ils voyagent', () => {
    let pire = 0;
    const lieux = new Set();
    simuler(600, ({ jet, droy }) => {
      pire = Math.max(pire, distance(jet, droy));
      lieux.add(`${Math.round(jet.x / 4)},${Math.round(jet.z / 4)}`);
    });
    expect(pire).toBeLessThan(3);
    expect(lieux.size).toBeGreaterThan(5);
  });

  it('si un joueur retient Droy, Jet ne part pas sans lui', () => {
    let pire = 0;
    simuler(200, ({ jet, droy }) => (pire = Math.max(pire, distance(jet, droy))), 3, (t) => ({ parle: (p) => p.def.id === 'droy' && t > 20 }));
    expect(pire).toBeLessThan(3);
  });

  it('Loki passe presque tout son temps près d’une femme', () => {
    let pres = 0;
    let total = 0;
    simuler(900, ({ loki, cana, mirajane, levy }, t) => {
      if (t < 30) return;
      total += 1;
      if (Math.min(...[cana, mirajane, levy].map((f) => distance(loki, f))) <= 3.6) pres += 1;
    });
    expect(pres / total).toBeGreaterThan(0.75);
  });

  it('Grey se tient à l’écart, et choisit un coin plus vide que les autres', () => {
    let seul = 0;
    let total = 0;
    simuler(900, (par, t) => {
      if (t < 30) return;
      total += 1;
      if (isolement(par.grey, Object.values(par).filter((q) => q !== par.grey).map((q) => ({ x: q.x, z: q.z }))) > 3) seul += 1;
    });
    expect(seul / total).toBeGreaterThan(0.75);
  });

  it('personne ne traverse un meuble ni ne s’arrête devant la porte', () => {
    simuler(300, (par, t, carte) => {
      for (const p of Object.values(par)) if (p.def.flane && t > 5) expect(bloque(p.x, p.z, carte, 0.29)).toBe(false);
    });
    expect(placeLibre(0, 10, salle())).toBe(false);
  });

  it('un joueur immobile dans une allée ne les bloque pas : ils le contournent', () => {
    let pres = false;
    const joueurs = [{ x: 0, z: 2.8 }];
    simuler(120, ({ loki, cana, mirajane }) => (pres ||= Math.min(distance(loki, cana), distance(loki, mirajane)) < 3.3), 7, () => ({ joueurs }));
    expect(pres).toBe(true);
    // Seul dans l'allée, il va de l'autre côté du joueur.
    const elfman = fiche({ id: 'elfman', position: [3, 2.8], flane: {} });
    elfman.but = [{ x: -3, z: 2.8 }];
    const carte = salle();
    for (let t = 0; t < 14 && elfman.x > -2.5; t += 0.05) flaner(elfman, 0.05, { tous: [elfman], carte, joueurs, hasard: graine(2) });
    expect(elfman.x).toBeLessThan(-2);
  });

  it('sans personne à qui tenir compagnie, il se promène quand même', () => {
    const loki = fiche({ id: 'loki', position: [0, 0], flane: { pres: { genre: 'f' } } });
    expect(choisirBut(loki, [], salle(), graine(5))).toBeTruthy();
  });
});
