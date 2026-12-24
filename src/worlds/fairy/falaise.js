/**
 * Falaise, chute d'eau et poisson volant en volume : les briques de la Cascade des poissons volants, pour le lieu où
 * l'on marche (decorCascade.js) comme pour le combat.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { filtrerDecor } from '../../engine/textures.js';
import { ombrer } from './armurerie.js';
import { repeindre } from './repeindre.js';
import { creerBruit } from './solCombat.js';

const doux = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** La roche de la grotte du mont Hakobe, sans sa glace : grise et brune. */
export const rocheChaude = (textures) =>
  repeindre(textures.sol_roche_grotte, 'falaise', [
    { quand: { s: [0.4, 1], l: [0.4, 1] }, vers: { t: 88, s: 0.42, l: 0.8 } }, // le givre devient de la mousse
    { quand: {}, vers: { t: 34, s: 0.45, l: 1.35 } },
  ]);

/**
 * Une paroi de roche en gradins, avec sa corniche et le plateau d'herbe derrière. `trace(u)` : [x, z] du pied, u de -1 à 1 ;
 * `hauteur` ; `longueur` : du pied, pour l'échelle de l'image ; `creux` : demi-largeur de la gorge où passe la chute (0 : aucune).
 * @returns {{ objet: THREE.Group, sommet(u) → { x, y, z } }}
 */
export function falaise(textures, { trace, hauteur, longueur, creux = 0, graine = 5, fond = 16, herbe = '#b8d49a' }) {
  const bruit = creerBruit(creerHasard(graine));
  const [nu, nv] = [Math.round(longueur * 2.2), 26];
  const point = (i, j) => {
    const u = (i / nu) * 2 - 1;
    const v = j / nv;
    const [x, z] = trace(u);
    const [xa, za] = trace(Math.min(1, u + 0.02));
    const [xb, zb] = trace(Math.max(-1, u - 0.02));
    const t = Math.hypot(xa - xb, za - zb) || 1;
    // Vers celui qui regarde : la perpendiculaire du pied, tournée au sud.
    const [nx, nz] = [-(za - zb) / t, (xa - xb) / t];
    const s = (u * longueur) / 2;
    const gorge = creux ? 1 - doux(creux * 0.85, creux * 1.35, Math.abs(s)) : 0;
    const haut = hauteur * (0.9 + bruit(s * 0.22, 3) * 0.26 - gorge * 0.12);
    // Des gradins : la roche recule à chaque palier, et chaque bloc avance ou recule.
    const palier = v * 4 + bruit(s * 0.35, 9) * 1.2;
    const gradin = (1 - (Math.floor(palier) + doux(0.72, 1, palier % 1)) / 5) * 1.9;
    const blocs = (bruit(s * 0.55 + 20, v * 3.4) - 0.5) * 2.1 + (bruit(s * 1.7, v * 8 + 5) - 0.5) * 0.7;
    const avance = (gradin + blocs) * (1 - gorge * 0.75) - gorge * 0.9;
    return [x + nx * avance, v * haut - 0.6 * (1 - v), z + nz * avance];
  };
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      positions.push(...point(i, j));
      uvs.push(((i / nu) * longueur) / 5, ((j / nv) * hauteur) / 5);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        indices.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
      }
    }
  }
  const forme = (pos, uv, ind) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ind);
    g.computeVertexNormals();
    return g;
  };
  const paroi = forme(positions, uvs, indices);
  // La mousse prend sur ce qui regarde le ciel, l'ombre se loge dans les creux.
  const n = paroi.getAttribute('normal');
  const couleurs = [];
  const [clair, mousse] = [new THREE.Color('#e4dccb'), new THREE.Color('#8fae5c')];
  const c = new THREE.Color();
  for (let k = 0; k < n.count; k++) {
    c.copy(clair).lerp(mousse, doux(0.35, 0.75, n.getY(k)));
    c.multiplyScalar(0.62 + 0.38 * doux(-0.35, 0.35, n.getY(k)) + 0.12 * doux(0, 1, k / n.count));
    couleurs.push(c.r, c.g, c.b);
  }
  paroi.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  const roche = rocheChaude(textures)?.clone();
  if (roche) {
    roche.wrapS = roche.wrapT = THREE.RepeatWrapping;
    roche.needsUpdate = true;
  }
  const objet = new THREE.Group();
  objet.add(new THREE.Mesh(paroi, new THREE.MeshLambertMaterial({ map: roche, color: roche ? '#ffffff' : '#9a948a', vertexColors: true })));

  // Le plateau : l'herbe déborde de la corniche et s'en va vers le fond.
  const pPos = [];
  const pUv = [];
  const pInd = [];
  const rangs = 5;
  for (let r = 0; r <= rangs; r++) {
    for (let i = 0; i <= nu; i++) {
      const [x, y, z] = point(i, nv);
      const [X, Y, Z] = r ? [x, y + 0.14 + bruit(i * 0.12, r) * 0.7 * (r - 1), z - 0.9 - ((r - 1) / (rangs - 1)) * fond] : [x, y - 0.22 - bruit(i * 0.6, 1) * 0.4, z + 0.24];
      pPos.push(X, Y, Z);
      pUv.push(X / 4, Z / 4);
      if (r < rangs && i < nu) {
        const a = r * (nu + 1) + i;
        pInd.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
      }
    }
  }
  const tapis = textures.sol_herbe?.clone();
  if (tapis) {
    tapis.wrapS = tapis.wrapT = THREE.RepeatWrapping;
    tapis.needsUpdate = true;
  }
  objet.add(new THREE.Mesh(forme(pPos, pUv, pInd), new THREE.MeshLambertMaterial({ map: tapis, color: tapis ? herbe : '#5a8a48', side: THREE.DoubleSide })));
  objet.traverse((m) => m.isMesh && (m.receiveShadow = true));
  return {
    objet,
    sommet(u) {
      const [x, y, z] = point(Math.round(((u + 1) / 2) * nu), nv);
      return { x, y, z };
    },
  };
}

