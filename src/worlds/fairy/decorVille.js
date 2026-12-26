/**
 * Décor de la ville de la guilde (design original) : une petite ville au bord d'un canal.
 *
 * Plan (x vers la droite/l'est, z vers la caméra/le sud) :
 *  - au nord, en haut de la colline, la guilde et son parvis (z ≈ -52 à -29) ;
 *  - la Grand-Rue descend vers la place de la fontaine (z ≈ 0), bordée de maisons à colombages ;
 *  - à l'ouest de la place, la rue du marché et ses étals ; à l'est, la cathédrale et son parvis ;
 *  - le canal traverse la ville d'ouest en est (z ≈ 14 à 19), avec deux ponts bombés et des barques qui passent dessous ;
 *  - au sud du canal : la gare à l'ouest, un parc à l'est, et la porte de la ville (vers le hub).
 *
 * Les textes (noms des lieux, bannière) viennent de content/fairy/, pas d'ici.
 */
import * as THREE from 'three';
import { creerVolee } from '../../engine/volee.js';
import { arbre, boite, particulesFlottantes, textureSol } from '../../engine/decor.js';
import { repeter, calerAuMonde, filtrerDecor } from '../../engine/textures.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { creerLisiere } from './lisiere.js';
import { barqueEnVolume } from './navires.js';
import { decouper } from './alentours.js';
import { alentoursMagnolia, SOLS_MAGNOLIA, VARIANTE } from './quartiersAlentour.js';
import { construirePont } from './pontBombe.js';
import { construireFacade, declarerPlan, ecaillerMur, facadeEnRelief, HAUT_STORE, oculus } from './facadesVille.js';
import { volumeImage } from './decorCarte.js';
import { enRelief } from './relief.js';
import { porteMagnolia, toitTourGuilde } from './toursMagnolia.js';
import { etalEnVolume, formeVegetal, lampadaire, ombreDouce, piedArbre } from './volumesVille.js';
import { hauteurSolVille, PONT, PONTS_X } from './profilPont.js';
import { facadeGuilde, hauteurMarches, MARCHES, U as PIXEL_GUILDE } from './reliefGuilde.js';

/**
 * Textures en images (assets/textures/fairy/, faites avec ChatGPT) quand elles existent :
 * sol_paves, sol_herbe, eau_canal, bord_canal, toit_tuiles_orange, toit_ardoise,
 * facade_maison_a/b/c, facade_guilde, facade_cathedrale, facade_gare.
 * Sans elles, le décor garde ses textures dessinées en code.
 */
let T = {};
const image = (nom, rx = 1, ry = 1) => repeter(T, nom, rx, ry);

/** Points importants, utilisés par la scène. */
export const POINTS_VILLE = {
  porteGuilde: { x: 0, z: -42 },
  devantGuilde: [0, -40.2],
  debut: [-0.8, -36.6], // début d'une nouvelle partie : face à la guilde
  porteVille: 36.2, // au-delà de ce z, on quitte la ville
  arriveePorte: [0, 34.5],
  devantAuberge: [-2.2, -20], // reprise de la partie, game over : devant l'aubergiste
  fontaine: { x: 0, z: 0 },
  chapelle: { x: 27, z: 4.4 }, // devant la porte de la cathédrale
  gare: { x: -17, z: 26.2 },
  equipement: { x: 12.8, z: -8.6 }, // devant la porte du magasin d'équipement
  appartement: { x: -10, z: -8.6 }, // devant la maison rose, où Lucy emménage après le mont Hakobe
};

export const BORNES_VILLE = { x1: -31, x2: 31, z1: -43, z2: 37 };

/** Zones où l'on peut marcher (elles se chevauchent pour que l'on passe de l'une à l'autre). */
export const ZONES_VILLE = [
  { x1: -13, z1: -43, x2: 13, z2: -29 }, // parvis de la guilde
  { x1: -4.5, z1: -30, x2: 4.5, z2: 11 }, // Grand-Rue
  { x1: -17, z1: -9, x2: 18.6, z2: 9 }, // place de la fontaine
  { x1: -31, z1: -7, x2: -16, z2: 7 }, // rue du marché
  { x1: -31, z1: 9.5, x2: 31, z2: 14 }, // quai nord
  { x1: -2.2, z1: 13, x2: 2.2, z2: 20 }, // pont principal
  { x1: -22.2, z1: 13, x2: -17.8, z2: 20 }, // pont de l'ouest
  { x1: -31, z1: 19, x2: 31, z2: 23.5 }, // quai sud
  { x1: -4.5, z1: 22.5, x2: 4.5, z2: 37 }, // rue de la porte
  { x1: 7, z1: 22.5, x2: 30, z2: 32 }, // parc
  { x1: -25, z1: 22.5, x2: -7, z2: 27 }, // parvis de la gare
  { x1: 18, z1: 3.4, x2: 32, z2: 10 }, // parvis de la cathédrale
];

const CANAL = { z1: 14, z2: 19 };
const PIXELS = 16; // pixels de texture par unité

function hasardGraine(graine) {
  let s = graine;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function texturePixel(largeur, hauteur, dessin) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(largeur));
  c.height = Math.max(1, Math.round(hauteur));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  dessin(ctx, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  filtrerDecor(tex, { grosPixels: true });
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * L'enseigne d'un commerce, en relief : `enseigne_nom_<id>.png`, dessinée par outils/dessiner_enseignes.py (64 pixels par unité).
 * Posée sur l'origine (le bas de l'enseigne), son dos en z = 0 : la placer au-dessus des stores, voir `HAUT_STORE` ; `largeurMax` la réduit sur une petite maison.
 */
function enseigneEnVolume(id, largeurMax = Infinity) {
  const map = T[`enseigne_nom_${id}`];
  const g = new THREE.Group();
  if (!map?.image) return g;
  const { width } = map.image;
  const largeur = Math.min(largeurMax, width / 64);
  const planche = enRelief(filtrerDecor(map, { grosPixels: true }), { largeur, profondeur: 0.16, bosses: 0.05, eclat: 0.18 });
  g.add(planche);
  return g;
}

/** Un morceau d'une image du décor, en texture à part (motif répétable). */
const morceaux = new Map();
function morceauImage(nom, [x, y, l, h]) {
  const cle = `${nom}|${x}|${y}|${l}|${h}`;
  if (!morceaux.has(cle)) {
    const toile = document.createElement('canvas');
    toile.width = l;
    toile.height = h;
    toile.getContext('2d').drawImage(T[nom].image, x, y, l, h, 0, 0, l, h);
    morceaux.set(cle, textureToile(toile));
  }
  return morceaux.get(cle);
}

/** Goutte d'eau : un disque à bord doux (un point sans image serait un carré blanc). */
function textureGoutte() {
  const t = document.createElement('canvas');
  t.width = t.height = 32;
  const ctx = t.getContext('2d');
  const degrade = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  degrade.addColorStop(0, '#ffffff');
  degrade.addColorStop(0.45, '#ffffff');
  degrade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(t);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const plat = (couleur) => new THREE.MeshLambertMaterial({ color: couleur, flatShading: true });

const FACADES_MAISONS = ['facade_maison_a', 'facade_maison_b', 'facade_maison_c'];

// Temps partagé par les matériaux animés (feuillages qui se balancent, eau de la fontaine).
const temps = { value: 0 };

/**
 * Panneau en image (arbre, buisson, étal, fontaine, façade…) debout face à la caméra, posé par le bas.
 * Renvoie null si l'image n'existe pas (le décor garde alors sa version en volumes).
 *  - balance : amplitude (en unités) du balancement du haut de l'image, comme sous le vent ;
 *  - eau : les pixels bleus (l'eau) ondulent et scintillent.
 */
function panneau(nom, largeur, { balance = 0, eau = false, ombre = true } = {}) {
  const tex = T[nom];
  if (!tex) return null;
  const hauteur = (largeur * tex.image.height) / tex.image.width;
  const geo = new THREE.PlaneGeometry(largeur, hauteur);
  geo.translate(0, hauteur / 2, 0);
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  if (balance || eau) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTemps = temps;
      shader.uniforms.uBalance = { value: balance };
      shader.uniforms.uHauteur = { value: hauteur };
      const entete = 'uniform float uTemps;\nuniform float uBalance;\nuniform float uHauteur;\n';
      shader.vertexShader = entete + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Le pied reste fixe, le haut se balance ; chaque arbre a son propre rythme (selon sa place).
        float hBal = clamp(position.y / uHauteur, 0.0, 1.0);
        float phase = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.21;
        transformed.x += (sin(uTemps * 1.3 + phase) + 0.3 * sin(uTemps * 3.1 + phase * 2.0)) * uBalance * hBal * hBal;`,
      );
      if (eau) {
        shader.fragmentShader = entete + shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            vec3 c = diffuseColor.rgb;
            // Passage progressif entre l'eau et la pierre : un seuil net clignoterait au bord.
            float estEau = smoothstep(0.1, 0.22, c.b - c.r) * smoothstep(-0.08, 0.0, c.b - c.g);
            if (estEau > 0.0) {
              vec2 p = vMapUv;
              // Les jets (en haut) : des reflets qui descendent ; le bassin (en bas) : des rides.
              float chute = 0.5 + 0.5 * sin(p.y * 95.0 + uTemps * 9.0 + sin(p.x * 30.0) * 2.0);
              float ride = 0.5 + 0.5 * sin(p.x * 60.0 - uTemps * 2.2 + sin(p.y * 70.0 + uTemps * 1.7) * 2.5);
              float motif = mix(ride, chute, smoothstep(0.3, 0.42, p.y));
              diffuseColor.rgb += vec3(0.3, 0.42, 0.5) * pow(motif, 5.0) * estEau;
            }
          }`,
        );
      }
    };
    mat.customProgramCacheKey = () => `panneau-${balance ? 1 : 0}-${eau ? 1 : 0}`;
  }
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = ombre;
  return m;
}

const formesVegetaux = new Map();

/**
 * Arbre ou buisson en volume (bouquets bombés, tronc rond, racines tout autour) qui se balance, avec son ombre au sol.
 * `loin` : simple dessin bombé, trente fois plus léger, pour l'horizon. Renvoie null si l'image n'existe pas.
 */
function vegetal(nom, largeur, { balance = largeur * (nom.startsWith('buisson') ? 0.02 : 0.035), ombre = true, loin = false } = {}) {
  const m = panneau(nom, largeur, { balance });
  if (m && loin) {
    const { image: dessin } = T[nom];
    if (!formesVegetaux.has(nom)) formesVegetaux.set(nom, volumeImage(dessin, [0, 0, dessin.width, dessin.height], { grille: 14, epaisseur: 0.42, penche: 0.2, nuance: 0.4 }));
    m.geometry.dispose();
    m.geometry = formesVegetaux.get(nom).clone().scale(largeur, largeur, largeur);
    return m;
  }
  const forme = m && formeVegetal(nom, T[nom].image);
  if (!forme) return m;
  const cle = `${nom}|${largeur}`;
  if (!formesVegetaux.has(cle)) formesVegetaux.set(cle, forme.clone().scale(largeur, largeur, largeur));
  m.geometry.dispose();
  m.geometry = formesVegetaux.get(cle);
  m.material.vertexColors = true;
  if (ombre) {
    const pied = piedArbre(nom, largeur);
    const o = ombreDouce(largeur * 1.05, largeur * (pied ? 0.62 : 0.75), 0.5);
    o.position.x = largeur * 0.05;
    m.add(o);
  }
  return m;
}

/** Aiguilles d'horloge (à l'heure du joueur), posées sur une façade en image. */
function aiguilles(rayon) {
  const g = new THREE.Group();
  const matiere = new THREE.MeshBasicMaterial({ color: 0x2a2218 });
  const aiguille = (longueur, epaisseur) => {
    const geo = new THREE.PlaneGeometry(epaisseur, longueur);
    geo.translate(0, longueur / 2 - epaisseur / 2, 0);
    return new THREE.Mesh(geo, matiere);
  };
  const heures = aiguille(rayon * 0.55, rayon * 0.12);
  const minutes = aiguille(rayon * 0.8, rayon * 0.08);
  minutes.position.z = 0.005;
  g.add(heures, minutes);
  g.userData.mettreAJour = () => {
    const d = new Date();
    const m = d.getMinutes() + d.getSeconds() / 60;
    minutes.rotation.z = -(m / 60) * Math.PI * 2;
    heures.rotation.z = -(((d.getHours() % 12) + m / 60) / 12) * Math.PI * 2;
  };
  g.userData.mettreAJour();
  return g;
}

/** Ombre douce au sol sous le kiosque en image (l'image ne « flotte » plus). */
function ombreKiosque() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

function ombres(objet) {
  objet.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return objet;
}

// ---------------------------------------------------------------------------
// Façades
// ---------------------------------------------------------------------------

/**
 * Texture d'un mur : enduit, colombages éventuels, fenêtres à volets et jardinières.
 * @param {number} l largeur en unités, @param {number} h hauteur en unités
 */
function textureFacade(l, h, { mur, bois, volets, colombages, etages, porte, graine }) {
  const hasard = hasardGraine(graine);
  return texturePixel(l * PIXELS, h * PIXELS, (ctx, W, H) => {
    ctx.fillStyle = mur;
    ctx.fillRect(0, 0, W, H);
    // Grain de l'enduit.
    for (let i = 0; i < W * H * 0.04; i++) {
      ctx.fillStyle = hasard() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(Math.floor(hasard() * W), Math.floor(hasard() * H), 1 + Math.floor(hasard() * 2), 1);
    }
    // Soubassement en pierre.
    ctx.fillStyle = '#8d877c';
    ctx.fillRect(0, H - 10, W, 10);
    ctx.fillStyle = '#6f6a61';
    for (let x = 0; x < W; x += 8) ctx.fillRect(x + ((x / 8) % 2 ? 4 : 0), H - 10, 1, 10);
    ctx.fillRect(0, H - 10, W, 1);

    const hEtage = (H - 4) / etages;
    if (colombages) {
      ctx.fillStyle = bois;
      ctx.fillRect(0, 0, 3, H - 10);
      ctx.fillRect(W - 3, 0, 3, H - 10);
      for (let e = 1; e < etages; e++) ctx.fillRect(0, Math.round(H - 10 - e * hEtage + 6), W, 3);
      ctx.fillRect(0, 0, W, 3);
      // Croix de Saint-André entre les fenêtres, à l'étage.
      ctx.strokeStyle = bois;
      ctx.lineWidth = 2;
      for (let e = 1; e < etages; e++) {
        const y0 = Math.round(H - 10 - (e + 1) * hEtage + 9);
        const y1 = Math.round(H - 10 - e * hEtage + 6);
        for (let x = 0; x + 12 < W; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x + 3, y1);
          ctx.lineTo(x + 13, y0);
          ctx.moveTo(x + 13, y1);
          ctx.lineTo(x + 3, y0);
          ctx.stroke();
        }
      }
    }
    // Fenêtres : une toutes les 2 unités environ, à chaque étage.
    const nb = Math.max(1, Math.floor(l / 2));
    const pas = W / nb;
    for (let e = 0; e < etages; e++) {
      const yBas = H - 10 - e * hEtage;
      for (let i = 0; i < nb; i++) {
        const cx = Math.round(pas * (i + 0.5));
        if (e === 0 && porte && Math.abs(cx - W / 2) < pas * 0.6) continue;
        const fw = 12;
        const fh = Math.min(18, Math.round(hEtage * 0.55));
        const fx = cx - fw / 2;
        const fy = Math.round(yBas - hEtage * 0.5 - fh / 2) + 2;
        ctx.fillStyle = '#f4efe2';
        ctx.fillRect(fx - 1, fy - 1, fw + 2, fh + 2);
        ctx.fillStyle = '#3b4f6b';
        ctx.fillRect(fx, fy, fw, fh);
        ctx.fillStyle = '#7fa6c8';
        ctx.fillRect(fx + 1, fy + 1, 4, 4);
        ctx.fillStyle = '#f4efe2';
        ctx.fillRect(fx + fw / 2 - 0.5, fy, 1, fh);
        ctx.fillRect(fx, fy + fh / 2, fw, 1);
        // Volets.
        ctx.fillStyle = volets;
        ctx.fillRect(fx - 6, fy - 1, 5, fh + 2);
        ctx.fillRect(fx + fw + 1, fy - 1, 5, fh + 2);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let y = fy; y < fy + fh; y += 3) {
          ctx.fillRect(fx - 6, y, 5, 1);
          ctx.fillRect(fx + fw + 1, y, 5, 1);
        }
        // Jardinière fleurie une fois sur deux.
        if (hasard() < 0.55) {
          ctx.fillStyle = '#6b4226';
          ctx.fillRect(fx - 1, fy + fh + 1, fw + 2, 3);
          for (let k = 0; k < 7; k++) {
            ctx.fillStyle = ['#e85d75', '#f2d14b', '#f5f5f5', '#c86bd8', '#3f8a3a'][Math.floor(hasard() * 5)];
            ctx.fillRect(fx + Math.floor(hasard() * fw), fy + fh - 1, 2, 2);
          }
        }
      }
    }
  });
}

