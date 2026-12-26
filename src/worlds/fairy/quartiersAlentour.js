/** PROPOSITIONS (non publiées) : trois façons d'entourer Magnolia et Hargeon. Choix par ?alentours=canaux|terrasses|grilles */
import * as THREE from 'three';
import { creerAlentours } from './alentours.js';

export const VARIANTE = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('alentours');
const R = (x1, z1, x2, z2) => ({ x1, z1, x2, z2 });
/** Le même rectangle de l'autre côté de la ville. */
const miroir = (r) => R(-r.x2, r.z1, -r.x1, r.z2);
const deux = (rs) => rs.flatMap((r) => [r, miroir(r)]);

/** Ce qui change au sol de Magnolia : canaux creusés, et rues des quartiers voisins. */
export const SOLS_MAGNOLIA = {
  canaux: {
    trous: deux([R(-37.2, -32.5, -33.2, 14), R(-33.2, -32.5, -14.6, -29), R(-18.2, -90, -14.6, -32.5), R(-37.2, 19, -33.2, 80)]),
    paves: [...deux([R(-80, -90, -37.2, 14), R(-37.2, -90, -18.2, -32.5), R(-80, 19, -37.2, 80)]), R(-14.6, -90, 14.6, -53)],
  },
  terrasses: { trous: [], paves: deux([R(-80, 9, -33, 14), R(-80, 19, -33, 23.8)]) },
  grilles: { trous: [], paves: [...deux([R(-80, -28.6, -33, 14), R(-80, -90, -14.6, -28.6), R(-80, 19, -33, 80)]), R(-14.6, -90, 14.6, -53)] },
};

/** Des maisons réparties entre quelques modèles, posées ensemble. */
function lotir(A, modeles, maisons) {
  // Sans carte de relief : un mur lointain vu par la tranche y donnait un pixel invalide, que le halo étalait en tache blanche.
  for (const m of modeles) {
    m.traverse((o) => {
      for (const mat of o.isMesh ? [o.material].flat() : []) if (mat.bumpMap) Object.assign(mat, { bumpMap: null, needsUpdate: true });
    });
  }
  const lots = modeles.map(() => []);
  maisons.forEach((m, i) => lots[(i * 5 + (m.k ?? 0)) % modeles.length].push(m));
  lots.forEach((places, i) => A.copier(modeles[i], places));
}
const TOUR = { sud: 0, est: Math.PI / 2, ouest: -Math.PI / 2 };

