/**
 * Le mont Hakobe : au pied, un sentier de neige tassée entre les sapins ; plus haut, un défilé entre les
 * rochers ; tout au bout, la grande congère où attend le colosse, devant l'entrée d'une grotte.
 * Blizzard partout (la neige suit le joueur). Images et dessins de neige : neige.js.
 */
import { volumeImage } from './decorCarte.js';
import * as THREE from 'three';
import { objetsDecor, coffre } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { lacryma } from './interieursHargeon.js';
import { creerBlizzard, textureNeige, textureRocherNeige, textureSapinNeige } from './neige.js';
import { calqueSentier, creerBordure, creerSentier } from './sentier.js';

const { creerEffaceur, hasardGraine, panneau, avancerTemps } = briques;

/**
 * Les deux étages de la montagne. `defile` : au nord de cette ligne, les rochers remplacent les sapins ;
 * `rond` : la neige piétinée d'une grande clairière ; `ouverte` : l'entrée de la grotte n'est pas bouchée.
 */
const PLANS = {
  hakobe: {
    lignes: [
      [[0, 52], [0, 30], [6, 21], [-3, 12], [-9, 3], [0, -6], [8, -14], [3, -24], [-6, -31], [0, -40], [0, -46]],
      [[6, 21], [18, 18]],
      [[-9, 3], [-19, -2]],
      [[8, -14], [18, -19]],
    ],
    clairieres: [
      { x: 0, z: 31, r: 5.5 },
      { x: 5, z: 20.5, r: 4.5 },
      { x: 18, z: 18, r: 3.4 },
      { x: -8, z: 4, r: 5.5 },
      { x: -19, z: -2, r: 3.4 },
      { x: 7, z: -13, r: 5.5 },
      { x: 18, z: -19, r: 3.4 },
      { x: -5, z: -30, r: 5 },
      { x: 0, z: -45, r: 8 },
    ],
    rond: { x: 0, z: -45, r: 5.6 },
    defile: -8,
    points: { arrivee: [0, 31], sortie: 36, lacryma: { x: -3.6, z: 29.6 }, grotte: { x: 0, z: -52.4 } },
    bornes: { x1: -24, x2: 24, z1: -54, z2: 38 },
    coffres: { hakobe_pins: { x: 8, z: 21.4 }, hakobe_fouet: { x: -8.2, z: -32 }, hakobe_est: { x: 19, z: 16.6 }, hakobe_ouest: { x: -20, z: -3.4 }, hakobe_haut: { x: 19, z: -20.4 } },
  },
  hauteurs: {
    lignes: [
      [[0, 52], [0, 30], [-7, 20], [-3, 10], [8, 2], [9, -9], [0, -18], [0, -30]],
      [[8, 2], [19, 5]],
    ],
    clairieres: [
      { x: 0, z: 31, r: 4.5 },
      { x: -6, z: 19, r: 5 },
      { x: 8, z: 1, r: 5 },
      { x: 19, z: 5, r: 3.4 },
      { x: 0, z: -18, r: 5 },
      { x: 0, z: -30, r: 5 },
    ],
    rond: { x: 0, z: -30, r: 3 },
    defile: 60,
    ouverte: true,
    points: { arrivee: [0, 31], sortie: 36, grotte: { x: 0, z: -35.6 } },
    bornes: { x1: -24, x2: 24, z1: -37, z2: 38 },
    // La clé est au bord du chemin, on passe forcément devant.
    coffres: { hauteurs_bracelet: { x: -3.6, z: -19.6 }, hauteurs_cle: { x: 9.6, z: -10.6 }, hauteurs_est: { x: 20, z: 3.6 } },
  },
};
for (const plan of Object.values(PLANS)) Object.assign(plan, creerSentier({ lignes: plan.lignes, largeur: 2.8, clairieres: plan.clairieres }));
export { PLANS as PLANS_HAKOBE };

/** L'entrée de la grotte : une arche de rochers, le noir derrière, un éboulis de neige devant. */
function entreeGrotte(o, ouverte) {
  const g = new THREE.Group();
  const noir = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0d1424' }));
  noir.scale.y = 1.55;
  noir.position.z = -0.3;
  g.add(noir);
  for (const [x, y, z, l] of [[-3.1, 0, 0, 3.4], [3.1, 0, 0, 3.4], [-2.2, 1.9, -0.1, 2.9], [2.2, 1.9, -0.1, 2.9], [0, 2.9, -0.05, 3.6], ...(ouverte ? [] : [[-1.3, 0, 0.5, 1.9], [1, 0, 0.6, 2.3]])]) {
    const r = o.panneau('rocher_neige', l, { ombre: false });
    r.position.set(x, y, z);
    g.add(r);
  }
  return g;
}

