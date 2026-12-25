/**
 * L'entrée de la grotte du mont Hakobe, tout en volume : un pan de montagne fait de blocs taillés à facettes, coiffés de
 * neige, une vraie ouverture dont le tunnel s'enfonce dans le noir, des glaçons pendus à la voûte et des cristaux au bord.
 * Le pied est à y = 0, z = 0 ; elle regarde le sud.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { volumeImage } from './decorCarte.js';
import { lire, NEIGES, panDeMontagne, PIERRES, texture } from './pansMontagne.js';

const LARGE = 15.4;
const HAUT = 7.6;
/** L'ouverture : assez grande pour Balkan (4 unités de haut). */
const BAIE = { demi: 2.35, droit: 2.1, haut: 4.35 };
const FOND = 5.6; // longueur du tunnel

/**
 * Les blocs : [x du milieu, bas, demi-largeur, hauteur, recul du pied, épaisseur, x de l'arête]. D'abord la montagne, puis les
 * piliers et le linteau, qui avancent. Un bloc de plus = une ligne de plus.
 */
const BLOCS = [
  [-0.6, 0, 4.6, 7.3, -1.5, 1.5, -0.8],
  [3.6, 0, 3.4, 6.1, -1.6, 1.4, 0.5],
  [-4.4, 0, 3.2, 5.6, -1.5, 1.4, -0.4],
  [6, 0, 1.7, 3.7, -1.1, 1.2, 0.2],
  [-6.1, 0, 1.6, 3.3, -1.1, 1.2, -0.2],
  [-3.3, 1.7, 1.7, 3, -0.5, 1.15, -0.3],
  [3.4, 1.6, 1.75, 3.2, -0.5, 1.15, 0.3],
  [0.3, 3.7, 2.7, 2.5, -0.3, 1.35, -0.5],
  [-3.7, 0, 1.55, 2.7, -0.2, 1.1, 0.1],
  [3.8, 0, 1.6, 2.45, -0.2, 1.1, -0.2],
  [-5.4, 0, 1.15, 1.6, 0.1, 0.8, 0.1],
  [5.6, 0, 1.25, 1.8, 0.1, 0.8, 0.2],
];

/** Demi-largeur de l'ouverture à cette hauteur (0 au-dessus de la voûte). */
function demiBaie(y, { demi, droit, haut } = BAIE) {
  if (y < droit) return demi + Math.sin(y * 2.3) * 0.08;
  const t = (y - droit) / (haut - droit);
  return t >= 1 ? 0 : demi * (1 - t ** 2.3) ** 0.62;
}

/** À quelle distance du bord de l'ouverture (négative : dedans), à peu près. */
function horsBaie(x, y) {
  const cote = Math.abs(x) - demiBaie(y);
  const ky = Math.max(0, y - BAIE.droit) / (BAIE.haut - BAIE.droit);
  const rond = (Math.hypot(Math.abs(x) / BAIE.demi, ky) - 1) * 2.25;
  if (y >= BAIE.haut) return rond;
  return y < BAIE.droit ? cote : Math.abs(cote) < Math.abs(rond) ? cote : rond;
}

const MONTAGNE = { blocs: BLOCS, horsBaie };

