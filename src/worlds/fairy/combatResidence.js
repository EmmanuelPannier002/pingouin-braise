/**
 * Les fonds de combat de la résidence Ebar, tout en volume : la bibliothèque, la cachette de pierre dessous, et les salons du manoir.
 * Le mur du fond fait plus de 48 unités : il remplit les écrans les plus larges.
 */
import * as THREE from 'three';
import { boite, eclairage, particulesFlottantes } from '../../engine/decor.js';
import { chargerTextures } from '../../engine/textures.js';
import { creerHasard } from '../../combat/hasard.js';
import { armure, ombrer, placer, planche } from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { materiauTexture, poserTapisEpais, tapis } from './interieursHargeon.js';
import { chandelierSurPied, colonne, globe, moellons, OR, papierPeint, pileDeLivres, portraitComte, rayonnage } from './mobilierEbar.js';
import { adressesTextures } from './sprites.js';

const DEMI = 27;
const MUR = -5.4;

/** Un sol fait d'objets : `pieces` = { x, z, l, p, ton, dy, rot }, le dessus au ras de y = 0, chaque pièce un peu plus haute ou plus basse. */
function solEnPieces(pieces, couleurs, biseau = 0.86) {
  const h = 0.16;
  // Une dalle aux bords rabattus : la lumière accroche chaque arête.
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2 * biseau, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
  geo.computeVertexNormals();
  const sol = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), pieces.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  pieces.forEach((d, k) => {
    o.position.set(d.x, -h / 2 - d.dy, d.z);
    o.rotation.set(0, d.rot ?? 0, 0);
    o.scale.set(d.l, h, d.p);
    o.updateMatrix();
    sol.setMatrixAt(k, o.matrix);
    sol.setColorAt(k, c.set(couleurs[d.ton % couleurs.length]));
  });
  sol.receiveShadow = true;
  sol.frustumCulled = false;
  const g = new THREE.Group();
  const dessous = new THREE.Mesh(new THREE.PlaneGeometry(DEMI * 2 + 6, 26).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#241414' }));
  dessous.position.set(0, -0.12, 5);
  g.add(dessous, sol);
  return g;
}

/** Un parquet à lames décalées, qui file vers le fond. */
function parquet(couleurs, graine = 5) {
  const hasard = creerHasard(graine);
  const pieces = [];
  const l = 0.62;
  for (let i = 0; i < Math.ceil((DEMI * 2) / l); i++) {
    for (let z = MUR - 1 - hasard() * 2; z < 15; ) {
      const p = 1.8 + hasard() * 1.6;
      pieces.push({ x: -DEMI + (i + 0.5) * l, z: z + p / 2, l: l - 0.025, p: p - 0.035, ton: Math.floor(hasard() * couleurs.length), dy: hasard() * 0.03 });
      z += p;
    }
  }
  return solEnPieces(pieces, couleurs, 0.96);
}

/** Des dalles de pierre irrégulières. */
function dallage(couleurs, graine = 8, taille = 1.25) {
  const hasard = creerHasard(graine);
  const pieces = [];
  for (let j = 0, z = MUR - 1; z < 15; j++) {
    const p = taille * (0.8 + hasard() * 0.4);
    for (let x = -DEMI - hasard() * taille; x < DEMI; ) {
      const l = taille * (0.75 + hasard() * 0.9);
      pieces.push({ x: x + l / 2, z: z + p / 2, l: l - 0.06, p: p - 0.06, ton: Math.floor(hasard() * couleurs.length), dy: hasard() * 0.045 });
      x += l;
    }
    z += p;
  }
  return solEnPieces(pieces, couleurs, 0.92);
}

/** Le mur du fond : papier ou pierre, soubassement en panneaux, corniche dorée. */
function murDuFond(texture, { h = 7.4, boiserie = '#6a3f34', panneaux = true } = {}) {
  const g = new THREE.Group();
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(DEMI * 2, h), materiauTexture(texture, (DEMI * 2) / 2.8, h / 2.8));
  mur.receiveShadow = true;
  placer(g, mur, 0, h / 2, 0);
  if (panneaux) {
    placer(g, boite(DEMI * 2, 1.05, 0.1, boiserie), 0, 0.52, 0.05);
    placer(g, boite(DEMI * 2, 0.12, 0.2, '#b98a5c'), 0, 1.1, 0.1);
    placer(g, boite(DEMI * 2, 0.2, 0.18, '#3e2620'), 0, 0.1, 0.09);
    const n = 72;
    const lames = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.62, 0.06), new THREE.MeshLambertMaterial({ color: '#94604a' }), n);
    const m = new THREE.Matrix4();
    for (let k = 0; k < n; k++) lames.setMatrixAt(k, m.setPosition(-DEMI + ((k + 0.5) * DEMI * 2) / n, 0.62, 0.11));
    lames.frustumCulled = false;
    g.add(lames);
  }
  return g;
}