/** `etage` : 'hakobe' (du pied à l'éboulis) ou 'hauteurs'. @returns {{ carte, coffres, lacryma, mettreAJour(dt, joueur, camera) }} */
export function construireHakobe(scene, { textures = {}, etage = 'hakobe' }) {
  const { hors, distance, rond, defile, points, bornes, coffres: places, ouverte } = PLANS[etage];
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

  const bordure = creerBordure({ hors, bornes, z1: bornes.z1 - 4, z2: points.sortie + 1.5 });
  const carte = { zones: [], obstacles: [], libre: bordure.libre, obstaclesPres: bordure.obstaclesPres };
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
  neige.repeat.set(150 / 7, 170 / 7);
  neige.needsUpdate = true;
  // Assombrie : l'image est presque blanche, et le halo du rendu effacerait les personnages.
  const plaine = new THREE.Mesh(new THREE.PlaneGeometry(150, 170), new THREE.MeshLambertMaterial({ map: neige, color: tx.sol_neige ? '#c3cddd' : '#ffffff' }));
  plaine.rotation.x = -Math.PI / 2;
  plaine.position.z = -10;
  plaine.receiveShadow = true;
  scene.add(
    plaine,
    calqueSentier({ ...bornes, z2: 52 }, {
      // La neige est piétinée tout autour de la grande clairière.
      dedans: (x, z) => Math.min(distance(x, z) - 1.4, Math.hypot(x - rond.x, z - rond.z) - rond.r),
      couleurs: [[176, 192, 214], [188, 203, 223], [200, 213, 230], [164, 181, 206]],
      bord: [146, 166, 196],
    }),
  );

  let cristal = null;
  if (points.lacryma) {
    cristal = lacryma(o);
    // Sur la neige blanche, sa lampe éblouirait : une simple lueur bleutée.
    cristal.traverse((l) => l.isPointLight && (l.intensity = 1.2));
    poser(cristal, points.lacryma.x, points.lacryma.z, 0.6);
  }
  poser(entreeGrotte(o, ouverte), points.grotte.x, points.grotte.z);
  for (const recul of [0, 1]) bordure.pied(points.grotte.x, points.grotte.z - recul, 9.4, { rayon: 0.13 });
  const coffres = {};
  for (const [id, p] of Object.entries(places)) coffres[id] = poser(coffre(), p.x, p.z, 0.55);

  // La lisière et les hauteurs. Au sud du sentier, ce qui peut cacher le joueur s'efface (matière à soi) ;
  // le reste est dessiné en une fois par image.
  const LARGEURS = { sapin_neige: 3.6, rocher_neige: 3.2 };
  const lointains = { sapin_neige: [], rocher_neige: [] };
  const grotte = (x, z) => Math.abs(x - points.grotte.x) < 5 && Math.abs(z - points.grotte.z) < 3;
  /** Sapin ou rocher bombé d'après son image : ni l'un ni l'autre ne doit paraître collé sur la neige. */
  const enVolume = (nom, largeur, options) => {
    const p = panneau(nom, largeur, options);
    p.geometry.dispose();
    const { image } = p.material.map;
    formes[nom] ??= volumeImage(image, [0, 0, image.width, image.height], { grille: 16, epaisseur: 0.42, penche: 0.2, nuance: 0.45 });
    p.geometry = formes[nom].clone().scale(largeur, largeur, largeur);
    return p;
  };
  const formes = {};
  const planter = (nom, x, z, e) => {
    const largeur = LARGEURS[nom] * e;
    if (nom === 'rocher_neige') bordure.pied(x, z, largeur * 0.94);
    else bordure.rond(x, z, 0.35);
    let devant = false;
    for (let k = 1; k <= 7 && !devant; k++) devant = [-2, 0, 2].some((dx) => hors(x + dx, z - k) < 0);
    if (!devant) return lointains[nom].push([x, z, e]);
    const p = poser(enVolume(nom, largeur, { balance: nom === 'sapin_neige' ? 0.09 : 0 }), x, z);
    effaceur.ajouter([p], { x1: x - largeur * 0.32, x2: x + largeur * 0.32, z1: z, z2: z, hauteur: nom === 'sapin_neige' ? 6 : 2.7 * e });
  };
  for (let gz = bornes.z1 - 2; gz < 50; gz += 1.6) {
    for (let gx = -27; gx < 27; gx += 1.6) {
      const x = gx + (hasard() - 0.5) * 0.8;
      const z = gz + (hasard() - 0.5) * 0.8;
      const d = hors(x, z);
      if (d < 0.55 || d > 1.9 || grotte(x, z)) continue;
      planter('rocher_neige', x, z, z < defile ? 0.62 + hasard() * 0.3 : 0.36 + hasard() * 0.2);
    }
  }
  for (let gz = bornes.z1 - 24; gz < 62; gz += 2.6) {
    for (let gx = -44; gx < 44; gx += 2.6) {
      const x = gx + (hasard() - 0.5) * 1.6;
      const z = gz + (hasard() - 0.5) * 1.6;
      const d = hors(x, z);
      if (d < 2.1 || d > 24 || grotte(x, z)) continue;
      const roche = z < defile ? hasard() < 0.8 : hasard() < 0.08;
      // Plus on s'éloigne du défilé, plus les rochers sont hauts : on marche entre deux parois.
      planter(roche ? 'rocher_neige' : 'sapin_neige', x, z, roche ? 1 + Math.min(1.1, d * 0.09) + hasard() * 0.3 : 0.85 + hasard() * 0.4);
    }
  }
  bordure.fermer((x, z) => planter('rocher_neige', x, z, 0.4 + hasard() * 0.2));
  const m4 = new THREE.Matrix4();
  for (const [nom, liste] of Object.entries(lointains)) {
    if (!liste.length) continue;
    const modele = enVolume(nom, LARGEURS[nom]);
    const foule = new THREE.InstancedMesh(modele.geometry, modele.material, liste.length);
    liste.forEach(([x, z, e], i) => foule.setMatrixAt(i, m4.makeScale(e, e, e).setPosition(x, 0, z)));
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
      if (cristal) cristal.userData.cristal.position.y = (cristal.userData.hauteurCristal ?? 1.25) + Math.sin(temps * 2) * 0.08;
      if (!joueur) return;
      blizzard.mettreAJour(dt, { x: joueur.x, z: joueur.z + 4 });
      soleil.position.set(joueur.x - 12, 30, joueur.z + 14);
      soleil.target.position.set(joueur.x, 0, joueur.z);
    },
  };
}
