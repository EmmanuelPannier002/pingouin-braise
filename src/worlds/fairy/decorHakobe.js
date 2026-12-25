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
import { solAuFond, trierParPied } from './profondeur.js';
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
    coffres: { hakobe_pins: { x: 7.2, z: 16.7 }, hakobe_fouet: { x: -8.7, z: -33.1 }, hakobe_est: { x: 19.6, z: 15.2 }, hakobe_ouest: { x: -20.6, z: -4.8 }, hakobe_haut: { x: 19.6, z: -21.8 } },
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
    coffres: { hauteurs_bracelet: { x: -4.2, z: -20.4 }, hauteurs_est: { x: 20.6, z: 2.2 } },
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
    const r = o.panneau(y ? 'rocher_arche' : 'rocher_neige', l, { ombre: false });
    r.position.set(x, y, z);
    g.add(r);
  }
  return g;
}

/** Largeur de chaque image à l'échelle 1 : tous ont ainsi des pixels de la même taille que le sapin. */
const LARGEURS = { sapin_neige: 3.6, rocher_neige: 3.2, tronc_neige: 3.5, buisson_neige: 2.5 };
/** Bombés moins fort que le sapin : au-delà, les baies s'étirent et la neige cache l'écorce. */
const VOLUMES = { tronc_neige: { grille: 26, epaisseur: 0.32 }, buisson_neige: { epaisseur: 0.2 } };

/** Inclinaison commune des dessins bombés : la même pour tous, sinon ils se traverseraient (`trierParPied`). */
const PENCHE = 0.2;

/** Image vue dans un miroir, sans échelle négative (elle rendrait la face éclairée toute noire). */
function retourner(g) {
  for (const nom of ['position', 'normal']) {
    const a = g.getAttribute(nom);
    for (let k = 0; k < a.count; k++) a.setX(k, -a.getX(k));
  }
  const i = g.getIndex();
  for (let k = 0; k < i.count; k += 3) {
    const [b, c] = [i.getX(k + 1), i.getX(k + 2)];
    i.setX(k + 1, c);
    i.setX(k + 2, b);
  }
}

/** Ce que ce rocher prend au sapin planté en (x, z) : 2 si le tronc sort de la pierre, 1 s'il en cache le pied ou des branches. */
export function prise(rocher, { x, z, e }) {
  const devant = rocher.z - z;
  if (devant < -0.25 || devant > 2.2) return 0;
  const ecart = Math.abs(rocher.x - x) - (LARGEURS.rocher_neige * rocher.e) / 2;
  if (ecart < 0.35) return devant < 1.1 ? 2 : 1;
  return devant < 1.1 && ecart < LARGEURS.sapin_neige * e * 0.4 ? 1 : 0;
}

/** Écarte un peu chaque sapin des rochers où il est pris : jamais plus d'un pas ou deux, et jamais vers le sentier. */
function degagerSapins(fond, pierres, permis) {
  const rochers = [...pierres, ...fond.filter((o) => o.nom === 'rocher_neige')];
  const pas = [];
  for (let dx = -1.5; dx <= 1.5; dx += 0.25) for (let dz = -1.5; dz <= 1.5; dz += 0.25) pas.push([dx, dz, Math.hypot(dx, dz)]);
  pas.sort((a, b) => a[2] - b[2]);
  const sapins = fond.filter((o) => o.nom === 'sapin_neige');
  for (const s of sapins) {
    const proches = rochers.filter((r) => Math.abs(r.x - s.x) < 8 && Math.abs(r.z - s.z) < 3);
    const voisins = sapins.filter((v) => v !== s && Math.hypot(v.x - s.x, v.z - s.z) < 4);
    let mieux = null;
    for (const [dx, dz, loin] of pas) {
      const ici = { x: s.x + dx, z: s.z + dz, e: s.e };
      if (loin && (!permis(ici.x, ici.z) || voisins.some((v) => Math.hypot(v.x - ici.x, v.z - ici.z) < 1.2))) continue;
      // Plutôt devant le rocher que derrière : on voit l'arbre en entier.
      const cout = loin + Math.max(0, -dz) * 0.8 + proches.reduce((t, r) => t + [0, 0.8, 6][prise(r, ici)], 0);
      if (!mieux || cout < mieux.cout) mieux = { ...ici, cout };
    }
    Object.assign(s, { x: mieux.x, z: mieux.z });
  }
}

