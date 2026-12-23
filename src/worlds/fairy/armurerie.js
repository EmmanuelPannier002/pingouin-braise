/**
 * Les objets de l'armurerie, tous en volume : armes, armures sur pied, râteliers, forge, enclume, meule.
 * Les armes viennent de l'image « etal_armes », détourées une à une (arme_*.png) pour leur donner une épaisseur.
 * Chaque fabrique renvoie un groupe posé sur y = 0 ; sans l'image, elle renvoie un groupe vide ou plus simple.
 */
import * as THREE from 'three';
import { boite } from '../../engine/decor.js';
import { dessinerPictogramme } from '../../engine/pictogrammes.js';
import { enRelief } from './relief.js';

const BOIS = '#6b4226';
const BOIS_CLAIR = '#8a5a34';
const FER = '#4a4a56';
const OR = '#d9a336';

/** Une toile en gros pixels, prête à poser sur un volume. */
export function toile(largeur, hauteur, dessin) {
  const t = document.createElement('canvas');
  t.width = largeur;
  t.height = hauteur;
  dessin(t.getContext('2d'), largeur, hauteur);
  const tex = new THREE.CanvasTexture(t);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex });
}

export const ombrer = (objet) => {
  objet.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return objet;
};

/** Ajoute `objet` (s'il existe) au groupe, à la place et à l'inclinaison demandées. */
export function placer(g, objet, x, y, z, [rx = 0, ry = 0, rz = 0] = []) {
  if (!objet) return null;
  objet.position.set(x, y, z);
  objet.rotation.set(rx, ry, rz);
  g.add(objet);
  return objet;
}

/** Bois veiné (la planche du panneau de bois), répété selon la taille de la pièce. */
export function bois(o, l = 1, h = 1, teinte = '#ffffff') {
  const planches = o.morceau('panneau_bois', [6, 20, 176, 86]);
  if (!planches) return new THREE.MeshLambertMaterial({ color: BOIS });
  const tex = planches.clone();
  tex.repeat.set(l / 1.6, h / 0.8);
  tex.needsUpdate = true;
  return o.matImage(tex, teinte);
}

/** Une pièce de bois veiné, le fil dans le sens de la longueur. */
export function planche(o, l, h, p, teinte) {
  const large = Math.max(l, p);
  if (h <= large) return boite(l, h, p, bois(o, large, h, teinte));
  const m = boite(l, h, p, bois(o, h, large, teinte));
  const { uv } = m.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  return m;
}

// ---------- Armes ----------

const LARGEUR_ARME = { arme_epee: 0.31, arme_hache: 0.5, arme_heaume: 0.46 };

/** Une arme à plat, épaisse, la pointe en bas. */
export const arme = (textures, nom, profondeur = 0.08) => enRelief(textures[nom], { largeur: LARGEUR_ARME[nom] ?? 0.36, profondeur, bosses: 0.03 });

/** Les bords d'une image découpée, ligne par ligne : [gauche, droite] en pixels, ou null. */
const silhouettes = new WeakMap();
function silhouette({ image }) {
  if (silhouettes.has(image)) return silhouettes.get(image);
  const t = document.createElement('canvas');
  t.width = image.width;
  t.height = image.height;
  const ctx = t.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, t.width, t.height);
  const lignes = [];
  for (let y = 0; y < t.height; y++) {
    let [a, b] = [-1, -1];
    for (let x = 0; x < t.width; x++) {
      if (data[(y * t.width + x) * 4 + 3] < 128) continue;
      if (a < 0) a = x;
      b = x + 1;
    }
    lignes.push(a < 0 ? null : [a, b]);
  }
  silhouettes.set(image, lignes);
  return lignes;
}

/**
 * Un objet rond (heaume, cuirasse) : son image de face est enroulée autour d'une forme tournée qui suit sa silhouette.
 * `aplat` : profondeur par rapport à la largeur (1 = rond).
 */
