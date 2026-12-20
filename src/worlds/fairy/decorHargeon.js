/**
 * Décors de Hargeon, la ville portuaire : la ville (rue principale, place, restaurant) et le port
 * (quais, entrepôts, caisses, longue jetée et le bateau de Bora). Le port existe aussi « en ruines »
 * (après le combat sur le bateau : débris, fumées, épave).
 *
 * Tout est dessiné en code, avec les briques de la ville de la guilde (decorVille.js).
 * Les noms et textes sont dans content/fairy/hargeon.json.
 */
import * as THREE from 'three';
import { arbre } from '../../engine/decor.js';
import { briques, reglerTexturesDecor } from './decorVille.js';

const { maison, etal, banc, reverbere, barque, fumees, texturePixel, textureSol, plat, ombres, boite, hasardGraine, image, panneau: panneauImage, pigeons, avancerTemps } =
  briques;

/**
 * Le style de Magnolia, en version port : les façades bleues du port (facade_port_a/b) quand elles
 * existent, sinon celles de Magnolia (surtout celle aux volets bleus), légèrement bleuies.
 */
function styleFacades(textures) {
  const port = ['facade_port_a', 'facade_port_b'].filter((nom) => textures[nom]);
  if (port.length) return { facades: port };
  return { facades: ['facade_maison_a', 'facade_maison_c', 'facade_maison_a', 'facade_maison_b'], teinteFacade: '#d4e2ff' };
}

/** Sol en image (pavés, herbe…) s'il existe, sinon la texture dessinée en code. */
function texSol(nom, defaut) {
  return image(nom) ?? defaut;
}

/** Points importants de la ville. */
export const POINTS_HARGEON = {
  arrivee: [0, 22], // en venant de la carte
  depuisPort: [0, -27],
  sortieCarte: 24.5, // au-delà de ce z, on retourne sur la carte
  sortiePort: -31, // en deçà, on va au port
  foule: { x: 0, z: -4 },
  restaurant: { x: 11.5, z: -15 },
  porteRestaurant: { x: 11.5, z: -10.6 },
  boutique: { x: -12, z: -2 },
  magie: { x: -13, z: -14 },
  porteMagie: { x: -13, z: -10.9 },
  banc: { x: 4.5, z: -6 }, // Natsu et Happy s'y endorment après le restaurant
};
export const BORNES_HARGEON = { x1: -24, x2: 24, z1: -33, z2: 26 };
// Toute la ville est praticable (herbe comprise) : seuls les maisons, les objets
// et le quai bloquent, pour éviter les murs invisibles.
const ZONES_HARGEON = [{ x1: -23.5, z1: -32, x2: 23.5, z2: 25.5 }];

/** Points importants du port. */
export const POINTS_PORT = {
  arrivee: [0, 26],
  sortieVille: 28.5,
  bateau: { x: 0, z: -84 },
  devantBateau: { x: 0, z: -72 },
  bora: { x: 0, z: -58 }, // dans les ruines, Bora attend au bout du quai
};
export const BORNES_PORT = { x1: -26, x2: 26, z1: -76, z2: 30 };
const ZONES_PORT = [
  { x1: -24, z1: -40, x2: 24, z2: 30 }, // les grands quais
  { x1: -3, z1: -76, x2: 3, z2: -39 }, // la jetée
  { x1: -24, z1: -52, x2: -15, z2: -39 }, // ponton ouest
  { x1: 15, z1: -52, x2: 24, z2: -39 }, // ponton est
];

/** Coffres du port (ce qu'ils contiennent est dans content/fairy/hargeon.json). */
export const COFFRES_PORT = {
  coffre_entrepot: { x: -20, z: 8 },
  coffre_caisses: { x: 19, z: -6 },
  coffre_ponton_ouest: { x: -21, z: -49 },
  coffre_ponton_est: { x: 21, z: -49 },
  coffre_jetee: { x: 2, z: -66 },
};

