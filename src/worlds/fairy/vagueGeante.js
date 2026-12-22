/**
 * Le raz-de-marée des cinématiques : des murs d'eau en pixel art (dessinés en code, aux couleurs de la vague
 * d'Aquarius) et des gerbes d'écume.
 */
import * as THREE from 'three';

const TUILE = { l: 192, h: 128 };
/** Du creux de la vague (en bas) à la crête. */
const BLEUS = ['#123a78', '#1a4f96', '#2569b4', '#3585cc', '#4fa3dd'];

/** Hauteur de la crête (en pixels depuis le haut) : une ligne de bosses qui se répète sans raccord. */
const crete = (x) => {
  const a = (x / TUILE.l) * Math.PI * 2;
  return 17 + Math.sin(a * 2) * 6 + Math.sin(a * 5 + 1) * 4 + Math.sin(a * 11 + 2) * 2;
};

let texture = null;
function textureVague() {
  if (texture) return texture;
  const toile = document.createElement('canvas');
  toile.width = TUILE.l;
  toile.height = TUILE.h;
  const ctx = toile.getContext('2d');
  const pixel = (x, y, couleur, l = 1, h = 1) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(x, y, l, h);
  };
  for (let x = 0; x < TUILE.l; x++) {
    const haut = Math.round(crete(x));
    const a = (x / TUILE.l) * Math.PI * 2;
    // L'écume déborde de la crête et coule en doigts plus ou moins longs.
    const ecume = 7 + Math.round(4 * Math.abs(Math.sin(a * 8)) + 7 * Math.max(0, Math.sin(a * 13 + 0.7)));
    for (let y = haut; y < TUILE.h; y++) {
      const p = (y - haut) / (TUILE.h - haut);
      // Bandes de bleu, tramées à leur jonction.
      const n = (1 - p) * (BLEUS.length - 1) + ((x + y) % 2 ? 0.25 : -0.25);
      pixel(x, y, BLEUS[THREE.MathUtils.clamp(Math.round(n), 0, BLEUS.length - 1)]);
    }
    pixel(x, haut, '#7fb4d8');
    pixel(x, haut + 1, '#d6ebf5', 1, ecume);
    pixel(x, haut + 1 + ecume, '#9fcbe6', 1, 3);
  }
  // Des filets clairs remontent dans le mur d'eau, courbés vers la crête.
  for (let k = 0; k < 26; k++) {
    const x0 = (k * 71) % TUILE.l;
    const y0 = 44 + ((k * 37) % 74);
    const l = 10 + ((k * 13) % 18);
    for (let i = 0; i < l; i++) pixel((x0 + i) % TUILE.l, y0 - Math.round((i * i) / l / 2), k % 3 ? '#5fb0e2' : '#a9d6ee', 1, k % 4 ? 1 : 2);
  }
  texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

/**
 * Un raz-de-marée vu de face : trois murs d'eau l'un derrière l'autre, qui glissent en sens contraires.
 * L'objet a son pied à y = 0 ; on le fait monter de sous la mer (ou de sous le plancher).
 */
export function creerRazDeMaree({ largeur, hauteur, ecart = 1 }) {
  const objet = new THREE.Group();
  const murs = [0, 1, 2].map((k) => {
    const h = hauteur * (1 - k * 0.2);
    const map = textureVague().clone();
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = largeur / ((h * TUILE.l) / TUILE.h);
    map.offset.x = k * 0.37;
    const geo = new THREE.PlaneGeometry(largeur, h);
    geo.translate(0, h / 2, 0);
    // Devant : plus clair. Sans lumière ni brouillard, pour rester lisible la nuit.
    const mur = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, transparent: true, fog: false, color: ['#8d9fc4', '#b0c0dc', '#d2dcec'][k] }));
    mur.position.z = k * ecart;
    mur.renderOrder = 30 + k; // devant les personnages qu'il recouvre
    objet.add(mur);
    return mur;
  });
  return {
    objet,
    mettreAJour(dt) {
      murs.forEach((m, k) => {
        m.material.map.offset.x += dt * [0.1, -0.16, 0.24][k];
      });
    },
    liberer() {
      for (const m of murs) {
        m.geometry.dispose();
        m.material.map.dispose();
        m.material.dispose();
      }
    },
  };
}

/** Des gouttes d'écume qui jaillissent puis retombent. `taille` : celle d'une goutte. */
export function creerEcume(scene, { taille = 0.3, nombre = 700, gravite = 9 } = {}) {
  const loin = -999;
  const positions = new Float32Array(nombre * 3).fill(loin);
  const gouttes = Array.from({ length: nombre }, () => ({ v: new THREE.Vector3(), reste: 0 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  // Une goutte ronde en gros pixels (sans image, un point est un carré).
  const toile = document.createElement('canvas');
  toile.width = toile.height = 6;
  const ctx = toile.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 0, 4, 6);
  ctx.fillRect(0, 1, 6, 4);
  const map = new THREE.CanvasTexture(toile);
  map.magFilter = THREE.NearestFilter;
  const mat = new THREE.PointsMaterial({ map, color: '#c4e2f2', size: taille, alphaTest: 0.5, transparent: true, fog: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 40;
  scene.add(points);
  let suivante = 0;
  return {
    /** centre : [x, y, z] ; etendue : [x, y, z] autour du centre ; elan : vitesse ajoutée à toutes les gouttes. */
    jaillir([x, y, z], { nombre: n = 60, vitesse = 5, etendue = [1, 0.5, 1], elan = [0, 0, 0], duree = 1.4 } = {}) {
      const autour = () => Math.random() * 2 - 1;
      for (let k = 0; k < n; k++) {
        const i = suivante;
        suivante = (suivante + 1) % nombre;
        positions.set([x + autour() * etendue[0], y + autour() * etendue[1], z + autour() * etendue[2]], i * 3);
        gouttes[i].v.set(autour(), Math.random() * 1.4, autour()).multiplyScalar(vitesse * (0.4 + Math.random() * 0.6));
        gouttes[i].v.add(new THREE.Vector3(...elan));
        gouttes[i].reste = duree * (0.6 + Math.random() * 0.4);
      }
    },
    mettreAJour(dt) {
      gouttes.forEach((g, i) => {
        if (g.reste <= 0) return;
        g.reste -= dt;
        g.v.y -= gravite * dt;
        if (g.reste <= 0) positions[i * 3 + 1] = loin;
        else {
          positions[i * 3] += g.v.x * dt;
          positions[i * 3 + 1] += g.v.y * dt;
          positions[i * 3 + 2] += g.v.z * dt;
        }
      });
      geo.attributes.position.needsUpdate = true;
    },
    liberer() {
      geo.dispose();
      map.dispose();
      mat.dispose();
    },
  };
}
