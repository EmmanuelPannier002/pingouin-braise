/**
 * Habitants dessinés en code : des personnages originaux (passants, marchands…) composés
 * à partir d'une « apparence » décrite dans content/ (peau, coiffure, vêtements, chapeau…).
 * Même format que les feuilles d'exploration de ChatGPT (voir docs/SPRITES.md) :
 * 4 directions × 4 images de marche, cases de 64 px, pieds sur la ligne y = 60.
 *
 * Apparence :
 * {
 *   peau: '#f1c79a', cheveux: '#5a3a22',
 *   coiffure: 'court' | 'herisse' | 'long' | 'queue' | 'chignon' | 'chauve',
 *   haut: '#3f6f8f', bas: '#4a3a2a', chaussures: '#3a2a1a',
 *   tenue: 'pantalon' | 'robe' | 'tablier' | 'manteau',
 *   accessoire: '#e0b850' (ceinture, foulard…), tablier: '#f4efe2',
 *   chapeau: null | 'casquette' | 'bonnet' | 'chapeau' | 'foulard', couleurChapeau: '#...',
 *   barbe: false, carrure: 'normale' | 'large' | 'fine'
 * }
 */
import { FEUILLE_EXPLORATION, TAILLES_CASE } from './formatSprites.js';

const CONTOUR = [26, 20, 32];

function hexVersRVB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rvb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const nuance = (hex, f) => rvb(hexVersRVB(hex).map((v) => Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));

/**
 * Dessine un habitant dans une case. `vue` : 'face' | 'profil' | 'dos' (le profil regarde à gauche).
 * `image` : 0 à 3 dans le cycle de marche.
 */