/**
 * Tout ce qui pousse autour du sentier : [{ nom, x, z, e (échelle), angle?, miroir? }].
 * `varier` : quelques cailloux du premier rang laissent la place à un tronc couché ou à un buisson à baies. Jamais
 * d'objet en plus : chacun remplace au moins un caillou, et le reste du décor ne bouge pas.
 */
export function semerHakobe({ hors, defile, points, bornes, coffres }, { varier = true } = {}) {
  /** Un caillou devant un coffre, ou dedans : les coffres sont au bord du chemin, on doit les voir en entier. */
  const surCoffre = (x, z, e) => Object.values(coffres).some((c) => Math.abs(c.x - x) < 0.75 + (LARGEURS.rocher_neige * e) / 2 && z - c.z > -0.55 && z - c.z < 2.2);
  const hasard = hasardGraine(271);
  const grotte = (x, z) => Math.abs(x - points.grotte.x) < 5 && Math.abs(z - points.grotte.z) < 3;
  const pierres = [];
  const fond = [];
  for (let gz = bornes.z1 - 2; gz < 50; gz += 1.6) {
    for (let gx = -27; gx < 27; gx += 1.6) {
      const x = gx + (hasard() - 0.5) * 0.8;
      const z = gz + (hasard() - 0.5) * 0.8;
      const d = hors(x, z);
      if (d < 0.55 || d > 1.9 || grotte(x, z)) continue;
      pierres.push({ nom: 'rocher_neige', x, z, e: z < defile ? 0.62 + hasard() * 0.3 : 0.36 + hasard() * 0.2 });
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
      fond.push({ nom: roche ? 'rocher_neige' : 'sapin_neige', x, z, e: roche ? 1 + Math.min(1.1, d * 0.09) + hasard() * 0.3 : 0.85 + hasard() * 0.4 });
    }
  }
  for (let k = pierres.length - 1; k >= 0; k--) if (surCoffre(pierres[k].x, pierres[k].z, pierres[k].e)) pierres.splice(k, 1);
  degagerSapins(fond, pierres, (x, z) => hors(x, z) >= 2.1 && !grotte(x, z));
  if (!varier) return [...pierres, ...fond];

  const sort = hasardGraine(88); // son propre hasard : le reste du décor garde sa place
  const demi = (o) => (LARGEURS[o.nom] * o.e) / 2;
  const nouveaux = [];
  let restent = pierres;
  const libre = (o) => {
    const l = demi(o);
    const bouts = [-1, 1].map((s) => [o.x + s * l * Math.cos(o.angle), o.z - s * l * Math.sin(o.angle)]);
    if (o.nom === 'tronc_neige' && bouts.some(([x, z]) => hors(x, z) < 0.35 || grotte(x, z))) return false;
    if (Object.values(coffres).some((c) => Math.hypot(c.x - o.x, c.z - o.z) < l + 1)) return false;
    return fond.every((f) => {
      const [dx, dz] = [Math.abs(f.x - o.x), f.z - o.z];
      const pied = f.nom === 'sapin_neige' ? 0.4 : demi(f);
      // Ni planté dans un voisin, ni caché derrière lui.
      return dz < -0.7 || dz > 1.2 + demi(f) || dx > (dz < 0.8 ? pied + l : demi(f) * 0.8 + l * 0.5);
    });
  };
  for (const [nom, ecart, taille] of [['tronc_neige', 11, 0.8], ['buisson_neige', 6.5, 0.68]]) {
    const ordre = pierres.map((p) => [sort(), p]).sort((a, b) => a[0] - b[0]);
    for (const [, p] of ordre) {
      const o = { nom, x: p.x, z: p.z, e: taille + sort() * 0.16, angle: nom === 'tronc_neige' ? (sort() - 0.5) * 0.5 : 0, miroir: sort() < 0.5 };
      if (!restent.includes(p) || !libre(o)) continue;
      if (nouveaux.some((n) => Math.hypot(n.x - o.x, n.z - o.z) < (n.nom === nom ? ecart : 3.6))) continue;
      nouveaux.push(o);
      restent = restent.filter((q) => q !== p && (q.z < o.z - 0.9 || q.z > o.z + 1.7 || Math.abs(q.x - o.x) > demi(o) + demi(q) * 0.8));
    }
  }
  return [...restent, ...nouveaux, ...fond];
}

