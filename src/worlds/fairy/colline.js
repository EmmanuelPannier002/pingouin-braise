/**
 * La petite colline boisée, à l'est de la terrasse du comte : elle monte jusqu'à l'annexe de la résidence, où une fenêtre est restée
 * entrouverte. Sa hauteur et ses arbres sont dans planShirotsume.js (`COLLINE`).
 */
import * as THREE from 'three';
import { boite } from '../../engine/decor.js';
import { ombrer, placer, toile } from './armurerie.js';
import { briques } from './decorVille.js';
import { piece } from './manoir.js';
import { COLLINE, HAUT, hauteurColline, LIEUX_SHIROTSUME as L, sentierColline } from './planShirotsume.js';

const PAS = 0.4;

/** Une surface qui épouse la colline, `dessus` unités plus haut ; `alpha(x, z)` : fondue sur ses bords. */
function nappe({ x1, z1, x2, z2 }, matiere, { pasTexture, dessus = 0, alpha }) {
  const [n, m] = [Math.round((x2 - x1) / PAS), Math.round((z2 - z1) / PAS)];
  const geo = new THREE.PlaneGeometry(x2 - x1, z2 - z1, n, m).rotateX(-Math.PI / 2).translate((x1 + x2) / 2, 0, (z1 + z2) / 2);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const couleurs = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const h = hauteurColline(x, z);
    p.setY(i, HAUT + h + dessus - 0.05 * (1 - Math.min(1, h / 0.12))); // au pied, elle passe sous l'herbe
    uv.setXY(i, x / pasTexture, -z / pasTexture);
    if (alpha) couleurs[i * 4 + 3] = alpha(x, z);
  }
  if (alpha) {
    geo.setAttribute('color', new THREE.BufferAttribute(couleurs, 4));
    Object.assign(matiere, { vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  geo.computeVertexNormals();
  const surface = new THREE.Mesh(geo, matiere);
  surface.receiveShadow = true;
  return surface;
}

/** La terre battue du sentier : des grains, des cailloux. */
const terre = () => toile(64, 64, (ctx) => {
  const alea = (x, y) => Math.abs(Math.sin(x * 12.99 + y * 78.23) * 43758.5) % 1;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    ctx.fillStyle = ['#a8845a', '#b08c62', '#9c7a52', '#b8966c'][Math.floor(alea(x >> 1, y >> 1) * 4)];
    ctx.fillRect(x, y, 1, 1);
  }
  for (let k = 0; k < 16; k++) {
    const [x, y] = [Math.floor(alea(k, 3) * 60), Math.floor(alea(k, 9) * 60)];
    ctx.fillStyle = '#7e6244';
    ctx.fillRect(x, y + 1, 3, 2);
    ctx.fillStyle = '#cdb690';
    ctx.fillRect(x, y, 3, 2);
  }
}).map;

/** La fenêtre entrouverte : le noir de la pièce, un battant poussé, des volets, un rideau qui dépasse. */
function fenetreEntrouverte() {
  const g = new THREE.Group();
  const [l, h] = [1.4, 2.05];
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: 0x140c12 })), 0, h / 2, 0.05);
  for (const s of [-1, 1]) placer(g, boite(0.13, h + 0.2, 0.22, '#e6dcc8'), s * (l / 2 + 0.05), h / 2, 0.08);
  placer(g, boite(l + 0.4, 0.15, 0.28, '#e6dcc8'), 0, h + 0.1, 0.1);
  placer(g, boite(l + 0.5, 0.13, 0.42, '#d9cfbc'), 0, -0.06, 0.18);
  for (const [s, angle] of [[-1, -0.95], [1, 0.22]]) {
    const battant = new THREE.Group();
    battant.position.set((s * l) / 2, 0, 0.12);
    battant.rotation.y = angle * 1.1;
    const verre = new THREE.MeshLambertMaterial({ color: '#bfe0ee', transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    placer(battant, new THREE.Mesh(new THREE.PlaneGeometry(l / 2, h), verre), (-s * l) / 4, h / 2, 0);
    for (const [bl, bh, x, y] of [[0.07, h, 0.03, h / 2], [0.07, h, l / 2 - 0.04, h / 2], [l / 2, 0.07, l / 4, 0.04], [l / 2, 0.07, l / 4, h - 0.04], [l / 2, 0.05, l / 4, h * 0.5]]) placer(battant, boite(bl, bh, 0.06, '#7a4a30'), -s * x, y, 0);
    g.add(battant);
    const volet = new THREE.Group();
    volet.position.set(s * (l / 2 + 0.14), 0, 0.1);
    volet.rotation.y = -s * 0.25;
    placer(volet, boite(0.6, h + 0.06, 0.07, '#4a7a68'), s * 0.32, h / 2, 0);
    for (let k = 0; k < 9; k++) placer(volet, boite(0.46, 0.09, 0.05, '#5f9480'), s * 0.32, 0.16 + k * 0.2, 0.05, [0.35, 0, 0]);
    g.add(volet);
  }
  for (let k = 0; k < 4; k++) placer(g, boite(0.13, h - 0.1 - k * 0.12, 0.08, k % 2 ? '#a8384a' : '#8a2a3a'), 0.12 + k * 0.13, h - 0.08 - (h - 0.1 - k * 0.12) / 2, 0.1);
  return ombrer(g);
}

/** Les rochers et les marches de bois du sentier. */
function marches() {
  const g = new THREE.Group();
  for (let k = 1; k < 7; k++) {
    const z = COLLINE.pied - 0.6 - k * 0.95;
    const x = sentierColline(z);
    const m = boite(1.5, 0.16, 0.2, k % 2 ? '#8a6242' : '#7a5438');
    placer(g, m, x, HAUT + hauteurColline(x, z) + 0.03, z, [0, (k % 3 - 1) * 0.07, 0]);
    for (const s of [-1, 1]) placer(g, boite(0.1, 0.34, 0.1, '#6a4830'), x + s * 0.68, HAUT + hauteurColline(x, z) + 0.05, z + 0.13);
  }
  return ombrer(g);
}

/** @returns {{ objets: THREE.Object3D[], fenetre }}  à poser tels quels (déjà à leur place) */
export function construireColline(herbe) {
  const objets = [];
  herbe.wrapS = herbe.wrapT = THREE.RepeatWrapping;
  herbe.repeat.set(1, 1);
  herbe.offset.set(0, 0);
  objets.push(nappe(COLLINE.nappe, new THREE.MeshLambertMaterial({ map: herbe }), { pasTexture: 6 }));
  const map = terre();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const doux = (v) => Math.min(1, Math.max(0, v));
  objets.push(nappe({ x1: 17, z1: L.fenetre.z - 0.4, x2: 25, z2: COLLINE.pied + 3.2 }, new THREE.MeshLambertMaterial({ map }), {
    pasTexture: 3,
    dessus: 0.03,
    alpha: (x, z) => {
      const bord = 1.05 + 0.28 * Math.sin(x * 3.1 + z * 2.3) * Math.sin(z * 1.7) - Math.abs(x - sentierColline(z));
      return 0.95 * doux(bord / 0.45) * doux((COLLINE.pied + 2.8 - z) / 1.6);
    },
  }));
  objets.push(marches());

  // L'annexe : le bout de l'aile du manoir ; la colline monte jusqu'à son étage.
  const A = L.annexe;
  // Sa façade est tournée vers le nord : de ce côté, un mur nu où seules nos fenêtres sont posées, loin des tourelles et du toit.
  const annexe = briques.maison({ facades: ['facade_manoir'], toit: '#4f6a8f', graine: 9, l: A.l, p: A.p, etages: 2, face: 'nord', cotesAveugles: true, cheminee: false }).objet;
  annexe.position.set(A.x, HAUT, A.z);
  const fenetre = fenetreEntrouverte();
  fenetre.position.set(L.fenetre.x, HAUT + COLLINE.haut + 0.75, A.z + A.p / 2 + 0.12);
  objets.push(annexe, fenetre);
  for (const s of [-1, 1]) {
    const petite = piece('fenetre', 0.16, { eclat: 0.25 });
    petite.position.set(A.x + s * 2.55, HAUT + COLLINE.haut + 1.05, A.z + A.p / 2 + 0.02);
    objets.push(petite);
  }
  return { objets, fenetre };
}
