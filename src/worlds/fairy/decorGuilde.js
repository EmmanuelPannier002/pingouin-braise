/**
 * Décor de la grande salle de la guilde, d'après les images de l'anime :
 *  - un grand hall en bois (parquet, lambris en bas, briques en haut), des fenêtres hautes ;
 *  - des rangées de longues tables avec leurs bancs ;
 *  - le bar le long du mur de droite, avec ses étagères et ses tonneaux ;
 *  - au fond, une scène sous un balcon : l'étage, réservé aux mages de rang S,
 *    avec son propre tableau de quêtes entre deux rideaux rouges ;
 *  - un escalier à gauche, barré par une corde ;
 *  - le mur de quêtes, à côté du bar ;
 *  - la grande bannière de la guilde au-dessus de tout.
 *
 * Plan (x vers la droite, z vers la caméra) : le hall va de x = -12 à 12 et de z = -16 (fond) à 14 (entrée).
 * Les textes (nom de la guilde, missions) viennent de content/fairy/, pas d'ici.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { boite, particulesFlottantes, textureInterieur, tonneau } from '../../engine/decor.js';

export const HALL = { x1: -12, x2: 12, z1: -16, z2: 14 };
const HAUTEUR_MURS = 8.5;
const HAUTEUR_ETAGE = 4.2;
const BORD_ETAGE = -11.5; // le balcon couvre z de -16 à -11.5
const BOIS = '#6b4226';
const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';

/** Points importants de la salle, utilisés par la scène (interactions, arrivées). */
export const POINTS = {
  entree: [0, 12.6],
  sortie: 15.2, // au-delà de ce z, on sort
  tableau: { x: 6.25, z: -10.45, largeur: 3.6 },
  devantTableau: [6.2, -9.0],
  devantMakarov: [6.4, -7.2],
  escalier: { x1: -11.8, x2: -9.4, bas: -0.8, haut: BORD_ETAGE },
  pieEscalier: [-10.6, 0.2],
};

function materiauTexture(type, repetX, repetY, teinte = '#ffffff') {
  const tex = textureInterieur(type);
  tex.repeat.set(repetX, repetY);
  return new THREE.MeshLambertMaterial({ map: tex, color: teinte });
}

