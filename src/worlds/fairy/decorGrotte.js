/**
 * La grotte du mont Hakobe : un boyau entre des parois de roche et de glace, éclairé par des cristaux,
 * et au fond la salle du colosse, coupée en deux par un mur de glace (`mur`) tant que Lucy est prisonnière.
 * Images (sinon dessins de neige.js) : sol_roche_grotte, stalagmite_glace, cristaux_glace, paroi_grotte (pas encore d'image).
 */
import * as THREE from 'three';
import { coffre, objetsDecor } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { lacryma } from './interieursHargeon.js';
import { textureCristaux, textureParoi, textureSolGrotte } from './neige.js';
import { calqueSentier, creerBordure, creerSentier } from './sentier.js';

const { creerEffaceur, hasardGraine, panneau } = briques;

const LIGNES = [
  [[0, 40], [0, 18], [6, 10], [2, 2], [-6, -4], [0, -14], [0, -24]],
  [[2, 2], [14, -1]],
];
const CLAIRIERES = [
  { x: 0, z: 19, r: 4 },
  { x: 6, z: 9, r: 4 },
  { x: 14, z: -1, r: 3.2 },
  { x: -5, z: -4, r: 4.2 },
  { x: 0, z: -25, r: 8.5 },
];
const { distance, hors } = creerSentier({ lignes: LIGNES, largeur: 2.5, clairieres: CLAIRIERES });
export const horsGrotte = hors;
export const POINTS_GROTTE = { arrivee: [0, 19], sortie: 23.5, lacrymaEntree: { x: 2.7, z: 17.8, cote: -1 }, lacryma: { x: -4.4, z: -18.4 }, mur: -25.4 };
export const BORNES_GROTTE = { x1: -20, x2: 22, z1: -35, z2: 25 };
export const COFFRES_GROTTE = { grotte_ouest: { x: 15.5, z: -3.6 } };

/**
 * Le mur de glace, en volume : deux rangs de gros prismes taillés en pointe, serrés d'une paroi à l'autre, et des
 * éclats à leur pied. Translucide : on voit Lucy au travers.
 */
