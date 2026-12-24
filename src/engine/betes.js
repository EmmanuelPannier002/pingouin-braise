/**
 * Bêtes dessinées en code (mini-yéti, tigre à dents de sabre, ours blanc, grand yéti, poisson volant), en attendant de vraies feuilles.
 * Même découpage que les sprites (formatSprites.js), ligne « affaibli » comprise, regard vers la GAUCHE.
 *
 * Une bête est une liste de volumes (ellipses, griffes) posés du fond vers l'avant. Chaque pixel prend
 * une couleur de la palette selon l'orientation du volume : lumière d'en haut à gauche, contour sombre.
 * Dans les données d'un ennemi : "bete": "mini_yeti" | "tigre_sabre" | "ours_blanc" | "grand_yeti" | "taureau" | "poisson_volant".
 */
import { FEUILLE_COMBAT, FEUILLE_EXPLORATION, LIGNE_AFFAIBLI, TAILLES_CASE } from './formatSprites.js';

const CONTOUR = [26, 20, 32];
const rvb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Palettes, du plus sombre au plus clair. */
const P = Object.fromEntries(
  Object.entries({
    neige: ['#4f6286', '#7f97b8', '#b3c7dc', '#dde9f3', '#ffffff'],
    ombreNeige: ['#3d4d70', '#62799c', '#8da5c2', '#b3c7dc', '#cddcea'],
    ours: ['#6b6470', '#a0968f', '#cfc5b4', '#ece4d3', '#fffaf0'],
    ombreOurs: ['#544e5c', '#7f7678', '#a89d94', '#c8bdac', '#dcd2c0'],
    fauve: ['#5a3a2c', '#94683f', '#c99a5e', '#e8c78e', '#fbe8c0'],
    ombreFauve: ['#452c26', '#6f4c33', '#997047', '#bd9160', '#d6b07c'],
    peau: ['#2c3650', '#435274', '#5f7397', '#8298b8', '#a4b8d0'],
    givre: ['#22507a', '#3279a6', '#4fa9cf', '#8bd8ee', '#d8f8ff'],
    violet: ['#33284f', '#4d3d74', '#6b579a', '#8d79bb', '#b3a2d6'],
    corne: ['#6e5a48', '#9c8468', '#cbb693', '#ece0c2', '#fffbea'],
    cuivre: ['#5a2c22', '#96492e', '#cb7440', '#eba668', '#ffdca6'],
    sarcelle: ['#16343c', '#215059', '#33747a', '#55a09c', '#8fcfc2'],
    acier: ['#39424f', '#5c6a7a', '#8b9bab', '#c0ccd8', '#f4f9ff'],
    ecailles: ['#17325c', '#2a5f9c', '#4490cc', '#7cc4ea', '#d4f2ff'],
    ventre: ['#6f8fa8', '#a9c6d4', '#d4e6ea', '#f0f8f6', '#ffffff'],
    nageoire: ['#1f5a78', '#3492ae', '#5cc3d2', '#9fe8e6', '#ecfffb'],
    cuir: ['#3c2418', '#5e3a24', '#855434', '#a8744a', '#c69a6a'],
  }).map(([nom, c]) => [nom, c.map(rvb)]),
);