export function alentoursMagnolia(scene, o, v) {
  const A = creerAlentours(scene, o);
  const niveau = (x, z) => {
    if (v !== 'terrasses') return 0;
    const ax = Math.abs(x);
    if (z < -55) return 8;
    if (z < -29) return z < -42 || ax > 45.5 ? 5.6 : 2.8;
    return ax > 45.5 ? 5.6 : 2.8;
  };
  const maisons = [];
  const mettre = (x, z, face) => maisons.push({ x, z, y: niveau(x, z), tour: TOUR[face], k: Math.round(Math.abs(x)) });
  const x1 = { canaux: 44.6, terrasses: 41, grilles: 42 }[v];
  const xNord = { canaux: 26.5, terrasses: 24, grilles: 24 }[v];
  for (const s of [-1, 1]) {
    for (const z of [-25, -16.8, -8.6, 5.4, 28.5, 36.9, 45.3]) {
      mettre(s * x1, z, s < 0 ? 'est' : 'ouest');
      mettre(s * (x1 + 10.5), z, 'sud');
      mettre(s * (x1 + 19), z, 'sud');
    }
    for (const [z, dx] of [[-37, 0], [-48.5, 1.5], [-61, -0.5], [-72, 1]]) for (let k = 0; k < 6; k++) mettre(s * (xNord + dx + k * 8.3), z, 'sud');
  }
  for (const [z, dx] of [[-62, 0], [-73, 2]]) for (const x of [-12.6, -4.2, 4.2, 12.6]) mettre(x + dx, z, 'sud');
  lotir(A, o.modeles, maisons);

  const lampes = [];
  const arbres = [];
  for (const s of [-1, 1]) {
    for (const z of [-21, -12.6, -1.6, 9]) lampes.push([s * (x1 - 5), z]);
    for (const z of [-42.6, -54]) for (let k = 0; k < 4; k++) lampes.push([s * (xNord + 4.5 + k * 8.3), z]);
    for (const x of [x1 + 5.5, x1 + 14.5]) for (const z of [-1, 10.6]) arbres.push([s * x, z]);
    for (const k of [0, 1, 2, 3]) arbres.push([s * (xNord + 4 + k * 8.3), -36]);
  }
  const poses = (l) => l.map(([x, z]) => ({ x, z, y: niveau(x, z) }));
  A.copier(o.reverbere(), poses(lampes));
  A.copier(o.vegetal('cerisier', 3.6), poses(arbres.filter((_, i) => i % 2)));
  A.copier(o.vegetal('arbre_porte_sud', 3.6), poses(arbres.filter((_, i) => i % 2 === 0)));

  for (const s of [-1, 1]) {
    const c = (x, z) => [s * x, z];
    const cote = (d) => (s < 0 ? d : { o: 'e', e: 'o' }[d] ?? d);
    const rect = (r) => (s < 0 ? r : miroir(r));
    if (v === 'canaux') {
      A.canal(rect(R(-37.2, -32.5, -33.2, 14.3)), [cote('o'), 'n']);
      A.canal(rect(R(-33.2, -32.5, -18.2, -29)), ['s', 'n']);
      A.canal(rect(R(-18.2, -90, -14.6, -29)), [cote('e')]);
      A.canal(rect(R(-37.2, 18.7, -33.2, 80)), [cote('o'), cote('e')]);
      const bord = (z1, z2, x) => A.canal(rect(R(x, z1, x + 0.01, z2)), ['e']);
      bord(-29, 14, -33.2);
      bord(-90, -32.5, -18.2);
      A.ligne('balustrade', c(32.8, -28.7), c(32.8, 13.6));
      A.ligne('balustrade', c(14.2, -28.7), c(32.8, -28.7));
      A.ligne('balustrade', c(14.2, -56), c(14.2, -28.7));
      A.ligne('balustrade', c(32.8, 19.4), c(32.8, 40));
      for (const [x, z, t] of [[35, 2.5, Math.PI / 2], [35.6, -14, Math.PI / 2], [25, -30.7, 0], [16.4, -42, Math.PI / 2]]) {
        const b = o.barque();
        b.rotation.y = t;
        b.position.set(s * x, -0.62, z);
        scene.add(b);
      }
    } else if (v === 'terrasses') {
      A.terrasse(rect(R(-80, -42, -33, -2.2)), 2.8, 0, [cote('e'), 's']);
      A.terrasse(rect(R(-80, 2.2, -33, 9)), 2.8, 0, [cote('e'), 's', 'n']);
      A.terrasse(rect(R(-80, -2.2, -37.4, 2.2)), 2.8, 0, [cote('e')]);
      A.terrasse(rect(R(-80, 23.8, -33, 80)), 2.8, 0, [cote('e')]);
      A.terrasse(rect(R(-33, -42, -15, -38.2)), 2.8, 0, [cote('e'), 's']);
      A.terrasse(rect(R(-33, -33.8, -15, -29)), 2.8, 0, [cote('e'), 's', 'n']);
      A.terrasse(rect(R(-33, -38.2, -19.4, -33.8)), 2.8, 0, [cote('e')]);
      A.terrasse(rect(R(-80, -42, -45.5, 9)), 5.6, 2.8, [cote('e'), 's']);
      A.terrasse(rect(R(-80, 23.8, -45.5, 80)), 5.6, 2.8, [cote('e')]);
      A.terrasse(rect(R(-80, -55, -15, -42)), 5.6, 0, [cote('e'), 's']);
      A.escalier(...c(33, 0), 4, 2.8, s < 0 ? 'o' : 'e');
      A.escalier(...c(15, -36), 4, 2.8, s < 0 ? 'o' : 'e');
      for (const [a, b, y] of [
        [c(33.1, -29.1), c(33.1, -2.4), 2.8], [c(33.1, 2.4), c(33.1, 8.8), 2.8], [c(33.1, 24), c(33.1, 46), 2.8],
        [c(33.1, -29.1), c(15.1, -29.1), 2.8], [c(15.1, -29.1), c(15.1, -33.6), 2.8], [c(15.1, -38.4), c(15.1, -41.8), 2.8],
        [c(15.1, -42.1), c(66, -42.1), 5.6], [c(15.1, -42.1), c(15.1, -54.8), 5.6], [c(45.6, -29), c(45.6, 8.8), 5.6], [c(33.1, 8.8), c(60, 8.8), 2.8],
      ]) A.ligne('balustrade', a, b, y);
      A.ligne('portail', c(32.7, -2), c(32.7, 2), 0, 4);
      A.ligne('portail', c(14.7, -38), c(14.7, -34), 0, 4);
      for (const [z1, z2] of [[9.4, 13.4], [19.6, 23.4]]) A.ligne('portail', c(33, z1), c(33, z2), 0, 4);
    } else {
      A.ligne('grille', c(33, -28.6), c(33, -2.1));
      A.ligne('portail', c(33, -2.1), c(33, 2.1), 0, 4.2);
      A.ligne('grille', c(33, 2.1), c(33, 9.3));
      for (const [z1, z2] of [[9.3, 13.4], [19.6, 23.7]]) A.ligne('portail', c(33, z1), c(33, z2), 0, 4.1);
      A.ligne('grille', c(33, 23.7), c(33, 40));
      A.ligne('grille', c(14.6, -28.6), c(33, -28.6));
      A.ligne('grille', c(14.6, -34), c(14.6, -28.6));
      A.ligne('portail', c(14.6, -38.2), c(14.6, -34), 0, 4.2);
      A.ligne('grille', c(14.6, -56), c(14.6, -38.2));
      const haie = [];
      for (let z = -28; z < 9; z += 1.25) if (Math.abs(z) > 2.8) haie.push({ x: s * 34.2, z });
      for (let z = 24.4; z < 40; z += 1.25) haie.push({ x: s * 34.2, z });
      for (let x = 15.8; x < 33; x += 1.25) haie.push({ x: s * x, z: -29.5 });
      for (let z = -55; z < -29.8; z += 1.25) if (Math.abs(z + 36.1) > 2.8) haie.push({ x: s * 15.8, z });
      A.copier(o.vegetal('buisson_rond', 1.7, { ombre: false }), haie.filter((_, i) => i % 4));
      A.copier(o.vegetal('buisson_fleuri', 1.9, { ombre: false }), haie.filter((_, i) => i % 4 === 0));
    }
  }
  if (v === 'terrasses') A.terrasse(R(-80, -90, 80, -55), 8, 0, ['s']);
  A.finir();
}