export function tourner(texture, largeur, aplat = 1) {
  if (!texture?.image) return null;
  const { width: l, height: h } = texture.image;
  const u = largeur / l;
  const lignes = silhouette(texture);
  const y1 = lignes.findIndex(Boolean);
  const y2 = lignes.findLastIndex(Boolean);
  const [tours, etages] = [24, 24];
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let k = 0; k <= etages; k++) {
    const y = Math.round(y1 + ((y2 - y1) * k) / etages);
    const [a, b] = lignes[y];
    const [c, r] = [(a + b) / 2, (b - a) / 2];
    for (let i = 0; i <= tours; i++) {
      const angle = -Math.PI / 2 + (i / tours) * Math.PI * 2;
      positions.push((c - l / 2 + r * Math.sin(angle)) * u, (y2 + 1 - y) * u, r * Math.cos(angle) * u * aplat);
      // Un peu à l'intérieur du contour : le trait sombre du bord ne s'étale pas sur les côtés.
      uvs.push((c + Math.max(0, r - 3) * Math.sin(angle)) / l, 1 - (Math.min(y2 - 2, Math.max(y1 + 3, y)) + 0.5) / h);
    }
  }
  for (let k = 0; k < etages; k++) {
    for (let i = 0; i < tours; i++) {
      const n = k * (tours + 1) + i;
      indices.push(n, n + tours + 1, n + 1, n + 1, n + tours + 1, n + tours + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return ombrer(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide })));
}

/** Bouclier rond bombé : jante en saillie, champ courbe, ombon au centre. `couleur` : '' (rouge), '_bleu' ou '_vert'. Centré sur l'origine, dos en z = 0. */
export function bouclier(textures, largeur = 0.9, couleur = '') {
  const map = textures[`arme_bouclier${couleur}`];
  if (!map) return null;
  const R = largeur / 2;
  // [rayon, hauteur] du centre au bord.
  const profil = [[0, 0.3], [0.1, 0.29], [0.2, 0.24], [0.25, 0.17], [0.33, 0.16], [0.36, 0.13], [0.55, 0.11], [0.78, 0.06], [0.81, 0.1], [0.96, 0.08], [0.98, 0]];
  const g = new THREE.LatheGeometry(profil.map(([r, z]) => new THREE.Vector2(r * R, -z * R * 1.3)), 32);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, Math.abs(p.getZ(i)));
    g.attributes.uv.setXY(i, 0.5 + p.getX(i) / largeur, 0.5 + p.getY(i) / largeur);
  }
  g.computeVertexNormals();
  return ombrer(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })));
}

/** Une armure complète sur son mannequin de bois : socle, jupe et plastron, épaulières, heaume. */
export function armure(o, textures, teinte = '#ffffff') {
  const g = new THREE.Group();
  g.add(o.ombreAuSol(0.7));
  placer(g, planche(o, 0.95, 0.14, 0.8, '#c89a78'), 0, 0.07, 0);
  placer(g, boite(0.88, 0.03, 0.73, OR), 0, 0.15, 0);
  placer(g, planche(o, 0.8, 0.08, 0.66, '#e0b090'), 0, 0.2, 0);
  const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 10), new THREE.MeshLambertMaterial({ color: BOIS_CLAIR }));
  placer(g, pied, 0, 0.45, 0);
  const plastron = tourner(textures.arme_cuirasse, 0.74, 0.62);
  const heaume = tourner(textures.arme_heaume, 0.42, 1);
  if (!plastron || !heaume) return ombrer(g);
  plastron.material.color.set(teinte);
  heaume.material.color.set(teinte);
  placer(g, plastron, 0, 0.52, 0);
  placer(g, heaume, 0, 1.36, 0.02);
  // Épaulières : trois lames qui se chevauchent, prises dans l'acier du heaume, bordées d'or.
  const acier = new THREE.MeshLambertMaterial({ map: o.morceau('arme_heaume', [8, 44, 34, 18]), color: teinte });
  const lisse = new THREE.MeshLambertMaterial({ map: o.morceau('arme_cuirasse', [12, 36, 18, 8]), color: teinte });
  for (const cote of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const r = 0.185 - k * 0.022;
      const lame = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), acier.map ? lisse : acier);
      placer(g, lame, cote * (0.33 + k * 0.045), 1.21 - k * 0.075, 0, [0, 0, -cote * 0.45]);
      const lisere = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 18), new THREE.MeshLambertMaterial({ color: OR }));
      placer(g, lisere, cote * (0.33 + k * 0.045), 1.205 - k * 0.075, 0, [Math.PI / 2, cote * -0.45, 0]);
    }
  }
  return ombrer(g);
}

