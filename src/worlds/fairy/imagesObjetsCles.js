/** Les petites images des objets clés, en pixels dessinés ici (24 × 24). `nom` : le champ `image` de content/fairy/objetsCles.json. */
const OR = { k: '#3a1c0c', s: '#8a4a12', d: '#c47a1c', g: '#eeb02e', y: '#ffd95a', w: '#fff3b8' };

/** Chaque dessin : [x, y, largeur, hauteur, couleur], du fond vers le devant. */
const cle = (pierre) => [
  [3, 7, 10, 10, OR.k], [4, 6, 8, 12, OR.k], [4, 8, 8, 8, OR.g], [5, 7, 6, 10, OR.g], [5, 7, 5, 2, OR.w], [4, 8, 2, 5, OR.y], [6, 9, 4, 6, OR.k], [7, 10, 2, 4, pierre],
  [12, 10, 11, 4, OR.k], [12, 11, 10, 2, OR.g], [12, 11, 10, 1, OR.w], [17, 13, 2, 4, OR.k], [20, 13, 3, 5, OR.k], [17, 13, 1, 3, OR.d], [20, 13, 2, 4, OR.d],
];
const DESSINS = {
  cle: cle('#7a4a1a'),
  cle_or: cle('#e04a8a'),
  livre: [
    [3, 2, 18, 20, '#2a1c10'], [4, 3, 15, 17, '#a86a1c'], [4, 3, 3, 17, '#7a4412'], [7, 3, 12, 1, OR.w], [18, 4, 2, 17, '#e8dcc0'], [6, 20, 14, 1, '#e8dcc0'], [19, 4, 1, 16, '#b8a888'],
    [8, 5, 10, 13, '#c88a24'], [9, 6, 8, 11, '#a86a1c'], [11, 8, 4, 4, OR.y], [12, 7, 2, 6, OR.y], [12, 9, 2, 2, OR.w], [10, 14, 6, 1, OR.y],
  ],
  tenue: [
    [8, 2, 8, 6, '#17141f'], [9, 3, 6, 4, '#3b3a5a'], [4, 5, 16, 6, '#17141f'], [5, 6, 14, 4, '#3b3a5a'], [7, 9, 10, 5, '#17141f'], [8, 9, 8, 5, '#3b3a5a'], [3, 14, 18, 8, '#17141f'], [5, 13, 14, 8, '#3b3a5a'],
    [4, 16, 16, 5, '#2a2740'], [9, 5, 6, 9, '#e4e4ee'], [8, 13, 8, 7, '#fffffb'], [9, 14, 1, 6, '#bfc2d6'], [13, 14, 1, 6, '#bfc2d6'], [7, 12, 10, 1, '#bfc2d6'], [3, 5, 3, 3, '#fffffb'], [18, 5, 3, 3, '#fffffb'],
  ],
};

const images = {};
/** L'image d'un objet clé (URL), ou undefined s'il n'en a pas. */
export function imageObjetCle(nom) {
  if (!DESSINS[nom]) return undefined;
  if (images[nom]) return images[nom];
  const toile = document.createElement('canvas');
  toile.width = toile.height = 24;
  const ctx = toile.getContext('2d');
  for (const [x, y, l, h, couleur] of DESSINS[nom]) {
    ctx.fillStyle = couleur;
    ctx.fillRect(x, y, l, h);
  }
  return (images[nom] = toile.toDataURL());
}
