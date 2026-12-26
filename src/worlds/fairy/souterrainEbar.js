/**
 * La cachette sous la bibliothèque du comte Ebar : une cave de pierre voûtée, un pupitre et une lampe, au calme.
 * On y descend par la trappe ; Lucy y lit « Daybreak », et les frères Vanish y attaquent (scenesResidence.js).
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { ombrer, placer, planche } from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { piece, poser, poserTapisEpais, tapis } from './interieursHargeon.js';
import { eclairer } from './interieursShirotsume.js';
import { chandelierSurPied, dalles, fauteuil, moellons, pileDeLivres, pupitre, rayonnage } from './mobilierEbar.js';

const S = { x1: -7, x2: 7, z1: -5.6, z2: 6 };

export const PLAN_SOUTERRAIN = {
  salle: S,
  entree: [0, 4.4],
  pupitre: { x: 3.9, z: -2.7 },
  equipe: { natsu: [-0.9, 0.9, 'haut'], lucy: [1.9, -0.4, 'haut'], happy: [-2.5, 1.5, 'haut'] },
  lectrice: [3.9, -1.75, 'haut'],
  freres: { frere_poele: [-3.7, -2.1], frere_sauteur: [-1.7, -3.1] },
};

/** Un pilier de pierre et le départ de sa voûte. */
function voute(l) {
  const g = new THREE.Group();
  const pierre = ['#8e8488', '#9c9296', '#7e747a'];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) placer(g, boite(0.7 + (k % 2) * 0.08, 0.42, 0.62 + (k % 2) * 0.06, pierre[k % 3]), (s * l) / 2, 0.22 + k * 0.43, 0);
    placer(g, boite(0.95, 0.18, 0.8, '#aca2a4'), (s * l) / 2, 2.68, 0);
  }
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI;
    placer(g, boite(0.52, 0.5, 0.6, pierre[k % 3]), (Math.cos(a) * l) / 2, 2.8 + Math.sin(a) * 1.15, 0, [0, 0, Math.atan2(Math.sin(a) * 1.15, (Math.cos(a) * l) / 2) + Math.PI / 2]);
  }
  return ombrer(g);
}

/** Une torche dans son anneau de fer. */
function torche(o) {
  const g = new THREE.Group();
  placer(g, boite(0.16, 0.3, 0.08, '#3a3238'), 0, 0, 0.04);
  placer(g, planche(o, 0.09, 0.62, 0.09, '#9a6a4a'), 0, 0.12, 0.22, [0.3, 0, 0]);
  const flamme = o.halo(1.3, 0xffa850);
  placer(g, flamme, 0, 0.55, 0.36);
  const lueur = new THREE.PointLight(0xff9a48, 9, 7, 1.5);
  placer(g, lueur, 0, 0.6, 0.7);
  g.userData.flamme = flamme;
  return g;
}

/** @returns {{ carte, salle, pupitre, mettreAJour(dt) }} */
export function construireSouterrain(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  const P = PLAN_SOUTERRAIN;
  const carte = piece(scene, { salle: S, murImage: moellons(), solImage: dalles(), tuile: 4, teinteSol: '#c8b8b4', jour: { ciel: 0xffe6d0, sol: 0x5a4a52, force: 1.45, lampes: 9, lambris: moellons() } });
  eclairer(scene, { force: 1 });
  const obstacle = (x1, z1, x2, z2) => carte.obstacles.push({ x1, z1, x2, z2 });
  const rond = (x, z, r) => carte.obstacles.push({ x, z, r });

  for (const x of [-4.6, 0, 4.6]) poser(scene, voute(4), x, S.z1 + 0.3);
  obstacle(S.x1, S.z1, S.x2, S.z1 + 0.8);
  const flammes = [];
  for (const x of [-4.6, 0, 4.6]) flammes.push(poser(scene, torche(o), x, S.z1 + 0.1, 2).userData.flamme);

  // Le coin de lecture, à droite.
  poserTapisEpais(scene, carte, tapis(3.6, 3.2, '#7a2436', '#3a1626', { accent: '#d9a336' }), 3.6, 3.2, '#3a1626', '#e0c080', P.pupitre.x, -1.9);
  const lutrin = poser(scene, pupitre(), P.pupitre.x, P.pupitre.z);
  rond(P.pupitre.x, P.pupitre.z, 0.42);
  const lampe = poser(scene, chandelierSurPied(o, textures), 5.4, -2.9);
  flammes.push(lampe.userData.flamme);
  rond(5.4, -2.9, 0.35);
  const siege = poser(scene, fauteuil('#2f5a6a', '#1f404c'), 5.9, -0.3);
  siege.rotation.y = -0.9;
  rond(5.9, -0.3, 0.65);
  for (const x of [2.7]) poser(scene, rayonnage(o, textures, 1.3), x, S.z1 + 0.65);
  for (const [x, z, n, k] of [[2.4, -3.6, 5, 1], [6.2, -3.9, 7, 3]]) {
    poser(scene, pileDeLivres(n, k), x, z);
    rond(x, z, 0.28);
  }
  // Les réserves du comte, à gauche.
  for (const [x, z, h] of [[-6, -3.7, 1.25], [-4.9, -4.2, 1.15], [-6.2, -2.4, 1.1], [6.1, 3.4, 1.15]]) {
    poser(scene, o.tonneau(h), x, z);
    rond(x, z, 0.5);
  }
  for (const [x, z, t] of [[-6, 2.6, 1], [-5.9, 3.8, 0.8], [6.2, 2.1, 0.8]]) {
    poser(scene, o.caisse(t), x, z);
    rond(x, z, t * 0.72);
  }
  placer(scene, boite(2.6, 0.14, 0.6, '#8e8488'), 0, 0.07, S.z2 + 0.5);

  scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  const poussieres = particulesFlottantes({ nombre: 30, boite: [13, 3, 11], centre: [0, 1.8, 0], couleur: 0xffd8a0, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    carte,
    salle: S,
    pupitre: lutrin,
    mettreAJour(dt) {
      temps += dt;
      flammes.forEach((f, k) => f.scale.setScalar(1.25 + Math.sin(temps * 9 + k * 1.7) * 0.12));
      poussieres.mettreAJour(dt);
    },
  };
}
