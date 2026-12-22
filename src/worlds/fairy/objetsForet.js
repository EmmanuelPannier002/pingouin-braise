/**
 * Les objets du bois, modelés en volume et habillés de pixel art : sapins, tentes, rochers, souches, troncs couchés,
 * fougères et champignons.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { filtrerDecor } from '../../engine/textures.js';
import { briques } from './decorVille.js';

const { texturePixel, plat, ombres, hasardGraine } = briques;

/** Branches de sapin en dents (en haut de l'image) et écorce (bande du bas) : habille `formeSapin`. */
export function textureBranches() {
  const hasard = hasardGraine(77);
  const tex = texturePixel(128, 64, (ctx, W) => {
    const verts = ['#16402c', '#22583a', '#317444', '#46904c', '#74b65a'];
    for (let x = 0; x < W; x++) {
      const dent = Math.abs((x % 16) - 8) / 8; // 0 au milieu de la branche
      const bord = 47 - dent * 13 - (Math.floor(x / 16) % 3) * 2;
      for (let y = 0; y < bord; y++) {
        const versLeBout = y / bord;
        const nuance = -0.6 + versLeBout * 4.2 - dent * 1.7 + ((x + y) % 5 === 0 ? 0.8 : 0) + hasard() * 0.8;
        ctx.fillStyle = y > bord - 2 ? verts[0] : verts[Math.max(0, Math.min(4, Math.round(nuance)))];
        ctx.fillRect(x, y, 1, 1);
      }
      for (let y = 52; y < 64; y++) {
        ctx.fillStyle = ['#3a2416', '#5a3a22', '#6b4526', '#7c5230'][Math.floor(((x % 7) / 7) * 3 + hasard())];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  filtrerDecor(tex);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Sapin : un tronc et des jupes de branches, chacune en cône, de plus en plus petites. */
export function formeSapin(largeur) {
  const morceaux = [];
  const etage = (haut, bas, h, y, tour, v1, v2) => {
    const g = new THREE.CylinderGeometry(haut, bas, h, 12, 1, true);
    g.rotateY(tour);
    g.translate(0, y + h / 2, 0);
    const uv = g.getAttribute('uv');
    const motifs = Math.max(1, Math.round((bas * 2 * Math.PI) / 2.6));
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * motifs + tour, v1 + (v2 - v1) * uv.getY(k));
    morceaux.push(g);
  };
  const r = largeur / 2;
  etage(0.16, 0.26, 1.3, -0.2, 0, 0.02, 0.17);
  const etages = 8;
  for (let e = 0; e < etages; e++) {
    const part = 1 - e / etages;
    etage(e === etages - 1 ? 0.01 : r * part * 0.22, r * (0.16 + part * 0.84), 1.35 - e * 0.05, 0.6 + e * 0.6, e * 0.37, 0.27, 1);
  }
  return mergeGeometries(morceaux);
}

/** Petite texture mouchetée (pierre, écorce, toile) ; `rayures` : bandes verticales. */
export function matiere(couleurs, graine, { rayures = 0, coutures } = {}) {
  const hasard = hasardGraine(graine);
  const tex = texturePixel(48, 48, (ctx, W, H) => {
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const base = rayures ? Math.floor(x / rayures) % 2 : 0;
        ctx.fillStyle = couleurs[Math.min(couleurs.length - 1, base * 2 + Math.floor(hasard() * 1.5))];
        ctx.fillRect(x, y, 2, 2);
      }
    }
    if (coutures) {
      ctx.fillStyle = coutures;
      ctx.fillRect(0, H - 4, W, 3);
      ctx.fillRect(0, 0, W, 2);
    }
  });
  filtrerDecor(tex);
  return new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, flatShading: true });
}

/** Bâton rond tendu entre deux points (piquet, corde, branche). */
function baton(de, a, rayon, mat) {
  const [d, f] = [new THREE.Vector3(...de), new THREE.Vector3(...a)];
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rayon * 0.8, rayon, d.distanceTo(f), 6), mat);
  m.position.copy(d).add(f).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.sub(d).normalize());
  return m;
}