function lumieres(scene, { soir = false, nuit = false, taille = 30 } = {}) {
  // La nuit reste lisible : un bleu profond éclairé par la lune et les réverbères.
  const ciel = nuit ? 0x1c2448 : soir ? 0xf3c4a0 : 0xa8d8f0;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 40, 100);
  scene.add(new THREE.HemisphereLight(nuit ? 0x9aa8e0 : soir ? 0xffe6d0 : 0xd8ecff, nuit ? 0x2a2a40 : 0x5a5048, nuit ? 1.35 : soir ? 1.6 : 1.2));
  const soleil = new THREE.DirectionalLight(nuit ? 0xb8c8ff : soir ? 0xffc890 : 0xfff0d0, nuit ? 1.2 : soir ? 2.2 : 2.1);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -taille, right: taille, top: taille, bottom: -taille, near: 1, far: 90 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);
  return soleil;
}

function sol(scene, tex, x1, z1, x2, z2, couleur = '#ffffff', y = 0) {
  tex.repeat.set((x2 - x1) / 4, (z2 - z1) / 4);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshLambertMaterial({ map: tex, color: couleur }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

function textureEau() {
  const hasard = hasardGraine(11);
  const tex = texturePixel(64, 64, (ctx, W, H) => {
    ctx.fillStyle = '#2f78a8';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = hasard() < 0.5 ? '#4b93c4' : '#9fd2f0';
      ctx.fillRect(Math.floor(hasard() * W), Math.floor(hasard() * H), 3 + Math.floor(hasard() * 5), 1);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function textureBois() {
  const hasard = hasardGraine(7);
  const tex = texturePixel(32, 32, (ctx, W, H) => {
    for (let y = 0; y < H; y += 4) {
      ctx.fillStyle = ['#8a5a34', '#7a4e2c', '#94643c'][Math.floor(hasard() * 3)];
      ctx.fillRect(0, y, W, 4);
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(0, y + 3, W, 1);
      ctx.fillRect(Math.floor(hasard() * W), y, 1, 3);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function mer(scene, x1, z1, x2, z2) {
  const tex = image('eau_canal') ?? textureEau();
  sol(scene, tex, x1, z1, x2, z2, '#ffffff', -0.35);
  return tex;
}

/** Objet du port en image (assets/textures/fairy/, planche d'objets de ChatGPT), assombri dans les ruines. */
function objetPort(nom, largeur, sombre = false) {
  const p = panneauImage(nom, largeur);
  if (p && sombre) p.material.color.set('#8a7a70');
  return p;
}

function caisse(taille = 1, couleur = '#9a6a3c') {
  const image = objetPort(taille > 1.1 ? 'caisses_pile' : 'caisse', taille * 1.2, couleur !== '#9a6a3c');
  if (image) return image;
  const g = new THREE.Group();
  const c = boite(taille, taille, taille, couleur);
  c.position.y = taille / 2;
  const bande = boite(taille + 0.04, 0.12, taille + 0.04, '#5a3a22');
  bande.position.y = taille * 0.75;
  g.add(c, bande);
  return ombres(g);
}

function tonneau() {
  const image = objetPort('tonneau', 0.85);
  if (image) return image;
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1, 10), plat('#8a5a34'));
  t.position.y = 0.5;
  for (const y of [0.2, 0.8]) {
    const cercle = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.07, 10), plat('#3a3a40'));
    cercle.position.y = y;
    g.add(cercle);
  }
  g.add(t);
  return ombres(g);
}

/** Coffre fermé (ou ouvert : couvercle relevé). */
export function coffre() {
  const ferme = objetPort('coffre_ferme', 1.15);
  const ouvert = objetPort('coffre_ouvert', 1.05);
  if (ferme && ouvert) {
    const g = new THREE.Group();
    ouvert.visible = false;
    g.add(ferme, ouvert);
    g.userData.ouvrir = () => {
      ferme.visible = false;
      ouvert.visible = true;
    };
    return g;
  }
  const g = new THREE.Group();
  const corps = boite(1, 0.6, 0.7, '#8a4a24');
  corps.position.y = 0.3;
  const couvercle = new THREE.Group();
  const dessus = boite(1.02, 0.25, 0.72, '#9a5a2c');
  dessus.position.set(0, 0.12, 0.36);
  couvercle.add(dessus);
  couvercle.position.set(0, 0.6, -0.36);
  const serrure = boite(0.16, 0.2, 0.05, '#f0c850');
  serrure.position.set(0, 0.55, 0.37);
  const bandes = boite(1.04, 0.08, 0.74, '#f0c850');
  bandes.position.y = 0.45;
  g.add(corps, couvercle, serrure, bandes);
  g.userData.ouvrir = () => (couvercle.rotation.x = -1.2);
  return ombres(g);
}

function lampadaireMarin() {
  const image = objetPort('lampadaire_port', 1);
  if (image) return image;
  const r = reverbere();
  r.scale.setScalar(0.9);
  return r;
}

/** Le grand bateau de Bora (ou son épave). */
function bateau({ epave = false } = {}) {
  const g = new THREE.Group();
  const bois = new THREE.MeshLambertMaterial({ map: textureBois() });
  bois.map.repeat.set(4, 1);
  const coque = new THREE.Mesh(new THREE.BoxGeometry(7, 2.6, 18), bois);
  coque.position.y = 0.8;
  const proue = new THREE.Mesh(new THREE.ConeGeometry(3.5, 5, 4), bois);
  proue.rotation.x = -Math.PI / 2;
  proue.rotation.y = Math.PI / 4;
  proue.scale.set(1, 1, 0.55);
  proue.position.set(0, 0.8, -11.4);
  const pont = boite(6.6, 0.15, 17.6, '#c9a46a');
  pont.position.y = 2.1;
  const bord = boite(7.2, 0.5, 0.3, '#5a3a22');
  bord.position.set(0, 2.4, 8.9);
  g.add(coque, proue, pont, bord);
  if (!epave) {
    // Mâts, voiles violettes (les couleurs de Bora), lanternes de fête.
    for (const [z, h] of [
      [-4, 11],
      [4, 9],
    ]) {
      const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, h, 8), plat('#5a3a22'));
      mat.position.set(0, 2 + h / 2, z);
      const voile = new THREE.Mesh(new THREE.PlaneGeometry(5.5, h * 0.55), new THREE.MeshLambertMaterial({ color: '#7a3fb0', side: THREE.DoubleSide }));
      voile.position.set(0, 2 + h * 0.6, z + 0.25);
      g.add(mat, voile);
    }
    for (let k = 0; k < 8; k++) {
      const lanterne = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff7ad0 : 0xffd060 }));
      lanterne.position.set(k % 2 ? 3.2 : -3.2, 3.2, -7 + k * 2);
      g.add(lanterne);
    }
    const cabine = boite(4, 2.2, 4, '#6a3a5a');
    cabine.position.set(0, 3.2, 6);
    g.add(cabine);
  } else {
    // Épave : coque penchée, mât cassé, planches.
    g.rotation.z = 0.25;
    g.rotation.x = -0.08;
    const tronçon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 4, 8), plat('#3a2a1a'));
    tronçon.position.set(0, 4, -2);
    tronçon.rotation.z = 0.7;
    g.add(tronçon);
  }
  return ombres(g);
}

