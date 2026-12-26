/**
 * La porte de Magnolia et le toit pointu de la guilde, bâtis en volume d'après leurs images (`porte_magnolia`, `toit_tour_guilde`).
 * Les toits sont de vraies pyramides de tuiles ; les pierres, poutres, fenêtres et bannière sortent plus ou moins du mur.
 * Tous les rectangles sont en pixels des images.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { tourner } from './armurerie.js';
import { enRelief } from './relief.js';

/** Toit à quatre pans : chaque pan est le triangle du dessin. `triangle` : [x gauche, x droite, y du bas, x de la pointe, y de la pointe]. */
function pyramide(texture, [xg, xd, yb, xp, yp], cote, hauteur) {
  const { width: l, height: h } = texture.image;
  const uv = (x, y) => [x / l, 1 - y / h];
  const [positions, uvs] = [[], []];
  const d = cote / 2;
  for (let k = 0; k < 4; k++) {
    const [c, s] = [Math.round(Math.cos((k * Math.PI) / 2)), Math.round(Math.sin((k * Math.PI) / 2))];
    const place = (x, y, z) => [x * c + z * s, y, z * c - x * s];
    positions.push(...place(-d, 0, d), ...place(d, 0, d), 0, hauteur, 0);
    // Un peu à l'intérieur du dessin : son contour sombre ne borde pas les arêtes.
    uvs.push(...uv(xg + 5, yb - 2), ...uv(xd - 5, yb - 2), ...uv(xp, yp));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: texture }));
}

/** L'avant-toit de bois, sur les quatre côtés d'une tour : le même morceau d'image, un cran en avant du mur. */
function avantToit(map, largeur, distance) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const pan = enRelief(map, { largeur, profondeur: 0.3, bosses: 0.06 });
    pan.position.set(Math.sin((k * Math.PI) / 2) * distance, 0, Math.cos((k * Math.PI) / 2) * distance);
    pan.rotation.y = (k * Math.PI) / 2;
    g.add(pan);
  }
  return g;
}

const UNITE_PORTE = 0.034; // unités par pixel : une arche de 5 unités de large
const LARGEUR_PORTE = 450;
const HAUT_PORTE = 410;
/** Pièces de la porte qui sortent du mur : [rectangle, avancée, épaisseur]. Celles des tours valent pour la gauche et la droite. */
const PIECES_TOUR = [
  [[82, 178, 46, 98], 0, 0.16], // fenêtre et son appui
  [[51, 140, 90, 30], 0, 0.22], // poutre haute
  [[51, 287, 90, 21], 0, 0.22], // poutre basse
  [[139, 140, 26, 28], 0.02, 0.4], // pierre sculptée
  [[142, 271, 27, 16], 0, 0.3], // imposte de l'arche
  [[137, 366, 35, 44], 0, 0.36], // pied de l'arche
  [[1, 346, 20, 64], 0, 0.3], // borne du muret
];
const PIECES_MILIEU = [
  [[163, 130, 150, 34], 0, 0.2], // bandeau de pierre
  [[222, 122, 36, 36], 0.02, 0.5], // clé sculptée
];
const BANNIERE = [210, 156, 60, 60];

