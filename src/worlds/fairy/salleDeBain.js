/**
 * Les meubles de la salle de bain de Lucy, faits avec la planche d'Emmanuel : chaque meuble est remonté en vrai volume avec
 * des morceaux de son image (baignoire, lavabo, miroir, serviettes, panier, étagère). Carrelage et faïence sont dessinés en code.
 */
import * as THREE from 'three';
import { boite } from '../../engine/decor.js';
import { toile } from './interieursVille.js';
import { enRelief } from './relief.js';

const OR = '#e8b84a';
const lambert = (color) => new THREE.MeshLambertMaterial({ color });

const ombrer = (g) => {
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
};

/** Sol : damier blanc et bleu clair, avec joints et reflets. */
export const carrelage = () =>
  toile(64, 64, (ctx) => {
    for (const [x, y, c, clair, sombre] of [[0, 0, '#c9c0ae', '#d8d0c0', '#a89c88'], [32, 32, '#c9c0ae', '#d8d0c0', '#a89c88'], [32, 0, '#7ba6b8', '#93bccb', '#5b8498'], [0, 32, '#7ba6b8', '#93bccb', '#5b8498']]) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 32, 32);
      ctx.fillStyle = clair;
      ctx.fillRect(x + 1, y + 1, 30, 1);
      ctx.fillRect(x + 1, y + 1, 1, 30);
      for (const [a, b, l] of [[6, 7, 6], [10, 9, 4], [20, 22, 5]]) ctx.fillRect(x + a, y + b, l, 1);
      ctx.fillStyle = sombre;
      ctx.fillRect(x, y + 31, 32, 1);
      ctx.fillRect(x + 31, y, 1, 32);
    }
  }).map;

/** Murs : petits carreaux de faïence crème, un sur huit avec une étoile rose. */
export const faience = () =>
  toile(64, 64, (ctx) => {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const [x, y] = [i * 16, j * 16];
        ctx.fillStyle = (i * 3 + j) % 4 ? '#c0d2d4' : '#b6cace';
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = '#d6e4e4';
        ctx.fillRect(x + 1, y + 1, 14, 1);
        ctx.fillRect(x + 1, y + 1, 1, 14);
        ctx.fillStyle = '#8aa6ae';
        ctx.fillRect(x, y + 15, 16, 1);
        ctx.fillRect(x + 15, y, 1, 16);
        if ((i + j * 2) % 8 !== 1) continue;
        ctx.fillStyle = '#e08aa0';
        ctx.fillRect(x + 7, y + 4, 2, 8);
        ctx.fillRect(x + 4, y + 7, 8, 2);
        ctx.fillStyle = '#f4b8c4';
        ctx.fillRect(x + 7, y + 7, 2, 2);
      }
    }
  }).map;

/** Où est chaque morceau dans la planche d'Emmanuel, déjà détourée et rangée (`meubles_salle_de_bain.png`) : [x, y, l, h]. */
const PLANCHE = 'meubles_salle_de_bain';
const M = {
  miroir_cadre: [0, 0, 176, 212],
  miroir_glace: [362, 0, 117, 150],
  serviette_rose: [178, 0, 93, 163],
  serviette_creme: [273, 0, 87, 163],
  barre: [285, 535, 224, 26],
  linge: [0, 214, 159, 149],
  linge_haut: [18, 214, 130, 50],
  tissu: [90, 262, 26, 40],
  osier: [161, 214, 100, 132],
  corde: [0, 575, 60, 16],
  lavabo_meuble: [263, 214, 204, 123],
  lavabo_dessus: [0, 467, 204, 66],
  lavabo_bord: [62, 575, 204, 14],
  lavabo_robinet: [206, 467, 28, 57],
  lavabo_croix: [256, 535, 27, 29],
  cuve: [228, 365, 200, 66],
  pied_g: [258, 467, 36, 52],
  pied_d: [296, 467, 37, 51],
  robinet: [133, 365, 53, 75],
  mousse_g: [54, 535, 64, 34],
  mousse_d: [120, 535, 64, 34],
  flacon_rose: [188, 365, 38, 69],
  flacon_bleu: [97, 365, 34, 77],
  flacon_violet: [335, 467, 39, 51],
  plante: [0, 365, 95, 100],
  savons: [0, 535, 52, 38],
  pot: [438, 467, 39, 45],
  rouleaux: [376, 467, 60, 46],
  etagere_pied_g: [186, 535, 33, 31],
  etagere_pied_d: [221, 535, 33, 31],
  montant: [236, 467, 20, 56],
  planche_haut: [268, 575, 120, 11],
  planche_bas: [0, 593, 216, 11],
  fond: [218, 593, 46, 10],
};

