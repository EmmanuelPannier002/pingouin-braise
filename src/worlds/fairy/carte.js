/**
 * Carte du monde, façon JRPG : on y marche « en grand » entre les villes (petites maquettes),
 * les forêts et les montagnes. La forme du pays, les montagnes, forêts, rivières, routes et lieux
 * viennent de content/fairy/monde.json (coordonnées en pixels de la carte de référence).
 *
 * Pour l'instant : la ville de la guilde (on y entre), l'entrée de Hargeon au sud (fermée),
 * et un portail pour revenir au hub des mondes.
 */
import * as THREE from 'three';
import { dansPolygone } from '../../engine/collisions.js';
import { creerSceneExploration } from '../../engine/exploration.js';
import { creerMiniCarte } from '../../engine/minicarte.js';
import { avancer, creerCompteurRencontres } from '../../progression/rencontres.js';
import { feuilleExploration } from './sprites.js';

const PIXELS = 4; // pixels de texture par unité de jeu, pour le sol
const COULEURS = {
  mer: '#2f6fa8',
  sable: '#e4d29a',
  herbe: '#6fae4f',
  herbeSombre: '#64a347',
  herbeClaire: '#7cb956',
  route: '#b89a64',
  riviere: '#4f9ad0',
  sousBois: '#3f7a35',
  rocaille: '#8f8a70',
};

