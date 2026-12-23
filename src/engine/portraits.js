/**
 * Portraits pour l'ordre des tours : la tête du personnage, découpée dans la première image
 * de sa feuille de combat (pas besoin d'image en plus).
 */

const cache = new WeakMap();

/**
 * Renvoie l'adresse (data:) d'un portrait carré, ou null si la feuille est vide.
 * @param {HTMLImageElement|HTMLCanvasElement} image feuille de combat
 * @param {number} taille taille d'une case dans l'image (largeur de l'image / nombre de colonnes)
 * @param {number} [coteVoulu] côté du portrait en pixels de l'image (sinon la tête seule, selon la taille du personnage)
 */
export function portrait(image, taille, coteVoulu) {
  if (!cache.has(image)) cache.set(image, new Map());
  const connus = cache.get(image);
  if (connus.has(coteVoulu)) return connus.get(coteVoulu);
  let adresse = null;
  try {
    taille = Math.round(taille);
    const toile = document.createElement('canvas');
    toile.width = taille;
    toile.height = taille;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, taille, taille, 0, 0, taille, taille);
    const { data } = ctx.getImageData(0, 0, taille, taille);
    const opaque = (x, y) => data[(y * taille + x) * 4 + 3] > 128;
    // Hauteur du personnage dans la case.
    let haut = -1;
    let bas = -1;
    for (let y = 0; y < taille; y++) {
      for (let x = 0; x < taille; x++) {
        if (opaque(x, y)) {
          if (haut < 0) haut = y;
          bas = y;
          break;
        }
      }
    }
    if (haut >= 0) {
      const hauteur = bas - haut + 1;
      // La tête : le haut du personnage (environ la moitié, plus pour les petits, à grosse tête), centrée sur ses pixels.
      const tete = Math.max(8, Math.round(hauteur * (hauteur < taille * 0.6 ? 0.75 : 0.5)));
      const cote = Math.min(taille, coteVoulu ?? tete);
      let somme = 0;
      let n = 0;
      for (let y = haut; y < haut + tete; y++) {
        for (let x = 0; x < taille; x++) {
          if (opaque(x, y)) {
            somme += x;
            n++;
          }
        }
      }
      const cx = n ? somme / n : taille / 2;
      const x0 = Math.round(Math.min(taille - cote, Math.max(0, cx - cote / 2)));
      const y0 = Math.max(0, Math.min(taille - cote, haut - 2));
      const sortie = document.createElement('canvas');
      sortie.width = cote;
      sortie.height = cote;
      const s = sortie.getContext('2d');
      s.imageSmoothingEnabled = false;
      s.drawImage(toile, x0, y0, cote, cote, 0, 0, cote, cote);
      adresse = sortie.toDataURL();
    }
  } catch (erreur) {
    console.warn(erreur);
  }
  connus.set(coteVoulu, adresse);
  return adresse;
}