function canvasTexture(largeur, hauteur, dessin) {
  const c = document.createElement('canvas');
  c.width = largeur;
  c.height = hauteur;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  dessin(ctx, largeur, hauteur);
  const tex = new THREE.CanvasTexture(c);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Les images de assets/textures/fairy (planche « objets_guilde »…), réglées par construireGuilde. */
let IMAGES = {};

/** Objet en image debout, tourné vers la caméra (pied en bas) ; null si l'image manque. */
function image(nom, largeur, { ombre = true } = {}) {
  const tex = IMAGES[nom];
  if (!tex) return null;
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  const hauteur = (largeur * tex.image.height) / tex.image.width;
  const geo = new THREE.PlaneGeometry(largeur, hauteur);
  geo.translate(0, hauteur / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
  if (!ombre) return m;
  const g = new THREE.Group();
  const tache = new THREE.Mesh(new THREE.CircleGeometry(largeur * 0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  tache.rotation.x = -Math.PI / 2;
  tache.scale.y = 0.5;
  tache.position.y = 0.015;
  g.add(tache, m);
  return g;
}

function place(objet, x, y, z, parent) {
  objet.position.set(x, y, z);
  parent.add(objet);
  return objet;
}

/** La bannière de la guilde : un grand tissu avec le nom et un emblème stylisé. */
function banniere({ texte, couleur }) {
  const tex = canvasTexture(256, 96, (ctx, l, h) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(0, 0, l, 4);
    ctx.fillRect(0, h - 4, l, 4);
    // Emblème provisoire (en attendant les vrais graphismes) : une silhouette ailée.
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.moveTo(28, 70);
    ctx.quadraticCurveTo(10, 30, 40, 18);
    ctx.quadraticCurveTo(34, 40, 52, 46);
    ctx.quadraticCurveTo(62, 26, 50, 14);
    ctx.quadraticCurveTo(80, 30, 64, 62);
    ctx.quadraticCurveTo(56, 78, 28, 70);
    ctx.fill();
    ctx.fillStyle = '#fff4dc';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texte, 160, h / 2 + 2);
  });
  const g = new THREE.Group();
  const tissu = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshLambertMaterial({ map: tex }));
  g.add(tissu);
  const barre = boite(9.6, 0.18, 0.18, BOIS_SOMBRE);
  barre.position.y = 1.75;
  g.add(barre);
  return g;
}

/** Un tableau de quêtes en liège, avec une affiche par mission. */
function tableauQuetes(missions, { largeur, hauteur, couleurAffiches, titre }) {
  const fond = IMAGES.guilde_tableau?.image;
  const tex = canvasTexture(192, Math.round((192 * hauteur) / largeur), (ctx, l, h) => {
    if (fond) {
      // Le cadre et le liège en image ; les affiches des missions par-dessus.
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fond, 0, 0, l, h);
    }
    ctx.fillStyle = '#5a3a20';
    if (fond) ctx.globalAlpha = 0;
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#b08850';
    ctx.fillRect(4, 4, l - 8, h - 8);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = ['#a07a44', '#c09a60', '#9a7040'][i % 3];
      ctx.fillRect(4 + ((i * 37) % (l - 8)), 4 + ((i * 53) % (h - 8)), 1, 1);
    }
    ctx.globalAlpha = 1;
    if (titre) {
      ctx.fillStyle = '#3a2412';
      ctx.fillRect(l / 2 - 40, 6, 80, 14);
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(titre, l / 2, 16);
    }
    // Affiches, un peu de travers, sur deux rangées.
    const parRangee = Math.max(3, Math.ceil(missions.length / 2));
    const lA = Math.floor((l - 16) / parRangee) - 6;
    const hA = Math.floor((h - 34) / 2) - 6;
    missions.forEach((m, i) => {
      const col = i % parRangee;
      const rangee = Math.floor(i / parRangee);
      const x = 10 + col * (lA + 6) + ((i * 5) % 4);
      const y = 26 + rangee * (hA + 8) + ((i * 3) % 5);
      ctx.fillStyle = '#00000044';
      ctx.fillRect(x + 2, y + 2, lA, hA);
      ctx.fillStyle = couleurAffiches;
      ctx.fillRect(x, y, lA, hA);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(x + lA / 2 - 1, y - 1, 3, 3); // punaise
      ctx.fillStyle = '#3a2a1a';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.rang, x + lA / 2, y + 18);
      for (let k = 0; k < 4; k++) ctx.fillRect(x + 5, y + 26 + k * 6, lA - 10 - ((k * 7) % 9), 2);
    });
  });
  const g = new THREE.Group();
  const cadre = boite(largeur + 0.3, hauteur + 0.3, 0.2, BOIS_SOMBRE);
  g.add(cadre);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), new THREE.MeshLambertMaterial({ map: tex }));
  face.position.z = 0.11;
  g.add(face);
  g.userData.face = face;
  return g;
}

/** Morceaux de l'image « guilde_table_longue » (en pixels : x, y, largeur, hauteur) qui habillent la table en volume. */
const BOIS_TABLE = {
  dessus: [34, 38, 172, 30],
  tranche: [12, 74, 216, 9],
  assise: [18, 122, 204, 11],
  trancheBanc: [18, 134, 204, 8],
  pied: [24, 98, 18, 20],
};

/** Matières des tables, partagées entre elles : le bois de l'image si elle existe, sinon des couleurs unies. */
function matieresTable() {
  const source = IMAGES.guilde_table_longue?.image;
  const matiere = (morceau, couleur) => {
    if (!source) return new THREE.MeshLambertMaterial({ color: couleur });
    const [x, y, l, h] = BOIS_TABLE[morceau];
    return new THREE.MeshLambertMaterial({ map: canvasTexture(l, h, (ctx) => ctx.drawImage(source, x, y, l, h, 0, 0, l, h)) });
  };
  // Ordre des faces d'une boîte : droite, gauche, dessus, dessous, avant, arrière.
  const planche = (dessus, tranche) => [tranche, tranche, dessus, tranche, tranche, tranche];
  return {
    plateau: planche(matiere('dessus', BOIS_CLAIR), matiere('tranche', BOIS_CLAIR)),
    banc: planche(matiere('assise', BOIS), matiere('trancheBanc', BOIS)),
    pied: matiere('pied', BOIS_SOMBRE),
  };
}

