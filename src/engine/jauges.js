/**
 * Habillage des jauges de PV / PM avec assets/interface/jauges.png (fait avec ChatGPT), s'il existe.
 *
 * L'image fait 1024 × 1024 et contient 8 bandes horizontales de 128 px, dans cet ordre :
 *   0 cadre des héros · 1 remplissage vert · 2 jaune · 3 rouge · 4 bleu (PM) · 5 cadre des ennemis ·
 *   6 icônes (cœur à gauche, goutte à droite) · 7 vide.
 * Dans chaque bande, on garde seulement la partie dessinée (non transparente).
 * Les morceaux deviennent des variables CSS (--jauge-cadre, --jauge-vert…) ; sans l'image,
 * le style garde ses dégradés (voir style.css).
 */
import { chargerImage } from './feuilles.js';

const fichier = Object.values(import.meta.glob('../../assets/interface/jauges.png', { eager: true, query: '?url', import: 'default' }))[0];
const BANDES = ['cadre', 'vert', 'jaune', 'rouge', 'bleu', 'cadre-ennemi'];

let prete = null;

/**
 * Découpe la partie dessinée d'une bande et la renvoie en image (adresse data:).
 * [debut, fin] : la part de la largeur où chercher (les deux icônes partagent la même bande).
 */
function morceau(image, bande, hauteurBande, debut = 0, fin = 1) {
  const toile = document.createElement('canvas');
  const x0 = Math.round(image.width * debut);
  toile.width = Math.round(image.width * fin) - x0;
  toile.height = hauteurBande;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, x0, bande * hauteurBande, toile.width, hauteurBande, 0, 0, toile.width, hauteurBande);
  const { data } = ctx.getImageData(0, 0, toile.width, toile.height);
  let x1 = toile.width;
  let y1 = toile.height;
  let x2 = -1;
  let y2 = -1;
  for (let y = 0; y < toile.height; y++) {
    for (let x = 0; x < toile.width; x++) {
      if (data[(y * toile.width + x) * 4 + 3] > 16) {
        if (x < x1) x1 = x;
        if (x > x2) x2 = x;
        if (y < y1) y1 = y;
        if (y > y2) y2 = y;
      }
    }
  }
  if (x2 < 0) return null;
  const sortie = document.createElement('canvas');
  sortie.width = x2 - x1 + 1;
  sortie.height = y2 - y1 + 1;
  sortie.getContext('2d').drawImage(toile, x1, y1, sortie.width, sortie.height, 0, 0, sortie.width, sortie.height);
  return sortie.toDataURL();
}

/** À appeler au démarrage d'un combat ou à l'ouverture du menu : applique l'habillage une seule fois, si l'image existe. */
export function habillerJauges() {
  if (!fichier || prete) return prete;
  prete = chargerImage(fichier)
    .then((image) => {
      const hauteurBande = image.height / 8;
      const racine = document.documentElement.style;
      BANDES.forEach((nom, bande) => {
        const url = morceau(image, bande, hauteurBande);
        if (url) racine.setProperty(`--jauge-${nom}`, `url("${url}")`);
      });
      // Bande 6 : le cœur (PV) à gauche, la goutte (PM) à droite.
      const coeur = morceau(image, 6, hauteurBande, 0, 0.5);
      const goutte = morceau(image, 6, hauteurBande, 0.5, 1);
      if (coeur) racine.setProperty('--jauge-coeur', `url("${coeur}")`);
      if (goutte) racine.setProperty('--jauge-goutte', `url("${goutte}")`);
      document.documentElement.classList.add('jauges-images');
    })
    .catch((erreur) => console.warn(erreur));
  return prete;
}