/** Filets d'eau en gros pixels, qui se répètent de haut en bas. `trous` : part laissée transparente. */
function textureChute(graine, trous) {
  const [l, h] = [64, 96];
  const hasard = creerHasard(graine);
  const t = document.createElement('canvas');
  t.width = l;
  t.height = h;
  const ctx = t.getContext('2d');
  const tons = ['#3f9fc4', '#5cb8d6', '#7fcfe4', '#a8e2ef', '#d4f3f8'];
  for (let x = 0; x < l; x += 2) {
    if (trous && hasard() < trous) continue;
    let y = -Math.floor(hasard() * 30);
    const base = hasard() * 2.4;
    while (y < h) {
      const long = 8 + Math.floor(hasard() * 26);
      const ton = Math.min(4, Math.floor(base + hasard() * 2.6));
      if (!trous || hasard() < 0.62) {
        ctx.fillStyle = tons[ton];
        ctx.fillRect(x, y, 2, long);
      }
      y += long;
    }
  }
  const tex = filtrerDecor(new THREE.CanvasTexture(t), { grosPixels: true });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Une chute d'eau de `largeur` sur `hauteur`, qui tombe en s'écartant de la paroi (vers +z), l'eau en deux épaisseurs, avec
 * l'écume et la brume à son pied. Le haut est à y = hauteur ; `animer(dt)` la fait couler.
 */
export function chute({ largeur, hauteur, avance = 1.3, graine = 3, brume = 34 }) {
  const g = new THREE.Group();
  const nappes = [];
  const nappe = (l, dz, trous, vitesse, bombe) => {
    const geo = new THREE.PlaneGeometry(l, 1, 12, 20);
    const p = geo.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const v = 0.5 - p.getY(k); // 0 en haut, 1 en bas
      const x = p.getX(k) * (1 + v * 0.12);
      const rond = 1 - (p.getX(k) / (l / 2)) ** 2;
      p.setXYZ(k, x, hauteur * (1 - v) + (v < 0.04 ? 0.1 : 0), dz + avance * Math.sqrt(v) + rond * bombe + Math.sin(x * 2.3 + graine) * 0.12);
    }
    geo.computeVertexNormals();
    const tex = textureChute(graine + nappes.length * 7, trous);
    tex.repeat.set(l / 3, hauteur / 5);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: trous ? '#e6eef0' : '#b4c8ce', alphaTest: trous ? 0.5 : 0, side: THREE.DoubleSide }));
    g.add(m);
    nappes.push({ tex, vitesse });
  };
  nappe(largeur, 0, 0, 0.75, 0.35);
  nappe(largeur * 0.96, 0.22, 0.42, 1.05, 0.45);
  nappe(largeur * 0.8, 0.46, 0.7, 1.3, 0.5);

  // L'écume : des boules d'eau qui bouillonnent là où la chute frappe.
  const hasard = creerHasard(graine + 50);
  const n = Math.round(largeur * 6);
  const ecume = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshLambertMaterial({ color: '#dff2f5' }), n);
  const bulles = Array.from({ length: n }, () => ({ x: (hasard() - 0.5) * largeur * 1.25, z: avance + 0.2 + hasard() * 1, t: 0.5 + hasard() * 0.8, phase: hasard() * 6.3 }));
  g.add(ecume);
  // La brume, en petits carrés clairs qui montent.
  const grains = Array.from({ length: brume }, () => ({ x: (hasard() - 0.5) * largeur * 1.5, z: avance + hasard() * 1.8, v: hasard(), vit: 0.25 + hasard() * 0.3 }));
  const geoBrume = new THREE.BufferGeometry();
  const posBrume = new Float32Array(brume * 3);
  geoBrume.setAttribute('position', new THREE.BufferAttribute(posBrume, 3));
  const points = new THREE.Points(geoBrume, new THREE.PointsMaterial({ color: '#e4f5f8', size: 0.13, transparent: true, opacity: 0.55, depthWrite: false }));
  points.frustumCulled = false;
  g.add(points);

  const pivot = new THREE.Object3D();
  let temps = 0;
  const animer = (dt) => {
    temps += dt;
    for (const { tex, vitesse } of nappes) tex.offset.y = (temps * vitesse) % 1;
    bulles.forEach((b, k) => {
      const e = b.t * (0.75 + 0.35 * Math.sin(temps * 6 + b.phase));
      pivot.position.set(b.x, 0.05 + 0.1 * Math.sin(temps * 5 + b.phase), b.z);
      pivot.scale.set(e * 1.3, e * 0.7, e);
      pivot.updateMatrix();
      ecume.setMatrixAt(k, pivot.matrix);
    });
    ecume.instanceMatrix.needsUpdate = true;
    grains.forEach((b, k) => {
      b.v = (b.v + dt * b.vit) % 1;
      posBrume.set([b.x + Math.sin(temps + k) * 0.2, 0.2 + b.v * 2.6, b.z + b.v * 0.7], k * 3);
    });
    geoBrume.attributes.position.needsUpdate = true;
  };
  animer(0);
  return { objet: g, animer };
}