/** La porte de la ville, son arche au milieu (x = 0), face vers +z. `outils` : { morceau, matPierre, boite }. */
export function porteMagnolia(texture, { morceau, matPierre, boite }) {
  if (!texture?.image) return null;
  const u = UNITE_PORTE;
  const g = new THREE.Group();
  const X = (px) => (px - LARGEUR_PORTE / 2) * u;
  const Y = (py) => (HAUT_PORTE - py) * u;
  const piece = ([x, y, l, h], z, profondeur, options = {}) => {
    const m = enRelief(morceau('porte_magnolia', [x, y, l, h]), { largeur: l * u, profondeur, bosses: 0.04, ...options });
    m.position.set(X(x + l / 2), Y(y + h), z);
    g.add(m);
    return m;
  };
  const face = 0.55; // face du mur
  // Le mur entier, percé de son arche : son épaisseur se voit dans le passage.
  const mur = piece([0, 128, LARGEUR_PORTE, HAUT_PORTE - 128], -face, face * 2);
  // Côté ville aussi, le mur est plein : la même face, retournée au dos.
  const dos = mur.clone();
  dos.rotation.y = Math.PI;
  dos.position.set(-mur.position.x, mur.position.y, face - 0.1);
  g.add(dos);
  for (const [r, z, p] of PIECES_MILIEU) piece(r, face + z, p);
  for (const droite of [false, true]) {
    for (const [[x, y, l, h], z, p] of PIECES_TOUR) piece([droite ? LARGEUR_PORTE - x - l : x, y, l, h], face + z, p);
    // Le corps de la tour, son avant-toit et ses tuiles.
    const milieu = droite ? 370 : 105;
    const [large, fond] = [92 * u, 2.9];
    const corps = boite(large, Y(130), fond, matPierre(large, Y(130), '#c9b08a'));
    corps.position.set(X(droite ? 372 : 98), Y(130) / 2, -fond / 2 + face - 0.08);
    const axe = -fond / 2 + face;
    const auvent = avantToit(morceau('porte_magnolia', [droite ? 298 : 33, 105, 145, 39]), 145 * u, 145 * u * 0.42);
    auvent.position.set(X(milieu), Y(144), axe);
    const toit = pyramide(texture, droite ? [295, 445, 104, 370, 8] : [31, 181, 104, 105, 8], 150 * u * 1.04, 104 * u);
    toit.position.set(X(milieu), Y(106), axe);
    g.add(corps, auvent, toit);
  }
  piece(BANNIERE, face + 0.5, 0.08, { bosses: 0.1 });
  return g;
}

const UNITE_TOIT = 6.5 / 220;

/**
 * Le toit de la tour de la guilde, posé sur y = 0 (le bas des tuiles) : pyramide, avant-toit, épi doré, mât et drapeau.
 * `embleme` : l'image à coudre sur le drapeau. Renvoie { objet, drapeau } (le drapeau s'anime avec la ville).
 */
export function toitTourGuilde(texture, embleme, { morceau }) {
  if (!texture?.image) return null;
  const u = UNITE_TOIT;
  const g = new THREE.Group();
  const [bas, pointe] = [405, 92];
  const hauteur = (bas - pointe) * u;
  g.add(pyramide(texture, [0, 219, bas, 110, pointe], 6.5, hauteur));
  const auvent = avantToit(morceau('toit_tour_guilde', [2, bas, 215, 45]), 215 * u, 2.62);
  auvent.position.y = -45 * u + 0.06;
  g.add(auvent);
  const mat = tourner(morceau('toit_tour_guilde', [99, 0, 22, 97]), 22 * u);
  mat.position.y = hauteur - 0.12;
  g.add(mat);
  // Le drapeau rouge du dessin, l'emblème de la guilde cousu dessus.
  const [x, y, l, h] = [115, 8, 104, 53];
  const toile = document.createElement('canvas');
  toile.width = l * 3;
  toile.height = h * 3;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(texture.image, x, y, l, h, 0, 0, l * 3, h * 3);
  if (embleme?.image) ctx.drawImage(embleme.image, 60, 14, 82, 99);
  const map = filtrerDecor(new THREE.CanvasTexture(toile));
  map.colorSpace = THREE.SRGBColorSpace;
  const large = l * u;
  const forme = new THREE.PlaneGeometry(large, h * u, 14, 1).translate(large / 2 - 1, 0, 0); // le bord du mât en x = -1 : il ne bouge pas
  const drapeau = new THREE.Mesh(forme, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
  drapeau.position.set(1.12, mat.position.y + (97 - y - h / 2) * u, 0);
  g.add(drapeau);
  return { objet: g, drapeau };
}