// ---------- Présentoirs ----------

/** Râtelier mural : une vraie niche (fond de planches en retrait, cadre épais), deux barres, et des armes accrochées. */
export function ratelierMural(o, textures, l, h, armes) {
  const g = new THREE.Group();
  const e = 0.16;
  placer(g, planche(o, l, h, 0.05, '#b48468'), 0, h / 2, 0.025);
  for (const y of [e / 2 - 0.05, h - e / 2 + 0.05]) placer(g, planche(o, l + 0.24, e, 0.42, '#f0bc98'), 0, y, 0.21);
  for (const cote of [-1, 1]) {
    placer(g, planche(o, e, h, 0.36, '#e0ac88'), cote * (l / 2 - e / 2 + 0.06), h / 2, 0.18);
    // Coins ferrés.
    for (const y of [0.03, h - 0.03]) placer(g, boite(0.22, 0.22, 0.03, FER), cote * (l / 2 - 0.02), y, 0.425);
    for (const y of [0.03, h - 0.03]) placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshLambertMaterial({ color: OR })), cote * (l / 2 - 0.02), y, 0.445);
  }
  for (const y of [h * 0.34, h * 0.7]) placer(g, planche(o, l - 0.3, 0.07, 0.09, '#c89878'), 0, y, 0.09);
  for (const [nom, x, y, rz = 0] of armes) {
    const objet = nom.startsWith('arme_bouclier') ? bouclier(textures, 0.92, nom.slice(13)) : nom === 'arme_heaume' ? tourner(textures.arme_heaume, 0.54, 0.8) : arme(textures, nom);
    placer(g, objet, x, y, nom === 'arme_heaume' ? 0.24 : 0.14, [0, 0, rz]);
  }
  return ombrer(g);
}

/** L'enseigne derrière l'armurier : un bouclier devant deux épées croisées, sur un velours bleu encadré. */
export function embleme(o, textures, l = 2.4, h = 1.5) {
  const g = new THREE.Group();
  const velours = toile(80, 50, (ctx, L, H) => {
    ctx.fillStyle = '#2f4f8a';
    ctx.fillRect(0, 0, L, H);
    for (let y = 0; y < H; y += 10) {
      for (let x = (y / 10) % 2 ? 0 : 8; x < L; x += 16) {
        ctx.fillStyle = '#26427a';
        for (let k = 0; k < 3; k++) ctx.fillRect(x - k, y + 3 - (2 - k), 1 + 2 * k, 5 - 2 * k);
        ctx.fillStyle = '#c8962e';
        ctx.fillRect(x, y + 3, 1, 1);
      }
    }
  });
  placer(g, boite(l, h, 0.06, velours), 0, h / 2, 0.03);
  for (const [L, H, x, y] of [[l + 0.24, 0.16, 0, 0], [l + 0.24, 0.16, 0, h], [0.16, h, -l / 2, h / 2], [0.16, h, l / 2, h / 2]]) {
    placer(g, planche(o, L, H, 0.24, '#f0bc98'), x, y, 0.12);
    const long = L > H;
    placer(g, boite(long ? l - 0.14 : 0.04, long ? 0.04 : h - 0.14, 0.05, OR), x + (long ? 0 : -Math.sign(x) * 0.1), y + (long ? (y ? -0.1 : 0.1) : 0), 0.2);
  }
  for (const cote of [-1, 1]) {
    const pivot = new THREE.Group();
    placer(pivot, arme(textures, 'arme_epee'), 0, -0.6, 0);
    pivot.scale.setScalar(1.3);
    placer(g, pivot, 0, h / 2, cote > 0 ? 0.08 : 0.16, [0, 0, cote * 0.95]);
  }
  placer(g, bouclier(textures, 0.84), 0, h / 2, 0.27);
  return ombrer(g);
}

