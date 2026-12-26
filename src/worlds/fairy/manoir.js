/**
 * Le grand manoir de Shirotsume, sur sa terrasse, et sa grille fermée.
 * Bâti en volume avec les briques de la ville : la maison rose de Magnolia, repeinte en pierre claire et volets verts
 * (voir decorShirotsume.js, « facade_manoir »), des tourelles d'ardoise, un perron à colonnes.
 * Le jour où une vraie image `facade_manoir.png` arrive dans assets/textures/fairy/, elle la remplace toute seule.
 */
import * as THREE from 'three';
import { briques } from './decorVille.js';

const { maison, boite, ombres, plat, image, matPierre } = briques;

const PIERRE = '#d9cfbc';
const FER = '#23262e';
const OR = '#d9a336';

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

/**
 * Une petite fenêtre en ogive allumée, dans son cadre de pierre (tourelles et lucarnes).
 * `creux` : sur un mur rond, de combien le mur bombe derrière elle ; le vitrage passe devant, sinon la pierre le recouvre.
 */
function fenetreHaute(l = 0.55, h = 1.1, creux = 0) {
  const g = new THREE.Group();
  const forme = (e) => {
    const s = new THREE.Shape();
    s.moveTo(-l / 2 - e, -e);
    s.lineTo(l / 2 + e, -e);
    s.lineTo(l / 2 + e, h - l / 2);
    s.absarc(0, h - l / 2, l / 2 + e, 0, Math.PI, false);
    s.closePath();
    return s;
  };
  const cadre = forme(0.13);
  cadre.holes.push(forme(0));
  const pierre = new THREE.Mesh(new THREE.ExtrudeGeometry(cadre, { depth: 0.2 + creux, bevelEnabled: false, curveSegments: 8 }), plat('#c4b8a2'));
  const verre = new THREE.Mesh(new THREE.ShapeGeometry(forme(0), 8), new THREE.MeshLambertMaterial({ color: '#f0b850', emissive: '#a86a20', emissiveIntensity: 0.7 }));
  verre.position.z = 0.04 + creux;
  g.add(pierre, verre);
  for (const [bl, bh, x, y] of [[0.05, h, 0, h / 2], [l, 0.05, 0, h * 0.35], [l, 0.05, 0, h * 0.66]]) {
    const b = boite(bl, bh, 0.06, '#3a2a20');
    b.position.set(x, y, 0.08 + creux);
    g.add(b);
  }
  const appui = boite(l + 0.42, 0.1, 0.32 + creux, PIERRE);
  appui.position.set(0, -0.16, 0.14 + creux / 2);
  g.add(appui);
  return g;
}

/** Tourelle ronde : fût de pierre bagué, fenêtres en hauteur, toit d'ardoise en poivrière. */
function tourelle(r, h) {
  const g = new THREE.Group();
  const pierre = matPierre(2 * Math.PI * r, h, PIERRE);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, h, 22), pierre.isMaterial ? pierre : plat(PIERRE)));
  g.children[0].position.y = h / 2;
  // Bagues de pierre : socle, étages, corniche.
  for (const [y, e, d] of [[0.3, 0.6, 0.16], [h * 0.38, 0.2, 0.1], [h * 0.68, 0.2, 0.1], [h - 0.35, 0.18, 0.14], [h - 0.1, 0.24, 0.3]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r + d, r + d, e, 22), plat('#c9bda6'));
    b.position.y = y;
    g.add(b);
  }
  // Corbeaux sous la corniche.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const c = boite(0.16, 0.3, 0.26, '#b8ab92');
    c.position.set(Math.sin(a) * (r + 0.14), h - 0.34, Math.cos(a) * (r + 0.14));
    c.rotation.y = a;
    g.add(c);
  }
  for (const y of [h * 0.12, h * 0.44, h * 0.74]) {
    // Assez d'écart pour voir la pierre entre deux fenêtres : moins de fenêtres sur les petites tours.
    for (const a of r < 1.5 ? [-1.5, -0.5, 0.5, 1.5] : [-0.8, 0, 0.8]) {
      // Le dos du cadre touche le mur par ses bords ; le milieu du mur, lui, bombe de `creux`.
      const bord = Math.sqrt(r * r - 0.38 * 0.38);
      const f = fenetreHaute(0.5, h * 0.16, r * 1.03 - bord);
      f.position.set(Math.sin(a) * bord, y, Math.cos(a) * bord);
      f.rotation.y = a;
      g.add(f);
    }
  }
  const hToit = r * 2.3;
  const profil = [[r + 0.55, 0], [r + 0.3, hToit * 0.12], [r * 0.62, hToit * 0.45], [r * 0.26, hToit * 0.8], [0.02, hToit]].map(([x, y]) => new THREE.Vector2(x, y));
  const toit = new THREE.Mesh(new THREE.LatheGeometry(profil, 22), ardoise(4, 1.4));
  toit.material.side = THREE.DoubleSide;
  toit.position.y = h;
  const pointe = epi(1.2);
  pointe.position.y = h + hToit - 0.05;
  g.add(toit, pointe);
  g.userData.hauteur = h + hToit;
  return g;
}

