/**
 * Le mont Hakobe : au pied, un sentier de neige tassée entre les sapins ; plus haut, un défilé entre les
 * rochers ; tout au bout, la grande congère où attend le colosse, devant l'entrée d'une grotte.
 * Blizzard partout (la neige suit le joueur). Images et dessins de neige : neige.js.
 */
import * as THREE from 'three';
import { objetsDecor, coffre } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { lacryma } from './interieursHargeon.js';
import { creerBlizzard, textureNeige, textureRocherNeige, textureSapinNeige } from './neige.js';
import { calqueSentier, creerSentier } from './sentier.js';

const { creerEffaceur, hasardGraine, panneau, avancerTemps } = briques;

const SENTIER = [[0, 52], [0, 30], [6, 21], [-3, 12], [-9, 3], [0, -6], [8, -14], [3, -24], [-6, -31], [0, -40], [0, -46]];
const DETOURS = [
  [[6, 21], [18, 18]],
  [[-9, 3], [-19, -2]],
  [[8, -14], [18, -19]],
];
const CLAIRIERES = [
  { x: 0, z: 31, r: 5.5 },
  { x: 5, z: 20.5, r: 4.5 },
  { x: 18, z: 18, r: 3.4 },
  { x: -8, z: 4, r: 5.5 },
  { x: -19, z: -2, r: 3.4 },
  { x: 7, z: -13, r: 5.5 },
  { x: 18, z: -19, r: 3.4 },
  { x: -5, z: -30, r: 5 },
  { x: 0, z: -45, r: 8 },
];
const { distance, hors } = creerSentier({ lignes: [SENTIER, ...DETOURS], largeur: 2.8, clairieres: CLAIRIERES });
export const horsSentierHakobe = hors;

/** Au nord de cette ligne, les rochers remplacent les sapins. */
const DEFILE = -8;

export const POINTS_HAKOBE = { arrivee: [0, 31], sortie: 36, lacryma: { x: -3.6, z: 29.6 }, grotte: { x: 0, z: -52.4 } };
export const BORNES_HAKOBE = { x1: -24, x2: 24, z1: -54, z2: 38 };
export const COFFRES_HAKOBE = {
  hakobe_est: { x: 19, z: 16.6 },
  hakobe_ouest: { x: -20, z: -3.4 },
  hakobe_haut: { x: 19, z: -20.4 },
};

/** L'entrée de la grotte : une arche de rochers, le noir derrière, un éboulis de neige devant. */
function entreeGrotte(o) {
  const g = new THREE.Group();
  const noir = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0d1424' }));
  noir.scale.y = 1.55;
  noir.position.z = -0.3;
  g.add(noir);
  for (const [x, y, z, l] of [[-3.1, 0, 0, 3.4], [3.1, 0, 0, 3.4], [-2.2, 1.9, -0.1, 2.9], [2.2, 1.9, -0.1, 2.9], [0, 2.9, -0.05, 3.6], [-1.3, 0, 0.5, 1.9], [1, 0, 0.6, 2.3]]) {
    const r = o.panneau('rocher_neige', l, { ombre: false });
    r.position.set(x, y, z);
    g.add(r);
  }
  return g;
}