/**
 * Meuble d'exposition : un caisson de planches entre quatre montants, avec socle et moulure,
 * et un casier incliné vers le client. `garnir(plan, l, p)` pose la marchandise : x à droite, y vers le haut du casier, z vers soi.
 */
export function presentoir(o, l, p, couleur, garnir) {
  const g = new THREE.Group();
  g.add(o.ombreAuSol(l * 0.62));
  placer(g, planche(o, l - 0.12, 0.62, p - 0.12), 0, 0.37, 0);
  placer(g, planche(o, l + 0.08, 0.12, p + 0.08, '#d8a484'), 0, 0.06, 0);
  placer(g, planche(o, l + 0.1, 0.08, p + 0.1, '#f0bc98'), 0, 0.7, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) placer(g, planche(o, 0.14, 0.68, 0.14, '#d8a484'), (x * (l - 0.1)) / 2, 0.34, (z * (p - 0.1)) / 2);
  // Panneaux en saillie sur le devant.
  const n = Math.round(l / 0.8);
  for (let k = 0; k < n; k++) {
    const pas = (l - 0.3) / n;
    placer(g, planche(o, pas - 0.12, 0.36, 0.05, '#d8a888'), -l / 2 + 0.15 + pas * (k + 0.5), 0.39, p / 2 - 0.04);
  }
  // Le casier : relevé au fond, face à la caméra.
  const pente = 0.36;
  const casier = new THREE.Group();
  const [L, P] = [l - 0.02, p + 0.02];
  const fond = toile(Math.round(L * 32), Math.round(P * 32), (ctx, w, h) => {
    ctx.fillStyle = couleur[0];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = couleur[1];
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 0 : 3; x < w; x += 6) ctx.fillRect(x, y, 2, 1);
  });
  placer(casier, boite(L, P, 0.08, fond), 0, 0, 0);
  for (const y of [-P / 2, P / 2]) placer(casier, planche(o, L + 0.12, 0.08, 0.22, '#f0bc98'), 0, y, 0.04);
  for (const x of [-L / 2, L / 2]) placer(casier, planche(o, 0.08, P, 0.22, '#f0bc98'), x, 0, 0.04);
  for (const y of [-P / 2 + 0.06, P / 2 - 0.06]) placer(casier, boite(L - 0.08, 0.025, 0.03, OR), 0, y, 0.055);
  garnir(casier, L, P);
  placer(g, casier, 0, 0.78 + (Math.sin(pente) * P) / 2, 0, [pente - Math.PI / 2, 0, 0]);
  // Ce qui porte le casier, à l'arrière.
  placer(g, planche(o, l - 0.1, Math.sin(pente) * P, 0.1, '#d8a484'), 0, 0.74 + (Math.sin(pente) * P) / 2, -p / 2 + 0.05);
  return ombrer(g);
}

/** Dagues rangées deux par deux entre des cloisons de bois. */
export function dagues(o, textures) {
  const noms = ['rouge', 'bleue', 'verte', 'violette'];
  return (casier, l, p) => {
    const pas = (l - 0.1) / 4;
    noms.forEach((nom, k) => {
      const x = -l / 2 + 0.05 + pas * (k + 0.5);
      if (k) placer(casier, planche(o, 0.05, p - 0.06, 0.16, '#e0ac88'), x - pas / 2, 0, 0.06);
      for (const cote of [-1, 1]) placer(casier, arme(textures, `arme_dague_${nom}`, 0.07), x + cote * 0.17, -0.31, 0.05);
    });
  };
}

