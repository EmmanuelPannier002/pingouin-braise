/**
 * La Cascade des poissons volants (quête « Let's Fishing ») : une clairière au pied d'une falaise, un bassin d'eau
 * claire, une grande chute, et des poissons qui sautent. Aucune carte n'en parle.
 * En bas : le même endroit, pour le combat. Les briques (falaise, chute, poisson) sont dans falaise.js.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { eclairage, particulesFlottantes } from '../../engine/decor.js';
import { volumeImage } from './decorCarte.js';
import { objetsDecor } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { chute, falaise, poissonVolantEnVolume, rocheChaude } from './falaise.js';
import { champignons, formeSapin, fougere, matiere, rocher, textureBranches } from './objetsForet.js';
import { epouserRelief, PAS_SOL } from './reliefForet.js';
import { calqueSentier, creerBordure, creerSentier } from './sentier.js';

const { image, panneau, herbeHaute, textureSol, avancerTemps, hasardGraine } = briques;

const doux = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Le bassin : une ellipse. */
const BASSIN = { x: 0, z: -10.4, rx: 11, rz: 6 };
const auBassin = (x, z) => Math.hypot((x - BASSIN.x) / BASSIN.rx, (z - BASSIN.z) / BASSIN.rz);
/** Le pied de la falaise : un fer à cheval autour du bassin. */
const PIED = (u) => [u * 25, -17.4 + 15 * Math.abs(u) ** 3.2];

const { distance, hors } = creerSentier({
  lignes: [[[0, 44], [0, 20], [-2.5, 13], [0, 5], [0.4, -1]]],
  largeur: 2.8,
  clairieres: [{ x: 0, z: 20, r: 4.4 }, { x: 0, z: 2.6, r: 6.6 }, { x: -7, z: 1, r: 4.6 }, { x: 7, z: 1, r: 4.6 }],
});

export const PLAN_CASCADE = {
  points: { arrivee: [0, 19], sortie: 24, bassin: { x: 0, z: -2.6 } },
  bornes: { x1: -14, x2: 14, z1: -5, z2: 26 },
  coffres: {},
};

/** Arbres et buissons en volume, une seule forme par image. `places` : { nom: [[x, y, z, taille]…] }. */
function planter(scene, textures, places, largeurs, hasard) {
  const m4 = new THREE.Matrix4();
  const couleur = new THREE.Color();
  for (const [nom, liste] of Object.entries(places)) {
    const l = largeurs[nom];
    const p = panneau(nom, l, { balance: l * 0.015 });
    if (!p || !liste.length) continue;
    if (nom === 'sapin') p.geometry = formeSapin(l);
    else {
      const dessin = textures[nom].image;
      const buisson = nom.startsWith('buisson');
      p.geometry = volumeImage(dessin, [0, 0, dessin.width, dessin.height], { grille: buisson ? 10 : 16, epaisseur: buisson ? 0.5 : 0.42, penche: 0.2, nuance: 0.3 });
      p.geometry.scale(l, l, l);
    }
    const foule = new THREE.InstancedMesh(p.geometry, p.material, liste.length);
    liste.forEach(([x, y, z, t], i) => {
      foule.setMatrixAt(i, m4.makeScale(t, t, t).setPosition(x, y, z));
      foule.setColorAt(i, couleur.set(['#ffffff', '#d8e8d0', '#bcd6b8'][Math.floor(hasard() * 3)]));
    });
    foule.castShadow = true;
    foule.receiveShadow = true;
    foule.frustumCulled = false;
    scene.add(foule);
  }
}

