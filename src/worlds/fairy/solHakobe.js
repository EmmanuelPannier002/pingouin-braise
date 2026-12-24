/**
 * Sols de combat du mont Hakobe, en relief : dalles de roche fendues et plaques de glace dans la grotte,
 * congères sculptées par le vent dans la montagne.
 *
 * Chaque sol est décrit par une carte de hauteurs. Elle sert deux fois : la lumière et les ombres peintes au sol en
 * pixel art sont calculées d'après elle (le relief se lit même là où l'on marche), et le sol monte vraiment là où
 * personne ne se bat (bords et premier plan). Sous les combattants il reste à y = 0 : leurs pieds ne s'enfoncent pas.
 * Le tirage a une graine fixe : le décor est le même à chaque combat et chez les deux joueurs.
 */
import * as THREE from 'three';
import { choisirPondere, creerHasard } from '../../combat/hasard.js';
import { placesDeCombat } from '../../engine/sceneCombat.js';
import { PX, PX_PROFONDEUR, cerner, creerBruit, planterObjets, texture, toile } from './solCombat.js';

const LARGEUR = 48; // plus large que le tableau : rien ne manque sur un écran très large
const Z0 = -6; // au pied du tableau
const Z1 = 8;
const PAS = 1 / 16; // un « pixel » du sol, en unités

const limiter = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const doux = (a, b, v) => {
  const t = limiter((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Là où l'on se bat (0) et autour (1) : le sol ne se soulève que hors de la zone de combat. */
export function autourDuCombat(x, z) {
  return Math.max(doux(6.9, 9, Math.abs(x)) * doux(-5.8, -4, z), doux(3.1, 4.6, z));
}

/** Dalles irrégulières : { bord : distance à la fente la plus proche, n : numéro de la dalle entre 0 et 1 }. */
function creerDalles(hasard, bruit, taille) {
  const n = 64;
  const germes = Array.from({ length: n * n }, () => [hasard(), hasard(), hasard()]);
  return (x, z) => {
    const u = (x + (bruit(x * 0.9, z * 0.9) - 0.5) * 1.1) / taille + 32;
    const v = (z + (bruit(x * 0.9 + 40, z * 0.9 + 7) - 0.5) * 0.9) / (taille * 0.8) + 32;
    let [d1, d2, numero] = [9, 9, 0];
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
        const g = germes[(j & 63) * n + (i & 63)];
        const d = Math.hypot(i + g[0] - u, j + g[1] - v);
        if (d < d1) [d2, d1, numero] = [d1, d, g[2]];
        else if (d < d2) d2 = d;
      }
    }
    return { bord: (d2 - d1) * taille, n: numero };
  };
}

/**
 * Peint et modèle un sol. `lire(x, z)` renvoie { h : hauteur, ton : clarté de base (0 à 1), tons : palette du plus
 * sombre au plus clair, force? : contraste du relief }.
 */
export function modeler({ hasard, bruit, lire, teinte, objets, ombre }) {
  const l = LARGEUR / PAS;
  const p = (Z1 - Z0) / PAS;
  const points = new Array(l * p);
  for (let j = 0; j < p; j++) for (let i = 0; i < l; i++) points[j * l + i] = lire((i + 0.5) * PAS - LARGEUR / 2, Z0 + (j + 0.5) * PAS);
  const h = (i, j) => points[limiter(j, 0, p - 1) * l + limiter(i, 0, l - 1)].h;

  const { c, point } = toile(LARGEUR * PX, (Z1 - Z0) * PX_PROFONDEUR);
  for (let j = 0; j < p; j++) {
    const z = Z0 + (j + 0.5) * PAS;
    for (let i = 0; i < l; i++) {
      // Le bord du fond se défait par plaques dans le sol peint du tableau.
      if (z < -4.4 && doux(-5.9, -4.4, z) < bruit(i * 0.09 + 3, j * 0.16) * 0.8 + hasard() * 0.15) continue;
      const { ton, tons, force = 1 } = points[j * l + i];
      // Lumière du fond à gauche, comme dans les tableaux : les faces tournées vers nous sont dans l'ombre.
      const pente = ((h(i + 1, j) - h(i - 1, j)) * 0.62 + (h(i, j + 1) - h(i, j - 1)) * 0.5) / (2 * PAS);
      let clarte = ton + limiter(pente * force, -0.5, 0.42);
      for (let k = 1; k <= 7; k++) {
        if (h(i - k, j - Math.round(k * 0.6)) > h(i, j) + k * 0.05) {
          clarte -= 0.2;
          break;
        }
      }
      clarte += (hasard() - 0.5) * 0.09;
      point(i * 2, j, tons[limiter(Math.floor(clarte * tons.length), 0, tons.length - 1)], 2);
    }
  }
  // Ombre au pied de chaque petit objet, pour qu'il ne flotte pas.
  for (const o of objets) {
    const [i, j] = [(o.x + LARGEUR / 2) * PX, (o.z - Z0) * PX_PROFONDEUR];
    const w = Math.round(o.dessin.pied * PX);
    point(i - w / 2, j - 1, ombre, w + 3, 2);
    point(i - w / 2 + 2, j + 1, ombre, w + 5);
  }

  const geo = new THREE.PlaneGeometry(LARGEUR, Z1 - Z0, LARGEUR * 5, (Z1 - Z0) * 6);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, (Z0 + Z1) / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, lire.hauteurSol(pos.getX(k), pos.getZ(k)));
  const carte = texture(c);
  const sol = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: carte, color: teinte, alphaTest: 0.5, alphaToCoverage: true, fog: false }));
  sol.position.y = 0.012; // au-dessus du sol du tableau et de ses ombres, sous l'ombre ronde des personnages (0,02)
  const ombres = new THREE.Mesh(geo, new THREE.ShadowMaterial({ color: 0x1a2850, opacity: 0.35 }));
  ombres.position.y = 0.016;
  ombres.receiveShadow = true;
  const groupe = new THREE.Group();
  groupe.add(sol, ombres);
  return groupe;
}

