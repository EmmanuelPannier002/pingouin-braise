/**
 * Le grand manoir de Shirotsume, sur sa terrasse, et sa grille fermée.
 * Bâti en volume avec les briques de la ville : sa façade de pierre rose à volets verts (`facade_manoir`, découpée comme
 * la maison rose de Magnolia, voir decorShirotsume.js), des tourelles d'ardoise, un perron à colonnes.
 * Les pierres sculptées (`manoir_*.png` : tours, fenêtres hautes, colonnes, blason…) sont dessinées par outils/dessiner_manoir.py.
 */
import * as THREE from 'three';
import { briques } from './decorVille.js';
import { filtrerDecor } from '../../engine/textures.js';
import { tourner } from './armurerie.js';
import { enRelief } from './relief.js';

const { maison, boite, ombres, plat, image } = briques;

const BOIS = '#3e2a1c';
const FER = '#23262e';
const OR = '#d9a336';

/** Taille du motif de pierre `manoir_pierre`, en unités. */
const [MOTIF_L, MOTIF_H] = [4, 3];
/** Largeur d'une image `manoir_*` à sa vraie taille : 64 pixels par unité. */
const LARGEUR = { fenetre: 68 / 64, colonne: 52 / 64, entablement: 344 / 64, balustrade: 344 / 64, vase: 44 / 64, blason: 88 / 64, lucarne: 96 / 64 };

/** Une image du manoir, aux pixels bien nets. */
const sculptures = new Map();
function sculpture(nom) {
  if (!sculptures.has(nom)) sculptures.set(nom, filtrerDecor(image(`manoir_${nom}`, 1, 1), { grosPixels: true }));
  return sculptures.get(nom);
}

/** Une pièce sculptée en relief ; son dos en z = 0, posée sur y = 0. */
export const piece = (nom, profondeur, options = {}) => enRelief(sculpture(nom), { largeur: LARGEUR[nom], profondeur, bosses: 0.05, ...options });

const matSculpte = (nom, rx, ry) => new THREE.MeshLambertMaterial({ map: filtrerDecor(image(`manoir_${nom}`, rx, ry), { grosPixels: true }) });

let matTaille;
/** Un bloc de pierres de taille (terrasse, piliers, marches) : les rangs gardent leur taille sur toutes ses faces. */
export function blocTaille(l, h, p) {
  matTaille ??= matSculpte('pierre', 1, 1);
  const g = new THREE.BoxGeometry(l, h, p);
  const uv = g.attributes.uv;
  const faces = [[p, h], [p, h], [l, p], [l, p], [l, h], [l, h]];
  for (let i = 0; i < uv.count; i++) {
    const [fl, fh] = faces[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * fl) / MOTIF_L, (uv.getY(i) * fh) / MOTIF_H);
  }
  const m = new THREE.Mesh(g, matTaille);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Ardoise d'une forme pointue : `tours` répétitions autour, `rangs` en hauteur. */
function ardoise(tours, rangs) {
  const map = image('toit_ardoise', tours, rangs);
  return map ? new THREE.MeshLambertMaterial({ map }) : plat('#4f6a8f');
}

/** Épi de faîtage doré. */
function epi(h = 1) {
  const g = new THREE.Group();
  const profil = [[0.09, 0], [0.09, 0.08], [0.03, 0.12], [0.03, 0.4], [0.1, 0.5], [0.1, 0.58], [0.02, 0.68], [0, 1]].map(([r, y]) => new THREE.Vector2(r * 1.2, y * h));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profil, 10), plat(OR)));
  return g;
}

