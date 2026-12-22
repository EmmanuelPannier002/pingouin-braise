/**
 * Décor de la carte du royaume : terrain en relief, mer animée, routes, et images « gonflées » en volume
 * (arbres, montagnes, villes). Les images viennent de assets/textures/fairy/carte_*.png.
 */
import * as THREE from 'three';
import { dansPolygone } from '../../engine/collisions.js';
import { filtrerDecor } from '../../engine/textures.js';
import { bruit } from './reliefCarte.js';

const TUILE = 12; // taille au sol d'une image de prairie ou de mer, en unités
const PENTES = 3; // exagération des pentes pour la lumière : vues de haut, les collines se lisent mieux
const PIXEL = 256 / TUILE; // pixels de ces images par unité : l'écume et les ombres suivent la même trame

export const IMAGES_CARTE = [
  'carte_prairie', 'carte_mer', 'carte_sable', 'carte_chemin', 'carte_arbres', 'carte_montagnes', 'carte_magnolia', 'carte_hargeon',
];

/** Où se trouve chaque dessin dans les planches de 2 × 2 cases (en pixels de l'image). */
const CASES = {
  arbreClair: ['carte_arbres', 0, 0, 128, 120],
  arbreSombre: ['carte_arbres', 128, 0, 128, 120],
  sapin: ['carte_arbres', 0, 128, 128, 120],
  sapins: ['carte_arbres', 128, 128, 128, 120],
  pic: ['carte_montagnes', 0, 0, 128, 120],
  doublePic: ['carte_montagnes', 128, 0, 128, 120],
  colline: ['carte_montagnes', 0, 128, 128, 120],
  rocher: ['carte_montagnes', 128, 128, 128, 120],
  magnolia: ['carte_magnolia', 0, 0, 256, 248],
  hargeon: ['carte_hargeon', 0, 0, 256, 248],
};

/** Bruit GLSL et uniformes communs au sol et à la mer. */
const COMMUN = /* glsl */ `
  uniform float uTemps;
  uniform sampler2D uChamp; // hauteur, distance à la mer, bois, roche
  uniform vec4 uEmprise;    // x, z, 1/largeur, 1/profondeur
  varying vec3 vMonde;
  float alea(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float bruit(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(alea(i), alea(i + vec2(1, 0)), f.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), f.x), f.y);
  }
  vec4 champ(vec2 p) { return texture2D(uChamp, (p - uEmprise.xy) * uEmprise.zw); }
  // Ombre des nuages qui passent.
  float nuages(vec2 p) {
    vec2 q = p / 15.0 - vec2(uTemps * 0.055, uTemps * 0.018);
    return 1.0 - 0.26 * smoothstep(0.56, 0.72, bruit(q) * 0.7 + bruit(q * 2.7) * 0.3);
  }
`;