/** Petite toile où l'on pose des volumes ; `u` : pixels par unité de dessin. */
function atelier(taille) {
  const couleur = new Array(taille * taille).fill(null);
  const poser = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < taille && y < taille) couleur[y * taille + x] = c;
  };
  return {
    couleur,
    /** Ellipse en volume. angle en radians ; poils : bord irrégulier. */
    boule(cx, cy, rx, ry, palette, { angle = 0, poils = 0, rayures = null } = {}) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const m = Math.max(rx, ry) + 3;
      for (let y = Math.floor(cy - m); y <= cy + m; y++) {
        for (let x = Math.floor(cx - m); x <= cx + m; x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const u = (dx * c + dy * s) / rx;
          const v = (-dx * s + dy * c) / ry;
          const a = Math.atan2(v, u);
          const bord = 1 + (poils ? (Math.sin(a * 13 + rx) + Math.sin(a * 7 + cy * 0.2)) * poils : 0);
          const d = Math.hypot(u, v) / bord;
          if (d > 1) continue;
          if (d > 1 - 1.15 / Math.min(rx, ry)) {
            poser(x, y, palette[0]);
            continue;
          }
          // Normale de l'ellipse, dans le repère de l'écran.
          const nx = (u * c) / 1 - v * s;
          const ny = u * s + v * c;
          const trame = (x + y) % 2 ? 0.22 : -0.22;
          let ton = 2.55 - nx * 1.05 - ny * 1.55 + trame;
          if (poils && (x * 5 + y * 3) % 11 === 0) ton -= 0.8;
          if (rayures && rayures(x, y, u, v)) ton -= 1.9;
          poser(x, y, palette[Math.max(1, Math.min(4, Math.round(ton)))]);
        }
      }
    },
    /** Pointe (croc, corne, griffe) : de (x1, y1), large de `l`, à la pointe (x2, y2). */
    pointe(x1, y1, x2, y2, l, palette = P.corne) {
      const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2);
      const disque = (marge, choisir) => {
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          const r = (l / 2) * (1 - t) + 0.45 + marge;
          const cx = x1 + (x2 - x1) * t;
          const cy = y1 + (y2 - y1) * t;
          for (let y = Math.floor(cy - r); y <= cy + r; y++)
            for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) poser(x, y, choisir(x + 0.5 - cx));
        }
      };
      disque(0.9, () => CONTOUR);
      disque(0, (dx) => palette[dx < 0 ? 4 : 3]);
    },
    /** Petits aplats (yeux, truffe, gueule). */
    plat(x, y, l, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) poser(Math.round(x) + i, Math.round(y) + j, c);
    },
    /** Contour sombre d'un pixel autour de toute la bête, puis copie dans la feuille. */
    rendre(ctx, ox, oy) {
      const img = ctx.createImageData(taille, taille);
      for (let y = 0; y < taille; y++) {
        for (let x = 0; x < taille; x++) {
          let c = couleur[y * taille + x];
          if (!c) {
            const voisin = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => {
              const [a, b] = [x + i, y + j];
              return a >= 0 && b >= 0 && a < taille && b < taille && couleur[b * taille + a];
            });
            if (!voisin) continue;
            c = CONTOUR;
          }
          img.data.set([...c, 255], (y * taille + x) * 4);
        }
      }
      ctx.putImageData(img, ox, oy);
    },
  };
}

const NOIR = CONTOUR;
const ROUGE = rvb('#c8404a');
const BLANC = rvb('#ffffff');

/** Ce que chaque pose change : élan (vers la gauche), hauteur, pattes, gueule ouverte. */
function mouvement(pose, i) {
  const m = { dx: 0, dy: 0, bras: 0, gueule: false, pas: 0, bas: 0, yeux: true };
  if (pose === 'attente') m.dy = i % 2 ? -1 : 0;
  if (pose === 'attaque') Object.assign(m, { dx: [2, -4, -6, -2][i], bras: [-0.5, 1, 1, 0.3][i], gueule: i === 1 || i === 2 });
  if (pose === 'magie') Object.assign(m, { bras: [-0.4, -1, -1, 0][i], gueule: i > 0, dy: [0, -1, -2, 0][i] });
  if (pose === 'degats') Object.assign(m, { dx: [4, 5, 3, 1][i], dy: [0, 1, 0, 0][i], yeux: i > 1 });
  if (pose === 'affaibli') Object.assign(m, { bas: 1, dy: i % 2 ? -1 : 0, yeux: i % 4 !== 3 });
  if (pose === 'marche') Object.assign(m, { pas: [0, 1, 0, -1][i], dy: i % 2 ? -1 : 0 });
  return m;
}

/**
 * Yéti (mini ou grand), debout, de profil. `k` : échelle ; le grand a des cornes de glace, une crinière
 * sombre et des bras énormes ; le mini est tout rond, avec une houppe.
 */
