/**
 * Le bois de Magnolia, en deux zones : la lisière, puis le fond du bois. Un sentier de terre serpente entre les arbres,
 * de clairière en clairière, jusqu'à une lacryma et au camp des bandits (tentes, feu, butin volé).
 *
 * On marche à moins de LARGEUR du sentier et dans les clairières, puis jusqu'aux buissons et aux arbres :
 * ce sont eux qui arrêtent le joueur (pas de mur invisible, voir creerBordure dans sentier.js).
 *
 * Tout y a du volume : le sentier est creusé entre des talus (reliefForet.js), les arbres et les buissons en image
 * sont bombés, et le reste (sapins, tentes, rochers, souches, troncs, fougères, champignons) est modelé (objetsForet.js).
 */
import * as THREE from 'three';
import { creerFlammes } from '../../engine/effets.js';
import { particulesFlottantes } from '../../engine/decor.js';
import { volumeImage } from './decorCarte.js';
import { coffre, objetsDecor } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { lacryma } from './interieursHargeon.js';
import { champignons, fougere, formeSapin, matCernes, matiere, rocher, souche, tente, textureBranches, tronc } from './objetsForet.js';
import { epouserRelief, PAS_SOL, reliefForet } from './reliefForet.js';
import { calqueSentier, creerBordure, creerSentier } from './sentier.js';

const { creerEffaceur, textureSol, ombres, hasardGraine, image, panneau, herbeHaute, avancerTemps } = briques;

const LARGEUR = 2.8;

/**
 * Les deux zones du bois. `sentier` va de l'entrée (sud) au bout (nord), `detours` mènent aux coffres ;
 * `rochers` [x, z, taille] et `souches` [x, z] : au bord du sentier ; `passage` : au-delà de ce z, on change de zone.
 */
const PLANS = {
  foret: {
    sentier: [[0, 48], [0, 26], [-7, 16], [-2, 6], [8, -3], [9, -13], [0, -19], [-7, -27], [0, -37], [0, -50], [4, -60], [-3, -72], [-12, -86]],
    detours: [[[-7, 16], [-18, 12]], [[8, -3], [19, -8]]],
    clairieres: [
      { x: 0, z: 27, r: 4.5 },
      { x: -6, z: 15, r: 5 },
      { x: -18, z: 12, r: 3.4 },
      { x: 8, z: -4, r: 5.5 },
      { x: 19, z: -8, r: 3.4 },
      { x: -7, z: -27, r: 5.5 },
      { x: 0, z: -39, r: 4.6 },
    ],
    points: { arrivee: [0, 27], sortie: 31, passage: -47 },
    coffres: { foret_ouest: { x: -19, z: 10.6 }, foret_est: { x: 20, z: -9.6 } },
    souches: [[3.4, 24.6], [-9.6, -24.4]],
    rochers: [[-9.4, 17.6, 1.3], [11.6, -1.4, 1.5], [5, -7, 1], [-3.6, -30, 1.2], [-3.2, 29, 1.1], [3.2, -40.6, 1.2]],
  },
  // Le fond du bois : plus sombre, une lacryma dans la dernière clairière, puis le camp des bandits.
  foret_fond: {
    sentier: [[0, 48], [0, 27], [8, 17], [3, 7], [-8, 1], [-10, -10], [-2, -19], [7, -26], [2, -34], [0, -41]],
    detours: [[[8, 17], [18, 12]], [[-10, -10], [-20, -15]]],
    clairieres: [
      { x: 0, z: 28, r: 4.5 },
      { x: 8, z: 16, r: 5.2 },
      { x: 18, z: 12, r: 3.4 },
      { x: -8, z: 0, r: 5.4 },
      { x: -20, z: -15, r: 3.4 },
      { x: -2, z: -19, r: 4.6 },
      { x: 7.5, z: -26.5, r: 4 },
      { x: 0, z: -43, r: 8.5 },
    ],
    points: { arrivee: [0, 27], sortie: 31, lacryma: { x: 9.2, z: -28, cote: -1 } },
    coffres: { foret_souche: { x: 19, z: 10.6 }, foret_creux: { x: -21, z: -16.6 } },
    souches: [[-3.2, 25], [-11.4, 2.6]],
    rochers: [[11.4, 19, 1.3], [-4.4, -3, 1.2], [-12.6, -8, 1.4], [1.4, -16.4, 1], [4.6, -29.4, 1.1], [3, 30, 1.2]],
    camp: true,
    sombre: true,
  },
};