/** @returns {{ carte, coffres, lacryma, mettreAJour(dt, joueur, camera) }} */
export function construireHakobe(scene, { textures = {} }) {
  const tx = { ...textures };
  tx.sapin_neige ??= textureSapinNeige();
  tx.rocher_neige ??= textureRocherNeige();
  const o = objetsDecor(tx);
  const hasard = hasardGraine(271);
  const ciel = 0xb4c6dc;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 17, 44);
  scene.add(new THREE.HemisphereLight(0xe4efff, 0x8fa3c4, 2.1));
  const soleil = new THREE.DirectionalLight(0xf2f4ff, 1.3);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);

  const carte = { zones: [], obstacles: [], libre: (x, z) => hors(x, z) < 0 && z < 37.5 };
  const effaceur = creerEffaceur();
  const poser = (objet, x, z, r) => {
    objet.position.x = x;
    objet.position.z = z;
    scene.add(objet);
    if (r) carte.obstacles.push({ x, z, r });
    return objet;
  };

  const neige = tx.sol_neige?.clone() ?? textureNeige();
  neige.wrapS = neige.wrapT = THREE.RepeatWrapping;
  neige.repeat.set(150 / 5, 170 / 5);
  neige.needsUpdate = true;
  const plaine = new THREE.Mesh(new THREE.PlaneGeometry(150, 170), new THREE.MeshLambertMaterial({ map: neige }));
  plaine.rotation.x = -Math.PI / 2;
  plaine.position.z = -10;
  plaine.receiveShadow = true;
  scene.add(
    plaine,
    calqueSentier({ x1: -24, z1: -54, x2: 24, z2: 52 }, {
      // Le repaire du colosse : la neige est piétinée tout autour.
      dedans: (x, z) => Math.min(distance(x, z) - 1.4, Math.hypot(x, z + 45) - 5.6),
      couleurs: [[176, 192, 214], [188, 203, 223], [200, 213, 230], [164, 181, 206]],
      bord: [146, 166, 196],
    }),
  );

  const pierre = lacryma(o);
  // Sur la neige blanche, sa lampe éblouirait : une simple lueur bleutée.
  pierre.traverse((l) => l.isPointLight && (l.intensity = 1.2));
  const cristal = poser(pierre, POINTS_HAKOBE.lacryma.x, POINTS_HAKOBE.lacryma.z, 0.6);
  poser(entreeGrotte(o), POINTS_HAKOBE.grotte.x, POINTS_HAKOBE.grotte.z);
  const coffres = {};
  for (const [id, p] of Object.entries(COFFRES_HAKOBE)) coffres[id] = poser(coffre(), p.x, p.z, 0.55);

  // La lisière et les hauteurs. Au sud du sentier, ce qui peut cacher le joueur s'efface (matière à soi) ;
  // le reste est dessiné en une fois par image.
  const LARGEURS = { sapin_neige: 3.6, rocher_neige: 3.2 };
  const lointains = { sapin_neige: [], rocher_neige: [] };
  const grotte = (x, z) => Math.abs(x) < 5 && z < -50 && z > -56;
  const planter = (nom, x, z, e) => {
    const largeur = LARGEURS[nom] * e;
    let devant = false;
    for (let k = 1; k <= 7 && !devant; k++) devant = [-2, 0, 2].some((dx) => hors(x + dx, z - k) < 0);
    if (!devant) return lointains[nom].push([x, z, e]);
    const p = poser(panneau(nom, largeur, { balance: nom === 'sapin_neige' ? 0.09 : 0 }), x, z);
    effaceur.ajouter([p], { x1: x - largeur * 0.32, x2: x + largeur * 0.32, z1: z, z2: z, hauteur: nom === 'sapin_neige' ? 6 : 2.7 * e });
  };
  for (let gz = -56; gz < 50; gz += 1.6) {
    for (let gx = -27; gx < 27; gx += 1.6) {
      const x = gx + (hasard() - 0.5) * 0.8;
      const z = gz + (hasard() - 0.5) * 0.8;
      const d = hors(x, z);
      if (d < 0.55 || d > 1.9 || grotte(x, z)) continue;
      planter('rocher_neige', x, z, z < DEFILE ? 0.62 + hasard() * 0.3 : 0.36 + hasard() * 0.2);
    }
  }
  for (let gz = -78; gz < 62; gz += 2.6) {
    for (let gx = -44; gx < 44; gx += 2.6) {
      const x = gx + (hasard() - 0.5) * 1.6;
      const z = gz + (hasard() - 0.5) * 1.6;
      const d = hors(x, z);
      if (d < 2.1 || d > 24 || grotte(x, z)) continue;
      const roche = z < DEFILE ? hasard() < 0.8 : hasard() < 0.08;
      // Plus on s'éloigne du défilé, plus les rochers sont hauts : on marche entre deux parois.
      planter(roche ? 'rocher_neige' : 'sapin_neige', x, z, roche ? 1 + Math.min(1.1, d * 0.09) + hasard() * 0.3 : 0.85 + hasard() * 0.4);
    }
  }
  const m4 = new THREE.Matrix4();
  for (const [nom, places] of Object.entries(lointains)) {
    if (!places.length) continue;
    const modele = panneau(nom, LARGEURS[nom]);
    const foule = new THREE.InstancedMesh(modele.geometry, modele.material, places.length);
    places.forEach(([x, z, e], i) => foule.setMatrixAt(i, m4.makeScale(e, e, e).setPosition(x, 0, z)));
    foule.castShadow = true;
    foule.frustumCulled = false;
    scene.add(foule);
  }

  const blizzard = creerBlizzard();
  scene.add(blizzard.objet);

  let temps = 0;
  return {
    carte,
    coffres,
    lacryma: cristal,
    mettreAJour(dt, joueur, camera) {
      temps += dt;
      avancerTemps(dt * 2.2); // les sapins ploient sous le vent
      effaceur.mettreAJour(dt, joueur, camera);
      cristal.userData.cristal.position.y = (cristal.userData.hauteurCristal ?? 1.25) + Math.sin(temps * 2) * 0.08;
      if (!joueur) return;
      blizzard.mettreAJour(dt, { x: joueur.x, z: joueur.z + 4 });
      soleil.position.set(joueur.x - 12, 30, joueur.z + 14);
      soleil.target.position.set(joueur.x, 0, joueur.z);
    },
  };
}