/** Tourelle ronde : fût de pierre bagué, fenêtres en hauteur, toit d'ardoise en poivrière. */
function tourelle(r, h) {
  const g = new THREE.Group();
  // Un nombre entier de motifs autour : les pierres se rejoignent sans couture.
  const tour = 2 * Math.PI * r;
  const fut = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), matSculpte('pierre', Math.round(tour / MOTIF_L), h / MOTIF_H));
  fut.position.y = h / 2;
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.14, r + 0.2, 0.75, 32), matSculpte('pierre', Math.round(tour / MOTIF_L), 0.25));
  socle.position.y = 0.375;
  g.add(fut, socle);
  // Bandeaux sculptés : un entre chaque étage, un plus large sous le toit.
  const etage = (h - 1.05) / 3;
  for (const [y, e, d] of [[0.75 + etage, 0.3, 0.1], [0.75 + etage * 2, 0.3, 0.1], [h - 0.24, 0.48, 0.24]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r + d, r + d * 0.7, e, 32), [matSculpte('moulure', Math.round(tour / 2), 1), plat('#eac894'), plat('#b88a5a')]);
    b.position.y = y;
    g.add(b);
  }
  // Une fenêtre haute par étage, de face seulement : sur les côtés, elles s'enfonceraient dans les murs et les toits voisins.
  const echelle = Math.min(0.95, (etage - 0.75) / 1.8);
  const demi = (LARGEUR.fenetre * echelle) / 2;
  const bord = Math.sqrt(r * r - demi * demi); // le dos du cadre touche le mur par ses bords
  for (let k = 0; k < 3; k++) {
    const f = piece('fenetre', 0.16 + (r - bord) / echelle, { eclat: 0.25 });
    f.scale.setScalar(echelle);
    f.position.set(0, 0.75 + etage * k + (etage - 1.8 * echelle) / 2 + (k ? 0.12 : 0.04), bord);
    g.add(f);
  }
  const hToit = r * 2.3;
  const profil = [[r + 0.55, 0], [r + 0.3, hToit * 0.12], [r * 0.62, hToit * 0.45], [r * 0.26, hToit * 0.8], [0.02, hToit]].map(([x, y]) => new THREE.Vector2(x, y));
  const toit = new THREE.Mesh(new THREE.LatheGeometry(profil, 32), ardoise(4, 1.4));
  toit.material.side = THREE.DoubleSide;
  toit.position.y = h;
  const pointe = epi(1.2);
  pointe.position.y = h + hToit - 0.05;
  g.add(toit, pointe);
  g.userData.hauteur = h + hToit;
  g.name = 'tourelle';
  g.userData.rayon = r;
  return g;
}

/**
 * Lucarne d'un toit dont la pente monte de `pente` par unité : son devant en z = 0 sort des ardoises, son corps s'y enfonce derrière.
 * Origine sur la pente, au pied du devant.
 */
function lucarne(pente) {
  const g = new THREE.Group();
  const [mur, haut] = [1.5, 2.25]; // hauteur du mur, puis du fronton compris
  const fond = haut / pente + 0.1;
  const corps = blocTaille(1.18, mur + 0.6, fond);
  corps.position.set(0, (mur - 0.6) / 2, -fond / 2);
  const devant = piece('lucarne', 0.14);
  const f = piece('fenetre', 0.12, { eclat: 0.25 });
  f.scale.setScalar(0.74);
  f.position.set(0, 0.12, 0.13);
  // Le faîtage part du fronton et rejoint la pente du grand toit.
  const toit = new THREE.Mesh(briques.geometrieToit(fond, 1.62, haut - mur - 0.02), [ardoise(fond / 4, 0.3), plat(BOIS)]);
  toit.rotation.y = Math.PI / 2;
  toit.position.set(0, mur, -fond / 2);
  g.add(corps, devant, f, toit);
  return g;
}

/** Pose des lucarnes sur le pan avant d'un toit : maison de profondeur `p`, murs hauts de `h`, façade en z = `facade`. */
function poserLucarnes(g, xs, { p, h, facade, echelle = 1 }) {
  const pente = Math.min(3.2, p * 0.55) / ((p + 0.9) / 2);
  const recul = 0.35;
  for (const x of xs) {
    const l = lucarne(pente);
    l.scale.setScalar(echelle);
    l.position.set(x, h + (0.45 + recul) * pente, facade - recul);
    g.add(l);
  }
}

