import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import monde from '../../content/fairy/monde.json';
import villes from '../../content/fairy/villesCarte.json';

const plans = Object.entries(villes).filter(([, v]) => v.planche);
const versMonde = ([x, y]) => [(x - monde.origine[0]) * monde.echelle, (y - monde.origine[1]) * monde.echelle];

describe.each(plans)('ville de la carte : %s', (id, plan) => {
  const lieu = monde.lieux.find((l) => l.id === id);
  const [cx, cz] = versMonde(lieu.position);
  const [ax, az] = versMonde(lieu.arrivee);

  it('toutes ses images existent', () => {
    const noms = [plan.planche, ...(plan.paves ? [plan.paves.image] : []), ...(plan.pontons ? ['sol_ponton'] : []), ...plan.objets.map(([nom]) => nom)];
    for (const nom of noms) expect(existsSync(`assets/textures/fairy/${nom}.png`), nom).toBe(true);
  });

  it('les copies reprennent un bâtiment découpé', () => {
    for (const [nom] of plan.copies) expect(plan.batiments).toHaveProperty(nom);
  });

  it('en sortant de la ville, on n\'y rentre pas aussitôt et rien ne bloque', () => {
    for (const [x, z, rx, rz] of plan.entree) expect(Math.hypot((ax - cx - x) / (rx + 0.9), (az - cz - z) / (rz + 0.9))).toBeGreaterThan(1);
    for (const [x, z, r] of plan.bloquer) expect(Math.hypot(ax - cx - x, az - cz - z)).toBeGreaterThan(r + 0.5);
    for (const [, x, z] of plan.arbres) expect(Math.hypot(ax - cx - x, az - cz - z)).toBeGreaterThan(1);
  });
});
