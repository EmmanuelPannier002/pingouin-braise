/**
 * Les vêtements du magasin de Shirotsume : robe, chemise, manteau, chapeau et étoffes pliées (images `vetement_*`).
 * Une seule image par vêtement ; les autres coloris sont repeints (repeindre.js) en gardant plis, dorures et dentelles.
 * Chaque dessin est ensuite épaissi (relief.js) et posé sur un cintre, un mannequin ou une étagère.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { repeindre, versTsl } from './repeindre.js';

/** Le tissu de chaque image : ses teintes, et sa clarté moyenne (pour viser la clarté du coloris demandé). */
const TISSUS = {
  robe: { quand: { teinte: [325, 14], s: [0.25, 1], l: [0.3, 1] }, clarte: 0.65 },
  manteau: { quand: { teinte: [5, 27], s: [0.25, 1], l: [0.08, 0.75] }, clarte: 0.33 },
  chapeau: { quand: { teinte: [325, 358], s: [0.2, 1], l: [0.1, 0.9] }, clarte: 0.5 },
};
/** Haut du cintre dessiné sur l'image, en part de sa hauteur : un mannequin n'en a pas besoin. */
const CINTRES = { robe: 0.165, chemise: 0.215, manteau: 0.17 };

let images = {};
/** À appeler avant de garnir le magasin : les textures du monde. */
export const chargerVetements = (textures) => (images = textures);

const teinteDe = (couleur) => versTsl(...[1, 3, 5].map((k) => parseInt(couleur.slice(k, k + 2), 16)));

/** Le dessin d'un vêtement, dans cette couleur (sans couleur : celle de l'image) ; null si l'image manque. */
export function dessinVetement(nom, couleur) {
  const tex = images[`vetement_${nom}`];
  if (!tex?.image || !couleur) return tex ?? null;
  const [t, s, l] = teinteDe(couleur);
  if (nom === 'chemise') {
    // Un tissu blanc n'a pas de teinte à remplacer : on la lui donne, sans toucher aux boutons ni au cintre dorés.
    return repeindre(tex, `chemise ${couleur}`, [
      { quand: { s: [0.72, 1], l: [0, 0.72] }, vers: {} },
      { quand: { l: [0.3, 1] }, vers: { t, sFixe: s * 0.9, l: 0.55 + l * 0.55 } },
    ]);
  }
  const { quand, clarte } = TISSUS[nom] ?? {};
  if (!quand) return tex;
  return repeindre(tex, `${nom} ${couleur}`, [{ quand, vers: { t, sFixe: s * 0.95, l: Math.min(1.7, l / clarte) } }]);
}

const sansCintre = new WeakMap();
/** Le même vêtement sans son cintre, pour habiller un mannequin. */
export function tenueDrapee(nom, couleur) {
  const tex = dessinVetement(nom, couleur);
  if (!tex) return null;
  if (!sansCintre.has(tex)) {
    const { image } = tex;
    const haut = Math.round(image.height * CINTRES[nom]);
    const toile = document.createElement('canvas');
    toile.width = image.width;
    toile.height = image.height - haut;
    toile.getContext('2d').drawImage(image, 0, -haut);
    const drapee = filtrerDecor(new THREE.CanvasTexture(toile));
    drapee.colorSpace = THREE.SRGBColorSpace;
    sansCintre.set(tex, drapee);
  }
  return sansCintre.get(tex);
}
