/**
 * Le bois de Magnolia, en deux zones : la lisière, puis le fond du bois. Un sentier de terre serpente entre les arbres,
 * de clairière en clairière, jusqu'à une lacryma et au camp des bandits (tentes, feu, butin volé).
 *
 * On marche à moins de LARGEUR du sentier et dans les clairières ; au-delà, buissons puis arbres
 * marquent la limite (pas de mur invisible).
 *
 * Images qui manquent encore (sapin, tente, rocher, souche) : dessinées en code. Une image du même nom
 * dans assets/textures/fairy (« sapin.png ») remplace le sapin toute seule.
 */
import * as THREE from 'three';
import { creerFlammes } from '../../engine/effets.js';
import { particulesFlottantes } from '../../engine/decor.js';
import { filtrerDecor } from '../../engine/textures.js';
import { coffre, objetsDecor } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { lacryma } from './interieursHargeon.js';
import { calqueSentier, creerSentier } from './sentier.js';

const { creerEffaceur, texturePixel, textureSol, plat, ombres, hasardGraine, image, panneau, herbeHaute, avancerTemps } = briques;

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

/** Sapin en pixel art : des étages de branches en dents, éclairés d'en haut à gauche. */
function textureSapin() {
  const hasard = hasardGraine(77);
  const tex = texturePixel(128, 208, (ctx) => {
    ctx.fillStyle = '#3a2416';
    ctx.fillRect(57, 180, 15, 28);
    ctx.fillStyle = '#6b4526';
    ctx.fillRect(59, 180, 7, 28);
    ctx.fillStyle = '#8a5c34';
    ctx.fillRect(60, 182, 2, 26);
    const verts = ['#1c4a34', '#2a6640', '#3a8248', '#549e50', '#7cbc5c'];
    const etages = 7;
    // Du bas vers le haut : chaque étage recouvre le bord de celui d'en dessous.
    for (let e = 0; e < etages; e++) {
      const bas = 190 - e * 25;
      const haut = Math.max(2, bas - 52);
      const large = 60 - e * 7.4;
      for (let x = -Math.ceil(large); x <= large; x++) {
        // Bout des branches : des dents irrégulières.
        const dent = ((x + 200 + e * 5) % 11) - 5;
        const bord = bas - Math.abs(dent) * 1.6 - (Math.abs(x) / large) * 5;
        for (let y = haut; y < bord; y++) {
          const demi = ((y - haut) / (bas - haut)) * large;
          if (Math.abs(x) > demi) continue;
          const contour = y > bord - 3 || Math.abs(x) > demi - 1.5;
          const lumiere = 2.3 - (x / large) * 1.3 - ((y - haut) / (bas - haut)) * 0.9 + (dent < 0 ? 0.5 : -0.3) + hasard() * 1.1;
          ctx.fillStyle = contour ? verts[0] : verts[Math.max(1, Math.min(4, Math.round(lumiere)))];
          ctx.fillRect(64 + x, Math.round(y), 1, 1);
        }
      }
    }
  });
  filtrerDecor(tex);
  return tex;
}

/** Petite texture mouchetée (pierre, écorce, toile) ; `rayures` : bandes verticales. */
function matiere(couleurs, graine, { rayures = 0, coutures } = {}) {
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

/** Tente en toile : deux pans, un fond, et une entrée sombre côté sud. */
function tente(couleurs, graine) {
  const [l, h, p] = [3.6, 2.5, 3.2];
  const g = new THREE.Group();
  const toile = matiere(couleurs, graine, { rayures: 12, coutures: '#4a3020' });
  const pente = Math.hypot(l / 2, h);
  for (const s of [-1, 1]) {
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(p, pente), toile);
    pan.rotation.order = 'YXZ';
    pan.rotation.set(-Math.atan2(l / 2, h), (s * Math.PI) / 2, 0);
    pan.position.set((s * l) / 4, h / 2, 0);
    g.add(pan);
  }
  const triangle = (demi, haut, mat, z) => {
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute([-demi, 0, 0, demi, 0, 0, 0, haut, 0], 3));
    f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    f.computeVertexNormals();
    const m = new THREE.Mesh(f, mat);
    m.position.z = z;
    g.add(m);
  };
  triangle(l / 2, h, toile, -p / 2);
  triangle(l / 2 - 0.05, h - 0.05, toile, p / 2 - 0.1);
  triangle(0.75, 1.85, new THREE.MeshLambertMaterial({ color: '#1c1410', side: THREE.DoubleSide }), p / 2 - 0.07);
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h + 0.4, 6), plat('#5a3a22'));
  mat.position.set(0, (h + 0.4) / 2, p / 2 + 0.02);
  g.add(mat);
  return ombres(g);
}

function rocher(taille, mat) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), mat);
  m.scale.set(taille * 1.15, taille * 0.75, taille);
  m.rotation.y = taille * 7;
  m.position.y = 0.28 * taille;
  return ombres(m);
}

function souche(ecorce, coupe) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.55, 10), [ecorce, coupe, coupe]);
  m.position.y = 0.275;
  return ombres(m);
}

