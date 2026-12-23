/**
 * Lisière : fond l'herbe dans les sols qu'elle touche (pavés, terre), au lieu d'une ligne droite.
 * Un voile d'herbe recouvre le bord : contour irrégulier, puis l'herbe continue dans les joints des pavés
 * et s'éclaircit en s'éloignant.
 */
import * as THREE from 'three';

const FINESSE = 8; // cases par unité
const PORTEE = 3; // distance au bord la plus grande que l'on retient (unités)

/** Bruit doux entre 0 et 1, le même à chaque visite. */
function bruit(x, z) {
  const tirage = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  const v = (z - j) ** 2 * (3 - 2 * (z - j));
  return (tirage(i, j) * (1 - u) + tirage(i + 1, j) * u) * (1 - v) + (tirage(i, j + 1) * (1 - u) + tirage(i + 1, j + 1) * u) * v;
}

/**
 * Pour chaque case de `zone`, la distance jusqu'à l'herbe (0 dans l'herbe).
 *  - sols : rectangles { x1, z1, x2, z2, terre? } que l'herbe borde ;
 *  - neutres : rectangles sans herbe (eau, quai) : leur bord avec un sol reste net.
 */
export function distancesHerbe({ zone, sols, neutres = [] }) {
  const l = Math.round((zone.x2 - zone.x1) * FINESSE);
  const h = Math.round((zone.z2 - zone.z1) * FINESSE);
  const d = new Float32Array(l * h);
  const remplir = (r) => {
    const i2 = Math.min(l, Math.round((r.x2 - zone.x1) * FINESSE));
    const j2 = Math.min(h, Math.round((r.z2 - zone.z1) * FINESSE));
    for (let j = Math.max(0, Math.round((r.z1 - zone.z1) * FINESSE)); j < j2; j++)
      for (let i = Math.max(0, Math.round((r.x1 - zone.x1) * FINESSE)); i < i2; i++) d[j * l + i] = PORTEE;
  };
  [...sols, ...neutres].forEach(remplir);
  // Deux passages (aller, retour) : chaque case prend la distance de sa voisine la plus proche de l'herbe.
  const droit = 1 / FINESSE;
  const biais = Math.SQRT2 / FINESSE;
  const passer = (i, j, sens) => {
    const k = j * l + i;
    if (!d[k]) return;
    for (const [di, dj, cout] of [[-1, 0, droit], [0, -1, droit], [-1, -1, biais], [1, -1, biais]]) {
      const a = i + di * sens;
      const b = j + dj * sens;
      if (a >= 0 && a < l && b >= 0 && b < h) d[k] = Math.min(d[k], d[b * l + a] + cout);
    }
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) passer(i, j, 1);
  for (let j = h - 1; j >= 0; j--) for (let i = l - 1; i >= 0; i--) passer(i, j, -1);
  return { d, l, h };
}

/**
 * Le voile d'herbe à poser sur la scène, et des points au bord des sols (`touffes`) où planter de petits brins.
 *  - herbe, paves : textures calées sur le monde (`calerAuMonde`), pasHerbe et pasPaves : leur taille en unités ;
 *  - y : juste au-dessus des sols, sous les ombres des personnages (0,02).
 */
export function creerLisiere({ zone, sols, neutres, herbe, paves, pasHerbe = 4, pasPaves = 4, y = 0.017 }) {
  const { d, l, h } = distancesHerbe({ zone, sols, neutres });
  const donnees = new Uint8Array(l * h * 4);
  const touffes = [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i++) {
      const k = j * l + i;
      const x = zone.x1 + (i + 0.5) / FINESSE;
      const z = zone.z1 + (j + 0.5) / FINESSE;
      donnees[k * 4] = (d[k] / PORTEE) * 255;
      donnees[k * 4 + 1] = (0.65 * bruit(x * 0.9, z * 0.9) + 0.35 * bruit(x * 3.1 + 40, z * 3.1)) * 255;
      donnees[k * 4 + 3] = 255;
      if (d[k] > 0 && d[k] < 0.3 && bruit(x * 57, z * 83) > 0.86) touffes.push([x, z]);
    }
  }
  for (const s of sols.filter((r) => r.terre)) {
    for (let j = Math.round((s.z1 - zone.z1) * FINESSE); j < (s.z2 - zone.z1) * FINESSE; j++)
      for (let i = Math.round((s.x1 - zone.x1) * FINESSE); i < (s.x2 - zone.x1) * FINESSE; i++) donnees[(j * l + i) * 4 + 2] = 255;
  }
  const carte = new THREE.DataTexture(donnees, l, h);
  carte.magFilter = carte.minFilter = THREE.LinearFilter;
  carte.needsUpdate = true;

  const mat = new THREE.MeshLambertMaterial({ map: herbe, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uLisiere: { value: carte },
      uPaves: { value: paves },
      uZone: { value: new THREE.Vector4(zone.x1, zone.z1, zone.x2 - zone.x1, zone.z2 - zone.z1) },
      uPas: { value: new THREE.Vector2(pasHerbe, pasPaves) },
    });
    shader.vertexShader = `varying vec2 vSol;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = (modelMatrix * vec4(position, 1.0)).xz;')}`;
    shader.fragmentShader = `varying vec2 vSol;\nuniform sampler2D uLisiere;\nuniform sampler2D uPaves;\nuniform vec4 uZone;\nuniform vec2 uPas;\n${shader.fragmentShader.replace(
      '#include <map_fragment>',
      `vec4 bord = texture2D(uLisiere, (vSol - uZone.xy) / uZone.zw);
      float dist = bord.r * ${PORTEE.toFixed(1)};
      // Les joints : là où l'image des pavés est sombre. Lue avant tout saut, pour garder un bon lissage de loin.
      vec3 pierre = texture2D(uPaves, vec2(vSol.x, -vSol.y) / uPas.y).rgb;
      vec3 brins = texture2D(map, vec2(vSol.x, -vSol.y) / uPas.x).rgb;
      float joint = (1.0 - smoothstep(0.05, 0.2, dot(pierre, vec3(0.3, 0.6, 0.1)))) * (1.0 - bord.b);
      // Le contour avance ou recule selon le bruit, et suit les brins clairs de l'image d'herbe.
      float limite = 0.05 + 1.3 * bord.g * bord.g + 0.9 * (brins.g - 0.12) + 0.35 * joint;
      float plein = 1.0 - smoothstep(limite - 0.05, limite + 0.09, dist);
      plein = max(plein, 1.0 - smoothstep(0.02, 0.1, dist));
      float portee = 0.7 + 2.3 * bord.g;
      float entre = joint * (1.0 - smoothstep(portee * 0.55, portee, dist));
      diffuseColor.rgb *= brins * mix(0.7, 1.0, plein);
      diffuseColor.a *= max(plein, entre);
      if (diffuseColor.a < 0.01) discard;`,
    )}`;
  };
  mat.customProgramCacheKey = () => 'lisiere';
  const voile = new THREE.Mesh(new THREE.PlaneGeometry(zone.x2 - zone.x1, zone.z2 - zone.z1), mat);
  voile.rotation.x = -Math.PI / 2;
  voile.position.set((zone.x1 + zone.x2) / 2, y, (zone.z1 + zone.z2) / 2);
  voile.receiveShadow = true;
  voile.renderOrder = -1; // avant les ombres rondes et les autres transparences posées au sol
  return { voile, touffes };
}