/** Une longue table et ses deux bancs, en volume : elle garde sa vraie profondeur et ne cache pas ce qui est derrière. */
function table(longueur, matieres) {
  const g = new THREE.Group();
  const piece = (l, h, p, matiere, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), matiere);
    m.castShadow = m.receiveShadow = true;
    place(m, x, y, z, g);
  };
  piece(longueur, 0.14, 1.2, matieres.plateau, 0, 0.85, 0);
  piece(longueur - 0.7, 0.1, 0.1, matieres.pied, 0, 0.3, 0); // traverse
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) piece(0.18, 0.78, 0.18, matieres.pied, sx * (longueur / 2 - 0.3), 0.39, sz * 0.4);
  }
  for (const sz of [-1, 1]) {
    piece(longueur - 0.2, 0.12, 0.4, matieres.banc, 0, 0.48, sz * 0.95);
    for (const sx of [-1, 1]) piece(0.16, 0.42, 0.3, matieres.pied, sx * (longueur / 2 - 0.4), 0.21, sz * 0.95);
  }
  // Quelques chopes sur la table.
  const chope = new THREE.MeshLambertMaterial({ color: '#d9b45a' });
  const mousse = new THREE.MeshLambertMaterial({ color: '#fbf3e0' });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), chope);
    c.position.set(-longueur / 2 + 0.7 + i * 1.3 + (i % 2) * 0.2, 1.03, (i % 2 ? 0.25 : -0.2));
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), mousse);
    m.position.copy(c.position).add(new THREE.Vector3(0, 0.12, 0));
    g.add(c, m);
  }
  return g;
}

function tableRonde() {
  const g = new THREE.Group();
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 12), new THREE.MeshLambertMaterial({ color: BOIS_CLAIR }));
  plateau.position.y = 0.8;
  const pied = boite(0.14, 0.8, 0.14, BOIS_SOMBRE);
  pied.position.y = 0.4;
  g.add(plateau, pied);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** Garde-corps en bois le long d'un segment horizontal (de a à b, à la hauteur y). */
function gardeCorps(a, b, y) {
  const g = new THREE.Group();
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const long = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const rampe = boite(0.12, 0.12, long, BOIS_SOMBRE);
  rampe.position.set((a[0] + b[0]) / 2, y + 1.0, (a[1] + b[1]) / 2);
  rampe.rotation.y = angle;
  g.add(rampe);
  const n = Math.max(2, Math.round(long / 0.6));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const b2 = boite(0.08, 1.0, 0.08, BOIS);
    b2.position.set(a[0] + dx * t, y + 0.5, a[1] + dz * t);
    g.add(b2);
  }
  return g;
}

function rideau(couleur = '#a0182a') {
  const g = new THREE.Group();
  const tissu = boite(0.9, 2.6, 0.12, couleur);
  g.add(tissu);
  const embrasse = boite(0.95, 0.12, 0.16, '#e5b84a');
  embrasse.position.y = -0.5;
  g.add(embrasse);
  return g;
}

function lustre(scene, x, z, y = 7.6, visible = true) {
  const g = new THREE.Group();
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 6, 16), new THREE.MeshLambertMaterial({ color: BOIS_SOMBRE }));
  anneau.rotation.x = Math.PI / 2;
  g.add(anneau);
  const flamme = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc070).multiplyScalar(2.2) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.1), flamme);
    f.position.set(Math.cos(a) * 0.7, 0.12, Math.sin(a) * 0.7);
    g.add(f);
  }
  const enImage = visible ? image('guilde_lustre', 1.9, { ombre: false }) : null;
  if (enImage) {
    // Le lustre en image : le haut de sa chaîne monte jusqu'au plafond.
    enImage.position.y = -0.4;
    g.clear();
    g.add(enImage);
    const chaine = boite(0.04, HAUTEUR_MURS - y - 1.6, 0.04, '#2a2a2a');
    chaine.position.y = 1.6 + (HAUTEUR_MURS - y - 1.6) / 2;
    g.add(chaine);
    const lumiere = new THREE.PointLight(0xffb870, 14, 13, 1.5);
    lumiere.position.y = 0.3;
    g.add(lumiere);
    place(g, x, y, z, scene);
    return lumiere;
  }
  const chaine = boite(0.04, HAUTEUR_MURS - y, 0.04, '#2a2a2a');
  chaine.position.y = (HAUTEUR_MURS - y) / 2;
  chaine.castShadow = false;
  g.add(chaine);
  const lumiere = new THREE.PointLight(0xffb870, 14, 13, 1.5);
  lumiere.position.y = -0.3;
  // Les lustres du fond passeraient devant le balcon à la caméra : on ne garde que leur lumière.
  g.children.forEach((o) => (o.visible = visible));
  g.add(lumiere);
  place(g, x, y, z, scene);
  return lumiere;
}