/** Un morceau de la planche en relief, posé en (x, y, z) dans le groupe. `u` : unités du jeu par pixel d'image. */
function ajouter(g, o, nom, u, [x, y, z], profondeur, bosses = 0, eclat = 0) {
  const m = enRelief(o.morceau(PLANCHE, M[nom]), { largeur: M[nom][2] * u, profondeur, bosses, eclat });
  if (m) m.position.set(x, y, z);
  if (m) g.add(m);
  return m;
}

const habille = (o, nom, options) => new THREE.MeshLambertMaterial({ map: o.morceau(PLANCHE, M[nom]), ...options });

/**
 * Une forme tournée habillée d'un morceau d'image, comme projeté de face : `profil` = [rayon, hauteur, rangée de l'image].
 * `placeImage(x)` : place dans l'image (0 à 1) pour x de -1 (bord gauche) à 1 (bord droit).
 */
function tournee(profil, rangees, mat, placeImage, etirement = 1) {
  const cotes = 48;
  const geo = new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), cotes);
  const uv = geo.attributes.uv;
  for (let i = 0; i <= cotes; i++) {
    const cote = Math.sin((i / cotes) * Math.PI * 2);
    profil.forEach(([, , rangee], j) => uv.setXY(i * profil.length + j, placeImage(cote), 1 - (rangee + 0.5) / rangees));
  }
  const m = new THREE.Mesh(geo, mat);
  m.scale.x = etirement;
  return m;
}

/** Baignoire ancienne sur ses pattes dorées, remplie d'eau et de mousse, avec son robinet et un canard. */
export function baignoire(o) {
  const g = new THREE.Group();
  const etirement = 1.95;
  const u = (0.72 * 2 * etirement) / 226;
  g.add(tournee(
    [[0.02, 0.32, 65], [0.4, 0.32, 65], [0.5, 0.4, 60], [0.57, 0.6, 45], [0.61, 0.8, 30], [0.63, 0.92, 16], [0.7, 0.95, 13], [0.72, 1, 8], [0.7, 1.05, 3], [0.64, 1.06, 1], [0.6, 1, 10], [0.54, 0.7, 18]],
    66, habille(o, 'cuve', { side: THREE.DoubleSide }), (c) => 0.5 + 0.49 * c, etirement,
  ));
  const eau = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), toile(96, 48, (ctx, l, h) => {
    ctx.fillStyle = '#5fb3b5';
    ctx.fillRect(0, 0, l, h);
    for (const [c, n, d] of [['#3f9299', 40, 7], ['#8fd4d2', 46, 3], ['#c4ecea', 16, 11]]) {
      ctx.fillStyle = c;
      for (let k = 0; k < n; k++) ctx.fillRect((k * 29 + d * 5) % l, (k * 17 + d) % h, 4 + (k % 3) * 3, 1);
    }
  }));
  eau.rotation.x = -Math.PI / 2;
  eau.scale.x = etirement;
  eau.position.y = 0.95;
  g.add(eau);
  // La mousse : ses deux nuages de bulles, sur plusieurs rangs.
  for (const [nom, x, z] of [['mousse_d', -0.62, -0.36], ['mousse_g', 0.3, -0.38], ['mousse_g', -0.72, -0.06], ['mousse_d', 0.5, -0.1], ['mousse_g', -0.45, 0.2]]) ajouter(g, o, nom, u, [x, 0.92, z], 0.14, 0.04, 0.16);
  for (const [nom, cote] of [['pied_g', -1], ['pied_d', 1]]) {
    ajouter(g, o, nom, u, [cote * 0.82, 0, 0.24], 0.2, 0.06);
    ajouter(g, o, nom, u, [cote * 0.72, 0, -0.45], 0.16);
  }
  ajouter(g, o, 'robinet', u, [0.98, 0.98, -0.2], 0.12, 0.05);
  // Le canard.
  const jaune = lambert('#f0bc34');
  const corps = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), jaune);
  corps.scale.set(1.25, 0.8, 1);
  corps.position.set(0.3, 0.99, 0.26);
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), jaune);
  tete.position.set(0.38, 1.1, 0.26);
  const becCanard = boite(0.06, 0.025, 0.05, '#e8762a');
  becCanard.position.set(0.45, 1.09, 0.26);
  const oeil = boite(0.02, 0.025, 0.012, '#2a1a14');
  oeil.position.set(0.405, 1.12, 0.32);
  g.add(corps, tete, becCanard, oeil);
  return ombrer(g);
}