/** Un pin en relief, à la couleur de sa pierre. */
const texturesPins = new Map();
export function pin([claire, sombre], largeur = 0.34) {
  if (!texturesPins.has(claire)) {
    const { map } = toile(48, 48, (ctx) => {
      ctx.scale(4, 4);
      dessinerPictogramme(ctx, 'pin', 0, 0, { b: claire, n: sombre });
    });
    texturesPins.set(claire, map);
  }
  const g = new THREE.Group();
  placer(g, enRelief(texturesPins.get(claire), { largeur, profondeur: 0.06 }), 0, 0, 0);
  const pierre = new THREE.Mesh(new THREE.SphereGeometry(largeur * 0.17, 12, 8), new THREE.MeshLambertMaterial({ color: claire, emissive: sombre, emissiveIntensity: 0.6 }));
  pierre.scale.z = 0.6;
  placer(g, pierre, 0, largeur * 0.54, 0.06);
  return g;
}

/** Les pins, chacun sur son petit coussin. */
export const pins = (pierres, colonnes) => (casier, l, p) => {
  const lignes = Math.ceil(pierres.length / colonnes);
  const coussin = new THREE.MeshLambertMaterial({ color: '#a8323c' });
  pierres.forEach((pierre, i) => {
    const x = -l / 2 + (l * ((i % colonnes) + 0.5)) / colonnes;
    const y = p / 2 - (p * (Math.floor(i / colonnes) + 0.5)) / lignes;
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 10), coussin);
    c.scale.set(1, 1, 0.3);
    placer(casier, c, x, y, 0.05);
    placer(casier, pin(pierre), x, y - 0.17, 0.11);
  });
};

/** Tonneau ouvert d'où dépassent des armes : [[nom, x, z, penche]…]. */
export function tonneauArmes(o, textures, armes, hauteur = 1) {
  const g = o.tonneau(hauteur);
  g.add(o.ombreAuSol(0.6));
  const creux = new THREE.Mesh(new THREE.CircleGeometry(hauteur * 0.29, 18), new THREE.MeshLambertMaterial({ color: '#1c100a' }));
  placer(g, creux, 0, hauteur + 0.005, 0, [-Math.PI / 2, 0, 0]);
  for (const [nom, x, z, penche, y = 0] of armes) placer(g, arme(textures, nom), x, y, z, [0, 0, penche]);
  return ombrer(g);
}

// ---------- Le coin du forgeron ----------

/** Billot cerclé de fer, avec l'enclume et le marteau. */
export function enclume(o, textures) {
  const g = new THREE.Group();
  g.add(o.ombreAuSol(0.75));
  const tour = bois(o, 2.4, 0.5, '#a87a5c');
  const dessus = new THREE.MeshLambertMaterial({ map: o.morceau('table_ronde', [60, 63, 100, 13]) });
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.47, 0.5, 18), [tour, dessus, dessus]), 0, 0.25, 0);
  for (const y of [0.12, 0.4]) placer(g, new THREE.Mesh(new THREE.TorusGeometry(0.455 - y * 0.06, 0.025, 6, 20), new THREE.MeshLambertMaterial({ color: FER })), 0, y, 0, [Math.PI / 2, 0, 0]);
  const e = enRelief(textures.enclume, { largeur: 0.98, profondeur: 0.34 });
  if (e) {
    placer(g, e, 0.02, 0.49, -0.17);
    // Le dessus : une table d'acier claire (la tranche de l'image y serait sombre).
    placer(g, boite(0.68, 0.03, 0.34, '#a9a6b2'), 0.14, 0.49 + (0.98 * 48) / 82, 0);
  }
  // Une lame rougie posée dessus, et le marteau.
  const lame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.08), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
  placer(g, lame, -0.02, 1.09, 0.06, [0, 0.25, 0]);
  placer(g, enRelief(textures.marteau, { largeur: 0.26, profondeur: 0.13 }), 0.36, 1.08, 0.1, [-Math.PI / 2, 0, -0.5]);
  return ombrer(g);
}