/**
 * Un objet de cette hauteur cacherait-il un combattant ? Vu d'en haut, plus il est grand, plus il cache loin derrière
 * lui ; et un combattant tombé à terre est bas et large.
 */
export function cacheQuelquUn(x, z, hauteur, places) {
  return places.some(([px, pz]) => Math.abs(x - px) < 1.6 && z > pz - 0.35 && z < pz + 0.3 + hauteur * 3);
}

/** Sème les petits objets : surtout autour, peu au milieu, jamais devant un combattant. */
export function semerAutour(hasard, dessins, nombre, places = placesDeCombat()) {
  const objets = [];
  const poids = (milieu) => Object.fromEntries(Object.entries(dessins).map(([nom, d]) => [nom, !milieu || d.partout ? d.poids : 0]));
  const [autour, dedans] = [poids(false), poids(true)];
  for (let essai = 0; essai < 1200 && objets.length < nombre; essai++) {
    const x = (hasard() - 0.5) * 24;
    const z = -4.6 + hasard() * 10.2;
    const milieu = autourDuCombat(x, z) < 0.35;
    if (milieu && hasard() > 0.2) continue;
    if (objets.some((o) => Math.hypot(o.x - x, (o.z - z) * 1.3) < 1.05)) continue;
    const choix = dessins[choisirPondere(hasard, milieu ? dedans : autour)];
    if (cacheQuelquUn(x, z, choix.image.height / PX, places)) continue;
    objets.push({ x, z, dessin: choix, miroir: false });
  }
  return objets;
}

// ---------- Petites images debout ----------