function dessiner(ctx, ox, oy, a, vue, image) {
  const r = (x, y, w, h, couleur) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(ox + x, oy + y, w, h);
  };
  // Bloc ombré : clair en haut à gauche, sombre en bas à droite.
  const bloc = (x, y, w, h, hex) => {
    r(x, y, w, h, hex);
    r(x, y, 1, h, nuance(hex, 1.18));
    r(x + w - 1, y, 1, h, nuance(hex, 0.72));
    r(x, y + h - 1, w, 1, nuance(hex, 0.78));
  };

  const peau = a.peau ?? '#f1c79a';
  const cheveux = a.cheveux ?? '#5a3a22';
  const haut = a.haut ?? '#3f6f8f';
  const bas = a.bas ?? '#4a3a2a';
  const chaussures = a.chaussures ?? '#3a2a1a';
  const large = a.carrure === 'large' ? 2 : a.carrure === 'fine' ? -1 : 0;
  const robe = a.tenue === 'robe';
  const manteau = a.tenue === 'manteau';

  // Marche : 0 et 2 neutres, 1 et 3 un pied en avant ; le corps descend d'un pixel au passage du pas.
  const pas = [0, 1, 0, -1][image];
  const bob = pas !== 0 ? 1 : 0;

  // ---------- Jambes ----------
  if (!robe) {
    if (vue === 'profil') {
      const ecart = pas * 3;
      bloc(29 - ecart, 49 + bob, 4, 9 - bob, bas);
      bloc(32 + ecart, 49 + bob, 4, 9 - bob, nuance(bas, 0.85));
      r(28 - ecart, 57, 5, 3, chaussures);
      r(31 + ecart, 57, 5, 3, chaussures);
    } else {
      const gauche = pas > 0 ? 1 : 0;
      const droite = pas < 0 ? 1 : 0;
      bloc(27 - large / 2, 49 + bob, 5, 9 - bob - gauche, bas);
      bloc(33 + large / 2, 49 + bob, 5, 9 - bob - droite, bas);
      r(26 - large / 2, 57 - gauche, 6, 3, chaussures);
      r(33 + large / 2, 57 - droite, 6, 3, chaussures);
    }
  } else {
    // Sous la robe, on ne voit que les chaussures.
    const decal = vue === 'profil' ? pas * 2 : 0;
    r(27 - decal, 57, 5, 3, chaussures);
    r(33 + decal, 57, 5, 3, chaussures);
  }

  // ---------- Buste (et jupe / pans du manteau) ----------
  const y0 = 35 + bob;
  const bx = vue === 'profil' ? 26 : 24 - large;
  const bw = vue === 'profil' ? 12 : 16 + large * 2;
  if (robe) {
    // Jupe évasée jusqu'aux chevilles.
    for (let k = 0; k < 12; k++) {
      const elargi = Math.floor(k / 3);
      r(bx - elargi, y0 + 10 + k, bw + elargi * 2, 1, k === 11 ? nuance(haut, 0.7) : haut);
    }
    r(bx - 4, y0 + 10, 1, 12, nuance(haut, 1.15));
  }
  if (manteau) {
    bloc(bx - 1, y0 + 8, bw + 2, 9, nuance(haut, 0.9));
  }
  bloc(bx, y0, bw, 14, haut);
  if (a.tenue === 'tablier' && vue !== 'dos') {
    const tw = vue === 'profil' ? 6 : 10;
    const tx = vue === 'profil' ? bx : bx + (bw - tw) / 2;
    r(tx, y0 + 4, tw, 14, a.tablier ?? '#f4efe2');
    r(tx, y0 + 17, tw, 1, nuance(a.tablier ?? '#f4efe2', 0.8));
  }
  if (a.accessoire) r(bx, y0 + 10, bw, 2, a.accessoire); // ceinture
  if (vue === 'face') {
    // Col.
    r(bx + bw / 2 - 2, y0, 4, 2, nuance(haut, 1.35));
  }

  // ---------- Bras ----------
  if (vue === 'profil') {
    const balance = pas * 2;
    bloc(30 + balance, y0 + 1, 4, 10, nuance(haut, 0.88));
    r(30 + balance, y0 + 11, 4, 2, peau);
  } else {
    const balance = vue === 'face' ? pas : -pas;
    bloc(bx - 3, y0 + 1 + balance, 3, 10, nuance(haut, 0.9));
    bloc(bx + bw, y0 + 1 - balance, 3, 10, nuance(haut, 0.9));
    r(bx - 3, y0 + 11 + balance, 3, 2, peau);
    r(bx + bw, y0 + 11 - balance, 3, 2, peau);
  }

  // ---------- Tête ----------
  const hx = 24;
  const hy = 20 + bob;
  const hw = 16;
  const hh = 15;
  bloc(hx, hy, hw, hh, peau);
  // Cou.
  r(30, hy + hh, 4, 1, nuance(peau, 0.8));
  if (vue === 'face') {
    r(hx + 4, hy + 8, 2, 3, '#1a1420'); // yeux
    r(hx + 10, hy + 8, 2, 3, '#1a1420');
    r(hx + 4, hy + 8, 1, 1, '#ffffff');
    r(hx + 10, hy + 8, 1, 1, '#ffffff');
    r(hx + 2, hy + 11, 2, 1, nuance(peau, 0.85)); // joues
    r(hx + 12, hy + 11, 2, 1, nuance(peau, 0.85));
    r(hx + 7, hy + 12, 2, 1, nuance(peau, 0.6)); // bouche
  } else if (vue === 'profil') {
    r(hx + 2, hy + 8, 2, 3, '#1a1420');
    r(hx - 1, hy + 9, 1, 2, peau); // nez
    r(hx + 2, hy + 12, 2, 1, nuance(peau, 0.6));
  }
  if (a.barbe && vue !== 'dos') {
    const bxB = vue === 'profil' ? hx : hx + 2;
    const bwB = vue === 'profil' ? 9 : 12;
    r(bxB, hy + 11, bwB, 5, cheveux);
    r(bxB + (vue === 'profil' ? 1 : 4), hy + 12, vue === 'profil' ? 3 : 4, 1, nuance(peau, 0.6));
  }

  // ---------- Cheveux ----------
  const c = cheveux;
  const cc = nuance(c, 1.25);
  const coiffure = a.coiffure ?? 'court';
  if (coiffure !== 'chauve') {
    if (vue === 'dos') {
      r(hx - 1, hy - 2, hw + 2, hh - 2, c);
      r(hx, hy - 2, 6, 2, cc);
    } else if (vue === 'profil') {
      r(hx - 1, hy - 2, hw + 2, 5, c);
      r(hx + 6, hy + 3, hw - 5, 8, c);
      r(hx + 1, hy - 2, 6, 1, cc);
    } else {
      r(hx - 1, hy - 2, hw + 2, 5, c);
      r(hx - 1, hy + 3, 2, 5, c);
      r(hx + hw - 1, hy + 3, 2, 5, c);
      r(hx + 2, hy - 2, 6, 1, cc);
      r(hx + 3, hy + 3, 4, 1, c); // mèche
    }
    if (coiffure === 'herisse') {
      for (let i = 0; i < 5; i++) r(hx + i * 3 + 1, hy - 4 - (i % 2), 2, 3, c);
    }
    if (coiffure === 'long') {
      if (vue === 'dos') r(hx - 1, hy + hh - 4, hw + 2, 9, c);
      else if (vue === 'profil') r(hx + 9, hy + 6, 8, 12, c);
      else {
        r(hx - 2, hy + 3, 3, 15, c);
        r(hx + hw - 1, hy + 3, 3, 15, c);
      }
    }
    if (coiffure === 'queue') {
      if (vue === 'dos') r(hx + 6, hy + hh - 3, 4, 10, c);
      else if (vue === 'profil') r(hx + hw, hy + 3, 4, 10, c);
    }
    if (coiffure === 'chignon') {
      const cx = vue === 'profil' ? hx + 11 : hx + 5;
      r(cx, hy - 6, 6, 5, c);
      r(cx + 1, hy - 6, 2, 1, cc);
    }
  } else if (vue !== 'face') {
    r(hx + (vue === 'dos' ? 0 : 9), hy + 4, vue === 'dos' ? hw : 7, 4, a.barbe ? cheveux : nuance(peau, 0.9));
  }

  // ---------- Chapeau ----------
  const ch = a.couleurChapeau ?? '#7a4e2c';
  if (a.chapeau === 'casquette') {
    r(hx - 1, hy - 3, hw + 2, 5, ch);
    r(hx, hy - 3, 5, 1, nuance(ch, 1.2));
    if (vue === 'face') r(hx + 1, hy + 2, hw - 2, 2, nuance(ch, 0.75));
    if (vue === 'profil') r(hx - 4, hy + 2, 6, 2, nuance(ch, 0.75));
  } else if (a.chapeau === 'bonnet') {
    r(hx - 1, hy - 4, hw + 2, 6, ch);
    r(hx - 1, hy + 1, hw + 2, 2, nuance(ch, 1.25));
    r(hx + 6, hy - 6, 4, 2, nuance(ch, 1.25));
  } else if (a.chapeau === 'chapeau') {
    r(hx - 4, hy + 1, hw + 8, 2, ch);
    r(hx + 1, hy - 5, hw - 2, 7, ch);
    r(hx + 1, hy - 1, hw - 2, 2, a.accessoire ?? nuance(ch, 0.6));
  } else if (a.chapeau === 'foulard') {
    r(hx - 1, hy - 3, hw + 2, 6, ch);
    r(hx + 1, hy - 3, 4, 1, nuance(ch, 1.25));
    if (vue === 'dos') r(hx + 5, hy + 3, 6, 4, ch);
  }
}