/** Lucarne posée sur la pente du toit. */
function lucarne() {
  const g = new THREE.Group();
  const corps = boite(1.05, 1.5, 1.5, PIERRE);
  corps.position.set(0, 0.75, -0.75);
  const f = fenetreHaute(0.5, 1);
  f.position.set(0, 0.22, 0);
  const toit = new THREE.Mesh(briques.geometrieToit(1.9, 1.55, 0.75), [ardoise(0.5, 0.3), plat(PIERRE)]);
  toit.rotation.y = Math.PI / 2;
  toit.position.set(0, 1.5, -0.65);
  g.add(corps, f, toit);
  return g;
}

/** Colonne cannelée, avec sa base et son chapiteau. */
function colonne(h) {
  const profil = [[0.36, 0], [0.36, 0.14], [0.3, 0.2], [0.24, 0.28], [0.21, h * 0.5], [0.2, h - 0.34], [0.26, h - 0.28], [0.26, h - 0.2], [0.36, h - 0.12], [0.36, h]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profil, 16), new THREE.MeshLambertMaterial({ color: '#e6dcc8' })));
  return g;
}

/** Le perron : trois marches, quatre colonnes et un balcon ; `blason` : l'écu doré du comte, au milieu. */
function perron({ blason: avecBlason = true } = {}) {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const [l, p] = [6.4 - k * 0.7, 3 - k * 0.45];
    const m = boite(l, 0.17, p, matPierre(l, 0.6, PIERRE));
    m.position.set(0, 0.085 + k * 0.17, p / 2);
    g.add(m);
  }
  const h = 2.75;
  for (const x of [-2.1, -1.3, 1.3, 2.1]) {
    const c = colonne(h);
    c.position.set(x, 0.5, 1.6);
    g.add(c);
  }
  const entablement = boite(5.1, 0.36, 2.1, '#e6dcc8');
  entablement.position.set(0, h + 0.68, 0.95);
  const filet = boite(5.35, 0.12, 2.3, PIERRE);
  filet.position.set(0, h + 0.92, 0.95);
  g.add(entablement, filet);
  // Une balustrade au-dessus : le perron porte le balcon du comte.
  for (let x = -2.45; x <= 2.46; x += 0.35) {
    const b = new THREE.Mesh(new THREE.LatheGeometry([[0.07, 0], [0.04, 0.08], [0.09, 0.22], [0.04, 0.42], [0.07, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 8), plat('#e6dcc8'));
    b.position.set(x, h + 0.98, 1.95);
    g.add(b);
  }
  const main = boite(5.2, 0.1, 0.24, PIERRE);
  main.position.set(0, h + 1.5, 1.95);
  g.add(main);
  if (!avecBlason) return g;
  // Blason : un écu doré, au milieu.
  const ecu = new THREE.Shape();
  ecu.moveTo(-0.36, 0.4);
  ecu.lineTo(0.36, 0.4);
  ecu.lineTo(0.36, -0.05);
  ecu.quadraticCurveTo(0.3, -0.42, 0, -0.56);
  ecu.quadraticCurveTo(-0.3, -0.42, -0.36, -0.05);
  ecu.closePath();
  const dore = new THREE.Mesh(new THREE.ExtrudeGeometry(ecu, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), plat(OR));
  const champ = new THREE.Mesh(new THREE.ExtrudeGeometry(ecu, { depth: 0.08, bevelEnabled: false }), plat('#7a2230'));
  champ.scale.setScalar(0.74);
  champ.position.z = 0.1;
  const blason = new THREE.Group();
  blason.add(dore, champ);
  blason.position.set(0, h + 0.98, 2.1);
  g.add(blason);
  return g;
}

/** Le manoir, sa porte vers +z ; l'origine au pied de la façade, au milieu. */
export function construireManoir() {
  const g = new THREE.Group();
  const style = { facades: ['facade_manoir'], graine: 3, toit: '#4f6a8f', cheminee: true };
  const ajouter = (def, x, z) => {
    const m = maison({ ...style, ...def });
    m.objet.position.set(x, 0, z);
    g.add(m.objet);
    return m;
  };
  const centre = ajouter({ l: 12, p: 9, etages: 3 }, 0, -4.5);
  // Les ailes, plus basses et un peu en retrait.
  for (const s of [-1, 1]) ajouter({ l: 10, p: 7, etages: 2, graine: 4 + s }, s * 10.8, -5);
  // Tourelles : deux grandes contre le corps central, deux petites au bout des ailes.
  for (const s of [-1, 1]) {
    const grande = tourelle(1.7, 10.2);
    grande.position.set(s * 6.3, 0, -0.9);
    const petite = tourelle(1.35, 7.4);
    petite.position.set(s * 16, 0, -2);
    g.add(grande, petite);
  }
  // Lucarnes sur le grand toit et sur les ailes.
  const y = 1.2 + 3 * 2.3;
  for (const x of [-3, 0, 3]) {
    const l = lucarne();
    l.position.set(x, y + 0.35, -0.75);
    g.add(l);
  }
  for (const s of [-1, 1]) {
    for (const dx of [-1.8, 1.8]) {
      const l = lucarne();
      l.position.set(s * 11 + dx, 1.2 + 2 * 2.3 + 0.35, -2.4);
      l.scale.setScalar(0.85);
      g.add(l);
    }
  }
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
  const centre = maison({ ...style, l: 8.4, p: 6, etages: 2, graine: 21 });
  centre.objet.position.set(0, 0, -3);
  const aile = maison({ ...style, l: 5, p: 5, etages: 1, graine: 23, cheminee: false });
  aile.objet.position.set(6.5, 0, -3.3);
  g.add(centre.objet, aile.objet);
  const tour = tourelle(1.25, 6.4);
  tour.position.set(-4.5, 0, -0.9);
  g.add(tour);
  for (const x of [-1.7, 1.7]) {
    const l = lucarne();
    l.position.set(x, 1.2 + 2 * 2.3 + 0.35, -0.75);
    l.scale.setScalar(0.85);
    g.add(l);
  }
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
      const muret = boite(l, 0.55, 0.34, matPierre(l, 0.55, PIERRE));
      muret.position.set(x, 0.275, 0);
      const dessus = boite(l, 0.09, 0.46, '#c9bda6');
      dessus.position.set(x, 0.59, 0);
      const fer = barreaux(l - 0.5, 0.62);
      fer.position.set(x, 0.62, 0);
      g.add(muret, dessus, fer);
    }
  }
  return ombres(g);
}