function hasardGraine(graine) {
  let s = graine;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Convertit les coordonnées de la carte de référence (pixels) en coordonnées du monde. */
function convertisseur(monde) {
  const [ox, oy] = monde.origine;
  const e = monde.echelle;
  return ([px, py]) => [(px - ox) * e, (py - oy) * e];
}

// ---------- Sol : une grande texture peinte en pixels ----------

function peindreSol(monde, versMonde, emprise, hasard) {
  const largeur = Math.round((emprise.x2 - emprise.x1) * PIXELS);
  const hauteur = Math.round((emprise.z2 - emprise.z1) * PIXELS);
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext('2d');
  const versToile = (p) => {
    const [x, z] = versMonde(p);
    return [(x - emprise.x1) * PIXELS, (z - emprise.z1) * PIXELS];
  };
  const trace = (points, fermer = true) => {
    ctx.beginPath();
    points.forEach((p, i) => {
      const [x, y] = versToile(p);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (fermer) ctx.closePath();
  };
  const terres = [monde.terre, ...(monde.iles ?? [])];

  // Plage : la terre, un peu plus large, en sable.
  ctx.lineJoin = 'round';
  for (const t of terres) {
    trace(t);
    ctx.fillStyle = COULEURS.sable;
    ctx.strokeStyle = COULEURS.sable;
    ctx.lineWidth = 2.2 * PIXELS;
    ctx.fill();
    ctx.stroke();
  }
  // Herbe, avec un grain de pixels.
  ctx.save();
  ctx.beginPath();
  for (const t of terres) {
    t.forEach((p, i) => {
      const [x, y] = versToile(p);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
  ctx.clip();
  ctx.fillStyle = COULEURS.herbe;
  ctx.fillRect(0, 0, largeur, hauteur);
  for (let k = 0; k < (largeur * hauteur) / 18; k++) {
    ctx.fillStyle = hasard() < 0.5 ? COULEURS.herbeSombre : COULEURS.herbeClaire;
    ctx.fillRect(Math.floor(hasard() * largeur), Math.floor(hasard() * hauteur), 1, 1);
  }
  // Sous-bois et rocaille sous les forêts et les montagnes.
  const tache = (groupe, couleur, facteur) => {
    const [x, y] = versToile([groupe.x, groupe.y]);
    const r = groupe.r * monde.echelle * PIXELS * facteur;
    ctx.fillStyle = couleur;
    for (let k = 0; k < 26; k++) {
      const a = hasard() * Math.PI * 2;
      const d = Math.sqrt(hasard()) * r * 0.8;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.25 + hasard() * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (const f of monde.forets) tache(f, COULEURS.sousBois, 1);
  for (const m of monde.montagnes) tache(m, COULEURS.rocaille, 1.05);
  // Rivières et routes.
  ctx.lineCap = 'round';
  for (const r of monde.rivieres) {
    trace(r, false);
    ctx.strokeStyle = COULEURS.riviere;
    ctx.lineWidth = 1.6 * PIXELS;
    ctx.stroke();
  }
  for (const r of monde.routes) {
    trace(r, false);
    ctx.strokeStyle = COULEURS.route;
    ctx.lineWidth = 1.4 * PIXELS;
    ctx.setLineDash([3 * PIXELS, 1 * PIXELS]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(toile);
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function textureMer() {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 64;
  const ctx = toile.getContext('2d');
  ctx.fillStyle = COULEURS.mer;
  ctx.fillRect(0, 0, 64, 64);
  const h = hasardGraine(7);
  for (let k = 0; k < 22; k++) {
    ctx.fillStyle = h() < 0.5 ? '#4a8cc4' : '#2a6098';
    const x = Math.floor(h() * 64);
    const y = Math.floor(h() * 64);
    ctx.fillRect(x, y, 4 + Math.floor(h() * 6), 1);
  }
  const t = new THREE.CanvasTexture(toile);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Maquettes : montagnes, arbres, villes ----------

function maison(couleurToit, hauteur = 0.9) {
  const g = new THREE.Group();
  const murs = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, hauteur, 1),
    new THREE.MeshStandardMaterial({ color: 0xf1e4c8, flatShading: true }),
  );
  murs.position.y = hauteur / 2;
  const toit = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 0.7, 4),
    new THREE.MeshStandardMaterial({ color: couleurToit, flatShading: true }),
  );
  toit.position.y = hauteur + 0.35;
  toit.rotation.y = Math.PI / 4;
  murs.castShadow = toit.castShadow = true;
  g.add(murs, toit);
  return g;
}

function construireVilleMaquette(banniere, hasard) {
  const g = new THREE.Group();
  const toits = [0xd9692e, 0xc8502a, 0xe08a3a, 0x8a4a3a];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + hasard() * 0.2;
    const d = 3 + hasard() * 1.8;
    // On laisse la rue sud libre (l'entrée).
    if (Math.abs(Math.sin(a) - 1) < 0.08 && Math.cos(a) > -0.2 && Math.cos(a) < 0.2) continue;
    const m = maison(toits[k % toits.length], 0.7 + hasard() * 0.5);
    m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d * 0.8 - 0.4);
    m.rotation.y = -a + Math.PI / 2;
    g.add(m);
  }
  // La guilde : plus haute, au nord, avec sa bannière.
  const guilde = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 1.6), new THREE.MeshStandardMaterial({ color: 0xe8d6b0, flatShading: true }));
  corps.position.y = 0.9;
  const toit = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.2, 4), new THREE.MeshStandardMaterial({ color: 0x9a3a2a, flatShading: true }));
  toit.position.y = 2.4;
  toit.rotation.y = Math.PI / 4;
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4), new THREE.MeshStandardMaterial({ color: 0x5a3a20 }));
  mat.position.y = 3.4;
  const drapeau = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.5),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(banniere?.couleur ?? '#d33'), side: THREE.DoubleSide }),
  );
  drapeau.position.set(0.42, 3.8, 0);
  corps.castShadow = toit.castShadow = true;
  guilde.add(corps, toit, mat, drapeau);
  guilde.position.set(0, 0, -2.4);
  g.add(guilde);
  // Petite place et fontaine au centre.
  const place = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshStandardMaterial({ color: 0xcfc2a0 }));
  place.rotation.x = -Math.PI / 2;
  place.position.y = 0.02;
  g.add(place);
  return { groupe: g, drapeau };
}

