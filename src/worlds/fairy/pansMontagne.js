/**
 * Pans de montagne en volume pour le mont Hakobe : des blocs taillés à facettes, coiffés de neige, qui avancent et reculent.
 * Même palette et mêmes contours que les rochers voisins (neige.js). Servent à l'entrée de la grotte et au chemin de la corniche.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { filtrerDecor } from '../../engine/textures.js';

const PX = 22; // pixels par unité, comme les gros rochers voisins
export const PIERRES = ['#28304a', '#333d5e', '#47506e', '#5b6684', '#717d9b', '#8a97b4'];
export const NEIGES = ['#9fb4d2', '#bccde4', '#d3e0f0', '#e4edf7'];
const CONTOUR = '#1b2238';

/** Ligne de crête d'un bloc : deux pentes cassées et un sommet un peu de travers. */
function crete([cx, bas, demi, haut, , , arete], x, k) {
  const u = (x - cx - arete * 0.5) / demi;
  const a = Math.abs(u);
  if (Math.abs(x - cx) > demi) return -1;
  const chute = a < 0.45 ? a * 0.32 : 0.144 + (a - 0.45) * (u < 0 ? 0.95 : 0.8) + Math.max(0, a - 0.8) * 1.7; // le pied s'évase, sans bord vertical
  return bas + haut * (1 - chute) + Math.sin(x * 4.1 + k * 2) * 0.07 + Math.sin(x * 9.7 + k) * 0.04;
}

/**
 * Ce qu'on voit en (x, y) d'un pan `{ blocs, horsBaie?(x, y), talus? }` : { z, bloc, face: 'gauche'|'droite'|'neige'|'dessous', sousCrete }, ou null hors de la montagne.
 * Un bloc : [x du milieu, bas, demi-largeur, hauteur, recul du pied, épaisseur, x de l'arête], du fond vers l'avant.
 */
export function lire({ blocs, horsBaie = () => 9, talus: neigeAuPied = true }, x, y) {
  let vu = null;
  blocs.forEach((b, k) => {
    const [cx, bas, demi, , recul, epais, arete] = b;
    const sommet = crete(b, x, k);
    if (y > sommet || y < bas) return;
    const ligne = cx + arete + (y - bas) * -0.16; // l'arête penche, comme sur les rochers voisins
    const plans = {
      gauche: recul + epais - Math.max(0, ligne - x) * ((epais * 0.8) / (demi + arete)),
      droite: recul + epais - Math.max(0, x - ligne) * ((epais * 1.05) / (demi - arete)),
      neige: recul - 0.35 + (sommet - y) * 1.9,
      dessous: bas ? recul - 0.2 + (y - bas) * 2.6 : Infinity,
    };
    let face = x < ligne ? 'gauche' : 'droite';
    for (const f of ['neige', 'dessous']) if (plans[f] < plans[face]) face = f;
    if (!vu || plans[face] > vu.z) vu = { z: plans[face], bloc: k, face, sousCrete: sommet - y };
  });
  if (!vu) return null;
  const bord = horsBaie(x, y);
  // Le bord de l'ouverture s'arrondit vers le tunnel, sans jamais passer derrière lui.
  if (bord < 0.45) vu.z -= (1 - Math.max(0, bord) / 0.45) ** 2 * 0.4;
  if (bord < 0.8) vu.z = Math.max(vu.z, 0.18);
  vu.bord = bord;
  // Au pied, la neige soufflée remonte en pente douce.
  if (!neigeAuPied) return vu;
  const talus = 0.34 + Math.sin(x * 1.9) * 0.12 + Math.sin(x * 4.3 + 1) * 0.06;
  if (y < talus) Object.assign(vu, { z: Math.max(vu.z, 0.3) + (talus - y) * 1.1 * Math.min(1, Math.max(0, bord) / 0.6), face: 'talus', haut: talus - y });
  return vu;
}