/** Tente en toile qui plie sous son poids : deux pans, une entrée ouverte côté sud, des piquets et des cordes. */
export function tente(couleurs, graine) {
  const [l, h, p] = [3.6, 2.5, 3.2];
  const g = new THREE.Group();
  const toile = matiere(couleurs, graine, { rayures: 12, coutures: '#4a3020' });
  const bois = plat('#5a3a22');
  const corde = plat('#c9b286');
  const pente = Math.hypot(l / 2, h);
  for (const s of [-1, 1]) {
    // Le pan dépasse devant et derrière, et se creuse au milieu.
    const forme = new THREE.PlaneGeometry(p + 0.5, pente + 0.12, 8, 6);
    const pos = forme.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const [u, v] = [pos.getX(k) / (p + 0.5) + 0.5, pos.getY(k) / (pente + 0.12) + 0.5];
      pos.setZ(k, -Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.2);
    }
    const pan = new THREE.Mesh(forme, toile);
    pan.rotation.order = 'YXZ';
    pan.rotation.set(-Math.atan2(l / 2, h), (s * Math.PI) / 2, 0);
    pan.position.set((s * l) / 4, h / 2, 0);
    g.add(pan);
  }
  const triangle = (points, mat) => {
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    f.computeVertexNormals();
    g.add(new THREE.Mesh(f, mat));
  };
  const [ar, av] = [-p / 2, p / 2 - 0.1];
  triangle([-l / 2, 0, ar, l / 2, 0, ar, 0, h, ar], toile);
  triangle([-l / 2 + 0.05, 0, av, l / 2 - 0.05, 0, av, 0, h - 0.05, av], toile);
  triangle([-0.75, 0, av + 0.03, 0.75, 0, av + 0.03, 0, 1.85, av + 0.03], new THREE.MeshLambertMaterial({ color: '#1c1410', side: THREE.DoubleSide }));
  for (const s of [-1, 1]) {
    // Les deux rabats de l'entrée, écartés vers l'extérieur.
    triangle([s * 0.72, 0, av + 0.05, s * 1.25, 0.02, av + 0.75, s * 0.04, 1.85, av + 0.05], toile);
    for (const z of [ar, p / 2]) {
      g.add(baton([s * 1.25, 0.8, z], [s * 2.35, 0.02, z + Math.sign(z) * 0.45], 0.022, corde));
      g.add(baton([s * 2.4, 0.22, z + Math.sign(z) * 0.5], [s * 2.3, -0.1, z + Math.sign(z) * 0.4], 0.05, bois));
    }
  }
  for (const z of [ar - 0.12, p / 2 + 0.12]) g.add(baton([0, -0.1, z], [0, h + 0.4, z], 0.07, bois));
  g.add(baton([0, h + 0.05, ar - 0.35], [0, h + 0.05, p / 2 + 0.35], 0.07, bois));
  return ombres(g);
}

/** Rocher aux arêtes cassées, moussu sur le dessus. `graine` : sa forme (matière en `vertexColors`). */
export function rocher(taille, mat, graine = 0) {
  const g = new THREE.IcosahedronGeometry(0.6, 1);
  const p = g.getAttribute('position');
  const couleurs = [];
  const v = new THREE.Vector3();
  const g0 = graine * 1.7;
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k);
    const bosse = 1 + 0.2 * Math.sin(v.x * 5.1 + g0) * Math.cos(v.z * 4.3 - g0) + 0.13 * Math.sin(v.y * 7 + v.x * 3 + g0 * 2);
    v.multiplyScalar(bosse);
    p.setXYZ(k, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  const [pierre, mousse] = [new THREE.Color('#d8d8d0'), new THREE.Color('#86a85a')];
  for (let k = 0; k < p.count; k++) couleurs.push(...(n.getY(k) > 0.62 ? mousse : pierre).toArray());
  g.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  const m = new THREE.Mesh(g, mat);
  m.scale.set(taille * 1.15, taille * 0.9, taille);
  m.rotation.y = graine * 2.3;
  m.position.y = 0.26 * taille;
  return ombres(m);
}

/** Souche aux racines qui s'accrochent au sol. */
export function souche(ecorce, coupe) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.65, 12), [ecorce, coupe, coupe]);
  m.position.y = 0.275;
  g.add(m);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + (k % 2) * 0.3;
    g.add(baton([Math.cos(a) * 0.9, -0.08, Math.sin(a) * 0.9], [Math.cos(a) * 0.36, 0.3, Math.sin(a) * 0.36], 0.13, ecorce));
  }
  return ombres(g);
}

