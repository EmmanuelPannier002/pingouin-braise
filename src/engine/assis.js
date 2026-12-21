/**
 * Personnages assis, fabriqués à partir de leur feuille d'exploration (debout) : aucun nouveau
 * dessin à demander. Le buste descend sur le siège ; de profil, les cuisses partent vers l'avant et
 * les jambes pendent ; de dos, le siège cache les jambes ; de face, la table les cache.
 *
 * Même format qu'une feuille d'exploration (4 directions × 4 images), mais les images ne sont plus
 * une marche : 0 = au repos, 1 = respire, 2 = lève sa chope, 3 = boit.
 *
 * Le calcul sur les pixels est pur (testable dans Node) ; seul `feuilleAssise` dépend du navigateur.
 */
import { FEUILLE_EXPLORATION, TAILLES_CASE } from './formatSprites.js';

/** Hauteur de l'assise, en pixels au-dessus des pieds (32 px = 1 unité). */
export const ASSISE_PIXELS = 12;

const PIEDS = 60; // ligne des pieds dans une case de 64
const HANCHE = 47; // le buste s'arrête ici sur un personnage debout
const GENOU = 52; // en dessous : tibias et chaussures
const DESCENTE = 4; // de combien le buste descend
const AVANCE = 7; // longueur des cuisses, de profil

const CONTOUR = [26, 20, 32, 255];
const CHOPE = { mousse: [251, 243, 224, 255], bois: [190, 116, 48, 255], ombre: [138, 78, 34, 255], metal: [176, 168, 160, 255] };

/**
 * Assoit une case de profil, tournée vers la gauche, de face ou de dos.
 * @param {Uint8ClampedArray} source  RVBA d'une case debout (taille × taille)
 * @param {number} taille
 * @param {'profil' | 'face' | 'dos'} vue
 * @param {number} image  0 repos, 1 respire, 2 lève sa chope, 3 boit
 */
export function asseoirCase(source, taille, vue, image = 0) {
  const sortie = new Uint8ClampedArray(source.length);
  const dedans = (x, y) => x >= 0 && y >= 0 && x < taille && y < taille;
  const lire = (x, y) => {
    if (!dedans(x, y)) return null;
    const i = (y * taille + x) * 4;
    return source[i + 3] > 127 ? [source[i], source[i + 1], source[i + 2], 255] : null;
  };
  const ecrire = (x, y, c) => c && dedans(x, y) && sortie.set(c, (y * taille + x) * 4);
  /** Premier et dernier pixel plein d'une ligne, près du corps (sans le panier ou la canne à pêche). */
  const etendue = (y) => {
    let x1 = taille;
    let x2 = -1;
    for (let x = 20; x < 44; x++) {
      if (!lire(x, y)) continue;
      x1 = Math.min(x1, x);
      x2 = Math.max(x2, x);
    }
    return x2 < 0 ? null : [x1, x2];
  };

  if (vue === 'profil') {
    const hanche = etendue(HANCHE + 1);
    const jambe = etendue(GENOU + 2) ?? hanche;
    // Les tibias et les chaussures, tels quels, un peu plus en avant.
    for (let y = GENOU; y <= PIEDS; y++) for (let x = 0; x < taille; x++) ecrire(x - AVANCE, y, lire(x, y));
    // Les cuisses : le tissu de la hanche, étiré du dos jusqu'au genou.
    if (hanche && jambe) {
      const debut = jambe[0] - AVANCE;
      const fin = hanche[1] - 1;
      const haut = HANCHE - 1;
      const bas = GENOU + 1;
      for (let y = haut; y <= bas; y++) {
        for (let x = debut; x <= fin; x++) {
          const bord = y === haut || y === bas || x === debut || x === fin;
          const l = hanche[1] - hanche[0] - 2;
          const sx = hanche[0] + 1 + Math.round(((x - debut) / Math.max(1, fin - debut)) * l);
          ecrire(x, y, bord ? CONTOUR : (lire(sx, HANCHE + 1 + ((y - haut) % 4)) ?? lire(hanche[0] + 2, HANCHE + 1)));
        }
      }
    }
  } else if (vue === 'face') {
    for (let y = GENOU; y <= PIEDS; y++) for (let x = 0; x < taille; x++) ecrire(x, y, lire(x, y));
  }
  // Le buste et la tête, posés sur le siège (par-dessus les cuisses). En respirant, il descend d'un pixel.
  const descente = DESCENTE + (image === 1 ? 1 : 0);
  for (let y = 0; y <= HANCHE; y++) for (let x = 0; x < taille; x++) ecrire(x, y + descente, lire(x, y));

  if (image >= 2 && vue !== 'dos') chope(ecrire, lire, vue, image);
  return sortie;
}

/** La chope levée, et le bras qui la tient (couleur de la manche). */
function chope(ecrire, lire, vue, image) {
  const profil = vue === 'profil';
  const x = profil ? 17 : 35;
  const y = image === 2 ? 37 : 32;
  const manche = lire(profil ? 32 : 26, 39) ?? CHOPE.bois;
  const [ex, ey] = profil ? [30, 43] : [39, 44];
  const [mx, my] = [x + 5, y + 4];
  for (let k = 0; k <= 10; k++) {
    const cx = Math.round(ex + ((mx - ex) * k) / 10);
    const cy = Math.round(ey + ((my - ey) * k) / 10);
    for (let d = -2; d <= 2; d++) ecrire(cx, cy + d, Math.abs(d) === 2 ? CONTOUR : manche);
  }
  for (let j = -1; j <= 8; j++) {
    for (let i = -1; i <= 6; i++) {
      const bord = i < 0 || i > 5 || j < 0 || j > 7;
      ecrire(x + i, y + j, bord ? CONTOUR : j < 2 ? CHOPE.mousse : j === 7 ? CHOPE.metal : i > 3 ? CHOPE.ombre : CHOPE.bois);
    }
  }
}

/** Feuille « assise » (canvas) d'un personnage, à partir de sa feuille d'exploration. */
export function feuilleAssise(feuille) {
  const taille = TAILLES_CASE.normal;
  const { colonnes, lignes } = FEUILLE_EXPLORATION;
  const toile = document.createElement('canvas');
  toile.width = taille * colonnes;
  toile.height = taille * lignes.length;
  const ctx = toile.getContext('2d');
  const une = document.createElement('canvas');
  une.width = une.height = taille;
  const c = une.getContext('2d', { willReadFrequently: true });
  lignes.forEach((direction, ligne) => {
    const vue = direction === 'bas' ? 'face' : direction === 'haut' ? 'dos' : 'profil';
    const miroir = direction === 'droite';
    // L'image 0 de la ligne : le personnage immobile. À droite, on travaille en miroir.
    c.setTransform(miroir ? -1 : 1, 0, 0, 1, miroir ? taille : 0, 0);
    c.clearRect(0, 0, taille, taille);
    c.drawImage(feuille, 0, ligne * taille, taille, taille, 0, 0, taille, taille);
    const debout = c.getImageData(0, 0, taille, taille).data;
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (let image = 0; image < colonnes; image++) {
      c.putImageData(new ImageData(asseoirCase(debout, taille, vue, image), taille, taille), 0, 0);
      ctx.save();
      ctx.translate(image * taille + (miroir ? taille : 0), ligne * taille);
      if (miroir) ctx.scale(-1, 1);
      ctx.drawImage(une, 0, 0);
      ctx.restore();
    }
  });
  return toile;
}