/** Meuble lavabo (portes, colonnes et socle qui avancent, vasque creusée), et le miroir au-dessus. Dos en z = 0. */
export function lavabo(o) {
  const g = new THREE.Group();
  const l = 1.3;
  const [lm, hm] = [204, 123];
  const u = l / lm;
  const haut = hm * u;
  const [mx, my] = M.lavabo_meuble;
  for (const [[x, y, dl, dh], z, p] of [[[2, 0, 200, 123], 0, 0.55], [[6, 13, 19, 83], 0.5, 0.12], [[181, 13, 19, 83], 0.5, 0.12], [[25, 10, 76, 83], 0.5, 0.08], [[103, 10, 76, 83], 0.5, 0.08], [[1, 95, 202, 13], 0.5, 0.15], [[0, 0, 204, 9], 0.5, 0.14]]) {
    const m = enRelief(o.morceau(PLANCHE, [mx + x, my + y, dl, dh]), { largeur: dl * u, profondeur: p });
    m.position.set((x + dl / 2 - lm / 2) * u, (hm - y - dh) * u, z);
    g.add(m);
  }
  for (const x of [93, 110]) {
    const bouton = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), lambert(OR));
    bouton.position.set((x - lm / 2) * u, (hm - 51) * u, 0.61);
    g.add(bouton);
  }
  // Le dessus : sa cuvette est vraiment creusée.
  const [p, e] = [0.7, 0.1];
  const dessus = new THREE.PlaneGeometry(l, p, 68, 36);
  dessus.rotateX(-Math.PI / 2);
  const pos = dessus.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const d = Math.max(Math.abs(pos.getX(i)) / (l * 0.335), Math.abs(pos.getZ(i) - 0.03) / (p * 0.3));
    pos.setY(i, -0.095 * THREE.MathUtils.smoothstep(1 - d, 0, 0.35));
  }
  dessus.computeVertexNormals();
  const plan = new THREE.Mesh(dessus, habille(o, 'lavabo_dessus'));
  plan.position.set(0, haut + e, p / 2);
  g.add(plan);
  for (const [dl, dp, x, z] of [[0.05, p - 0.02, -l / 2 + 0.03, p / 2], [0.05, p - 0.02, l / 2 - 0.03, p / 2], [l - 0.02, 0.05, 0, 0.03]]) {
    const cote = boite(dl, e - 0.004, dp, '#dcc8ac');
    cote.position.set(x, haut + e / 2 - 0.002, z);
    g.add(cote);
  }
  ajouter(g, o, 'lavabo_bord', u, [0, haut + 0.005, p - 0.05], 0.06, 0.02);
  ajouter(g, o, 'lavabo_robinet', u, [0.02, haut + e, 0.05], 0.09, 0.04);
  for (const x of [-0.19, 0.2]) ajouter(g, o, 'lavabo_croix', u, [x, haut + e, 0.06], 0.07, 0.03);
  // Le miroir : la glace au fond de son cadre, les coins sculptés encore devant.
  const v = 0.98 / 176;
  const glace = new THREE.Mesh(new THREE.PlaneGeometry(117 * v, 150 * v), habille(o, 'miroir_glace'));
  glace.position.set(0, 1.42 + 106 * v, 0.03);
  g.add(glace);
  ajouter(g, o, 'miroir_cadre', v, [0, 1.42, 0], 0.12, 0.03);
  for (const [x, y] of [[0, 0], [130, 0], [0, 163], [130, 163]]) {
    const coin = enRelief(o.morceau(PLANCHE, [x, y, 46, 49]), { largeur: 46 * v, profondeur: 0.07, bosses: 0.03 });
    coin.position.set((x + 23 - 88) * v, 1.42 + (212 - y - 49) * v, 0.1);
    g.add(coin);
  }
  return ombrer(g);
}

