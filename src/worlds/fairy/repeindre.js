/**
 * Repeindre une image du jeu : garder son dessin et ses ombres, changer seulement la teinte de certains pixels.
 * Une seule façade de ChatGPT donne ainsi plusieurs maisons (murs ocre, volets verts…), sans nouvelle image.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';

/** [r, v, b] de 0 à 255 → [teinte 0-360, saturation 0-1, clarté 0-1]. */
export function versTsl(r, v, b) {
  const [R, V, B] = [r / 255, v / 255, b / 255];
  const max = Math.max(R, V, B);
  const min = Math.min(R, V, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const t = max === R ? ((V - B) / d + 6) % 6 : max === V ? (B - R) / d + 2 : (R - V) / d + 4;
  return [t * 60, s, l];
}

export function versRvb(t, s, l) {
  const f = (n) => {
    const k = (n + t / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

const dansTeinte = (t, [a, b]) => (a <= b ? t >= a && t <= b : t >= a || t <= b);

/**
 * La nouvelle couleur d'un pixel. `regles` : dans l'ordre, la première qui convient s'applique :
 *  - quand : { teinte: [de, à] en degrés (peut passer par 0), s: [min, max], l: [min, max] } ;
 *  - vers : { t: nouvelle teinte, s: facteur de saturation (ou sFixe : nouvelle saturation), l: facteur de clarté }.
 */
export function repeindrePixel([r, v, b], regles) {
  const [t, s, l] = versTsl(r, v, b);
  for (const { quand, vers } of regles) {
    if (quand.teinte && !dansTeinte(t, quand.teinte)) continue;
    if (quand.s && (s < quand.s[0] || s > quand.s[1])) continue;
    if (quand.l && (l < quand.l[0] || l > quand.l[1])) continue;
    return versRvb(vers.t ?? t, vers.sFixe ?? Math.min(1, s * (vers.s ?? 1)), Math.min(1, l * (vers.l ?? 1)));
  }
  return [r, v, b];
}

/** Images déjà repeintes : image d'origine → { nom du coloris: texture }. */
const cache = new WeakMap();

/** Une texture repeinte (la même à chaque visite) ; null si l'image manque. */
export function repeindre(texture, cle, regles) {
  if (!texture?.image) return null;
  const { image } = texture;
  if (!cache.has(image)) cache.set(image, {});
  const faites = cache.get(image);
  if (!faites[cle]) {
    const toile = document.createElement('canvas');
    toile.width = image.width;
    toile.height = image.height;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const d = ctx.getImageData(0, 0, toile.width, toile.height);
    for (let i = 0; i < d.data.length; i += 4) {
      if (!d.data[i + 3]) continue;
      const c = repeindrePixel([d.data[i], d.data[i + 1], d.data[i + 2]], regles);
      d.data.set(c, i);
    }
    ctx.putImageData(d, 0, 0);
    const tex = filtrerDecor(new THREE.CanvasTexture(toile));
    tex.colorSpace = THREE.SRGBColorSpace;
    faites[cle] = tex;
  }
  return faites[cle];
}
