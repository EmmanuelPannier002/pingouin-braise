/**
 * Les meubles et les murs de la résidence Ebar : tout y est un peu trop grand, un peu trop doré, et à l'effigie du comte.
 * Sert à la bibliothèque (bibliothequeEbar.js), au manoir à explorer (decorResidence.js) et au fond de combat (combatResidence.js).
 * Chaque meuble est posé sur y = 0, son devant vers +z.
 */
import * as THREE from 'three';
import { boite } from '../../engine/decor.js';
import { COUCHES_BIBLIOTHEQUE } from './appartementLucy.js';
import { ombrer, placer, planche, toile } from './armurerie.js';
import { enRelief, meubleEnCouches } from './relief.js';
import { feuilleReelle } from './sprites.js';
import { ombreDouce } from './volumesVille.js';

export const OR = '#d9a336';
const OR_CLAIR = '#f0c050';
const SOMBRE = '#8a5a48'; // teinte des planches sombres
const uni = (couleur) => new THREE.MeshLambertMaterial({ color: couleur });
/** Une pièce tournée : `profil` = [[rayon, hauteur], …] de bas en haut. */
const tourne = (profil, couleur, n = 20) => new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), n), new THREE.MeshLambertMaterial({ color: couleur, side: THREE.DoubleSide }));
const boule = (r, couleur) => new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), uni(couleur));

// ---------- Murs et sols ----------

/** Papier peint à rayures et petites couronnes : [fond, rayure, liseré, couronne]. */
export function papierPeint([fond, rayure, lisere, couronne]) {
  return toile(64, 64, (ctx) => {
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) {
      ctx.fillStyle = rayure;
      ctx.fillRect(x, 0, 7, 64);
      ctx.fillStyle = lisere;
      ctx.fillRect(x, 0, 1, 64);
      ctx.fillRect(x + 7, 0, 1, 64);
      for (let y = x % 32 ? 6 : 22; y < 64; y += 32) {
        ctx.fillStyle = couronne;
        ctx.fillRect(x + 9, y + 4, 6, 2);
        for (const [dx, h] of [[9, 3], [11, 4], [14, 3]]) ctx.fillRect(x + dx, y + 4 - h, 1, h);
        ctx.fillRect(x + 12, y, 1, 4);
      }
    }
  }).map;
}

/** Mur de moellons (cellier). */
export function moellons() {
  return toile(64, 64, (ctx) => {
    ctx.fillStyle = '#453c3c';
    ctx.fillRect(0, 0, 64, 64);
    for (let j = 0; j < 4; j++) {
      for (let i = -1; i < 4; i++) {
        const x = i * 20 + (j % 2) * 10;
        const c = 96 + ((i * 37 + j * 53 + 100) % 5) * 9;
        ctx.fillStyle = `rgb(${c + 8}, ${c - 2}, ${c - 10})`;
        ctx.fillRect(x + 1, j * 16 + 1, 18, 14);
        ctx.fillStyle = `rgb(${c + 34}, ${c + 22}, ${c + 10})`;
        ctx.fillRect(x + 1, j * 16 + 1, 18, 2);
        ctx.fillStyle = `rgb(${c - 26}, ${c - 32}, ${c - 36})`;
        ctx.fillRect(x + 1, j * 16 + 13, 18, 2);
        ctx.fillRect(x + 6 + ((i + 4) % 3) * 3, j * 16 + 6, 3, 1);
      }
    }
  }).map;
}

/** Dallage en damier, chaque dalle biseautée : lumière en haut à gauche, ombre en bas à droite. */
export function damier(clair, sombre) {
  const nuance = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
  return toile(128, 128, (ctx) => {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const c = (i + j) % 2 ? sombre : clair;
        const [x, y] = [i * 32, j * 32];
        ctx.fillStyle = nuance(c, 0.45);
        ctx.fillRect(x, y, 32, 32);
        ctx.fillStyle = nuance(c, 0.94 + ((i * 7 + j * 3) % 4) * 0.04);
        ctx.fillRect(x + 1, y + 1, 30, 30);
        ctx.fillStyle = nuance(c, 1.35);
        ctx.fillRect(x + 1, y + 1, 30, 1);
        ctx.fillRect(x + 1, y + 1, 1, 30);
        ctx.fillStyle = nuance(c, 0.68);
        ctx.fillRect(x + 1, y + 30, 30, 1);
        ctx.fillRect(x + 30, y + 1, 1, 30);
        // Une veine de marbre.
        ctx.fillStyle = nuance(c, 1.15);
        for (let k = 0; k < 14; k++) ctx.fillRect(x + 5 + k + (i % 2) * 6, y + 8 + ((k * (3 + j)) % 5) + k, 1, 1);
      }
    }
  }).map;
}