/** Des poissons qui jaillissent de l'eau, planent et replongent. `sauts` : [x, z, portée, hauteur, période, retard]. */
function bancDePoissons(scene, sauts, eau, taille = 0.8) {
  const poissons = sauts.map(([x, z, portee, haut, periode, retard]) => {
    const p = poissonVolantEnVolume();
    p.scale.setScalar(taille);
    p.visible = false;
    scene.add(p);
    // Une couronne d'eau là où il sort et là où il replonge.
    const rond = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 18).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e4f5f8', transparent: true }));
    rond.position.y = eau + 0.03;
    scene.add(rond);
    return { p, rond, x, z, portee, haut, periode, retard };
  });
  const VOL = 1.7;
  return (temps) => {
    for (const { p, rond, x, z, portee, haut, periode, retard } of poissons) {
      const t = (temps + retard) % periode;
      const v = t / VOL;
      p.visible = v < 1;
      if (v < 1) {
        // Il va vers la gauche (son dessin), ou vers la droite, retourné.
        const sens = portee < 0 ? 1 : -1;
        p.position.set(x + portee * (v - 0.5), eau + haut * 4 * v * (1 - v), z);
        p.rotation.set(0, sens > 0 ? 0 : Math.PI, -(0.5 - v) * 1.5);
        p.userData.battre(temps * 22);
      }
      const onde = v < 0.4 ? v / 0.4 : v > 1 && v < 1.5 ? (v - 1) / 0.5 : null;
      rond.visible = onde !== null;
      if (onde !== null) {
        rond.position.x = x + (v < 0.5 ? -portee / 2 : portee / 2);
        rond.position.z = z;
        rond.scale.setScalar(0.4 + onde * 1.5);
        rond.material.opacity = 1 - onde;
      }
    }
  };
}

/** L'eau du bassin : l'image de la mer, plus claire, qui ondule. */
function nappeDEau(scene, textures, [x1, z1, x2, z2], y, teinte = '#b8e4e0') {
  const tex = textures.eau_canal?.clone() ?? textureSol('pave', 64, 2);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set((x2 - x1) / 5, (z2 - z1) / 5);
  tex.needsUpdate = true;
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex, color: teinte, transparent: true, opacity: 0.88 }));
  eau.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  eau.receiveShadow = true;
  scene.add(eau);
  return (temps) => tex.offset.set(Math.sin(temps * 0.4) * 0.03, temps * -0.05);
}