/** Roche du tunnel, répétable : des blocs sombres et un peu de givre. */
function textureTunnel() {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 96;
  const ctx = toile.getContext('2d');
  const hasard = creerHasard(8);
  const points = Array.from({ length: 17 }, () => [hasard() * 96, hasard() * 96, hasard()]);
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 96; x++) {
      const d = points
        .map(([a, b, t]) => [Math.hypot(Math.min(Math.abs(a - x), 96 - Math.abs(a - x)), Math.min(Math.abs(b - y), 96 - Math.abs(b - y))), t])
        .sort((a, b) => a[0] - b[0]);
      const joint = d[1][0] - d[0][0];
      const ton = joint < 1.6 ? 1 : joint < 3.4 ? 5 : 3 + d[0][1] * 1.4 + (hasard() - 0.5);
      ctx.fillStyle = PIERRES[Math.max(0, Math.min(5, Math.round(ton)))];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const t = texture(toile);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Le tunnel : la voûte se resserre, tourne un peu et s'éteint dans le noir ; au sol, l'ombre gagne la neige. */
function tunnel() {
  const contour = [];
  const tour = 15;
  for (let k = 0; k <= 6; k++) contour.push([-demiBaie((k / 6) * BAIE.droit), (k / 6) * BAIE.droit]);
  for (let k = 1; k < tour; k++) {
    const a = Math.PI * (1 - k / tour);
    const y = BAIE.droit + (BAIE.haut - BAIE.droit) * Math.sin(a);
    contour.push([Math.sign(Math.cos(a)) * demiBaie(y), y]);
  }
  for (let k = 6; k >= 0; k--) contour.push([demiBaie((k / 6) * BAIE.droit), (k / 6) * BAIE.droit]);
  const bosse = creerHasard(31);
  const rangs = 12;
  const positions = [];
  const couleurs = [];
  const uvs = [];
  const indices = [];
  for (let r = 0; r <= rangs; r++) {
    const t = r / rangs;
    const serre = 1.05 - t * 0.3;
    // Un reflet bleu de glace à mi-chemin : le noir n'est pas une tache plate.
    const clair = (1 - t) ** 1.7 * 0.8;
    const bleu = Math.exp(-(((t - 0.34) / 0.2) ** 2)) * 0.13;
    contour.forEach(([x, y], k) => {
      const b = r && r < rangs ? (bosse() - 0.5) * 0.36 : 0;
      positions.push(x * (serre + b * 0.3) + t * t * 0.7, y * serre * (1 - t * 0.2) + (y > 0.2 ? b : 0), 0.25 - t * FOND);
      const v = Math.max(0, clair * (0.75 + bosse() * 0.4));
      couleurs.push(v * 0.8 + bleu * 0.3, v * 0.9 + bleu * 0.9, v + bleu * 1.7);
      uvs.push(k * 0.13, t * 1.4);
      if (r === rangs || k === contour.length - 1) return;
      const a = r * contour.length + k;
      indices.push(a, a + contour.length, a + 1, a + 1, a + contour.length, a + contour.length + 1);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  // Sans brume : elle blanchirait le fond du trou.
  const parois = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: textureTunnel(), vertexColors: true, side: THREE.DoubleSide, fog: false }));

  const fond = new THREE.Mesh(new THREE.PlaneGeometry(BAIE.demi * 2.4, BAIE.haut * 0.76), new THREE.MeshBasicMaterial({ color: '#04060d', fog: false }));
  fond.position.set(0.7, BAIE.haut * 0.36, 0.3 - FOND);

  const sol = new THREE.PlaneGeometry(1, FOND, 1, 16);
  const p = sol.getAttribute('position');
  const teintes = [];
  for (let k = 0; k < p.count; k++) {
    const t = 0.5 - p.getY(k) / FOND; // 0 au fond du plan, 1 au seuil
    const profond = 1 - t;
    teintes.push(0.012, 0.018, 0.045, Math.min(1, Math.max(0, profond) ** 0.75 * 1.6));
    p.setX(k, Math.sign(p.getX(k)) * BAIE.demi * 1.12 + profond * profond * 0.7);
  }
  sol.setAttribute('color', new THREE.Float32BufferAttribute(teintes, 4));
  const ombre = new THREE.Mesh(sol, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }));
  ombre.rotation.x = -Math.PI / 2;
  ombre.position.set(0, 0.03, 0.55 - FOND / 2);
  const groupe = new THREE.Group();
  groupe.add(parois, fond, ombre);
  return groupe;
}