/** Un poisson volant tout en volume, tourné vers la gauche : corps fuselé, grandes nageoires déployées. Long d'une unité. */
export function poissonVolantEnVolume() {
  const g = new THREE.Group();
  const lambert = (color, o) => new THREE.MeshLambertMaterial({ color, ...o });
  const aile = lambert('#7fd0ea', { side: THREE.DoubleSide });
  const boule = new THREE.SphereGeometry(0.5, 16, 12);
  const corps = new THREE.Mesh(boule, lambert('#2f78c0'));
  corps.scale.set(1.15, 0.34, 0.26);
  const ventre = new THREE.Mesh(boule, lambert('#e6f2f6'));
  ventre.scale.set(1, 0.26, 0.25);
  ventre.position.set(-0.02, -0.05, 0.015);
  g.add(corps, ventre);
  const ailes = [];
  const nageoire = (points, [x, y, z], [rx, ry]) => {
    const f = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: false }), aile);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    g.add(m);
    return m;
  };
  const grande = [[0, 0], [0.18, 0.62], [0.42, 0.55], [0.55, 0.3], [0.3, 0.02]];
  ailes.push(nageoire(grande, [-0.12, 0.05, 0.1], [0.5, -0.2]), nageoire(grande, [-0.12, 0.05, -0.1], [-0.5, 0.2]));
  nageoire([[0, 0], [0.12, -0.3], [0.32, -0.26], [0.26, 0]], [-0.05, -0.08, 0.1], [-0.4, -0.2]);
  nageoire([[0, 0], [0.34, 0.3], [0.24, 0], [0.34, -0.26]], [0.52, 0, -0.01], [0, 0]);
  for (const [r, couleur, z] of [[0.045, '#ffffff', 0.09], [0.026, '#10202c', 0.125]]) {
    const oeil = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), lambert(couleur));
    oeil.position.set(-0.43, 0.04, z);
    g.add(oeil);
  }
  g.userData.battre = (t) => ailes.forEach((a, k) => (a.rotation.x = (k ? -1 : 1) * (0.55 + Math.sin(t) * 0.4)));
  return ombrer(g);
}
