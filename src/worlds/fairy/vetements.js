/**
 * Les vêtements du magasin de Shirotsume, dessinés en code en gros pixels en attendant les images de ChatGPT :
 * robes, chemises, manteaux, chapeaux, étoffes pliées. Chaque dessin est ensuite épaissi (relief.js) et posé sur un cintre,
 * un mannequin ou une étagère. Seule la vitrine (`vitrine_vetements`) est déjà remplacée par une image du même nom ;
 * les vêtements seront à brancher ici quand leur planche arrivera.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';

const CONTOUR = '#2a1420';

const melanger = (hexa, k) => {
  const c = new THREE.Color(hexa);
  return `#${(k > 0 ? c.lerp(new THREE.Color('#fff4e0'), k) : c.lerp(new THREE.Color('#2a1030'), -k)).getHexString()}`;
};

/** Une texture dessinée case par case : `dessin(poser)`, poser(x, y, l, h, couleur) en cases. */
function pixels(l, h, dessin, taille = 4) {
  const t = document.createElement('canvas');
  t.width = l * taille;
  t.height = h * taille;
  const ctx = t.getContext('2d');
  dessin((x, y, dx, dy, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) * taille, Math.round(y) * taille, Math.round(dx) * taille, Math.round(dy) * taille);
  });
  const tex = filtrerDecor(new THREE.CanvasTexture(t));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Remplit une silhouette donnée par lignes [demi-largeur] autour de l'axe `cx`, à partir de `y0` : contour sombre, lumière à gauche,
 * ombre à droite, et des plis verticaux qui s'ouvrent vers le bas.
 */
function silhouette(poser, cx, y0, demis, couleur, { plis = 0 } = {}) {
  demis.forEach((d, i) => {
    const y = y0 + i;
    for (let x = -d; x < d; x++) {
      const t = (x + 0.5) / d;
      let k = t < -0.55 ? 0.22 : t < 0.1 ? 0.08 : t < 0.6 ? -0.06 : -0.24;
      if (plis && Math.abs(Math.sin(t * plis * Math.PI + 0.6)) > 0.93) k -= 0.2;
      const bord = x === -d || x === d - 1 || i === 0 || i === demis.length - 1;
      poser(cx + x, y, 1, 1, bord ? CONTOUR : melanger(couleur, k));
    }
  });
}

