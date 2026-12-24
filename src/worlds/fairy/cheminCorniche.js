/**
 * Le chemin de la corniche, au bout du pied du mont Hakobe : la neige tassée grimpe et tourne entre deux parois de rochers,
 * puis disparaît derrière la montagne. Le départ est à y = 0, z = 0, et le chemin s'en va vers le nord.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { NEIGES, panDeMontagne, texture } from './pansMontagne.js';

const LONG = 17;
const DEMI = 1.45; // demi-largeur de la neige tassée
const doux = (t) => t * t * (3 - 2 * t);

/** Milieu du chemin et hauteur du sol, à `d` unités du départ. */
export const milieuCorniche = (d) => 7.5 * Math.max(0, (d - 1.5) / 14) ** 1.9;
export const hauteurCorniche = (d) => 4.6 * doux(Math.min(1, Math.max(0, (d - 0.8) / 14)));

/** Les parois, du fond vers l'avant : distance du départ, taille, et blocs (voir `lire` dans pansMontagne.js). */
const PAROIS = [
  { d: 14.5, large: 26, haut: 10, blocs: [[-7, 0, 4.2, 8, -0.6, 1.8, 0.4], [9.4, 0, 3.6, 7.6, -0.6, 1.8, -0.4], [0.2, 0, 4.4, 9.6, -0.4, 2, -0.6], [5, 0, 3.4, 8.3, 0, 1.8, 0.5]] },
  { d: 9.4, large: 24, haut: 9, blocs: [[-8.6, 0, 3, 5.8, -0.8, 1.6, 0.2], [-4.6, 0, 3.8, 8.1, -0.6, 1.9, -0.4], [9, 0, 2.8, 5.6, -0.8, 1.6, 0.3], [6.5, 0, 2, 6.7, -0.3, 1.6, -0.3], [-0.5, 0, 1.9, 5.9, 0, 1.5, 0.3]] },
  { d: 4.6, large: 22, haut: 7.4, blocs: [[-8.4, 0, 2.6, 4.4, -0.8, 1.5, 0.3], [8.4, 0, 2.6, 4.5, -0.8, 1.5, -0.2], [-4.6, 0, 3, 6.4, -0.5, 1.7, 0.4], [5.2, 0, 2.6, 5.8, -0.5, 1.7, -0.4], [-2.2, 0, 1.5, 3.9, 0, 1.2, 0.2], [3.1, 0, 1.15, 3.3, 0, 1.1, -0.1]] },
  { d: 0, large: 19, haut: 5.4, talus: true, blocs: [[-7.4, 0, 1.9, 3, -0.6, 1.2, 0.2], [7.3, 0, 2, 3.3, -0.6, 1.2, -0.3], [-4.9, 0, 2.2, 4.5, -0.4, 1.5, -0.3], [4.9, 0, 2.2, 4.1, -0.4, 1.5, 0.4], [-2.95, 0, 1.2, 2.3, 0, 1, 0.1], [3, 0, 1.1, 1.8, 0, 0.9, -0.1]] },
];

