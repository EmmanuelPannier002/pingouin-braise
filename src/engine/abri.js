/**
 * Un esprit qui abrite un personnage en lui-même (l'horloge) : on dessine le personnage, à genoux, derrière
 * la vitre de l'esprit, sur sa ligne « attente ». Le reste de sa feuille ne change pas.
 *
 * Dans les données de l'action : invocation.abri = {
 *   vitre: [x, y, largeur, hauteur],   l'intérieur de la vitre dans la 1re image « attente » (pixels de la feuille)
 *   decalages: [0, -1, 0, 1],          de combien la vitre descend dans chaque image
 *   echelle }                          agrandissement de l'esprit à l'écran, pour que le personnage reste lisible
 */

/** Taille d'un pixel du personnage abrité, en pixels de l'esprit (un nombre rond de pixels : l'image reste nette). */
export const REDUCTION_ABRI = 0.5;
const FINESSE = 1 / REDUCTION_ABRI;

/** Cadre des pixels visibles d'une case. */
function cadre(source, x0, y0, taille) {
  const c = document.createElement('canvas');
  c.width = c.height = taille;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, x0, y0, taille, taille, 0, 0, taille, taille);
  const { data } = ctx.getImageData(0, 0, taille, taille);
  let [x1, y1, x2, y2] = [taille, taille, -1, -1];
  for (let i = 0; i < taille * taille; i++) {
    if (data[i * 4 + 3] < 128) continue;
    const x = i % taille;
    const y = Math.floor(i / taille);
    x1 = Math.min(x1, x);
    x2 = Math.max(x2, x);
    y1 = Math.min(y1, y);
    y2 = Math.max(y2, y);
  }
  return { image: c, x: x1, y: y1, l: Math.max(0, x2 - x1 + 1), h: Math.max(0, y2 - y1 + 1) };
}

/**
 * La feuille de l'esprit avec le personnage dedans.
 * @param {{ feuille, colonnes: number, taille: number, abri: object, heros: { image, x, y, taille } }} o
 *   taille : côté d'une case de l'esprit ; heros : la case de sa pose à genoux
 */
export function feuilleAvecAbrite({ feuille, colonnes, taille, abri, heros }) {
  const toile = document.createElement('canvas');
  toile.width = feuille.width * FINESSE;
  toile.height = feuille.height * FINESSE;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(feuille, 0, 0, toile.width, toile.height);
  const p = cadre(heros.image, heros.x, heros.y, heros.taille);
  const [vx, vy, vl, vh] = abri.vitre;
  for (let i = 0; i < colonnes; i++) {
    const [x, y, l, h] = [i * taille + vx, vy + (abri.decalages?.[i] ?? 0), vl, vh].map((n) => n * FINESSE);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, l, h);
    ctx.clip();
    // Le fond s'assombrit : le balancier passe derrière lui, à peine visible.
    ctx.fillStyle = 'rgba(38, 18, 28, 0.6)';
    ctx.fillRect(x, y, l, h);
    ctx.drawImage(p.image, p.x, p.y, p.l, p.h, Math.round(x + (l - p.l) / 2), y + h - p.h, p.l, p.h);
    // Reflet de la vitre.
    ctx.fillStyle = 'rgba(210, 235, 255, 0.13)';
    ctx.beginPath();
    ctx.moveTo(x + l * 0.55, y);
    ctx.lineTo(x + l * 0.9, y);
    ctx.lineTo(x + l * 0.35, y + h);
    ctx.lineTo(x, y + h);
    ctx.fill();
    ctx.restore();
  }
  return toile;
}