function textureToit(l, p, couleur, graine) {
  const hasard = hasardGraine(graine);
  const base = new THREE.Color(couleur);
  return texturePixel(l * PIXELS, p * PIXELS, (ctx, W, H) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 5) {
      const decal = (y / 5) % 2 ? 4 : 0;
      for (let x = -decal; x < W; x += 8) {
        const c = base.clone().multiplyScalar(0.82 + hasard() * 0.3);
        ctx.fillStyle = `#${c.getHexString()}`;
        ctx.fillRect(x, y, 8, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(x, y + 4, 8, 1);
        ctx.fillRect(x, y, 1, 5);
      }
    }
  });
}

/**
 * Prisme triangulaire (toit à deux pans), faîtage le long de x.
 * Matériau 0 : les deux pans (UV de 0 à 1 sur la longueur et sur la pente, pour la texture du toit) ;
 * matériau 1 : les deux pignons triangulaires.
 */
function geometrieToit(l, p, hauteur) {
  const x1 = -l / 2;
  const x2 = l / 2;
  const z = p / 2;
  const positions = [];
  const uvs = [];
  const index = [];
  const quad = (a, b, c, d) => {
    // a, b, c, d : coins (avec uv) dans l'ordre (bas gauche, bas droite, haut droite, haut gauche), vus de l'extérieur.
    const n = positions.length / 3;
    for (const [x, y, zz, u, v] of [a, b, c, d]) {
      positions.push(x, y, zz);
      uvs.push(u, v);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  // Pan sud (+z) puis pan nord (-z) : v = 0 au bord du toit, 1 au faîtage.
  quad([x1, 0, z, 0, 0], [x2, 0, z, 1, 0], [x2, hauteur, 0, 1, 1], [x1, hauteur, 0, 0, 1]);
  quad([x2, 0, -z, 0, 0], [x1, 0, -z, 1, 0], [x1, hauteur, 0, 1, 1], [x2, hauteur, 0, 0, 1]);
  const n = positions.length / 3;
  // Pignons (est et ouest).
  positions.push(x2, 0, z, x2, 0, -z, x2, hauteur, 0, x1, 0, -z, x1, 0, z, x1, hauteur, 0);
  // UV en unités du monde (un motif tous les 3,4) : la texture du mur garde sa taille sur les pignons.
  const t = 3.4;
  uvs.push(0, 0, (2 * z) / t, 0, z / t, hauteur / t, 0, 0, (2 * z) / t, 0, z / t, hauteur / t);
  index.push(n, n + 1, n + 2, n + 3, n + 4, n + 5);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.addGroup(0, 12, 0);
  geo.addGroup(12, 6, 1);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Mur en image avec du relief : la texture sert aussi de carte de relief (les joints sombres
 * des pierres et des planches paraissent creusés sous la lumière).
 */
function materiauMur(map, couleur = '#ffffff') {
  const mat = new THREE.MeshLambertMaterial({ map, color: couleur });
  if (map?.image) {
    const relief = map.clone();
    relief.colorSpace = THREE.NoColorSpace;
    relief.needsUpdate = true;
    mat.bumpMap = relief;
    mat.bumpScale = 6;
  }
  return mat;
}

/**
 * Façades « rez-de-chaussée » (une porte, deux fenêtres, 384 px de côté) : où prendre, dans l'image,
 * le mur nu, le bas de mur (pierres), un pan de rez-de-chaussée sans porte et une fenêtre pour l'étage.
 * Rectangles [x, y, largeur, hauteur] en pixels de l'image.
 */
const COMPOSITIONS = {
  facade_port_a: {
    mur: [0, 0, 384, 84],
    socle: [0, 334, 384, 50],
    cote: [0, 96, 124, 288],
    fenetre: [0, 100, 124, 124],
    // Repères dans l'image (pixels) : centres des fenêtres de gauche et de droite, bas des fenêtres,
    // et l'encadrement de porte (montants et linteau) à refaire en volume.
    fenetres: [63, 331],
    basFenetre: 214,
    cadre: { gauche: [122, 136], droite: [236, 250], haut: 88, couleur: '#c9c4b8' },
    tonneaux: [],
  },
  facade_port_b: {
    mur: [0, 0, 100, 100],
    socle: null,
    cote: [0, 104, 104, 280],
    fenetre: [0, 118, 104, 156],
    fenetres: [50, 337],
    basFenetre: 228,
    cadre: { gauche: [98, 128], droite: [260, 290], haut: 190, arc: true, couleur: '#2a52b8' },
    tonneaux: [45, 340],
  },
};
/** Hauteur réelle (en unités) du rez-de-chaussée d'une façade de 384 px : la porte fait alors ~2,3. */
const HAUTEUR_RDC = 3.4;
const cacheFacades = new Map();

/**
 * Recompose un mur de l × h unités à partir d'une façade de rez-de-chaussée, sans l'étirer :
 * mur nu en fond, la façade (avec sa porte) au centre en bas, des pans sans porte de chaque côté,
 * et des fenêtres aux étages.
 */
function composerFacade(nom, l, h, porte) {
  const cle = `${nom}|${l}|${h}|${porte}`;
  if (cacheFacades.has(cle)) return cacheFacades.get(cle);
  const src = T[nom].image;
  const C = COMPOSITIONS[nom];
  const ech = src.height / HAUTEUR_RDC; // pixels par unité
  const W = Math.round(l * ech);
  const H = Math.round(h * ech);
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const paver = ([sx, sy, sl, sh], y0, y1) => {
    for (let y = y0; y < y1; y += sh) for (let x = 0; x < W; x += sl) ctx.drawImage(src, sx, sy, sl, Math.min(sh, y1 - y), x, y, sl, Math.min(sh, y1 - y));
  };
  const rdc = src.height;
  paver(C.mur, 0, H);
  if (C.socle) paver(C.socle, H - C.socle[3], H);
  // Rez-de-chaussée : la façade au centre (si porte), puis des pans sans porte vers les bords.
  const pan = C.cote;
  // Emplacements des ornements en volume : u (unités depuis le bord gauche, vu de dehors), y (unités depuis le sol).
  const ornements = { fenetres: [], tonneaux: [], porte: null };
    const yRdc = (rdc - C.basFenetre) / ech;
  const pose = (x, miroir) => {
    const dans = (cx) => (miroir ? x + pan[2] - cx : x + cx) / ech;
    ornements.fenetres.push({ u: dans(C.fenetres[0]), y: yRdc });
    if (C.tonneaux.length) ornements.tonneaux.push({ u: dans(C.tonneaux[0]) });
    ctx.save();
    ctx.translate(miroir ? x + pan[2] : x, H - pan[3]);
    if (miroir) ctx.scale(-1, 1);
    ctx.drawImage(src, pan[0], pan[1], pan[2], pan[3], 0, 0, pan[2], pan[3]);
    ctx.restore();
  };
  if (porte) {
    const x0 = Math.round((W - src.width) / 2);
    ctx.drawImage(src, 0, 0, src.width, rdc, x0, H - rdc, src.width, rdc);
    for (const cx of C.fenetres) ornements.fenetres.push({ u: (x0 + cx) / ech, y: yRdc });
    for (const cx of C.tonneaux) ornements.tonneaux.push({ u: (x0 + cx) / ech });
    const k = C.cadre;
    ornements.porte = {
      gauche: [(x0 + k.gauche[0]) / ech, (x0 + k.gauche[1]) / ech],
      droite: [(x0 + k.droite[0]) / ech, (x0 + k.droite[1]) / ech],
      haut: (rdc - k.haut) / ech,
      arc: k.arc,
      couleur: k.couleur,
    };
    for (let x = x0 - pan[2] - 24, k = 0; x > -pan[2] * 0.6; x -= pan[2] + 90, k++) pose(x, k % 2 === 0);
    for (let x = x0 + src.width + 24, k = 0; x < W - pan[2] * 0.4; x += pan[2] + 90, k++) pose(x, k % 2 === 1);
  } else {
    const n = Math.max(1, Math.floor(W / (pan[2] + 110)));
    const pas = W / n;
    for (let k = 0; k < n; k++) pose(Math.round(pas * (k + 0.5) - pan[2] / 2), k % 2 === 1);
  }
  // Étages : une rangée de fenêtres au milieu de la hauteur restante.
  const haut = H - rdc;
  const f = C.fenetre;
  if (haut > f[3] * 0.9) {
    const n = Math.max(1, Math.floor(W / (f[2] + 130)));
    const pas = W / n;
    const y = Math.round((haut - f[3]) / 2 + 10);
    for (let k = 0; k < n; k++) {
      const x = Math.round(pas * (k + 0.5) - f[2] / 2);
      ctx.drawImage(src, f[0], f[1], f[2], f[3], x, y, f[2], f[3]);
      ornements.fenetres.push({ u: (x + C.fenetres[0] - f[0]) / ech, y: (H - (y + C.basFenetre - f[1])) / ech });
    }
  }
  const tex = new THREE.CanvasTexture(toile);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  const resultat = { tex, ornements };
  cacheFacades.set(cle, resultat);
  return resultat;
}

/**
 * Murs sans façade en image à eux (côtés, arrières, pignons des maisons et des grands bâtiments) :
 * recomposés à partir de morceaux des façades. Chaque morceau : [image, [x, y, largeur, hauteur]] en pixels.
 *  - ech : pixels par unité (la même taille de pixels que la façade d'à côté) ;
 *  - mur : le motif du mur nu ; fenetre, socle, poutre (entre les étages) ;
 *  - enduit : le mur est un enduit uni, posé par petites touches mélangées (aucun motif répété visible) ;
 *  - entier : le morceau est assez grand pour être répété sans être retourné ;
 *  - oculus : la lucarne ovale des pignons (voir facadesVille.js) ;
 *  - pas : largeur d'une travée (une fenêtre par travée), en unités.
 */
const PIERRE = ['facade_maison_c', [15, 330, 105, 50]];
const MURS_IMAGE = {
  facade_maison_a: {
    ech: 64,
    mur: ['facade_maison_a', [71, 135, 32, 8]],
    enduit: true,
    fenetre: ['facade_maison_a', [28, 28, 122, 90]],
    socle: ['facade_maison_a', [16, 362, 260, 22]],
    poutre: ['facade_maison_a', [16, 148, 352, 14]],
    pas: 2.6,
  },
  facade_maison_b: {
    ech: 64,
    mur: ['facade_maison_b', [19, 338, 26, 8]],
    enduit: true,
    fenetre: ['facade_maison_b', [26, 40, 105, 118]],
    socle: ['facade_maison_b', [18, 352, 112, 28]],
    poutre: ['facade_maison_b', [20, 168, 344, 19]],
    pas: 2.6,
  },
  facade_maison_c: { ech: 64, mur: PIERRE, fenetre: ['facade_maison_c', [14, 244, 112, 84]], pas: 2.6 },
  facade_guilde: { ech: 43, mur: PIERRE, fenetre: ['facade_guilde', [27, 38, 172, 66]], socle: ['facade_guilde', [28, 355, 124, 28]], pas: 4.4 },
  facade_cathedrale: { ech: 43, mur: PIERRE, fenetre: ['facade_cathedrale', [22, 385, 36, 80]], pas: 2.2 },
  facade_gare: { ech: 64, mur: ['facade_gare', [36, 70, 108, 20]], fenetre: ['facade_gare', [18, 104, 152, 270]], pas: 3 },
  facade_port_a: { ech: 113, mur: ['facade_port_a', COMPOSITIONS.facade_port_a.mur], entier: true },
  facade_port_b: { ech: 113, mur: ['facade_port_b', COMPOSITIONS.facade_port_b.mur], entier: true },
};

/** Façades aux angles de pierre : pas de poteau de bois aux coins de la maison. */
const SANS_POTEAUX = new Set(['facade_maison_c']);

/**
 * Déclare une façade qui reprend le découpage d'une autre (`modele`) avec sa propre image `nom` (souvent repeinte, voir repeindre.js).
 * `plan` : réglages de facadesVille.js ; `mur` : réglages des murs sans porte (MURS_IMAGE).
 */
export function declarerFacade(nom, modele, { plan, mur } = {}) {
  declarerPlan(nom, modele, plan);
  if (COMPOSITIONS[modele]) COMPOSITIONS[nom] = COMPOSITIONS[modele];
  const M = { ...MURS_IMAGE[modele], ...mur };
  for (const k of ['mur', 'fenetre', 'socle', 'poutre']) if (M[k]) M[k] = [M[k][0] === modele ? nom : M[k][0], M[k][1]];
  MURS_IMAGE[nom] = M;
  if (SANS_POTEAUX.has(modele)) SANS_POTEAUX.add(nom);
}

/** Texture nette tirée d'une toile (à utiliser aussi en motif répété). */
function textureToile(toile) {
  const tex = new THREE.CanvasTexture(toile);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Remplit une toile avec un morceau d'image répété, retourné une fois sur deux (les raccords ne se voient pas). */
function paverToile(ctx, [nom, [sx, sy, sl, sh]], y0 = 0, y1 = ctx.canvas.height, retourner = true) {
  const src = T[nom].image;
  for (let y = y0, j = 0; y < y1; y += sh, j++) {
    for (let x = 0, i = 0; x < ctx.canvas.width; x += sl, i++) {
      const mx = retourner && i % 2 === 1;
      const my = retourner && j % 2 === 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y0, ctx.canvas.width, y1 - y0);
      ctx.clip();
      ctx.translate(mx ? x + sl : x, my ? y + sh : y);
      ctx.scale(mx ? -1 : 1, my ? -1 : 1);
      ctx.drawImage(src, sx, sy, sl, sh, 0, 0, sl, sh);
      ctx.restore();
    }
  }
}

/** Fond d'un mur : pierres ou briques répétées, ou enduit posé par touches de 4 pixels prises au hasard. */
function peindreMur(ctx, M) {
  if (!M.enduit) return paverToile(ctx, M.mur, 0, ctx.canvas.height, !M.entier);
  const [nom, [sx, sy, sl, sh]] = M.mur;
  const hasard = hasardGraine(17);
  const t = 4;
  for (let y = 0; y < ctx.canvas.height; y += t) {
    for (let x = 0; x < ctx.canvas.width; x += t) {
      ctx.drawImage(T[nom].image, sx + Math.floor(hasard() * (sl - t)), sy + Math.floor(hasard() * (sh - t)), t, t, x, y, t, t);
    }
  }
}

const cacheMurs = new Map();
function murEnCache(cle, l, h, ech, dessin) {
  if (!cacheMurs.has(cle)) {
    const toile = document.createElement('canvas');
    toile.width = Math.round(l * ech);
    toile.height = Math.round(h * ech);
    const ctx = toile.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    dessin(ctx, toile.width, toile.height);
    cacheMurs.set(cle, textureToile(toile));
  }
  return cacheMurs.get(cle);
}

/** Les images d'un mur recomposé sont-elles toutes là ? */
const murDisponible = (nom) => {
  const M = MURS_IMAGE[nom];
  return Boolean(M) && [M.mur, M.fenetre, M.socle, M.poutre].every((m) => !m || T[m[0]]);
};

/** Mur nu en texture carrée, un motif tous les 3,4 (voir geometrieToit) : pour les pignons. */
function murNu(nom) {
  if (!murDisponible(nom)) return null;
  const M = MURS_IMAGE[nom];
  // Un mur écaillé a un motif deux fois plus grand : les écailles ne se répètent pas à vue d'œil.
  const cote = M.oculus ? 6.8 : 3.4;
  const tex = murEnCache(`${nom}|nu`, cote, cote, M.ech, (ctx) => {
    peindreMur(ctx, M);
    ecaillerMur(ctx, T, nom, hasardGraine(23));
  });
  tex.repeat.setScalar(3.4 / cote);
  return tex;
}

/** Mur de l × h unités avec ses fenêtres, sans porte ; null si les images manquent. */
function murAvecFenetres(nom, l, h, etages) {
  if (!murDisponible(nom)) return null;
  const M = MURS_IMAGE[nom];
  return murEnCache(`${nom}|${l}|${h}|${etages}`, l, h, M.ech, (ctx, W, H) => {
    peindreMur(ctx, M);
    const hSocle = M.socle ? M.socle[1][3] : 0;
    if (M.socle) paverToile(ctx, M.socle, H - hSocle, H, false);
    const hEtage = (H - hSocle) / etages;
    const [nomF, [fx, fy, fl, fh]] = M.fenetre;
    const nb = Math.max(1, Math.round(l / M.pas));
    for (let e = 0; e < etages; e++) {
      if (M.poutre) paverToile(ctx, M.poutre, Math.round(e * hEtage), Math.round(e * hEtage) + M.poutre[1][3], false);
      const y = Math.round(e * hEtage + (hEtage - fh) / 2 + (M.poutre ? 6 : 0));
      for (let i = 0; i < nb; i++) ctx.drawImage(T[nomF].image, fx, fy, fl, fh, Math.round((W / nb) * (i + 0.5) - fl / 2), y, fl, fh);
    }
  });
}

/** Matériau de pierre (motif répété à la bonne taille) pour une surface de l × h unités ; sinon la couleur donnée. */
function matPierre(l, h, couleur) {
  const base = murNu('facade_cathedrale');
  if (!base) return couleur;
  const tex = base.clone();
  tex.repeat.set(l / 3.4, h / 3.4);
  tex.needsUpdate = true;
  return materiauMur(tex);
}

/**
 * Ornements en volume devant un mur recomposé : jardinières fleuries sous les fenêtres,
 * encadrement de porte en relief, marche, lanterne, et (via `ornements`) tonneaux du lieu.
 * face : 'avant' (+z), 'arriere' (-z), 'est' (+x), 'ouest' (-x) de la maison (avant rotation).
 */
function ornerMur(g, orn, face, l, p, { ornements, hasard }) {
  const largeurMur = face === 'avant' || face === 'arriere' ? l : p;
  // u (depuis la gauche vue de dehors) → position locale et rotation de l'objet.
  const placer = (objet, u, y, avance = 0) => {
    const d = u - largeurMur / 2;
    if (face === 'avant') objet.position.set(d, y, p / 2 + avance);
    else if (face === 'arriere') objet.position.set(-d, y, -p / 2 - avance);
    else if (face === 'est') objet.position.set(l / 2 + avance, y, -d);
    else objet.position.set(-l / 2 - avance, y, d);
    objet.rotation.y = { avant: 0, arriere: Math.PI, est: Math.PI / 2, ouest: -Math.PI / 2 }[face];
    g.add(objet);
    return objet;
  };
  for (const f of orn.fenetres) {
    if (f.u < 0.6 || f.u > largeurMur - 0.6) continue;
    const bac = new THREE.Group();
    const caisson = boite(0.95, 0.26, 0.3, '#6b4426');
    caisson.position.y = -0.1;
    const appui = boite(1.15, 0.07, 0.36, '#d8d0c0');
    appui.position.set(0, 0.06, -0.04);
    bac.add(appui, caisson);
    const fleurs = panneau(hasard() < 0.6 ? 'buisson_fleuri' : 'buisson_baies', 1.05, { balance: 0.02, ombre: false });
    if (fleurs) {
      fleurs.position.set(0, 0.0, 0.08);
      fleurs.scale.y = 0.75;
      bac.add(fleurs);
    }
    placer(ombres(bac), f.u, f.y, 0.16);
  }
  const P = orn.porte;
  if (P) {
    const c = P.couleur;
    for (const [a, b] of [P.gauche, P.droite]) placer(ombres(boite(b - a, P.haut, 0.14, c)), (a + b) / 2, P.haut / 2, 0.05);
    if (P.arc) {
      const r = (P.droite[1] - P.gauche[0]) / 2;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r - (P.gauche[1] - P.gauche[0]) / 2, (P.gauche[1] - P.gauche[0]) / 2, 6, 16, Math.PI), plat(c));
      arc.scale.z = 0.5;
      placer(ombres(arc), (P.gauche[0] + P.droite[1]) / 2, P.haut, 0.05);
    } else {
      const linteau = boite(P.droite[1] - P.gauche[0] + 0.2, 0.16, 0.2, c);
      placer(ombres(linteau), (P.gauche[0] + P.droite[1]) / 2, P.haut + 0.05, 0.07);
    }
    // Marche de pierre devant la porte.
    const marche = boite(P.droite[1] - P.gauche[0] + 0.3, 0.16, 0.6, '#a39d90');
    placer(ombres(marche), (P.gauche[0] + P.droite[1]) / 2, 0.08, 0.3);
  }
  ornements?.(placer, { tonneaux: orn.tonneaux, porte: P, face, largeurMur });
}

/**
 * Herbe haute en volume : des milliers de touffes (deux plans croisés, brins en pixel art)
 * qui ondulent au vent, posées sur la pelouse. Une seule géométrie instanciée : léger à afficher.
 *  - zone : rectangle { x1, z1, x2, z2 } où semer ;
 *  - exclure : rectangles (pavés, maisons…) ou cercles { x, z, r } où ne rien mettre ;
 *  - densite : touffes par unité carrée.
 */
let texBrins = null;
function textureBrins() {
  if (texBrins) return texBrins;
  const t = document.createElement('canvas');
  t.width = 32;
  t.height = 32;
  const ctx = t.getContext('2d');
  const hasard = hasardGraine(31);
  const verts = ['#2f6a2a', '#3f7f33', '#4c8f3a', '#5fa344', '#76b852'];
  for (let k = 0; k < 14; k++) {
    const x0 = 3 + Math.floor(hasard() * 26);
    const haut = 12 + Math.floor(hasard() * 18);
    const penche = (hasard() - 0.5) * 0.5;
    for (let y = 0; y < haut; y++) {
      const part = y / haut;
      ctx.fillStyle = verts[Math.min(verts.length - 1, Math.floor(part * verts.length + hasard() * 1.2))];
      const x = Math.round(x0 + penche * y * 0.6);
      ctx.fillRect(x, 31 - y, part < 0.6 ? 2 : 1, 1);
    }
  }
  // Quelques fleurs des champs au bout des brins.
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = ['#f4f0e0', '#f2d14b', '#e8a0c8'][k];
    ctx.fillRect(4 + Math.floor(hasard() * 24), 6 + Math.floor(hasard() * 10), 2, 2);
  }
  texBrins = new THREE.CanvasTexture(t);
  filtrerDecor(texBrins, { grosPixels: true });
  // Sans mipmaps : les brins, trop fins, disparaîtraient dans la version réduite.
  texBrins.minFilter = THREE.LinearFilter;
  texBrins.generateMipmaps = false;
  texBrins.colorSpace = THREE.SRGBColorSpace;
  return texBrins;
}

