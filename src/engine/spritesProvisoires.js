/**
 * Sprites provisoires dessinés en code, en attendant ceux de ChatGPT.
 * Mêmes dimensions et même découpage que les vrais (voir formatSprites.js et docs/SPRITES.md).
 */
import { FEUILLE_COMBAT, FEUILLE_EXPLORATION, TAILLES_CASE } from './formatSprites.js';

const PEAU = '#f1c79a';
const CONTOUR = '#1a1420';

function assombrir(hex, facteur = 0.65) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * facteur);
  const g = Math.round(((n >> 8) & 255) * facteur);
  const b = Math.round((n & 255) * facteur);
  return `rgb(${r},${g},${b})`;
}

function eclaircir(hex, facteur = 0.35) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.round(v + (255 - v) * facteur);
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** Petit pinceau « pixel » : dessine dans une case de la feuille, avec miroir horizontal possible. */
function pinceau(ctx, ox, oy, taille, miroir) {
  return (x, y, w, h, couleur) => {
    ctx.fillStyle = couleur;
    const px = miroir ? taille - x - w : x;
    ctx.fillRect(ox + px, oy + y, w, h);
  };
}

/** Rectangle avec contour d'un pixel. */
function bloc(p, x, y, w, h, couleur) {
  p(x - 1, y - 1, w + 2, h + 2, CONTOUR);
  p(x, y, w, h, couleur);
}

/**
 * Personnage humanoïde dans une case de 64 px, vu de profil (regard vers la gauche),
 * de face ou de dos. Les poses changent bras, jambes et inclinaison.
 */
function dessinerHumain(p, perso, vue, pose, image) {
  const corps = perso.couleur;
  const cheveux = perso.cheveux ?? '#3a2a1a';
  const capuche = perso.capuche;
  const sombre = assombrir(corps);

  if (pose === 'ko') {
    // Allongé au sol.
    bloc(p, 10, 52, 14, 10, capuche ? corps : PEAU);
    if (!capuche) p(10, 52, 14, 4, cheveux);
    bloc(p, 24, 53, 20, 9, corps);
    bloc(p, 44, 55, 12, 6, sombre);
    return;
  }

  const rebond = pose === 'attente' && (image === 1 || image === 3) ? 1 : 0;
  const recul = pose === 'degats' ? (image < 2 ? 3 : 1) : 0;
  const elan = pose === 'attaque' ? [0, -4, -6, -2][image] : 0;
  const dx = recul + elan;
  const y0 = rebond;

  // Jambes (marche : alternance).
  const pas = pose === 'marche' ? [0, 2, 0, -2][image] : 0;
  if (vue === 'profil') {
    bloc(p, 26 + dx - pas, 50 + y0, 5, 10 - y0, sombre);
    bloc(p, 33 + dx + pas, 50 + y0, 5, 10 - y0, sombre);
  } else {
    bloc(p, 25, 50 + y0 + Math.max(0, pas), 6, 10 - y0 - Math.max(0, pas), sombre);
    bloc(p, 33, 50 + y0 + Math.max(0, -pas), 6, 10 - y0 - Math.max(0, -pas), sombre);
  }

  // Buste.
  bloc(p, 22 + dx, 32 + y0, 20, 19, corps);
  p(22 + dx, 32 + y0, 20, 3, eclaircir(corps));
  p(22 + dx, 46 + y0, 20, 2, assombrir(corps, 0.5));

  // Bras.
  if (pose === 'magie') {
    const leve = image >= 1 ? 10 : 4;
    bloc(p, 16 + dx, 34 + y0 - leve, 5, 14, corps);
    bloc(p, 43 + dx, 34 + y0 - leve, 5, 14, corps);
    p(16 + dx, 32 + y0 - leve, 5, 3, PEAU);
    p(43 + dx, 32 + y0 - leve, 5, 3, PEAU);
    if (image >= 1) {
      // Étincelles magiques au-dessus des mains.
      const etincelle = image % 2 === 0 ? '#fff6a8' : '#ffd23f';
      p(14 + dx, 16 + y0, 3, 3, etincelle);
      p(46 + dx, 14 + y0, 3, 3, etincelle);
      p(30 + dx, 8 + y0, 3, 3, etincelle);
    }
  } else if (pose === 'attaque' && image >= 1 && image <= 2) {
    // Bras tendu vers l'avant (la gauche).
    bloc(p, 6 + dx, 37 + y0, 17, 5, corps);
    p(4 + dx, 36 + y0, 4, 6, PEAU);
    bloc(p, 42 + dx, 35 + y0, 5, 13, sombre);
  } else if (vue === 'profil') {
    const balance = pose === 'marche' ? [0, 2, 0, -2][image] : 0;
    bloc(p, 28 + dx + balance, 35 + y0, 6, 14, sombre);
  } else {
    bloc(p, 17, 34 + y0, 5, 14, corps);
    bloc(p, 42, 34 + y0, 5, 14, corps);
    p(17, 47 + y0, 5, 3, PEAU);
    p(42, 47 + y0, 5, 3, PEAU);
  }

  // Tête.
  const tx = 22 + dx;
  const ty = 14 + y0;
  if (capuche) {
    bloc(p, tx - 1, ty - 2, 22, 20, corps);
    p(tx - 1, ty - 2, 22, 3, eclaircir(corps, 0.2));
    if (vue === 'profil') {
      p(tx + 1, ty + 6, 9, 9, '#120c18');
      p(tx + 3, ty + 9, 2, 2, '#ff5b5b');
    } else if (vue === 'face') {
      p(tx + 4, ty + 6, 12, 9, '#120c18');
      p(tx + 6, ty + 9, 2, 2, '#ff5b5b');
      p(tx + 12, ty + 9, 2, 2, '#ff5b5b');
    }
    return;
  }
  bloc(p, tx, ty, 20, 18, PEAU);
  // Cheveux.
  if (vue === 'dos') {
    p(tx - 1, ty - 2, 22, 17, cheveux);
  } else if (vue === 'profil') {
    p(tx - 1, ty - 3, 22, 7, cheveux);
    p(tx + 10, ty, 11, 12, cheveux);
    p(tx - 2, ty - 1, 4, 3, cheveux);
    // Œil vers la gauche.
    p(tx + 4, ty + 8, 2, 3, CONTOUR);
  } else {
    p(tx - 1, ty - 3, 22, 7, cheveux);
    p(tx - 1, ty, 3, 10, cheveux);
    p(tx + 18, ty, 3, 10, cheveux);
    p(tx + 5, ty + 8, 2, 3, CONTOUR);
    p(tx + 13, ty + 8, 2, 3, CONTOUR);
  }
  if (pose === 'degats' && vue === 'profil') p(tx + 3, ty + 13, 4, 1, CONTOUR);
}

