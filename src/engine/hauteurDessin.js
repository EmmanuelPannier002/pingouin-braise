/** Hauteur réelle d'un personnage dans sa case (Happy est petit, Lucy la remplit presque), pour poser son nom au-dessus de sa tête. */
import { FEUILLE_EXPLORATION, PIXELS_PAR_UNITE } from './formatSprites.js';

const connues = new WeakMap();

/** En unités du décor, d'après la première image de la feuille d'exploration (de face, immobile). */
export function hauteurDessin(feuille) {
  if (connues.has(feuille)) return connues.get(feuille);
  const cote = Math.round(feuille.width / FEUILLE_EXPLORATION.colonnes);
  const c = document.createElement('canvas');
  c.width = c.height = cote;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(feuille, 0, 0, cote, cote, 0, 0, cote, cote);
  const { data } = ctx.getImageData(0, 0, cote, cote);
  const premier = data.findIndex((v, i) => i % 4 === 3 && v > 127);
  const haut = premier < 0 ? 0 : Math.floor(premier / 4 / cote);
  const hauteur = (cote - haut) / (feuille.finesse ?? 1) / PIXELS_PAR_UNITE;
  connues.set(feuille, hauteur);
  return hauteur;
}