/** Vieux tronc couché, moussu dessus, avec un moignon de branche et des champignons. */
export function tronc(ecorce, coupe) {
  const g = new THREE.Group();
  const l = 2.7;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, l, 12), [ecorce, coupe, coupe]);
  m.rotation.z = Math.PI / 2;
  const mousse = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.43, l * 0.62, 12, 1, true, -1.1, 2), matiere(['#5f8a3e', '#4d7634', '#79a04c'], 12));
  mousse.rotation.set(0, 0, Math.PI / 2);
  mousse.position.x = -0.15;
  const pivot = new THREE.Group();
  pivot.add(m, mousse, baton([0.5, 0.2, 0.1], [0.75, 0.85, 0.35], 0.12, ecorce));
  pivot.position.y = 0.3;
  const c = champignons(hasardGraine(6));
  c.position.set(-0.3, 0.05, 0.5);
  g.add(pivot, c);
  return ombres(g);
}

const matChampignon = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
/** Une touffe de champignons à chapeau rond. */
export function champignons(hasard) {
  const morceaux = [];
  const peindre = (g, couleur) => {
    const c = new THREE.Color(couleur);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => c.toArray()).flat(), 3));
    morceaux.push(g);
  };
  const chapeau = hasard() < 0.5 ? '#c8402e' : '#b9824a';
  for (let k = 0; k < 4; k++) {
    const t = 0.13 + hasard() * 0.13;
    const [x, z] = [(hasard() - 0.5) * 0.7, (hasard() - 0.5) * 0.5];
    peindre(new THREE.CylinderGeometry(t * 0.32, t * 0.42, t * 2, 7).translate(x, t, z), '#e8dcc0');
    peindre(new THREE.SphereGeometry(t, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, t * 1.7, z), chapeau);
    for (const [dx, dy, dz] of [[0, 1, 0.1], [0.55, 0.65, 0.5], [-0.6, 0.6, 0.45]]) {
      peindre(new THREE.BoxGeometry(t * 0.26, t * 0.26, t * 0.26).translate(x + dx * t, t * 1.7 + dy * t, z + dz * t), '#f4ead6');
    }
  }
  return ombres(new THREE.Mesh(mergeGeometries(morceaux), matChampignon));
}

/** Fougère : une couronne de feuilles qui retombent. */
export function fougere(sombre) {
  const hasard = hasardGraine(19);
  const tex = texturePixel(16, 32, (ctx) => {
    for (let y = 0; y < 32; y++) {
      const demi = Math.min(7, 1 + y * 0.42) * (y % 4 < 2 ? 1 : 0.55);
      for (let x = -Math.floor(demi); x <= demi; x++) {
        ctx.fillStyle = x === 0 ? '#a4cc62' : ['#2f6f34', '#3f8a3e', '#5aa348'][Math.floor(hasard() * 3)];
        ctx.fillRect(8 + x, y, 1, 1);
      }
    }
  });
  filtrerDecor(tex);
  const feuilles = [];
  for (let k = 0; k < 9; k++) {
    const g = new THREE.PlaneGeometry(0.42, 1, 1, 5);
    const p = g.getAttribute('position');
    const long = 0.75 + (k % 3) * 0.12;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5;
      p.setXYZ(i, p.getX(i), Math.sin(t * 2.3) * 0.5 * long, t * long);
    }
    g.rotateY((k / 9) * Math.PI * 2);
    feuilles.push(g);
  }
  const g = mergeGeometries(feuilles);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, color: sombre ? '#a8ccb8' : '#ffffff' }));
}

/** Dessus d'une souche : les cernes du bois. */
export function matCernes() {
  const tex = texturePixel(32, 32, (ctx, W, H) => {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - 15.5, y - 15.5);
        ctx.fillStyle = d > 14 ? '#5a3a22' : Math.floor(d / 2) % 2 ? '#c89a5e' : '#b58148';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  filtrerDecor(tex);
  return new THREE.MeshLambertMaterial({ map: tex });
}