/** La grille du relief, en texture lisible par le sol et la mer. */
function textureChamp(relief) {
  const { nx, nz } = relief;
  const donnees = new Uint16Array(nx * nz * 4);
  for (let k = 0; k < nx * nz; k++) {
    [relief.hauteurs[k], relief.cotes[k], relief.bois[k], relief.roche[k]].forEach((v, c) => {
      donnees[k * 4 + c] = THREE.DataUtils.toHalfFloat(v);
    });
  }
  const tex = new THREE.DataTexture(donnees, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Prépare ce que le sol et la mer partagent. */
export function preparerCarte(relief) {
  const { emprise: e, nx, nz, pas } = relief;
  return {
    uTemps: { value: 0 },
    uChamp: { value: textureChamp(relief) },
    // Les valeurs sont au centre des points de la texture : une demi-case de décalage.
    uEmprise: { value: new THREE.Vector4(e.x1 - pas / 2, e.z1 - pas / 2, 1 / (nx * pas), 1 / (nz * pas)) },
  };
}

function pixels(tex) {
  filtrerDecor(tex, { grosPixels: true });
  return tex;
}

// ---------- Le sol ----------

/** Terrain en relief, coupé en morceaux (seuls ceux que la caméra voit sont dessinés). */
export function construireSol(relief, textures, uniformes) {
  const { nx, nz, pas, emprise, hauteurs } = relief;
  const materiau = new THREE.MeshLambertMaterial({
    map: pixels(textures.carte_prairie),
    // Le sol recule un peu dans la profondeur : les ombres rondes et les routes ne s'y enfoncent pas dans les pentes.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 200,
  });
  materiau.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes, { uSable: { value: pixels(textures.carte_sable) } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMonde;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMonde = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMUN}\nuniform sampler2D uSable;`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 p = vMonde.xz;
        vec4 c = champ(p);
        vec3 herbe = texture2D(map, p / ${TUILE.toFixed(1)}).rgb;
        float grain = dot(herbe, vec3(0.3, 0.6, 0.1));
        // Grandes taches de teinte : la répétition de l'image ne se voit plus.
        float t = bruit(p / 9.0) * 0.6 + bruit(p / 23.0) * 0.4;
        herbe *= mix(vec3(0.74, 0.88, 0.80), vec3(1.10, 1.05, 0.86), t);
        herbe *= 0.90 + 0.05 * clamp(c.r, 0.0, 4.0);
        // Sous-bois et rocaille : mêmes brins, autre couleur.
        herbe = mix(herbe, herbe * vec3(0.50, 0.68, 0.62), smoothstep(0.35, 0.65, c.b + (grain - 0.4) * 0.6));
        vec3 pierre = vec3(0.50, 0.45, 0.38) * (0.45 + grain * 1.5);
        herbe = mix(herbe, pierre, smoothstep(0.45, 0.6, c.a + (grain - 0.4) * 0.8) * 0.85);
        // Plage, avec un bord d'herbe irrégulier et du sable mouillé au ras de l'eau.
        vec2 pp = floor(p * ${PIXEL.toFixed(3)}) / ${PIXEL.toFixed(3)};
        float bord = c.g + (bruit(pp * 2.5) - 0.5) * 1.6;
        vec3 sable = texture2D(uSable, p / vec2(${(TUILE / 2).toFixed(1)}, ${TUILE.toFixed(1)})).rgb;
        float berge = 1.0 - smoothstep(0.16, 0.30, c.r + (bruit(pp * 3.0) - 0.5) * 0.12);
        float plage = max(1.0 - step(2.6, bord), berge);
        vec3 lisiere = herbe * mix(0.62, 1.0, smoothstep(2.6, 3.0, bord));
        vec3 couleur = mix(lisiere, sable, step(0.5, plage));
        couleur *= mix(vec3(0.66, 0.60, 0.56), vec3(1.0), smoothstep(0.02, 0.16, c.r));
        diffuseColor.rgb *= couleur * nuages(p);
        `,
      );
  };

  const groupe = new THREE.Group();
  const CASE = 48;
  const h = (i, j) => hauteurs[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  const normale = new THREE.Vector3();
  for (let j0 = 0; j0 < nz - 1; j0 += CASE) {
    for (let i0 = 0; i0 < nx - 1; i0 += CASE) {
      const li = Math.min(CASE, nx - 1 - i0);
      const lj = Math.min(CASE, nz - 1 - j0);
      const positions = [];
      const normales = [];
      const indices = [];
      let emerge = false;
      for (let j = 0; j <= lj; j++) {
        for (let i = 0; i <= li; i++) {
          const a = i0 + i;
          const b = j0 + j;
          const y = h(a, b);
          if (y > -2.4) emerge = true;
          positions.push(emprise.x1 + a * pas, y, emprise.z1 + b * pas);
          normale.set((h(a - 1, b) - h(a + 1, b)) * PENTES, 2 * pas, (h(a, b - 1) - h(a, b + 1)) * PENTES).normalize();
          normales.push(normale.x, normale.y, normale.z);
          if (i < li && j < lj) {
            const k = j * (li + 1) + i;
            indices.push(k, k + li + 1, k + 1, k + 1, k + li + 1, k + li + 2);
          }
        }
      }
      if (!emerge) continue; // le fond de la mer ne se voit pas
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
      g.setIndex(indices);
      const m = new THREE.Mesh(g, materiau);
      m.receiveShadow = true;
      groupe.add(m);
    }
  }
  return groupe;
}

// ---------- La mer ----------

const VAGUES = /* glsl */ `
  // Houle : trois trains de vagues qui se croisent. Renvoie la hauteur (-1 à 1).
  float houle(vec2 p) {
    return sin(dot(p, vec2(0.34, 0.62)) + uTemps * 1.25) * 0.5
         + sin(dot(p, vec2(-0.55, 0.43)) + uTemps * 1.0 + 1.7) * 0.3
         + sin(dot(p, vec2(0.95, 0.25)) - uTemps * 1.6 + 0.6) * 0.2;
  }
`;

/** Mer et rivières : une nappe à hauteur 0 qui suit le joueur, visible partout où le sol descend plus bas. */
export function construireMer(textures, uniformes) {
  const forme = new THREE.PlaneGeometry(130, 96, 130, 96);
  forme.rotateX(-Math.PI / 2);
  forme.translate(0, 0, -14); // la caméra voit surtout vers le nord
  const materiau = new THREE.MeshLambertMaterial({ map: pixels(textures.carte_mer) });
  materiau.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMUN}\n${VAGUES}`)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vMonde = (modelMatrix * vec4(position, 1.0)).xyz;
        // Les vagues s'aplatissent près du bord et dans les rivières.
        transformed.y += houle(vMonde.xz) * 0.24 * smoothstep(0.3, 1.8, -champ(vMonde.xz).r);
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMUN}\n${VAGUES}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 p = floor(vMonde.xz * ${PIXEL.toFixed(3)}) / ${PIXEL.toFixed(3)};
        vec4 c = champ(p);
        float fond = -c.r;
        float mer = 1.0 - smoothstep(0.0, 1.5, c.g); // 0 dans les rivières
        float large = smoothstep(0.3, 1.8, fond);
        // Deux copies de l'image glissent l'une sur l'autre : les reflets naissent et meurent.
        vec2 onde = vec2(sin(p.y * 0.55 + uTemps * 0.9), cos(p.x * 0.45 + uTemps * 0.7)) * 0.22;
        vec3 a = texture2D(map, (p + onde + vec2(uTemps * 0.35, uTemps * 0.16)) / ${TUILE.toFixed(1)}).rgb;
        vec3 b = texture2D(map, (p - onde + vec2(4.7 - uTemps * 0.28, 7.3 + uTemps * 0.22)) / ${TUILE.toFixed(1)}).rgb;
        vec3 eau = max(a, b * 0.92);
        // Turquoise au bord, bleu profond au large.
        vec3 clair = vec3(0.10, 0.52, 0.62) + eau * vec3(0.55, 0.50, 0.35);
        eau = mix(clair, eau, smoothstep(0.15, 1.7, fond));
        // Crêtes claires et creux sombres de la houle, avec un peu d'écume au sommet.
        float v = houle(p);
        eau *= 1.0 + 0.42 * v * large;
        float crete = v + (bruit(p * 1.7) - 0.5) * 0.35;
        float moutons = step(0.60, crete) * step(crete, 0.68) * step(0.45, bruit(p * 1.1 + uTemps * 0.25))
          * step(0.12, houle(p - vec2(0.24, 0.44)) - v); // sur le devant de la vague seulement
        eau = mix(eau, vec3(0.72, 0.90, 0.98), moutons * large * 0.8);
        // Rouleaux qui avancent vers la plage, puis la frange d'écume qui va et vient.
        float zig = bruit(p * 0.6) * 1.3 + bruit(p * 2.5) * 0.25;
        float rouleau = fract(fond * 1.5 + uTemps * 0.22 + zig * 0.35);
        float ligne = step(0.86, rouleau) * (1.0 - smoothstep(0.7, 1.7, fond)) * step(0.34, bruit(p * 2.2 + 9.0)) * mer;
        float ressac = mix(0.035, 0.075 + 0.055 * sin(uTemps * 1.1 + bruit(p * 0.35) * 6.0), mer);
        float frange = step(fond, ressac + (bruit(p * 4.0 + uTemps * 0.25) - 0.5) * mix(0.05, 0.09, mer));
        eau = mix(eau, vec3(0.93, 0.98, 1.0), max(ligne * 0.85, frange * mix(0.6, 0.95, mer)));
        diffuseColor.rgb *= eau * nuages(p);
        `,
      );
  };
  const mer = new THREE.Mesh(forme, materiau);
  mer.receiveShadow = true;
  mer.frustumCulled = false;
  return {
    mer,
    /** La nappe suit le joueur, d'une case à la fois : les vagues, elles, restent en place. */
    suivre(x, z) {
      mer.position.set(Math.round(x), 0, Math.round(z));
    },
  };
}