/** Les dessins : nom → [largeur, hauteur, dessin(poser, couleur, accent)], en cases. */
const DESSINS = {
  robe: [26, 34, (p, c, a) => {
    const demis = [4, 5, 5, 5, 4, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12, 12, 12, 12];
    silhouette(p, 13, 2, demis, c, { plis: 3 });
    // Manches courtes, encolure, ceinture nouée, galon au bas.
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p(s < 0 ? 6 - Math.min(i, 2) : 18, 4 + i, i > 3 ? 2 : 2 + Math.min(i, 2), 1, i === 4 || i === 0 ? CONTOUR : melanger(c, s < 0 ? 0.2 : -0.16));
    p(11, 2, 4, 1, melanger(a, 0.3));
    p(12, 3, 2, 2, melanger(a, 0.1));
    p(9, 10, 8, 2, a);
    p(9, 11, 8, 1, melanger(a, -0.25));
    p(14, 12, 2, 5, a);
    p(2, 28, 22, 1, a);
    p(2, 29, 22, 1, melanger(a, -0.2));
  }],
  chemise: [26, 24, (p, c, a) => {
    silhouette(p, 13, 3, [4, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 8], c, { plis: 2 });
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) p(s < 0 ? 5 - Math.floor(i / 4) : 18 + Math.floor(i / 4), 5 + i, 3, 1, i === 12 ? CONTOUR : melanger(c, s < 0 ? 0.18 : -0.2));
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) p(s < 0 ? 4 - Math.floor(i / 4) : 21 + Math.floor(i / 4), 5 + i, 1, 1, CONTOUR);
    p(10, 3, 6, 1, melanger(a, 0.3));
    p(11, 4, 1, 2, a);
    p(14, 4, 1, 2, a);
    p(12, 4, 2, 16, melanger(c, -0.12));
    for (let y = 7; y < 20; y += 3) p(13, y, 1, 1, a);
  }],
  manteau: [28, 36, (p, c, a) => {
    silhouette(p, 14, 2, [5, 7, 8, 8, 8, 8, 8, 8, 7, 7, 7, 7, 7, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10, 10, 11, 11, 11, 11, 11, 11], c, { plis: 2 });
    for (const s of [-1, 1]) for (let i = 0; i < 17; i++) {
      p(s < 0 ? 3 : 22, 5 + i, 3, 1, i === 16 ? CONTOUR : i > 12 ? melanger(a, s < 0 ? 0.1 : -0.15) : melanger(c, s < 0 ? 0.16 : -0.24));
      p(s < 0 ? 2 : 25, 5 + i, 1, 1, CONTOUR);
    }
    // Col de fourrure, boutons dorés, ceinture.
    p(9, 2, 10, 3, melanger(a, 0.35));
    p(10, 5, 3, 3, melanger(a, 0.2));
    p(15, 5, 3, 3, melanger(a, 0.05));
    p(14, 8, 1, 23, CONTOUR);
    for (const y of [10, 14, 20, 24]) for (const x of [12, 16]) p(x, y, 1, 1, '#f0c850');
    p(7, 17, 14, 2, melanger(c, -0.45));
    p(13, 17, 3, 2, '#e0b040');
  }],
  chapeau: [22, 13, (p, c, a) => {
    silhouette(p, 11, 1, [4, 5, 6, 6, 6, 6, 6], c);
    silhouette(p, 11, 8, [10, 11, 10], c);
    p(5, 6, 12, 2, a);
    p(15, 3, 2, 4, '#f4e8d0');
    p(16, 1, 2, 3, '#f4e8d0');
  }],
  etoffes: [22, 16, (p, c, a) => {
    [[c, 11], [a, 6], [melanger(c, 0.45), 1]].forEach(([teinte, y], i) => {
      p(1 + i, y - 1 + 1, 20 - 2 * i, 5, CONTOUR);
      p(2 + i, y + 1, 18 - 2 * i, 3, melanger(teinte, 0.05));
      p(2 + i, y + 1, 18 - 2 * i, 1, melanger(teinte, 0.3));
      p(2 + i, y + 3, 18 - 2 * i, 1, melanger(teinte, -0.25));
      p(2 + i, y + 2, 2, 1, melanger(teinte, 0.4));
    });
  }],
};

const cache = new Map();

/** Le dessin d'un vêtement (robe, chemise, manteau, chapeau, étoffes), dans une couleur et son accent. */
export function dessinVetement(nom, couleur, accent) {
  const cle = `${nom}|${couleur}|${accent}`;
  if (!cache.has(cle)) {
    const [l, h, dessin] = DESSINS[nom];
    cache.set(cle, pixels(l, h, (p) => dessin(p, couleur, accent)));
  }
  return cache.get(cle);
}

/** Planche de vitrine à quatre colonnes (voir ETALAGES dans facadesVille.js) : des tenues suspendues, chapeaux et étoffes en bas. */
export function dessinerVitrineVetements() {
  if (cache.has('vitrine')) return cache.get('vitrine');
  const t = document.createElement('canvas');
  t.width = 512;
  t.height = 178;
  const ctx = t.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const poser = (nom, c, a, cx, bas, u) => {
    const { image } = dessinVetement(nom, c, a);
    const [l, h] = [(image.width / 4) * u, (image.height / 4) * u];
    ctx.drawImage(image, 0, 0, image.width, image.height, Math.round(cx - l / 2), Math.round(bas - h), l, h);
  };
  const colonnes = [
    [['robe', '#c8385a', '#f4d8a0'], ['chapeau', '#6a3a7a', '#f0c850']],
    [['manteau', '#2f5f8a', '#e8dcc0'], ['etoffes', '#c8743a', '#3f8a7a']],
    [['chemise', '#e8d8b0', '#a83a3a'], ['etoffes', '#8a4a86', '#e0b040']],
    [['robe', '#3f8a6a', '#f4e0b0'], ['chapeau', '#c89a4a', '#a83a3a']],
  ];
  colonnes.forEach(([haut, bas], k) => {
    const cx = k * 128 + 64;
    // La tringle et le cintre.
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(k * 128 + 8, 2, 112, 4);
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(cx - 1, 6, 3, 8);
    poser(...haut, cx, haut[0] === 'chemise' ? 92 : 112, 3);
    poser(...bas, cx, 178, 3);
  });
  const tex = filtrerDecor(new THREE.CanvasTexture(t));
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('vitrine', tex);
  return tex;
}