/** Le perron : trois marches, quatre colonnes à chapiteau et un balcon à balustres ; `blason` : l'écu du comte, au milieu. */
function perron({ blason: avecBlason = true } = {}) {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const m = blocTaille(6.4 - k * 0.7, 0.17, 3 - k * 0.45);
    m.position.set(0, 0.085 + k * 0.17, (3 - k * 0.45) / 2);
    g.add(m);
  }
  const h = 2.8;
  for (const x of [-2.15, -1.4, 1.4, 2.15]) {
    const c = tourner(sculpture('colonne'), LARGEUR.colonne * (h / 2.875));
    c.position.set(x, 0.5, 1.6);
    g.add(c);
  }
  // Le bandeau des colonnes et la balustrade font le tour du balcon : devant, et sur les deux côtés.
  const haut = 0.5 + h;
  const dalle = blocTaille(5.1, 0.56, 1.9);
  dalle.position.set(0, haut + 0.28, 0.95);
  g.add(dalle);
  for (const [nom, y] of [['entablement', haut], ['balustrade', haut + 0.62]]) {
    const devant = piece(nom, 0.2);
    devant.position.set(0, y, 1.88);
    g.add(devant);
    for (const s of [-1, 1]) {
      const cote = piece(nom, 0.2);
      cote.scale.x = 0.37;
      cote.rotation.y = (s * Math.PI) / 2;
      cote.position.set(s * 2.48, y, 0.98);
      g.add(cote);
    }
  }
  if (!avecBlason) return g;
  const blason = piece('blason', 0.16, { bosses: 0.08, eclat: 0.12 });
  blason.position.set(0, haut - 0.22, 2.08);
  g.add(blason);
  return g;
}

/** Le milieu des ailes : à mi-chemin entre la grande et la petite tourelle. */
const AILE = 11.3;

/** Le manoir, sa porte vers +z ; l'origine au pied de la façade, au milieu. */
export function construireManoir() {
  const g = new THREE.Group();
  const style = { facades: ['facade_manoir'], graine: 3, toit: '#4f6a8f', cheminee: true, cotesAveugles: true };
  // `libre` : ce que les tourelles laissent voir de chaque mur. Les fenêtres et leurs volets y tiennent en entier.
  const ajouter = (def, x, z) => {
    const m = maison({ ...style, ...def });
    m.objet.position.set(x, 0, z);
    g.add(m.objet);
    return m;
  };
  const centre = ajouter({ l: 12, p: 9, etages: 3, libre: [-4.45, 4.45] }, 0, -4.5);
  // Les ailes, plus basses et un peu en retrait.
  const ailes = [-1, 1].map((s) => ajouter({ l: 10, p: 7, etages: 2, graine: 4 + s, libre: [-3.15, 3.15] }, s * AILE, -5));
  // Tourelles : deux grandes contre le corps central, deux petites au bout des ailes.
  for (const s of [-1, 1]) {
    const grande = tourelle(1.7, 10.2);
    grande.position.set(s * 6.3, 0, -0.9);
    const petite = tourelle(1.35, 7.4);
    petite.position.set(s * 16, 0, -2);
    g.add(grande, petite);
  }
  poserLucarnes(g, [-3, 0, 3], { p: 9, h: centre.hauteurMurs, facade: 0 });
  for (const s of [-1, 1]) poserLucarnes(g, [s * (AILE - 1.6), s * (AILE + 1.6)], { p: 7, h: ailes[0].hauteurMurs, facade: -1.5, echelle: 0.92 });
  const entree = perron();
  entree.position.z = 0.05;
  g.add(entree);
  g.userData.hauteur = centre.hauteur;
  return ombres(g);
}

/**
 * Le petit manoir de Kaby Melon : un seul corps de logis à deux étages, une aile basse et une tourelle au coin.
 * Origine au pied de la façade, au milieu de la porte. `facade_melon` : voir decorShirotsume.js.
 */
