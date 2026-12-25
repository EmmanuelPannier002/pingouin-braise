/**
 * Pendant un dialogue, l'image remonte juste assez pour que la fenêtre, en bas de l'écran, ne cache personne.
 * Logique pure (ni rendu ni DOM), en pixels de l'écran : exploration.js l'applique à sa caméra.
 */

/** Espace gardé entre les pieds et la fenêtre, et au-dessus des têtes. */
const MARGE = 14;
/** L'image ne remonte jamais de plus de 40 % de la hauteur de l'écran. */
const PART_MAX = 0.4;

/**
 * De combien de pixels remonter l'image (0 : tout le monde est déjà visible).
 * @param {{ x: number, tete: number, pieds: number }[]} personnages  ceux à garder visibles, sans décalage
 * @param {{ gauche: number, droite: number, haut: number }} fenetre  la fenêtre de dialogue
 * @param {number} hauteur  hauteur de l'écran
 */
export function remonteeDialogue(personnages, fenetre, hauteur) {
  // À côté de la fenêtre, ou loin sous l'écran : elle ne le cache pas.
  const concernes = personnages.filter((p) => p.x > fenetre.gauche - MARGE && p.x < fenetre.droite + MARGE && p.tete < hauteur);
  if (!concernes.length) return 0;
  const voulue = Math.max(...concernes.map((p) => p.pieds)) + MARGE - fenetre.haut;
  // Celui du fond garde la tête dans l'image.
  const permise = Math.min(...concernes.map((p) => p.tete)) - MARGE;
  return Math.max(0, Math.min(voulue, permise, hauteur * PART_MAX));
}