function construirePort(hasard) {
  const g = new THREE.Group();
  const toits = [0x3a6a9a, 0x2a5a8a, 0xd9692e, 0x4a7aa0];
  for (let k = 0; k < 11; k++) {
    const m = maison(toits[k % toits.length], 0.6 + hasard() * 0.5);
    m.position.set(-3 + (k % 4) * 1.7 + hasard() * 0.3, 0, -2.2 + Math.floor(k / 4) * 1.6);
    m.rotation.y = (hasard() - 0.5) * 0.4;
    g.add(m);
  }
  // Phare.
  const phare = new THREE.Group();
  const fut = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0xf4f0e6 }));
  fut.position.y = 1.6;
  const bande = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0xc8342c }));
  bande.position.y = 2.2;
  const feu = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffd060, emissiveIntensity: 2 }),
  );
  feu.position.y = 3.45;
  fut.castShadow = true;
  phare.add(fut, bande, feu);
  phare.position.set(4.6, 0, 3.2);
  g.add(phare);
  // Jetée et bateaux.
  const bois = new THREE.MeshStandardMaterial({ color: 0x8a6a40, flatShading: true });
  const jetee = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 5), bois);
  jetee.position.set(2.4, 0.05, 4.6);
  g.add(jetee);
  const bateaux = [];
  for (const [x, z] of [
    [3.6, 5.6],
    [1.0, 6.4],
  ]) {
    const b = new THREE.Group();
    const coque = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 1.6), bois);
    coque.position.y = 0.1;
    const voile = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshStandardMaterial({ color: 0xf4efe2, side: THREE.DoubleSide }));
    voile.position.set(0, 0.9, 0);
    voile.rotation.y = Math.PI / 2;
    b.add(coque, voile);
    b.position.set(x, 0, z);
    g.add(b);
    bateaux.push(b);
  }
  return { groupe: g, feu, bateaux };
}

function construirePortail() {
  const g = new THREE.Group();
  const pierre = new THREE.MeshStandardMaterial({ color: 0x8a8aa0, flatShading: true });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), pierre);
    p.position.set(Math.cos(a) * 1.3, 0.55, Math.sin(a) * 1.3);
    p.castShadow = true;
    g.add(p);
  }
  const lumiere = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 24),
    new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x6fb8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.8 }),
  );
  lumiere.rotation.x = -Math.PI / 2;
  lumiere.position.y = 0.05;
  g.add(lumiere);
  return { groupe: g, lumiere };
}

/** Le mont Hakobe, vu de haut : trois pics de neige, une entrée de sentier, un panneau. */
function construirePiedMontagne() {
  const g = new THREE.Group();
  const mat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true });
  const [roche, neige, bois] = [mat(0x76829a), mat(0xf6f8ff), mat(0x6b4526)];
  const cone = new THREE.ConeGeometry(1, 1, 7);
  cone.translate(0, 0.5, 0);
  for (const [x, z, r, h] of [[0, -2, 3, 6.4], [-2.6, -1, 2, 3.8], [2.7, -1.2, 2.1, 4.2]]) {
    const base = new THREE.Mesh(cone, roche);
    base.scale.set(r, h, r);
    base.position.set(x, 0, z);
    const sommet = new THREE.Mesh(cone, neige);
    sommet.scale.set(r * 0.62, h * 0.6, r * 0.62);
    sommet.position.set(x, h * 0.42, z);
    g.add(base, sommet);
  }
  for (const [x, z] of [[-2.2, 1.6], [2.4, 1.4], [3.3, 0.8]]) {
    const sapin = new THREE.Mesh(cone, mat(0x3f6f72));
    sapin.scale.set(0.6, 1.5, 0.6);
    sapin.position.set(x, 0, z);
    const manteau = new THREE.Mesh(cone, neige);
    manteau.scale.set(0.4, 0.95, 0.4);
    manteau.position.set(x, 0.62, z);
    g.add(sapin, manteau);
  }
  const poteau = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), bois);
  poteau.position.set(-1.2, 0.65, 2.2);
  const planche = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.12), mat(0xb58148));
  planche.position.set(-1.2, 1.2, 2.3);
  g.add(poteau, planche);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** L'entrée du bois, vue de haut : des sapins serrés et un panneau indicateur. */