/** Touffes d'herbe au hasard dans `zone`, ou aux endroits donnés par `points` ([[x, z], …]). */
function herbeHaute({ zone, points: endroits, exclure = [], densite = 1.4, graine = 9, taille = 0.6, hauteur = () => 0 }) {
  const hasard = hasardGraine(graine);
  const dedans = (x, z) =>
    exclure.some((e) => ('r' in e ? Math.hypot(e.x - x, e.z - z) < e.r : x > e.x1 && x < e.x2 && z > e.z1 && z < e.z2));
  const points = (endroits ?? []).filter(([x, z]) => !dedans(x, z));
  const total = endroits ? 0 : Math.round((zone.x2 - zone.x1) * (zone.z2 - zone.z1) * densite);
  for (let k = 0; k < total; k++) {
    const x = zone.x1 + hasard() * (zone.x2 - zone.x1);
    const z = zone.z1 + hasard() * (zone.z2 - zone.z1);
    if (!dedans(x, z)) points.push([x, z]);
  }
  // Deux plans croisés en X (posés par le bas), pour que la touffe ait du volume sous tous les angles.
  const a = new THREE.PlaneGeometry(1, 1);
  a.translate(0, 0.5, 0);
  a.rotateY(Math.PI / 4);
  const b = a.clone();
  b.rotateY(Math.PI / 2);
  const geo = mergeGeometries([a, b]);
  const mat = new THREE.MeshLambertMaterial({ map: textureBrins(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTemps = temps;
    shader.vertexShader = 'uniform float uTemps;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      // Le haut des brins ondule ; chaque touffe a sa phase (selon sa place).
      float phase = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.45;
      transformed.x += sin(uTemps * 1.8 + phase) * 0.12 * position.y * position.y;`,
    );
  };
  mat.customProgramCacheKey = () => 'herbe-haute';
  const touffes = new THREE.InstancedMesh(geo, mat, points.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const couleur = new THREE.Color();
  points.forEach(([x, z], i) => {
    const t = taille * (0.6 + hasard() * 0.8);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hasard() * Math.PI);
    m.compose(new THREE.Vector3(x, hauteur(x, z), z), q, new THREE.Vector3(t * 1.2, t, t * 1.2));
    touffes.setMatrixAt(i, m);
    touffes.setColorAt(i, couleur.setHSL(0.27 + (hasard() - 0.5) * 0.06, 0.55, 0.32 + hasard() * 0.2).multiplyScalar(2));
  });
  touffes.receiveShadow = true;
  return touffes;
}

const MURS = ['#efe3c8', '#f3d9b1', '#e9c9a6', '#dfe6d3', '#f0d4cf', '#e8dcc0', '#d9e2ea'];
const TOITS = ['#b4523a', '#a8452f', '#c0663f', '#4f6a8f', '#7c4a3a', '#b85f3c'];
const VOLETS = ['#3f6f8f', '#6b8f3f', '#8f3f3f', '#3f8f7a', '#7a5a9a', '#b08a3a'];

/**
 * Une maison posée par le centre de sa base. `face` : côté de la porte ('sud', 'nord', 'est', 'ouest').
 * Renvoie { objet, largeurX, profondeurZ }.
 */
function maison({ l, p, etages = 2, face = 'sud', graine = 1, colombages = true, couleur, toit, cheminee = true, images = true, facades = FACADES_MAISONS, teinteFacade, ornements, etalage, nomEnseigne, rayures, libre, cotesAveugles }) {
  const hasard = hasardGraine(graine * 97 + 13);
  const choisir = (liste) => liste[Math.floor(hasard() * liste.length)];
  const mur = couleur ?? choisir(MURS);
  const couleurToit = toit ?? choisir(TOITS);
  const volets = choisir(VOLETS);
  const h = 1.2 + etages * 2.3;
  const bois = '#5a3a22';

  const g = new THREE.Group();
  // La façade avec la porte est toujours construite vers +z, puis on tourne la maison.
  const avant = textureFacade(l, h, { mur, bois, volets, colombages, etages, porte: true, graine });
  const arriere = textureFacade(l, h, { mur, bois, volets, colombages, etages, porte: false, graine: graine + 1 });
  const cote = textureFacade(p, h, { mur, bois, volets, colombages, etages, porte: false, graine: graine + 2 });
  const m = (map) => materiauMur(map);
  // images: false garde les textures dessinées (maisons en ruine…).
  // libre, cotesAveugles : un corps de bâtiment collé à une tour ou à une aile (voir construireFacade).
  // facades : les images possibles (on prend celles qui existent) ; teinteFacade : couleur qui les teinte.
  const possibles = facades.filter((nom) => T[nom]);
  const nomFacade = images && possibles.length ? possibles[graine % possibles.length] : null;
  // Façade de rez-de-chaussée (port) : recomposée à l'échelle (porte à taille humaine) sur tous les murs.
  const compo = nomFacade && COMPOSITIONS[nomFacade];
  const facade = nomFacade && !compo ? image(nomFacade) : null;
  const teinte = teinteFacade ?? '#ffffff';
  // Façade de Magnolia : les quatre murs bâtis en volume (facadesVille.js), porte à la taille des personnages.
  // Au port, seulement les boutiques (celles qui ont un store) : leur devanture remplace le mur de devant.
  const devanture = Boolean(compo && rayures) && facadeEnRelief(T, nomFacade);
  const enVolume = Boolean(facade) && facadeEnRelief(T, nomFacade);
  let mats;
  // Les quatre murs recomposés, et où poser leurs ornements en volume : [compo, face].
  const mursCompo = [];
  if (enVolume) {
    for (const [lMur, avance, angle, devant] of [
      [l, p / 2, 0, true],
      [l, p / 2, Math.PI, false],
      [p, l / 2, Math.PI / 2, false],
      [p, l / 2, -Math.PI / 2, false],
    ]) {
      // La caméra regarde toujours vers le nord : un mur tourné au nord ne se voit jamais, il reste plat.
      const orientation = angle + { sud: 0, nord: Math.PI, est: Math.PI / 2, ouest: -Math.PI / 2 }[face];
      const dos = Math.cos(orientation) < -0.5 && murAvecFenetres(nomFacade, lMur, h, etages);
      const murV = dos
        ? new THREE.Mesh(new THREE.PlaneGeometry(lMur, h).translate(0, h / 2, 0), materiauMur(dos, teinte))
        : construireFacade({ T, nom: nomFacade, l: lMur, h, etages, devant, etalage, libre: devant ? libre : null, aveugle: cotesAveugles && !devant, materiauMur: (map) => materiauMur(map, teinte) });
      murV.position.set(Math.sin(angle) * avance, 0, Math.cos(angle) * avance);
      murV.rotation.y = angle;
      g.add(murV);
    }
  } else if (compo) {
    const cote = composerFacade(nomFacade, p, h, false);
    const avantC = composerFacade(nomFacade, l, h, true);
    const arriereC = composerFacade(nomFacade, l, h, false);
    const murCote = materiauMur(cote.tex, teinte);
    mats = [murCote, murCote, plat(couleurToit), plat(mur), materiauMur(avantC.tex, teinte), materiauMur(arriereC.tex, teinte)];
    if (devanture) {
      mats[4] = new THREE.MeshBasicMaterial({ visible: false });
      const murV = construireFacade({ T, nom: nomFacade, l, h, etages, devant: true, etalage, rayures, materiauMur });
      murV.position.z = p / 2;
      g.add(murV);
      // Au restaurant, les tonneaux et la lanterne à côté de la porte.
      if (!etalage) ornerMur(g, { ...avantC.ornements, fenetres: [], porte: null }, 'avant', l, p, { ornements: (placer, o) => ornements?.(placer, { ...o, porte: avantC.ornements.porte }), hasard });
    } else mursCompo.push([avantC, 'avant']);
    mursCompo.push([arriereC, 'arriere'], [cote, 'est'], [cote, 'ouest']);
  } else {
    const matFacade = facade ? materiauMur(facade, teinte) : m(avant);
    // Les autres murs dans le style de la façade en image (sinon, dessinés en code).
    const murC = nomFacade && murAvecFenetres(nomFacade, p, h, etages);
    const murA = nomFacade && murAvecFenetres(nomFacade, l, h, etages);
    const matCote = murC ? materiauMur(murC, teinte) : m(cote);
    mats = [matCote, matCote, plat(couleurToit), plat(mur), matFacade, murA ? materiauMur(murA, teinte) : m(arriere)];
  }
  if (!enVolume) {
    const corps = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mats);
    corps.position.y = h / 2;
    g.add(corps);
  }
  // Du relief : poteaux d'angle, soubassement de pierre et corniche sous le toit.
  const teinteBois = compo ? '#3e2a1c' : bois;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (enVolume && SANS_POTEAUX.has(nomFacade)) continue; // chaînes de pierre aux angles
      const poteau = boite(0.26, h, 0.26, enVolume ? materiauMur(morceauImage(nomFacade, [1, 218, 12, 120])) : teinteBois);
      poteau.position.set(sx * (l / 2), h / 2, sz * (p / 2));
      g.add(poteau);
    }
  }
  const pierre = T.bord_canal ? materiauMur(image('bord_canal', (l + p) / 3, 0.2)) : plat('#8d877c');
  const socle = new THREE.Mesh(new THREE.BoxGeometry(l + 0.16, 0.55, p + 0.16), pierre);
  socle.position.y = 0.275;
  const corniche = boite(l + 0.3, 0.18, p + 0.3, teinteBois);
  corniche.position.y = h - 0.09;
  // (une façade en volume a son propre soubassement, qui laisse passer la porte)
  g.add(corniche);
  if (devanture) {
    // Le soubassement s'arrête à la porte : devant, deux morceaux de part et d'autre ; derrière, il ne doit pas se voir par l'ouverture.
    socle.scale.z = (p - 0.42) / (p + 0.16);
    socle.position.z = -0.29;
    const long = l / 2 + 0.08 - 0.85;
    for (const s of [-1, 1]) {
      const bout = new THREE.Mesh(new THREE.BoxGeometry(long, 0.55, 0.58), T.bord_canal ? materiauMur(image('bord_canal', long / 1.6, 0.2)) : pierre);
      bout.position.set(s * (0.85 + long / 2), 0.275, p / 2 - 0.21);
      g.add(bout);
    }
  }
  if (!enVolume) g.add(socle);
  if (nomEnseigne) {
    const panneauNom = enseigneEnVolume(nomEnseigne, 2.75); // entre les deux fenêtres de l'étage
    panneauNom.position.set(0, HAUT_STORE, p / 2 + 0.06);
    g.add(panneauNom);
  }
  for (const [c, face] of mursCompo) ornerMur(g, c.ornements, face, l, p, { ornements, hasard });

  // Toit.
  const hToit = Math.min(3.2, p * 0.55);
  const imageToit = images ? image(couleurToit === '#4f6a8f' ? 'toit_ardoise' : 'toit_tuiles_orange', (l + 0.8) / 4, p / 4) : null;
  const matToit = new THREE.MeshLambertMaterial({ map: imageToit ?? textureToit(l + 0.8, p, couleurToit, graine) });
  matToit.map.wrapS = matToit.map.wrapT = THREE.RepeatWrapping;
  // Pignons : le même mur que la maison (mur nu de la façade en image), pas une couleur unie.
  const nu = nomFacade ? murNu(nomFacade) : null;
  const matPignon = nu ? materiauMur(nu, teinte) : plat(mur);
  const toitMesh = new THREE.Mesh(geometrieToit(l + 0.8, p + 0.9, hToit), [matToit, matPignon]);
  toitMesh.position.y = h;
  g.add(toitMesh);
  // Une lucarne ovale en haut de chaque pignon.
  const lucarne = nu && MURS_IMAGE[nomFacade].oculus;
  if (lucarne) {
    for (const s of [-1, 1]) {
      const o = oculus(T, nomFacade, lucarne, 1.5);
      o.position.set(s * (l / 2 + 0.4), h + hToit * 0.38, 0);
      o.rotation.y = (s * Math.PI) / 2;
      g.add(o);
    }
  }
  if (cheminee) {
    const ch = boite(0.6, 1.6, 0.6, '#8d6e5a');
    ch.position.set(l * 0.28 * (hasard() < 0.5 ? -1 : 1), h + hToit * 0.55, -p * 0.18);
    g.add(ch);
    g.userData.cheminee = new THREE.Vector3(ch.position.x, ch.position.y + 0.9, ch.position.z);
  }
  // Porte, auvent et marche.
  const porte = boite(1.1, 1.9, 0.12, '#5e3b22');
  porte.position.set(0, 0.95, p / 2 + 0.05);
  const poignee = boite(0.1, 0.1, 0.06, '#e0b850');
  poignee.position.set(0.35, 0.95, p / 2 + 0.13);
  const auvent = boite(1.7, 0.12, 0.7, couleurToit);
  auvent.position.set(0, 2.2, p / 2 + 0.35);
  auvent.rotation.x = 0.25;
  const marche = boite(1.5, 0.14, 0.5, '#9a958a');
  marche.position.set(0, 0.07, p / 2 + 0.25);
  // Une façade en image a déjà sa porte.
  if (!facade && !compo) g.add(porte, poignee, auvent);
  if (!compo && !enVolume) g.add(marche);

  g.rotation.y = { sud: 0, nord: Math.PI, est: Math.PI / 2, ouest: -Math.PI / 2 }[face];
  ombres(g);
  const tourne = face === 'est' || face === 'ouest';
  return { objet: g, largeurX: tourne ? p : l, profondeurZ: tourne ? l : p, hauteur: h + hToit, hauteurMurs: h, porte: new THREE.Vector3(enVolume && nomFacade === 'facade_maison_a' ? l / 2 - 1.3 : 0, 0, p / 2 + 0.35) };
}

/**
 * Bâtiments qui deviennent transparents quand ils sont entre la caméra et le joueur.
 *  - ajouter(objets, boite) : les objets d'un bâtiment (murs, enseigne…) et sa place { x1, x2, z1, z2, hauteur } ;
 *  - mettreAJour(dt, joueur, camera) : à appeler à chaque image, avec les deux positions.
 */
function creerEffaceur() {
  const batiments = [];
  const rayon = new THREE.Ray();
  const touche = new THREE.Vector3();
  // Au-delà des murs : les avancées du toit, et la largeur du personnage (et de son compagnon).
  const MARGE = 1.2;
  return {
    ajouter(objets, { x1, x2, z1, z2, hauteur }) {
      const copies = new Map();
      const copier = (m) => {
        if (!copies.has(m)) {
          // Chaque bâtiment a ses propres matériaux, pour pouvoir s'effacer seul.
          const c = m.clone();
          c.onBeforeCompile = m.onBeforeCompile;
          c.customProgramCacheKey = m.customProgramCacheKey;
          copies.set(m, c);
        }
        return copies.get(m);
      };
      for (const objet of objets) {
        objet.traverse((o) => {
          if (o.isMesh || o.isSprite) o.material = Array.isArray(o.material) ? o.material.map(copier) : copier(o.material);
        });
      }
      batiments.push({
        volume: new THREE.Box3(new THREE.Vector3(x1 - MARGE, 0, z1 - MARGE), new THREE.Vector3(x2 + MARGE, hauteur, z2 + MARGE)),
        materiaux: [...copies.values()].map((mat) => ({ mat, opacity: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite, alphaToCoverage: mat.alphaToCoverage })),
        opacite: 1,
      });
    },
    mettreAJour(dt, joueur, camera) {
      if (!joueur || !camera) return;
      rayon.origin.set(joueur.x, 1, joueur.z);
      rayon.direction.copy(camera).sub(rayon.origin);
      const distance = rayon.direction.length();
      rayon.direction.normalize();
      for (const b of batiments) {
        const cache =
          b.volume.containsPoint(camera) ||
          // Seulement ce qui est au sud du joueur : devant une façade, la maison reste entière.
          (joueur.z < b.volume.min.z + MARGE && rayon.intersectBox(b.volume, touche) !== null && touche.distanceTo(rayon.origin) < distance);
        const cible = cache ? 0.12 : 1;
        if (b.opacite === cible) continue;
        b.opacite = cible > b.opacite ? Math.min(cible, b.opacite + dt * 3) : Math.max(cible, b.opacite - dt * 3);
        const entier = b.opacite >= 1;
        for (const { mat, opacity, transparent, depthWrite, alphaToCoverage } of b.materiaux) {
          mat.opacity = opacity * b.opacite;
          mat.depthWrite = depthWrite && entier;
          // Un détourage (alphaTest) laisserait disparaître l'image d'un coup : il suit l'opacité.
          if (mat.alphaTest) mat.alphaTest = 0.5 * b.opacite;
          if (mat.transparent !== (transparent || !entier)) {
            mat.transparent = transparent || !entier;
            mat.alphaToCoverage = alphaToCoverage && entier;
            mat.needsUpdate = true;
          }
        }
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Grands bâtiments
// ---------------------------------------------------------------------------

/** La guilde : grand bâtiment de pierre et de bois, une tour centrale, la bannière sur la façade. */
function batimentGuilde({ texte, couleur }) {
  const g = new THREE.Group();
  const relief = facadeGuilde(T.facade_guilde);
  const pierre = textureFacade(22, 9, { mur: '#d8cbb0', bois: '#5a3a22', volets: couleur, colombages: false, etages: 3, porte: true, graine: 77 });
  const pierreCote = textureFacade(10, 9, { mur: '#d8cbb0', bois: '#5a3a22', volets: couleur, colombages: false, etages: 3, porte: false, graine: 78 });
  const m = (map) => new THREE.MeshLambertMaterial({ map });
  // Les murs autour de la façade en image, dans la même pierre (sinon, dessinés en code).
  const mur = (l, h, etages, defaut) => {
    const tex = murAvecFenetres('facade_guilde', l, h, etages);
    return tex ? materiauMur(tex) : m(defaut);
  };
  const face = mur(22, 9, 3, pierre);
  const cote = mur(10, 9, 3, pierreCote);
  if (relief) murerGuilde(g, relief);
  else {
    const corps = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 10), [cote, cote, plat('#7a3a2a'), plat('#d8cbb0'), face, face]);
    corps.position.y = 4.5;
    g.add(corps);
    // Ailes plus basses.
    for (const s of [-1, 1]) {
      const aile = boite(0.6, 9.4, 10.4, '#6b4a30');
      aile.position.set(s * 11, 4.7, 0);
      g.add(aile);
    }
  }
  const toit = new THREE.Mesh(geometrieToit(24.4, 12.2, 4.2), [
    new THREE.MeshLambertMaterial({ map: image('toit_tuiles_orange', 24.4 / 4, 12.2 / 4) ?? textureToit(24.4, 12.2, '#9a3a2c', 5) }),
    murNu('facade_guilde') ? materiauMur(murNu('facade_guilde')) : plat('#d8cbb0'),
  ]);
  toit.position.y = 9;
  g.add(toit);
  // Tour centrale.
  const tourTex = textureFacade(5, 9, { mur: '#e6dbc2', bois: '#5a3a22', volets: couleur, colombages: true, etages: 2, porte: false, graine: 79 });
  const tour = new THREE.Mesh(new THREE.BoxGeometry(5, 9, 5), mur(5, 9, 3, tourTex));
  tour.position.set(0, 12.5, 2);
  if (relief) {
    // Les mêmes murs en relief que la façade, sur les trois côtés que l'on peut voir.
    for (const [x, z, tourne] of [[0, 4.6, 0], [-2.6, 2, -1], [2.6, 2, 1]]) {
      const pan = relief.pan([[0, 21], tourne ? [373, 555] : [21, 203], [555, 576]]);
      pan.position.set(x, 8, z);
      pan.rotation.y = (tourne * Math.PI) / 2;
      g.add(pan);
    }
  }
  g.add(tour);
  const tuiles = toitTourGuilde(T.toit_tour_guilde, T.embleme_guilde, { morceau: morceauImage });
  if (tuiles) {
    tuiles.objet.position.set(0, 17.1, 2);
    g.add(tuiles.objet);
    g.userData.drapeau = tuiles.drapeau;
  }
  // Bannière sous la tour.
  const tex = texturePixel(160, 64, (ctx, W, H) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(0, 0, W, 3);
    ctx.fillRect(0, H - 3, W, 3);
    ctx.fillStyle = '#fff6dc';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texte, W / 2, H / 2 + 1);
  });
  const banniere = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.6), new THREE.MeshLambertMaterial({ map: tex }));
  banniere.position.set(0, 6.6, 5.08);
  // La façade en relief a déjà sa bannière, sa porte et ses marches.
  if (!relief) g.add(banniere);
  // Grande porte à deux battants, arche et marches.
  const porte = boite(3.2, 3.4, 0.2, '#4e2e18');
  porte.position.set(0, 1.7, 5.05);
  const arche = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.25, 6, 12, Math.PI), plat('#8d877c'));
  arche.position.set(0, 3.4, 5.15);
  const jointure = boite(0.08, 3.4, 0.25, '#2a180c');
  jointure.position.set(0, 1.7, 5.1);
  if (!relief) g.add(porte, arche, jointure);
  for (let i = 0; i < (relief ? 0 : 3); i++) {
    const marche = boite(6 - i * 0.8, 0.18, 0.7, '#a59f92');
    marche.position.set(0, 0.09 + i * 0.18, 5.9 - i * 0.45);
    g.add(marche);
  }
  // Colonnes et lanternes de part et d'autre.
  for (const s of relief ? [] : [-1, 1]) {
    const col = boite(0.7, 4, 0.7, '#a59f92');
    col.position.set(s * 2.6, 2, 5.3);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.35), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc070).multiplyScalar(1.6) }));
    lan.position.set(s * 2.6, 4.3, 5.3);
    g.add(col, lan);
  }
  return ombres(g);
}

/** Murs, piliers, corniche et marches de la guilde, tous tirés de son image de façade (voir reliefGuilde.js). */
function murerGuilde(g, { devant, pan, bloc, animer, BOIS }) {
  const SOCLE = [70, 357, 80, 26];
  // Le corps, derrière les pans en relief.
  const corps = boite(22, 9, 9.2, '#6b5648');
  corps.position.set(0, 4.5, -0.45);
  devant.position.z = 4.7;
  g.add(corps, devant);
  // Les ailes, un peu en retrait : la même maçonnerie que le centre, une travée et un pilier d'angle.
  // (chacune prend la travée de l'autre côté : les fenêtres allumées ne se répètent pas)
  const largeurAile = 203 * PIXEL_GUILDE;
  for (const [s, morceaux] of [[-1, [[0, 21], [373, 555]]], [1, [[21, 203], [555, 576]]]]) {
    const aile = pan(morceaux);
    aile.position.set(s * (6.75 + largeurAile / 2), 0, 4.5);
    const cote = pan([[0, 21], [21, 203], [555, 576], [373, 555], [555, 576]]);
    cote.rotation.y = (s * Math.PI) / 2;
    cote.position.set(s * 11.13, 0, -0.16);
    g.add(aile, cote);
  }
  // Corniche sous le toit, sur des corbeaux de bois.
  const corniche = bloc(23.6, 0.3, 11.1, BOIS);
  corniche.position.set(0, 8.95, 0.1);
  g.add(corniche);
  for (let k = 0; k <= 20; k++) {
    const x = -11 + k * 1.1;
    const corbeau = bloc(0.24, 0.34, 0.7, BOIS);
    corbeau.position.set(x, 8.66, Math.abs(x) < 6.9 ? 5.25 : 5.05);
    g.add(corbeau);
  }
  // Marches de pierre : une dalle qui déborde sur chaque contremarche.
  const { hauteur, largeurs, nez } = MARCHES;
  largeurs.forEach((l, i) => {
    const avant = nez[i] + 47;
    const fond = 4.42;
    const contre = bloc(l - 0.12, hauteur, avant - fond - 0.06, SOCLE, '#d6d2cc');
    contre.position.set(0, hauteur * (i + 0.5) - 0.02, (avant + fond) / 2 - 0.03);
    const dalle = bloc(l, 0.07, avant - fond, SOCLE, '#ffffff');
    dalle.position.set(0, hauteur * (i + 1) - 0.035, (avant + fond) / 2);
    g.add(contre, dalle);
  });
  g.userData.animerBanniere = animer;
}

/** La cathédrale : nef de pierre, rosace colorée, clocher pointu. La porte regarde le sud (la place). */
function chapelle() {
  const g = new THREE.Group();
  const pierre = '#cfc6b6';
  const texNef = textureFacade(16, 8, { mur: pierre, bois: '#5a3a22', volets: '#6a6a7a', colombages: false, etages: 2, porte: false, graine: 91 });
  const texFace = textureFacade(9, 8, { mur: pierre, bois: '#5a3a22', volets: '#6a6a7a', colombages: false, etages: 2, porte: true, graine: 92 });
  const m = (map) => new THREE.MeshLambertMaterial({ map });
  // Porte vers +z, face à la caméra. La façade en image (avec son clocher) dépasse au-dessus de la nef.
  const facade = panneau('facade_cathedrale', 9, { ombre: false });
  const hNef = facade ? 6 : 8;
  const mur = (l, defaut) => {
    const tex = facade && murAvecFenetres('facade_cathedrale', l, hNef, 1);
    return tex ? materiauMur(tex) : m(defaut);
  };
  const murNef = mur(16, texNef);
  const murFace = mur(9, texFace);
  const nef = new THREE.Mesh(new THREE.BoxGeometry(9, hNef, 16), [murNef, murNef, plat(pierre), plat(pierre), murFace, murFace]);
  nef.position.y = hNef / 2;
  if (facade) {
    facade.position.z = 8.03;
    // Horloge du clocher : les aiguilles tournent.
    const horloge = aiguilles(0.62);
    horloge.position.set(0, 7.62, 8.06);
    g.add(facade, horloge);
    g.userData.horloges = [horloge];
  }
  const toit = new THREE.Mesh(geometrieToit(16.6, 10, 4.5), [
    new THREE.MeshLambertMaterial({ map: image('toit_ardoise', 16.6 / 4, 10 / 4) ?? textureToit(16.6, 10, '#4f5f78', 9) }),
    murNu('facade_cathedrale') ? materiauMur(murNu('facade_cathedrale')) : plat(pierre),
  ]);
  toit.rotation.y = Math.PI / 2;
  toit.position.y = hNef;
  g.add(nef, toit);
  // Rosace.
  const rosace = texturePixel(48, 48, (ctx) => {
    ctx.fillStyle = '#3a3a48';
    ctx.beginPath();
    ctx.arc(24, 24, 23, 0, Math.PI * 2);
    ctx.fill();
    const couleurs = ['#e84a5f', '#4a90e2', '#f5c542', '#6bd06b', '#b06be0'];
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = couleurs[i % couleurs.length];
      ctx.beginPath();
      ctx.moveTo(24, 24);
      ctx.arc(24, 24, 20, (i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff2c0';
    ctx.beginPath();
    ctx.arc(24, 24, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  const disque = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 20),
    new THREE.MeshLambertMaterial({ map: rosace, transparent: true, emissive: 0xffffff, emissiveMap: rosace, emissiveIntensity: 0.35 }),
  );
  disque.position.set(0, 9.5, 8.05);
  const pignon = new THREE.Mesh(new THREE.CircleGeometry(2, 3), plat(pierre));
  if (!facade) g.add(disque);
  void pignon;
  // Porte en ogive.
  const porte = boite(2.2, 3.2, 0.2, '#3f2616');
  porte.position.set(0, 1.6, 8.05);
  const ogive = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.2, 4), plat('#8d877c'));
  ogive.position.set(0, 3.7, 8.05);
  ogive.rotation.y = Math.PI / 4;
  ogive.scale.z = 0.2;
  if (!facade) g.add(porte, ogive);
  // Clocher.
  const texTour = textureFacade(4, 14, { mur: pierre, bois: '#5a3a22', volets: '#6a6a7a', colombages: false, etages: 4, porte: false, graine: 93 });
  const tour = new THREE.Mesh(new THREE.BoxGeometry(4, 14, 4), m(texTour));
  tour.position.set(-3.2, 7, 5.5);
  const abatSon = boite(4.3, 2, 4.3, '#3a3440');
  abatSon.position.set(-3.2, 12.6, 5.5);
  const fleche = new THREE.Mesh(new THREE.ConeGeometry(3, 8, 4), plat('#4f5f78'));
  fleche.position.set(-3.2, 18, 5.5);
  fleche.rotation.y = Math.PI / 4;
  const croixV = boite(0.15, 1.2, 0.15, '#e0b850');
  croixV.position.set(-3.2, 22.6, 5.5);
  const croixH = boite(0.7, 0.15, 0.15, '#e0b850');
  croixH.position.set(-3.2, 22.8, 5.5);
  if (!facade) g.add(tour, abatSon, fleche, croixV, croixH);
  return ombres(g);
}

/** La gare : long bâtiment, horloge, marquise au-dessus du parvis. Porte vers le nord. */
function gare() {
  const g = new THREE.Group();
  const tex = textureFacade(16, 6, { mur: '#e8d3b0', bois: '#5a3a22', volets: '#3f6f5f', colombages: false, etages: 2, porte: true, graine: 61 });
  const texCote = textureFacade(6, 6, { mur: '#e8d3b0', bois: '#5a3a22', volets: '#3f6f5f', colombages: false, etages: 2, porte: false, graine: 62 });
  const m = (map) => new THREE.MeshLambertMaterial({ map });
  const mur = (l, defaut) => {
    const map = murAvecFenetres('facade_gare', l, 6, 1);
    return map ? materiauMur(map) : m(defaut);
  };
  const face = mur(16, tex);
  const cote = mur(6, texCote);
  const corps = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 6), [cote, cote, plat('#555'), plat('#555'), face, face]);
  corps.position.y = 3;
  // La façade en image des deux côtés : côté parvis (nord) et côté caméra (sud, vers les voies).
  const facade = panneau('facade_gare', 9, { ombre: false });
  if (facade) {
    facade.position.z = 3.03;
    const dos = facade.clone();
    dos.position.z = -3.03;
    dos.rotation.y = Math.PI;
    const horloge = aiguilles(0.36);
    horloge.position.set(0, 5.1, -3.06);
    horloge.rotation.y = Math.PI;
    g.add(facade, dos, horloge);
    g.userData.horloges = [horloge];
  }
  const toit = new THREE.Mesh(geometrieToit(16.6, 7, 2.6), [
    new THREE.MeshLambertMaterial({ map: image('toit_ardoise', 16.6 / 4, 7 / 4) ?? textureToit(16.6, 7, '#3f5a4a', 3) }),
    murNu('facade_gare') ? materiauMur(murNu('facade_gare')) : plat('#e8d3b0'),
  ]);
  toit.position.y = 6;
  g.add(corps, toit);
  // Horloge.
  const cadran = texturePixel(32, 32, (ctx) => {
    ctx.fillStyle = '#f8f4e8';
    ctx.beginPath();
    ctx.arc(16, 16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#222';
    for (let i = 0; i < 12; i++) ctx.fillRect(16 + Math.cos((i / 12) * Math.PI * 2) * 11 - 1, 16 + Math.sin((i / 12) * Math.PI * 2) * 11 - 1, 2, 2);
    ctx.fillRect(15, 6, 2, 10);
    ctx.fillRect(16, 15, 7, 2);
  });
  const horloge = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), new THREE.MeshLambertMaterial({ map: cadran }));
  horloge.position.set(0, 7.2, 3.3);
  const fronton = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3, 0.4), plat('#e8d3b0'));
  fronton.position.set(0, 7, 3.05);
  if (!facade) g.add(fronton, horloge);
  // Marquise vitrée sur poteaux.
  const marquise = boite(14, 0.15, 2.4, '#5a7a6a');
  marquise.position.set(0, 3.3, 4.2);
  g.add(marquise);
  for (const x of [-6.5, -2, 2, 6.5]) {
    const poteau = boite(0.18, 3.3, 0.18, '#3a4a42');
    poteau.position.set(x, 1.65, 5.2);
    g.add(poteau);
  }
  const porte = boite(2.4, 2.6, 0.15, '#4e3220');
  porte.position.set(0, 1.3, 3.06);
  if (!facade) g.add(porte);
  g.rotation.y = Math.PI; // la porte regarde le nord
  return ombres(g);
}

// ---------------------------------------------------------------------------
// Petits éléments
// ---------------------------------------------------------------------------

function etal(couleur1, couleur2, marchandise) {
  const g = new THREE.Group();
  const table = boite(3.2, 0.9, 1.4, '#7a4e2c');
  table.position.y = 0.45;
  g.add(table);
  for (const [x, z] of [
    [-1.5, -0.6],
    [1.5, -0.6],
    [-1.5, 0.6],
    [1.5, 0.6],
  ]) {
    const pied = boite(0.12, 2.6, 0.12, '#5a3a22');
    pied.position.set(x, 1.3, z);
    g.add(pied);
  }
  const rayures = texturePixel(32, 8, (ctx, W, H) => {
    for (let x = 0; x < W; x += 4) {
      ctx.fillStyle = (x / 4) % 2 ? couleur1 : couleur2;
      ctx.fillRect(x, 0, 4, H);
    }
  });
  const store = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 2.0), new THREE.MeshLambertMaterial({ map: rayures }));
  store.position.set(0, 2.65, 0.1);
  store.rotation.x = 0.18;
  g.add(store);
  // Marchandises : petits tas colorés.
  for (let i = 0; i < 6; i++) {
    const tas = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), plat(marchandise[i % marchandise.length]));
    tas.position.set(-1.25 + i * 0.5, 1.0, (i % 2) * 0.3 - 0.1);
    tas.scale.y = 0.7;
    g.add(tas);
  }
  return ombres(g);
}

function banc() {
  const g = new THREE.Group();
  const assise = boite(1.8, 0.12, 0.5, '#8a5a34');
  assise.position.y = 0.5;
  const dossier = boite(1.8, 0.5, 0.1, '#8a5a34');
  dossier.position.set(0, 0.85, -0.22);
  g.add(assise, dossier);
  for (const x of [-0.75, 0.75]) {
    const pied = boite(0.1, 0.5, 0.45, '#3a3a40');
    pied.position.set(x, 0.25, 0);
    g.add(pied);
  }
  return ombres(g);
}

function reverbere() {
  // En image (planche « objets_guilde ») si elle existe, sinon en volumes.
  const tourne = lampadaire('reverbere_magnolia', T.reverbere_magnolia, 1.05);
  const g = new THREE.Group();
  if (tourne) {
    g.add(tourne, ombreDouce(1.7, 1.2, 0.55));
    return g;
  }
  const poteau = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3, 6), plat('#2f3a3a'));
  poteau.position.y = 1.5;
  const tete = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a0).multiplyScalar(1.3) }));
  tete.position.y = 3.2;
  const chapeau = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.3, 4), plat('#2f3a3a'));
  chapeau.position.y = 3.6;
  chapeau.rotation.y = Math.PI / 4;
  g.add(poteau, tete, chapeau);
  return ombres(g);
}

function massifFleurs(l, p, graine) {
  // En images : un bac de fleurs rond pour un petit massif, des jardinières alignées pour un long.
  if (T.massif_fleurs && T.jardiniere) {
    const g = new THREE.Group();
    if (l <= 3.5) {
      g.add(panneau('massif_fleurs', Math.min(2.6, l * 0.85)));
      return g;
    }
    const n = Math.max(1, Math.round(l / 2.3));
    for (let i = 0; i < n; i++) {
      const j = panneau('jardiniere', l / n);
      j.position.x = -l / 2 + (i + 0.5) * (l / n);
      g.add(j);
    }
    return g;
  }
  const hasard = hasardGraine(graine);
  const tex = texturePixel(l * 8, p * 8, (ctx, W, H) => {
    ctx.fillStyle = '#3f7a3a';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H * 0.25; i++) {
      ctx.fillStyle = ['#e85d75', '#f2d14b', '#f5f5f5', '#c86bd8', '#4a8a40', '#2f5e33'][Math.floor(hasard() * 6)];
      ctx.fillRect(Math.floor(hasard() * W), Math.floor(hasard() * H), 1, 1);
    }
  });
  const g = new THREE.Group();
  const bord = boite(l + 0.2, 0.4, p + 0.2, '#9a958a');
  bord.position.y = 0.2;
  const terre = new THREE.Mesh(new THREE.BoxGeometry(l, 0.12, p), new THREE.MeshLambertMaterial({ map: tex }));
  terre.position.y = 0.42;
  g.add(bord, terre);
  return ombres(g);
}

function barque(couleur) {
  // En image (barque à rames, ou la bleue), un peu enfoncée dans l'eau ; sinon en volumes.
  const nom = ['#2a6a8a', '#3f6f8f'].includes(couleur) ? 'barque_bleue' : 'barque_rames';
  const image = panneau(nom, 2.9, { ombre: false });
  if (image) {
    const groupe = new THREE.Group();
    image.position.y = -0.18;
    groupe.add(image);
    // Sens de la proue dans l'image : la barque bleue regarde à gauche, celle à rames à droite.
    groupe.userData.versDroite = nom !== 'barque_bleue';
    return groupe;
  }
  const g = new THREE.Group();
  const coque = boite(2.6, 0.45, 1.1, couleur);
  coque.position.y = 0.22;
  const proue = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 4), plat(couleur));
  proue.rotation.z = -Math.PI / 2;
  proue.rotation.x = Math.PI / 4;
  proue.scale.set(1, 1, 0.75);
  proue.position.set(1.7, 0.22, 0);
  const interieur = boite(2.3, 0.1, 0.8, '#c9a46a');
  interieur.position.y = 0.42;
  const banc1 = boite(0.3, 0.08, 0.9, '#8a5a34');
  banc1.position.set(0, 0.5, 0);
  g.add(coque, proue, interieur, banc1);
  return ombres(g);
}

/**
 * Petite volée de pigeons qui picorent, se promènent et s'envolent quand on approche.
 * Planche assets/textures/fairy/pigeon.png (4 × 4 cases de 64 px) :
 *   ligne 0 de face · 1 marche vers la gauche · 2 marche vers la droite ·
 *   3 picore (2 images, tête à gauche) puis s'envole (2 images, battements d'ailes).
 * Sans la planche, des pigeons en volumes.
 */
function pigeons(nombre, centre, rayon) {
  if (!T.pigeon) return pigeonsVolumes(nombre, centre, rayon);
  const g = new THREE.Group();
  const volee = creerVolee({ nombre, centre, rayon });
  const taille = 0.9;
  const geo = new THREE.PlaneGeometry(taille, taille);
  geo.translate(0, taille / 2, 0);
  const images = volee.oiseaux.map(() => {
    const tex = T.pigeon.clone();
    tex.repeat.set(0.25, 0.25);
    tex.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
    mesh.castShadow = true;
    g.add(mesh);
    return { mesh, tex };
  });
  // Jeu à 2 : la scène d'exploration règle `autres` et `autorite`, et envoie les changements (voir brancherPartage).
  const partage = { autres: [], autorite: true, exporter: volee.exporter, appliquer: volee.appliquer };
  g.userData.partage = partage;
  return {
    objet: g,
    mettreAJour(dt, joueur) {
      volee.mettreAJour(dt, joueur ? [joueur, ...partage.autres] : partage.autres, partage.autorite);
      volee.oiseaux.forEach((p, i) => {
        const { mesh, tex } = images[i];
        const image = (ligne, colonne) => tex.offset.set(colonne * 0.25, 1 - (ligne + 1) * 0.25);
        const pos = volee.position(p);
        mesh.visible = Boolean(pos);
        if (!pos) return;
        mesh.position.set(pos.x, pos.y, pos.z);
        mesh.scale.x = 1;
        if (p.etat === 'marche') {
          const deCote = Math.abs(p.but.x - p.x) > Math.abs(p.but.z - p.z) * 0.6;
          image(deCote ? (p.gauche ? 1 : 2) : 0, Math.floor(p.horloge * 8) % 4);
        } else if (p.etat === 'regarde') image(p.gauche ? 1 : 2, 0);
        else {
          // La planche picore et vole tête à gauche.
          if (p.etat === 'vole') image(3, 2 + (Math.floor(p.horloge * 10) % 2));
          else image(3, Math.floor(p.horloge * 3.5) % 2);
          mesh.scale.x = p.gauche ? 1 : -1;
        }
      });
    },
  };
}

/** Pigeons en volumes (sans la planche). */
function pigeonsVolumes(nombre, centre, rayon) {
  const g = new THREE.Group();
  const oiseaux = [];
  const corps = plat('#8a8f9a');
  const tete = plat('#5f6f7a');
  for (let i = 0; i < nombre; i++) {
    const o = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.3), corps);
    c.position.y = 0.12;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), tete);
    t.position.set(0, 0.24, 0.15);
    o.add(c, t);
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * rayon;
    const base = new THREE.Vector3(centre[0] + Math.cos(angle) * r, 0, centre[1] + Math.sin(angle) * r);
    o.position.copy(base);
    o.rotation.y = Math.random() * Math.PI * 2;
    g.add(o);
    oiseaux.push({ o, base, phase: Math.random() * 10, envol: 0 });
  }
  return {
    objet: g,
    mettreAJour(dt, joueur) {
      for (const p of oiseaux) {
        p.phase += dt;
        const pres = joueur && Math.hypot(joueur.x - p.base.x, joueur.z - p.base.z) < 2.2;
        if (pres) p.envol = Math.min(1, p.envol + dt * 1.5);
        else p.envol = Math.max(0, p.envol - dt * 0.25);
        p.o.position.y = p.envol * 5 + (p.envol ? 0 : Math.max(0, Math.sin(p.phase * 9)) * 0.04);
        p.o.position.x = p.base.x + p.envol * 3 * Math.cos(p.phase);
        p.o.position.z = p.base.z + p.envol * 3 * Math.sin(p.phase);
        if (!p.envol) p.o.rotation.x = Math.sin(p.phase * 4) > 0.7 ? 0.5 : 0; // picore
      }
    },
  };
}

/** Fumée qui monte des cheminées. */
function fumees(points) {
  const n = points.length * 8;
  const positions = new Float32Array(n * 3);
  const vies = new Float32Array(n);
  for (let i = 0; i < n; i++) vies[i] = Math.random() * 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  // Une bouffée ronde en gros pixels (sans image, un point est un carré).
  const bouffee = texturePixel(8, 8, (ctx) => {
    ctx.clearRect(0, 0, 8, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 0, 4, 8);
    ctx.fillRect(0, 2, 8, 4);
    ctx.fillRect(1, 1, 6, 6);
  });
  const mat = new THREE.PointsMaterial({ map: bouffee, color: 0xe8e8ee, size: 0.55, transparent: true, opacity: 0.45, depthWrite: false });
  // La fumée disparaît tout près de la caméra, où elle ferait une grosse tache sur l'écran.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vLoin;\n${shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvLoin = smoothstep(9.0, 14.0, -mvPosition.z);')}`;
    shader.fragmentShader = `varying float vLoin;\n${shader.fragmentShader.replace('#include <map_particle_fragment>', '#include <map_particle_fragment>\ndiffuseColor.a *= vLoin;')}`;
  };
  const objet = new THREE.Points(geo, mat);
  return {
    objet,
    mettreAJour(dt) {
      for (let i = 0; i < n; i++) {
        vies[i] += dt;
        if (vies[i] > 4) vies[i] = 0;
        const s = points[i % points.length];
        const t = vies[i];
        positions[i * 3] = s.x + t * 0.35 + Math.sin(t * 2 + i) * 0.1;
        positions[i * 3 + 1] = s.y + t * 0.9;
        positions[i * 3 + 2] = s.z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------
// La ville
// ---------------------------------------------------------------------------

/**
 * Construit la ville dans la scène.
 * @param {THREE.Scene} scene
 * @param {{ banniere: { texte, couleur }, textures?: Record<string, THREE.Texture> }} donnees
 * @returns {{ carte, fontaine, chapelle, gare, mettreAJour(dt, joueur) }}
 */
export function construireVille(scene, { banniere, textures = {}, textes = {} }) {
  T = textures;
  scene.background = new THREE.Color(0x9fd0f0);
  scene.fog = new THREE.Fog(0x9fd0f0, 40, 90);

  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x5a4a38, 1.15));
  const soleil = new THREE.DirectionalLight(0xfff0d0, 2.1);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);

  const carte = { zones: ZONES_VILLE, obstacles: [], hauteurSol: (x, z) => hauteurSolVille(x, z) + hauteurMarches(x, z), hauteurMax: PONT.sommet };
  const animes = [];
  const masquables = []; // bâtiments (seuls ceux marqués « devant » s'effacent, voir mettreAJour)
  const cheminees = [];

  function poser(objet, x, z, y = 0) {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  }

  function ajouterBatiment(objet, x, z, largeurX, profondeurZ, devant = false) {
    poser(objet, x, z);
    const materiaux = [];
    objet.traverse((o) => {
      if (!o.isMesh) return;
      // Chaque bâtiment a ses propres matériaux, pour pouvoir s'effacer seul.
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      for (const m of [o.material].flat()) materiaux.push(m);
    });
    masquables.push({ objet, materiaux, devant, x1: x - largeurX / 2, x2: x + largeurX / 2, z1: z - profondeurZ / 2, z2: z + profondeurZ / 2, opacite: 1 });
    if (objet.userData.cheminee) cheminees.push(objet.localToWorld(objet.userData.cheminee.clone()));
  }

  /** Arbre ou buisson en volume (qui se balance), sinon l'arbre dessiné en code ; avec son obstacle. */
  function planter(nom, x, z, largeur, rayon = 0.5) {
    const objet = vegetal(nom, largeur) ?? (nom.startsWith('buisson') ? null : arbre(largeur / 3, '#4a8a40'));
    if (objet) poser(objet, x, z);
    if (rayon) carte.obstacles.push({ x, z, r: rayon });
    // Un grand arbre du quartier sud, plein et large, cacherait le joueur juste derrière lui : il s'efface.
    if (objet?.material && z > 24 && !nom.startsWith('buisson')) {
      const d = largeur * 0.3;
      masquables.push({ objet, materiaux: [objet.material], devant: true, marge: 0.6, portee: 5, x1: x - d, x2: x + d, z1: z, z2: z, opacite: 1 });
    }
    return objet;
  }

  // Devant chaque porte : ni herbe ni fleurs sur la marche.
  const seuils = [];
  /**
   * Arbre planté au milieu des pavés : un carré de terre herbue bordé de pierre, assez grand pour toutes ses racines
   * (demande d'Emmanuel : aucune racine sur les pavés).
   */
  function planterEnBac(nom, x, z, largeur) {
    const pied = piedArbre(nom, largeur);
    const [dl, dp] = [pied.x + 0.3, pied.z + 0.32];
    const bac = new THREE.Group();
    const [e, h] = [0.24, 0.34];
    for (const [longueur, tour, bx, bz] of [
      [dl * 2 + e, 0, 0, dp],
      [dl * 2 + e, 0, 0, -dp],
      [dp * 2 - e, Math.PI / 2, dl, 0],
      [dp * 2 - e, Math.PI / 2, -dl, 0],
    ]) {
      const bord = boite(longueur, h, e, matPierre(longueur, h, '#a59f92'));
      bord.rotation.y = tour;
      bord.position.set(bx, h / 2, bz);
      bac.add(bord);
    }
    const herbe = image('sol_herbe', dl / 3, dp / 3) ?? textureSol('herbe', 64, 5);
    const terre = new THREE.Mesh(new THREE.PlaneGeometry(dl * 2, dp * 2), new THREE.MeshLambertMaterial({ map: herbe }));
    terre.rotation.x = -Math.PI / 2;
    terre.position.y = h - 0.08;
    const ombre = ombreDouce(dl * 2 + 1.1, dp * 2 + 1.1, 0.5);
    bac.add(terre, ombre);
    poser(bac, x, z);
    const objet = planter(nom, x - pied.decalage, z, largeur, 0);
    if (objet) objet.position.y = h - 0.08;
    carte.obstacles.push({ x1: x - dl - e / 2, z1: z - dp - e / 2, x2: x + dl + e / 2, z2: z + dp + e / 2 });
  }

  function poserMaison(def, x, z, devant = false) {
    const m = maison(def);
    m.objet.updateMatrixWorld();
    ajouterBatiment(m.objet, x, z, m.largeurX, m.profondeurZ, devant);
    m.objet.updateMatrixWorld(true);
    const s = m.objet.localToWorld(m.porte);
    seuils.push({ x: s.x, z: s.z, r: 1.15 });
    if (m.objet.userData.cheminee) cheminees[cheminees.length - 1] = m.objet.localToWorld(m.objet.userData.cheminee.clone());
  }

  // ---------- Sols ----------
  const PAS_HERBE = 6; // une image d'herbe couvre 6 unités
  // L'herbe partout, sauf dans le lit du canal.
  const alentour = SOLS_MAGNOLIA[VARIANTE];
  const trous = alentour?.trous ?? [];
  const pelouses = [[-90, CANAL.z1], [CANAL.z2, 80]].flatMap(([z1, z2]) => decouper({ x1: -80, z1, x2: 80, z2 }, trous));
  for (const { x1, z1, x2, z2 } of pelouses) {
    // Calée sur le monde : la lisière (plus bas) prolonge exactement le même dessin.
    const herbe = calerAuMonde(image('sol_herbe') ?? textureSol('herbe', 64, 5), x1, z1, x2, z2, PAS_HERBE);
    const pelouse = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshLambertMaterial({ map: herbe }));
    pelouse.rotation.x = -Math.PI / 2;
    pelouse.position.set((x1 + x2) / 2, -0.02, (z1 + z2) / 2);
    pelouse.receiveShadow = true;
    scene.add(pelouse);
  }

  const rectsPaves = [];
  const rues = [];
  const pave = (x1, z1, x2, z2, graine = 3, hauteur = null) => {
    if (alentour && hauteur === null) {
      x1 = Math.max(x1, -33.2);
      x2 = Math.min(x2, 33.2);
    }
    rectsPaves.push({ x1: x1 - 0.3, z1: z1 - 0.3, x2: x2 + 0.3, z2: z2 + 0.3 });
    rues.push({ x1, z1, x2, z2 });
    const tex = calerAuMonde(image('sol_paves') ?? textureSol('pave', 64, graine), x1, z1, x2, z2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshLambertMaterial({ map: tex, color: T.sol_paves ? '#ffffff' : '#efe6d8' }));
    m.rotation.x = -Math.PI / 2;
    // Les rues se recouvrent : chacune a sa hauteur, sinon le sol tremble quand la caméra bouge.
    m.position.set((x1 + x2) / 2, hauteur ?? (rectsPaves.length - 1) * 0.0015, (z1 + z2) / 2);
    m.receiveShadow = true;
    scene.add(m);
  };
  // Les rues pavées (un peu plus larges que les zones de marche).
  pave(-14, -44, 14, -28.5);
  pave(-5, -29, 5, 10);
  pave(-18, -10, 19, 9.2);
  pave(-34, -8, -17, 8);
  pave(-34, 9.2, 34, 14);
  pave(-34, 19, 34, 23.6);
  pave(-5, 23.5, 5, 40);
  pave(-26, 23.5, -6, 27.5);
  for (const r of alentour?.paves ?? []) pave(r.x1, r.z1, r.x2, r.z2, 3, 0.013);
  // Allées du parc en terre.
  const terre = textureSol('terre', 64, 9);
  terre.repeat.set(23 / 4, 2 / 4);
  const allee = new THREE.Mesh(new THREE.PlaneGeometry(23, 2), new THREE.MeshLambertMaterial({ map: terre }));
  allee.rotation.x = -Math.PI / 2;
  allee.position.set(18.5, 0.005, 27);
  scene.add(allee);

  // ---------- Canal ----------
  const eauTex =
    image('eau_canal') ??
    texturePixel(64, 64, (ctx, W, H) => {
      ctx.fillStyle = '#3d7fb0';
      ctx.fillRect(0, 0, W, H);
      const hasard = hasardGraine(4);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = hasard() < 0.5 ? '#5a9ccc' : '#9fd2f0';
        ctx.fillRect(Math.floor(hasard() * W), Math.floor(hasard() * H), 3 + Math.floor(hasard() * 5), 1);
      }
    });
  eauTex.wrapS = eauTex.wrapT = THREE.RepeatWrapping;
  eauTex.repeat.set(T.eau_canal ? 24 : 30, T.eau_canal ? 1 : 2.5);
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(120, CANAL.z2 - CANAL.z1), new THREE.MeshLambertMaterial({ map: eauTex, emissive: 0x10304a, emissiveIntensity: 0.4 }));
  eau.rotation.x = -Math.PI / 2;
  eau.position.set(0, -0.6, (CANAL.z1 + CANAL.z2) / 2);
  scene.add(eau);
  animes.push((dt) => {
    eauTex.offset.x += dt * 0.03;
    eauTex.offset.y = Math.sin(performance.now() / 1500) * 0.02;
  });
  // Lit du canal (pour cacher l'herbe sous l'eau) et quais de pierre.
  const lit = boite(120, 0.1, CANAL.z2 - CANAL.z1, '#2a4a5a');
  poser(lit, 0, (CANAL.z1 + CANAL.z2) / 2, -0.7);
  for (const z of [CANAL.z1, CANAL.z2]) {
    const bord = image('bord_canal', 120 / 1.5, 1);
    if (VARIANTE === 'canaux') {
      for (const [a, b] of [[-60, -37.2], [-33.2, 33.2], [37.2, 60]]) poser(boite(b - a, 0.75, 0.5, new THREE.MeshLambertMaterial({ map: image('bord_canal', (b - a) / 1.5, 1) })), (a + b) / 2, z, -0.3);
    } else {
    const quai = boite(120, 0.75, 0.5, bord ? new THREE.MeshLambertMaterial({ map: bord }) : '#9a958a');
    poser(quai, 0, z, -0.3);
    }
    // Petit muret le long de l'eau, sauf aux ponts.
    for (const [a, b] of [
      ...(VARIANTE === 'canaux' ? [[-60, -37.2], [-33.2, -22.5], [2.5, 33.2], [37.2, 60]] : [[-60, -22.5], [2.5, 60]]),
      [-17.5, -2.5],
    ]) {
      const pierres = image('bord_canal', (b - a) / 1.1, 0.5);
      const muret = boite(b - a, 0.55, 0.35, pierres ? new THREE.MeshLambertMaterial({ map: pierres }) : '#b0aa9c');
      poser(muret, (a + b) / 2, z + (z === CANAL.z1 ? -0.1 : 0.1), 0.27);
    }
  }
  // Les ponts bombés : on monte dessus, les barques passent sous l'arche (forme dans profilPont.js).
  for (const xc of PONTS_X) {
    poser(construirePont({ paves: T.sol_paves, quai: T.bord_canal, materiau: materiauMur }), xc, 0);
    for (const s of [-1, 1]) {
      const x = xc + s * 2.4;
      poser(reverbere(), x, PONT.z1, 1.04);
      // Les parapets dépassent sur les quais : on contourne le pied du pont.
      carte.obstacles.push({ x1: x - 0.3, z1: PONT.z1 - 0.3, x2: x + 0.3, z2: CANAL.z1 });
      carte.obstacles.push({ x1: x - 0.3, z1: CANAL.z2, x2: x + 0.3, z2: PONT.z2 + 0.3 });
    }
  }
  // Barques qui vont et viennent.
  const barques = [
    { b: barque('#8a4a2a'), x: -10, vitesse: 1.1, z: 15.4 },
    { b: barque('#2a6a8a'), x: 14, vitesse: -0.8, z: 17.6 },
  ];
  for (const b of barques) {
    poser(b.b, b.x, b.z, -0.62);
  }
  animes.push((dt) => {
    for (const b of barques) {
      b.x += b.vitesse * dt;
      if (b.x > 34 || b.x < -34) b.vitesse *= -1;
      b.b.position.x = b.x;
      b.b.position.y = -0.62 + Math.sin(performance.now() / 600 + b.z) * 0.04;
      // La proue toujours vers l'avant (l'image est retournée quand il le faut).
      b.b.rotation.y = b.vitesse > 0 === (b.b.userData.versDroite ?? true) ? 0 : Math.PI;
    }
  });

  // ---------- La guilde ----------
  const guilde = batimentGuilde(banniere);
  ajouterBatiment(guilde, 0, -47, 22, 10);
  if (guilde.userData.animerBanniere) animes.push(guilde.userData.animerBanniere);
  const posDrapeau = guilde.userData.drapeau?.geometry.attributes.position;
  const xBase = posDrapeau && Array.from({ length: posDrapeau.count }, (_, i) => posDrapeau.getX(i));
  if (posDrapeau) animes.push(() => {
    const t = performance.now() / 300;
    for (let i = 0; i < posDrapeau.count; i++) posDrapeau.setZ(i, Math.sin(t + xBase[i] * 2.5) * 0.15 * (xBase[i] + 1));
    posDrapeau.needsUpdate = true;
  });
  carte.obstacles.push({ x1: -11.6, z1: -52.5, x2: 11.6, z2: -42.3 });
  // De part et d'autre de la porte, les piliers et les poutres dépassent du mur.
  for (const s of [-1, 1]) carte.obstacles.push({ x1: s > 0 ? 2.2 : -11.6, z1: -43, x2: s > 0 ? 11.6 : -2.2, z2: -42 });
  // Les marches devant la porte restent franchissables (la porte est la sortie vers la guilde).
  for (const s of [-1, 1]) carte.obstacles.push({ x: s * 2.6, z: -41.7, r: 0.4 });
  // Haies et arbres sur la colline autour de la guilde.
  if (!VARIANTE) for (const x of [-26, -20, -15, 15, 20, 26]) planter(Math.abs(x) === 20 ? 'arbre_porte_sud' : 'cerisier', x, -48 + (x % 3), 5, 0);
  // Buissons au bord du parvis et de part et d'autre des marches.
  for (const [x, z, nom, l] of [
    [-12.2, -34, 'buisson_rond', 1.6],
    [12.2, -34, 'buisson_rond', 1.6],
    [-12.2, -38.5, 'buisson_fleuri', 2.2],
    [12.2, -38.5, 'buisson_fleuri', 2.2],
    [-5.4, -41.8, 'buisson_rond', 1.5],
    [5.4, -41.8, 'buisson_rond', 1.5],
  ])
    planter(nom, x, z, l, 0.6);
  for (const x of [-12, -8, 8, 12]) {
    const m = massifFleurs(3, 1.2, x + 50);
    poser(m, x, -31);
    carte.obstacles.push({ x1: x - 1.6, z1: -31.7, x2: x + 1.6, z2: -30.3 });
  }

  // ---------- Maisons de la Grand-Rue ----------
  let graine = 1;
  const rangee = (xc, faces, zs, l, p, etages = 2) =>
    // Les plus au nord s'effacent (tout près d'elles seulement) quand on est sur le parvis : la caméra finirait dans leur toit.
    zs.forEach((z) => poserMaison({ l, p, etages: Array.isArray(etages) ? etages[graine % etages.length] : etages, face: faces, graine: graine++ }, xc, z, z < -20 && 1.5));
  // Ouest de la Grand-Rue (portes vers l'est).
  rangee(-9.5, 'est', [-24.5, -16.5], 7, 8, [2, 3]);
  // Est de la Grand-Rue (portes vers l'ouest).
  rangee(9.5, 'ouest', [-24.5, -16.5], 7, 8, [3, 2]);
  // Au nord de la place, de part et d'autre de la Grand-Rue.
  poserMaison({ l: 8, p: 6, etages: 2, face: 'sud', graine: graine++ }, -10, -12.5);
  // C'est le magasin d'équipement : son enseigne au-dessus du store, et ses armes dans la vitrine (pas d'étal devant).
  poserMaison({ l: 8, p: 6, etages: 3, face: 'sud', graine: graine++, etalage: 'vitrine_armes', nomEnseigne: 'equipement' }, 10, -12.5);
  // Rangée derrière (décor lointain).
  rangee(-21, 'sud', [-21, -13], 8, 7, [2, 3]);
  rangee(21, 'sud', [-21], 8, 7, 3);
  poserMaison({ l: 9, p: 7, etages: 2, face: 'sud', graine: graine++ }, -28, -20);
  // L'auberge, à l'enseigne dorée.
  const enseigneAuberge = boite(1.2, 0.8, 0.1, '#e0b850');
  poser(enseigneAuberge, -5.15, -18.2, 3.2).rotation.y = Math.PI / 2;

  // ---------- Place de la fontaine ----------
  // La fontaine en image, dont l'eau ondule (voir panneau) ; sinon la fontaine en volumes.
  let fontaine = panneau('fontaine', 6.4, { eau: true });
  if (fontaine) {
    poser(fontaine, 0, 0);
    carte.obstacles.push({ x: 0, z: 0, r: 2.8 });
    // Éclaboussures là où les jets retombent dans le bassin.
    const chutes = [-1.65, -1.0, 1.0, 1.7];
    const nEclats = 64;
    const eclats = new Float32Array(nEclats * 3);
    const viesEclats = Array.from({ length: nEclats }, () => Math.random());
    const geoEclats = new THREE.BufferGeometry();
    geoEclats.setAttribute('position', new THREE.BufferAttribute(eclats, 3));
    // Chaque goutte a sa propre transparence : elle apparaît et disparaît en douceur, sans clignoter.
    const teintes = new Float32Array(nEclats * 4).fill(1);
    geoEclats.setAttribute('color', new THREE.BufferAttribute(teintes, 4));
    const nuage = new THREE.Points(
      geoEclats,
      new THREE.PointsMaterial({ color: 0xe8f8ff, map: textureGoutte(), vertexColors: true, size: 0.13, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    scene.add(nuage);
    const ecarts = Array.from({ length: nEclats }, () => (Math.random() - 0.5) * 0.9);
    animes.push((dt) => {
      for (let i = 0; i < nEclats; i++) {
        viesEclats[i] = (viesEclats[i] + dt * 1.6) % 1;
        const t = viesEclats[i];
        eclats[i * 3] = chutes[i % chutes.length] + ecarts[i] * t;
        eclats[i * 3 + 1] = 1.95 + t * 0.9 - t * t * 1.1;
        eclats[i * 3 + 2] = 0.08;
        teintes[i * 4 + 3] = Math.sin(Math.PI * t);
      }
      geoEclats.attributes.color.needsUpdate = true;
      geoEclats.attributes.position.needsUpdate = true;
    });
  } else {
    fontaine = construireFontaineVolumes();
  }
  function construireFontaineVolumes() {
    const fontaine = new THREE.Group();
    const bassin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 8), plat('#b0aa9c'));
    bassin.position.y = 0.35;
    const eauBassin = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.1, 8), new THREE.MeshLambertMaterial({ map: eauTex, emissive: 0x10304a, emissiveIntensity: 0.5 }));
    eauBassin.position.y = 0.62;
    const colonne = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2.2, 8), plat('#c8c0b0'));
    colonne.position.y = 1.5;
    const vasque = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.4, 0.4, 8), plat('#c8c0b0'));
    vasque.position.y = 2.6;
    fontaine.add(bassin, eauBassin, colonne, vasque);
    // Le lys au sommet : six pétales blancs autour d'un cœur doré.
    for (let i = 0; i < 6; i++) {
      const petale = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 5), plat('#f4f1ea'));
      const a = (i / 6) * Math.PI * 2;
      petale.position.set(Math.cos(a) * 0.25, 3.25, Math.sin(a) * 0.25);
      petale.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      fontaine.add(petale);
    }
    const coeur = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd860 }));
    coeur.position.y = 3.2;
    fontaine.add(coeur);
    poser(ombres(fontaine), 0, 0);
    carte.obstacles.push({ x: 0, z: 0, r: 2.8 });
    // Jets d'eau.
    const nGouttes = 120;
    const gouttes = new Float32Array(nGouttes * 3);
    const viesGouttes = Array.from({ length: nGouttes }, () => Math.random());
    const geoGouttes = new THREE.BufferGeometry();
    geoGouttes.setAttribute('position', new THREE.BufferAttribute(gouttes, 3));
    const jets = new THREE.Points(geoGouttes, new THREE.PointsMaterial({ color: 0xd8f0ff, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false }));
    scene.add(jets);
    animes.push((dt) => {
      for (let i = 0; i < nGouttes; i++) {
        viesGouttes[i] = (viesGouttes[i] + dt * 0.8) % 1;
        const t = viesGouttes[i];
        const a = (i / nGouttes) * Math.PI * 2 * 7;
        const r = 0.3 + t * 1.6;
        gouttes[i * 3] = Math.cos(a) * r;
        gouttes[i * 3 + 1] = 3.0 + t * 1.2 - t * t * 3.4;
        gouttes[i * 3 + 2] = Math.sin(a) * r;
      }
      geoGouttes.attributes.position.needsUpdate = true;
    });
    return fontaine;
  }
  // Bancs, réverbères, arbres et massifs autour de la place.
  for (const [x, z, rot] of [
    [-7, -6.5, 0],
    [7, -6.5, 0],
    [-7, 6.8, Math.PI],
    [7, 6.8, Math.PI],
  ]) {
    // En image (toujours de face), sinon en volumes.
    const b = panneau('banc', 2) ?? banc();
    if (!T.banc) b.rotation.y = rot;
    poser(b, x, z);
    carte.obstacles.push({ x1: x - 1, z1: z - 0.35, x2: x + 1, z2: z + 0.35 });
  }
  for (const [x, z] of [
    [-5, -5],
    [5, -5],
    [-5, 5],
    [5, 5],
    [-15.5, -8],
    [15.5, -8],
  ]) {
    poser(reverbere(), x, z);
    carte.obstacles.push({ x, z, r: 0.2 });
  }
  // Le poteau indicateur au coin de la place.
  const indicateur = panneau('poteau_indicateur', 1.5);
  if (indicateur) {
    poser(indicateur, -4.2, 8.7);
    carte.obstacles.push({ x: -4.2, z: 8.7, r: 0.3 });
  }
  planterEnBac('cerisier', -15.2, -5, 4.2);
  planterEnBac('cerisier', 15.6, -5, 4.2);
  planter('buisson_baies', -16.3, 6.6, 2.2, 0.7);
  planter('buisson_fleuri', 17.6, 6.4, 2.2, 0.7);
  // Massifs fleuris au sud de la place (le passage vers le canal se fait par la Grand-Rue).
  for (const [x1, x2] of [
    [-17, -5],
    [5, 18],
  ]) {
    const m = massifFleurs(x2 - x1 - 0.4, 1, Math.round(x1 * 7));
    poser(m, (x1 + x2) / 2, 9.4);
  }
  const pigeonsPlace = pigeons(9, [-7.5, -2], 2.2);
  const pigeonsParvis = pigeons(5, [-5, -35], 2);
  scene.add(pigeonsParvis.objet);
  scene.add(pigeonsPlace.objet);
  const petales = particulesFlottantes({ nombre: 70, boite: [36, 6, 22], centre: [0, 3, 0], couleur: 0xffd0e0, taille: 0.1 });
  scene.add(petales.objet);

  // ---------- Rue du marché ----------
  // Les étals en image (fruits, légumes, armes, magie, jouets), sinon en volumes.
  const etals = [
    [-28.5, -5.6, 'etal_marche', '#c8342c', '#f4efe2', ['#4a8a40', '#e8553d', '#f2d14b']],
    [-23.5, -5.6, 'etal_legumes', '#3f6f8f', '#f4efe2', ['#e85d75', '#f2a03b', '#c86bd8']],
    [-18.5, -5.6, 'etal_armes', '#3f8a3a', '#f4efe2', ['#8ac8e8', '#d8d8e0', '#5a7a9a']],
    [-19.5, 5.9, 'etal_magie', '#c86bd8', '#f4efe2', ['#f5f5f5', '#e85d75', '#f2d14b']],
    [-26, 5.9, 'etal_goodies', '#e0b850', '#7a4e2c', ['#c88a4a', '#a8683a', '#e8c890']],
    // Deux étals de plus sur la place, de part et d'autre de la fontaine.
    [-11.8, 4.6, 'etal_legumes'],
    [11.8, 3.2, 'etal_goodies'],
  ];
  for (const [x, z, nom, c1, c2, marchandise] of etals) {
    let e = etalEnVolume(nom, T[nom], 3.6);
    if (!e && c1) {
      e = etal(c1, c2, marchandise);
      if (z > 0) e.rotation.y = Math.PI;
    }
    if (!e) continue;
    poser(e, x, z);
    carte.obstacles.push({ x1: x - 1.7, z1: z - 0.8, x2: x + 1.7, z2: z + 0.8 });
  }
  for (const [x, z] of [
    [-30, -2],
    [-30.2, 1],
    [-17.5, 1.5],
  ]) {
    const t = new THREE.Group();
    const bois = image('caisse');
    const c = bois ? boite(0.8, 0.8, 0.8, new THREE.MeshLambertMaterial({ map: bois, alphaTest: 0.5, alphaToCoverage: true })) : boite(0.8, 0.6, 0.8, '#9a6a3e');
    c.position.y = bois ? 0.4 : 0.3;
    t.add(c);
    poser(ombres(t), x, z);
    carte.obstacles.push({ x, z, r: 0.55 });
  }
  // Maisons au nord et au sud du marché.
  rangee(-24, 'sud', [], 0, 0);
  poserMaison({ l: 7, p: 6, etages: 2, face: 'sud', graine: graine++ }, -28, -11);
  poserMaison({ l: 6, p: 6, etages: 3, face: 'sud', graine: graine++ }, -21, -11);
  // Côté canal : des buissons plutôt qu'une maison, pour que l'on voie le marché.
  for (const [x, nom, l] of [
    [-30, 'buisson_rond', 1.6],
    [-28.6, 'buisson_baies', 2.2],
    [-23, 'buisson_fleuri', 2.2],
    [-17.2, 'buisson_rond', 1.6],
  ])
    planter(nom, x, 8.2, l, 0.6);

  // ---------- Cathédrale ----------
  const ch = chapelle();
  ajouterBatiment(ch, 27, -5, 9, 16);
  carte.obstacles.push({ x1: 22.3, z1: -13.2, x2: 31.7, z2: 3.2 });
  for (const hor of ch.userData.horloges ?? []) animes.push(hor.userData.mettreAJour);
  // Son parvis, entre deux buissons et deux cerisiers.
  planter('buisson_rond', 21.2, 4.2, 1.6, 0.6);
  planter('buisson_rond', 32.6, 4.2, 1.6, 0.6);
  planter('cerisier', 20.5, -2.5, 4, 0.5);
  if (!VARIANTE) planter('cerisier', 34.5, -1.5, 4.6, 0.5);

  // ---------- Au sud du canal ----------
  const g = gare();
  // La gare borde le sud de son parvis : elle s'efface quand on y marche, sinon elle le cacherait en entier.
  ajouterBatiment(g, -17, 30.5, 16, 6, true);
  for (const hor of g.userData.horloges ?? []) animes.push(hor.userData.mettreAJour);
  carte.obstacles.push({ x1: -25.2, z1: 27.3, x2: -8.8, z2: 34 });
  // Rails derrière la gare.
  for (const dz of [-0.6, 0.6]) {
    const rail = boite(80, 0.1, 0.1, '#5a5a62');
    poser(rail, -20, 36 + dz, 0.05);
  }
  for (let x = -60; x < 20; x += 1.2) poser(boite(0.3, 0.06, 1.8, '#5a3a22'), x, 36, 0.02);
  // Maisons du quartier sud.
  poserMaison({ l: 6, p: 6, etages: 2, face: 'nord', graine: graine++ }, -29, 28, Boolean(VARIANTE));
  poserMaison({ l: 7, p: 6, etages: 3, face: 'est', graine: graine++ }, -8.5, 32, true);
  poserMaison({ l: 7, p: 6, etages: 2, face: 'ouest', graine: graine++ }, 8.5, 35, true);
  // Le parc : arbres, bancs, massifs, kiosque.
  // Les grands arbres sur les bords du parc (au nord, ils cacheraient le quai), des buissons ailleurs.
  for (const [x, z, e, nom] of [
    [29.4, 24.9, 1.2, 'saule_pleureur'],
    [28.6, 30.8, 1.2, 'cerisier'],
    [8.2, 30.4, 1.1, 'arbre_porte_sud'],
  ])
    planter(nom, x, z, e * 3.6, 0.5 * e);
  for (const [x, z, nom, l] of [
    [6.9, 28.7, 'buisson_fleuri', 2.2],
    [27.5, 30.4, 'buisson_baies', 2.2],
    [11.5, 31.4, 'buisson_rond', 1.6],
    [10, 24.4, 'buisson_fleuri', 2.2],
    [24.5, 24.2, 'buisson_baies', 2.2],
    [17, 31.4, 'buisson_fleuri', 2.2],
    [22.5, 31.4, 'buisson_rond', 1.6],
    [29.6, 28, 'buisson_rond', 1.5],
  ])
    planter(nom, x, z, l, 0.6);
  // Saules au bord du canal, aux deux bouts des quais.
  planterEnBac('saule_pleureur', -29.6, 12.5, 5);
  planterEnBac('saule_pleureur', 29.8, 21.6, 5);
  // Les deux grands arbres qui accueillent les voyageurs à la porte sud.
  planterEnBac('arbre_porte_sud', -7.2, 25, 4.6);
  planter('arbre_porte_sud', 7.2, 24.7, 4.6, 0.6);
  for (const [x, z] of [
    [13, 25],
    [24, 29.5],
  ]) {
    poser(panneau('banc', 2) ?? banc(), x, z);
    carte.obstacles.push({ x1: x - 1, z1: z - 0.35, x2: x + 1, z2: z + 0.35 });
  }
  // Le kiosque en image (planche « decors_port ») si elle existe, sinon en volumes.
  const kiosqueImage = panneau('kiosque', 6);
  const kiosque = new THREE.Group();
  if (kiosqueImage) kiosque.add(ombreKiosque(), kiosqueImage);
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.4, 8), plat('#d8d0c0'));
  socle.position.y = 0.2;
  if (!kiosqueImage) kiosque.add(socle);
  for (let i = 0; i < (kiosqueImage ? 0 : 8); i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = boite(0.15, 2.6, 0.15, '#f4efe2');
    c.position.set(Math.cos(a) * 2.1, 1.7, Math.sin(a) * 2.1);
    kiosque.add(c);
  }
  const toitKiosque = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.6, 8), plat('#5a8a6a'));
  toitKiosque.position.y = 3.8;
  if (!kiosqueImage) kiosque.add(toitKiosque);
  ajouterBatiment(ombres(kiosque), 20, 27.2, 5, 5, true);
  carte.obstacles.push({ x: 20, z: 27.2, r: 2.4 });
  const pigeonsParc = pigeons(6, [16, 26.5], 1.8);
  scene.add(pigeonsParc.objet);

  // ---------- Porte de la ville ----------
  const porteVille = new THREE.Group();
  const arche = porteMagnolia(T.porte_magnolia, { morceau: morceauImage, matPierre, boite });
  if (arche) porteVille.add(arche);
  for (const s of [-1, 1]) {
    const muraille = boite(29, 2.2, 1, matPierre(29, 2.2, '#b0aa9c'));
    muraille.position.set(s * 21.9, 1.1, 0);
    const dessus = boite(29, 0.16, 1.24, '#cdbb9a');
    dessus.position.set(s * 21.9, 2.26, 0);
    porteVille.add(muraille, dessus);
  }
  ajouterBatiment(ombres(porteVille), 0, 38, 40, 1.4, true);

  // ---------- Arbres en bordure, au loin ----------
  const hasard = hasardGraine(42);
  if (alentour) {
    poserMaison({ l: 8, p: 7, etages: 3, face: 'sud', graine: 4 }, 29, -21);
    const modeles = [[2, 0, '#b4523a'], [3, 1, '#4f6a8f'], [3, 2, '#b4523a'], [4, 1, '#b4523a'], [2, 2, '#4f6a8f'], [4, 0, '#4f6a8f']].map(([etages, facade, toit], i) => maison({ l: 7, p: 7, etages, face: 'sud', graine: facade + 3 * (i + 4), toit }).objet);
    alentoursMagnolia(scene, {
      modeles, reverbere, vegetal,
      barque: () => barqueEnVolume(T, 'barque_bois', { largeur: 3.2 }),
      matiere: (nom, rx, ry) => new THREE.MeshLambertMaterial({ map: image(nom, rx, ry) }),
      pierre: (l, h, teinte) => { const m = matPierre(l, h, teinte); m.color.set(teinte).lerp(new THREE.Color('#ffffff'), 0.45); return m; },
      sol: (nom, r, y) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(r.x2 - r.x1, r.z2 - r.z1), new THREE.MeshLambertMaterial({ map: calerAuMonde(image(nom), r.x1, r.z1, r.x2, r.z2) }));
        m.rotation.x = -Math.PI / 2;
        poser(m, (r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2, y);
      },
      eau: (r) => new THREE.MeshLambertMaterial({ map: calerAuMonde(image('eau_canal'), r.x1, r.z1, r.x2, r.z2, 5), emissive: 0x10304a, emissiveIntensity: 0.4 }),
    }, VARIANTE);
  }
  for (let i = 0; i < (alentour ? 0 : 46); i++) {
    const angle = hasard() * Math.PI * 2;
    const r = 46 + hasard() * 18;
    const taille = 1.2 + hasard() * 1.2;
    const teinte = hasard() < 0.5 ? '#3f7a3a' : '#2f6b3a';
    const nom = ['cerisier', 'arbre_porte_sud', 'saule_pleureur'][Math.floor(hasard() * 3)];
    const z = Math.sin(angle) * r * 0.9 - 6;
    const x = Math.cos(angle) * r;
    if (z > -46 && Math.abs(x) < 38) continue; // dans la ville (ou devant la caméra), ils cacheraient les rues
    const loin = vegetal(nom, taille * 3.4, { balance: taille * 0.08, ombre: false, loin: true }) ?? arbre(taille, teinte);
    poser(loin, x, z);
  }

  // L'herbe déborde sur les pavés et la terre, au lieu de s'arrêter en ligne droite.
  if (T.sol_herbe && T.sol_paves) {
    const { voile, touffes } = creerLisiere({
      zone: { x1: -40, z1: -50, x2: 40, z2: 42 },
      sols: [...rues, { x1: 7, z1: 26, x2: 30, z2: 28, terre: true }],
      neutres: [{ x1: -40, z1: CANAL.z1 - 1, x2: 40, z2: CANAL.z2 + 1 }, ...trous],
      herbe: image('sol_herbe'),
      paves: image('sol_paves'),
      pasHerbe: PAS_HERBE,
    });
    scene.add(voile, herbeHaute({ points: touffes, exclure: carte.obstacles, taille: 0.3, graine: 23 }));
  }

  // Herbe haute en volume sur les pelouses : ni sur les pavés, les parvis, le canal et les allées,
  // ni sous les bâtiments et les objets.
  scene.add(
    herbeHaute({
      zone: { x1: -40, z1: -56, x2: 40, z2: 44 },
      exclure: [
        ...rectsPaves,
        ...trous,
        ...(VARIANTE === 'terrasses' ? [-1, 1].flatMap((s) => [[33, 80, -90, 9], [33, 80, 23.6, 80], [15, 80, -90, -29]].map(([a, b, z1, z2]) => ({ x1: Math.min(s * a, s * b), x2: Math.max(s * a, s * b), z1, z2 }))) : []),
        ...seuils,
        // Parvis de la guilde, de la gare et de la cathédrale (dallés).
        { x1: -13.3, z1: -43.3, x2: 13.3, z2: -28.7 },
        { x1: -25.3, z1: 22.2, x2: -6.7, z2: 27.3 },
        { x1: 17.7, z1: 3.1, x2: 32.3, z2: 10.3 },
        { x1: -80, z1: CANAL.z1 - 1, x2: 80, z2: CANAL.z2 + 1 },
        { x1: 6.7, z1: 25.7, x2: 30.3, z2: 28.3 },
        ...carte.obstacles.map((o) => ('r' in o ? { x: o.x, z: o.z, r: o.r + 0.4 } : { x1: o.x1 - 0.3, z1: o.z1 - 0.3, x2: o.x2 + 0.3, z2: o.z2 + 0.3 })),
      ],
      densite: 2.2,
      graine: 17,
    }),
  );

  const fumee = fumees(cheminees.filter((_, i) => i % 2 === 0).slice(0, 8));
  scene.add(fumee.objet);

  return {
    carte,
    fontaine,
    chapelle: ch,
    gare: g,
    mettreAJour(dt, joueur) {
      temps.value += dt;
      for (const a of animes) a(dt);
      petales.mettreAJour(dt);
      fumee.mettreAJour(dt);
      pigeonsPlace.mettreAJour(dt, joueur);
      pigeonsParc.mettreAJour(dt, joueur);
      pigeonsParvis.mettreAJour(dt, joueur);
      if (!joueur) return;
      // Le soleil (et sa zone d'ombres) suit le joueur.
      soleil.position.set(joueur.x + 14, 30, joueur.z + 16);
      soleil.target.position.set(joueur.x, 0, joueur.z);
      // Les personnages cachés se voient en silhouette (voir SpriteAnime). Seuls les bâtiments marqués
      // « devant » (au sud d'une zone de marche, qu'ils cacheraient en entier) s'effacent.
      for (const m of masquables) {
        if (!m.devant) continue;
        // (jusqu'à 17 unités devant : la caméra, 12,5 à 16,5 derrière le joueur, finirait dans le toit)
        const pres = typeof m.devant === 'number'; // `devant` peut donner la marge, à l'est et à l'ouest
        const marge = pres ? m.devant : (m.marge ?? 4);
        const cache = joueur.z < m.z1 && joueur.z > m.z1 - (m.portee ?? 17) && joueur.x > m.x1 - marge && joueur.x < m.x2 + marge;
        const cible = !cache ? 1 : pres ? 0.06 : 0.22;
        if (m.opacite === cible) continue;
        m.opacite = cible > m.opacite ? Math.min(cible, m.opacite + dt * 3) : Math.max(cible, m.opacite - dt * 3);
        for (const mat of m.materiaux) {
          mat.transparent = m.opacite < 1;
          mat.opacity = m.opacite;
          mat.depthWrite = m.opacite >= 1;
          mat.needsUpdate = true;
        }
      }
    },
  };
}

/** Briques de décor réutilisées par les autres lieux du monde (Hargeon…). */
export const briques = {
  HAUT_STORE,
  enseigneEnVolume,
  maison,
  creerEffaceur,
  etal,
  banc,
  reverbere,
  barque,
  fumees,
  massifFleurs,
  texturePixel,
  textureSol,
  plat,
  ombres,
  boite,
  hasardGraine,
  image,
  panneau,
  vegetal,
  pigeons,
  herbeHaute,
  geometrieToit,
  matPierre,
  materiauMur,
  /** À appeler à chaque image : fait avancer les animations des panneaux (balancement, eau). */
  avancerTemps: (dt) => {
    temps.value += dt;
  },
};

/** Textures du dossier assets/ pour les briques (façades, toits…), à régler avant de construire. */
export function reglerTexturesDecor(textures) {
  T = textures;
}