/** Dalles de pierre brute (cellier, passage). */
export function dalles() {
  return toile(128, 128, (ctx) => {
    ctx.fillStyle = '#3a3230';
    ctx.fillRect(0, 0, 128, 128);
    const rangs = [[0, 40, 44], [40, 30, 42], [70, 30, 36], [100, 28, 48]];
    rangs.forEach(([y, h, l], j) => {
      for (let i = -1; i < 4; i++) {
        const x = i * l + j * 17;
        const c = 88 + ((i * 41 + j * 29 + 90) % 6) * 7;
        ctx.fillStyle = `rgb(${c + 6}, ${c - 2}, ${c - 8})`;
        ctx.fillRect(x + 1, y + 1, l - 2, h - 2);
        ctx.fillStyle = `rgb(${c + 28}, ${c + 18}, ${c + 8})`;
        ctx.fillRect(x + 1, y + 1, l - 2, 1);
        ctx.fillStyle = `rgb(${c - 24}, ${c - 28}, ${c - 30})`;
        ctx.fillRect(x + 1, y + h - 3, l - 2, 2);
        ctx.fillRect(x + 9, y + 9, 8, 1);
        ctx.fillRect(x + 16, y + 10, 5, 1);
      }
    });
  }).map;
}

// ---------- À la gloire du comte ----------