/** La barre dorée et ses deux serviettes brodées. Dos en z = 0 (à tourner contre son mur). */
export function porteServiettes(o) {
  const g = new THREE.Group();
  const u = 1.9 / 224;
  const base = 0.5;
  const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 8), lambert('#c98a2c'));
  tige.rotation.z = Math.PI / 2;
  tige.position.set(0, base + 154 * u, 0.12);
  g.add(tige);
  ajouter(g, o, 'barre', u, [0, base + 142 * u, 0.06], 0.1, 0.04);
  ajouter(g, o, 'serviette_rose', u, [(68 - 112) * u, base, 0.03], 0.18, 0.09);
  ajouter(g, o, 'serviette_creme', u, [(158 - 112) * u, base, 0.03], 0.18, 0.09);
  return ombrer(g);
}

/** Le panier d'osier rond, son linge qui déborde devant. */
export function panierLinge(o) {
  const g = new THREE.Group();
  const [r, h] = [0.38, 0.62];
  const profil = Array.from({ length: 7 }, (_, k) => [r * (0.8 + (0.2 * k) / 6), (h * k) / 6, 131 - (131 * k) / 6]);
  g.add(tournee(profil, 132, habille(o, 'osier', { side: THREE.DoubleSide }), (c) => 0.99 - 0.98 * Math.abs(c)));
  for (const [y, rayon, e] of [[h, r, 0.05], [0.04, r * 0.82, 0.04]]) {
    const corde = habille(o, 'corde');
    corde.map = corde.map.clone();
    corde.map.repeat.set(8, 1);
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(rayon, e, 8, 32), corde);
    anneau.rotation.x = Math.PI / 2;
    anneau.position.y = y;
    g.add(anneau);
  }
  const tas = new THREE.Mesh(new THREE.SphereGeometry(r - 0.03, 18, 10), habille(o, 'tissu'));
  tas.scale.y = 0.42;
  tas.position.y = h;
  g.add(tas);
  // Ses plis, en deux rangs derrière celui qui retombe.
  for (const [x, z, t] of [[-0.04, -0.2, 0.0036], [0.03, 0, 0.0044]]) ajouter(g, o, 'linge_haut', t, [x, h - 0.03, z], 0.2, 0.09);
  ajouter(g, o, 'linge', (2 * r) / 178, [0.02, 0.2, r - 0.1], 0.14, 0.07);
  return ombrer(g);
}

/** L'étagère : deux planches, des montants, quatre pieds ; flacons, savons, serviettes roulées et une plante qui retombe. */
export function etagereBain(o) {
  const g = new THREE.Group();
  const u = 1.7 / 226;
  const p = 0.44;
  const Y = (y) => (196 - y) * u; // hauteur d'une rangée de l'image d'origine
  const X = (x) => (x - 113) * u;
  const planche = (nom, y, l) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l * u, 11 * u, p), habille(o, nom));
    m.position.set(0, Y(y) + 5.5 * u, p / 2);
    g.add(m);
  };
  planche('planche_haut', 90, 218);
  planche('planche_bas', 162, 218);
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(200 * u, 61 * u), habille(o, 'fond'));
  fond.position.set(0, Y(151) + 30.5 * u, 0.03);
  const rebord = boite(214 * u, 0.09, 0.04, '#b8701f');
  rebord.position.set(0, Y(79) + 0.045, 0.02);
  g.add(fond, rebord);
  for (const x of [-1, 1]) ajouter(g, o, 'montant', (61 / 56) * u, [x * 94 * u, Y(151), 0.02], p - 0.06);
  for (const z of [0.02, p - 0.17]) {
    ajouter(g, o, 'etagere_pied_g', u * 1.06, [X(24), 0, z], 0.14);
    ajouter(g, o, 'etagere_pied_d', u * 1.06, [X(202), 0, z], 0.14);
  }
  // Posée contre la cloison, l'étagère se voit de côté : ce qu'elle porte est tourné vers la pièce, donc vers la caméra.
  for (const [nom, x, y, z, e, taille = 1] of [
    ['flacon_rose', 32, 79, 0.24, 0.16],
    ['flacon_bleu', 72, 79, 0.24, 0.16],
    ['flacon_violet', 112, 79, 0.24, 0.16],
    ['plante', 180, 100, 0.3, 0.16, 0.85],
    ['savons', 44, 151, 0.24, 0.2],
    ['pot', 108, 151, 0.26, 0.2],
    ['rouleaux', 172, 151, 0.24, 0.2],
  ]) {
    const m = ajouter(g, o, nom, u * taille, [X(x), Y(y), z], e, 0.05);
    m.rotation.y = 1.25;
  }
  return ombrer(g);
}