// ---------- Les routes ----------

/** Image de chemin aux bords irréguliers (l'herbe mord sur la terre). */
function textureChemin(image, hasard) {
  const toile = document.createElement('canvas');
  toile.width = image.width;
  toile.height = image.height;
  const ctx = toile.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { width: l, height: h } = toile;
  for (const droite of [false, true]) {
    let bord = 9;
    for (let y = 0; y < h; y += 2) {
      bord = Math.min(15, Math.max(3, bord + Math.round((hasard() - 0.5) * 5)));
      if (y > h - 16) bord += Math.sign(9 - bord); // l'image se répète : même bord en haut et en bas
      ctx.clearRect(droite ? l - bord : 0, y, bord, 2);
      ctx.fillStyle = 'rgba(74, 52, 28, 0.55)';
      ctx.fillRect(droite ? l - bord - 2 : bord, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(toile);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return pixels(tex);
}

/** Routes : des rubans posés sur le relief. `traces` : listes de points [x, z] rapprochés. */
export function construireRoutes(traces, relief, textures, hasard) {
  const LARGEUR = 2.6;
  const materiau = new THREE.MeshLambertMaterial({
    map: textureChemin(textures.carte_chemin.image, hasard),
    alphaTest: 0.5,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
  const groupe = new THREE.Group();
  traces.forEach((points, n) => {
    const positions = [];
    const normales = [];
    const uv = [];
    const indices = [];
    const COLONNES = 4;
    let long = 0;
    const total = points.reduce((s, [x, z], k) => (k ? s + Math.hypot(x - points[k - 1][0], z - points[k - 1][1]) : 0), 0);
    points.forEach(([x, z], k) => {
      const [ax, az] = points[Math.max(0, k - 1)];
      const [bx, bz] = points[Math.min(points.length - 1, k + 1)];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      const [tx, tz] = [(bx - ax) / l, (bz - az) / l];
      if (k) long += Math.hypot(x - ax, z - az);
      // Bouts arrondis.
      const b = Math.min(1, Math.min(long, total - long) / 1.6);
      const bout = Math.sqrt(Math.max(0, 1 - (1 - b) ** 2));
      for (let c = 0; c <= COLONNES; c++) {
        const e = (c / COLONNES - 0.5) * LARGEUR * bout;
        const px = x - tz * e;
        const pz = z + tx * e;
        positions.push(px, relief.hauteur(px, pz) + 0.02 + n * 0.006, pz);
        normale3(normales, relief, px, pz, 0.5);
        uv.push(0.5 + (c / COLONNES - 0.5) * bout, long / (LARGEUR * 2));
      }
      if (!k) return;
      for (let c = 0; c < COLONNES; c++) {
        const i = k * (COLONNES + 1) + c;
        const a = i - COLONNES - 1;
        indices.push(a, a + 1, i, a + 1, i + 1, i);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    const m = new THREE.Mesh(g, materiau);
    m.receiveShadow = true;
    groupe.add(m);
  });
  return groupe;
}

/** Ajoute la normale du terrain en (x, z), mesurée sur `e` unités, avec la même exagération que le sol. */
function normale3(liste, relief, x, z, e) {
  const v = new THREE.Vector3(
    (relief.hauteur(x - e, z) - relief.hauteur(x + e, z)) * PENTES,
    2 * e,
    (relief.hauteur(x, z - e) - relief.hauteur(x, z + e)) * PENTES,
  ).normalize();
  liste.push(v.x, v.y, v.z);
}

// ---------- Les images en volume ----------

/**
 * Transforme un dessin en volume : une grille posée sur l'image, bombée vers la caméra à mesure qu'on s'éloigne
 * du contour. Le dessin a ainsi une vraie épaisseur, des côtés éclairés et une vraie ombre portée. Il est penché en
 * arrière car la carte est vue de très haut. Le bas du dessin est à y = 0 ; sa largeur vaut 1.
 * @param {string} nom  une clé de CASES
 */
export function formeVolume(nom, textures, { grille = 20, epaisseur = 0.3, penche = 0.5 } = {}) {
  const [planche, cx, cy, cl, ch] = CASES[nom];
  const image = textures[planche].image;
  const toile = document.createElement('canvas');
  toile.width = cl;
  toile.height = ch;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, cx, cy, cl, ch, 0, 0, cl, ch);
  const { data } = ctx.getImageData(0, 0, cl, ch);
  const plein = (x, y) => x >= 0 && y >= 0 && x < cl && y < ch && data[(y * cl + x) * 4 + 3] > 127;
  // Cadre serré autour du dessin.
  let [x1, x2, y1, y2] = [cl, 0, ch, 0];
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cl; x++) {
      if (!plein(x, y)) continue;
      x1 = Math.min(x1, x);
      x2 = Math.max(x2, x + 1);
      y1 = Math.min(y1, y);
      y2 = Math.max(y2, y + 1);
    }
  }
  const l = x2 - x1;
  const h = y2 - y1;
  const lignes = Math.round((grille * h) / l);
  const contour = [];
  for (let y = y1; y < y2; y++) {
    for (let x = x1; x < x2; x++) {
      if (plein(x, y) && !(plein(x - 1, y) && plein(x + 1, y) && plein(x, y - 1) && plein(x, y + 1))) contour.push([x, y]);
    }
  }
  const rayon = l * 0.3;
  const positions = [];
  const uv = [];
  const indices = [];
  for (let j = 0; j <= lignes; j++) {
    for (let i = 0; i <= grille; i++) {
      const px = x1 + (i / grille) * l;
      const py = y1 + (j / lignes) * h;
      let d = 0;
      if (plein(Math.min(x2 - 1, Math.floor(px)), Math.min(y2 - 1, Math.floor(py)))) {
        d = rayon;
        for (const [ax, ay] of contour) d = Math.min(d, Math.hypot(ax - px, ay - py));
      }
      const t = d / rayon;
      const bombe = t * t * (3 - 2 * t) * epaisseur; // doux au bord : le contour reste celui du dessin
      const haut = (y2 - py) / l;
      positions.push(i / grille - 0.5, haut * Math.cos(penche) + bombe * Math.sin(penche), bombe * Math.cos(penche) - haut * Math.sin(penche));
      uv.push((cx + px) / image.width, 1 - (cy + py) / image.height);
      if (i === grille || j === lignes) continue;
      // On retire les carreaux vides : ni calcul, ni clic sur du transparent.
      let vide = true;
      for (let y = Math.floor(py); y <= py + h / lignes && vide; y++) {
        for (let x = Math.floor(px); x <= px + l / grille; x++) if (plein(x, y)) { vide = false; break; }
      }
      if (vide) continue;
      const k = j * (grille + 1) + i;
      indices.push(k, k + grille + 1, k + 1, k + 1, k + grille + 1, k + grille + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Le dessin a déjà ses ombres : la lumière n'ajoute que des nuances.
  const n = g.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let k = 0; k < n.count; k++) {
    v.fromBufferAttribute(n, k).lerp(new THREE.Vector3(0.25, 0.75, 0.6), 0.55).normalize();
    n.setXYZ(k, v.x, v.y, v.z);
  }
  g.userData.largeur = l;
  /** Place, dans le volume, du pixel (px, py) de l'image : pour y accrocher une lumière. */
  g.userData.point = (px, py) => {
    const haut = (y2 - py) / l;
    return new THREE.Vector3((px - x1) / l - 0.5, haut * Math.cos(penche) + epaisseur * Math.sin(penche), epaisseur * Math.cos(penche) - haut * Math.sin(penche));
  };
  return g;
}

/** Matériau d'une planche. `vent` : le haut se balance doucement (arbres). */
export function matiereVolume(nom, textures, uniformes, { vent = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: pixels(textures[CASES[nom][0]]), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  if (vent) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTemps = uniformes.uTemps;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps;').replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.22;
          transformed.x += sin(uTemps * 1.5 + phase) * 0.035 * position.y * position.y;
        #endif`,
      );
    };
  }
  return m;
}

/**
 * Pose beaucoup d'exemplaires du même dessin. `places` : { x, y, z, l } (l : largeur en unités).
 * Regroupés par zones, pour ne dessiner que celles que la caméra voit.
 */
export function planterVolumes(forme, materiau, places, zone = 60) {
  const groupe = new THREE.Group();
  const zones = new Map();
  for (const p of places) {
    const cle = `${Math.floor(p.x / zone)},${Math.floor(p.z / zone)}`;
    if (!zones.has(cle)) zones.set(cle, []);
    zones.get(cle).push(p);
  }
  const m4 = new THREE.Matrix4();
  for (const liste of zones.values()) {
    const m = new THREE.InstancedMesh(forme, materiau, liste.length);
    liste.forEach((p, i) => m.setMatrixAt(i, m4.makeScale(p.l, p.l, p.l).setPosition(p.x, p.y, p.z)));
    m.castShadow = true;
    m.computeBoundingSphere();
    groupe.add(m);
  }
  return groupe;
}

/** Un seul exemplaire (ville…). */
export function poserVolume(forme, materiau, { x, y, z, l }) {
  const m = new THREE.Mesh(forme, materiau);
  m.scale.setScalar(l);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** Halo de lumière (phare, portail). */
export function halo(couleur, taille) {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 64;
  const ctx = toile.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(toile), color: couleur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  s.scale.setScalar(taille);
  s.raycast = () => {}; // on clique à travers
  return s;
}

// ---------- Magnolia, quartier par quartier ----------

/** Contour de chaque bâtiment sur le dessin de la ville (en pixels), et sa place autour du centre (x, z au pied). */
const QUARTIERS = {
  cathedrale: { x: 0, z: 0.4, contour: [[78, 129], [82, 129], [84, 135], [106, 135], [106, 117], [112, 102], [114, 84], [116, 78], [122, 40], [132, 40], [140, 78], [142, 104], [144, 104], [144, 118], [150, 118], [150, 135], [170, 135], [172, 128], [177, 128], [180, 150], [180, 192], [144, 194], [142, 206], [110, 206], [108, 194], [82, 194], [82, 172], [76, 172], [76, 146], [78, 146]] },
  guilde: { x: 6.1, z: -0.5, taille: 1.2, rez: true, contour: [[143, 48], [225, 48], [229, 104], [229, 114], [222, 118], [222, 134], [196, 134], [150, 134], [150, 116], [143, 114]] },
  maisonNord: { x: -5.6, z: -1.1, contour: [[33, 168], [42, 150], [42, 146], [48, 150], [56, 152], [58, 142], [62, 142], [62, 148], [66, 146], [74, 152], [76, 164], [72, 168], [68, 176], [64, 182], [33, 178]] },
  maisonOuest: { x: -6.3, z: 4, contour: [[32, 196], [44, 182], [58, 182], [58, 177], [64, 177], [64, 182], [80, 182], [84, 194], [84, 200], [78, 204], [70, 216], [68, 220], [54, 216], [50, 222], [38, 218], [36, 206], [32, 206]] },
  maisonGauche: { x: -2.9, z: 5.4, contour: [[66, 214], [80, 200], [88, 198], [88, 188], [100, 188], [98, 196], [108, 194], [116, 208], [120, 222], [116, 224], [116, 236], [104, 244], [72, 244], [68, 240]] },
  maisonDroite: { x: 3.2, z: 5.4, contour: [[130, 218], [144, 194], [158, 194], [158, 190], [168, 190], [168, 196], [180, 198], [184, 204], [190, 216], [188, 240], [184, 244], [134, 244], [134, 220]] },
  maisonEst: { x: 6.9, z: 3.5, contour: [[180, 188], [188, 174], [192, 168], [204, 168], [204, 164], [212, 164], [218, 168], [228, 184], [226, 190], [224, 206], [216, 212], [206, 206], [184, 208], [182, 196]] },
};
/** Maisons ajoutées autour : les mêmes dessins, ailleurs. */
const MAISONS_EN_PLUS = [
  ['maisonDroite', -9.6, -0.9, 0.85], ['maisonGauche', 10.6, 1.1, 0.9], ['maisonGauche', 3.4, -5.6, 0.8], ['maisonEst', -3.4, -4.4, 0.85], ['maisonOuest', 10.2, 5.6, 0.95],
];
const TAILLE_PIXEL = 11.5 / 200; // unités par pixel du dessin

/** Découpe un bâtiment dans le dessin de la ville : le reste devient transparent. */
function decouper(textures, nom, { contour, rez }) {
  const { image } = textures.carte_magnolia;
  const toile = document.createElement('canvas');
  toile.width = image.width;
  toile.height = image.height;
  const ctx = toile.getContext('2d');
  // Au pixel près (pas de bord lissé).
  const pixels = document.createElement('canvas');
  pixels.width = toile.width;
  pixels.height = toile.height;
  const c2 = pixels.getContext('2d', { willReadFrequently: true });
  c2.drawImage(image, 0, 0);
  const d = c2.getImageData(0, 0, toile.width, toile.height);
  for (let y = 0; y < toile.height; y++) for (let x = 0; x < toile.width; x++) if (!dansPolygone((x & ~1) + 1, (y & ~1) + 1, contour)) d.data[(y * toile.width + x) * 4 + 3] = 0;
  // Morceaux de voisins restés dans le contour : l'eau de l'étang, et le feuillage hors des jardinières.
  for (let k = 0; k < d.data.length; k += 4) {
    const [r, v, b] = [d.data[k], d.data[k + 1], d.data[k + 2]];
    const y = Math.floor(k / 4 / toile.width);
    const eau = v > 85 && b > 140 && b > r + 70 && y < 156 && (k / 4) % toile.width < 84; // l'étang est à gauche du dessin
    const feuille = v > r + 6 && v > b + 4 && !(y > 228 && y < 238) && y > 98;
    if (eau || feuille) d.data[k + 3] = 0;
  }
  ctx.putImageData(d, 0, 0);
  if (rez) {
    // La guilde : son rez-de-chaussée est caché sur le dessin. On reprend l'étage, et on ajoute une grande porte.
    ctx.drawImage(toile, 150, 114, 70, 20, 150, 134, 70, 20);
    ctx.fillStyle = '#1f1218';
    ctx.fillRect(150, 152, 70, 2);
    ctx.fillRect(172, 128, 22, 26);
    ctx.fillRect(174, 126, 18, 2);
    ['#8a4a22', '#6e3818'].forEach((c, i) => {
      ctx.fillStyle = c;
      for (let x = 174 + i * 2; x < 192; x += 4) ctx.fillRect(x, 130, 2, 22);
    });
    ctx.fillStyle = '#1f1218';
    ctx.fillRect(182, 130, 2, 22);
    ctx.fillStyle = '#f6b13c';
    ctx.fillRect(180, 142, 2, 2);
    ctx.fillRect(184, 142, 2, 2);
  }
  const tex = new THREE.CanvasTexture(toile);
  tex.colorSpace = THREE.SRGBColorSpace;
  textures[nom] = filtrerDecor(tex, { grosPixels: true });
  CASES[nom] = [nom, 0, 0, toile.width, toile.height];
}

/** Pavés de la ville : une nappe posée sur le sol, au bord grignoté par l'herbe. */
function construirePaves(textures, relief, cx, cz) {
  const [l, p, dens] = [21, 17, 21];
  const toile = document.createElement('canvas');
  toile.width = l * dens;
  toile.height = p * dens;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const t = 2.9 * dens;
  for (let y = 0; y < toile.height; y += t) for (let x = 0; x < toile.width; x += t) ctx.drawImage(textures.sol_paves.image, x, y, t, t);
  const d = ctx.getImageData(0, 0, toile.width, toile.height);
  for (let j = 0; j < toile.height; j++) {
    for (let i = 0; i < toile.width; i++) {
      const x = i / dens - l / 2;
      const z = j / dens - p / 2;
      // Distance au bord : la place, le parvis et les quatre rues.
      const place = (1 - Math.hypot(x / 6.6, (z - 2) / 3.1)) * 3;
      const sud = Math.min(1.35 - Math.abs(x), z, 7.6 - z);
      const ouest = Math.min(1.15 - Math.abs(z - 1.1), -x, 9 + x);
      const nord = Math.min(1.0 - Math.abs(x - 2.6 + (z + 4) * 0.12), 1 - z, z + 6.6);
      const bord = Math.max(place, sud, ouest, nord) + (bruit(x * 2.2 + 50, z * 2.2 + 50, 8) - 0.5) * 0.6 + (bruit(x * 7 + 50, z * 7 + 50, 9) - 0.5) * 0.35;
      const k = (j * toile.width + i) * 4;
      if (bord < 0) d.data[k + 3] = 0;
      else {
        const f = bord < 0.14 ? 0.45 : 1.02;
        // Pavés clairs et chauds, comme ceux du dessin.
        d.data[k] = Math.min(255, d.data[k] * 1.22 * f);
        d.data[k + 1] = Math.min(255, d.data[k + 1] * 1.08 * f);
        d.data[k + 2] = Math.min(255, d.data[k + 2] * 0.95 * f);
      }
    }
  }
  ctx.putImageData(d, 0, 0);
  const tex = new THREE.CanvasTexture(toile);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.PlaneGeometry(l, p, l * 2, p * 2);
  g.rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position');
  for (let k = 0; k < pos.count; k++) pos.setY(k, relief.hauteur(cx + pos.getX(k), cz + pos.getZ(k)) + 0.05);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: pixels(tex), alphaTest: 0.5, alphaToCoverage: true }));
  m.position.set(cx, 0, cz);
  m.receiveShadow = true;
  return m;
}

/** Ombre douce au pied d'un bâtiment : elle l'ancre dans le sol. */
function ombrePied(l, p) {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 64;
  const ctx = toile.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
  g.addColorStop(0, 'rgba(20,14,30,0.62)');
  g.addColorStop(0.6, 'rgba(20,14,30,0.4)');
  g.addColorStop(1, 'rgba(20,14,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, p).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(toile), transparent: true, depthWrite: false }));
  m.renderOrder = 1;
  return m;
}

/**
 * Magnolia en quartiers : chaque bâtiment du dessin est posé séparément sur le sol, avec sa propre ombre, le long de
 * rues pavées. On passe devant et derrière les maisons du regard : la ville fait partie du paysage.
 */
export function construireMagnolia(textures, uniformes, relief, [cx, cz]) {
  const groupe = new THREE.Group();
  groupe.add(construirePaves(textures, relief, cx, cz));
  const poses = Object.entries(QUARTIERS).map(([nom, q]) => {
    decouper(textures, `magnolia_${nom}`, q);
    return [nom, q.x, q.z, q.taille ?? 1];
  });
  const modeles = {};
  for (const [nom, dx, dz, taille] of [...poses, ...MAISONS_EN_PLUS]) {
    const cle = `magnolia_${nom}`;
    modeles[nom] ??= [formeVolume(cle, textures, { grille: 28, epaisseur: 0.16, penche: 0.42 }), matiereVolume(cle, textures, uniformes)];
    const l = modeles[nom][0].userData.largeur * TAILLE_PIXEL * 1.06 * taille;
    const y = relief.hauteur(cx + dx, cz + dz);
    const pied = ombrePied(l * 1.25, 2.2);
    pied.position.set(cx + dx - 0.15, y + 0.09, cz + dz - 0.35);
    groupe.add(pied, poserVolume(...modeles[nom], { x: cx + dx, y: y - 0.05, z: cz + dz, l }));
  }
  // La place : fontaine, réverbères, étals.
  for (const [nom, dx, dz, h] of [
    ['fontaine', 0, 3.1, 1.5], ['reverbere_magnolia', -1.5, 6.3, 1.5], ['reverbere_magnolia', 1.5, 6.3, 1.5], ['reverbere_magnolia', -1.9, 1.2, 1.5], ['reverbere_magnolia', 1.9, 1.2, 1.5],
    ['etal_marche', 3.6, 1.7, 1.3], ['etal_legumes', -3.7, 2, 1.3],
  ]) {
    if (!textures[nom]) continue;
    const { width, height } = textures[nom].image;
    const g = new THREE.PlaneGeometry((h * width) / height, h).translate(0, h / 2, 0).rotateX(-0.35);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: textures[nom], alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
    m.position.set(cx + dx, relief.hauteur(cx + dx, cz + dz) + 0.02, cz + dz);
    m.castShadow = true;
    groupe.add(m);
  }
  return groupe;
}

// ---------- La mini-carte ----------

/** Dessine un élément des planches sur la mini-carte, pied posé en (x, y). */
export function dessinerSur(ctx, textures, nom, x, y, largeur) {
  const [planche, cx, cy, cl, ch] = CASES[nom];
  ctx.drawImage(textures[planche].image, cx, cy, cl, ch, x - largeur / 2, y - (largeur * ch) / cl, largeur, (largeur * ch) / cl);
}

/** Image du royaume vu d'en haut : relief ombré, plages, rivières, routes. */
export function peindreRoyaume(relief, traces, largeur) {
  const { nx, nz, pas, emprise, hauteurs, cotes, bois, roche } = relief;
  const petite = document.createElement('canvas');
  petite.width = nx;
  petite.height = nz;
  const c1 = petite.getContext('2d');
  const image = c1.createImageData(nx, nz);
  const melange = (a, b, t) => a.map((v, k) => v + (b[k] - v) * Math.min(1, Math.max(0, t)));
  for (let k = 0; k < nx * nz; k++) {
    const h = hauteurs[k];
    let couleur;
    if (h < 0) couleur = melange([74, 176, 206], [30, 84, 160], -h / 1.8);
    else if (cotes[k] < 2.6) couleur = [240, 205, 125];
    else {
      couleur = melange(melange([128, 186, 66], [58, 122, 58], bois[k]), [140, 128, 108], roche[k]);
      const pente = hauteurs[k] - (hauteurs[k + nx + 1] ?? hauteurs[k]);
      couleur = couleur.map((v) => v * (1 + Math.max(-0.35, Math.min(0.35, pente * 0.8))));
    }
    image.data.set([...couleur, 255], k * 4);
  }
  c1.putImageData(image, 0, 0);
  const toile = document.createElement('canvas');
  toile.width = largeur;
  const e = largeur / (emprise.x2 - emprise.x1);
  toile.height = Math.round((emprise.z2 - emprise.z1) * e);
  const ctx = toile.getContext('2d');
  ctx.drawImage(petite, 0, 0, nx * pas * e, nz * pas * e);
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const [couleur, l] of [['#7a5530', 3], ['#d6a466', 1.9]]) {
    ctx.strokeStyle = couleur;
    ctx.lineWidth = l * e;
    for (const t of traces) {
      ctx.beginPath();
      for (const [x, z] of t) ctx.lineTo((x - emprise.x1) * e, (z - emprise.z1) * e);
      ctx.stroke();
    }
  }
  return toile;
}