function phare() {
  const g = new THREE.Group();
  const tour = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 9, 10), plat('#f2efe8'));
  tour.position.y = 4.5;
  const bande = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 1.4, 10), plat('#c8342c'));
  bande.position.y = 5.5;
  const feu = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffd050, emissiveIntensity: 1.6 }));
  feu.position.y = 9.6;
  const toit = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.4, 8), plat('#c8342c'));
  toit.position.y = 10.9;
  g.add(tour, bande, feu, toit);
  g.userData.feu = feu;
  return ombres(g);
}

function enseigne(texte, couleur = '#f4e7c8') {
  const tex = texturePixel(128, 32, (ctx, W, H) => {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = couleur;
    ctx.fillRect(3, 3, W - 6, H - 6);
    ctx.fillStyle = '#3a2412';
    ctx.font = 'bold 15px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texte, W / 2, H / 2 + 1);
  });
  tex.magFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshLambertMaterial({ map: tex }));
  return m;
}

/** Murs bas de quai (bord de l'eau). */
function bordure(scene, carte, x1, z1, x2, z2) {
  const b = boite(x2 - x1, 0.5, z2 - z1, '#8f8a80');
  b.position.set((x1 + x2) / 2, 0.25, (z1 + z2) / 2);
  scene.add(ombres(b));
}

