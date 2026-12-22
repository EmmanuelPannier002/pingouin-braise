/** Les meubles de la salle de bain de Lucy : baignoire sur pieds, lavabo et miroir, serviettes, carrelage et faïence. */
import * as THREE from 'three';
import { boite } from '../../engine/decor.js';
import { toile } from './interieursVille.js';
import { enRelief } from './relief.js';

const OR = '#e8b84a';
const lambert = (color) => new THREE.MeshLambertMaterial({ color });

const ombrer = (g) => {
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
};

/** Sol : damier blanc et bleu clair, avec joints et reflets. */
export const carrelage = () =>
  toile(64, 64, (ctx) => {
    for (const [x, y, c, clair, sombre] of [[0, 0, '#c9c0ae', '#d8d0c0', '#a89c88'], [32, 32, '#c9c0ae', '#d8d0c0', '#a89c88'], [32, 0, '#7ba6b8', '#93bccb', '#5b8498'], [0, 32, '#7ba6b8', '#93bccb', '#5b8498']]) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 32, 32);
      ctx.fillStyle = clair;
      ctx.fillRect(x + 1, y + 1, 30, 1);
      ctx.fillRect(x + 1, y + 1, 1, 30);
      for (const [a, b, l] of [[6, 7, 6], [10, 9, 4], [20, 22, 5]]) ctx.fillRect(x + a, y + b, l, 1);
      ctx.fillStyle = sombre;
      ctx.fillRect(x, y + 31, 32, 1);
      ctx.fillRect(x + 31, y, 1, 32);
    }
  }).map;

/** Murs : petits carreaux de faïence crème, un sur huit avec une étoile rose. */
export const faience = () =>
  toile(64, 64, (ctx) => {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const [x, y] = [i * 16, j * 16];
        ctx.fillStyle = (i * 3 + j) % 4 ? '#c0d2d4' : '#b6cace';
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = '#d6e4e4';
        ctx.fillRect(x + 1, y + 1, 14, 1);
        ctx.fillRect(x + 1, y + 1, 1, 14);
        ctx.fillStyle = '#8aa6ae';
        ctx.fillRect(x, y + 15, 16, 1);
        ctx.fillRect(x + 15, y, 1, 16);
        if ((i + j * 2) % 8 !== 1) continue;
        ctx.fillStyle = '#e08aa0';
        ctx.fillRect(x + 7, y + 4, 2, 8);
        ctx.fillRect(x + 4, y + 7, 8, 2);
        ctx.fillStyle = '#f4b8c4';
        ctx.fillRect(x + 7, y + 7, 2, 2);
      }
    }
  }).map;

/** Émail blanc, bleuté vers le bas, avec un reflet et un filet doré. */
const email = () =>
  toile(64, 64, (ctx, l, h) => {
    for (let y = 0; y < h; y += 2) {
      const t = y / h;
      ctx.fillStyle = `rgb(${Math.round(226 - 62 * t)}, ${Math.round(226 - 46 * t)}, ${Math.round(230 - 22 * t)})`;
      ctx.fillRect(0, y, l, 2);
    }
    ctx.fillStyle = '#ffffff';
    for (const [x, y, a, b] of [[8, 18, 2, 16], [12, 20, 1, 10], [40, 18, 2, 14], [44, 22, 1, 8]]) ctx.fillRect(x, y, a, b);
  });

/** Une forme tournée (profil [rayon, hauteur]), étirée dans la longueur. */
function tournee(profil, mat, etirement = 1) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), 32), mat);
  mat.side = THREE.DoubleSide;
  m.scale.x = etirement;
  return m;
}

/** Baignoire ancienne sur pieds dorés, remplie d'eau et de mousse, avec son robinet et un canard. */
export function baignoire() {
  const g = new THREE.Group();
  const cuve = tournee([[0.02, 0.2], [0.4, 0.2], [0.55, 0.34], [0.62, 0.62], [0.64, 0.86], [0.7, 0.9], [0.7, 0.95], [0.62, 0.97], [0.57, 0.9], [0.54, 0.6]], email(), 1.95);
  const filet = new THREE.Mesh(new THREE.TorusGeometry(0.645, 0.018, 6, 40), lambert(OR));
  filet.rotation.x = Math.PI / 2;
  filet.scale.x = 1.95;
  filet.position.y = 0.8;
  const eau = new THREE.Mesh(new THREE.CircleGeometry(0.57, 32), toile(64, 64, (ctx, l, h) => {
    ctx.fillStyle = '#7cc8dc';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#b4e6ee';
    for (let k = 0; k < 22; k++) ctx.fillRect((k * 23) % 60, (k * 13) % 62, 5 + (k % 3) * 2, 1);
  }));
  eau.rotation.x = -Math.PI / 2;
  eau.scale.x = 1.95;
  eau.position.y = 0.84;
  g.add(cuve, filet, eau);
  // La mousse : des bulles serrées à gauche et au bord.
  const blanc = lambert('#dfe6ea');
  const bleu = lambert('#c4dce6');
  for (let k = 0; k < 34; k++) {
    const a = k * 2.4;
    const r = 0.12 + ((k * 37) % 40) / 100;
    const bulle = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + ((k * 7) % 5) * 0.018, 1), k % 3 ? blanc : bleu);
    bulle.position.set(-0.35 + Math.cos(a) * r * 1.35, 0.86 + ((k * 11) % 4) * 0.02, Math.sin(a) * r * 0.85);
    g.add(bulle);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pied = tournee([[0.02, 0], [0.09, 0.01], [0.1, 0.07], [0.05, 0.13], [0.09, 0.27], [0.02, 0.3]], lambert(OR));
      pied.position.set(sx * 0.78, 0, sz * 0.34);
      g.add(pied);
    }
  }
  // Robinet doré au bout de droite.
  const tuyau = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), lambert(OR));
  tuyau.position.set(1.28, 1.13, 0);
  const bec = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 12, Math.PI), lambert(OR));
  bec.position.set(1.15, 1.34, 0);
  g.add(tuyau, bec);
  for (const [z, c] of [[-0.14, '#d8584e'], [0.14, '#4a88c8']]) {
    const robinet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), lambert(c));
    robinet.position.set(1.28, 1.08, z);
    g.add(robinet);
  }
  // Le canard.
  const jaune = lambert('#f8cc3a');
  const corps = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), jaune);
  corps.scale.set(1.25, 0.8, 1);
  corps.position.set(0.55, 0.91, 0.12);
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), jaune);
  tete.position.set(0.63, 1.03, 0.12);
  const becCanard = boite(0.06, 0.025, 0.05, '#e8762a');
  becCanard.position.set(0.71, 1.02, 0.12);
  const oeil = boite(0.02, 0.025, 0.012, '#2a1a14');
  oeil.position.set(0.66, 1.05, 0.186);
  g.add(corps, tete, becCanard, oeil);
  return ombrer(g);
}