function yeti(a, pose, i, k, grand) {
  const m = mouvement(pose, i);
  const sol = 60 * k;
  if (pose === 'ko' && i >= 2) {
    const y = sol - 9 * k;
    a.boule(42 * k, y, 17 * k, 9 * k, P.neige, { poils: 0.05 });
    a.boule(54 * k, y + 5 * k, 7 * k, 4 * k, P.ombreNeige);
    a.boule(22 * k, y + 1 * k, 10 * k, 8.5 * k, grand ? P.violet : P.neige, { poils: 0.06 });
    a.boule(18 * k, y + 2 * k, 6 * k, 5 * k, P.peau);
    a.plat(15 * k, y + 1 * k, 3 * k, k, NOIR);
    return;
  }
  if (pose === 'ko') Object.assign(m, { dx: 3 + i * 2, bas: i, yeux: false });
  const X = (v) => (v + m.dx) * k;
  const b = m.bas * 8; // accroupi : tout descend, les jambes se tassent
  const Y = (v) => (v + m.dy + b) * k;
  const penche = m.bas * -3;
  const poils = { poils: 0.05 };
  // Bras du fond, jambes.
  a.boule(X(42 + penche), Y(38 - m.bras * 3), 5 * k, 11 * k, P.ombreNeige, { angle: -0.5, ...poils });
  a.boule(X(39 - m.pas * 3), sol - (6 - b * 0.2) * k, 6 * k, (7 - b * 0.2) * k, P.ombreNeige, poils);
  a.boule(X(27 + m.pas * 3), sol - (6 - b * 0.2) * k, 6 * k, (7 - b * 0.2) * k, P.neige, poils);
  a.boule(X(25 + m.pas * 3), sol - 2 * k, 6 * k, 2.6 * k, P.peau);
  a.boule(X(38 - m.pas * 3), sol - 2 * k, 5 * k, 2.4 * k, P.peau);
  // Corps et ventre.
  a.boule(X(34 + penche), Y(39), (grand ? 14.5 : 14) * k, (grand ? 14 : 13) * k, P.neige, poils);
  a.boule(X(27 + penche), Y(42), 7 * k, 8.5 * k, grand ? P.ombreNeige : P.neige);
  if (grand) {
    a.boule(X(38 + penche), Y(28), 12 * k, 10 * k, P.violet, { poils: 0.09, angle: 0.3 });
    // Ceinture de cuir.
    for (let x = 22; x < 48; x += 2) a.boule(X(x + penche), Y(50 - Math.abs(x - 34) * 0.12), 2.2 * k, 1.8 * k, P.cuir);
  }
  // Tête.
  const tx = 25 + penche * 1.6;
  const ty = grand ? 21 : 22;
  a.boule(X(tx + 2), Y(ty), (grand ? 10 : 12) * k, (grand ? 9.5 : 11) * k, grand ? P.violet : P.neige, { poils: 0.07 });
  a.boule(X(tx - 3), Y(ty + 2), (grand ? 7 : 7.5) * k, (grand ? 6.5 : 7) * k, P.peau);
  if (grand) {
    a.pointe(X(tx + 1), Y(ty - 8), X(tx - 8), Y(ty - 17), 4 * k, P.givre);
    a.pointe(X(tx + 7), Y(ty - 7), X(tx + 10), Y(ty - 18), 4 * k, P.givre);
  } else {
    a.pointe(X(tx + 1), Y(ty - 9), X(tx - 4), Y(ty - 16), 4 * k, P.neige);
    a.pointe(X(tx + 5), Y(ty - 9), X(tx + 6), Y(ty - 15), 4 * k, P.neige);
  }
  if (m.yeux) {
    const o = grand ? P.givre[4] : BLANC;
    for (const ex of [-7, -1]) {
      a.plat(X(tx + ex), Y(ty - 1), 2.4 * k, 2.6 * k, o);
      a.plat(X(tx + ex), Y(ty), 1.2 * k, 1.6 * k, NOIR);
    }
    if (grand) a.plat(X(tx - 8), Y(ty - 2.4), 9 * k, 1.4 * k, NOIR);
  } else for (const ex of [-7, -1]) a.plat(X(tx + ex), Y(ty + 0.5), 2.6 * k, k, NOIR);
  a.plat(X(tx - 7), Y(ty + 4), 6.5 * k, (m.gueule ? 4 : 1) * k, NOIR);
  if (m.gueule) a.plat(X(tx - 5.5), Y(ty + 6.5), 3.5 * k, 1.5 * k, ROUGE);
  // Crocs : vers le haut sur la lèvre du grand yéti, vers le bas chez le mini.
  for (const cx of [-6.5, -2]) a.pointe(X(tx + cx), Y(ty + (grand ? 5.6 : 5)), X(tx + cx), Y(ty + (grand ? 3.4 : 7.4)), 1.4 * k);
  // Bras de devant : le long du corps, levé (magie) ou lancé en avant (attaque).
  const r = (grand ? 6.4 : 5) * k;
  const epaule = [32 + penche, 32];
  const main = m.bras > 0.5 ? [15, 36] : m.bras < -0.7 ? [19, 15] : m.bras < 0 ? [40, 20] : [grand ? 19 : 22, 50 - b * 0.4];
  const L = Math.hypot(main[0] - epaule[0], main[1] - epaule[1]);
  const an = Math.atan2(main[1] - epaule[1], main[0] - epaule[0]);
  a.boule(X((epaule[0] + main[0]) / 2), Y((epaule[1] + main[1]) / 2), (L / 2 + 3) * k, r, P.neige, { angle: an, ...poils });
  a.boule(X(main[0]), Y(main[1]), r * 0.95, r * 0.9, P.peau);
  for (const e of [-0.6, 0, 0.6]) a.pointe(X(main[0]) + Math.cos(an + e) * r * 0.7, Y(main[1]) + Math.sin(an + e) * r * 0.7, X(main[0]) + Math.cos(an + e) * r * 1.5, Y(main[1]) + Math.sin(an + e) * r * 1.5, 1.6 * k);
  if (m.bras < -0.7) {
    a.boule(X(main[0] - 1), Y(main[1] - 5), (3 + i) * k, (3 + i) * k, P.givre);
  }
}