export function texture(toile) {
  const t = filtrerDecor(new THREE.CanvasTexture(toile));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Le dessin de la montagne, pixel par pixel, d'après ses blocs : facettes, neige au bord en vagues, contours, givre. */
function peindre(pan, large, haut) {
  const { horsBaie = () => 9 } = pan;
  const [l, h] = [Math.round(large * PX), Math.round(haut * PX)];
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  const hasard = creerHasard(47);
  const vus = [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i++) {
      const [x, y] = [(i + 0.5) / PX - large / 2, (h - j - 0.5) / PX];
      const v = lire(pan, x, y);
      vus.push(v && horsBaie(x, y) + Math.sin(y * 7 + x * 3) * 0.04 > 0 ? v : null);
    }
  }
  const pris = (i, j) => (i < 0 || j < 0 || i >= l || j >= h ? null : vus[j * l + i]);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i++) {
      const v = pris(i, j);
      if (!v) continue;
      const x = (i + 0.5) / PX;
      const y = (h - j) / PX;
      const manteau = 0.5 + Math.sin(x * 5.2 + v.bloc) * 0.15 + Math.sin(x * 2.1 + v.bloc * 3) * 0.2 + (v.face === 'gauche' ? 0.1 : 0);
      const enneige = v.face === 'neige' || (v.sousCrete < manteau && v.face !== 'dessous');
      const autour = [pris(i - 1, j), pris(i + 1, j), pris(i, j - 1), j === h - 1 ? v : pris(i, j + 1)];
      const grain = hasard();
      let c;
      if (v.face === 'talus') {
        c = v.haut < 0.09 ? '#edf3fa' : NEIGES[grain < 0.12 ? 1 : 2];
      } else if (autour.some((a) => !a) || autour.some((a) => a.bloc > v.bloc && a.face !== 'talus')) {
        c = CONTOUR; // silhouette, bord de l'ouverture, et pied des blocs de devant
      } else if (enneige) {
        const ombre = v.sousCrete > manteau - 0.1 ? 0 : v.face === 'droite' ? 1.6 : 2.7;
        c = NEIGES[Math.max(0, Math.min(3, Math.round(ombre + (grain - 0.5) * 0.9)))];
      } else {
        const base = { gauche: 3.5, droite: 1.7, dessous: 0.7, neige: 3 }[v.face];
        // Des strates obliques et des éclats, pour que la roche ne soit jamais unie.
        const strate = Math.sin(y * 5.4 + x * 1.7 + v.bloc * 4 + Math.sin(x * 2.3) * 1.2);
        const fente = Math.abs(Math.sin(y * 1.35 - x * 1.05 + v.bloc * 2.2 + Math.sin(y * 3.1) * 0.3)) < 0.035;
        const givre = v.face === 'gauche' && Math.sin(x * 9 + y * 13) + Math.sin(x * 17 - y * 7) > 1.35;
        const creux = v.bord < 0.5 ? (0.5 - v.bord) * 2.4 : 0;
        const ton = base + strate * 0.45 + (grain - 0.5) * 0.7 - creux - (v.sousCrete < manteau + 0.14 ? 1 : 0) - (fente ? 1.8 : 0) + (givre ? 1.3 : 0);
        c = PIERRES[Math.max(0, Math.min(5, Math.round(ton)))];
      }
      ctx.fillStyle = c;
      ctx.fillRect(i, j, 1, 1);
    }
  }
  return texture(toile);
}

/** Une surface large de `large`, haute de `haut`, qui avance et recule avec ses blocs ; l'image en découpe la silhouette et l'ouverture. */
export function panDeMontagne(pan, large, haut) {
  const pas = 0.14;
  const [nx, ny] = [Math.round(large / pas), Math.round(haut / pas)];
  const positions = [];
  const uvs = [];
  const indices = [];
  // Hors de la montagne, on garde la profondeur du point plein d'à côté, sinon de celui d'en dessous : le bord ne se déchire pas.
  const pleins = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (__, j) => lire(pan, (i / nx - 0.5) * large, (j / ny) * haut)?.z));
  const colonnes = Array.from({ length: nx + 1 }, (_, i) => {
    let dernier = -1.5;
    return Array.from({ length: ny + 1 }, (__, j) => (dernier = [0, -1, 1, -2, 2].map((k) => pleins[i + k]?.[j]).find((z) => z !== undefined) ?? dernier));
  });
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      positions.push((i / nx - 0.5) * large, (j / ny) * haut, colonnes[i][j]);
      uvs.push(i / nx, j / ny);
      if (i === nx || j === ny) continue;
      const a = j * (nx + 1) + i;
      indices.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Le dessin a déjà ses ombres : la lumière n'ajoute que des nuances.
  const n = g.getAttribute('normal');
  const v = new THREE.Vector3();
  const egale = new THREE.Vector3(0.1, 0.75, 0.65);
  for (let k = 0; k < n.count; k++) {
    v.fromBufferAttribute(n, k).lerp(egale, 0.55).normalize();
    n.setXYZ(k, v.x, v.y, v.z);
  }
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: peindre(pan, large, haut), alphaTest: 0.5, alphaToCoverage: true }));
  m.receiveShadow = true;
  return m;
}