/** Lavabo sur un meuble en bois (les portes du buffet), miroir encadré et flacons. Dos en z = 0. */
export function lavabo(o, textures) {
  const g = new THREE.Group();
  const portes = textures.buffet && enRelief(o.morceau('buffet', [28, 32, 180, 115]), { largeur: 1.1, profondeur: 0.6 });
  if (portes) {
    portes.position.y = 0.05;
    g.add(portes);
  }
  const plan = boite(1.2, 0.08, 0.72, '#d6cec0');
  plan.position.set(0, 0.79, 0.35);
  const vasque = tournee([[0.05, 0.02], [0.2, 0.03], [0.3, 0.14], [0.33, 0.17], [0.28, 0.17], [0.2, 0.07], [0.02, 0.06]], email(), 1.15);
  vasque.position.set(0, 0.82, 0.38);
  const robinet = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 10, Math.PI), lambert(OR));
  robinet.rotation.y = Math.PI / 2;
  robinet.position.set(0, 1.08, 0.12);
  g.add(plan, vasque, robinet);
  for (const [x, h, c] of [[-0.46, 0.2, '#b06ac8'], [-0.33, 0.14, '#e08aa0'], [0.46, 0.17, '#5aa88a']]) {
    const flacon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, h, 8), lambert(c));
    flacon.position.set(x, 0.83 + h / 2, 0.24);
    const bouchon = boite(0.05, 0.05, 0.05, OR);
    bouchon.position.set(x, 0.85 + h, 0.24);
    g.add(flacon, bouchon);
  }
  const glace = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.0), toile(38, 50, (ctx, l, h) => {
    ctx.fillStyle = '#b4d8e4';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#d6eef4';
    for (let y = 0; y < h; y++) ctx.fillRect(26 - y / 2, y, 9, 1);
    ctx.fillStyle = '#f4fcff';
    for (let y = 0; y < h; y++) ctx.fillRect(38 - y / 2, y, 2, 1);
  }));
  glace.position.set(0, 1.95, 0.04);
  g.add(glace);
  for (const [l, h, x, y] of [[0.92, 0.09, 0, 2.48], [0.92, 0.09, 0, 1.42], [0.09, 1.1, -0.42, 1.95], [0.09, 1.1, 0.42, 1.95]]) {
    const cadre = boite(l, h, 0.1, '#a8703c');
    cadre.position.set(x, y, 0.05);
    g.add(cadre);
  }
  return ombrer(g);
}

/** Barre dorée contre le mur ouest (dos en x = 0), avec deux serviettes ; un panier de linge dessous. */
export function porteServiettes() {
  const g = new THREE.Group();
  const barre = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 8), lambert(OR));
  barre.rotation.x = Math.PI / 2;
  barre.position.set(0.16, 1.7, 0);
  g.add(barre);
  for (const z of [-0.86, 0.86]) {
    const fixation = boite(0.18, 0.07, 0.07, OR);
    fixation.position.set(0.08, 1.7, z);
    g.add(fixation);
  }
  for (const [z, fond, bande, pli] of [[-0.4, '#d98a9c', '#ecd0cc', '#b86a80'], [0.4, '#d8ceb8', '#e8b84a', '#dccdb0']]) {
    const tissu = toile(32, 48, (ctx, l, h) => {
      ctx.fillStyle = fond;
      ctx.fillRect(0, 0, l, h);
      ctx.fillStyle = pli;
      for (const x of [6, 15, 25]) ctx.fillRect(x, 4, 1, h);
      for (let y = 0; y < h; y += 3) for (let x = y % 2; x < l; x += 5) ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = bande;
      ctx.fillRect(0, h - 12, l, 4);
      ctx.fillRect(0, h - 5, l, 1);
    });
    const serviette = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.62), tissu);
    serviette.position.set(0.18, 1.26, z);
    g.add(serviette);
  }
  const osier = toile(32, 32, (ctx, l, h) => {
    for (let y = 0; y < h; y += 4) for (let x = 0; x < l; x += 4) (ctx.fillStyle = (x + y) % 8 ? '#b98a4e' : '#d8ac6a'), ctx.fillRect(x, y, 4, 4), (ctx.fillStyle = '#8a6030'), ctx.fillRect(x, y + 3, 4, 1);
  });
  const panier = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 14), osier);
  panier.position.set(0.3, 0.21, 0.4);
  const linge = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lambert('#f0a4b4'));
  linge.scale.y = 0.5;
  linge.position.set(0.3, 0.43, 0.4);
  g.add(panier, linge);
  return ombrer(g);
}