/** Grand monstre (case de 128 px) vu de profil, regard vers la gauche avant miroir. */
function dessinerMonstre(p, perso, pose, image) {
  const pelage = perso.couleur;
  const sombre = assombrir(pelage, 0.7);
  if (pose === 'ko') {
    bloc(p, 14, 98, 100, 26, pelage);
    p(14, 98, 100, 5, eclaircir(pelage, 0.2));
    bloc(p, 14, 92, 26, 22, pelage);
    p(20, 100, 6, 2, CONTOUR);
    return;
  }
  const rebond = pose === 'attente' && image % 2 === 1 ? 2 : 0;
  const recul = pose === 'degats' ? (image < 2 ? 6 : 2) : 0;
  const elan = pose === 'attaque' ? [0, -8, -14, -4][image] : 0;
  const dx = recul + elan;
  const y = rebond;
  // Jambes.
  bloc(p, 44 + dx, 100 + y, 16, 24 - y, sombre);
  bloc(p, 72 + dx, 100 + y, 16, 24 - y, sombre);
  // Corps.
  bloc(p, 34 + dx, 48 + y, 62, 56, pelage);
  p(34 + dx, 48 + y, 62, 6, eclaircir(pelage, 0.25));
  p(46 + dx, 64 + y, 36, 32, eclaircir(pelage, 0.45));
  // Bras.
  if (pose === 'attaque' && image >= 1 && image <= 2) {
    bloc(p, 2 + dx, 60 + y, 40, 12, pelage);
    p(0 + dx, 58 + y, 8, 4, '#fdfdfd');
    p(0 + dx, 66 + y, 8, 4, '#fdfdfd');
  } else {
    bloc(p, 24 + dx, 56 + y, 12, 40, pelage);
    p(22 + dx, 94 + y, 14, 6, sombre);
  }
  bloc(p, 94 + dx, 56 + y, 12, 40, sombre);
  // Tête.
  bloc(p, 30 + dx, 18 + y, 44, 36, pelage);
  p(30 + dx, 18 + y, 44, 6, eclaircir(pelage, 0.3));
  p(36 + dx, 32 + y, 6, 6, CONTOUR);
  p(37 + dx, 33 + y, 2, 2, '#ff4040');
  p(34 + dx, 44 + y, 18, 4, CONTOUR);
  p(36 + dx, 44 + y, 3, 3, '#ffffff');
  p(46 + dx, 44 + y, 3, 3, '#ffffff');
  // Oreilles.
  bloc(p, 62 + dx, 12 + y, 8, 8, sombre);
  if (pose === 'magie' && image >= 1) p(20 + dx, 10 + y, 6, 6, '#fff6a8');
}

function nouvelleToile(largeur, hauteur) {
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { toile, ctx };
}

/**
 * Feuille de combat provisoire.
 * @param {object} perso   données du personnage (couleur, cheveux, capuche, taille)
 * @param {'heros'|'ennemis'} campPerso  les héros regardent à gauche, les ennemis à droite
 */
export function feuilleCombatProvisoire(perso, campPerso) {
  const taille = TAILLES_CASE[perso.taille ?? 'normal'];
  const { colonnes, lignes } = FEUILLE_COMBAT;
  const { toile, ctx } = nouvelleToile(taille * colonnes, taille * lignes.length);
  const miroir = campPerso === 'ennemis';
  lignes.forEach((pose, ligne) => {
    for (let image = 0; image < colonnes; image++) {
      const p = pinceau(ctx, image * taille, ligne * taille, taille, miroir);
      if (taille === 128) dessinerMonstre(p, perso, pose, image);
      else dessinerHumain(p, perso, 'profil', pose, image);
    }
  });
  return toile;
}

/** Feuille d'exploration provisoire : 4 directions × 4 images de marche. */
export function feuilleExplorationProvisoire(perso) {
  const taille = TAILLES_CASE.normal;
  const { colonnes, lignes } = FEUILLE_EXPLORATION;
  const { toile, ctx } = nouvelleToile(taille * colonnes, taille * lignes.length);
  lignes.forEach((direction, ligne) => {
    for (let image = 0; image < colonnes; image++) {
      const miroir = direction === 'droite';
      const vue = direction === 'bas' ? 'face' : direction === 'haut' ? 'dos' : 'profil';
      const p = pinceau(ctx, image * taille, ligne * taille, taille, miroir);
      dessinerHumain(p, perso, vue, 'marche', image);
    }
  });
  return toile;
}
