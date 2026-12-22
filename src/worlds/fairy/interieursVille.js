/**
 * Intérieurs de Magnolia : le magasin d'équipement.
 * Même pièce que les intérieurs de Hargeon (interieursHargeon.js) ; textes et personnages dans content/fairy/ville.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { dessinerPictogramme } from '../../engine/pictogrammes.js';
import { objetsDecor } from './decorHargeon.js';
import { comptoir, piece, poser, SALLE } from './interieursHargeon.js';

const BOIS = '#6b4226';
const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';

/** Morceaux de l'image « etal_armes » (x, y, largeur, hauteur) : les armes du haut, et la rangée de dagues. */
const ARMES = { rayon: [44, 116, 294, 92], dagues: [12, 236, 356, 58] };

/** Les pins en vitrine : la couleur de leur pierre (claire, sombre). */
const PIERRES = [['#d8321f', '#8a1f14'], ['#2f7fe0', '#1a4fa8'], ['#3f9a6a', '#246a45'], ['#8a3fd0', '#5a2590'], ['#ffd84a', '#c8902a'], ['#9fe6ff', '#4aa8d0'], ['#ff7a1f', '#b04a10'], ['#c79bff', '#8a5ac8']];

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

/** Velours bordé d'or, avec des objets alignés dessus : [[nom, couleurs?]…]. */
function velours(objets, colonnes, couleur, ombre) {
  const lignes = Math.ceil(objets.length / colonnes);
  return toile(colonnes * 16 + 6, lignes * 16 + 6, (ctx, l, h) => {
    ctx.fillStyle = '#c8962e';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = ombre;
    ctx.fillRect(2, 2, l - 4, h - 4);
    ctx.fillStyle = couleur;
    ctx.fillRect(3, 4, l - 6, h - 7);
    objets.forEach(([nom, couleurs], i) => dessinerPictogramme(ctx, nom, 5 + (i % colonnes) * 16, 5 + Math.floor(i / colonnes) * 16, couleurs));
  });
}

/** Une image posée sur un fond de bois sombre (les armes de l'étal, sans l'étal). */
function rayonnage(o, rect) {
  const image = o.morceau('etal_armes', rect)?.image;
  if (!image) return null;
  return toile(rect[2], rect[3], (ctx, l, h) => {
    ctx.fillStyle = '#3a2214';
    ctx.fillRect(0, 0, l, h);
    ctx.drawImage(image, 0, 0);
  });
}

/** Un panneau accroché au mur du fond, dans un cadre de bois. */
function cadreMural(scene, matiere, x, y, l, h) {
  poser(scene, boite(l + 0.24, h + 0.24, 0.14, BOIS), x, SALLE.z1 + 0.08, y);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(l, h), matiere);
  poser(scene, face, x, SALLE.z1 + 0.17, y);
}

/** Table d'exposition : un meuble de bois, sa marchandise sur le dessus. */
function presentoir(scene, carte, o, matiere, x, z, l, p) {
  const planches = o.morceau('panneau_bois', [6, 20, 176, 86]);
  let face = new THREE.MeshLambertMaterial({ color: BOIS });
  if (planches) {
    const tex = planches.clone();
    tex.repeat.set(l / 1.6, 1);
    tex.needsUpdate = true;
    face = o.matImage(tex);
  }
  const meuble = new THREE.Mesh(new THREE.BoxGeometry(l, 0.8, p), face);
  meuble.castShadow = meuble.receiveShadow = true;
  poser(scene, meuble, x, z, 0.4);
  poser(scene, boite(l + 0.16, 0.08, p + 0.16, BOIS_CLAIR), x, z, 0.84);
  const dessus = new THREE.Mesh(new THREE.PlaneGeometry(l - 0.1, p - 0.06), matiere);
  dessus.rotation.x = -Math.PI / 2;
  poser(scene, dessus, x, z, 0.9);
  carte.obstacles.push({ x1: x - l / 2 - 0.1, z1: z - p / 2 - 0.1, x2: x + l / 2 + 0.1, z2: z + p / 2 + 0.1 });
}