const BORNES = { x1: -24, x2: 24, z1: -54, z2: 33 };
/** Par zone : { points, coffres, bornes, hors(x, z) } (`hors` : négatif là où l'on marche). */
export const PLANS_FORET = Object.fromEntries(
  Object.entries(PLANS).map(([zone, p]) => {
    const { distance, hors } = creerSentier({ lignes: [p.sentier, ...p.detours], largeur: LARGEUR, clairieres: p.clairieres });
    return [zone, { points: p.points, coffres: p.coffres, bornes: BORNES, distance, hors }];
  }),
);

/**
 * `zone` : 'foret' (la lisière) ou 'foret_fond'.
 * @returns {{ carte, coffres: Record<id, objet>, lacryma?, mettreAJour(dt, joueur, camera) }}
 */
export function construireForet(scene, { textures = {}, zone = 'foret' }) {
  const { sentier, detours, camp, sombre, souches, rochers } = PLANS[zone];
  const { points, coffres: places, distance: distanceSentier, hors: horsSentier } = PLANS_FORET[zone];
  const tx = { ...textures };
  tx.sapin = textureBranches();
  const o = objetsDecor(tx);
  const { caisse, tonneau } = o;
  const hasard = hasardGraine(sombre ? 159 : 314);
  const ciel = sombre ? 0x5f8f86 : 0x9cc6a8;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, sombre ? 20 : 26, sombre ? 50 : 62);
  scene.add(sombre ? new THREE.HemisphereLight(0xb8dce0, 0x4e6258, 1.7) : new THREE.HemisphereLight(0xdcf0dc, 0x6a7458, 1.9));
  const soleil = new THREE.DirectionalLight(sombre ? 0xffd9a0 : 0xffe8b8, sombre ? 1.5 : 2);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);

  const relief = reliefForet({ hors: horsSentier, distance: distanceSentier, plat: camp && { x: 0, z: -43, r: 7.5 } });
  const sol = relief.hauteur;
  const bordure = creerBordure({ hors: horsSentier, bornes: BORNES, z1: BORNES.z1, z2: points.sortie + 1.5, seuil: 1.3 });
  const carte = { zones: [], obstacles: [], hauteurSol: sol, hauteurMax: relief.max, libre: bordure.libre, obstaclesPres: bordure.obstaclesPres };
  const effaceur = creerEffaceur();
  const poser = (objet, x, z, r) => {
    objet.position.x = x;
    objet.position.z = z;
    objet.position.y += sol(x, z);
    scene.add(objet);
    if (r) carte.obstacles.push({ x, z, r });
    return objet;
  };

  // Sols : l'herbe partout, le sentier par-dessus.
  const herbe = image('sol_herbe') ?? textureSol('herbe', 64, 5);
  herbe.repeat.set(140 / 4, 160 / 4);
  const pre = new THREE.Mesh(new THREE.PlaneGeometry(140, 160, 140 / PAS_SOL, 160 / PAS_SOL), new THREE.MeshLambertMaterial({ map: herbe, color: sombre ? '#93b49a' : '#c4dcb4' }));
  pre.rotation.x = -Math.PI / 2;
  pre.position.z = -10;
  pre.receiveShadow = true;
  epouserRelief(pre, sol);
  const terre = calqueSentier({ x1: -24, z1: points.passage ? -84 : -54, x2: 24, z2: 48 }, {
    // Le camp est piétiné : la terre y fait un grand rond.
    dedans: (x, z) => Math.min(distanceSentier(x, z) - 1.35, camp ? Math.hypot(x, z + 43) - 5.8 : Infinity),
    couleurs: [[122, 92, 60], [134, 102, 68], [146, 114, 78], [108, 80, 52]],
    bord: [84, 78, 44],
    pas: PAS_SOL,
  });
  epouserRelief(terre, sol);
  scene.add(pre, terre);

  const ecorce = matiere(['#6b4526', '#5a3a22', '#7c5230'], 3);
  const cernes = matCernes();
  const pierre = matiere(['#a8aaa2', '#989b94', '#b8bbb0'], 8);
  pierre.vertexColors = true; // la mousse du dessus
  let flammes = null;
  let lueur = null;
  if (camp) {
    // Le camp des bandits.
    const T1 = ['#a8543a', '#96482f', '#d8c49a', '#c9b286'];
    const T2 = ['#5a6a4a', '#4c5c3e', '#c9b286', '#b8a176'];
    const placerTente = (couleurs, x, z, tour) => {
      const t = poser(tente(couleurs, 11 + x), x, z);
      t.rotation.y = tour;
      carte.obstacles.push({ x1: x - 1.9, z1: z - 1.7, x2: x + 1.9, z2: z + 1.7 });
      effaceur.ajouter([t], { x1: x - 1.8, x2: x + 1.8, z1: z - 1.6, z2: z + 1.6, hauteur: 2.9 });
    };
    placerTente(T1, -4.4, -47.2, 0.25);
    placerTente(T2, 4.4, -47.2, -0.25);
    // Le feu : un rond de pierres, trois bûches croisées, des flammes.
    const feu = { x: 0, z: -45.5 };
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      poser(rocher(0.34, pierre, k), feu.x + Math.cos(a) * 0.8, feu.z + Math.sin(a) * 0.8);
    }
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 6), ecorce);
      b.rotation.set(Math.PI / 2.6, 0, 0);
      const pivot = new THREE.Group();
      pivot.rotation.y = (k / 3) * Math.PI * 2;
      b.position.y = 0.2;
      pivot.add(b);
      poser(ombres(pivot), feu.x, feu.z);
    }
    carte.obstacles.push({ x: feu.x, z: feu.z, r: 0.9 });
    flammes = creerFlammes(scene, { couleur: '#ff7a1a', coeur: '#ffe08a' });
    flammes.allumer(feu.x, feu.z, { taille: 0.62, duree: Infinity, hauteur: 0.25 + sol(feu.x, feu.z) });
    lueur = new THREE.PointLight(0xff9a40, 14, 11, 1.6);
    lueur.position.set(feu.x, 1.5 + sol(feu.x, feu.z), feu.z + 0.3);
    scene.add(lueur);
    // Des souches pour s'asseoir, et le butin volé aux marchands.
    for (const [x, z] of [[-2.4, -43.6], [2.5, -43.9]]) poser(souche(ecorce, cernes), x, z, 0.5);
    for (const [x, z, t] of [[-6.6, -42.6, 1.1], [-7, -41.2, 0.85], [6.7, -42.4, 1.05]]) poser(caisse(t), x, z, t * 0.72);
    for (const [x, z] of [[6.9, -40.8], [-6.1, -39.6]]) poser(tonneau(), x, z, 0.55);
  }

  // Souches et rochers le long du sentier.
  for (const [x, z] of souches) poser(souche(ecorce, cernes), x, z, 0.5);
  for (const [x, z, t] of rochers) poser(rocher(t, pierre, x + z), x, z, t * 0.62);

  let cristal = null;
  if (points.lacryma) {
    cristal = lacryma(o);
    // Dans la pénombre, sa lampe normale éblouirait : une lueur bleutée.
    cristal.traverse((l) => l.isPointLight && (l.intensity = 3));
    poser(cristal, points.lacryma.x, points.lacryma.z, 0.6);
  }

  const coffres = {};
  for (const [id, p] of Object.entries(places)) coffres[id] = poser(coffre(), p.x, p.z, 0.55);

  // La lisière : buissons au bord du sentier, puis les arbres.
  const buissons = ['buisson_rond', 'buisson_baies', 'buisson_rond', 'buisson_fleuri'];
  const modeles = {};
  /** Un arbre ou un buisson en volume : son dessin bombé, ou des étages de branches (sapin). */
  const enVolume = (nom, largeur) => {
    const p = panneau(nom, largeur, { balance: largeur * 0.015 });
    if (!p) return null;
    p.geometry.dispose();
    if (nom === 'sapin') p.geometry = formeSapin(largeur);
    else {
      const buisson = nom.startsWith('buisson');
      const { image } = p.material.map;
      p.geometry = volumeImage(image, [0, 0, image.width, image.height], { grille: buisson ? 10 : 16, epaisseur: buisson ? 0.5 : 0.42, penche: 0.2, nuance: 0.3 });
      p.geometry.scale(largeur, largeur, largeur);
    }
    return p;
  };
  const planter = (nom, largeur, x, z, teinte) => {
    // Un seul modèle par image et par teinte : ses copies partagent forme et matière.
    const m = (modeles[`${nom}${teinte}`] ??= (() => {
      const p = enVolume(nom, largeur);
      p?.material.color.set(teinte);
      return p;
    })());
    if (!m) return null;
    const copie = m.clone();
    copie.scale.setScalar(0.85 + hasard() * 0.35);
    return poser(copie, x, z);
  };
  // Troncs couchés, fougères et champignons au bord du chemin, cailloux dans la terre.
  const semis = hasardGraine(sombre ? 41 : 27);
  const couches = [];
  const fougeres = [];
  const cailloux = [];
  for (let gz = -56; gz < 46; gz += 1.1) {
    for (let gx = -26; gx < 26; gx += 1.1) {
      const x = gx + (semis() - 0.5) * 0.8;
      const z = gz + (semis() - 0.5) * 0.8;
      const d = horsSentier(x, z);
      const tirage = semis();
      const bord = distanceSentier(x, z);
      if (bord > 1 && bord < 1.9 && tirage < 0.5) cailloux.push([x, z]);
      if (d < 0.5 || d > 4) continue;
      if (d > 1 && d < 2 && tirage < 0.045 && couches.every((c) => Math.hypot(c[0] - x, c[1] - z) > 9)) {
        couches.push([x, z]);
        const t = poser(tronc(ecorce, cernes), x, z);
        t.rotation.y = semis() * 1.6 - 0.8;
        bordure.pied(x, z, 2.7, { angle: t.rotation.y });
      } else if (tirage < 0.24) fougeres.push([x, z]);
      else if (tirage < 0.29) poser(champignons(semis), x, z);
    }
  }
  const semer = (modele, places, taille) => {
    const m = new THREE.InstancedMesh(modele.geometry, modele.material, places.length);
    const pivot = new THREE.Object3D();
    places.forEach(([x, z], i) => {
      pivot.position.set(x, sol(x, z), z);
      pivot.rotation.y = semis() * 6.3;
      pivot.scale.setScalar(taille * (0.6 + semis() * 0.8));
      pivot.updateMatrix();
      m.setMatrixAt(i, pivot.matrix);
    });
    m.castShadow = true;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    scene.add(m);
  };
  semer(fougere(sombre), fougeres, 0.85);
  semer(rocher(1, pierre, 3), cailloux, 0.13);

  const planterBuisson = (x, z) => {
    const b = planter(buissons[Math.floor(hasard() * 4)], 1.7, x, z, sombre ? '#aac8ba' : '#dcecd0');
    if (b) bordure.pied(x, z, 1.6 * b.scale.x, { rayon: 0.18 });
  };
  for (let gz = -56; gz < 46; gz += 1.7) {
    for (let gx = -27; gx < 27; gx += 1.7) {
      const x = gx + (hasard() - 0.5) * 0.9;
      const z = gz + (hasard() - 0.5) * 0.9;
      const d = horsSentier(x, z);
      if (d < 0.45 || d > 1.7 || couches.some((c) => Math.hypot(c[0] - x, c[1] - z) < 1.5)) continue;
      if (hasard() < 0.13) {
        const taille = 0.9 + hasard() * 0.5;
        poser(rocher(taille, pierre, x), x, z);
        bordure.rond(x, z, taille * 0.62);
      } else planterBuisson(x, z);
    }
  }
  const TEINTES = sombre ? ['#cfe0dc', '#a8c8bc', '#90b4ac'] : ['#ffffff', '#d4e6cc', '#b8d4b4'];
  const lointains = { sapin: [], arbre_porte_sud: [], saule_pleureur: [] };
  const LARGEURS = { sapin: 3.5, arbre_porte_sud: 4.6, saule_pleureur: 4.4 };
  for (let gz = points.passage ? -88 : -76; gz < 58; gz += 2.7) {
    for (let gx = -44; gx < 44; gx += 2.7) {
      const x = gx + (hasard() - 0.5) * 1.7;
      const z = gz + (hasard() - 0.5) * 1.7;
      const d = horsSentier(x, z);
      if (d < 1.9 || d > 24) continue;
      bordure.rond(x, z, 0.4);
      const tirage = hasard();
      const nom = tirage < 0.62 ? 'sapin' : tirage < 0.92 || d > 6 ? 'arbre_porte_sud' : 'saule_pleureur';
      // Au sud du sentier, un arbre peut cacher le joueur : il s'efface (il lui faut sa propre matière).
      let devant = false;
      for (let k = 1; k <= 13 && !devant; k++) devant = [-3, -1.5, 0, 1.5, 3].some((dx) => horsSentier(x + dx, z - k) < 0);
      if (devant) {
        const a = planter(nom, LARGEURS[nom], x, z, TEINTES[Math.floor(hasard() * 3)]);
        if (a) effaceur.ajouter([a], { x1: x - 1.7, x2: x + 1.7, z1: z, z2: z, hauteur: sol(x, z) + 7.5 });
      } else lointains[nom].push([x, z]);
    }
  }
  bordure.fermer(planterBuisson);
  // Les autres arbres, dessinés en une seule fois par image.
  const m4 = new THREE.Matrix4();
  const couleur = new THREE.Color();
  for (const [nom, places] of Object.entries(lointains)) {
    const modele = enVolume(nom, LARGEURS[nom]);
    if (!modele || !places.length) continue;
    const foule = new THREE.InstancedMesh(modele.geometry, modele.material, places.length);
    places.forEach(([x, z], i) => {
      const e = 0.9 + hasard() * 0.4;
      // Pas de miroir (échelle négative) : la face éclairée passerait derrière et l'arbre serait tout noir.
      m4.makeScale(e, e, e).setPosition(x, sol(x, z), z);
      foule.setMatrixAt(i, m4);
      foule.setColorAt(i, couleur.set(TEINTES[Math.floor(hasard() * 3)]));
    });
    foule.castShadow = true;
    foule.frustumCulled = false;
    scene.add(foule);
  }

  // Herbe haute hors du sentier.
  const exclure = [...(camp ? [{ x: 0, z: -43, r: 6.2 }] : []), ...carte.obstacles.map((o) => ('r' in o ? { x: o.x, z: o.z, r: o.r + 0.3 } : o))];
  for (const ligne of [sentier, ...detours]) {
    for (let k = 1; k < ligne.length; k++) {
      const [[ax, az], [bx, bz]] = [ligne[k - 1], ligne[k]];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.7);
      for (let i = 0; i <= n; i++) exclure.push({ x: ax + ((bx - ax) * i) / n, z: az + ((bz - az) * i) / n, r: 1.65 });
    }
  }
  scene.add(herbeHaute({ zone: { x1: -26, z1: -54, x2: 26, z2: 44 }, exclure, densite: 2, taille: 0.5, hauteur: sol }));

  const pollen = particulesFlottantes({ nombre: 90, boite: [30, 4, 30], centre: [0, 2.2, 0], couleur: 0xfff0b0, taille: 0.06 });
  scene.add(pollen.objet);

  let temps = 0;
  return {
    carte,
    coffres,
    lacryma: cristal,
    mettreAJour(dt, joueur, camera) {
      temps += dt;
      avancerTemps(dt);
      effaceur.mettreAJour(dt, joueur, camera);
      flammes?.mettreAJour(dt);
      pollen.mettreAJour(dt);
      if (lueur) lueur.intensity = 14 + Math.sin(temps * 9) * 1.5 + Math.sin(temps * 23);
      if (cristal) cristal.userData.cristal.position.y = (cristal.userData.hauteurCristal ?? 1.25) + Math.sin(temps * 2) * 0.08;
      if (joueur) {
        // Les grains de lumière suivent le joueur.
        pollen.objet.position.set(joueur.x, 0, joueur.z);
        soleil.position.set(joueur.x - 12, 30, joueur.z + 14);
        soleil.target.position.set(joueur.x, 0, joueur.z);
      }
    },
  };
}