/** Petite forge de pierre : foyer de braises, soufflet, hotte ouverte. `userData.animer(t)` fait rougeoyer les braises. */
export function forge(o) {
  const g = new THREE.Group();
  g.add(o.ombreAuSol(1));
  const pierre = (l, h) => {
    const tex = o.morceau('mur_taverne', [0, 0, 512, 220]);
    if (!tex) return new THREE.MeshLambertMaterial({ color: '#8a8078' });
    const t = tex.clone();
    t.repeat.set(l / 2.2, h / 0.95);
    t.needsUpdate = true;
    return o.matImage(t, '#a89c94');
  };
  placer(g, boite(1.3, 0.72, 0.95, pierre(1.3, 0.72)), 0, 0.36, 0);
  placer(g, boite(1.42, 0.12, 1.07, pierre(1.4, 0.4)), 0, 0.06, 0);
  // La margelle, autour du feu.
  for (const z of [-0.44, 0.44]) placer(g, boite(1.42, 0.2, 0.2, pierre(1.4, 0.3)), 0, 0.8, z);
  for (const x of [-0.61, 0.61]) placer(g, boite(0.2, 0.2, 0.72, pierre(0.7, 0.3)), x, 0.8, 0);
  const lit = toile(32, 24, (ctx, l, h) => {
    ctx.fillStyle = '#2a0e08';
    ctx.fillRect(0, 0, l, h);
    for (let k = 0; k < 150; k++) {
      ctx.fillStyle = ['#ff7a1f', '#d8321f', '#ffc04a', '#5a1a10'][k % 4];
      ctx.fillRect((k * 13) % l, (k * 7 + (k >> 3)) % h, 2, 1);
    }
  });
  Object.assign(lit, { emissive: new THREE.Color(0xffffff), emissiveMap: lit.map });
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.72), lit), 0, 0.8, 0, [-Math.PI / 2, 0, 0]);
  const braises = [new THREE.MeshBasicMaterial({ color: 0xff7a28 }), new THREE.MeshBasicMaterial({ color: 0xd83a18 }), new THREE.MeshLambertMaterial({ color: '#2a1a18' })];
  for (let k = 0; k < 34; k++) {
    const r = 0.05 + ((k * 7) % 5) * 0.012;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r), braises[k % 3]);
    placer(g, b, Math.sin(k * 2.4) * 0.44 * Math.sqrt(k / 34), 0.83 + 0.09 * (1 - k / 34), Math.cos(k * 2.4) * 0.27 * Math.sqrt(k / 34), [k, k * 2, 0]);
  }
  ombrer(g);
  const feu = new THREE.PointLight(0xff8a30, 5, 5, 1.6);
  feu.position.set(0.2, 1.4, 0.3);
  const halo = o.halo(1.5, 0xff7a28);
  halo.position.set(0, 0.95, 0.1);
  g.add(feu, halo);
  g.userData.animer = (t) => {
    const souffle = Math.sin(t * 2.2) * 0.5 + Math.sin(t * 7.3) * 0.2;
    feu.intensity = 5 + souffle * 1.6;
    halo.scale.setScalar(1.5 + souffle * 0.12);
    lit.emissiveIntensity = 0.9 + souffle * 0.3;
    braises[0].color.setRGB(1, 0.32 + souffle * 0.1, 0.06);
  };
  return g;
}

/** Meule à aiguiser : la pierre tourne entre deux montants, au-dessus de son auge, une épée posée contre elle. */
export function meule(o, textures) {
  const g = new THREE.Group();
  g.add(o.ombreAuSol(0.75));
  const gres = toile(32, 32, (ctx, l, h) => {
    ctx.fillStyle = '#a39a8c';
    ctx.fillRect(0, 0, l, h);
    for (let k = 0; k < 130; k++) {
      ctx.fillStyle = ['#8d8478', '#b8afa0', '#978d7f'][k % 3];
      ctx.fillRect((k * 11) % l, (k * 5 + (k >> 2)) % h, 2, 1);
    }
  });
  const roue = new THREE.Group();
  placer(roue, new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 24), gres), 0, 0, 0, [Math.PI / 2, 0, 0]);
  placer(roue, new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.02, 6, 24), new THREE.MeshLambertMaterial({ color: '#7d7468' })), 0, 0, 0.1);
  placer(roue, boite(0.16, 0.16, 0.24, FER), 0, 0, 0);
  placer(g, roue, 0, 0.72, 0);
  for (const z of [-0.22, 0.22]) {
    placer(g, planche(o, 1.2, 0.1, 0.1, '#f0bc98'), 0, 0.62, z);
    for (const x of [-0.5, 0.5]) placer(g, planche(o, 0.1, 0.64, 0.1, '#d8a484'), x, 0.32, z, [0, 0, x * 0.3]);
    placer(g, boite(0.16, 0.16, 0.06, FER), 0, 0.71, z);
  }
  placer(g, planche(o, 0.86, 0.18, 0.34, '#c89878'), 0, 0.28, 0);
  // La manivelle, côté client.
  placer(roue, boite(0.05, 0.26, 0.05, FER), 0, 0.1, 0.32);
  placer(roue, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), new THREE.MeshLambertMaterial({ color: BOIS_CLAIR })), 0, 0.22, 0.4, [Math.PI / 2, 0, 0]);
  placer(g, arme(textures, 'arme_epee'), 0.62, 0.86, -0.04, [0, 0, 1.35]);
  g.userData.animer = (t) => (roue.rotation.z = -t * 1.4);
  return ombrer(g);
}