/** Le sol qui monte : `cote` va de -1 à 1 ; au-delà de la neige tassée, il se relève en congères contre les parois. */
function rampe(demi, relever) {
  const [nx, nz] = [24, 68];
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= nz; j++) {
    const d = (j / nz) * LONG;
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1;
      const x = u * demi;
      const bord = Math.max(0, Math.abs(x) - DEMI);
      const congere = doux(Math.min(1, bord / 1.5)) * Math.min(1, d / 3) * (0.75 + Math.sin(d * 1.7 + (u > 0 ? 2 : 0)) * 0.25);
      const bosses = Math.sin(d * 2.6 + x * 1.3) * 0.05 * Math.min(1, d / 2);
      positions.push(milieuCorniche(d) + x, hauteurCorniche(d) + congere + bosses + relever, -d);
      uvs.push(i / nx, j / nz);
      if (i === nx || j === nz) continue;
      const a = j * (nx + 1) + i;
      indices.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** La neige tassée, au bord mangé par la poudreuse, avec les énormes empreintes de celui qui vient de passer. */
function peindreChemin(demi) {
  const PX = 16; // comme `calqueSentier`
  const [l, h] = [Math.round(demi * 2 * PX), LONG * PX];
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  const hasard = creerHasard(5);
  const couleurs = ['#b0c0d6', '#bccbdf', '#c8d5e6', '#a4b5ce'];
  const empreintes = [];
  for (let k = 0, d = 1.4; d < LONG - 1; d += 1.25, k++) empreintes.push([k % 2 ? 0.55 : -0.5, d]);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i++) {
      const [x, d] = [(i + 0.5) / PX - demi, (h - j - 0.5) / PX];
      const vague = Math.sin(x * 2.1 + d * 1.9) * 0.16 + Math.sin(d * 3.7 - x) * 0.13 + (hasard() - 0.5) * 0.3;
      const dehors = Math.abs(x) - DEMI + vague;
      const tirage = hasard() * hasard();
      if (dehors > 0) continue;
      ctx.fillStyle = dehors > -0.14 ? '#92a6c4' : couleurs[Math.floor(tirage * 4)];
      for (const [ex, ed] of empreintes) {
        const [a, b] = [(x - ex) / 0.3, (d - ed) / 0.42];
        const orteil = b > 0.7 && b < 1.35 && Math.abs(((a + 1.5) % 0.75) - 0.37) < 0.24 && Math.abs(a) < 0.95;
        const r = Math.hypot(a, b);
        // Creusée : ombre dedans, bord éclairé en bas à droite.
        if (r < 1 || orteil) ctx.fillStyle = a - b < -0.5 ? '#7488ab' : '#8a9dbd';
        else if (r < 1.22 && a - b > 0.5) ctx.fillStyle = NEIGES[3];
      }
      ctx.fillRect(i, j, 1, 1);
    }
  }
  return texture(toile);
}

/**
 * @param {THREE.Material} neige  la matière du sol enneigé autour
 * @param {(x: number, z: number) => [number, number]} uvNeige  sa place dans l'image, pour que rien ne se voie au raccord
 */
export function cheminCorniche(neige, uvNeige) {
  const g = new THREE.Group();
  for (const { d, large, haut, blocs, talus = false } of PAROIS) {
    const pan = panDeMontagne({ blocs, talus }, large, haut);
    pan.position.z = -d;
    g.add(pan);
  }
  const forme = rampe(4.6, 0);
  const [p, uv] = [forme.getAttribute('position'), forme.getAttribute('uv')];
  for (let k = 0; k < p.count; k++) uv.setXY(k, ...uvNeige(p.getX(k), p.getZ(k)));
  const matiere = neige.clone();
  matiere.depthWrite = true;
  const sol = new THREE.Mesh(forme, matiere);
  const tasse = new THREE.Mesh(rampe(2.4, 0.03), new THREE.MeshLambertMaterial({ map: peindreChemin(2.4), alphaTest: 0.5 }));
  sol.receiveShadow = tasse.receiveShadow = true;
  g.add(sol, tasse);
  return g;
}

/** Un objet planté en (x, z) par rapport au départ, large de 2 × `demi`, serait-il dans une paroi ou sur le chemin ? */
export function dansCorniche(x, z, demi) {
  const d = -z;
  if (d < -1.5 || d > LONG + 1) return false;
  const paroi = PAROIS.findLast((p) => p.d >= d - 0.5) ?? PAROIS[0];
  return Math.abs(x) < paroi.large / 2 - 0.6 + demi * 0.6;
}

/** Ce qui arrête les personnages au pied des parois : [x, z, rayon] par rapport au départ. */
export const PIEDS_CORNICHE = [-1, 1].flatMap((s) => [[s * 2.95, -0.1, 0.95], [s * 4.6, -0.1, 1], [s * 6.1, -0.2, 1], [s * 7.6, -0.3, 1]]);