/** L'allée : un tapis rouge à liseré d'or, de la porte au comptoir. */
function allee(scene) {
  const matiere = toile(40, 112, (ctx, l, h) => {
    ctx.fillStyle = '#4a1f1c';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#c8962e';
    ctx.fillRect(2, 2, l - 4, h - 4);
    ctx.fillStyle = '#8a3a34';
    ctx.fillRect(3, 3, l - 6, h - 6);
    ctx.fillStyle = '#a85a48';
    for (let y = 14; y < h - 8; y += 14) for (let k = 0; k < 4; k++) ctx.fillRect(l / 2 - 4 + k, y - k, 8 - 2 * k, 1 + 2 * k);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 7), matiere);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  poser(scene, m, 0, 1.9, 0.02);
}

/** Le magasin d'équipement : comptoir au fond, armes au mur, pins et dagues sur les présentoirs. */
export function construireMagasinEquipement(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  const carte = piece(scene, { mur: 'brique', teinteMur: '#d8c0a0', murImage: textures.mur_taverne, solImage: textures.parquet_taverne, teinteSol: '#e0d0c0' });
  // Lumière du jour qui entre par la porte : sans elle, les personnages éclairés de dos seraient noirs.
  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x6a5040, 1.1));
  const jour = new THREE.DirectionalLight(0xffe8c8, 0.7);
  jour.position.set(2, 6, 10);
  scene.add(jour);
  allee(scene);
  // Le comptoir est ouvert au milieu : l'armurier s'y tient, et on le voit en entier.
  for (const x of [-2.2, 2.2]) comptoir(scene, carte, x, 2.4, [], o, SALLE.z1, false);
  carte.obstacles.push({ x1: SALLE.x1, z1: SALLE.z1, x2: SALLE.x2, z2: SALLE.z1 + 0.6 });

  // Au mur : les armes de part et d'autre, et l'emblème du magasin derrière l'armurier.
  const armes = rayonnage(o, ARMES.rayon);
  if (armes) for (const x of [-4.4, 4.4]) cadreMural(scene, armes, x, 2.5, 3.6, 1.13);
  cadreMural(scene, velours([['bracelet'], ['fouet'], ['pin']], 3, '#2f4f8a', '#1c2f58'), 0, 3.1, 2.4, 0.98);

  // Les présentoirs : dagues à gauche, pins à droite.
  const dagues = rayonnage(o, ARMES.dagues);
  const pins = velours(PIERRES.map(([b, n]) => ['pin', { b, n }]), 4, '#7a1f2c', '#4a101a');
  presentoir(scene, carte, o, dagues ?? pins, -4.3, -1.6, 3.2, 0.95);
  presentoir(scene, carte, o, pins, 4.3, -1.6, 2.4, 1.25);

  // Tonneaux et caisses dans les coins, chandeliers près de la porte.
  for (const [nom, l, x, z, r] of [
    ['tonneau', 1, -6.1, -4.7, 0.55],
    ['tonneau', 1, -5, -4.9, 0.5],
    ['caisse', 1.05, 6, -4.7, 0.6],
    ['caisse', 0.95, 4.9, -4.9, 0.5],
    ['tonneau', 1, -6.1, 2.6, 0.55],
    ['caisse', 1.05, 6.1, 2.4, 0.6],
  ]) {
    const objet = o.objetPort(nom, l) ?? boite(l, l, l, BOIS_SOMBRE);
    poser(scene, objet, x, z);
    carte.obstacles.push({ x, z, r });
  }
  const flammes = [];
  for (const x of [-3.4, 3.4]) {
    const chandelier = o.objetPort('chandelier', 1);
    if (!chandelier) continue;
    poser(scene, chandelier, x, 4.8);
    const f = o.halo(0.7, 0xffc870);
    poser(scene, f, x, 4.85, 1.6);
    flammes.push(f);
    carte.obstacles.push({ x, z: 4.8, r: 0.35 });
  }
  // Ceux qui flânent ne s'arrêtent ni devant la porte ni devant le comptoir.
  carte.promenade = {
    zones: [{ x1: -6, z1: -0.4, x2: 6, z2: 4.2 }],
    interdits: [{ x: 0, z: 5.5, r: 2.4 }, { x: 0, z: -3.2, r: 1.6 }],
  };
  const poussieres = particulesFlottantes({ nombre: 30, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xffe0a8, taille: 0.04 });
  scene.add(poussieres.objet ?? poussieres);
  let temps = 0;
  return {
    carte,
    mettreAJour(dt) {
      temps += dt;
      flammes.forEach((f, k) => f.scale.setScalar(0.65 + Math.sin(temps * 9 + k * 1.7) * 0.06));
      poussieres.mettreAJour?.(dt);
    },
  };
}