/** Aiguilles de glace ou de cristal : `pics` [x, demi-largeur, hauteur, penché], du fond vers l'avant. */
function aiguilles(l, h, pics, tons) {
  const t = toile(l, h);
  for (const [cx, demi, haut, penche = 0] of pics) {
    for (let y = 0; y < haut; y++) {
      const v = y / haut;
      const w = demi * Math.min(1, (1 - v) * 1.7);
      const x0 = cx + penche * v;
      for (let x = Math.round(x0 - w); x <= Math.round(x0 + w); x++) {
        const cote = (x - x0) / Math.max(w, 1);
        t.point(x, h - 1 - y, tons[limiter((cote < -0.35 ? 3 : cote < 0.25 ? 2 : 1) + (v > 0.78 ? 1 : 0) - (v < 0.12 ? 1 : 0), 0, tons.length - 1)]);
      }
    }
  }
  return t;
}

/**
 * Pierres taillées à facettes : `liste` [x, demi-largeur, hauteur], la lumière en haut à gauche. `calotte` : part de la
 * hauteur couverte de neige ou de givre, plus épaisse au milieu et qui coule entre les arêtes.
 */
function pierres(hasard, l, h, liste, roche, neige, calotte) {
  const t = toile(l, h);
  for (const [cx, demi, haut] of liste) {
    // Contour : une ligne brisée, jamais un arrondi (une pierre ronde et plate ressemble à une stèle).
    const profil = [[-1, 0], [-0.8, 0.42 + hasard() * 0.15], [-0.62, 0.5 + hasard() * 0.1], [-0.3 + hasard() * 0.15, 1], [0.15 + hasard() * 0.1, 0.9], [0.35, 0.6 + hasard() * 0.1], [0.78, 0.45 + hasard() * 0.1], [1, 0]]; // prettier-ignore
    const sommet = (u) => {
      const k = Math.max(1, profil.findIndex((q) => q[0] >= u));
      const [[u1, v1], [u2, v2]] = [profil[k - 1], profil[k]];
      return v1 + ((v2 - v1) * (u - u1)) / (u2 - u1);
    };
    const facettes = Array.from({ length: 8 }, (_, k) => [-0.85 + (k % 4) * 0.55 + (hasard() - 0.5) * 0.3, (k < 4 ? 0.18 : 0.62) + (hasard() - 0.5) * 0.25]);
    const facette = (u, v) => facettes.reduce((m, f) => (Math.hypot(f[0] - u, (f[1] - v) * 1.2) < Math.hypot(m[0] - u, (m[1] - v) * 1.2) ? f : m));
    for (let x = -demi; x <= demi; x++) {
      const u = x / demi;
      const s = sommet(u);
      const coule = calotte * (0.75 + 0.5 * Math.sin(u * 7 + cx) ** 2) * (1 - Math.abs(u) * 0.45);
      for (let y = 0; y < s * haut; y++) {
        const v = y / haut;
        const f = facette(u, v);
        const arete = facette(u - 1.2 / demi, v + 1.2 / haut) !== f; // liseré clair sur l'arête exposée
        const clarte = 1.5 - f[0] * 1.5 + (f[1] - 0.4) * 1.8 + (arete ? 0.9 : 0) - (v < 0.1 ? 0.8 : 0);
        const enNeige = v > s - coule;
        const ton = enNeige ? neige[v < s - coule + 1.2 / haut || u > 0.55 ? 0 : u > 0.1 ? 1 : 2] : roche[limiter(Math.round(clarte), 0, roche.length - 1)];
        t.point(cx + x, h - 1 - y, ton);
      }
    }
  }
  return t;
}

/** Petit tas de neige au pied d'un objet : il sort de la neige au lieu d'être posé dessus, coupé net. */
function enneiger(d, haut) {
  const { width: l, height: h } = d.image;
  const ctx = d.image.getContext('2d');
  for (let x = 1; x < l - 1; x++) {
    const n = Math.round(haut * Math.sin((x / l) * Math.PI) ** 0.5 * (0.7 + 0.3 * Math.sin(x * 0.8)));
    for (let y = 0; y < n; y++) {
      ctx.fillStyle = y === n - 1 ? NEIGE[6] : y === 0 ? NEIGE[3] : NEIGE[5];
      ctx.fillRect(x, h - 1 - y, 1, 1);
    }
  }
  return d;
}