export function construirePetitManoir() {
  const g = new THREE.Group();
  const style = { facades: ['facade_melon'], toit: '#a8583c', cheminee: true };
  const centre = maison({ ...style, l: 8.4, p: 6, etages: 2, graine: 21, libre: [-3.25, 4], cotesAveugles: true });
  centre.objet.position.set(0, 0, -3);
  const aile = maison({ ...style, l: 5, p: 5, etages: 1, graine: 23, cheminee: false, libre: [-2.2, 2.4] });
  aile.objet.position.set(6.5, 0, -3.3);
  g.add(centre.objet, aile.objet);
  const tour = tourelle(1.25, 6.4);
  tour.position.set(-4.75, 0, -0.9);
  g.add(tour);
  poserLucarnes(g, [-1.8, 1.8], { p: 6, h: centre.hauteurMurs, facade: 0, echelle: 0.85 });
  const entree = perron({ blason: false });
  entree.position.z = 0.05;
  g.add(entree);
  g.userData.hauteur = tour.userData.hauteur;
  return ombres(g);
}

/** La clôture d'une cour ouverte à tous : murets, barreaux et piliers, de x1 à x2, avec un passage de ±`ouverture` au milieu. */
export function construireClotureBasse(x1, x2, ouverture) {
  const g = new THREE.Group();
  const milieu = (x1 + x2) / 2;
  for (const s of [-1, 1]) {
    const [a, b] = [ouverture, (x2 - x1) / 2];
    const n = Math.max(1, Math.round((b - a) / 3.6));
    const l = (b - a) / n;
    for (let k = 0; k <= n; k++) {
      const p = pilier(k ? 1.5 : 2, k ? 0.5 : 0.7);
      p.position.x = milieu + s * (a + k * l);
      g.add(p);
      if (k === n) break;
      const x = milieu + s * (a + (k + 0.5) * l);
      const muret = blocTaille(l, 0.55, 0.34);
      muret.position.set(x, 0.275, 0);
      const dessus = boite(l, 0.09, 0.46, '#eac894');
      dessus.position.set(x, 0.59, 0);
      const fer = barreaux(l - 0.5, 0.62);
      fer.position.set(x, 0.62, 0);
      g.add(muret, dessus, fer);
    }
  }
  return ombres(g);
}

/** Pilier de pierre à chapeau, un vase sculpté au sommet. */
export function pilier(h = 2.6, l = 0.8) {
  const g = new THREE.Group();
  const fut = blocTaille(l, h, l);
  fut.position.y = h / 2;
  const socle = blocTaille(l + 0.2, 0.36, l + 0.2);
  socle.position.y = 0.18;
  const cote = l + 0.24;
  const bandeau = matSculpte('moulure', cote / 2, 1);
  const chapeau = new THREE.Mesh(new THREE.BoxGeometry(cote, 0.24, cote), [bandeau, bandeau, plat('#f8e2b4'), plat('#b88a5a'), bandeau, bandeau]);
  chapeau.position.y = h + 0.08;
  const vase = tourner(sculpture('vase'), l * 0.72);
  vase.position.y = h + 0.2;
  g.add(fut, socle, chapeau, vase);
  return ombres(g);
}

/** Barreaux de fer, chacun coiffé d'une pointe dorée ; `cintre` : hauteur en plus au milieu. */
function barreaux(l, h, cintre = 0) {
  const g = new THREE.Group();
  const n = Math.round(l / 0.24);
  const fer = new THREE.MeshLambertMaterial({ color: FER });
  const barres = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.032, 0.032, 1, 6), fer, n + 1);
  const pointes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.24, 6), plat(OR), n + 1);
  const m = new THREE.Matrix4();
  for (let k = 0; k <= n; k++) {
    const x = -l / 2 + (k * l) / n;
    const haut = h + cintre * Math.cos((x / l) * Math.PI);
    m.makeScale(1, haut, 1).setPosition(x, haut / 2 + 0.05, 0);
    barres.setMatrixAt(k, m);
    m.identity().setPosition(x, haut + 0.16, 0);
    pointes.setMatrixAt(k, m);
  }
  g.add(barres, pointes);
  for (const y of [0.2, h * 0.52, h - 0.12]) {
    const t = boite(l, 0.07, 0.08, FER);
    t.position.y = y;
    g.add(t);
  }
  return g;
}