function construireEntreeForet() {
  const g = new THREE.Group();
  const bois = new THREE.MeshStandardMaterial({ color: 0x6b4526, flatShading: true });
  const cone = new THREE.ConeGeometry(1, 1, 7);
  cone.translate(0, 0.5, 0);
  for (const [x, z, h] of [[0, -1.7, 4], [0.4, 1.8, 3.6], [2, 0, 4.4]]) {
    const vert = new THREE.MeshStandardMaterial({ color: x > 1 ? 0x24502f : 0x2f6338, flatShading: true });
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(cone, vert);
      const r = 1.25 - k * 0.32;
      c.scale.set(r, h * 0.45, r);
      c.position.set(x, 0.4 + k * h * 0.22, z);
      g.add(c);
    }
    const tronc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 6), bois);
    tronc.position.set(x, 0.3, z);
    g.add(tronc);
  }
  const poteau = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), bois);
  poteau.position.set(-1.4, 0.65, -1.3);
  const planche = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.12), new THREE.MeshStandardMaterial({ color: 0xb58148, flatShading: true }));
  planche.position.set(-1.3, 1.2, -1.2);
  g.add(poteau, planche);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** Nuages qui passent au-dessus de la carte (et leur ombre légère). */
function construireNuages(scene, emprise, hasard) {
  const nuages = [];
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, flatShading: true });
  for (let k = 0; k < 18; k++) {
    const n = new THREE.Group();
    for (let b = 0; b < 4; b++) {
      const boule = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + hasard() * 1.5, 0), mat);
      boule.position.set(b * 1.8 - 2.7, hasard() * 0.6, (hasard() - 0.5) * 1.5);
      boule.scale.y = 0.6;
      boule.castShadow = true;
      n.add(boule);
    }
    n.position.set(emprise.x1 + hasard() * (emprise.x2 - emprise.x1), 14 + hasard() * 4, emprise.z1 + hasard() * (emprise.z2 - emprise.z1));
    scene.add(n);
    nuages.push(n);
  }
  return nuages;
}

/** L'image de la mini-carte : le sol peint de la carte, avec un petit sommet blanc par montagne. */
function peindreMiniCarte(sol, emprise, sommets) {
  const toile = document.createElement('canvas');
  toile.width = 1100;
  const e = toile.width / (emprise.x2 - emprise.x1);
  toile.height = Math.round((emprise.z2 - emprise.z1) * e);
  const ctx = toile.getContext('2d');
  ctx.fillStyle = COULEURS.mer;
  ctx.fillRect(0, 0, toile.width, toile.height);
  ctx.drawImage(sol, 0, 0, toile.width, toile.height);
  const triangle = (x, y, l, h, couleur) => {
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + l, y);
    ctx.lineTo(x - l, y);
    ctx.closePath();
    ctx.fillStyle = couleur;
    ctx.fill();
  };
  for (const s of [...sommets].sort((a, b) => a.z - b.z)) {
    const x = (s.x - emprise.x1) * e;
    const y = (s.z - emprise.z1) * e;
    const l = s.r * e;
    triangle(x, y + l * 0.4, l, l * 1.9, '#6e6656');
    triangle(x, y - l * 0.75, l * 0.4, l * 0.75, '#f6f8ff');
  }
  return toile;
}

// ---------- La scène ----------

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ monde, nomVille, guilde, joueurs, arrivee: 'magnolia'|'hargeon'|'foret'|{ x, z }, menu?, entrerVille(), retourHub(),
 *           rencontre?(ennemis, position), rodeurs?(defs) => Promise<{ rodeurs, surDemarrer, chaqueImage, surQuitter }>,
 *           hargeonOuvert?: boolean, entrerHargeon?(), foretOuverte?: boolean, entrerForet?(),
 *           objectif?() => { lieu, texte } | null }} options
 *   objectif : le lieu où aller (étoile de la mini-carte), relu en continu.
 *   rencontre : si elle est donnée, on tombe parfois sur des bandits en marchant (combat aléatoire).
 *   rodeurs : ennemis visibles (monde.rodeurs, convertis en coordonnées du monde) qui viennent vers nous.
 */