/** Fauve ou ours, à quatre pattes, de profil. */
function quadrupede(a, pose, i, k, ours) {
  const m = mouvement(pose, i);
  const [clair, sombre] = ours ? [P.ours, P.ombreOurs] : [P.fauve, P.ombreFauve];
  const sol = 60 * k;
  const poils = { poils: ours ? 0.045 : 0.02 };
  const rayures = ours ? null : (x, y, u) => Math.abs(u) < 0.85 && (x + Math.round(Math.sin(y / k / 2) * 1.5 * k)) % Math.round(7 * k) < 1.6 * k && y < 44 * k;
  if (pose === 'ko' && i >= 2) {
    const y = sol - (ours ? 9 : 7) * k;
    for (const x of [30, 48]) a.boule(x * k, sol - 3 * k, 8 * k, 2.6 * k, sombre);
    a.boule(38 * k, y, 18 * k, (ours ? 9 : 7) * k, clair, { ...poils });
    a.boule(16 * k, y + 2 * k, (ours ? 9 : 8) * k, (ours ? 7 : 6) * k, clair, poils);
    a.boule(9 * k, y + 4 * k, 5 * k, 3.4 * k, clair);
    a.plat(5 * k, y + 2 * k, 2.4 * k, 2 * k, NOIR);
    a.plat(13 * k, y + 1 * k, 3 * k, k, NOIR);
    if (!ours) a.pointe(10 * k, y + 5 * k, 7 * k, y + 8 * k, 2 * k);
    return;
  }
  if (pose === 'ko') Object.assign(m, { dx: 3 + i, bas: i, yeux: false });
  const X = (v) => (v + m.dx) * k;
  const b = m.bas * (ours ? 7 : 6);
  const Y = (v) => (v + m.dy + b) * k;
  const cabre = pose === 'attaque' && (i === 1 || i === 2) ? 1 : pose === 'magie' && i > 0 ? 0.8 : 0;
  const e = ours ? 5.4 : 3.8; // épaisseur des pattes
  const patte = (x, dec, pal, leve = 0) => {
    const haut = (ours ? 44 : 42) + b;
    const bas = 59 - leve;
    a.boule(X(x + dec * 0.5), ((haut + bas) / 2) * k, e * k, ((bas - haut) / 2 + 3) * k, pal, { angle: dec * 0.05 });
    a.boule(X(x + dec - 1.5), (bas - 1.2) * k, (e + 1) * k, 2.6 * k, pal);
    for (const g of [-3, -0.6]) a.pointe(X(x + dec - 2 + g), (bas - 1) * k, X(x + dec - 4 + g), (bas + 0.4) * k, 1.2 * k);
  };
  // Queue.
  if (ours) a.boule(X(57), Y(36), 3 * k, 3 * k, sombre);
  else
    for (let t = 0; t <= 1; t += 0.07) {
      const onde = Math.sin(i * 1.57 + t * 2) * 2 * t;
      a.boule(X(52 + t * 8), Y(36 - t * 17 + t * t * 5 + onde), (2.5 - t * 0.6) * k, (2.5 - t * 0.6) * k, t > 0.8 ? P.cuir : clair);
    }
  patte(48, m.pas * -4, sombre);
  patte(28, m.pas * 4, sombre, cabre * 4);
  // Corps : croupe, dos, poitrail (un garrot haut pour l'ours).
  const h = ours ? 11.5 : 8;
  a.boule(X(46), Y(39), (ours ? 12 : 10) * k, (h + 0.5) * k, clair, { ...poils, rayures });
  a.boule(X(37), Y(38 - cabre * 2), (ours ? 16 : 15) * k, h * k, clair, { ...poils, rayures, angle: cabre * 0.18 });
  a.boule(X(28), Y(37 - cabre * 4), (ours ? 12 : 9.5) * k, (h + (ours ? 2 : 1.5)) * k, clair, { ...poils, rayures });
  patte(50, m.pas * 4, clair);
  if (cabre) {
    // Patte avant lancée, griffes dehors.
    a.boule(X(18), Y(42 - cabre * 3), 10 * k, (e - 0.3) * k, clair, { angle: -0.15 });
    a.boule(X(12), Y(41 - cabre * 2), (e + 0.6) * k, (e + 0.2) * k, clair);
    for (const g of [-3, 0, 3]) a.pointe(X(9.5), Y(41 - cabre * 2 + g), X(5.5), Y(43 - cabre * 2 + g * 1.2), 2 * k);
  } else patte(25, m.pas * -4, clair);
  // Tête, un peu basse quand la bête est affaiblie.
  const tx = 17 - cabre * 1;
  const ty = (ours ? 29 : 29) - cabre * 6 + m.bas * 4;
  a.boule(X(tx + 6), Y(ty - (ours ? 8 : 8)), 3.4 * k, 3.6 * k, sombre);
  a.boule(X(tx + 1), Y(ty), (ours ? 9.5 : 8.5) * k, (ours ? 8.5 : 8) * k, clair, poils);
  a.boule(X(tx + 2), Y(ty - (ours ? 8 : 7.6)), 3 * k, 3.4 * k, clair);
  if (m.gueule) {
    a.boule(X(tx - 6), Y(ty + 7), 5 * k, 2.8 * k, sombre);
    a.plat(X(tx - 10), Y(ty + 4), 8 * k, 3 * k, ROUGE);
  }
  a.boule(X(tx - 7), Y(ty + 2.5), (ours ? 6 : 5.4) * k, (ours ? 4.2 : 4) * k, clair);
  a.plat(X(tx - 13), Y(ty), 3 * k, 2.6 * k, NOIR);
  a.plat(X(tx - 11), Y(ty + 4.6), 7 * k, Math.max(1, 0.8 * k), NOIR);
  if (m.yeux) {
    a.plat(X(tx - 3.5), Y(ty - 2.5), 2.6 * k, 2.4 * k, ours ? NOIR : P.givre[3]);
    a.plat(X(tx - 3.5), Y(ty - 2.5), 1.2 * k, 1.8 * k, ours ? P.givre[4] : NOIR);
    a.plat(X(tx - 5), Y(ty - 3.8), 5 * k, k, NOIR);
  } else a.plat(X(tx - 4), Y(ty - 1), 3.4 * k, k, NOIR);
  if (ours) {
    // Une cicatrice de givre sur l'épaule, et des crocs courts.
    a.pointe(X(tx - 9), Y(ty + 5), X(tx - 9), Y(ty + 8), 1.8 * k);
    for (const c of [0, 3, 6]) a.pointe(X(25 + c), Y(30 - cabre * 4), X(27 + c), Y(37 - cabre * 4), 1.4 * k, P.givre);
  } else {
    // Les dents de sabre.
    a.pointe(X(tx - 4.5), Y(ty + 5), X(tx - 3), Y(ty + 14), 2.8 * k);
    a.pointe(X(tx - 9), Y(ty + 5), X(tx - 8), Y(ty + 15), 3 * k);
  }
}