export const SOLS_HARGEON = {
  canaux: { trous: deux([R(-29.8, -34, -25.2, 60)]), paves: [...deux([R(-80, -34, -29.8, 60), R(-25.2, -5, -18, 2)])] },
  terrasses: { trous: [], paves: deux([R(-25.2, -5, -18, 2)]) },
  grilles: { trous: [], paves: deux([R(-80, -34, -25.2, 60), R(-25.2, -5, -18, 2)]) },
};

export function alentoursHargeon(scene, o, v) {
  const A = creerAlentours(scene, o);
  const niveau = (x) => (v !== 'terrasses' ? 0 : Math.abs(x) > 46.5 ? 7.8 : Math.abs(x) > 36.5 ? 5.2 : 2.6);
  const maisons = [];
  const x1 = { canaux: 36.2, terrasses: 32, grilles: 33 }[v];
  const pas = v === 'terrasses' ? 9.8 : 9;
  for (const s of [-1, 1]) {
    for (const z of [27.5, 19.8, 12.1, 4.4, -7.6, -15.3, -23])
      for (let k = 0; k < 5; k++) {
        const x = s * (x1 + k * pas);
        const face = k === 0 ? (s < 0 ? 'est' : 'ouest') : 'sud';
        maisons.push({ x, z: z + (k % 2) * 0.8, y: niveau(x), tour: TOUR[face], k: k * 2 });
      }
  }
  lotir(A, o.modeles, maisons);
  const lampes = [];
  const arbres = [];
  for (const s of [-1, 1]) {
    for (const z of [23.6, 8.2, -11.5]) lampes.push([s * (x1 - 4), z]);
    for (let k = 0; k < 4; k++) arbres.push([s * (x1 + 4.6 + k * pas), -1.6]);
    for (const z of [-28.6]) for (let k = 0; k < 4; k++) lampes.push([s * (x1 + k * pas), z]);
  }
  const poses = (l) => l.map(([x, z]) => ({ x, z, y: niveau(x) }));
  A.copier(o.reverbere(), poses(lampes));
  A.copier(o.vegetal('cerisier', 3.4), poses(arbres));
  // Le quai continue le long de la mer.
  const quai = (a, b) => A.canal(R(Math.min(a, b), -34, Math.max(a, b), -33.99), ['s']);
  for (const s of [-1, 1]) {
    const c = (x, z) => [s * x, z];
    const cote = (d) => (s < 0 ? d : { o: 'e', e: 'o' }[d] ?? d);
    const rect = (r) => (s < 0 ? r : miroir(r));
    quai(s * (v === 'canaux' ? 29.8 : 25.2), s * 80);
    if (v === 'canaux') {
      A.canal(rect(R(-29.8, -34, -25.2, 60)), ['o', 'e'], -0.36);
      A.ligne('balustrade', c(24.8, -33.4), c(24.8, 34));
      for (const [x, z, t] of [[26.9, 6, 1.57], [28.1, -9, 1.57], [27, -20, 1.57], [28, 16, 1.57]]) {
        const b = o.barque();
        b.rotation.y = t * (z > 0 ? 1 : -1);
        b.position.set(s * x, -0.4, z);
        scene.add(b);
      }
    } else if (v === 'terrasses') {
      A.terrasse(rect(R(-80, -34, -25.2, -4)), 2.6, 0, [cote('e'), 's']);
      A.terrasse(rect(R(-80, 0.4, -25.2, 60)), 2.6, 0, [cote('e'), 'n']);
      A.terrasse(rect(R(-80, -4, -29.4, 0.4)), 2.6, 0, [cote('e')]);
      A.terrasse(rect(R(-80, -34, -36.5, 60)), 5.2, 2.6, [cote('e')]);
      A.terrasse(rect(R(-80, -34, -46.5, 60)), 7.8, 5.2, [cote('e')]);
      A.escalier(...c(25.2, -1.8), 4, 2.6, s < 0 ? 'o' : 'e');
      A.ligne('portail', c(24.9, -3.8), c(24.9, 0.2), 0, 4);
      A.ligne('balustrade', c(25.3, -33.8), c(25.3, -4.2), 2.6);
      A.ligne('balustrade', c(25.3, 0.6), c(25.3, 34), 2.6);
      A.ligne('balustrade', c(36.6, -33.8), c(36.6, 30), 5.2);
      A.ligne('balustrade', c(46.6, -33.8), c(46.6, 30), 7.8);
      A.ligne('balustrade', c(25.3, -33.8), c(36.5, -33.8), 2.6);
    } else {
      A.ligne('grille', c(25, -24), c(25, -4));
      A.ligne('portail', c(25, -4), c(25, 0.4), 0, 4.4);
      A.ligne('grille', c(25, 0.4), c(25, 34));
      for (const [z1, z2] of [[-33.6, -28.8], [-28.8, -24]]) A.ligne('portail', c(25, z1), c(25, z2), 0, 4.8);
      const haie = [];
      for (let z = -23.4; z < 34; z += 1.25) if (Math.abs(z + 1.8) > 2.9) haie.push({ x: s * 26.2, z });
      A.copier(o.vegetal('buisson_rond', 1.7, { ombre: false }), haie.filter((_, i) => i % 4));
      A.copier(o.vegetal('buisson_fleuri', 1.9, { ombre: false }), haie.filter((_, i) => i % 4 === 0));
    }
  }
  A.finir();
}