/** Volutes de fer forgé entre deux traverses. */
function volutes(l, y, r) {
  const g = new THREE.Group();
  const fer = new THREE.MeshLambertMaterial({ color: FER });
  const n = Math.floor(l / (r * 2.6));
  for (let k = 0; k < n; k++) {
    const v = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 18), k % 2 ? fer : plat(OR));
    v.position.set((k - (n - 1) / 2) * r * 2.4, y, 0.04);
    g.add(v);
  }
  return g;
}

/**
 * La clôture du manoir, de x = -demi à `est`, sa grille au milieu. Une muraille basse, des barreaux et des piliers.
 * `images` : le vantail de gauche et celui de droite, en fer forgé ; sans elles, de simples barreaux.
 * `userData.ouvrir(t)` : la grille pivote vers le jardin (0 fermée, 1 grande ouverte).
 */
export function construireCloture(demi, { est = demi, images = [] } = {}) {
  const gonds = [];
  const g = new THREE.Group();
  const [porte, pas] = [1.75, 4.1];
  for (const s of [-1, 1]) {
    const grand = pilier(3.3, 1);
    grand.position.x = s * (porte + 0.5);
    g.add(grand);
    let x = porte + 1;
    const bout = s < 0 ? demi : est;
    while (x < bout - 0.5) {
      const fin = Math.min(bout, x + pas);
      const l = fin - x;
      const muret = blocTaille(l, 0.75, 0.42);
      muret.position.set(s * (x + l / 2), 0.375, 0);
      const dessus = boite(l, 0.1, 0.56, '#eac894');
      dessus.position.set(s * (x + l / 2), 0.8, 0);
      const grille = barreaux(l - 0.15, 1.25);
      grille.position.set(s * (x + l / 2), 0.82, 0);
      const p = pilier(2.35, 0.62);
      p.position.x = s * fin;
      g.add(muret, dessus, grille, p);
      x = fin;
    }
    // Un vantail : la grille est cintrée, plus haute au milieu.
    let vantail = enRelief(images[s < 0 ? 0 : 1], { largeur: porte + 0.03, profondeur: 0.13, bosses: 0.05, eclat: 0.12 });
    if (!vantail) {
      const l = porte - 0.06;
      vantail = barreaux(l, 2.5, 0);
      const cadre = boite(0.09, 2.62, 0.1, FER);
      cadre.position.set(-s * (l / 2), 1.31, 0);
      vantail.add(cadre, volutes(l, 1.02, 0.17), volutes(l, 2.1, 0.13));
    }
    // Il pivote sur son pilier.
    const gond = new THREE.Group();
    gond.position.set(s * porte, 0.02, 0);
    vantail.position.set((-s * porte) / 2, 0, images.length ? -0.06 : 0);
    gond.add(vantail);
    g.add(gond);
    gonds.push({ gond, s });
  }
  // Serrure et chaîne : on voit bien que c'est fermé.
  const serrure = boite(0.34, 0.42, 0.16, OR);
  serrure.position.set(0, 1.35, 0.08);
  const trou = boite(0.06, 0.16, 0.04, '#1a1410');
  trou.position.set(0, 1.32, 0.17);
  const chaine = new THREE.Group();
  chaine.add(serrure, trou);
  if (!images.length) g.add(chaine);
  g.userData.ouvrir = (t) => {
    chaine.visible = t < 0.02;
    for (const { gond, s } of gonds) gond.rotation.y = -s * t * 1.45;
  };
  return ombres(g);
}