/** L'esprit taureau : un colosse sarcelle aux cornes de cuivre, tablier de forgeron, une hache à double lame. */
function taureau(a, pose, i, k) {
  const m = mouvement(pose, i);
  const sol = 60 * k;
  if (pose === 'ko') Object.assign(m, { dx: 2 + i, bas: Math.min(1, i * 0.5), yeux: false });
  const X = (v) => (v + m.dx) * k;
  const b = m.bas * 8;
  const Y = (v) => (v + m.dy + b) * k;
  const sabot = (x, pal) => {
    a.boule(X(x), sol - (8 - b * 0.3) * k, 5 * k, (8 - b * 0.4) * k, pal);
    a.boule(X(x - 1), sol - 2 * k, 5 * k, 2.4 * k, P.corne);
  };
  // Queue, bras du fond, jambes.
  for (let t = 0; t <= 1; t += 0.1) a.boule(X(46 + t * 8), Y(42 + t * 6 + Math.sin(i + t * 3) * 2), 1.5 * k, 1.5 * k, t > 0.8 ? P.cuivre : P.sarcelle);
  sabot(40, P.sarcelle);
  a.boule(X(44), Y(34), 4.6 * k, 10 * k, P.sarcelle, { angle: -0.35 });
  sabot(28, P.sarcelle);
  // Torse large, taille fine, tablier.
  a.boule(X(34), Y(43), 9.5 * k, 8 * k, P.sarcelle);
  a.boule(X(34), Y(31), 14 * k, 10.5 * k, P.sarcelle);
  a.boule(X(30), Y(45), 8 * k, 9 * k, P.cuir);
  a.pointe(X(26), Y(38), X(38), Y(24), 2.4 * k, P.cuir);
  // Une étoile de cuivre sur l'épaule : la marque de sa clé.
  for (let r = 0; r < 5; r++) {
    const an = (r / 5) * Math.PI * 2 - Math.PI / 2;
    a.pointe(X(40), Y(27), X(40) + Math.cos(an) * 3.6 * k, Y(27) + Math.sin(an) * 3.6 * k, 1.8 * k, P.cuivre);
  }
  // Tête : mufle, anneau, cornes en avant.
  a.pointe(X(29), Y(15), X(37), Y(5), 4 * k, P.cuivre);
  a.boule(X(33), Y(18), 3.4 * k, 2.4 * k, P.sarcelle, { angle: 0.4 });
  a.boule(X(25), Y(18), 7.5 * k, 7 * k, P.sarcelle);
  a.boule(X(27), Y(12), 5 * k, 3.4 * k, P.cuivre, { poils: 0.12 });
  a.boule(X(19), Y(21), 5 * k, 4 * k, P.cuir);
  a.pointe(X(23), Y(13), X(14), Y(5), 4 * k, P.cuivre);
  a.plat(X(15.5), Y(20), 1.6 * k, 1.4 * k, NOIR);
  a.plat(X(15), Y(23.4), 5 * k, (m.gueule ? 2.4 : 0.9) * k, NOIR);
  a.boule(X(15.4), Y(23.6), 1.5 * k, 1.7 * k, P.cuivre);
  if (m.yeux) {
    a.plat(X(20), Y(15.4), 2.8 * k, 2.2 * k, P.cuivre[4]);
    a.plat(X(20), Y(15.8), 1.2 * k, 1.6 * k, NOIR);
    a.plat(X(19), Y(14.2), 4.6 * k, k, NOIR);
  } else a.plat(X(19.6), Y(16.4), 3.4 * k, k, NOIR);
  // La hache : portée devant lui, levée (magie, élan) ou abattue (attaque).
  const [main, bout] = m.bras > 0.5 ? [[17, 38], [7, 46]] : m.bras < 0 ? [[27, 12], [35, 7]] : [[17, 42], [10, 24]];
  const an = Math.atan2(bout[1] - main[1], bout[0] - main[0]);
  const [cx, cy] = [Math.cos(an), Math.sin(an)];
  for (let t = -12; t <= 18; t += 0.7) a.boule(X(main[0] + cx * t), Y(main[1] + cy * t), 1.4 * k, 1.4 * k, P.cuir);
  const tete = [main[0] + cx * 14, main[1] + cy * 14];
  for (const s of [-1, 1]) a.boule(X(tete[0] - cy * 5.4 * s), Y(tete[1] + cx * 5.4 * s), 7.4 * k, 5.2 * k, P.acier, { angle: an });
  a.boule(X(tete[0]), Y(tete[1]), 2.2 * k, 2.2 * k, P.cuivre);
  // Bras de devant, jusqu'au manche.
  const L = Math.hypot(main[0] - 30, main[1] - 30);
  a.boule(X((30 + main[0]) / 2), Y((30 + main[1]) / 2), (L / 2 + 3) * k, 4.8 * k, P.sarcelle, { angle: Math.atan2(main[1] - 30, main[0] - 30) });
  a.boule(X(main[0]), Y(main[1]), 3.8 * k, 3.4 * k, P.sarcelle);
}