let feuilleComte = null;
/** Le comte en peinture : `ligne` 0 de face, 2 de profil. L'image arrive un peu après le cadre. */
function peintureComte(fond, ligne, l = 48, h = 60) {
  const mat = toile(l, h, (ctx) => {
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, l, h);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < l; x += 2) {
        const d = Math.hypot(x / l - 0.45, y / h - 0.35);
        ctx.fillStyle = `rgba(${d < 0.4 ? '255, 236, 190' : '20, 8, 16'}, ${Math.abs(d - 0.4) * 0.5 + ((x * 7 + y * 13) % 5) * 0.012})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  });
  feuilleComte ??= feuilleReelle('comte_ebar_exploration');
  feuilleComte?.then((image) => {
    if (!image) return;
    const ctx = mat.map.image.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const part = 40; // la tête et le buste
    ctx.drawImage(image, 12, ligne * 64 + 8, part, part, 0, h - l, l, l);
    mat.map.needsUpdate = true;
  });
  return mat;
}

/** Un portrait du comte, dans un cadre doré à coins ronds. Son bas est à y = 0. */
export function portraitComte({ l = 1.3, h = 1.6, fond = '#6a3a52', profil = false } = {}) {
  const g = new THREE.Group();
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(l, h), peintureComte(fond, profil ? 2 : 0)), 0, h / 2, 0.06);
  const e = 0.13;
  for (const [L, H, x, y] of [[l + 2 * e, e, 0, -e / 2], [l + 2 * e, e, 0, h + e / 2], [e, h, -(l + e) / 2, h / 2], [e, h, (l + e) / 2, h / 2]]) placer(g, boite(L, H, 0.16, OR), x, y, 0.08);
  for (const [L, H, x, y] of [[l, 0.04, 0, 0.02], [l, 0.04, 0, h - 0.02], [0.04, h, -l / 2 + 0.02, h / 2], [0.04, h, l / 2 - 0.02, h / 2]]) placer(g, boite(L, H, 0.1, '#8a5a1c'), x, y, 0.07);
  for (const s of [-1, 1]) for (const y of [-e / 2, h + e / 2]) placer(g, boule(0.12, OR_CLAIR), s * (l + e) / 2, y, 0.13);
  placer(g, boule(0.16, OR_CLAIR), 0, h + e, 0.13);
  return ombrer(g);
}

/** La statue du comte, plus grande que lui : socle à gradins, redingote, moustache et bras levé. */
export function statueComte(couleur = '#d8d2c4') {
  const g = new THREE.Group();
  const p = uni(couleur);
  const sculpter = (geo, x, y, z, sx = 1, sy = 1, sz = 1, r = [0, 0, 0]) => {
    const m = placer(g, new THREE.Mesh(geo, p), x, y, z, r);
    m.scale.set(sx, sy, sz);
    return m;
  };
  for (const [l, h, y, c] of [[1.3, 0.16, 0.08, '#6a5a52'], [1.12, 0.62, 0.47, '#8a7a70'], [1.24, 0.12, 0.84, '#6a5a52']]) placer(g, boite(l, h, l * 0.9, c), 0, y, 0);
  placer(g, boite(0.66, 0.2, 0.04, OR), 0, 0.48, 0.52);
  const sphere = new THREE.SphereGeometry(0.4, 18, 14);
  const membre = new THREE.CapsuleGeometry(0.1, 0.34, 4, 10);
  for (const s of [-1, 1]) sculpter(membre, s * 0.17, 1.16, 0, 1.1, 1, 1.1);
  sculpter(sphere, 0, 1.66, 0, 1.12, 1.02, 0.95);
  sculpter(new THREE.ConeGeometry(0.5, 0.7, 18, 1, true), 0, 1.5, -0.1, 1, 1, 0.8);
  sculpter(sphere, 0, 2.24, 0.02, 0.84, 0.78, 0.8);
  sculpter(sphere, 0, 2.12, 0.2, 0.5, 0.24, 0.42);
  sculpter(sphere, 0, 2.23, 0.36, 0.17, 0.15, 0.17);
  for (const s of [-1, 1]) {
    const moustache = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 8, 14, Math.PI), p);
    placer(g, moustache, s * 0.14, 2.14, 0.34, [Math.PI, 0, 0]);
  }
  sculpter(membre, -0.5, 1.72, 0.08, 1, 1, 1, [0, 0, -0.55]);
  sculpter(membre, 0.56, 2.06, 0.04, 1, 1.15, 1, [0, 0, -0.5]);
  sculpter(sphere, 0.68, 2.36, 0.04, 0.28, 0.28, 0.28);
  g.add(ombreDouce(1.9, 1.5, 0.5));
  return ombrer(g);
}

// ---------- Meubles ----------

/** La bibliothèque de la ville, avec un vrai dos : on peut la poser au milieu d'une pièce. */
export function rayonnage(o, textures, l = 1.9) {
  const g = new THREE.Group();
  const corps = meubleEnCouches(o, 'bibliotheque', textures.bibliotheque, l, COUCHES_BIBLIOTHEQUE);
  const h = (240 * l) / 198;
  if (corps) g.add(corps);
  placer(g, planche(o, l - 0.06, h - 0.06, 0.06, SOMBRE), 0, h / 2, 0.02);
  placer(g, planche(o, l - 0.04, 0.08, 0.6, SOMBRE), 0, h - 0.03, 0.3);
  g.userData.hauteur = h;
  return ombrer(g);
}

const LIVRES = ['#8a2432', '#2f4a7a', '#3a6a44', '#c08a2c', '#5a3468', '#a85a2c'];
/** Une pile de livres : tranche de papier entre deux plats de couleur, posés un peu de travers. */
export function pileDeLivres(n = 4, graine = 1) {
  const g = new THREE.Group();
  let y = 0;
  for (let k = 0; k < n; k++) {
    const h = 0.09 + ((k * 3 + graine) % 3) * 0.025;
    const [l, p] = [0.42 - ((k + graine) % 3) * 0.04, 0.32 - ((k * 2 + graine) % 3) * 0.03];
    const livre = new THREE.Group();
    const c = LIVRES[(k * 5 + graine) % LIVRES.length];
    placer(livre, boite(l - 0.05, h - 0.03, p - 0.03, '#efe4c4'), 0.01, h / 2, 0);
    for (const dy of [0.012, h - 0.012]) placer(livre, boite(l, 0.024, p, c), 0, dy, 0);
    placer(livre, boite(0.03, h, p, c), -l / 2 + 0.015, h / 2, 0);
    placer(livre, boite(0.034, 0.02, p + 0.004, OR), -l / 2 + 0.015, h / 2, 0);
    placer(g, livre, ((k * 7 + graine) % 5) * 0.015 - 0.03, y, 0, [0, ((k * 11 + graine * 3) % 7) * 0.09 - 0.27, 0]);
    y += h;
  }
  g.userData.hauteur = y;
  return ombrer(g);
}

/** Le livre Daybreak : couverture dorée, soleil levant en relief. */
export function livreDaybreak() {
  const g = new THREE.Group();
  placer(g, boite(0.5, 0.66, 0.1, '#f4ead0'), 0.015, 0, 0);
  for (const z of [-0.065, 0.065]) placer(g, boite(0.56, 0.72, 0.03, '#d49a28'), 0, 0, z);
  placer(g, boite(0.04, 0.72, 0.16, '#a86a18'), -0.27, 0, 0);
  const soleil = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 18, 1, false, 0, Math.PI), uni('#fff0a8'));
  placer(g, soleil, 0.01, -0.06, 0.09, [Math.PI / 2, Math.PI / 2, 0]);
  for (let k = 0; k < 5; k++) {
    const a = (k / 4) * Math.PI;
    placer(g, boite(0.09, 0.025, 0.02, '#fff0a8'), 0.01 + Math.cos(a) * 0.2, -0.06 + Math.sin(a) * 0.2, 0.09, [0, 0, a]);
  }
  placer(g, boite(0.44, 0.03, 0.02, '#fff0a8'), 0.01, -0.09, 0.09);
  return ombrer(g);
}

/** Une échelle de bibliothèque, appuyée vers le fond. */
export function echelle(o, h = 2.7) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) placer(g, planche(o, 0.09, h, 0.1, '#d0a080'), s * 0.32, h / 2, 0);
  for (let y = 0.3; y < h; y += 0.36) placer(g, planche(o, 0.6, 0.07, 0.12, '#e8bc98'), 0, y, 0.01);
  g.rotation.x = -0.2;
  const pied = new THREE.Group();
  pied.add(g, ombreDouce(1, 0.6, 0.4));
  return ombrer(pied);
}

/** Un globe terrestre dans son arceau doré. */
export function globe() {
  const g = new THREE.Group();
  g.add(tourne([[0.36, 0], [0.34, 0.06], [0.1, 0.12], [0.07, 0.34], [0.13, 0.46], [0.05, 0.52], [0, 0.52]], '#7a4a2a'));
  const terre = toile(64, 32, (ctx, l, h) => {
    ctx.fillStyle = '#4a86b0';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#c8b070';
    for (const [x, y, w, H] of [[6, 8, 14, 9], [10, 15, 8, 9], [30, 6, 18, 8], [36, 13, 9, 11], [52, 18, 9, 6]]) ctx.fillRect(x, y, w, H);
    ctx.fillStyle = '#6a9a58';
    for (const [x, y, w, H] of [[8, 10, 7, 4], [33, 8, 9, 3], [38, 15, 5, 6]]) ctx.fillRect(x, y, w, H);
  });
  placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), terre), 0, 0.94, 0, [0, 0.6, 0.35]);
  placer(g, new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 28), uni(OR)), 0, 0.94, 0);
  g.add(ombreDouce(1.1, 0.8, 0.5));
  return ombrer(g);
}

/** Un fauteuil capitonné, tourné vers +z. */
export function fauteuil(velours = '#8a2a3a', fonce = '#6a1c2c') {
  const g = new THREE.Group();
  const rembourre = (l, h, p, c) => {
    const geo = new THREE.BoxGeometry(l, h, p, 4, 4, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [pos.getX(i) / l, pos.getY(i) / h, pos.getZ(i) / p].map((v) => 1 - (2 * Math.abs(v)) ** 4 * 0.12);
      pos.setXYZ(i, pos.getX(i) * y * z, pos.getY(i) * x * z, pos.getZ(i) * x * y);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, uni(c));
  };
  placer(g, rembourre(0.98, 0.34, 0.86, fonce), 0, 0.3, 0);
  placer(g, rembourre(0.74, 0.2, 0.74, velours), 0, 0.52, 0.06);
  placer(g, rembourre(0.96, 1.05, 0.26, velours), 0, 0.88, -0.36, [-0.1, 0, 0]);
  for (const s of [-1, 1]) placer(g, rembourre(0.24, 0.5, 0.86, velours), s * 0.48, 0.56, 0);
  for (const x of [-0.26, 0, 0.26]) for (const y of [0.88, 1.16]) placer(g, boule(0.035, OR), x, y, -0.2 - (y - 0.88) * 0.1);
  for (const x of [-0.4, 0.4]) for (const z of [-0.32, 0.34]) placer(g, tourne([[0.03, 0], [0.06, 0.08], [0.05, 0.16]], '#4a2a18', 8), x, 0, z);
  g.add(ombreDouce(1.5, 1.2, 0.5));
  return ombrer(g);
}

/** Une chaise à haut dossier, tournée vers +z. */
export function chaise(o) {
  const g = new THREE.Group();
  for (const x of [-0.22, 0.22]) {
    placer(g, planche(o, 0.08, 1.3, 0.08, SOMBRE), x, 0.65, -0.22);
    placer(g, planche(o, 0.08, 0.48, 0.08, SOMBRE), x, 0.24, 0.2);
    placer(g, boule(0.06, OR), x, 1.33, -0.22);
  }
  placer(g, planche(o, 0.56, 0.08, 0.52, SOMBRE), 0, 0.5, 0);
  placer(g, boite(0.46, 0.08, 0.42, '#9a2e3e'), 0, 0.57, 0.01);
  placer(g, boite(0.38, 0.56, 0.05, '#9a2e3e'), 0, 0.96, -0.2);
  return ombrer(g);
}

/** Une longue table nappée de blanc, chemin de table rouge, dressée pour un seul convive : le comte. */
export function tableDressee(textures, l, p) {
  const g = new THREE.Group();
  placer(g, boite(l, 0.1, p, '#f2eee6'), 0, 0.78, 0);
  // La nappe tombe en plis.
  const plis = Math.round(l / 0.3);
  for (const s of [-1, 1]) {
    for (let k = 0; k < plis; k++) placer(g, boite(l / plis - 0.02, 0.36, 0.05, k % 2 ? '#e2dccf' : '#f6f2ea'), -l / 2 + ((k + 0.5) * l) / plis, 0.58, s * (p / 2 + (k % 2 ? 0 : 0.025)));
  }
  for (const s of [-1, 1]) placer(g, boite(0.05, 0.36, p, '#e2dccf'), s * l / 2, 0.58, 0);
  placer(g, boite(l + 0.06, 0.02, p * 0.34, '#9a2233'), 0, 0.84, 0);
  for (const s of [-1, 1]) placer(g, boite(l + 0.06, 0.024, 0.04, OR), 0, 0.84, s * p * 0.17);
  for (const x of [-l / 2 + 0.5, l / 2 - 0.5]) for (const z of [-p / 2 + 0.25, p / 2 - 0.25]) placer(g, boite(0.14, 0.76, 0.14, '#5a3420'), x, 0.38, z);
  const poserDessus = (nom, largeur, x, z) => {
    const m = enRelief(textures[nom], { largeur, profondeur: 0.1, bosses: 0.04 });
    if (m) placer(g, m, x, 0.85, z);
  };
  for (const x of [-l * 0.3, 0, l * 0.3]) poserDessus('chandelier', 0.5, x, -0.05);
  for (const [nom, x, z] of [['plat_poulet', -l * 0.16, 0.05], ['plat_spaghettis', l * 0.15, 0.05], ['plat_salade', -l * 0.42, 0.1], ['pile_assiettes_8', l * 0.42, 0]]) poserDessus(nom, 0.62, x, z);
  g.add(ombreDouce(l + 1, p + 0.9, 0.5));
  return ombrer(g);
}

/** Le piano à queue du comte : caisse noire cintrée, clavier vers +z, couvercle relevé. */
export function piano() {
  const g = new THREE.Group();
  const contour = new THREE.Shape();
  contour.moveTo(-1, 0);
  contour.lineTo(1, 0);
  contour.lineTo(1, 0.7);
  contour.bezierCurveTo(1, 1.4, 0.1, 1.3, -0.1, 2);
  contour.bezierCurveTo(-0.25, 2.4, -1, 2.4, -1, 1.9);
  contour.closePath();
  const caisse = new THREE.Mesh(new THREE.ExtrudeGeometry(contour, { depth: 0.36, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }), uni('#2a2030'));
  placer(g, caisse, 0, 0.62, 0.2, [-Math.PI / 2, 0, 0]);
  const cordes = new THREE.Mesh(new THREE.ShapeGeometry(contour, 14), uni('#b88a38'));
  placer(g, cordes, 0, 1.02, 0.14, [-Math.PI / 2, 0, 0]).scale.set(0.9, 0.9, 1);
  const couvercle = new THREE.Mesh(new THREE.ExtrudeGeometry(contour, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }), new THREE.MeshLambertMaterial({ color: '#3a2c44', side: THREE.DoubleSide }));
  const charniere = new THREE.Group();
  placer(charniere, couvercle, 1, 0, 0, [-Math.PI / 2, 0, 0]);
  placer(g, charniere, -1, 1.04, 0.2, [0, 0, 0.75]);
  placer(g, boite(0.04, 0.85, 0.04, '#3a2c44'), 0.45, 1.4, -0.5, [0, 0, 0.25]);
  placer(g, boite(1.9, 0.1, 0.34, '#2a2030'), 0, 0.72, 0.36);
  placer(g, boite(1.7, 0.05, 0.26, '#f6f0e2'), 0, 0.8, 0.38);
  for (let k = 0; k < 24; k++) if (![2, 6].includes(k % 7)) placer(g, boite(0.035, 0.04, 0.15, '#1a1420'), -0.79 + k * 0.07, 0.84, 0.33);
  for (const [x, z] of [[-0.8, 0.1], [0.8, 0.1], [-0.6, -1.7]]) placer(g, tourne([[0.05, 0], [0.09, 0.1], [0.06, 0.3], [0.12, 0.62]], '#3a2c44', 10), x, 0, z);
  placer(g, boite(0.7, 0.42, 0.03, '#efe4c4'), 0, 1.24, 0.12, [-0.2, 0, 0]);
  const siege = new THREE.Group();
  placer(siege, boite(0.9, 0.14, 0.4, '#8a2a3a'), 0, 0.5, 0);
  for (const x of [-0.36, 0.36]) placer(siege, boite(0.08, 0.44, 0.3, '#2a2030'), x, 0.22, 0);
  placer(g, siege, 0, 0, 1.1);
  g.add(ombreDouce(3, 3.6, 0.45));
  return ombrer(g);
}

/** Le lit à baldaquin du comte : colonnes torses, ciel de lit à festons, montagne d'oreillers. */
export function litBaldaquin(o) {
  const g = new THREE.Group();
  const [l, p, h] = [3, 3.4, 2.9];
  placer(g, planche(o, l, 0.42, p, SOMBRE), 0, 0.36, 0);
  placer(g, boite(l - 0.16, 0.34, p - 0.2, '#f4eee2'), 0, 0.72, 0.02);
  placer(g, boite(l + 0.04, 0.2, p * 0.68, '#7c3870'), 0, 0.86, p * 0.15);
  placer(g, boite(l + 0.06, 0.06, 0.3, OR), 0, 0.96, -p * 0.17);
  // Les losanges piqués de la courtepointe.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) placer(g, boule(0.05, OR_CLAIR), -1.2 + i * 0.48, 0.97, -0.1 + j * 0.5);
  for (const [x, z, c] of [[-0.75, -1.35, '#fffaf0'], [0.75, -1.35, '#fffaf0'], [-0.4, -1.05, '#e4b8d0'], [0.45, -1.05, '#e4b8d0']]) {
    const oreiller = placer(g, boule(0.5, c), x, 1.05, z);
    oreiller.scale.set(1, 0.42, 0.62);
  }
  placer(g, planche(o, l + 0.1, 1.5, 0.14, SOMBRE), 0, 1.1, -p / 2);
  placer(g, boite(l - 0.4, 0.9, 0.05, '#7c3870'), 0, 1.32, -p / 2 + 0.08);
  for (const x of [-l / 2, l / 2]) {
    for (const z of [-p / 2, p / 2]) {
      const colonne = tourne(Array.from({ length: 15 }, (_, k) => [0.075 + (k % 2) * 0.035, (k * h) / 14]), '#7a4a2c', 12);
      placer(g, colonne, x, 0, z);
      placer(g, boule(0.14, OR_CLAIR), x, h + 0.3, z);
    }
  }
  placer(g, boite(l + 0.3, 0.1, p + 0.3, '#5e2a56'), 0, h + 0.05, 0);
  for (let k = 0; k < 9; k++) {
    const feston = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 14, 1, false, -Math.PI / 2, Math.PI), uni(k % 2 ? '#7c3870' : '#96508a'));
    placer(g, feston, -l / 2 + ((k + 0.5) * l) / 9, h, p / 2 + 0.14, [Math.PI / 2, 0, 0]);
  }
  placer(g, boite(l + 0.34, 0.08, 0.1, OR), 0, h + 0.03, p / 2 + 0.16);
  g.add(ombreDouce(l + 1, p + 1, 0.5));
  return ombrer(g);
}

/** Un fourneau de fonte, sa marmite qui fume dessus. `userData.feu` : les braises, à faire vaciller. */
export function fourneau(o) {
  const g = new THREE.Group();
  placer(g, boite(2.4, 0.95, 0.9, '#3a3438'), 0, 0.5, 0.45);
  placer(g, boite(2.55, 0.1, 1.02, '#5a5258'), 0, 1.02, 0.46);
  for (const x of [-0.72, 0.72]) {
    placer(g, boite(0.8, 0.6, 0.06, '#2a2428'), x, 0.5, 0.92);
    placer(g, boite(0.4, 0.05, 0.06, OR), x, 0.68, 0.98);
  }
  const feu = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ color: 0xff8a30 }));
  placer(g, feu, -0.72, 0.38, 0.96);
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 12), uni('#4a4248')), 0.95, 2.1, 0.3);
  placer(g, tourne([[0, 0], [0.34, 0], [0.44, 0.14], [0.46, 0.36], [0.38, 0.52], [0.42, 0.56], [0.38, 0.56], [0, 0.5]], '#50484c'), -0.6, 1.07, 0.46);
  placer(g, new THREE.Mesh(new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2), uni('#8a8a78')), -0.6, 1.6, 0.46);
  placer(g, tourne([[0, 0], [0.26, 0], [0.3, 0.2], [0.27, 0.2], [0, 0.04]], '#b86a3a'), 0.35, 1.07, 0.5);
  const lueur = o.halo(1, 0xff8a30);
  placer(g, lueur, -0.72, 0.4, 1.02);
  g.userData.feu = lueur;
  g.add(ombreDouce(3, 1.8, 0.5));
  return ombrer(g);
}

/** Un plan de travail de cuisine : planche épaisse, légumes, couteau et rouleau à pâtisserie. */
export function planDeTravail(o, l = 3) {
  const g = new THREE.Group();
  placer(g, planche(o, l, 0.14, 1.2, '#e8c4a0'), 0, 0.86, 0);
  placer(g, planche(o, l - 0.3, 0.08, 1, '#b08468'), 0, 0.3, 0);
  for (const x of [-l / 2 + 0.16, l / 2 - 0.16]) for (const z of [-0.45, 0.45]) placer(g, planche(o, 0.15, 0.8, 0.15, '#b08468'), x, 0.4, z);
  for (const [x, z, r, c] of [[-1, 0.1, 0.16, '#c8402c'], [-0.75, 0.24, 0.13, '#d8582c'], [-0.86, -0.14, 0.14, '#c8402c'], [1.05, -0.1, 0.24, '#7a9a4a'], [0.72, -0.24, 0.2, '#8aaa58']]) placer(g, boule(r, c), x, 0.93 + r * 0.9, z);
  const rouleau = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.5, 4, 10), uni('#e0b880'));
  placer(g, rouleau, 0.1, 1, 0.22, [0, 0.4, Math.PI / 2]);
  placer(g, boite(0.4, 0.02, 0.07, '#c8d0d8'), -0.32, 0.95, 0.3, [0, 0.5, 0]);
  for (const x of [-0.8, 0, 0.8]) placer(g, tourne([[0, 0], [0.22, 0], [0.25, 0.28], [0.2, 0.28], [0, 0.05]], x ? '#b8b0a8' : '#c87a4a', 14), x, 0.35, 0);
  g.add(ombreDouce(l + 0.8, 1.9, 0.5));
  return ombrer(g);
}

/** Une vitrine à trophées : montants dorés, trois étages de coupes. */
export function vitrineTrophees(o, l = 2.2) {
  const g = new THREE.Group();
  const h = 2.4;
  placer(g, planche(o, l, h, 0.08, '#6a4438'), 0, h / 2, 0.04);
  for (const y of [0.12, 0.86, 1.56, h - 0.05]) placer(g, planche(o, l, 0.1, 0.6, '#b07c60'), 0, y, 0.32);
  for (const s of [-1, 1]) {
    placer(g, planche(o, 0.12, h, 0.6, '#b07c60'), s * (l / 2 - 0.04), h / 2, 0.32);
    placer(g, boite(0.05, h, 0.05, OR), s * (l / 2 - 0.04), h / 2, 0.64);
  }
  const coupe = (r, or) => {
    const c = new THREE.Group();
    c.add(tourne([[0.5, 0], [0.5, 0.16], [0.14, 0.3], [0.12, 0.7], [0.5, 1], [0.62, 1.7], [0.56, 1.7], [0.42, 1.06], [0, 0.9]].map(([a, b]) => [a * r, b * r]), or, 14));
    for (const s of [-1, 1]) placer(c, new THREE.Mesh(new THREE.TorusGeometry(r * 0.28, r * 0.06, 6, 14), uni(or)), s * r * 0.7, r * 1.35, 0);
    return c;
  };
  [[0.17, 0.2, 5], [0.91, 0.22, 4], [1.61, 0.19, 5]].forEach(([y, r, n], j) => {
    for (let k = 0; k < n; k++) placer(g, coupe(r * (0.8 + ((k + j) % 3) * 0.14), (k + j) % 3 === 1 ? '#c8ccd8' : OR_CLAIR), -l / 2 + ((k + 0.5) * l) / n, y, 0.34);
  });
  g.add(ombreDouce(l + 0.6, 1.4, 0.5));
  return ombrer(g);
}

/** Un pupitre de lecture, son pied tourné et un livre ouvert (`userData.livre`, caché au départ). */
export function pupitre() {
  const g = new THREE.Group();
  g.add(tourne([[0.36, 0], [0.32, 0.08], [0.1, 0.16], [0.08, 0.6], [0.14, 0.72], [0.07, 0.84], [0, 1]], '#6a4028'));
  const plateau = new THREE.Group();
  placer(plateau, boite(0.96, 0.07, 0.68, '#8a5a38'), 0, 0, 0);
  placer(plateau, boite(0.96, 0.1, 0.06, OR), 0, 0.05, 0.34);
  const livre = new THREE.Group();
  placer(livre, boite(0.8, 0.03, 0.54, '#d49a28'), 0, 0.05, 0);
  for (const s of [-1, 1]) placer(livre, boite(0.38, 0.05, 0.48, '#fbf3dc'), s * 0.195, 0.09, 0, [0, 0, s * 0.08]);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) placer(livre, boite(0.27, 0.012, 0.02, '#a89878'), s * 0.2, 0.122, -0.17 + k * 0.08, [0, 0, s * 0.08]);
  livre.visible = false;
  plateau.add(livre);
  placer(g, plateau, 0, 1.02, 0.04, [0.45, 0, 0]);
  g.userData.livre = livre;
  g.add(ombreDouce(1.2, 0.9, 0.5));
  return ombrer(g);
}

/** Une colonne de faux marbre à chapiteau doré. */
export function colonne(h = 3.6) {
  const g = new THREE.Group();
  placer(g, boite(0.78, 0.2, 0.78, '#a89888'), 0, 0.1, 0);
  g.add(tourne([[0.34, 0.2], [0.34, 0.3], [0.27, 0.38], [0.25, h - 0.5], [0.3, h - 0.42]], '#e4dac8', 18));
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    placer(g, boite(0.03, h - 1, 0.03, '#c4b8a4'), Math.cos(a) * 0.262, h / 2, Math.sin(a) * 0.262);
  }
  placer(g, boite(0.74, 0.3, 0.74, OR), 0, h - 0.26, 0);
  placer(g, boite(0.86, 0.12, 0.86, '#e4dac8'), 0, h - 0.06, 0);
  g.add(ombreDouce(1.3, 1, 0.5));
  return ombrer(g);
}

/** Un chandelier sur pied, sa flamme à faire vaciller dans `userData.flamme`. */
export function chandelierSurPied(o, textures, l = 0.95) {
  const g = new THREE.Group();
  const c = enRelief(textures.chandelier, { largeur: l, profondeur: 0.14, bosses: 0.05 });
  if (c) g.add(c);
  const flamme = o.halo(1.3, 0xffc870);
  placer(g, flamme, 0, l * 1.55, 0.12);
  g.userData.flamme = flamme;
  g.add(ombreDouce(l, l * 0.7, 0.45));
  return g;
}
