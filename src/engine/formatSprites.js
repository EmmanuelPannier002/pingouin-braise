/**
 * Format des feuilles de sprites (voir docs/SPRITES.md).
 * Les sprites provisoires générés en code et les futurs sprites de ChatGPT
 * suivent exactement ce découpage : on pourra remplacer l'un par l'autre sans toucher au code.
 */

/** Taille d'une image (case) en pixels, selon la taille du personnage. */
export const TAILLES_CASE = {
  normal: 64,
  grand: 128,
};

/** Feuille d'exploration : une ligne par direction, 4 images de marche par ligne (l'image 0 = immobile). */
export const FEUILLE_EXPLORATION = {
  colonnes: 4,
  lignes: ['bas', 'gauche', 'droite', 'haut'],
};

/**
 * Feuille de combat : une ligne par animation, 4 images par ligne.
 * Les héros regardent vers la GAUCHE, les ennemis vers la DROITE.
 */
export const FEUILLE_COMBAT = {
  colonnes: 4,
  lignes: ['attente', 'attaque', 'magie', 'degats', 'ko'],
};

/** Vitesse de lecture (images par seconde) et bouclage de chaque animation. */
export const ANIMATIONS = {
  bas: { ips: 8, boucle: true },
  gauche: { ips: 8, boucle: true },
  droite: { ips: 8, boucle: true },
  haut: { ips: 8, boucle: true },
  attente: { ips: 4, boucle: true },
  attaque: { ips: 10, boucle: false },
  magie: { ips: 8, boucle: false },
  degats: { ips: 8, boucle: false },
  ko: { ips: 6, boucle: false },
};

/** Nombre de pixels de sprite par unité du monde 3D (une case de 64 px = 2 unités). */
export const PIXELS_PAR_UNITE = 32;