/**
 * Poisson volant : un poisson dodu qui plane à hauteur de poitrine, porté par deux grandes nageoires en ailes.
 * Il bat des ailes au repos, les replie pour piquer, tombe sur le flanc quand il est vaincu.
 */
function poissonVolant(a, pose, i, k) {
  const m = mouvement(pose, i);
  const etale = pose === 'ko' && i >= 2;
  if (pose === 'ko' && !etale) Object.assign(m, { dx: 2 + i, yeux: false });
  // Hauteur du corps : en vol, plus bas quand il faiblit, au sol quand il est vaincu.
  const cy = etale ? 53 : pose === 'ko' ? 36 + i * 9 : pose === 'affaibli' ? 45 : 31;
  // Il pique du nez pendant l'attaque, se cabre pour s'envoler.
  const pique = etale ? 0 : { attaque: [0.15, -0.35, -0.45, -0.15][i], magie: [0.1, 0.3, 0.4, 0.3][i], degats: 0.3, affaibli: -0.12, ko: -0.5 }[pose] ?? 0;
  const [c, s] = [Math.cos(pique), Math.sin(pique)];
  const X = (x, y) => (32 + m.dx + x * c - y * s) * k;
  const Y = (x, y) => (cy + m.dy + x * s + y * c) * k;
  const boule = (x, y, rx, ry, palette, o = {}) => a.boule(X(x, y), Y(x, y), rx * k, ry * k, palette, { ...o, angle: (o.angle ?? 0) + pique });
  /** Une nageoire en éventail : des rayons du pied vers des pointes, la membrane entre eux. */
  const eventail = (px, py, longueur, de, vers, palette) => {
    const n = Math.round(longueur * 1.3);
    for (let r = 0; r <= n; r++) {
      const t = r / n;
      const an = de + (vers - de) * t;
      const l = longueur * (0.72 + 0.28 * Math.sin(t * Math.PI)) * (r % 4 === 0 ? 1.08 : 0.96);
      for (let d = 1; d <= l; d += 0.8) {
        const [x, y] = [px + Math.cos(an) * d, py + Math.sin(an) * d];
        const ton = r % 4 === 0 ? 1 : d > l - 2.2 ? 4 : d > l * 0.55 ? 3 : 2;
        a.plat(X(x, y), Y(x, y), Math.max(1, 1.3 * k), Math.max(1, 1.3 * k), palette[ton]);
      }
    }
  };
  // Battement : ailes hautes, à plat, basses.
  const bat = { attente: [-0.5, 0.1, 0.6, 0.1][i], affaibli: [0.75, 0.9, 0.75, 0.6][i], attaque: [-0.7, 0.35, 0.45, 0][i], magie: [0.6, -0.8, -0.5, -0.9][i], degats: 0.9, marche: [-0.5, 0.1, 0.6, 0.1][i], ko: 0.9 }[pose];
  const queue = Math.sin(i * 1.57) * 0.18;
  if (!etale) eventail(1, -5, 17, -1.25 + bat * 0.8, -0.35 + bat * 0.8, P.ecailles); // l'aile du fond
  eventail(13, 0, 12, -1.05 + queue, -0.15 + queue, P.nageoire);
  eventail(13, 0, 10, 0.2 + queue, 0.95 + queue, P.nageoire);
  eventail(2, -6, 8, -1.9, -0.7, P.nageoire); // la crête du dos
  boule(12, 0, 6, 3.6, P.ecailles);
  boule(1, 0, 14.5, etale ? 7.5 : 9, P.ecailles, { rayures: (x, y) => (x + (Math.floor(y / (3 * k)) % 2) * 2 * k) % Math.round(4 * k) < k && y % Math.round(3 * k) < k });
  boule(-2, 4.4, 10.5, 4.3, P.ventre);
  boule(-9, -1, 6.8, 6.6, P.ecailles);
  // Museau, joue, gueule.
  boule(-14, 1.8, 3.6, 3, P.ventre);
  a.plat(X(-17.5, 2.2), Y(-17.5, 2.2), 5.5 * k, (m.gueule ? 3 : 1) * k, NOIR);
  if (m.gueule) a.plat(X(-16, 3.6), Y(-16, 3.6), 3 * k, 1.2 * k, ROUGE);
  // Un gros œil sous un sourcil fâché.
  const [ox, oy] = [X(-11.5, -4), Y(-11.5, -4)];
  if (m.yeux && !etale) {
    a.boule(ox, oy + k, 3.3 * k, 3.4 * k, P.ventre);
    a.plat(ox - 1.8 * k, oy, 2 * k, 2.4 * k, NOIR);
    a.plat(ox - 1.8 * k, oy, k, k, BLANC);
    a.plat(ox - 3 * k, oy - 2.8 * k, 6 * k, 1.4 * k, P.ecailles[0]);
  } else a.plat(ox - 2.4 * k, oy + k, 5 * k, 1.2 * k, NOIR);
  // L'aile de devant, par-dessus le corps ; à plat sur le sol quand il est vaincu.
  if (etale) eventail(0, 2, 13, -0.1, 0.45, P.nageoire);
  else eventail(-1, -1, 21, -1.15 + bat, -0.1 + bat, P.nageoire);
}