function murDeGlace(z) {
  const hasard = hasardGraine(77);
  const g = new THREE.Group();
  const matiere = (couleur, opacity) => new THREE.MeshPhongMaterial({ color: couleur, emissive: 0x0f3352, specular: 0x4a7896, shininess: 24, flatShading: true, transparent: true, opacity, depthWrite: false });
  const [fond, devant, pied] = [matiere(0x3f8fcc, 0.42), matiere(0x78bfe8, 0.34), matiere(0x9fd4ee, 0.85)];
  const aretes = new THREE.LineBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.22, depthWrite: false });
  const prisme = (x, dz, rayon, haut, m) => {
    const pointe = haut * (0.16 + hasard() * 0.12);
    const forme = new THREE.LatheGeometry([[rayon * 0.92, 0], [rayon, haut * 0.3], [rayon * 0.94, haut - pointe], [0, haut]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed();
    // Pointe de travers, comme un vrai cristal.
    const p = forme.getAttribute('position');
    const biais = (hasard() - 0.5) * rayon;
    for (let k = 0; k < p.count; k++) if (p.getY(k) > haut - 0.01) p.setX(k, biais);
    forme.computeVertexNormals();
    const bloc = new THREE.Mesh(forme, m);
    bloc.position.set(x, 0, dz);
    bloc.rotation.set(0, hasard() * 1.05, (hasard() - 0.5) * 0.12);
    bloc.scale.z = 0.7;
    if (m === devant) bloc.add(new THREE.LineSegments(new THREE.EdgesGeometry(forme, 20), aretes));
    g.add(bloc);
  };
  for (let x = -9; x <= 9; x += 1.15) prisme(x + hasard() * 0.3, -0.35, 0.78 + hasard() * 0.15, 3 + hasard() * 1.1, fond);
  for (let x = -8.6; x <= 8.8; x += 1.3) prisme(x + hasard() * 0.3, 0.15, 0.7 + hasard() * 0.2, 2.3 + hasard() * 1.1, devant);
  for (let x = -8.8; x <= 8.8; x += 0.62) prisme(x + hasard() * 0.3, 0.75 + hasard() * 0.25, 0.14 + hasard() * 0.16, 0.25 + hasard() * 0.5, pied);
  g.position.z = z;
  return g;
}

/** @returns {{ carte, coffres, lacryma, lacrymaEntree, mettreAJour(dt, joueur, camera) }} */
export function construireGrotte(scene, { textures = {}, mur = true }) {
  const tx = { ...textures };
  tx.paroi_grotte ??= textureParoi();
  tx.cristaux_glace ??= textureCristaux();
  const o = objetsDecor(tx);
  const hasard = hasardGraine(613);
  const noir = 0x18202f;
  scene.background = new THREE.Color(noir);
  scene.fog = new THREE.Fog(noir, 20, 44);
  scene.add(new THREE.HemisphereLight(0xe4ecfa, 0x59627a, 2.5));
  const clarte = new THREE.DirectionalLight(0xf2f4ff, 1.5);
  scene.add(clarte, clarte.target);

  const bordure = creerBordure({ hors, z1: BORNES_GROTTE.z1 - 4, z2: 25 });
  const carte = { zones: [], obstacles: [], libre: (x, z) => bordure.libre(x, z) && (!mur || z > POINTS_GROTTE.mur), obstaclesPres: bordure.obstaclesPres };
  const effaceur = creerEffaceur();
  const poser = (objet, x, z, r) => {
    objet.position.x = x;
    objet.position.z = z;
    scene.add(objet);
    if (r) carte.obstacles.push({ x, z, r });
    return objet;
  };

  const roche = tx.sol_roche_grotte?.clone() ?? textureSolGrotte();
  roche.wrapS = roche.wrapT = THREE.RepeatWrapping;
  roche.repeat.set(90 / 7, 110 / 7);
  roche.needsUpdate = true;
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(90, 110), new THREE.MeshLambertMaterial({ map: roche }));
  sol.rotation.x = -Math.PI / 2;
  sol.position.z = -5;
  scene.add(
    sol,
    // Une coulée de glace usée par les pas.
    calqueSentier({ ...BORNES_GROTTE, z2: 40 }, {
      dedans: (x, z) => Math.min(distance(x, z) - 1.2, Math.hypot(x, z + 25) - 6),
      couleurs: [[128, 146, 168], [140, 158, 178], [154, 172, 190], [116, 134, 158]],
      bord: [84, 96, 118],
    }),
  );

  // Une lacryma dès l'entrée, une autre au fond, devant la salle du colosse.
  const [lacrymaEntree, cristal] = [POINTS_GROTTE.lacrymaEntree, POINTS_GROTTE.lacryma].map(({ x, z }) => poser(lacryma(o), x, z, 0.6));
  const coffres = {};
  for (const [id, p] of Object.entries(COFFRES_GROTTE)) coffres[id] = poser(coffre(), p.x, p.z, 0.55);

  // Quelques gros cristaux éclairent le chemin.
  const lueurs = [];
  for (const [x, z] of [[-3.6, 16.6], [9.6, 6.8], [-9.4, -6], [4, -12], [-7.6, -25], [7.6, -25]]) {
    poser(panneau('cristaux_glace', 1.7), x, z, 0.6);
    const l = new THREE.PointLight(0x8fd0ff, 7, 9, 1.5);
    l.position.set(x, 1.7, z + 0.7);
    scene.add(l);
    lueurs.push(l);
  }

  // Les parois : de grandes aiguilles de roche serrées, et des stalagmites de glace entre elles ; celles qui sont au sud du chemin s'effacent devant le joueur.
  const LARGEURS = { paroi_grotte: 2.4, ...(tx.stalagmite_glace && { stalagmite_glace: 1.5 }) };
  const lointaines = Object.fromEntries(Object.keys(LARGEURS).map((nom) => [nom, []]));
  const glace = hasardGraine(29); // à part, pour ne pas déplacer les aiguilles
  const planter = (nom, x, z, e) => {
    bordure.pied(x, z, LARGEURS[nom] * e * 0.9);
    let devant = false;
    for (let k = 1; k <= 7 && !devant; k++) devant = [-1.5, 0, 1.5].some((dx) => hors(x + dx, z - k) < 0);
    if (!devant) return lointaines[nom].push([x, z, e]);
    const p = poser(panneau(nom, LARGEURS[nom] * e), x, z);
    effaceur.ajouter([p], { x1: x - e, x2: x + e, z1: z, z2: z, hauteur: 4 * e });
  };
  for (let gz = BORNES_GROTTE.z1 - 8; gz < 38; gz += 1.7) {
    for (let gx = -26; gx < 28; gx += 1.7) {
      const x = gx + (hasard() - 0.5) * 0.9;
      const z = gz + (hasard() - 0.5) * 0.9;
      const d = hors(x, z);
      if (d < 0.6 || d > 9) continue;
      const e = d < 1.8 ? 0.45 + hasard() * 0.3 : 0.9 + Math.min(0.9, d * 0.14) + hasard() * 0.3;
      const nom = LARGEURS.stalagmite_glace && glace() < 0.35 ? 'stalagmite_glace' : 'paroi_grotte';
      planter(nom, x, z, e);
    }
  }
  const m4 = new THREE.Matrix4();
  for (const [nom, liste] of Object.entries(lointaines)) {
    const modele = panneau(nom, LARGEURS[nom]);
    const foule = new THREE.InstancedMesh(modele.geometry, modele.material, liste.length);
    liste.forEach(([x, z, e], i) => foule.setMatrixAt(i, m4.makeScale(e, e, e).setPosition(x, 0, z)));
    foule.frustumCulled = false;
    scene.add(foule);
  }

  if (mur) {
    scene.add(murDeGlace(POINTS_GROTTE.mur - 0.4));
  }

  let temps = 0;
  return {
    carte,
    coffres,
    lacryma: cristal,
    lacrymaEntree,
    mettreAJour(dt, joueur, camera) {
      temps += dt;
      effaceur.mettreAJour(dt, joueur, camera);
      for (const l of [cristal, lacrymaEntree]) l.userData.cristal.position.y = (l.userData.hauteurCristal ?? 1.25) + Math.sin(temps * 2) * 0.08;
      lueurs.forEach((l, k) => (l.intensity = 7 + Math.sin(temps * 1.3 + k * 1.7) * 1.6));
      if (!joueur) return;
      clarte.position.set(joueur.x - 6, 14, joueur.z + 12);
      clarte.target.position.set(joueur.x, 0, joueur.z);
    },
  };
}