const dessin = (t, contour, poids, pied, partout = false) => ({ image: contour ? cerner(t, contour) : t.c, poids, pied, partout });

/** Quelques galets gris, pour une berge. */
export const cailloutis = (hasard) => dessin(pierres(hasard, 27, 12, [[9, 7, 10], [21, 5, 6]], ['#4a4a44', '#66655c', '#838177', '#a3a093', '#c0bcac'], ['#5c7a3a', '#74924a', '#90ad5c'], 0.2), '#26261f', 3, 0.7, true);

// ---------- La grotte ----------

const ROCHE = ['#1f2c48', '#2f4060', '#3f5676', '#4c6384', '#5b7496', '#6a85a7', '#7b9dbe', '#a3c3da'];
const GLACE = ['#22507f', '#2f6ea6', '#4a8fc4', '#63abd8', '#7cc4ea', '#a4def6', '#dcf6ff'];
const CRISTAL = ['#0e6f93', '#12a3c4', '#22d3ea', '#7df0fb', '#e2fdff'];

/** Relief de la grotte : { h, ton, tons, force } en un point. */
export function reliefGrotte(graine = 23) {
  const hasard = creerHasard(graine);
  const bruit = creerBruit(hasard);
  const dalles = creerDalles(hasard, bruit, 1.7);
  const talus = (x, z) => autourDuCombat(x, z) * (0.1 + bruit(x * 0.55 + 20, z * 0.6) * 0.42);
  const lire = (x, z) => {
    const { bord, n } = dalles(x, z);
    const gele = n > 0.83;
    const arete = doux(0.02, gele ? 0.1 : 0.17, bord);
    const grain = bruit(x * 2.6, z * 3.4);
    const h = talus(x, z) + (gele ? -0.05 : n * 0.12) + arete * 0.11 + (gele ? 0 : (grain - 0.5) * 0.09);
    if (bord < 0.035) return { h, ton: 0.12, tons: ROCHE, force: 0.3 };
    // Glace : lisse, avec des reflets en biais.
    if (gele) return { h, ton: 0.44 + ((x * 1.1 + z * 0.8 + bruit(x, z) * 0.5 + 40) % 1.15 < 0.2 ? 0.34 : 0) + (grain - 0.5) * 0.12, tons: GLACE, force: 0.7 };
    return { h, ton: 0.42 + n * 0.17 + (bruit(x * 1.1 + 9, z * 2.2) - 0.5) * 0.26, tons: ROCHE, force: 0.75 };
  };
  lire.hauteurSol = talus;
  return { hasard, bruit, lire };
}

export function solGrotte() {
  const { hasard, bruit, lire } = reliefGrotte();
  const CONTOUR = '#101a30';
  const givre = ['#6fa9cf', '#a4d3ea', '#d4f1fc'];
  const roche = ['#1f2c48', '#31435f', '#4a6384', '#6785a7', '#8fb0cc'];
  const dessins = {
    stalagmites: dessin(aiguilles(30, 38, [[21, 5, 24, 1], [8, 4, 18, -1], [14, 6, 35]], GLACE.slice(1)), CONTOUR, 2, 0.8),
    pointes: dessin(aiguilles(22, 17, [[16, 3, 11, 1], [5, 3, 9], [10, 4, 15]], GLACE.slice(1)), CONTOUR, 3, 0.6, true),
    cristaux: dessin(aiguilles(30, 27, [[6, 3, 15, -4], [24, 3, 16, 4], [11, 4, 21, -2], [18, 5, 25, 2]], CRISTAL), CONTOUR, 1.6, 0.7),
    rocher: dessin(pierres(hasard, 44, 23, [[16, 14, 21], [35, 7, 10]], roche, givre, 0.16), CONTOUR, 2.4, 1.15),
    cailloux: dessin(pierres(hasard, 25, 11, [[8, 6, 9], [19, 4, 6]], roche, givre, 0.16), CONTOUR, 3, 0.65, true),
  }; // prettier-ignore
  const objets = semerAutour(hasard, dessins, 34);
  objets.forEach((o) => (o.y = lire.hauteurSol(o.x, o.z)));
  const groupe = modeler({ hasard, bruit, lire, teinte: '#ffffff', objets, ombre: 'rgba(14, 22, 44, 0.5)' });
  groupe.add(planterObjets(dessins, objets, THREE.MeshBasicMaterial));
  return groupe;
}