const DESSINS = {
  poisson_volant: poissonVolant,
  taureau,
  mini_yeti: (a, pose, i, k) => yeti(a, pose, i, k, false),
  grand_yeti: (a, pose, i, k) => yeti(a, pose, i, k, true),
  tigre_sabre: (a, pose, i, k) => quadrupede(a, pose, i, k, false),
  ours_blanc: (a, pose, i, k) => quadrupede(a, pose, i, k, true),
};

function nouvelleFeuille(taille, lignes) {
  const toile = document.createElement('canvas');
  toile.width = taille * 4;
  toile.height = taille * lignes;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  return { toile, ctx };
}

/** Feuille de combat (6 lignes, la dernière est « affaibli »), tournée vers la gauche. */
export function feuilleCombatBete(def) {
  const taille = TAILLES_CASE[def.taille ?? 'normal'];
  const lignes = [...FEUILLE_COMBAT.lignes, LIGNE_AFFAIBLI];
  const { toile, ctx } = nouvelleFeuille(taille, lignes.length);
  lignes.forEach((pose, j) => {
    for (let i = 0; i < FEUILLE_COMBAT.colonnes; i++) {
      const a = atelier(taille);
      DESSINS[def.bete](a, pose, i, taille / 64);
      a.rendre(ctx, i * taille, j * taille);
    }
  });
  return toile;
}

