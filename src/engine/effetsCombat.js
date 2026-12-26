/**
 * Effets de combat dessinés en code, en pixel art : la plante qui boxe, les mots magiques qui tombent sur une cible,
 * la pousse d'une graine. Aucun texte ni univers ici : les mots viennent des données de l'action.
 */
import * as THREE from 'three';
import { gerbe } from './decor.js';
import { filtrerDecor } from './textures.js';

const PIXEL = 1 / 32; // 32 pixels = 1 unité, comme les sprites

function toilePixel(l, h, dessiner) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  dessiner(c.getContext('2d'));
  return c;
}

/** Une image plate, debout, posée sur son bord bas (ou centrée). */
function plaque(toile, { centre = false } = {}) {
  const tex = new THREE.CanvasTexture(toile);
  tex.colorSpace = THREE.SRGBColorSpace;
  filtrerDecor(tex);
  const [l, h] = [toile.width * PIXEL, toile.height * PIXEL];
  const geo = new THREE.PlaneGeometry(l, h);
  if (!centre) geo.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, depthWrite: false }));
  mesh.renderOrder = 25; // devant les personnages (20), sauf ceux qui sont plus près de la caméra
  return mesh;
}

export function liberer(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.map?.dispose();
  mesh.material.dispose();
}

/** Un disque de pixels, éclairé d'en haut à gauche, cerné de sombre. `tons` : [contour, ombre, milieu, clair, reflet]. */
function boule(ctx, cx, cy, rx, ry, tons) {
  for (let y = -Math.ceil(ry); y <= ry; y++) {
    for (let x = -Math.ceil(rx); x <= rx; x++) {
      const d = Math.hypot(x / rx, y / ry);
      if (d > 1) continue;
      const lumiere = -(x / rx) * 0.5 - (y / ry) * 0.7;
      ctx.fillStyle = d > 1 - 1.4 / Math.min(rx, ry) ? tons[0] : lumiere > 0.5 ? tons[4] : lumiere > 0.12 ? tons[3] : lumiere > -0.35 ? tons[2] : tons[1];
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

const VERTS = ['#16361f', '#256335', '#3a8a43', '#5fb452', '#9ade74'];
const ROUGES = ['#4a0f16', '#96202a', '#cf3438', '#ee5c4e', '#ffb09a'];

/** La plante boxeuse, tournée vers la gauche : une tige courbe, des feuilles, un gros gant rouge. */
function dessinPlante() {
  return toilePixel(56, 56, (ctx) => {
    // La tige : elle monte du sol à droite, et se courbe vers la gauche.
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = 40 + Math.sin(t * 2.6) * 7 - t * t * 22;
      const y = 54 - t * 34;
      ctx.fillStyle = VERTS[0];
      ctx.fillRect(Math.round(x) - 3, Math.round(y) - 1, 7, 4);
    }
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = 40 + Math.sin(t * 2.6) * 7 - t * t * 22;
      const y = 54 - t * 34;
      ctx.fillStyle = VERTS[2];
      ctx.fillRect(Math.round(x) - 2, Math.round(y), 5, 2);
      ctx.fillStyle = VERTS[4];
      ctx.fillRect(Math.round(x) - 1, Math.round(y), 1, 2);
    }
    boule(ctx, 33, 50, 9, 4, VERTS);
    boule(ctx, 49, 49, 7, 4, VERTS);
    boule(ctx, 50, 36, 5, 3, VERTS);
    // Le poignet, puis le gant et son pouce.
    boule(ctx, 25, 20, 6, 7, ['#6a5a3a', '#c8b078', '#e8d8a4', '#f6ecc8', '#ffffff']);
    boule(ctx, 13, 17, 12, 11, ROUGES);
    boule(ctx, 17, 9, 6, 5, ROUGES);
  });
}

/**
 * Une plante surgit devant la cible et la frappe. La promesse finit quand le coup porte ; `ranger()` la fait rentrer sous terre.
 * @param {THREE.Vector3} pied  la cible ; sens : 1 si l'attaquant est à sa droite, -1 sinon
 */
export async function planterBoxeuse(scene, animateur, pied, sens) {
  const toile = dessinPlante();
  // Tournée vers la gauche au départ : on retourne l'image (et non le volume) pour frapper vers la droite.
  const image = sens > 0 ? toile : toilePixel(toile.width, toile.height, (ctx) => {
    ctx.translate(toile.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(toile, 0, 0);
  });
  const plante = plaque(image);
  const place = pied.clone().add(new THREE.Vector3(1.35 * sens, 0, 0.25));
  plante.position.copy(place);
  scene.add(plante);
  await animateur.interpoler(0.32, (t) => plante.scale.set(0.6 + 0.4 * t, Math.max(0.02, t * (1.25 - 0.25 * t)), 1));
  // L'élan, puis le direct.
  await animateur.interpoler(0.2, (t) => (plante.position.x = place.x + 0.3 * sens * t));
  await animateur.interpoler(0.1, (t) => {
    plante.position.x = place.x + (0.3 - 0.85 * t) * sens;
    plante.scale.x = 1 + 0.2 * t;
  });
  return async () => {
    await animateur.interpoler(0.35, (t) => {
      plante.position.x = place.x - 0.55 * sens * (1 - t);
      plante.scale.set(1.2 - 0.4 * t, Math.max(0.02, 1 - t), 1);
    });
    liberer(plante);
  };
}

/** Le mot en grosses lettres, en pixels : un dégradé, un contour sombre et une tranche. */
function dessinMot(mot, couleur) {
  const taille = 22;
  const police = `900 ${taille}px "Arial Black", Impact, sans-serif`;
  const mesure = document.createElement('canvas').getContext('2d');
  mesure.font = police;
  const l = Math.ceil(mesure.measureText(mot).width) + 10;
  const h = taille + 14;
  const lettres = toilePixel(l, h, (ctx) => {
    ctx.font = police;
    ctx.textBaseline = 'middle';
    ctx.fillText(mot, 4, h / 2 - 1);
  }).getContext('2d').getImageData(0, 0, l, h).data;
  // Des bords francs : une lettre lissée jurerait avec les sprites.
  const plein = (x, y) => x >= 0 && y >= 0 && x < l && y < h && lettres[(y * l + x) * 4 + 3] > 110;
  const base = new THREE.Color(couleur);
  const ton = (f) => `#${(f > 1 ? base.clone().lerp(new THREE.Color('#ffffff'), f - 1) : base.clone().multiplyScalar(f)).getHexString()}`;
  return toilePixel(l, h, (ctx) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < l; x++) {
        const dedans = plein(x, y);
        const tranche = !dedans && (plein(x - 1, y - 1) || plein(x - 2, y - 2) || plein(x - 2, y - 3));
        const bord = !dedans && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => plein(x + a, y + b));
        if (!dedans && !tranche && !bord) continue;
        const haut = 1.65 - ((y - 6) / (h - 12)) * 0.75;
        ctx.fillStyle = dedans ? (plein(x, y - 1) ? ton(haut) : ton(1.85)) : tranche ? ton(0.32) : ton(0.16);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
}

/** Un mot magique apparaît devant la main du lanceur (`main`), vole au-dessus de la cible, puis s'abat sur elle. La promesse finit à l'impact. */
export async function faireTomberMot(scene, animateur, main, pied, hauteur, mot, couleur) {
  const plaqueMot = plaque(dessinMot(mot, couleur), { centre: true });
  const dessus = pied.clone().add(new THREE.Vector3(0, hauteur + 1.1, 0.5));
  // Le mot entier tient devant la main, sans couvrir le lanceur.
  main = main.clone();
  main.x += (Math.sign(pied.x - main.x) * plaqueMot.geometry.parameters.width) / 2;
  plaqueMot.position.copy(main);
  scene.add(plaqueMot);
  const haut = dessus.y;
  const bas = pied.y + hauteur * 0.5;
  await animateur.interpoler(0.35, (t) => plaqueMot.scale.setScalar(Math.max(0.01, t * (1.4 - 0.4 * t))));
  await animateur.attendre(0.4); // le temps de le lire
  await animateur.interpoler(0.35, (t) => {
    plaqueMot.position.lerpVectors(main, dessus, t);
    plaqueMot.position.y += Math.sin(t * Math.PI) * 0.5;
  });
  await animateur.interpoler(0.16, (t) => {
    plaqueMot.position.y = haut + (bas - haut) * t * t;
  });
  animateur.interpoler(0.4, (t) => {
    plaqueMot.scale.set(1 + 0.35 * t, 1 - 0.55 * t, 1);
    plaqueMot.material.opacity = 1 - t;
  }).then(() => liberer(plaqueMot));
}

/** Un éclair en zigzag tombe du ciel sur la cible. */
export async function eclair(scene, animateur, pied, couleur) {
  const plaqueEclair = plaque(toilePixel(40, 150, (ctx) => {
    const points = [[22, 0], [12, 30], [26, 44], [10, 82], [24, 94], [16, 150]];
    for (const [largeur, ton] of [[9, `#${new THREE.Color(couleur).getHexString()}`], [4, '#ffffff']]) {
      ctx.fillStyle = ton;
      for (let k = 1; k < points.length; k++) {
        const [[xa, ya], [xb, yb]] = [points[k - 1], points[k]];
        for (let y = ya; y <= yb; y++) ctx.fillRect(Math.round(xa + ((xb - xa) * (y - ya)) / (yb - ya) - largeur / 2), y, largeur, 1);
      }
    }
  }));
  plaqueEclair.position.copy(pied).add(new THREE.Vector3(0, 0, 0.3));
  scene.add(plaqueEclair);
  await animateur.interpoler(0.4, (t) => (plaqueEclair.material.opacity = t < 0.25 || (t > 0.4 && t < 0.65) ? 1 : 0.25 * (1 - t)));
  liberer(plaqueEclair);
}

const ROCHES = ['#6b5848', '#7a6655', '#5c4d42', '#84705c'];

/** Une matière de roche en pixels : grains sombres et clairs, veines. */
function matiereRoche(teinte) {
  const tex = new THREE.CanvasTexture(toilePixel(16, 16, (ctx) => {
    const base = new THREE.Color(teinte);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const veine = (x * 2 + y * 3) % 17 < 2;
        ctx.fillStyle = `#${base.clone().multiplyScalar(veine ? 0.5 : [0.75, 1, 1, 1.3][Math.floor(Math.random() * 4)]).getHexString()}`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }));
  tex.colorSpace = THREE.SRGBColorSpace;
  filtrerDecor(tex);
  return new THREE.MeshStandardMaterial({ map: tex, flatShading: true, roughness: 1 });
}

/** Un rocher pointu à facettes, pied à y = 0, au contour irrégulier. */
function formeRocher(rayon, hauteur) {
  const cotes = 6;
  const geo = new THREE.CylinderGeometry(rayon * 0.08, rayon, hauteur, cotes, 2);
  const p = geo.attributes.position;
  const ecarts = {};
  for (let i = 0; i < p.count; i++) {
    // Les points confondus bougent ensemble, sinon les facettes se déchirent.
    const cle = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 100)).join();
    const [dx, dy, dz] = (ecarts[cle] ??= [0, 0, 0].map(() => (Math.random() - 0.5) * rayon * 0.5));
    p.setXYZ(i, p.getX(i) + dx, p.getY(i) + hauteur / 2 + (p.getY(i) > 0 ? dy : 0), p.getZ(i) + dz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Des rochers en volume jaillissent du sol autour d'un point, puis y rentrent. La promesse finit quand ils sont sortis ;
 * ils disparaissent ensuite tout seuls. Les plus grands sont derrière la cible, pour ne pas la cacher.
 */
export async function jaillirRochers(scene, animateur, pied, { force = 1 } = {}) {
  const groupe = new THREE.Group();
  groupe.position.copy(pied);
  groupe.position.y = 0;
  const matieres = ROCHES.map(matiereRoche);
  const contour = new THREE.MeshBasicMaterial({ color: 0x17110d, side: THREE.BackSide });
  const nombre = 9;
  for (let k = 0; k < nombre; k++) {
    const angle = (k / nombre) * Math.PI * 2;
    const arriere = Math.max(0, -Math.sin(angle)) ** 1.5; // 1 derrière la cible, 0 devant
    const rocher = new THREE.Mesh(formeRocher((0.2 + Math.random() * 0.09) * force, (0.34 + arriere * 0.8 + Math.random() * 0.15) * force), matieres[k % matieres.length]);
    rocher.position.set(Math.cos(angle) * 0.72 * force, 0, Math.sin(angle) * 0.42 * force);
    // Penchés vers l'extérieur, comme repoussés par le choc.
    rocher.rotation.set(Math.sin(angle) * 0.35, Math.random() * 3, -Math.cos(angle) * 0.45);
    rocher.scale.y = 0.01;
    // Le contour sombre des sprites : la même forme, un peu plus grosse, vue de l'intérieur.
    const bord = new THREE.Mesh(rocher.geometry, contour);
    bord.scale.set(1.16, 1.05, 1.16);
    rocher.add(bord);
    groupe.add(rocher);
  }
  scene.add(groupe);
  const base = groupe.position.clone();
  gerbe(scene, animateur, base.clone().add(new THREE.Vector3(0, 0.1, 0.3)), { couleur: 0x8a7258, nombre: 45, vitesse: 3.2, gravite: 8, taille: 0.22 });
  gerbe(scene, animateur, base.clone().add(new THREE.Vector3(0, 0.05, 0.4)), { couleur: 0x6a5f50, nombre: 30, vitesse: 1.8, gravite: 0.4, taille: 0.3 });
  await animateur.interpoler(0.16, (t) => groupe.children.forEach((r) => (r.scale.y = Math.max(0.01, t * (1.25 - 0.25 * t)))));
  animateur.attendre(0.55)
    .then(() => animateur.interpoler(0.45, (t) => (groupe.position.y = -1.4 * force * t * t)))
    .then(() => {
      groupe.removeFromParent();
      groupe.children.forEach((r) => r.geometry.dispose());
      contour.dispose();
      for (const m of matieres) {
        m.map.dispose();
        m.dispose();
      }
    });
}

/** La petite pousse d'une graine, au pied de celui qui la porte. */
export function creerPousse() {
  return plaque(toilePixel(18, 18, (ctx) => {
    boule(ctx, 9, 15, 6, 3, ['#2a1a10', '#4a3020', '#6b4526', '#8a5c34', '#a87a4a']);
    ctx.fillStyle = VERTS[1];
    ctx.fillRect(8, 6, 2, 8);
    boule(ctx, 5, 6, 4, 3, VERTS);
    boule(ctx, 13, 4, 4, 3, VERTS);
  }));
}

/** Trois lettres de lumière qui s'échappent des pages (5 × 5). */
const LETTRES = [['.##..', '...#.', '.###.', '#..#.', '.####'], ['#....', '#.##.', '##..#', '#...#', '.###.'], ['.###.', '#...#', '####.', '#....', '.####']];

/**
 * Le livre ouvert que tient quelqu'un plongé dans sa lecture : une page se tourne de temps en temps, des lettres dorées montent.
 * Vu de trois quarts, pages vers la droite (vers le visage d'un héros). `userData.animer(temps)` à chaque image.
 */
export function creerLivreOuvert() {
  const dessiner = (page) => toilePixel(22, 18, (ctx) => {
    const trait = (couleur, points) => {
      ctx.fillStyle = couleur;
      for (const [x, y, l, h] of points) ctx.fillRect(x, y, l, h);
    };
    // La couverture, avec son bord sombre, puis les deux pages bombées et leur tranche.
    trait('#3a1a10', [[1, 6, 9, 10], [12, 6, 9, 10], [9, 8, 4, 10]]);
    trait('#c8842a', [[2, 7, 8, 8], [12, 7, 8, 8], [10, 9, 2, 8]]);
    trait('#ffd873', [[2, 14, 7, 1], [13, 14, 7, 1]]);
    trait('#b89c6c', [[3, 5, 7, 9], [12, 5, 7, 9]]);
    trait('#fff6dc', [[3, 4, 6, 9], [13, 4, 6, 9], [9, 5, 1, 9], [12, 5, 1, 9]]);
    trait('#e2cfa4', [[10, 6, 2, 9]]);
    trait('#8a7458', [[4, 6, 4, 1], [4, 8, 5, 1], [4, 10, 3, 1], [14, 6, 4, 1], [13, 8, 5, 1], [14, 10, 4, 1]]);
    if (page === 1) trait('#fffdf2', [[13, 2, 5, 9], [12, 4, 1, 9]]);
    if (page === 2) trait('#fffdf2', [[10, 0, 2, 13]]);
    if (page === 3) trait('#fffdf2', [[4, 2, 5, 9], [9, 4, 1, 9]]);
  });
  const g = new THREE.Group();
  const pages = [0, 1, 2, 3].map((k) => plaque(dessiner(k), { centre: true }));
  const lettres = LETTRES.map((motif) => plaque(toilePixel(7, 7, (ctx) => {
    for (const [couleur, d] of [['#7a4a10', 1], ['#fff0a8', 0]]) {
      ctx.fillStyle = couleur;
      motif.forEach((ligne, y) => [...ligne].forEach((c, x) => c === '#' && ctx.fillRect(x + d, y + d, 1, 1)));
    }
  }), { centre: true }));
  for (const m of [...pages, ...lettres]) m.renderOrder = 21; // devant celui qui le tient
  for (const m of pages) m.material.color.set('#b9aa92'); // du papier, pas une lampe
  g.add(...pages, ...lettres);
  g.userData.animer = (temps) => {
    // Une page se tourne toutes les 2,2 s.
    const t = temps % 2.2;
    const page = t < 0.45 ? 1 + Math.floor(t / 0.15) : 0;
    pages.forEach((m, k) => (m.visible = k === page));
    lettres.forEach((m, k) => {
      const u = (temps / 1.8 + k / 3) % 1;
      m.position.set(Math.sin(u * 5 + k * 2) * 0.14 - 0.05, 0.25 + u * 0.75, 0.02);
      m.scale.setScalar(u < 0.75 ? 1 : (1 - u) * 4);
    });
  };
  return g;
}

/** Une graine vole en cloche d'un point à l'autre. */
export async function lancerGraine(scene, animateur, de, vers) {
  const graine = plaque(toilePixel(9, 9, (ctx) => boule(ctx, 4, 4, 4, 4, ['#2a1a10', '#6b4526', '#a8743c', '#d8a860', '#fff0c0'])), { centre: true });
  scene.add(graine);
  await animateur.interpoler(0.5, (t) => {
    graine.position.lerpVectors(de, vers, t);
    graine.position.y += Math.sin(t * Math.PI) * 1.5;
    graine.rotation.z = -t * 9;
  });
  liberer(graine);
}

const ECAILLES = ['#17325c', '#2f6da8', '#4f9ad0', '#8fcdea', '#f2fbff'];

/** Un poisson dodu, tête en bas, tel qu'il tombe du ciel. */
function dessinPoisson() {
  return toilePixel(18, 28, (ctx) => {
    boule(ctx, 5, 4, 4, 4, ECAILLES);
    boule(ctx, 12, 4, 4, 4, ECAILLES);
    boule(ctx, 9, 16, 7, 10, ECAILLES);
    boule(ctx, 7, 18, 3, 6, ['#8fcdea', '#c9e8f4', '#e6f6fb', '#ffffff', '#ffffff']);
    boule(ctx, 14, 14, 2.5, 4, ECAILLES);
    ctx.fillStyle = '#17325c';
    ctx.fillRect(10, 20, 2, 2);
    ctx.fillRect(7, 25, 4, 1);
  });
}

/** Un poisson lâché d'en haut tombe en tournant un peu, et éclabousse à l'arrivée. */
export async function laisserTomber(scene, animateur, de, vers, couleur) {
  const poisson = plaque(dessinPoisson(), { centre: true });
  poisson.position.copy(de);
  scene.add(poisson);
  await animateur.interpoler(0.4, (t) => {
    poisson.position.lerpVectors(de, vers, t * t);
    poisson.rotation.z = Math.sin(t * 9) * 0.35;
  });
  liberer(poisson);
  gerbe(scene, animateur, vers, { couleur, nombre: 40, vitesse: 2.4, gravite: 5 });
}