/** @returns {{ carte, coffres: {}, mettreAJour(dt, joueur) }} */
export function construireCascade(scene, { textures = {} } = {}) {
  const tx = { ...textures, sapin: textureBranches() };
  objetsDecor(tx);
  const hasard = hasardGraine(77);
  const ciel = 0xa4d6dc;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 30, 66);
  scene.add(new THREE.HemisphereLight(0xe0f4f4, 0x6a7a5c, 1.75));
  const soleil = new THREE.DirectionalLight(0xffeec4, 2.1);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);

  // Le sol : une cuvette pour le bassin, des talus autour de la clairière.
  const calcul = (x, z) => {
    const e = auBassin(x, z);
    const vallons = 0.5 + Math.sin(x * 0.3 + z * 0.2) * 0.09 + Math.sin(z * 0.37 - x * 0.11) * 0.09;
    const talus = doux(0, 2.4, hors(x, z)) * (1.35 + 0.4 * Math.sin(x * 0.6 + z * 0.5)) * doux(1.02, 1.3, e);
    const creux = 0.32 * (1 - doux(0.9, 1.8, distance(x, z))) * doux(1.2, 1.7, e);
    return vallons + talus - creux - 1.5 * (1 - doux(0.82, 1.1, e));
  };
  const memoire = new Map();
  const coin = (i, j) => {
    const cle = i * 4096 + j;
    if (!memoire.has(cle)) memoire.set(cle, calcul(i * PAS_SOL, j * PAS_SOL));
    return memoire.get(cle);
  };
  const sol = (x, z) => {
    const [i, j] = [Math.floor(x / PAS_SOL), Math.floor(z / PAS_SOL)];
    const [u, v] = [x / PAS_SOL - i, z / PAS_SOL - j];
    const [b, c] = [coin(i, j + 1), coin(i + 1, j)];
    if (u + v <= 1) return coin(i, j) + (c - coin(i, j)) * u + (b - coin(i, j)) * v;
    const d = coin(i + 1, j + 1);
    return d + (b - d) * (1 - u) + (c - d) * (1 - v);
  };

  const bordure = creerBordure({ hors, z1: -9, z2: PLAN_CASCADE.points.sortie + 1.5 });
  // Le bassin : on s'arrête au bord de l'eau.
  const dansLEau = (x, z) => auBassin(x, z) < 1.02;
  const carte = { zones: [], obstacles: [], hauteurSol: sol, hauteurMax: 3.4, libre: (x, z) => bordure.libre(x, z) && !dansLEau(x, z), obstaclesPres: bordure.obstaclesPres };
  const poser = (objet, x, z, y = 0) => {
    objet.position.x = x;
    objet.position.z = z;
    objet.position.y += sol(x, z) + y;
    scene.add(objet);
    return objet;
  };

  const herbe = image('sol_herbe') ?? textureSol('herbe', 64, 5);
  herbe.repeat.set(80 / 4, 76 / 4);
  const pre = new THREE.Mesh(new THREE.PlaneGeometry(80, 76, 80 / PAS_SOL, 76 / PAS_SOL), new THREE.MeshLambertMaterial({ map: herbe, color: '#c4e0b0' }));
  pre.rotation.x = -Math.PI / 2;
  pre.position.z = 16;
  pre.receiveShadow = true;
  epouserRelief(pre, sol);
  // Le sentier de terre, puis la grève de sable et de graviers autour de l'eau.
  const cadre = { x1: -22, z1: -22, x2: 22, z2: 46 };
  const terre = calqueSentier(cadre, { dedans: (x, z) => distance(x, z) - 1.2, couleurs: [[128, 100, 66], [140, 110, 74], [152, 122, 84], [114, 88, 58]], bord: [86, 84, 48], pas: PAS_SOL });
  const greve = calqueSentier(cadre, { dedans: (x, z) => (auBassin(x, z) - 1.24) * 5, couleurs: [[186, 172, 134], [174, 160, 124], [200, 188, 150], [156, 146, 118]], bord: [122, 116, 72], graine: 9, pas: PAS_SOL });
  epouserRelief(terre, sol);
  epouserRelief(greve, sol);
  greve.position.y = 0.035;
  greve.material.vertexColors = false; // le sable garde sa couleur sur les pentes
  scene.add(pre, terre, greve);
  const EAU = 0.12;
  const onduler = nappeDEau(scene, tx, [-14, -20, 14, -3.4], EAU);

  // La falaise et ses chutes : une grande, deux filets.
  const paroi = falaise(tx, { trace: PIED, hauteur: 9.5, longueur: 62, creux: 3.4, graine: 12 });
  scene.add(paroi.objet);
  const chutes = [];
  for (const [u, largeur, retrait, graine, avance] of [[0, 5.6, 0, 3, 1.7], [-0.36, 1, 0.1, 8, 2.5], [0.33, 1.3, 0.1, 21, 2.5]]) {
    const { x, y, z } = paroi.sommet(u);
    const c = chute({ largeur, hauteur: y - EAU, avance, graine, brume: largeur > 2 ? 60 : 10 });
    c.objet.position.set(x, EAU, z - retrait);
    scene.add(c.objet);
    chutes.push(c);
  }
  const roche = rocheChaude(tx);
  const pierre = matiere(['#a8a498', '#979286', '#bcb6a6'], 8);
  if (roche) pierre.map = roche;
  pierre.vertexColors = true;
  // Les rochers du bord de l'eau, et ceux que la chute a fait tomber.
  for (const [x, z, t] of [[-9.6, -5.6, 1.5], [-8.2, -4.4, 0.9], [9.4, -5.4, 1.7], [10.8, -6.8, 1.2], [7.9, -4.3, 0.8], [-4.4, -14.2, 1.7], [4.6, -14.4, 1.9], [3.3, -13.1, 0.9], [-3.1, -13, 0.8], [-11, -8, 1.3], [-6.4, 6.6, 1.1], [9.6, 4.4, 1.2], [3.6, 17.2, 1], [-4.4, 21, 1.1]]) {
    const r = poser(rocher(t, pierre, x + z), x, z);
    if (auBassin(x, z) < 1) r.position.y = EAU + t * 0.12;
    carte.obstacles.push({ x, z, r: t * 0.62 });
  }
  // Galets et champignons semés dans l'herbe de la clairière.
  for (let k = 0; k < 46; k++) {
    const [x, z] = [(hasard() - 0.5) * 22, -4 + hasard() * 26];
    if (hors(x, z) > 0.3 || auBassin(x, z) < 1.12 || distance(x, z) < 1.5) continue;
    if (k % 4) poser(rocher(0.16 + hasard() * 0.24, pierre, k), x, z);
    else poser(champignons(hasard), x, z);
  }
  // Nénuphars en fleur, loin de la chute.
  for (const [x, z, t] of [[-6.6, -7.2, 0.5], [-5.6, -6.4, 0.36], [6, -6.9, 0.46], [7, -7.9, 0.36], [-7.7, -8.6, 0.4]]) {
    const n = new THREE.Group();
    const feuille = new THREE.Mesh(new THREE.CylinderGeometry(t, t * 0.94, 0.05, 14, 1, false, 0.4, 5.6), new THREE.MeshLambertMaterial({ color: '#4f9a4a' }));
    n.add(feuille);
    if (t > 0.42) {
      for (let k = 0; k < 7; k++) {
        const petale = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshLambertMaterial({ color: k % 2 ? '#f6b8cc' : '#fbdce6' }));
        petale.scale.set(0.55, 0.9, 1.1);
        const a = (k / 7) * Math.PI * 2;
        petale.position.set(Math.cos(a) * 0.11, 0.11, Math.sin(a) * 0.11);
        petale.rotation.y = -a;
        n.add(petale);
      }
    }
    n.position.set(x, EAU + 0.03, z);
    n.traverse((m) => (m.castShadow = true));
    scene.add(n);
  }

  // La végétation : buissons au bord de la clairière, forêt autour, sapins sur le plateau.
  const places = { sapin: [], arbre_porte_sud: [], saule_pleureur: [], buisson_rond: [], buisson_fleuri: [], buisson_baies: [] };
  const LARGEURS = { sapin: 3.5, arbre_porte_sud: 4.6, saule_pleureur: 4.8, buisson_rond: 1.7, buisson_fleuri: 1.7, buisson_baies: 1.7 };
  const pied = (x) => PIED(Math.max(-1, Math.min(1, x / 25)))[1];
  for (let gz = -14; gz < 40; gz += 1.7) {
    for (let gx = -24; gx < 24; gx += 1.7) {
      const [x, z] = [gx + (hasard() - 0.5) * 0.9, gz + (hasard() - 0.5) * 0.9];
      const d = hors(x, z);
      if (d < 0.45 || d > 1.8 || auBassin(x, z) < 1.25 || z < pied(x) + 3) continue;
      const nom = ['buisson_rond', 'buisson_fleuri', 'buisson_baies', 'buisson_rond'][Math.floor(hasard() * 4)];
      const t = 0.85 + hasard() * 0.35;
      places[nom].push([x, sol(x, z), z, t]);
      bordure.pied(x, z, 1.6 * t, { rayon: 0.18 });
    }
  }
  for (let gz = -12; gz < 40; gz += 2.7) {
    for (let gx = -40; gx < 40; gx += 2.7) {
      const [x, z] = [gx + (hasard() - 0.5) * 1.7, gz + (hasard() - 0.5) * 1.7];
      const d = hors(x, z);
      if (d < 2.1 || d > 22 || auBassin(x, z) < 1.5 || z < pied(x) + 3.5) continue;
      // Rien de haut entre la caméra et le chemin.
      if ([1, 3, 5, 7, 9, 11].some((k) => hors(x, z - k) < 0.4) && z > 4) continue;
      bordure.rond(x, z, 0.4);
      const t = hasard();
      places[t < 0.5 ? 'sapin' : t < 0.88 ? 'arbre_porte_sud' : 'saule_pleureur'].push([x, sol(x, z), z, 0.9 + hasard() * 0.4]);
    }
  }
  for (let k = 0; k <= 34; k++) {
    const u = -0.98 + (k / 34) * 1.96;
    if (Math.abs(u) < 0.13) continue;
    const s = paroi.sommet(u);
    places[k % 3 ? 'sapin' : 'arbre_porte_sud'].push([s.x + (hasard() - 0.5), s.y - 0.1, s.z - 2.4 - hasard() * 3, 0.8 + hasard() * 0.4]);
  }
  planter(scene, tx, places, LARGEURS, hasard);
  // Fougères au pied des talus.
  const f = fougere(false);
  const semis = [];
  for (let k = 0; k < 900 && semis.length < 130; k++) {
    const [x, z] = [(hasard() - 0.5) * 36, -8 + hasard() * 34];
    const d = hors(x, z);
    if (d > 0.4 && d < 4 && auBassin(x, z) > 1.25 && z > pied(x) + 2.4) semis.push([x, z]);
  }
  const fougeres = new THREE.InstancedMesh(f.geometry, f.material, semis.length);
  const pivot = new THREE.Object3D();
  semis.forEach(([x, z], i) => {
    pivot.position.set(x, sol(x, z), z);
    pivot.rotation.y = hasard() * 6.3;
    pivot.scale.setScalar(0.55 + hasard() * 0.6);
    pivot.updateMatrix();
    fougeres.setMatrixAt(i, pivot.matrix);
  });
  fougeres.castShadow = fougeres.receiveShadow = true;
  scene.add(fougeres);
  const exclure = [...carte.obstacles.map((o) => ({ ...o, r: o.r + 0.3 }))];
  for (let z = -2; z < 34; z += 0.7) for (let x = -5; x < 4; x += 0.7) if (distance(x, z) < 0.5) exclure.push({ x, z, r: 1.5 });
  for (let a = 0; a < 6.3; a += 0.09) for (const e of [0.6, 0.85, 1.1]) exclure.push({ x: BASSIN.x + Math.cos(a) * BASSIN.rx * e, z: BASSIN.z + Math.sin(a) * BASSIN.rz * e, r: 1.5 });
  scene.add(herbeHaute({ zone: { x1: -20, z1: -8, x2: 20, z2: 32 }, exclure, densite: 2.2, taille: 0.45, hauteur: sol }));

  const sauter = bancDePoissons(scene, [[-3.4, -7.4, -3.4, 2.2, 5.2, 0], [3.6, -8.6, 3, 2.7, 6.4, 2.1], [0.4, -6.2, -2.8, 1.7, 7.3, 4.4], [-5.8, -10.2, 3.2, 2.4, 6.1, 3.4], [6.4, -10.4, -3.2, 2.9, 5.7, 1.2], [1.6, -11, 2.6, 3.1, 8.2, 6]], EAU);
  const embruns = particulesFlottantes({ nombre: 70, boite: [20, 5, 12], centre: [0, 2.4, -8], couleur: 0xe8fbff, taille: 0.06 });
  scene.add(embruns.objet);

  let temps = 0;
  return {
    carte,
    coffres: {},
    mettreAJour(dt, joueur) {
      temps += dt;
      avancerTemps(dt);
      onduler(temps);
      for (const c of chutes) c.animer(dt);
      sauter(temps);
      embruns.mettreAJour(dt);
      if (joueur) {
        soleil.position.set(joueur.x - 12, 30, joueur.z + 14);
        soleil.target.position.set(joueur.x, 0, joueur.z - 4);
      }
    },
  };
}