/** Ajoute un contour sombre d'un pixel autour de tout ce qui est dessiné dans la toile. */
function contourner(ctx, largeur, hauteur) {
  const img = ctx.getImageData(0, 0, largeur, hauteur);
  const d = img.data;
  const plein = (x, y) => x >= 0 && y >= 0 && x < largeur && y < hauteur && d[(y * largeur + x) * 4 + 3] > 0;
  const aContourner = [];
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      if (plein(x, y)) continue;
      if (plein(x - 1, y) || plein(x + 1, y) || plein(x, y - 1) || plein(x, y + 1)) aContourner.push((y * largeur + x) * 4);
    }
  }
  for (const i of aContourner) {
    d[i] = CONTOUR[0];
    d[i + 1] = CONTOUR[1];
    d[i + 2] = CONTOUR[2];
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/** Feuille d'exploration complète d'un habitant (canvas 256 × 256). */
export function feuilleHabitant(apparence) {
  const taille = TAILLES_CASE.normal;
  const { colonnes, lignes } = FEUILLE_EXPLORATION;
  const toile = document.createElement('canvas');
  toile.width = taille * colonnes;
  toile.height = taille * lignes.length;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  lignes.forEach((direction, ligne) => {
    for (let image = 0; image < colonnes; image++) {
      const vue = direction === 'bas' ? 'face' : direction === 'haut' ? 'dos' : 'profil';
      const ox = image * taille;
      const oy = ligne * taille;
      if (direction === 'droite') {
        // Le profil droit est le miroir du profil gauche.
        ctx.save();
        ctx.translate(ox + taille, oy);
        ctx.scale(-1, 1);
        dessiner(ctx, 0, 0, apparence, vue, image);
        ctx.restore();
      } else {
        dessiner(ctx, ox, oy, apparence, vue, image);
      }
    }
  });
  contourner(ctx, toile.width, toile.height);
  return toile;
}
