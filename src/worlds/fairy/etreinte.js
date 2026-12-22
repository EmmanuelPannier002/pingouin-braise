/**
 * Un père à genoux qui serre son enfant dans ses bras : image provisoire, composée avec la pose à genoux
 * du combat du père et la feuille d'exploration de l'enfant. Même format qu'une feuille d'exploration
 * (4 × 4 cases de 64) ; les 4 images de chaque ligne forment une petite boucle (ils se bercent, des cœurs montent).
 * Une vraie image, assets/sprites/fairy/romeo_calin.png (une seule ligne de 4 images), la remplace
 * dès qu'elle existe : message pour ChatGPT dans docs/SPRITES.md.
 */
import { FEUILLE_COMBAT, FEUILLE_EXPLORATION, TAILLES_CASE } from '../../engine/formatSprites.js';
import { feuilleCombat, feuilleExploration, feuilleReelle } from './sprites.js';

const CONTOUR = '#17121f';
const MANCHE = '#f6efee';
const MANCHE_OMBRE = '#c9bcc6';
const PEAU = '#f8d08e';
const PEAU_OMBRE = '#dd9a55';

/** L'image « à genoux » de la feuille de combat (ligne « ko », 2e image). */
const A_GENOUX = { colonne: 1, ligne: FEUILLE_COMBAT.lignes.indexOf('ko') };
const DECALAGE_PERE = 6;
const CENTRE_ENFANT = 14;
const PIEDS = 60;
/** Points de la toile par pixel dessiné : la feuille de l'enfant est plus fine que celle du père. */
const FINESSE = 2;

function coeur(ctx, x, y, couleur) {
  const r = (dx, dy, l, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + dx, y + dy, l, h);
  };
  r(0, 0, 7, 4, CONTOUR);
  r(1, -1, 2, 1, CONTOUR);
  r(4, -1, 2, 1, CONTOUR);
  r(1, 4, 5, 1, CONTOUR);
  r(2, 5, 3, 1, CONTOUR);
  r(3, 6, 1, 1, CONTOUR);
  r(1, 0, 2, 3, couleur);
  r(4, 0, 2, 3, couleur);
  r(2, 1, 3, 3, couleur);
  r(3, 4, 1, 1, couleur);
  r(1, 0, 1, 1, '#ffd9e0');
}

/** Le bras du père, passé dans le dos de l'enfant : il descend un peu, du coude à la main. */
function bras(ctx, y) {
  const colonne = (x, haut, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, haut, 1, h);
  };
  const pente = (x) => y + Math.round((28 - x) / 6);
  const manche = (x) => x > 12;
  for (let x = 7; x <= 28; x++) colonne(x, pente(x) - 1, manche(x) ? 7 : 6, CONTOUR);
  for (let x = 8; x <= 27; x++) {
    const h = manche(x) ? 5 : 4;
    colonne(x, pente(x), h - 1, manche(x) ? MANCHE : PEAU);
    colonne(x, pente(x) + h - 1, 1, manche(x) ? MANCHE_OMBRE : PEAU_OMBRE);
  }
  for (const x of [13, 18, 23]) colonne(x, pente(x) + 1, 4, MANCHE_OMBRE); // revers et plis
}

/** À afficher avec cette échelle, pour retrouver la taille normale. */
export const ECHELLE_ETREINTE = 1 / FINESSE;

/**
 * @param {object} pere    fiche du père (il a une feuille de combat)
 * @param {object} enfant  fiche de l'enfant (`echelle` : sa taille)
 */
export async function feuilleEtreinte(pere, enfant) {
  const taille = TAILLES_CASE.normal; // tout est mesuré en pixels du père ; la toile est FINESSE fois plus grande
  const { colonnes, lignes } = FEUILLE_EXPLORATION;
  const toile = document.createElement('canvas');
  toile.width = taille * colonnes * FINESSE;
  toile.height = taille * lignes.length * FINESSE;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.scale(FINESSE, FINESSE);
  const vraie = await feuilleReelle('romeo_calin');
  if (vraie) {
    lignes.forEach((_, j) => ctx.drawImage(vraie, 0, 0, vraie.width, vraie.width / colonnes, 0, j * taille, taille * colonnes, taille));
    return toile;
  }
  const [combat, marche] = await Promise.all([feuilleCombat(pere, 'heros'), feuilleExploration(enfant)]);
  const caseEnfant = marche.width / colonnes;
  const petit = Math.round(caseEnfant * (enfant.echelle ?? 1));
  lignes.forEach((_, j) => {
    for (let i = 0; i < colonnes; i++) {
      const berce = i === 1 || i === 2 ? 1 : 0;
      ctx.save();
      ctx.translate(i * taille, j * taille);
      ctx.beginPath();
      ctx.rect(0, 0, taille, taille);
      ctx.clip();
      ctx.drawImage(combat, A_GENOUX.colonne * taille, A_GENOUX.ligne * taille, taille, taille, DECALAGE_PERE, 0, taille, taille);
      const pieds = Math.round((PIEDS * petit) / taille);
      ctx.drawImage(marche, 0, lignes.indexOf('droite') * caseEnfant, caseEnfant, caseEnfant, CENTRE_ENFANT - Math.round(petit / 2) + berce, PIEDS - pieds, petit, petit);
      bras(ctx, 41 + berce);
      coeur(ctx, 15, 15 - i * 3, '#ff6f8f');
      coeur(ctx, 27, 12 - ((i + 2) % 4) * 3, '#ff9bb0');
      ctx.restore();
    }
  });
  return toile;
}