/** Dessus d'une souche : les cernes du bois. */
function matCernes() {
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

/**
 * `zone` : 'foret' (la lisière) ou 'foret_fond'.
 * @returns {{ carte, coffres: Record<id, objet>, lacryma?, mettreAJour(dt, joueur, camera) }}
 */
export function construireForet(scene, { textures = {}, zone = 'foret' }) {
  const { sentier, detours, camp, sombre, souches, rochers } = PLANS[zone];
  const { points, coffres: places, distance: distanceSentier, hors: horsSentier } = PLANS_FORET[zone];
  const tx = { ...textures };
  tx.sapin ??= textureSapin();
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

  const carte = { zones: [], obstacles: [], libre: (x, z) => horsSentier(x, z) < 0 && z < points.sortie + 1.5 && z > BORNES.z1 };
  const effaceur = creerEffaceur();
  const poser = (objet, x, z, r) => {
    objet.position.x = x;
    objet.position.z = z;
    scene.add(objet);
    if (r) carte.obstacles.push({ x, z, r });
    return objet;
  };

  // Sols : l'herbe partout, le sentier par-dessus.
  const herbe = image('sol_herbe') ?? textureSol('herbe', 64, 5);
  herbe.repeat.set(140 / 4, 160 / 4);
  const pre = new THREE.Mesh(new THREE.PlaneGeometry(140, 160), new THREE.MeshLambertMaterial({ map: herbe, color: sombre ? '#93b49a' : '#c4dcb4' }));
  pre.rotation.x = -Math.PI / 2;
  pre.position.z = -10;
  pre.receiveShadow = true;
  scene.add(pre, calqueSentier({ x1: -24, z1: points.passage ? -84 : -54, x2: 24, z2: 48 }, {
    // Le camp est piétiné : la terre y fait un grand rond.
    dedans: (x, z) => Math.min(distanceSentier(x, z) - 1.35, camp ? Math.hypot(x, z + 43) - 5.8 : Infinity),
    couleurs: [[122, 92, 60], [134, 102, 68], [146, 114, 78], [108, 80, 52]],
    bord: [84, 78, 44],
  }));

  const ecorce = matiere(['#6b4526', '#5a3a22', '#7c5230'], 3);
  const cernes = matCernes();
  const pierre = matiere(['#8a8d86', '#7a7d78', '#9a9d94'], 8);
  const mousse = matiere(['#7d8a70', '#6d7a62', '#8f9a80'], 9);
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
      poser(rocher(0.34, pierre), feu.x + Math.cos(a) * 0.8, feu.z + Math.sin(a) * 0.8);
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
    flammes.allumer(feu.x, feu.z, { taille: 0.62, duree: Infinity, hauteur: 0.25 });
    lueur = new THREE.PointLight(0xff9a40, 14, 11, 1.6);
    lueur.position.set(feu.x, 1.5, feu.z + 0.3);
    scene.add(lueur);
    // Des souches pour s'asseoir, et le butin volé aux marchands.
    for (const [x, z] of [[-2.4, -43.6], [2.5, -43.9]]) poser(souche(ecorce, cernes), x, z, 0.5);
    for (const [x, z, t] of [[-6.6, -42.6, 1.1], [-7, -41.2, 0.85], [6.7, -42.4, 1.05]]) poser(caisse(t), x, z, t * 0.72);
    for (const [x, z] of [[6.9, -40.8], [-6.1, -39.6]]) poser(tonneau(), x, z, 0.55);
  }

  // Souches et rochers le long du sentier.
  for (const [x, z] of souches) poser(souche(ecorce, cernes), x, z, 0.5);
  for (const [x, z, t] of rochers) poser(rocher(t, mousse), x, z, t * 0.62);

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
  const planter = (nom, largeur, x, z, teinte) => {
    // Un seul modèle par image et par teinte : ses copies partagent forme et matière.
    const m = (modeles[`${nom}${teinte}`] ??= (() => {
      const p = panneau(nom, largeur, { balance: largeur * 0.015 });
      p?.material.color.set(teinte);
      return p;
    })());
    if (!m) return null;
    const copie = m.clone();
    copie.scale.setScalar(0.85 + hasard() * 0.35);
    return poser(copie, x, z);
  };
  for (let gz = -56; gz < 46; gz += 1.7) {
    for (let gx = -27; gx < 27; gx += 1.7) {
      const x = gx + (hasard() - 0.5) * 0.9;
      const z = gz + (hasard() - 0.5) * 0.9;
      const d = horsSentier(x, z);
      if (d < 0.45 || d > 1.7) continue;
      if (hasard() < 0.13) poser(rocher(0.9 + hasard() * 0.5, mousse), x, z);
      else planter(buissons[Math.floor(hasard() * 4)], 1.7, x, z, sombre ? '#aac8ba' : '#dcecd0');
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
      const tirage = hasard();
      const nom = tirage < 0.62 ? 'sapin' : tirage < 0.92 || d > 6 ? 'arbre_porte_sud' : 'saule_pleureur';
      // Au sud du sentier, un arbre peut cacher le joueur : il s'efface (il lui faut sa propre matière).
      let devant = false;
      for (let k = 1; k <= 7 && !devant; k++) devant = [-2, 0, 2].some((dx) => horsSentier(x + dx, z - k) < 0);
      if (devant) {
        const a = planter(nom, LARGEURS[nom], x, z, TEINTES[Math.floor(hasard() * 3)]);
        if (a) effaceur.ajouter([a], { x1: x - 1.1, x2: x + 1.1, z1: z, z2: z, hauteur: 6 });
      } else lointains[nom].push([x, z]);
    }
  }
  // Les autres arbres, dessinés en une seule fois par image.
  const m4 = new THREE.Matrix4();
  const couleur = new THREE.Color();
  for (const [nom, places] of Object.entries(lointains)) {
    const modele = panneau(nom, LARGEURS[nom]);
    if (!modele || !places.length) continue;
    const foule = new THREE.InstancedMesh(modele.geometry, modele.material, places.length);
    places.forEach(([x, z], i) => {
      const e = 0.9 + hasard() * 0.4;
      // Pas de miroir (échelle négative) : la face éclairée passerait derrière et l'arbre serait tout noir.
      m4.makeScale(e, e, e).setPosition(x, 0, z);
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
  scene.add(herbeHaute({ zone: { x1: -26, z1: -54, x2: 26, z2: 44 }, exclure, densite: 2, taille: 0.5 }));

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