// ---------- Sur les comptoirs ----------

/** Piles de pièces d'or. */
export function pieces(piles) {
  const g = new THREE.Group();
  const or = new THREE.MeshLambertMaterial({ color: '#f0c040' });
  const tranche = new THREE.MeshLambertMaterial({ color: '#b87a1c' });
  for (const [x, z, n] of piles) {
    for (let k = 0; k < n; k++) placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.022, 12), [tranche, or, tranche]), x + Math.sin(k * 3) * 0.008, 0.014 + k * 0.028, z);
  }
  return ombrer(g);
}

/** Le livre de comptes ouvert : couverture, deux blocs de pages bombés, écriture. */
export function registre() {
  const g = new THREE.Group();
  placer(g, boite(0.66, 0.03, 0.44, '#6a2420'), 0, 0.015, 0);
  const page = toile(24, 32, (ctx, l, h) => {
    ctx.fillStyle = '#f0e2c0';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#6a5038';
    for (let y = 4; y < h - 3; y += 3) ctx.fillRect(3, y, 9 + ((y * 5) % 9), 1);
  });
  const papier = new THREE.MeshLambertMaterial({ color: '#e0d0aa' });
  for (const cote of [-1, 1]) placer(g, new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.4), [papier, papier, page, papier, papier, papier]), cote * 0.155, 0.055, 0, [0, 0, cote * 0.1]);
  return ombrer(g);
}

/** Coussin de velours à glands d'or, avec un objet posé dessus. */
export function coussin(objet, couleur = '#8a2432') {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 12), new THREE.MeshLambertMaterial({ color: couleur }));
  // Un carré aux coins arrondis plutôt qu'une boule écrasée.
  const p = c.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = Math.max(Math.abs(x), Math.abs(z)) / (Math.hypot(x, z) || 1);
    p.setXYZ(i, x / Math.max(k, 0.78), y * 0.32, z / Math.max(k, 0.78));
  }
  c.geometry.computeVertexNormals();
  placer(g, c, 0, 0.115, 0);
  for (const x of [-0.31, 0.31]) for (const z of [-0.31, 0.31]) placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshLambertMaterial({ color: OR })), x, 0.1, z);
  if (objet) g.add(objet);
  return ombrer(g);
}

/** Étagère murale sur ses consoles, garnie : [[objet, x]…] ; `tourne` : angle des objets, pour qu'on les voie de face sur un mur de côté. */
export function etagere(o, l, garniture, tourne = 0) {
  const g = new THREE.Group();
  placer(g, planche(o, l, 0.09, 0.42, '#f0bc98'), 0, 0, 0.21);
  for (const x of [-l / 2 + 0.2, l / 2 - 0.2]) placer(g, planche(o, 0.09, 0.3, 0.26, '#c89878'), x, -0.18, 0.13);
  for (const [objet, x] of garniture) placer(g, objet, x, 0.045, 0.22, [0, tourne, 0]);
  return ombrer(g);
}
