/**
 * Un lieu où l'on suit un sentier (bois, montagne) : on marche à moins de `largeur` du sentier et dans les
 * clairières, puis jusqu'au pied du décor qui borde le lieu (`creerBordure`) : jamais de mur invisible. Sert aux collisions, au dessin du sol et à la plantation.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { creerHasard } from '../../combat/hasard.js';
import { bloque } from '../../engine/collisions.js';

function distanceSegment(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** @param {{ lignes: [x, z][][], largeur: number, clairieres: {x, z, r}[] }} o */
export function creerSentier({ lignes, largeur, clairieres }) {
  /** Distance au milieu du sentier (détours compris). */
  const distance = (x, z) => {
    let d = Infinity;
    for (const ligne of lignes) for (let k = 1; k < ligne.length; k++) d = Math.min(d, distanceSegment(x, z, ligne[k - 1], ligne[k]));
    return d;
  };
  /** Distance à la zone où l'on marche (négative : on est dedans). */
  const hors = (x, z) => {
    let d = distance(x, z) - largeur;
    for (const c of clairieres) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
    return d;
  };
  return { distance, hors };
}

/**
 * La bordure d'un sentier : on s'approche des rochers, des buissons et des arbres jusqu'à les toucher, et ce sont eux
 * qui arrêtent le joueur. `seuil` : jusqu'où l'on peut se glisser entre eux ; `z1`, `z2` : les bouts du lieu.
 *
 * Aucun pied ne déborde sur le sentier lui-même : une place où l'on tenait avant reste toujours libre.
 */
export function creerBordure({ hors, bornes: { x1, x2 }, z1, z2, seuil = 1.6 }) {
  const CASE = 2;
  const MARGE = 0.5; // plus que le rayon d'un personnage
  const cases = new Map();
  const cle = (x, z) => `${Math.floor(x / CASE)},${Math.floor(z / CASE)}`;
  const rond = (x, z, r) => {
    const o = { x, z, r: Math.min(r, hors(x, z) - 0.2) };
    if (o.r < 0.05) return;
    const m = o.r + MARGE;
    for (let i = Math.floor((x - m) / CASE); i <= Math.floor((x + m) / CASE); i++) {
      for (let j = Math.floor((z - m) / CASE); j <= Math.floor((z + m) / CASE); j++) {
        const c = `${i},${j}`;
        if (!cases.has(c)) cases.set(c, []);
        cases.get(c).push(o);
      }
    }
  };
  const obstaclesPres = (x, z) => cases.get(cle(x, z)) ?? [];
  const libre = (x, z) => hors(x, z) < seuil + 0.6 && z > z1 && z < z2;
  return {
    seuil,
    libre,
    obstaclesPres,
    rond,
    /** Le pied d'un objet large de `largeur` (rocher, buisson, tronc couché) : une rangée de ronds, tournée de `angle`. */
    pied(x, z, largeur, { rayon = 0.14, angle = 0 } = {}) {
      const bout = 0.5 - rayon;
      for (const t of [-1, -0.5, 0, 0.5, 1]) rond(x + t * bout * largeur * Math.cos(angle), z - t * bout * largeur * Math.sin(angle), rayon * largeur);
    },
    /**
     * Bouche les trous du décor : partout où l'on pourrait encore dépasser `seuil`, `poser(x, z)` y met un objet
     * (qui déclare son pied). À appeler une fois tout le reste planté.
     */
    fermer(poser, rayon = 0.25) {
      const PAS = 0.2;
      const carte = { libre, obstaclesPres };
      const l = Math.ceil((x2 - x1 + 16) / PAS);
      const h = Math.ceil((z2 - z1) / PAS);
      const point = (k) => [x1 - 8 + (k % l) * PAS, z1 + Math.floor(k / l) * PAS];
      for (let tour = 0; tour < 20; tour++) {
        const vus = new Uint8Array(l * h);
        const file = [];
        for (let k = 0; k < l * h; k++) {
          if (hors(...point(k)) > -rayon) continue;
          vus[k] = 1;
          file.push(k);
        }
        const fuites = [];
        while (file.length) {
          const k = file.pop();
          for (const v of [k - 1, k + 1, k - l, k + l]) {
            if (v < 0 || v >= l * h || vus[v]) continue;
            vus[v] = 1;
            const [x, z] = point(v);
            if (bloque(x, z, carte, rayon)) continue;
            if (hors(x, z) > seuil) fuites.push([x, z]);
            else file.push(v);
          }
        }
        if (!fuites.length) return;
        for (const [x, z] of fuites) if (!bloque(x, z, carte, rayon)) poser(x, z);
      }
    },
  };
}

/**
 * Le sentier peint sur un calque transparent, aux bords irréguliers.
 * `dedans(x, z)` : négatif sur le sentier ; `couleurs` : 4 teintes [r, v, b] ; `bord` : teinte du liseré ;
 * `pas` : taille des carreaux du sol, s'il a du relief (`epouserRelief`).
 */
export function calqueSentier({ x1, z1, x2, z2 }, { dedans, couleurs, bord, graine = 5, pas }) {
  const PX = 16;
  const l = (x2 - x1) * PX;
  const h = (z2 - z1) * PX;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  const img = ctx.createImageData(l, h);
  const hasard = creerHasard(graine);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i++) {
      const x = x1 + i / PX;
      const z = z1 + j / PX;
      const vague = Math.sin(x * 2.1 + z * 0.7) * 0.18 + Math.sin(z * 2.9 - x) * 0.14 + (hasard() - 0.5) * 0.3;
      const d = dedans(x, z) + vague;
      if (d > 0) continue;
      const c = d > -0.14 ? bord : couleurs[Math.floor(hasard() * hasard() * 4)];
      img.data.set([...c, 255], (j * l + i) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(toile);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1, ...(pas ? [(x2 - x1) / pas, (z2 - z1) / pas] : [])), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
  m.receiveShadow = true;
  return m;
}
