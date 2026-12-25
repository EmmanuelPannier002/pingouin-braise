/** Les personnages d'une cinématique : leur feuille de combat, posée dans le décor. */
import { FEUILLE_COMBAT, LIGNE_AFFAIBLI, TAILLES_CASE } from '../../engine/formatSprites.js';
import { SpriteAnime } from '../../engine/spriteAnime.js';

/**
 * @param {import('three').Scene} scene
 * @param {CanvasImageSource} image  une feuille de feuillesCombat
 * @param {[number, number]} place  [x, z]
 */
export function poserActeur(scene, image, place, taille = 'normal') {
  const cote = TAILLES_CASE[taille];
  const lignes = image.height / cote > FEUILLE_COMBAT.lignes.length ? [...FEUILLE_COMBAT.lignes, LIGNE_AFFAIBLI] : FEUILLE_COMBAT.lignes;
  const s = new SpriteAnime(image, { taille: cote, colonnes: FEUILLE_COMBAT.colonnes, lignes });
  s.objet.position.set(place[0], 0, place[1]);
  scene.add(s.objet);
  return s;
}