/**
 * La ville de Hargeon.
 * @returns {{ carte, restaurant, foule, mettreAJour(dt, joueur) }}
 */
export function construireHargeon(scene, { textes, textures = {}, soir = false, nuit = false }) {
  reglerTexturesDecor(textures);
  const soleil = lumieres(scene, { soir, nuit, taille: 28 });
  const carte = { zones: ZONES_HARGEON, obstacles: [] };
  const P = POINTS_HARGEON;
  const cheminees = [];

  const poser = (objet, x, z, y = 0) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };
  const style = styleFacades(textures);
  const poserMaison = (def, x, z) => {
    const m = maison({ ...style, ...def });
    poser(m.objet, x, z);
    m.objet.updateMatrixWorld(true);
    if (m.objet.userData.cheminee) cheminees.push(m.objet.localToWorld(m.objet.userData.cheminee.clone()));
    carte.obstacles.push({ x1: x - m.largeurX / 2, z1: z - m.profondeurZ / 2, x2: x + m.largeurX / 2, z2: z + m.profondeurZ / 2 });
    return m;
  };

  // Sols : herbe, pavés de la ville, quai de pierre, mer au nord.
  const paves = (graine) => texSol('sol_paves', textureSol('pave', 64, graine));
  const teintePave = (c) => (image('sol_paves') ? '#ffffff' : c);
  sol(scene, texSol('sol_herbe', textureSol('herbe', 64, 5)), -60, -32, 60, 60);
  sol(scene, paves(3), -5, -32, 5, 30, teintePave('#efe6d8'), 0.01);
  sol(scene, paves(4), -18, -10, 18, 7, teintePave('#efe6d8'), 0.01);
  sol(scene, paves(6), 5, -13, 18, -7, teintePave('#efe6d8'), 0.012);
  sol(scene, paves(8), -26, -34, 26, -24.5, teintePave('#d8d4cc'), 0.012);
  const eau = mer(scene, -80, -90, 80, -34);
  bordure(scene, carte, -26, -34.4, 26, -33.8);

  // Maisons le long de la grand-rue (toits bleus et ocre de bord de mer).
  const toits = ['#4f6a8f', '#b4523a', '#4f6a8f', '#c0663f'];
  let graine = 40;
  for (const z of [17, 10]) {
    poserMaison({ l: 6, p: 5, etages: 2, face: 'est', graine: graine++, toit: toits[graine % 4] }, -8, z);
    poserMaison({ l: 6, p: 5, etages: 2, face: 'ouest', graine: graine++, toit: toits[graine % 4] }, 8, z);
  }
  poserMaison({ l: 6.5, p: 5, etages: 2, face: 'sud', graine: graine++, toit: toits[graine % 4] }, -21, -14);
  graine++;
  // Le magasin de magie (Magie & Esprits) : toit violet et enseigne.
  const magie = poserMaison({ l: 6.5, p: 5, etages: 2, face: 'sud', graine: 91, couleur: '#e4dcf0', toit: '#5a3a9a' }, P.magie.x, P.magie.z);
  const panneauMagie = enseigne(textes.enseigneMagie, '#e8dcff');
  panneauMagie.position.set(P.magie.x, 3.4, P.magie.z + 2.56);
  scene.add(panneauMagie);
  poserMaison({ l: 6, p: 5, etages: 3, face: 'est', graine: graine++, toit: '#4f6a8f' }, -8, -20);
  poserMaison({ l: 6, p: 5, etages: 2, face: 'ouest', graine: graine++, toit: '#b4523a' }, 8, -21);
  for (const x of [-21, 21]) poserMaison({ l: 6, p: 5, etages: 2, face: 'nord', graine: graine++ }, x, 12);
  poserMaison({ l: 7, p: 5, etages: 2, face: 'nord', graine: graine++, toit: '#c0663f' }, 13, 12);
  poserMaison({ l: 7, p: 5, etages: 2, face: 'nord', graine: graine++, toit: '#4f6a8f' }, -13, 12);

  // Le restaurant : grande maison à enseigne, terrasse.
  const resto = poserMaison({ l: 8, p: 6, etages: 2, face: 'sud', graine: 77, couleur: '#f3d9b1', toit: '#a8452f' }, P.restaurant.x, P.restaurant.z);
  const panneau = enseigne(textes.enseigneRestaurant);
  panneau.position.set(P.restaurant.x, 3.6, P.restaurant.z + 3.06);
  scene.add(panneau);
  for (const dx of [-3, 3]) {
    const table = new THREE.Group();
    const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 10), plat('#f4efe2'));
    plateau.position.y = 0.8;
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), plat('#3a3a40'));
    pied.position.y = 0.4;
    const parasol = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.6, 8), plat(dx < 0 ? '#c8342c' : '#3f6f8f'));
    parasol.position.y = 2.3;
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), plat('#5a3a22'));
    mat.position.y = 1.2;
    table.add(plateau, pied, parasol, mat);
    poser(ombres(table), P.restaurant.x + dx, -9.6);
    carte.obstacles.push({ x: P.restaurant.x + dx, z: -9.6, r: 0.7 });
  }

  // Place : fontaine-ancre, étal du marchand d'équipement, bancs, réverbères.
  const ancre = new THREE.Group();
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, 0.6, 12), plat('#b8b2a6'));
  socle.position.y = 0.3;
  const tige = boite(0.35, 2.6, 0.35, '#3a3a48');
  tige.position.y = 1.9;
  const barre = boite(1.6, 0.3, 0.3, '#3a3a48');
  barre.position.y = 2.9;
  const bras = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 6, 12, Math.PI), plat('#3a3a48'));
  bras.rotation.z = Math.PI;
  bras.position.y = 1.2;
  // L'ancre en image (planche d'objets du port) sur son socle, sinon en volumes.
  const ancreImage = panneauImage('ancre', 2.6);
  if (ancreImage) {
    ancreImage.position.y = 0.6;
    ancre.add(socle, ancreImage);
  } else ancre.add(socle, tige, barre, bras);
  poser(ombres(ancre), -6, 3.5);
  carte.obstacles.push({ x: -6, z: 3.5, r: 2.1 });

  const boutique = panneauImage('etal_armes', 3.6) ?? etal('#3f6f8f', '#f4efe2', ['#f0c850', '#c8342c', '#9fe3ff', '#7a3fb0']);
  poser(boutique, P.boutique.x, P.boutique.z - 1.2);
  carte.obstacles.push({ x1: P.boutique.x - 1.7, z1: P.boutique.z - 2, x2: P.boutique.x + 1.7, z2: P.boutique.z - 0.4 });
  for (const [x, z] of [
    [P.banc.x, P.banc.z],
    [-12, 5],
  ]) {
    poser(banc(), x, z);
    carte.obstacles.push({ x1: x - 0.95, z1: z - 0.35, x2: x + 0.95, z2: z + 0.3 });
  }
  for (const [x, z] of [
    [-5, 20],
    [5, 14],
    [-5, -16],
    [5, -24],
    [16, -6],
    [-16, -6],
  ]) {
    poser(lampadaireMarin(), x, z);
    carte.obstacles.push({ x, z, r: 0.2 });
    if (nuit) {
      const lampe = new THREE.PointLight(0xffd8a0, 14, 11, 1.6);
      lampe.position.set(x, 3, z);
      scene.add(lampe);
    }
  }
  // Quai : caisses, tonneaux, barques sur l'eau, mouettes… et le phare au loin.
  for (const [x, z, t] of [
    [-20, -27, 1.1],
    [-18.8, -27.2, 0.8],
    [18, -27, 1],
    [21, -28.5, 1.2],
  ]) {
    poser(caisse(t), x, z);
    carte.obstacles.push({ x, z, r: t * 0.75 });
  }
  for (const [x, z] of [
    [-15, -28],
    [14.6, -28.4],
  ]) {
    poser(tonneau(), x, z);
    carte.obstacles.push({ x, z, r: 0.45 });
  }
  const barques = [];
  for (const [x, z, c] of [
    [-12, -38, '#c8342c'],
    [9, -40, '#3f6f8f'],
    [22, -37, '#e0b850'],
  ]) {
    const b = barque(c);
    poser(b, x, z, -0.3);
    barques.push(b);
  }
  const tour = phare();
  poser(tour, 30, -48);
  for (const [x, z] of [
    [-20, 22],
    [20, 22],
    [-24, 4],
    [24, -2],
  ]) {
    const nom = x < 0 ? 'saule_pleureur' : 'cerisier';
    const a = panneauImage(nom, 4.4, { balance: 0.15 }) ?? arbre?.(1.2);
    if (a) {
      poser(a, x, z);
      carte.obstacles.push({ x, z, r: 0.6 });
    }
  }
  // Buissons au pied des maisons et pigeons sur la place.
  for (const [x, z, nom, l] of [
    [-4.4, 12.6, 'buisson_rond', 1.4],
    [4.4, 8.4, 'buisson_fleuri', 2],
    [-4.4, -18.6, 'buisson_baies', 2],
    [4.4, -18, 'buisson_rond', 1.4],
    [-17.2, 6.2, 'buisson_fleuri', 2],
    [17.2, 6.2, 'buisson_rond', 1.4],
  ]) {
    const b = panneauImage(nom, l, { balance: l * 0.02 });
    if (!b) continue;
    poser(b, x, z);
    carte.obstacles.push({ x, z, r: 0.55 });
  }
  const pigeonsPlace = pigeons(7, [2.5, 1], 2);
  scene.add(pigeonsPlace.objet);

  const fumee = fumees(cheminees);
  scene.add(fumee.objet);

  let temps = 0;
  return {
    carte,
    restaurant: resto.objet,
    magie: magie.objet,
    boutique,
    ancre,
    mettreAJour(dt, joueur) {
      temps += dt;
      avancerTemps(dt);
      pigeonsPlace.mettreAJour(dt, joueur);
      eau.offset.set((temps * 0.02) % 1, (temps * 0.01) % 1);
      barques.forEach((b, k) => {
        b.position.y = -0.3 + Math.sin(temps * 1.6 + k) * 0.05;
        b.rotation.z = Math.sin(temps * 1.2 + k) * 0.05;
      });
      tour.userData.feu.material.emissiveIntensity = 1.4 + Math.sin(temps * 2.5) * 0.7;
      fumee.mettreAJour(dt);
      if (joueur) {
        soleil.position.set(joueur.x + 14, 30, joueur.z + 12);
        soleil.target.position.set(joueur.x, 0, joueur.z);
      }
    },
  };
}

