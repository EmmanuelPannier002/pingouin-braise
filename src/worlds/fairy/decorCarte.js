/**
 * Décor de la carte du royaume : terrain en relief, mer animée, routes, et images « gonflées » en volume
 * (arbres, montagnes, villes). Les images viennent de assets/textures/fairy/carte_*.png.
 */
import * as THREE from 'three';
import { dansPolygone } from '../../engine/collisions.js';
import { repeindrePixel } from './repeindre.js';
import { filtrerDecor } from '../../engine/textures.js';
import { bruit } from './reliefCarte.js';

const TUILE = 12; // taille au sol d'une image de prairie ou de mer, en unités
const PENTES = 3; // exagération des pentes pour la lumière : vues de haut, les collines se lisent mieux
const PIXEL = 256 / TUILE; // pixels de ces images par unité : l'écume et les ombres suivent la même trame

export const IMAGES_CARTE = [
  'carte_prairie', 'carte_mer', 'carte_sable', 'carte_chemin', 'carte_arbres', 'carte_montagnes', 'carte_magnolia', 'carte_hargeon', 'carte_shirotsume',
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
  shirotsume: ['carte_shirotsume', 40, 144, 176, 104],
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

/**
 * Fin de chemin fondue : la terre s'efface par petites taches, d'abord sur les bords, et l'herbe reprend sa place.
 * L'attribut `fondu` va de 0 (chemin entier) à 1 (quelques taches dans l'herbe).
 */
function fondreChemin(materiau) {
  const m = materiau.clone();
  m.alphaToCoverage = false;
  m.transparent = true;
  m.depthWrite = false;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fondu;\nvarying float vFondu;\nvarying vec2 vSolChemin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFondu = fondu;\nvSolChemin = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vFondu;
        varying vec2 vSolChemin;
        float grain(vec2 p) { return fract(sin(dot(mod(p, 512.0), vec2(12.9898, 78.233))) * 43758.5453); }
        float taches(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
        // Des carrés de la taille des pixels de l'herbe, aux bords lissés : ils ne grésillent pas quand la caméra bouge.
        vec2 q = vSolChemin * 14.0;
        vec2 coin = floor(q + 0.5);
        vec2 pixel = coin + clamp((q - coin) / max(fwidth(q), 0.001), -0.5, 0.5);
        float bruit = taches(pixel / 6.0) * 0.38 + taches(pixel / 2.6 + 40.0) * 0.36 + taches(pixel - 0.5) * 0.26;
        float cote = abs(vMapUv.x - 0.5) * 2.0;
        // À la fin du ruban, au pied de la montagne, il reste encore quelques taches de terre.
        float seuil = mix(0.14, 0.52, vFondu) + 0.26 * vFondu * cote * cote;
        diffuseColor.a = mix(1.0, smoothstep(-0.1, 0.1, bruit - seuil), smoothstep(0.0, 0.12, vFondu)) * (1.0 - 0.3 * vFondu);`,
      );
  };
  return m;
}

/**
 * Routes : des rubans posés sur le relief. `traces` : listes de points [x, z] rapprochés.
 * `fondus` : { [numéro de la route]: longueur }, les routes qui s'effacent peu à peu sur leur fin.
 */
export function construireRoutes(traces, relief, textures, hasard, fondus = {}) {
  const LARGEUR = 2.6;
  const materiau = new THREE.MeshLambertMaterial({
    map: textureChemin(textures.carte_chemin.image, hasard),
    alphaTest: 0.5,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
  const materiauFondu = fondreChemin(materiau);
  const groupe = new THREE.Group();
  traces.forEach((points, n) => {
    const fondu = [];
    let entier = 0; // nombre d'indices avant le début du fondu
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
      const f = fondus[n] ? Math.max(0, 1 - (total - long) / fondus[n]) : 0;
      // Bouts arrondis (sauf la fin d'un chemin fondu, qui s'efface toute seule).
      const b = Math.min(1, Math.min(long, fondus[n] ? Infinity : total - long) / 1.6);
      const bout = Math.sqrt(Math.max(0, 1 - (1 - b) ** 2));
      for (let c = 0; c <= COLONNES; c++) {
        const e = (c / COLONNES - 0.5) * LARGEUR * bout;
        const px = x - tz * e;
        const pz = z + tx * e;
        positions.push(px, relief.hauteur(px, pz) + 0.02 + n * 0.006, pz);
        normale3(normales, relief, px, pz, 0.5);
        fondu.push(f);
        uv.push(0.5 + (c / COLONNES - 0.5) * bout, long / (LARGEUR * 2));
      }
      if (!k) return;
      for (let c = 0; c < COLONNES; c++) {
        const i = k * (COLONNES + 1) + c;
        const a = i - COLONNES - 1;
        indices.push(a, a + 1, i, a + 1, i + 1, i);
      }
      if (!f) entier = indices.length;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('fondu', new THREE.Float32BufferAttribute(fondu, 1));
    g.setIndex(indices);
    g.addGroup(0, entier, 0);
    if (entier < indices.length) g.addGroup(entier, indices.length - entier, 1);
    const m = new THREE.Mesh(g, [materiau, materiauFondu]);
    m.renderOrder = -1; // le fondu est transparent : il passe sous les ombres des personnages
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
export function formeVolume(nom, textures, options) {
  const [planche, ...cadre] = CASES[nom];
  return volumeImage(textures[planche].image, cadre, options);
}

/**
 * Le même volume, pour n'importe quelle image (arbres et buissons du bois). `cadre` : [x, y, largeur, hauteur] dans l'image ;
 * `nuance` : part de lumière égale partout (0 : le relief est très marqué, 1 : aucun modelé).
 */
export function volumeImage(image, [cx, cy, cl, ch], { grille = 20, epaisseur = 0.3, penche = 0.5, nuance = 0.55 } = {}) {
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
    v.fromBufferAttribute(n, k).lerp(new THREE.Vector3(0.25, 0.75, 0.6), nuance).normalize();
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

// ---------- Les villes, bâtiment par bâtiment (content/fairy/villesCarte.json) ----------

/**
 * Le plan d'une ville, ses maisons empruntées comprises : « reprend » : [autre ville, bâtiment] recopie le dessin de ce
 * bâtiment (planche et découpe), chacune garde sa place, sa taille et ses couleurs.
 */
export function planDeVille(villes, id) {
  const plan = villes[id];
  const batiments = Object.fromEntries(
    Object.entries(plan.batiments).map(([nom, { reprend, ...b }]) => {
      if (!reprend) return [nom, b];
      const [ville, modele] = reprend;
      return [nom, { ...villes[ville].batiments[modele], planche: villes[ville].planche, ...b }];
    }),
  );
  return { ...plan, batiments };
}

/** Nom du dessin découpé d'un bâtiment, dans les textures. */
export const cleBatiment = (plan, nom) => `${plan.planche}_${nom}`;

/** Découpe un bâtiment dans le dessin de la ville : le reste devient transparent. */
function decouper(textures, nom, planche, { contour, effacer = [], ajouts = [], repeindre }) {
  const { image } = textures[planche];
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
  // Morceaux de voisins restés dans le contour (eau, feuillage).
  for (const { type, x1 = 0, x2 = toile.width, y1 = 0, y2 = toile.height } of effacer) {
    for (let y = y1; y < y2; y++) {
      for (let x = x1; x < x2; x++) {
        const k = (y * toile.width + x) * 4;
        const [r, v, b] = [d.data[k], d.data[k + 1], d.data[k + 2]];
        const reste = type === 'eau' ? v > 85 && b > 140 && b > r + 70 : v > r + 6 && v > b + 4;
        if (reste) d.data[k + 3] = 0;
      }
    }
  }
  ctx.putImageData(d, 0, 0);
  // Ce que le dessin cachait : morceaux recopiés ou peints.
  for (const { copie, vers, plein, couleur } of ajouts) {
    if (copie) ctx.drawImage(toile, ...copie, ...vers, copie[2], copie[3]);
    else {
      ctx.fillStyle = couleur;
      ctx.fillRect(...plein);
    }
  }
  // La même maison dans d'autres couleurs (volets, toit…).
  if (repeindre) {
    const e = ctx.getImageData(0, 0, toile.width, toile.height);
    for (let k = 0; k < e.data.length; k += 4) if (e.data[k + 3]) e.data.set(repeindrePixel([e.data[k], e.data[k + 1], e.data[k + 2]], repeindre), k);
    ctx.putImageData(e, 0, 0);
  }
  const tex = new THREE.CanvasTexture(toile);
  tex.colorSpace = THREE.SRGBColorSpace;
  textures[nom] = filtrerDecor(tex, { grosPixels: true });
  CASES[nom] = [nom, 0, 0, toile.width, toile.height];
}

/** Pavés de la ville : une nappe posée sur le sol, au bord grignoté par l'herbe. */
function construirePaves({ image, place, rues, taille: [l, p] = [21, 17] }, textures, relief, cx, cz) {
  const dens = 21; // pixels par unité, comme la prairie
  const toile = document.createElement('canvas');
  toile.width = l * dens;
  toile.height = p * dens;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const t = 2.9 * dens;
  for (let y = 0; y < toile.height; y += t) for (let x = 0; x < toile.width; x += t) ctx.drawImage(textures[image].image, x, y, t, t);
  const d = ctx.getImageData(0, 0, toile.width, toile.height);
  for (let j = 0; j < toile.height; j++) {
    for (let i = 0; i < toile.width; i++) {
      const x = i / dens - l / 2;
      const z = j / dens - p / 2;
      // Distance au bord de la place (ellipse) et des rues (rectangles).
      let dedans = (1 - Math.hypot((x - place[0]) / place[2], (z - place[1]) / place[3])) * 3;
      for (const [x1, z1, x2, z2] of rues) dedans = Math.max(dedans, Math.min(x - x1, x2 - x, z - z1, z2 - z));
      const bord = dedans + (bruit(x * 2.2 + 50, z * 2.2 + 50, 8) - 0.5) * 0.6 + (bruit(x * 7 + 50, z * 7 + 50, 9) - 0.5) * 0.35;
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
  for (let k = 0; k < pos.count; k++) pos.setY(k, Math.max(0.2, relief.hauteur(cx + pos.getX(k), cz + pos.getZ(k))) + 0.05);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: pixels(tex), alphaTest: 0.5, alphaToCoverage: true }));
  m.position.set(cx, 0, cz);
  m.receiveShadow = true;
  return m;
}

/** Quais et pontons de bois : planches au-dessus de l'eau, posées sur des pieux. */
function construirePonton([x1, z1, x2, z2], textures, cx, cz) {
  const [l, p, dessus] = [x2 - x1, z2 - z1, 0.5];
  const groupe = new THREE.Group();
  const planches = textures.sol_ponton.clone();
  planches.wrapS = planches.wrapT = THREE.RepeatWrapping;
  planches.repeat.set(l / 2.4, p / 2.4);
  const bois = new THREE.MeshLambertMaterial({ color: 0x6b3d20 });
  const plateau = new THREE.Mesh(new THREE.BoxGeometry(l, 0.2, p), [bois, bois, new THREE.MeshLambertMaterial({ map: planches, color: new THREE.Color(2.6, 1.9, 1.35) }), bois, bois, bois]);
  plateau.position.set(cx + (x1 + x2) / 2, dessus - 0.1, cz + (z1 + z2) / 2);
  groupe.add(plateau);
  const pieu = new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8);
  const [nx, nz] = [Math.max(1, Math.round(l / 1.6)), Math.max(1, Math.round(p / 1.6))];
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      if (i > 0 && i < nx && j < nz) continue; // seulement les bords
      const m = new THREE.Mesh(pieu, bois);
      m.position.set(cx + x1 + (i / nx) * l, dessus - 0.6, cz + z1 + (j / nz) * p);
      groupe.add(m);
    }
  }
  groupe.traverse((m) => (m.castShadow = m.receiveShadow = true));
  return groupe;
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
 * Une ville en quartiers : chaque bâtiment du dessin est posé séparément sur le sol, avec sa propre ombre, le long de
 * rues pavées. La ville fait partie du paysage, au lieu d'être une image collée dessus.
 * Renvoie { groupe, maisons: [{ x, z, l }] } (pied et largeur de chaque maison, pour les collisions).
 */
export function construireVille(plan, textures, uniformes, relief, [cx, cz]) {
  const groupe = new THREE.Group();
  if (plan.paves) groupe.add(construirePaves(plan.paves, textures, relief, cx, cz));
  for (const ponton of plan.pontons ?? []) groupe.add(construirePonton(ponton, textures, cx, cz));
  const sol = (dx, dz) => {
    const surPonton = (plan.pontons ?? []).some(([x1, z1, x2, z2]) => dx > x1 && dx < x2 && dz > z1 && dz < z2);
    return surPonton ? 0.5 : relief.hauteur(cx + dx, cz + dz);
  };
  const modeles = {};
  for (const [nom, b] of Object.entries(plan.batiments)) {
    const cle = cleBatiment(plan, nom);
    if (!textures[cle]) decouper(textures, cle, b.planche ?? plan.planche, b);
    modeles[nom] = [formeVolume(cle, textures, { grille: 28, epaisseur: b.epaisseur ?? 0.16, penche: 0.42 }), matiereVolume(cle, textures, uniformes)];
  }
  const maisons = [];
  const lueurs = [];
  for (const [nom, dx, dz, taille] of [...Object.entries(plan.batiments).map(([n, b]) => [n, b.x, b.z, b.taille]), ...plan.copies]) {
    const l = modeles[nom][0].userData.largeur * plan.unitesParPixel * 1.06 * taille;
    const [x, z] = [cx + dx, cz + dz];
    const volume = (y) => poserVolume(...modeles[nom], { x, y, z, l });
    if (plan.batiments[nom].flotte) {
      groupe.add(volume(-0.25)); // un bateau : la coque dans l'eau
      continue;
    }
    const y = sol(dx, dz);
    const pied = ombrePied(l * 1.25, 2.2);
    pied.position.set(x - 0.15, y + 0.09, z - 0.35);
    const batiment = volume(y - 0.05);
    groupe.add(pied, batiment);
    const { lueur } = plan.batiments[nom];
    if (lueur) {
      // Une lanterne allumée, à sa place sur le dessin.
      const lumiere = halo(0xffb84a, 0.9);
      lumiere.position.copy(modeles[nom][0].userData.point(...lueur));
      batiment.add(lumiere);
      lueurs.push(lumiere);
    }
    if (l < 4) maisons.push({ x, z, l }); // les grands bâtiments ont leurs propres disques (bloquer)
  }
  // Petits objets : fontaine, réverbères, étals.
  for (const [nom, dx, dz, h] of plan.objets) {
    if (!textures[nom]) continue;
    const { width, height } = textures[nom].image;
    const g = new THREE.PlaneGeometry((h * width) / height, h).translate(0, h / 2, 0).rotateX(-0.35);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: textures[nom], alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
    m.position.set(cx + dx, sol(dx, dz) + 0.02, cz + dz);
    m.castShadow = true;
    groupe.add(m);
  }
  return { groupe, maisons, lueurs };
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