/** Une applique : son verre allumé et son halo ; renvoie le halo, à faire vaciller. */
function applique(g, o, x, y, z) {
  placer(g, boite(0.16, 0.44, 0.1, OR), x, y, z + 0.05);
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.09, 0.3, 10), new THREE.MeshBasicMaterial({ color: 0xffd890 })), x, y + 0.16, z + 0.3);
  const h = o.halo(1.7, 0xffb860);
  placer(g, h, x, y + 0.16, z + 0.36);
  return h;
}

/** La lumière commune : un jour chaud venu de l'avant, et deux lampes au fond. */
function lumiere(scene, { soleil = 0xffe6c0, ciel = 0xffeedd, sol = 0x6a4a50, force = 2, ambiance = 1.35, lampes = 0xffb468 } = {}) {
  eclairage(scene, { soleil, ciel, solCouleur: sol, intensiteSoleil: force, position: [-5, 10, 9] }).hemi.intensity = ambiance;
  for (const x of [-9, 0, 9]) {
    const l = new THREE.PointLight(lampes, 9, 11, 1.4);
    l.position.set(x, 3.2, MUR + 2);
    scene.add(l);
  }
}

/** Charge les images, construit, et anime les flammes et la poussière ; le combat peut commencer avant que tout soit là. */
function animerDecor(scene, construire, couleur = 0xffe2b0) {
  const flammes = [];
  chargerTextures(adressesTextures).then((textures) => {
    construire(objetsDecor(textures), textures, flammes);
    scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  });
  const poussieres = particulesFlottantes({ nombre: 60, boite: [22, 5, 9], centre: [0, 2.4, 0], couleur, taille: 0.045 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    mettreAJour(dt) {
      temps += dt;
      poussieres.mettreAJour(dt);
      flammes.forEach((f, k) => {
        f.userData.taille ??= f.scale.x;
        f.scale.setScalar(f.userData.taille * (1 + Math.sin(temps * 9 + k * 1.7) * 0.08));
      });
    },
  };
}

const fondNoir = (scene, couleur) => {
  scene.background = new THREE.Color(couleur);
  scene.fog = new THREE.Fog(couleur, 24, 46);
};
const TONS_PARQUET = ['#9a6248', '#a86c50', '#8c563e', '#b0765a', '#a0664a'];

/** La bibliothèque du comte : des livres jusqu'au plafond, ses portraits, un tapis épais. */
export function construireDecorBibliotheque(scene) {
  fondNoir(scene, 0x1a0f16);
  lumiere(scene);
  scene.add(parquet(TONS_PARQUET));
  const carte = { obstacles: [] };
  poserTapisEpais(scene, carte, tapis(15, 5.6, '#7a2436', '#3a1626', { accent: '#d9a336' }), 15, 5.6, '#3a1626', '#e0c080', 0, 0.6);
  return animerDecor(scene, (o, textures, flammes) => {
    const g = new THREE.Group();
    g.position.z = MUR;
    g.add(murDuFond(papierPeint(['#4a2f45', '#573750', '#3a2438', '#c89a4a'])));
    const fonds = ['#5a3a62', '#2f4a6a', '#7a2f3f', '#3a5a48', '#6a4a2f'];
    for (let k = -4; k <= 4; k++) {
      const x = k * 6;
      for (const dx of [-0.98, 0.98]) placer(g, rayonnage(o, textures), x + dx, 0, 0.12);
      placer(g, portraitComte({ l: k ? 1.5 : 2, h: k ? 1.7 : 2.1, fond: fonds[(k + 5) % 5], profil: Math.abs(k) % 2 === 1 }), x, 2.75, 0.08);
      if (k === 4) break;
      placer(g, colonne(6.6), x + 3, 0, 0.55);
      if (k % 2) flammes.push(applique(g, o, x + 2.2, 2.7, 0));
      else flammes.push(applique(g, o, x + 3.8, 2.7, 0));
    }
    scene.add(g);
    for (const [x, z, n, s] of [[-8.6, -3.4, 7, 1], [-7.9, -3.8, 4, 3], [8.4, -3.5, 6, 2], [2.4, -4, 5, 4], [-2.6, -4.1, 4, 6]]) placer(scene, pileDeLivres(n, s), x, 0, z);
    placer(scene, globe(), 9.7, 0, -3.1);
    for (const x of [-10.4, 6.6, -4.9]) {
      const c = placer(scene, chandelierSurPied(o, textures, 1.1), x, 0, -3.6);
      flammes.push(c.userData.flamme);
    }
  });
}

/** La cachette sous la bibliothèque : des voûtes de pierre, des torches, les réserves du comte. */
export function construireDecorSouterrain(scene) {
  fondNoir(scene, 0x120d12);
  lumiere(scene, { soleil: 0xffdcb0, ciel: 0xf0e0dc, sol: 0x50444c, force: 1.7, ambiance: 1.15, lampes: 0xff9a48 });
  scene.add(dallage(['#8e8488', '#9a9094', '#7e767c', '#a69ca0', '#867c82']));
  return animerDecor(scene, (o, textures, flammes) => {
    const g = new THREE.Group();
    g.position.z = MUR;
    g.add(murDuFond(moellons(), { panneaux: false }));
    const pierre = ['#8e8488', '#a0969a', '#7a7076'];
    for (let k = -4; k <= 4; k++) {
      const x = k * 6;
      // Un pilier, son chapiteau, et la voûte jusqu'au suivant.
      for (let j = 0; j < 7; j++) placer(g, boite(1 + (j % 2) * 0.1, 0.5, 0.95 + (j % 2) * 0.08, pierre[(j + k + 9) % 3]), x - 3, 0.25 + j * 0.51, 0.4);
      placer(g, boite(1.35, 0.24, 1.2, '#b4aaac'), x - 3, 3.7, 0.4);
      const n = 13;
      for (let j = 0; j < n; j++) {
        const a = ((j + 0.5) / n) * Math.PI;
        const [dx, dy] = [Math.cos(a) * 2.95, Math.sin(a) * 1.9];
        placer(g, boite(0.68, 0.7, 0.9, pierre[j % 3]), x + dx, 3.8 + dy, 0.4, [0, 0, Math.atan2(dy, dx) + Math.PI / 2]);
      }
      const t = new THREE.Group();
      placer(t, boite(0.2, 0.34, 0.1, '#3a3238'), 0, 0, 0.04);
      placer(t, planche(o, 0.11, 0.7, 0.11, '#9a6a4a'), 0, 0.12, 0.24, [0.3, 0, 0]);
      const flamme = o.halo(1.7, 0xffa850);
      placer(t, flamme, 0, 0.62, 0.4);
      flammes.push(flamme);
      placer(g, t, x, 2.35, 0);
    }
    scene.add(ombrer(g));
    for (const [x, z, h] of [[-9, -3.7, 1.5], [-7.8, -4, 1.3], [-10.3, -3.3, 1.35], [8.2, -3.8, 1.5], [9.6, -3.4, 1.3], [-15, -3.6, 1.4], [15.5, -3.6, 1.4]]) placer(scene, o.tonneau(h), x, 0, z);
    for (const [x, z, t] of [[1.4, -4, 1.1], [2.6, -4.1, 0.9], [-3.4, -4.1, 1], [11.2, -3.6, 1.1], [-12.2, -3.7, 1.1]]) placer(scene, o.caisse(t), x, 0, z);
    placer(scene, pileDeLivres(5, 2), -1.9, 0, -4.1);
  }, 0xffc890);
}

/** Un salon du manoir : le papier bleu nuit de la galerie, des portraits, des armures au garde-à-vous. */
export function construireDecorManoir(scene) {
  fondNoir(scene, 0x10141f);
  lumiere(scene);
  scene.add(dallage(['#d8cfc0', '#5c5a74', '#e2dacc', '#666480'], 21, 1.5));
  poserTapisEpais(scene, { obstacles: [] }, tapis(17, 4.6, '#8a2436', '#3a1420', { accent: '#d9a336' }), 17, 4.6, '#3a1420', '#e0c890', 0, 0.6);
  return animerDecor(scene, (o, textures, flammes) => {
    const g = new THREE.Group();
    g.position.z = MUR;
    g.add(murDuFond(papierPeint(['#3c4a6a', '#46567a', '#2e3a56', '#d9a336']), { boiserie: '#6a4a38' }));
    const fonds = ['#6a3a52', '#2f4a6a', '#3a5a48', '#6a4a2f', '#5a3a62'];
    for (let k = -4; k <= 4; k++) {
      const x = k * 5.6;
      placer(g, portraitComte({ l: k % 2 ? 1.6 : 2.2, h: k % 2 ? 2 : 2.6, fond: fonds[(k + 5) % 5], profil: Math.abs(k) % 3 === 1 }), x, 1.6, 0.1);
      if (k === 4) break;
      placer(g, colonne(6.6), x + 2.8, 0, 0.5);
      for (const dx of [1.7, 3.9]) flammes.push(applique(g, o, x + dx, 2.6, 0));
      placer(scene, armure(o, textures, k % 2 ? '#ffd890' : '#ffffff'), x + 1.5, 0, MUR + 1);
    }
    scene.add(g);
  });
}