/** `etage` : 'hakobe' (du pied à l'éboulis) ou 'hauteurs'. @returns {{ carte, coffres, lacryma, mettreAJour(dt, joueur, camera) }} */
export function construireHakobe(scene, { textures = {}, etage = 'hakobe' }) {
  const { hors, distance, rond, points, bornes, coffres: places, ouverte } = PLANS[etage];
  const tx = { ...textures };
  tx.sapin_neige ??= textureSapinNeige();
  // Les pierres de l'arche sont empilées : pas de congère au pied de celles du haut, elle flotterait.
  tx.rocher_arche = tx.rocher_neige ?? textureRocherNeige({ congere: false });
  tx.rocher_neige ??= textureRocherNeige();
  const o = objetsDecor(tx);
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

  const bordure = creerBordure({ hors, z1: bornes.z1 - 4, z2: points.sortie + 1.5 });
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
    solAuFond(plaine),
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
  const lointains = {};
  const formes = {};
  /** Objet bombé d'après son image : rien ne doit paraître collé sur la neige. */
  const enVolume = (nom, largeur, { miroir, ...options } = {}) => {
    const p = panneau(nom, largeur, options);
    p.geometry.dispose();
    const { image } = p.material.map;
    formes[nom] ??= volumeImage(image, [0, 0, image.width, image.height], { grille: 16, epaisseur: 0.42, penche: PENCHE, nuance: 0.45, ...VOLUMES[nom] });
    p.geometry = formes[nom].clone().scale(largeur, largeur, largeur);
    if (miroir) retourner(p.geometry);
    trierParPied(p.material, PENCHE);
    return p;
  };
  const planter = ({ nom, x, z, e, angle = 0, miroir = false }) => {
    const largeur = LARGEURS[nom] * e;
    if (nom === 'rocher_neige') bordure.pied(x, z, largeur * 0.94);
    else if (nom === 'tronc_neige') bordure.pied(x, z, largeur * 0.94, { rayon: 0.1, angle });
    else bordure.rond(x, z, nom === 'buisson_neige' ? largeur * 0.36 : 0.35);
    let devant = false;
    for (let k = 1; k <= 7 && !devant; k++) devant = [-2, 0, 2].some((dx) => hors(x + dx, z - k) < 0);
    if (!devant) return (lointains[`${nom}|${miroir}`] ??= []).push([x, z, e, angle]);
    const p = poser(enVolume(nom, largeur, { miroir, balance: nom === 'sapin_neige' ? 0.09 : 0 }), x, z);
    p.rotation.y = angle;
    const hauteur = { sapin_neige: 6, rocher_neige: 2.7 * e, tronc_neige: 1.4 * e, buisson_neige: 2 * e }[nom];
    effaceur.ajouter([p], { x1: x - largeur * 0.32, x2: x + largeur * 0.32, z1: z, z2: z, hauteur });
  };
  semerHakobe(PLANS[etage], { varier: Boolean(tx.tronc_neige && tx.buisson_neige) }).forEach(planter);
  const m4 = new THREE.Matrix4();
  for (const [cle, liste] of Object.entries(lointains)) {
    const [nom, miroir] = cle.split('|');
    const modele = enVolume(nom, LARGEURS[nom], { miroir: miroir === 'true' });
    const foule = new THREE.InstancedMesh(modele.geometry, modele.material, liste.length);
    liste.forEach(([x, z, e, angle], i) => foule.setMatrixAt(i, m4.makeRotationY(angle).scale(new THREE.Vector3(e, e, e)).setPosition(x, 0, z)));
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