/** Pilier de pierre à chapeau, une boule au sommet. */
export function pilier(h = 2.6, l = 0.8) {
  const g = new THREE.Group();
  const fut = boite(l, h, l, matPierre(l, h, PIERRE));
  fut.position.y = h / 2;
  const socle = boite(l + 0.2, 0.36, l + 0.2, matPierre(l, 0.4, PIERRE));
  socle.position.y = 0.18;
  const chapeau = boite(l + 0.26, 0.16, l + 0.26, PIERRE);
  chapeau.position.y = h + 0.06;
  const boule = new THREE.Mesh(new THREE.SphereGeometry(l * 0.34, 14, 10), new THREE.MeshLambertMaterial({ color: '#cfc4ae' }));
  boule.position.y = h + 0.14 + l * 0.32;
  g.add(fut, socle, chapeau, boule);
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
 * `userData.ouvrir(t)` : la grille pivote vers le jardin (0 fermée, 1 grande ouverte).
 */
export function construireCloture(demi, est = demi) {
  const vantaux = [];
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
      const muret = boite(l, 0.75, 0.42, matPierre(l, 0.75, PIERRE));
      muret.position.set(s * (x + l / 2), 0.375, 0);
      const dessus = boite(l, 0.1, 0.56, '#c9bda6');
      dessus.position.set(s * (x + l / 2), 0.8, 0);
      const grille = barreaux(l - 0.15, 1.25);
      grille.position.set(s * (x + l / 2), 0.82, 0);
      const p = pilier(2.35, 0.62);
      p.position.x = s * fin;
      g.add(muret, dessus, grille, p);
      x = fin;
    }
    // Un vantail : la grille est cintrée, plus haute au milieu.
    const l = porte - 0.06;
    const vantail = barreaux(l, 2.5, 0);
    const cadre = boite(0.09, 2.62, 0.1, FER);
    cadre.position.set(-s * (l / 2), 1.31, 0);
    vantail.add(cadre, volutes(l, 1.02, 0.17), volutes(l, 2.1, 0.13));
    // Il pivote sur son pilier.
    const gond = new THREE.Group();
    gond.position.set(s * porte, 0.02, 0);
    vantail.position.set((-s * porte) / 2, 0, 0);
    gond.add(vantail);
    g.add(gond);
    vantaux.push({ gond, s });
  }
  // Serrure et chaîne : on voit bien que c'est fermé.
  const serrure = boite(0.34, 0.42, 0.16, OR);
  serrure.position.set(0, 1.35, 0.08);
  const trou = boite(0.06, 0.16, 0.04, '#1a1410');
  trou.position.set(0, 1.32, 0.17);
  const chaine = new THREE.Group();
  chaine.add(serrure, trou);
  g.add(chaine);
  g.userData.ouvrir = (t) => {
    chaine.visible = t < 0.02;
    for (const { gond, s } of vantaux) gond.rotation.y = -s * t * 1.45;
  };
  return ombres(g);
}