export async function creerSceneCarte(jeu, options) {
  const { monde, guilde } = options;
  const T = monde.textes;
  const versMonde = convertisseur(monde);
  const hasard = hasardGraine(42);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa8d4f0);
  scene.fog = new THREE.Fog(0xa8d4f0, 60, 140);
  scene.add(new THREE.HemisphereLight(0xd8ecff, 0x4a5a38, 1.2));
  const soleil = new THREE.DirectionalLight(0xfff0d0, 2.0);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 120 });
  soleil.shadow.bias = -0.0008;
  scene.add(soleil, soleil.target);

  // Emprise du monde (toute la terre) et zone jouable.
  const terre = monde.terre.map(versMonde);
  const xs = terre.map((p) => p[0]);
  const zs = terre.map((p) => p[1]);
  const emprise = { x1: Math.min(...xs) - 20, x2: Math.max(...xs) + 20, z1: Math.min(...zs) - 20, z2: Math.max(...zs) + 30 };
  const [jx1, jz1] = versMonde([monde.jouable.x1, monde.jouable.y1]);
  const [jx2, jz2] = versMonde([monde.jouable.x2, monde.jouable.y2]);
  const bornes = { x1: jx1, x2: jx2, z1: jz1, z2: jz2 };

  // Mer (qui ondule) et sol peint.
  const texMer = textureMer();
  texMer.repeat.set((emprise.x2 - emprise.x1) / 8, (emprise.z2 - emprise.z1) / 8);
  const mer = new THREE.Mesh(
    new THREE.PlaneGeometry(emprise.x2 - emprise.x1 + 400, emprise.z2 - emprise.z1 + 400),
    new THREE.MeshStandardMaterial({ map: texMer, roughness: 0.4 }),
  );
  mer.rotation.x = -Math.PI / 2;
  mer.position.set((emprise.x1 + emprise.x2) / 2, -0.08, (emprise.z1 + emprise.z2) / 2);
  mer.receiveShadow = true;
  scene.add(mer);

  const sol = new THREE.Mesh(
    new THREE.PlaneGeometry(emprise.x2 - emprise.x1, emprise.z2 - emprise.z1),
    new THREE.MeshStandardMaterial({ map: peindreSol(monde, versMonde, emprise, hasard), transparent: true, alphaTest: 0.5 }),
  );
  sol.rotation.x = -Math.PI / 2;
  sol.position.set((emprise.x1 + emprise.x2) / 2, 0, (emprise.z1 + emprise.z2) / 2);
  sol.receiveShadow = true;
  scene.add(sol);

  // Grille de ce qui est praticable (1 case = 0,5 unité) : terre ferme, hors montagnes et villes.
  const PAS = 0.5;
  const gx = Math.ceil((bornes.x2 - bornes.x1) / PAS);
  const gz = Math.ceil((bornes.z2 - bornes.z1) / PAS);
  const praticable = new Uint8Array(gx * gz);
  for (let j = 0; j < gz; j++) {
    for (let i = 0; i < gx; i++) {
      praticable[j * gx + i] = dansPolygone(bornes.x1 + (i + 0.5) * PAS, bornes.z1 + (j + 0.5) * PAS, terre) ? 1 : 0;
    }
  }
  const bloquerDisque = (x, z, r) => {
    for (let j = Math.floor((z - r - bornes.z1) / PAS); j <= Math.ceil((z + r - bornes.z1) / PAS); j++) {
      for (let i = Math.floor((x - r - bornes.x1) / PAS); i <= Math.ceil((x + r - bornes.x1) / PAS); i++) {
        if (i < 0 || j < 0 || i >= gx || j >= gz) continue;
        const cx = bornes.x1 + (i + 0.5) * PAS;
        const cz = bornes.z1 + (j + 0.5) * PAS;
        if (Math.hypot(cx - x, cz - z) < r) praticable[j * gx + i] = 0;
      }
    }
  };
  const libre = (x, z) => {
    const i = Math.floor((x - bornes.x1) / PAS);
    const j = Math.floor((z - bornes.z1) / PAS);
    return i >= 0 && j >= 0 && i < gx && j < gz && praticable[j * gx + i] === 1;
  };

  // Lieux (en coordonnées du monde) : on garde leurs abords libres de montagnes et d'arbres.
  const lieux = Object.fromEntries(
    monde.lieux.map((l) => [l.id, { ...l, pos: versMonde(l.position), arr: versMonde(l.arrivee ?? l.position) }]),
  );
  const portail = versMonde(monde.portail);
  const pointsRoutes = monde.routes.flatMap((r) => {
    const pts = r.map(versMonde);
    const res = [];
    for (let k = 0; k < pts.length - 1; k++) {
      for (let t = 0; t <= 1; t += 0.1) res.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]);
    }
    return res;
  });
  const reserve = (x, z, marge) =>
    Object.values(lieux).some((l) => Math.hypot(x - l.pos[0], z - l.pos[1]) < (l.degagement ?? 9) + marge) ||
    Math.hypot(x - portail[0], z - portail[1]) < 4 + marge ||
    pointsRoutes.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 1.6 + marge) ||
    !dansPolygone(x, z, terre);

  // Montagnes (InstancedMesh : une seule géométrie pour toutes).
  const sommets = [];
  for (const m of monde.montagnes) {
    const [cx, cz] = versMonde([m.x, m.y]);
    const rayon = m.r * monde.echelle;
    for (let k = 0, essais = 0; k < m.n && essais < m.n * 8; essais++) {
      const a = hasard() * Math.PI * 2;
      const d = Math.sqrt(hasard()) * rayon;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      const r = 2.4 + hasard() * 2.4;
      if (reserve(x, z, r)) continue;
      sommets.push({ x, z, r, h: r * (1.3 + hasard() * 0.7), rot: hasard() * Math.PI });
      bloquerDisque(x, z, r * 0.85);
      k++;
    }
  }
  const formeMontagne = new THREE.ConeGeometry(1, 1, 6);
  formeMontagne.translate(0, 0.5, 0);
  const roche = new THREE.InstancedMesh(formeMontagne, new THREE.MeshStandardMaterial({ color: 0x8a7f6a, flatShading: true }), sommets.length);
  const neige = new THREE.InstancedMesh(formeMontagne, new THREE.MeshStandardMaterial({ color: 0xf6f8ff, flatShading: true }), sommets.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  sommets.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rot);
    m4.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3(s.r, s.h, s.r));
    roche.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(s.x, s.h * 0.62, s.z), q, new THREE.Vector3(s.r * 0.39, s.h * 0.39, s.r * 0.39));
    neige.setMatrixAt(i, m4);
  });
  roche.castShadow = neige.castShadow = true;
  roche.receiveShadow = true;
  scene.add(roche, neige);

  // Forêts : sapins (on peut y passer : ce sont des bois clairsemés).
  const arbres = [];
  for (const f of monde.forets) {
    const [cx, cz] = versMonde([f.x, f.y]);
    const rayon = f.r * monde.echelle;
    for (let k = 0; k < f.n; k++) {
      const a = hasard() * Math.PI * 2;
      const d = Math.sqrt(hasard()) * rayon;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (reserve(x, z, 0) || !libre(x, z)) continue;
      arbres.push({ x, z, h: 1.4 + hasard() * 1.0 });
      bloquerDisque(x, z, 0.45);
    }
  }
  const formeFeuillage = new THREE.ConeGeometry(0.6, 1, 6);
  formeFeuillage.translate(0, 0.5, 0);
  const feuillage = new THREE.InstancedMesh(formeFeuillage, new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }), arbres.length);
  const formeTronc = new THREE.CylinderGeometry(0.1, 0.12, 0.4, 5);
  formeTronc.translate(0, 0.2, 0);
  const troncs = new THREE.InstancedMesh(formeTronc, new THREE.MeshStandardMaterial({ color: 0x5a3a22 }), arbres.length);
  const teinte = new THREE.Color();
  arbres.forEach((a, i) => {
    m4.compose(new THREE.Vector3(a.x, 0.3, a.z), new THREE.Quaternion(), new THREE.Vector3(a.h * 0.8, a.h, a.h * 0.8));
    feuillage.setMatrixAt(i, m4);
    feuillage.setColorAt(i, teinte.setHSL(0.3 + hasard() * 0.06, 0.5, 0.2 + hasard() * 0.08));
    m4.compose(new THREE.Vector3(a.x, 0, a.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    troncs.setMatrixAt(i, m4);
  });
  feuillage.castShadow = true;
  scene.add(feuillage, troncs);

  // Villes.
  const magnolia = lieux.magnolia;
  const ville = construireVilleMaquette(guilde.banniere, hasard);
  ville.groupe.position.set(magnolia.pos[0], 0, magnolia.pos[1]);
  scene.add(ville.groupe);
  bloquerDisque(magnolia.pos[0], magnolia.pos[1], 4.6);

  const hargeon = lieux.hargeon;
  const port = construirePort(hasard);
  port.groupe.position.set(hargeon.pos[0], 0, hargeon.pos[1]);
  scene.add(port.groupe);
  bloquerDisque(hargeon.pos[0], hargeon.pos[1] - 0.6, 3.6);

  const anneau = construirePortail();
  anneau.groupe.position.set(portail[0], 0, portail[1]);
  scene.add(anneau.groupe);
  bloquerDisque(portail[0], portail[1], 0.9);

  // L'entrée du bois : un panneau et deux grands sapins de chaque côté du sentier.
  const foret = lieux.foret;
  const entreeForet = construireEntreeForet();
  entreeForet.position.set(foret.pos[0], 0, foret.pos[1]);
  scene.add(entreeForet);
  for (const [dx, dz] of [[0, -1.7], [0.4, 1.8], [2, 0]]) bloquerDisque(foret.pos[0] + dx, foret.pos[1] + dz, 0.8);

  // Le pied du mont Hakobe : un grand sommet blanc, des sapins enneigés et un panneau.
  const hakobe = lieux.hakobe;
  const piedHakobe = construirePiedMontagne();
  piedHakobe.position.set(hakobe.pos[0], 0, hakobe.pos[1]);
  scene.add(piedHakobe);
  bloquerDisque(hakobe.pos[0], hakobe.pos[1] - 1.2, 3.4);

  const nuages = construireNuages(scene, emprise, hasard);

  // Héros.
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = options.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
  ]);
  const arr =
    typeof options.arrivee === 'object' ? [options.arrivee.x, options.arrivee.z] : (lieux[options.arrivee] ?? magnolia).arr;
  const depart = [arr[0] + decalage[0], arr[1] + decalage[1]];

  // Ennemis visibles sur la carte (bandits…).
  const rodeurs = options.rodeurs
    ? await options.rodeurs((monde.rodeurs ?? []).map((r) => {
        const [x, z] = versMonde(r.position);
        return { ...r, x, z };
      }))
    : null;

  const nomVille = options.nomVille;
  // Mini-carte : tous les lieux de monde.json y sont, un nouveau lieu s'y ajoute donc tout seul.
  const miniCarte = creerMiniCarte({
    fond: peindreMiniCarte(sol.material.map.image, emprise, sommets),
    emprise,
    zone: bornes,
    lieux: Object.values(lieux).map((l) => ({ ...l, nom: l.nom ?? nomVille, x: l.pos[0], z: l.pos[1] })),
    objectif: options.objectif ?? (() => null),
    // À 2 : l'ami, tant qu'il est sur la carte.
    ami: () => options.ami?.() ?? null,
    textes: T.miniCarte,
  });
  let temps = 0;
  // Combats aléatoires : on compte la distance parcourue (rien près des villes et du portail).
  const compteur = monde.rencontres && options.rencontre ? creerCompteurRencontres(monde.rencontres) : null;
  const pointsCalmes = [...Object.values(lieux).map((l) => l.pos), portail];
  let dernierePos = null;
  let apiCarte = null;
  if (import.meta.env?.DEV) window.__rencontres = compteur;
  function verifierRencontre(pos) {
    if (!compteur || !apiCarte) return;
    const avant = dernierePos;
    dernierePos = { x: pos.x, z: pos.z };
    if (!avant) return;
    const d = Math.hypot(pos.x - avant.x, pos.z - avant.z);
    if (d > 3) return; // téléportation, pas de la marche
    const calme = pointsCalmes.some(([x, z]) => Math.hypot(pos.x - x, pos.z - z) < monde.rencontres.loinDesLieux);
    const groupe = avancer(compteur, d, calme, Math.random);
    if (groupe) {
      const position = { x: pos.x, z: pos.z };
      apiCarte.partir(() => options.rencontre(groupe, position));
    }
  }
  return creerSceneExploration(jeu, {
    scene,
    carte: { zones: [], obstacles: [], libre },
    menu: options.menu,
    mettreAJourDecor: (dt, pos) => {
      temps += dt;
      texMer.offset.set((temps * 0.02) % 1, (temps * 0.012) % 1);
      ville.drapeau.rotation.y = Math.sin(temps * 3) * 0.3;
      port.feu.material.emissiveIntensity = 1.5 + Math.sin(temps * 2.5) * 0.8;
      port.bateaux.forEach((b, k) => {
        b.position.y = Math.sin(temps * 1.6 + k) * 0.05;
        b.rotation.z = Math.sin(temps * 1.2 + k) * 0.06;
      });
      anneau.lumiere.material.opacity = 0.6 + Math.sin(temps * 3) * 0.2;
      for (const n of nuages) {
        n.position.x += dt * 1.2;
        if (n.position.x > emprise.x2 + 10) n.position.x = emprise.x1 - 10;
      }
      verifierRencontre(pos);
      soleil.position.set(pos.x + 20, 40, pos.z + 18);
      soleil.target.position.set(pos.x, 0, pos.z);
    },
    bornes,
    pasChemin: 1,
    limiteChemin: 40000,
    vitesse: 6,
    decalageCamera: new THREE.Vector3(0, 20, 18),
    avanceCamera: -4,
    recentrage: 0, // vue de haut : le joueur est déjà au centre
    flou: [0.5, 1.2],
    joueur: { feuille: feuilleJoueur, nom: meneur.nom, position: depart, direction: 'bas' },
    compagnons: suite.map((def, i) => ({ nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ nom: def.nom, feuille: feuillesDistants[i] })),
    rodeurs: rodeurs?.rodeurs,
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      rodeurs?.chaqueImage(api, dt, libre);
      miniCarte.chaqueImage(dt);
    },
    surQuitter: () => {
      synchro.surQuitter?.();
      rodeurs?.surQuitter();
    },
    surDemarrer: (api) => {
      apiCarte = api;
      synchro.surDemarrer?.(api);
      rodeurs?.surDemarrer(api);
      miniCarte.surDemarrer(api);
    },
    surTouche: (e) => miniCarte.surTouche(e),
    pnj: [],
    interactifs: [
      {
        x: hargeon.arr[0],
        z: hargeon.arr[1],
        portee: 3,
        invite: T.hargeon,
        objet: port.groupe,
        regard: 'bas',
        // Hargeon s'ouvre quand on a accepté la mission de l'imposteur.
        action: (api) =>
          options.hargeonOuvert
            ? api.partir(options.entrerHargeon)
            : api.ouvrirDialogue(T.hargeonTexte.map((texte) => ({ qui: T.hargeonQui, texte }))),
      },
      {
        x: foret.arr[0],
        z: foret.arr[1],
        portee: 2.6,
        invite: T.foret,
        objet: entreeForet,
        regard: 'droite',
        // Le bois s'ouvre quand on a accepté la chasse aux bandits.
        action: (api) =>
          options.foretOuverte ? api.partir(options.entrerForet) : api.ouvrirDialogue(T.foretTexte.map((texte) => ({ qui: T.foretQui, texte }))),
      },
      {
        x: hakobe.arr[0],
        z: hakobe.arr[1],
        portee: 2.6,
        invite: T.hakobe,
        objet: piedHakobe,
        regard: 'haut',
        // La montagne s'ouvre quand on a accepté l'avis de recherche.
        action: (api) =>
          options.hakobeOuvert ? api.partir(options.entrerHakobe) : api.ouvrirDialogue(T.hakobeTexte.map((texte) => ({ qui: T.hakobeQui, texte }))),
      },
      {
        x: portail[0],
        z: portail[1] + 1.6,
        portee: 2.2,
        invite: T.portail,
        objet: anneau.groupe,
        regard: 'haut',
        action: (api) => api.partir(options.retourHub),
      },
    ],
    sorties: [
      {
        invite: T.entrerVille.replace('{nom}', nomVille),
        proche: (pos) => Math.hypot(pos.x - magnolia.pos[0], pos.z - magnolia.pos[1]) < 7,
        franchie: (pos) => Math.hypot(pos.x - magnolia.pos[0], pos.z - magnolia.pos[1]) < 5.3,
        action: options.entrerVille,
      },
    ],
    textes: { titre: monde.nom, aide: T.aide, parler: '{nom}', suivant: T.suivant },
  });
}