/** Glaçons à facettes, pendus au bord de la voûte. */
function glacons() {
  const toile = document.createElement('canvas');
  toile.width = 20;
  toile.height = 32;
  const ctx = toile.getContext('2d');
  const hasard = creerHasard(3);
  for (let x = 0; x < 20; x++) {
    for (let y = 0; y < 32; y++) {
      const arete = x % 4;
      ctx.fillStyle = y < 4 ? NEIGES[3] : arete === 0 ? '#4474a6' : ['#74aad2', '#b4dcf0', '#8cc0e2', '#d8f2ff'][(Math.floor(x / 4) + (hasard() < 0.15 ? 1 : 0)) % 4];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const matiere = new THREE.MeshLambertMaterial({ map: texture(toile), flatShading: true });
  const forme = new THREE.ConeGeometry(0.5, 1, 5).rotateX(Math.PI).translate(0, -0.5, 0);
  const uv = forme.getAttribute('uv');
  for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k)); // la neige en haut
  const groupe = new THREE.Group();
  for (const [x, long, large] of [[-1.95, 0.55, 0.2], [-1.62, 1.05, 0.28], [-1.2, 0.6, 0.2], [-0.82, 1.25, 0.3], [-0.42, 0.5, 0.18], [0.1, 0.85, 0.25], [0.5, 0.42, 0.17], [0.92, 1.15, 0.3], [1.36, 0.6, 0.2], [1.68, 0.95, 0.27], [2, 0.5, 0.18]]) {
    const g = new THREE.Mesh(forme, matiere);
    let y = BAIE.haut;
    while (y > 0 && demiBaie(y) < Math.abs(x)) y -= 0.05;
    g.position.set(x, y + 0.16, (lire(MONTAGNE, x, y + 0.12)?.z ?? 0.4) - 0.16);
    g.scale.set(large, long, large);
    g.rotation.y = x * 7;
    groupe.add(g);
  }
  return groupe;
}

/** @param {{ cristaux_glace?: THREE.Texture }} textures @returns {THREE.Group} */
export function entreeGrotte(textures = {}) {
  const g = new THREE.Group();
  g.add(panDeMontagne(MONTAGNE, LARGE, HAUT), tunnel(), glacons());
  const image = textures.cristaux_glace?.image;
  if (image) {
    // Des cristaux bleutés de chaque côté du seuil ; le milieu reste libre pour passer.
    const forme = volumeImage(image, [0, 0, image.width, image.height], { grille: 16, epaisseur: 0.3, penche: 0.2, nuance: 0.5 });
    const matiere = new THREE.MeshLambertMaterial({ map: textures.cristaux_glace, alphaTest: 0.5, alphaToCoverage: true, emissive: '#2f6fb0', emissiveIntensity: 0.35 });
    for (const [x, z, l] of [[-2.05, -0.5, 1], [2.1, -0.75, 1.15], [-1.75, -2.1, 0.8]]) {
      const c = new THREE.Mesh(forme, matiere);
      c.position.set(x, 0, z);
      c.scale.setScalar(l);
      g.add(c);
    }
  }
  return g;
}

/** Un objet planté en (x, z) par rapport à l'entrée, large de 2 × `demi`, serait-il dans la montagne ou dans son tunnel ? */
export function dansEntree(x, z, demi) {
  const cote = Math.abs(x);
  return (cote < LARGE / 2 - 0.9 + demi * 0.6 && z > -1.8 && z < 1.5) || (cote < BAIE.demi + 0.6 + demi && z > -FOND - 1.4 && z <= 0);
}

/** Ce qui arrête les personnages : [x, z, rayon] par rapport à l'entrée. On peut s'avancer un peu sous la voûte. */
export const PIEDS_ENTREE = [...[-1, 1].flatMap((s) => [[s * 3.3, -0.1, 0.95], [s * 4.6, -0.1, 1], [s * 5.9, -0.2, 1], [s * 7, -0.4, 0.9], [s * 2.4, -1.4, 0.7]]), [-1.2, -2.4, 1], [0, -2.5, 1], [1.2, -2.4, 1]];