/**
 * Construit la salle dans la scène.
 * @param {THREE.Scene} scene
 * @param {{ banniere: {texte, couleur}, missionsRez: object[], missionsEtage: object[], texteEtage: string }} donnees
 * @returns {{ carte: {zones, obstacles}, tableau: THREE.Object3D, mettreAJour(dt) }}
 */
export function construireGuilde(scene, { banniere: defBanniere, missionsRez, missionsEtage, texteEtage, textures = {} }) {
  IMAGES = textures;
  scene.background = new THREE.Color(0x1a120c);
  scene.fog = new THREE.Fog(0x1a120c, 26, 48);

  // Lumières : ambiance chaude d'auberge + lumière du jour par les fenêtres.
  scene.add(new THREE.HemisphereLight(0xffe2bc, 0x3a2416, 1.05));
  const jour = new THREE.DirectionalLight(0xfff0d8, 1.5);
  jour.position.set(9, 16, 10);
  jour.castShadow = true;
  jour.shadow.mapSize.set(2048, 2048);
  Object.assign(jour.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 50 });
  jour.shadow.bias = -0.0006;
  jour.target.position.set(0, 0, -2);
  scene.add(jour, jour.target);

  const { x1, x2, z1, z2 } = HALL;
  const largeur = x2 - x1;
  const profondeur = z2 - z1;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;

  // ---------- Sol et murs ----------
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(largeur, profondeur + 4), materiauTexture('parquet', largeur / 3, (profondeur + 4) / 3));
  sol.rotation.x = -Math.PI / 2;
  sol.position.set(cx, 0, cz + 2);
  sol.receiveShadow = true;
  scene.add(sol);

  const lambris = (l) => materiauTexture('lambris', l / 2, 1);
  const briques = (l, h) => materiauTexture('brique', l / 2, h / 2, '#e8d8d0');
  function mur(longueur, x, z, rotation) {
    const g = new THREE.Group();
    const bas = boite(longueur, 2.2, 0.4, lambris(longueur));
    bas.position.y = 1.1;
    const haut = boite(longueur, HAUTEUR_MURS - 2.2, 0.4, briques(longueur, HAUTEUR_MURS - 2.2));
    haut.position.y = 2.2 + (HAUTEUR_MURS - 2.2) / 2;
    const plinthe = boite(longueur, 0.16, 0.5, BOIS_SOMBRE);
    plinthe.position.y = 2.25;
    const corniche = boite(longueur, 0.35, 0.6, BOIS_SOMBRE);
    corniche.position.y = HAUTEUR_MURS;
    g.add(bas, haut, plinthe, corniche);
    g.rotation.y = rotation;
    return place(g, x, 0, z, scene);
  }
  mur(largeur + 0.8, cx, z1 - 0.2, 0); // fond
  mur(profondeur + 0.4, x1 - 0.2, cz, Math.PI / 2); // gauche
  mur(profondeur + 0.4, x2 + 0.2, cz, Math.PI / 2); // droite
  // Mur d'entrée bas (pour ne pas cacher la salle à la caméra), avec la porte au milieu.
  [
    [x1, -2.3],
    [2.3, x2],
  ].forEach(([a, b]) => {
    const m = boite(b - a, 1.1, 0.4, lambris(b - a));
    place(m, (a + b) / 2, 0.55, z2 + 0.2, scene);
  });
  [-2.3, 2.3].forEach((x) => place(boite(0.5, 1.8, 0.5, BOIS_SOMBRE), x, 0.9, z2 + 0.2, scene));
  // Paillasson.
  place(boite(3.2, 0.03, 1.4, '#8a2a2a'), 0, 0.015, z2 - 0.6, scene);

  // Poteaux en bois le long des murs (structure du bâtiment).
  for (let z = z1 + 3; z < z2; z += 5) {
    [x1 + 0.15, x2 - 0.15].forEach((x) => place(boite(0.45, HAUTEUR_MURS, 0.45, BOIS_SOMBRE), x, HAUTEUR_MURS / 2, z, scene));
  }

  // Fenêtres hautes, lumineuses.
  const vitre = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c8).multiplyScalar(1.4) });
  for (const z of [-7, -1.5, 4, 9.5]) {
    for (const [x, sens] of [
      [x1 + 0.02, 1],
      [x2 - 0.02, -1],
    ]) {
      const f = new THREE.Group();
      const v = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.4), vitre);
      f.add(v);
      const croisillonV = boite(0.08, 2.4, 0.06, BOIS_SOMBRE);
      const croisillonH = boite(1.8, 0.08, 0.06, BOIS_SOMBRE);
      const cadre = boite(2.0, 0.14, 0.12, BOIS_SOMBRE);
      cadre.position.y = -1.25;
      f.add(croisillonV, croisillonH, cadre);
      f.rotation.y = (sens * Math.PI) / 2;
      place(f, x + sens * 0.2, 4.8, z, scene);
    }
  }

  // ---------- Le balcon de l'étage (au fond) ----------
  const plancher = boite(largeur, 0.35, BORD_ETAGE - z1, materiauTexture('parquet', 8, 1.5));
  place(plancher, cx, HAUTEUR_ETAGE - 0.17, (z1 + BORD_ETAGE) / 2, scene);
  const poutre = boite(largeur, 0.45, 0.4, BOIS_SOMBRE);
  place(poutre, cx, HAUTEUR_ETAGE - 0.5, BORD_ETAGE + 0.1, scene);
  for (const x of [-9.2, -6.2, 3.6, 8.8, 11.6]) place(boite(0.4, HAUTEUR_ETAGE, 0.4, BOIS_SOMBRE), x, HAUTEUR_ETAGE / 2, BORD_ETAGE + 0.1, scene);
  if (IMAGES.guilde_balustrade) {
    // La balustrade du balcon en images, posées bout à bout.
    const debut = POINTS.escalier.x2;
    const n = Math.round((x2 - debut) / 1.8);
    for (let i = 0; i < n; i++) {
      const b = image('guilde_balustrade', (x2 - debut) / n, { ombre: false });
      place(b, debut + (i + 0.5) * ((x2 - debut) / n), HAUTEUR_ETAGE, BORD_ETAGE + 0.15, scene);
    }
  } else scene.add(gardeCorps([POINTS.escalier.x2, BORD_ETAGE + 0.1], [x2, BORD_ETAGE + 0.1], HAUTEUR_ETAGE));

  // Sur le balcon : le tableau des quêtes de rang S entre deux rideaux, des tables rondes, des tonneaux.
  const tableauS = tableauQuetes(missionsEtage, { largeur: 3.4, hauteur: 2.0, couleurAffiches: '#f0d0c0', titre: texteEtage });
  place(tableauS, -3.4, HAUTEUR_ETAGE + 1.8, z1 + 0.15, scene);
  for (const x of [-5.7, -1.1]) {
    const r = image('guilde_rideau', 1.4, { ombre: false });
    if (r) place(r, x, HAUTEUR_ETAGE + 0.25, z1 + 0.3, scene);
    else place(rideau(), x, HAUTEUR_ETAGE + 1.9, z1 + 0.3, scene);
  }
  const lueurS = new THREE.PointLight(0xff8a70, 5, 6, 1.6);
  place(lueurS, -3.4, HAUTEUR_ETAGE + 2.4, z1 + 1.6, scene);
  for (const x of [1.5, 5.5, 9.5]) place(image('guilde_table_ronde', 2.2) ?? tableRonde(), x, HAUTEUR_ETAGE, -13.6, scene);
  place(image('guilde_tonneau', 1.1) ?? tonneau(0.9), -10.6, HAUTEUR_ETAGE, -14.8, scene);
  place(image('guilde_tonneau', 1.1) ?? tonneau(0.9), -8.0, HAUTEUR_ETAGE, -15.0, scene);

  // ---------- La scène (sous le balcon) ----------
  const estrade = boite(9, 0.6, 4.2, materiauTexture('parquet', 3, 1.4, '#d8b890'));
  place(estrade, -1.5, 0.3, z1 + 2.1, scene);
  place(boite(9, 0.12, 0.2, BOIS_SOMBRE), -1.5, 0.62, z1 + 4.15, scene);
  // Un grand rideau rouge plissé au fond de la scène.
  const plis = canvasTexture(172, 68, (ctx, W = 172, H = 68) => {
    for (let x = 0; x < W; x++) {
      ctx.fillStyle = ['#4e0c16', '#6a101c', '#8a1826', '#a42232', '#b42c3a', '#a42232', '#8a1826', '#6a101c'][x % 8];
      ctx.fillRect(x, 0, 1, H);
    }
    ctx.fillStyle = '#c99a2e';
    ctx.fillRect(0, H - 4, W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, W, 5);
  });
  const fondScene = boite(8.6, 3.4, 0.15, new THREE.MeshLambertMaterial({ map: plis }));
  place(fondScene, -1.5, 0.6 + 1.7, z1 + 0.3, scene);
  // Un piano et un tabouret sur la scène.
  place(boite(1.6, 1.0, 0.7, '#1e1a1c'), -4.6, 1.1, z1 + 1.2, scene);
  place(boite(0.5, 0.45, 0.4, BOIS_SOMBRE), -4.6, 0.82, z1 + 2.0, scene);

  // ---------- La bannière ----------
  const ban = banniere(defBanniere);
  place(ban, 4.6, HAUTEUR_ETAGE + 2.3, z1 + 0.05, scene);

  // ---------- Le bar (mur de droite) ----------
  const bar = new THREE.Group();
  const comptoir = boite(0.9, 1.1, 12, materiauTexture('lambris', 0.5, 6));
  comptoir.position.y = 0.55;
  // Le plateau : le bois des tables, planches dans la longueur du bar.
  const boisBar = matieresTable().plateau[2].clone();
  if (boisBar.map) {
    boisBar.map = boisBar.map.clone();
    boisBar.map.wrapS = boisBar.map.wrapT = THREE.MirroredRepeatWrapping;
    boisBar.map.rotation = Math.PI / 2;
    boisBar.map.repeat.set(3, 1);
    boisBar.map.needsUpdate = true;
  }
  const dessus = boite(1.1, 0.12, 12.2, boisBar);
  dessus.position.y = 1.15;
  bar.add(comptoir, dessus);
  for (let z = -5.5; z <= 5.5; z += 1.6) {
    const tabouret = new THREE.Group();
    const assise = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 8), new THREE.MeshLambertMaterial({ color: '#8a2a2a' }));
    assise.position.y = 0.75;
    const pied = boite(0.08, 0.75, 0.08, '#2a2a2a');
    pied.position.y = 0.37;
    tabouret.add(assise, pied);
    tabouret.position.set(-0.9, 0, z);
    bar.add(tabouret);
  }
  place(bar, 8.6, 0, -3, scene);
  // Étagères et bouteilles derrière le bar.
  const couleursBouteilles = ['#3a7d44', '#8a2a2a', '#c99a2e', '#2d5a8a', '#6b3a7a'];
  for (const y of [1.7, 2.5, 3.3]) {
    const etagere = boite(0.5, 0.08, 11, BOIS_SOMBRE);
    place(etagere, x2 - 0.35, y, -3, scene);
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.36, 6),
        new THREE.MeshLambertMaterial({ color: couleursBouteilles[(i + y * 3) % couleursBouteilles.length | 0] }),
      );
      place(b, x2 - 0.35, y + 0.22, -8.2 + i * 0.68 + (y % 1) * 0.2, scene);
    }
  }
  for (const [z, e] of [
    [4.6, 1],
    [5.5, 0.9],
    [-9.6, 1],
  ])
    place(image('guilde_tonneau', 1.3 * e) ?? tonneau(e), 10.8, 0, z, scene);
  const lueurBar = new THREE.PointLight(0xffa860, 9, 9, 1.6);
  place(lueurBar, 9.8, 3.2, -3, scene);

  // ---------- Le mur de quêtes (à côté du bar, devant le balcon) ----------
  const T = POINTS.tableau;
  const tableau = tableauQuetes(missionsRez, { largeur: T.largeur, hauteur: 2.3, couleurAffiches: '#f4ead2' });
  place(tableau, T.x, 1.85, T.z, scene);
  [-1, 1].forEach((s) => place(boite(0.22, 3.1, 0.22, BOIS_SOMBRE), T.x + s * (T.largeur / 2 + 0.2), 1.55, T.z - 0.05, scene));
  const auvent = boite(T.largeur + 0.9, 0.18, 0.6, BOIS_SOMBRE);
  place(auvent, T.x, 3.15, T.z + 0.1, scene);
  const lueurTableau = new THREE.PointLight(0xffd8a0, 6, 6, 1.4);
  place(lueurTableau, T.x, 3.0, T.z + 1.6, scene);
  // Caisses et tonneaux entre le tableau et le mur.
  const caisseBouteilles = image('guilde_caisse_bouteilles', 1.3);
  if (caisseBouteilles) place(caisseBouteilles, 9.4, 0, -11.2, scene);
  else {
    place(boite(1, 1, 1, '#8a6a3a'), 9.4, 0.5, -11.2, scene);
    place(boite(0.8, 0.8, 0.8, '#7a5a30'), 9.6, 1.4, -11.2, scene);
  }

  // ---------- L'escalier vers l'étage (barré) ----------
  const E = POINTS.escalier;
  const nbMarches = 14;
  const pas = (E.bas - E.haut) / nbMarches;
  const hMarche = HAUTEUR_ETAGE / nbMarches;
  for (let i = 0; i < nbMarches; i++) {
    const h = hMarche * (i + 1);
    const m = boite(E.x2 - E.x1, h, pas, materiauTexture('parquet', 0.8, 0.2));
    place(m, (E.x1 + E.x2) / 2, h / 2, E.bas - pas * (i + 0.5), scene);
  }
  // Rampe le long de l'escalier (en pente).
  const longRampe = Math.hypot(E.bas - E.haut, HAUTEUR_ETAGE);
  const rampe = boite(0.12, 0.12, longRampe, BOIS_SOMBRE);
  rampe.position.set(E.x2, HAUTEUR_ETAGE / 2 + 1, (E.bas + E.haut) / 2);
  rampe.rotation.x = Math.atan2(HAUTEUR_ETAGE, E.bas - E.haut);
  scene.add(rampe);
  for (let i = 0; i <= nbMarches; i += 2) {
    const h = hMarche * i;
    place(boite(0.08, 1.0, 0.08, BOIS), E.x2, h + 0.5, E.bas - pas * i, scene);
  }
  // La corde rouge et l'écriteau.
  const poteaux = [E.x1 + 0.2, E.x2 - 0.1];
  poteaux.forEach((x) => {
    place(boite(0.12, 1.0, 0.12, '#c9a23a'), x, 0.5, E.bas + 0.35, scene);
    place(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshLambertMaterial({ color: '#e5c04a' })), x, 1.05, E.bas + 0.35, scene);
  });
  const corde = boite(poteaux[1] - poteaux[0], 0.07, 0.07, '#b01c2c');
  place(corde, (poteaux[0] + poteaux[1]) / 2, 0.85, E.bas + 0.35, scene);
  const ecriteau = canvasTexture(64, 32, (ctx, l, h) => {
    ctx.fillStyle = '#f2e2b8';
    ctx.fillRect(0, 0, l, h);
    ctx.strokeStyle = '#5a3a20';
    ctx.lineWidth = 3;
    ctx.strokeRect(1, 1, l - 2, h - 2);
    ctx.fillStyle = '#a01c1c';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texteEtage.length > 9 ? texteEtage.slice(0, 9) : texteEtage, l / 2, h / 2 + 1);
  });
  const panneau = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshLambertMaterial({ map: ecriteau }));
  place(panneau, (poteaux[0] + poteaux[1]) / 2, 0.62, E.bas + 0.42, scene);

  // ---------- Les tables de la salle ----------
  const tables = [];
  // Une colonne de chaque côté d'une allée centrale, avec de quoi circuler entre les rangées.
  const LONGUEUR_TABLE = 4.4;
  const matieres = matieresTable();
  for (const x of [-4.9, 3.9]) {
    for (const z of [-5.5, 0, 5.5]) {
      place(table(LONGUEUR_TABLE, matieres), x, 0, z, scene);
      tables.push({ x1: x - LONGUEUR_TABLE / 2, x2: x + LONGUEUR_TABLE / 2, z1: z - 1.2, z2: z + 1.2 });
    }
  }
  // Le coin de Cana : un tonneau près de l'escalier.
  place(image('guilde_tonneau', 1.4) ?? tonneau(1.1), -11.1, 0, 4.4, scene);
  place(image('guilde_tonneau', 1.15) ?? tonneau(0.9), -11.2, 0, 9.5, scene);
  place(image('guilde_tonneau', 1.15) ?? tonneau(0.9), -10.4, 0, 10.2, scene);
  // Plantes en pot aux coins de l'entrée, étendards sous le balcon.
  for (const [x, z] of [
    [-10.8, 12.6],
    [10.8, 12.6],
    [-6.6, -11],
  ]) {
    const plante = image('plante_pot', 1.3);
    if (plante) place(plante, x, 0, z, scene);
  }
  for (const x of [-7.7, 10.2]) {
    const etendard = image('guilde_etendard', 1.2, { ombre: false });
    if (etendard) place(etendard, x, HAUTEUR_ETAGE - 0.7 - 1.73, BORD_ETAGE + 0.35, scene);
  }

  // ---------- Lustres ----------
  const lumieres = [lustre(scene, -3.3, -4.2, 6.6, false), lustre(scene, 4, -4.2, 6.6, false), lustre(scene, -3.3, 4.8), lustre(scene, 4, 4.8)];

  // Poussière dans les rayons de lumière.
  const poussiere = particulesFlottantes({ nombre: 120, boite: [22, 5, 26], centre: [0, 3, -1], couleur: 0xffe4b0, taille: 0.06 });
  scene.add(poussiere.objet);

  // ---------- Carte des collisions ----------
  const carte = {
    zones: [
      { x1, z1, x2, z2: z2 + 0.2 },
      { x1: -2.1, z1: z2 - 1, x2: 2.1, z2: z2 + 3 }, // la porte
    ],
    obstacles: [
      ...tables,
      { x1: 8.15, x2: 9.05, z1: -9, z2: 3 }, // comptoir
      { x1: 10.1, x2: 12, z1: -10.5, z2: -9 }, // tonneau du fond du bar
      { x1: 10.3, x2: 12, z1: 4, z2: 6 }, // tonneaux du bar
      { x1: -6, x2: 3, z1, z2: z1 + 4.2 }, // la scène
      { x1: 3, x2: x2, z1, z2: T.z + 0.15 }, // le tableau et le recoin derrière
      { x1, x2: -6, z1, z2: BORD_ETAGE + 0.3 }, // recoin sous le balcon
      { x1: E.x1 - 1, x2: E.x2 + 0.05, z1: E.haut, z2: E.bas + 0.45 }, // l'escalier et sa corde
      { x: -11.1, z: 4.4, r: 0.55 },
      { x: -11.2, z: 9.5, r: 0.45 },
      { x: -10.4, z: 10.2, r: 0.45 },
      { x1: 2.1, x2: 2.6, z1: z2 - 0.1, z2: z2 + 3 }, // montants de la porte
      { x1: -2.6, x2: -2.1, z1: z2 - 0.1, z2: z2 + 3 },
    ],
    // Où les mages qui flânent peuvent s'arrêter : pas derrière le bar, ni devant la porte, le tableau ou l'escalier.
    promenade: {
      zones: [
        { x1: -9, z1: -8.5, x2: 7.3, z2: 11 },
        { x1: -11, z1: 1.5, x2: -9, z2: 11 },
        { x1: 7.3, z1: 6.8, x2: 10.8, z2: 11 },
      ],
      interdits: [
        { x: 0, z: 11, r: 3 },
        { x: T.x, z: T.z + 0.6, r: 3.8 },
        { x: (E.x1 + E.x2) / 2, z: E.bas + 0.4, r: 2.4 },
      ],
    },
  };

  let temps = 0;
  return {
    carte,
    tableau,
    mettreAJour(dt) {
      temps += dt;
      poussiere.mettreAJour(dt);
      lumieres.forEach((l, i) => (l.intensity = 13 + Math.sin(temps * 6 + i * 1.7) * 0.8));
    },
  };
}