/** Feuille d'exploration : la marche de profil (bas et gauche vers la gauche ; droite et haut en miroir). */
export function feuilleExplorationBete(def) {
  const taille = TAILLES_CASE.normal;
  const { toile, ctx } = nouvelleFeuille(taille, FEUILLE_EXPLORATION.lignes.length);
  const dessin = DESSINS[def.bete];
  for (let i = 0; i < FEUILLE_EXPLORATION.colonnes; i++) {
    const a = atelier(taille);
    dessin(a, 'marche', i, 1);
    a.rendre(ctx, i * taille, 0);
  }
  const marche = document.createElement('canvas');
  marche.width = toile.width;
  marche.height = taille;
  marche.getContext('2d').drawImage(toile, 0, 0);
  FEUILLE_EXPLORATION.lignes.forEach((ligne, j) => {
    const miroir = ligne === 'droite' || ligne === 'haut';
    for (let i = 0; j > 0 && i < FEUILLE_EXPLORATION.colonnes; i++) {
      ctx.save();
      ctx.translate(i * taille + (miroir ? taille : 0), j * taille);
      if (miroir) ctx.scale(-1, 1);
      ctx.drawImage(marche, i * taille, 0, taille, taille, 0, 0, taille, taille);
      ctx.restore();
    }
  });
  return toile;
}