// ---------- La montagne ----------

const NEIGE = ['#7d9cc6', '#94b1d6', '#abc6e6', '#c2d8f1', '#d6e6f9', '#e8f4ff', '#f8fcff'];

/** Relief de la montagne : des vagues de neige couchées par le vent, abruptes du côté abrité. */
export function reliefNeige(graine = 31) {
  const hasard = creerHasard(graine);
  const bruit = creerBruit(hasard);
  const congere = (x, z) => autourDuCombat(x, z) * (0.08 + bruit(x * 0.4 + 11, z * 0.55) * 0.5);
  const lire = (x, z) => {
    const phase = (z * 0.72 + x * 0.14 + (bruit(x * 0.42, z * 0.5) - 0.5) * 3.4 + 50) % 1;
    const vague = phase < 0.72 ? phase / 0.72 : (1 - phase) / 0.28; // montée douce, chute raide
    const ampleur = doux(0.25, 0.6, bruit(x * 0.5 + 25, z * 0.8 + 3));
    const h = congere(x, z) + vague * vague * 0.32 * ampleur + bruit(x * 1.6, z * 2) * 0.07;
    return { h, ton: 0.74 + (bruit(x * 0.7 + 60, z * 1.6) - 0.5) * 0.16, tons: NEIGE, force: 0.8 };
  };
  lire.hauteurSol = congere;
  return { hasard, bruit, lire };
}

/** `teinte` : la même que celle du tableau enneigé, pour que les deux neiges soient de la même couleur. */
export function solNeige({ teinte }) {
  const { hasard, bruit, lire } = reliefNeige();
  const CONTOUR = '#2b3c5c';
  const roche = ['#2b3c5c', '#3f5576', '#577295', '#7391b6', '#93afd0'];
  const neige = ['#a3bfe2', '#d0e2f6', '#f1f8ff'];
  const dessins = {
    rocher: enneiger(dessin(pierres(hasard, 48, 27, [[18, 16, 25], [38, 8, 12]], roche, neige, 0.34), CONTOUR, 2.2, 1.25), 5),
    pierre: enneiger(dessin(pierres(hasard, 23, 14, [[11, 9, 12]], roche, neige, 0.36), CONTOUR, 3, 0.65, true), 3),
    cailloux: enneiger(dessin(pierres(hasard, 27, 11, [[8, 6, 9], [20, 5, 6]], roche, neige, 0.36), CONTOUR, 2.5, 0.7, true), 3),
    glace: enneiger(dessin(aiguilles(22, 18, [[16, 3, 11, 2], [5, 3, 10, -1], [10, 4, 16]], GLACE.slice(1)), CONTOUR, 1.6, 0.6), 3),
  }; // prettier-ignore
  const objets = semerAutour(hasard, dessins, 30);
  objets.forEach((o) => (o.y = lire.hauteurSol(o.x, o.z)));
  const groupe = modeler({ hasard, bruit, lire, teinte, objets, ombre: 'rgba(70, 100, 150, 0.3)' });
  groupe.add(planterObjets(dessins, objets, THREE.MeshBasicMaterial, teinte));
  return groupe;
}