/**
 * Le port de Hargeon (ou ses ruines, après le combat sur le bateau).
 * @returns {{ carte, bateau, coffres: Record<id, objet>, mettreAJour(dt, joueur) }}
 */
export function construirePortHargeon(scene, { textes, textures = {}, ruines = false, nuit = false }) {
  reglerTexturesDecor(textures);
  const soleil = lumieres(scene, { soir: !nuit, nuit, taille: 32 });
  const carte = { zones: ZONES_PORT, obstacles: [] };
  const P = POINTS_PORT;
  const hasard = hasardGraine(ruines ? 99 : 21);
  const poser = (objet, x, z, y = 0) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };

  // Sols : quais de pierre, pontons et jetée en bois, la mer autour.
  const eau = mer(scene, -120, -140, 120, 60);
  const quai = image('sol_paves');
  sol(scene, quai ?? textureSol('pave', 64, 12), -26, -41, 26, 32, ruines ? '#b8b0a4' : quai ? '#ffffff' : '#d8d4cc', 0.01);
  sol(scene, textureBois(), -3.2, -77, 3.2, -40, '#ffffff', 0.02);
  sol(scene, textureBois(), -25, -53, -14.5, -40, '#ffffff', 0.02);
  sol(scene, textureBois(), 14.5, -53, 25, -40, '#ffffff', 0.02);
  // Piliers de la jetée.
  for (let z = -76; z <= -42; z += 4) {
    for (const x of [-3, 3]) {
      const pilier = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.4, 6), plat('#4a3020'));
      poser(pilier, x, z, -0.5);
    }
  }
  // Bordures de quai.
  bordure(scene, carte, -26, -41.4, -14.5, -40.8);
  bordure(scene, carte, -3.2, -41.4, 3.2, -40.8);
  bordure(scene, carte, 14.5, -41.4, 26, -40.8);

  // Entrepôts sur les côtés.
  let graine = 120;
  for (const [x, z, face] of [
    [-22, 18, 'est'],
    [-22, 2, 'est'],
    [-22, -16, 'est'],
    [22, 16, 'ouest'],
    [22, -14, 'ouest'],
  ]) {
    const m = maison({ ...styleFacades(textures), l: 9, p: 7, etages: 2, face, graine: graine++, colombages: false, couleur: '#c9b79a', toit: ruines ? '#5a4a40' : '#4f6a8f', cheminee: false, images: !ruines });
    poser(m.objet, x, z);
    carte.obstacles.push({ x1: x - m.largeurX / 2, z1: z - m.profondeurZ / 2, x2: x + m.largeurX / 2, z2: z + m.profondeurZ / 2 });
  }
  const panneau = enseigne(textes.enseignePort, '#dfe6d3');
  panneau.position.set(0, 3.2, 28.5);
  scene.add(panneau);
  for (const x of [-2.4, 2.4]) {
    const poteau = boite(0.2, 3.5, 0.2, '#5a3a22');
    poser(poteau, x, 28.5);
    poteau.position.y = 1.75;
  }

  // Caisses et tonneaux (des allées pour slalomer entre les faux mages).
  const tas = [
    [-8, 14],
    [-6.8, 14.4],
    [7, 18],
    [9, 6],
    [10.2, 5.6],
    [-10, -2],
    [-11, -3.2],
    [6, -8],
    [12, -20],
    [-7, -24],
    [-8.2, -24.6],
    [9, -30],
    [-14, -32],
    [16, -33],
  ];
  for (const [x, z] of tas) {
    const t = 0.8 + hasard() * 0.6;
    const c = caisse(t, ruines && hasard() < 0.5 ? '#5a4030' : '#9a6a3c');
    c.rotation.y = hasard() * 0.6;
    if (ruines && hasard() < 0.4) c.rotation.z = 0.5;
    poser(c, x, z);
    carte.obstacles.push({ x, z, r: t * 0.72 });
  }
  for (let k = 0; k < 10; k++) {
    const x = (hasard() < 0.5 ? -1 : 1) * (6 + hasard() * 12);
    const z = 24 - hasard() * 58;
    if (carte.obstacles.some((o) => 'r' in o && Math.hypot(o.x - x, o.z - z) < 2)) continue;
    poser(tonneau(), x, z);
    carte.obstacles.push({ x, z, r: 0.45 });
  }
  for (const [x, z] of [
    [-4, 24],
    [4, 24],
    [-4, -38],
    [4, -38],
    [-4, 0],
    [4, -16],
  ]) {
    poser(lampadaireMarin(), x, z);
    carte.obstacles.push({ x, z, r: 0.2 });
    if (nuit) {
      const lampe = new THREE.PointLight(0xffd8a0, 14, 11, 1.6);
      lampe.position.set(x, 3, z);
      scene.add(lampe);
    }
  }

  // Le long du quai : bittes d'amarrage, cordages, filets, casiers, ancre, bouée, caisse de poissons.
  for (const [nom, largeur, x, z, r] of [
    ['bitte_amarrage', 0.9, -6, -39.9, 0.4],
    ['bitte_amarrage', 0.9, 6, -39.9, 0.4],
    ['bitte_amarrage', 0.9, -12.8, -39.9, 0.4],
    ['bitte_amarrage', 0.9, 12.8, -39.9, 0.4],
    ['cordage', 1, -7.2, -39.5, 0.4],
    ['caisse_poissons', 1.1, 8.6, -39.2, 0.5],
    ['casier', 1.2, -10.2, -39.1, 0.5],
    ['filet', 2.2, 10.8, -38.9, 0.6],
    ['panneau_bois', 1.2, 4.3, -39.4, 0.3],
    ['ancre', 1.6, -23.2, -30, 0.6],
    ['bouee', 0.9, 23.3, -24, 0.4],
    ['cordage', 1, -23.2, 24, 0.4],
    ['casier', 1.2, 23.2, 22, 0.5],
  ]) {
    const o = objetPort(nom, largeur, ruines);
    if (!o) continue;
    poser(o, x, z);
    carte.obstacles.push({ x, z, r });
  }

  // Coffres.
  const coffres = {};
  for (const [id, p] of Object.entries(COFFRES_PORT)) {
    const c = coffre();
    poser(c, p.x, p.z);
    coffres[id] = c;
    carte.obstacles.push({ x: p.x, z: p.z, r: 0.55 });
  }

  // Le bateau au bout de la jetée (ou son épave, échouée près du quai).
  const navire = bateau({ epave: ruines });
  if (ruines) {
    poser(navire, 14, -62, -0.6);
    navire.rotation.y = 0.8;
  } else poser(navire, P.bateau.x, P.bateau.z);
  carte.obstacles.push({ x1: -4, z1: -96, x2: 4, z2: -74.5 });
  const tour = phare();
  poser(tour, -32, -60);

  // Ruines : débris, flaques, fumées et petites flammes violettes.
  const fumeesRuines = ruines
    ? fumees([
        new THREE.Vector3(14, 2, -62),
        new THREE.Vector3(-9, 0.5, -10),
        new THREE.Vector3(11, 0.5, 2),
        new THREE.Vector3(-3, 0.5, -48),
      ])
    : null;
  const flammes = [];
  if (ruines) {
    scene.add(fumeesRuines.objet);
    for (let k = 0; k < 22; k++) {
      const x = -18 + hasard() * 36;
      const z = 22 - hasard() * 60;
      if (Math.abs(x) < 3.5) continue;
      if (carte.obstacles.some((o) => ('r' in o ? Math.hypot(o.x - x, o.z - z) < o.r + 1 : false))) continue;
      const planche = boite(1.2 + hasard() * 1.4, 0.12, 0.3, hasard() < 0.5 ? '#5a3a22' : '#3a2a1a');
      planche.rotation.y = hasard() * Math.PI;
      poser(ombres(planche), x, z, 0.06);
    }
    for (const [x, z] of [
      [-9, -10],
      [11, 2],
      [-3.8, -48],
      [8, -36],
    ]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1, 6), new THREE.MeshBasicMaterial({ color: 0xb05bff, transparent: true, opacity: 0.85 }));
      poser(f, x, z, 0.5);
      flammes.push(f);
      carte.obstacles.push({ x, z, r: 0.5 });
    }
  }

  let temps = 0;
  return {
    carte,
    bateau: navire,
    coffres,
    mettreAJour(dt, joueur) {
      temps += dt;
      eau.offset.set((temps * 0.02) % 1, (temps * 0.01) % 1);
      if (!ruines) navire.rotation.z = Math.sin(temps * 0.9) * 0.02;
      tour.userData.feu.material.emissiveIntensity = 1.4 + Math.sin(temps * 2.5) * 0.7;
      fumeesRuines?.mettreAJour(dt);
      flammes.forEach((f, k) => {
        f.scale.y = 1 + Math.sin(temps * 9 + k) * 0.25;
        f.material.opacity = 0.7 + Math.sin(temps * 13 + k * 2) * 0.15;
      });
      if (joueur) {
        soleil.position.set(joueur.x + 14, 30, joueur.z + 12);
        soleil.target.position.set(joueur.x, 0, joueur.z);
      }
    },
  };
}
