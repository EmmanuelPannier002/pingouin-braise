/**
 * La façade de la guilde en volume (demande d'Emmanuel : « ajoute du relief sur la façade, et fais bouger le drapeau »).
 * L'image `facade_guilde` reste la seule matière : on lui donne une carte de profondeurs (poutres, arche, appuis de
 * fenêtre et piliers en avant ; vitres et porte en retrait), et chaque marche entre deux profondeurs devient une vraie
 * tranche habillée des pixels du bord. La bannière et les lanternes sont retirées de l'image et refaites en vrai volume.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';

/** Taille de l'image, et unités par pixel (la façade mesure 13,5 × 9 unités). */
const L = 576;
const H = 384;
export const U = 13.5 / L;
/** Au-delà du mur, d'un côté ou de l'autre : le dos, qu'on ne voit jamais. */
const DOS = -0.35;

/** Profondeurs, en unités, par rapport au mur (0). */
const P = {
  socle: 0.1,
  tour: 0.1, // pierres autour des fenêtres
  lien: 0.15, // pièces de bois en biais
  poutre: 0.22,
  appui: 0.26,
  poteau: 0.28,
  noeud: 0.35,
  pilier: 0.36,
  arche: 0.36,
  chapiteau: 0.46,
  clef: 0.5,
  vitre: -0.2,
  porte: -0.3,
  ferrure: -0.23,
  heurtoir: -0.17,
};

/** Fenêtres : [centre x, haut du cintre, bas de la vitre]. */
const FENETRES = [
  ...[57, 113.5, 168.5, 408.5, 462.5, 518.5].flatMap((x) => [[x, 45, 95], [x, 156, 205.5]]),
  ...[55, 115, 461, 520].map((x) => [x, 276, 332]),
];
/** L'arche de la porte : centre, rayons de l'ouverture et des pierres. */
const ARCHE = { x: 288.5, y: 294, dedans: 67.5, dehors: 92 };
const LANTERNES = [183.7, 392.3];
/** La toile de la bannière dans l'image. */
const TOILE = { x1: 235, x2: 342, y1: 31, pointe: 203, epaule: 166 };

const dansToile = (x, y) => {
  if (x < TOILE.x1 || x > TOILE.x2 || y < TOILE.y1) return false;
  const milieu = (TOILE.x1 + TOILE.x2) / 2;
  return y < TOILE.pointe - (Math.abs(x - milieu) / (milieu - TOILE.x1)) * (TOILE.pointe - TOILE.epaule);
};

/**
 * Carte des profondeurs de la façade (L × H valeurs). `couleur(x, y)` → [r, v, b] : sert à suivre au pixel près le
 * contour des pièces de bois en biais et des ferrures. Logique pure : se teste dans Node.
 */
export function profondeursFacade(couleur) {
  const carte = new Float32Array(L * H);
  /** Donne la profondeur `p` aux pixels du rectangle qui passent le test. */
  const mettre = (x1, y1, x2, y2, p, test) => {
    for (let y = Math.max(0, Math.round(y1)); y < Math.min(H, Math.round(y2)); y++) {
      for (let x = Math.max(0, Math.round(x1)); x < Math.min(L, Math.round(x2)); x++) {
        if (!test || test(x + 0.5, y + 0.5)) carte[y * L + x] = p;
      }
    }
  };
  /** Rectangle au bord cassé : un pixel et demi de biseau, qui accroche la lumière. */
  const piece = (x1, y1, x2, y2, p) => {
    mettre(x1, y1, x2, y2, p - 0.04);
    mettre(x1 + 1, y1 + 1, x2 - 1, y2 - 1, p);
  };
  const estBois = (x, y) => {
    const [r, v] = couleur(Math.floor(x), Math.floor(y));
    return v < r * 0.63;
  };
  // Un pixel est du bois si la plupart de ses voisins en sont : pas de miettes.
  const bois = (x, y) => {
    let n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) n += estBois(x + i, y + j);
    return n >= 5;
  };

  piece(0, 355, L, H, P.socle);
  // Les liens en biais et les petites consoles, sous chaque poutre (au-dessus des fenêtres).
  for (const [y, bas] of [[18, 56], [130, 168], [239, 279]]) {
    for (const [x1, x2] of [[21, 203], [373, 554]]) {
      mettre(x1, y, x2, bas, P.lien, (x, yy) => bois(x, yy) && !FENETRES.some(([c, haut]) => Math.hypot(x - c, yy - haut - 16) < 24));
    }
  }
  for (const [c, haut, bas] of FENETRES) {
    const r = 15.7;
    const cintre = (rayon) => (x, y) => y > haut + r || Math.hypot(x - c, y - haut - r) < rayon;
    mettre(c - 23, haut - 9, c + 23, haut + 16, P.tour, cintre(24.5));
    mettre(c - 21, haut + 15, c + 21, bas, P.tour);
    piece(c - 5, haut - 9, c + 6, haut, P.tour + 0.07); // clef du cintre
    for (const s of [-1, 1]) piece(c + s * 19.5 - 4, haut + 8, c + s * 19.5 + 4, haut + 15, P.tour + 0.07);
    mettre(c - r, haut, c + r, bas, P.vitre, cintre(r));
    piece(c - 24, bas, c + 24, bas + 9, P.appui);
  }
  // Charpente : poutres, poteaux et leurs assemblages.
  for (const [y1, y2] of [[0, 18], [116, 131], [225, 240]]) piece(21, y1, 555, y2, P.poutre);
  mettre(219, 225, 358, 240, 0);
  for (const x of [202.5, 356.5]) {
    piece(x, 0, x + 17, 242, P.poteau);
    for (const y of [0, 111, 213]) piece(x - 1, y, x + 18, y + 20, P.noeud);
  }
  for (const x of [152, 408]) {
    piece(x, 225, x + 16, 356, P.poteau);
    piece(x - 0.5, 225, x + 16.5, 242, P.noeud);
    piece(x - 2, 355, x + 18, H, P.noeud);
  }
  // Piliers de pierre des deux bouts.
  for (const [x1, x2] of [[0, 21], [555, L]]) {
    piece(x1, 0, x2, H, P.pilier);
    for (const [y1, y2] of [[0, 19], [108, 138], [218, 248], [351, H]]) piece(x1, y1, x2, y2, P.chapiteau);
  }
  // La porte : au fond de son arche, avec ses ferrures et ses heurtoirs.
  const A = ARCHE;
  const rayon = (x, y) => Math.hypot(x - A.x, y - A.y);
  mettre(A.x - A.dehors, 200, A.x + A.dehors, 277, P.arche - 0.05, (x, y) => rayon(x, y) < A.dehors);
  mettre(A.x - A.dehors, 200, A.x + A.dehors, 277, P.arche, (x, y) => rayon(x, y) < A.dehors - 1.5);
  mettre(221, 226, 356, H, P.porte, (x, y) => y > A.y || rayon(x, y) < A.dedans);
  mettre(221, 250, 356, 372, P.ferrure, (x, y) => {
    if (y < A.y && rayon(x, y) > A.dedans - 1) return false;
    const [r, v, b] = couleur(Math.floor(x), Math.floor(y));
    return r < 95 && r - b < 26 && Math.abs(r - v) < 22;
  });
  mettre(262, 303, 315, 330, P.heurtoir, (x, y) => {
    const [r, v, b] = couleur(Math.floor(x), Math.floor(y));
    return r > 165 && v > r * 0.62 && b < v * 0.75;
  });
  for (const s of [-1, 1]) {
    const c = A.x + s * 78.5;
    piece(c - 11, 286, c + 11, 349, P.arche);
    piece(c - 13, 276, c + 13, 288, P.chapiteau);
    piece(c - 13, 347, c + 13, H, P.chapiteau);
  }
  mettre(271, 201, 306, 229, P.clef, (x, y) => Math.abs(x - A.x) < 17 - (y - 201) * 0.22);
  return carte;
}

/** Ce que la bannière et les lanternes cachaient dans l'image : du mur et de la poutre, repris juste à côté. */
function image(texture) {
  const toile = document.createElement('canvas');
  toile.width = L;
  toile.height = H;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  const src = texture.image;
  ctx.drawImage(src, 0, 0);
  // Seulement sous la toile (et son liseré) et sous la hampe : le reste du mur est déjà bon.
  ctx.save();
  ctx.beginPath();
  ctx.rect(220, 18, 137, 15);
  const milieu = (TOILE.x1 + TOILE.x2) / 2;
  for (const [i, [x, y]] of [[TOILE.x1 - 2, 28], [TOILE.x2 + 2, 28], [TOILE.x2 + 2, TOILE.epaule + 1], [milieu, TOILE.pointe + 3], [TOILE.x1 - 2, TOILE.epaule + 1]].entries()) ctx[i ? 'lineTo' : 'moveTo'](x, y);
  ctx.closePath();
  ctx.clip();
  const mur = (y1, y2) => {
    // Bandes de pierre prises entre le poteau et la bannière, retournées une fois sur deux.
    for (let x = 220, k = 0; x < 357; x += 14, k++) {
      const l = Math.min(14, 357 - x);
      ctx.save();
      ctx.translate(k % 2 ? x + l : x, 0);
      if (k % 2) ctx.scale(-1, 1);
      ctx.drawImage(src, 220.5, y1, 14, y2 - y1, 0, y1, l, y2 - y1);
      ctx.restore();
    }
  };
  mur(33, 116);
  ctx.drawImage(src, 220.5, 34, 14, 15, 220, 18, 137, 15);
  mur(131, 201);
  ctx.drawImage(src, 40, 116, 137, 15, 220, 116, 137, 15);
  ctx.restore();
  // Le haut de l'arche, que ces bandes ont recouvert.
  ctx.save();
  ctx.beginPath();
  ctx.arc(ARCHE.x, ARCHE.y, ARCHE.dehors, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(src, 0, 0);
  ctx.restore();
  for (const x of [169, 378]) {
    ctx.drawImage(src, x, 304, 29, 48, x, 256, 29, 48);
    ctx.drawImage(src, x, 336, 29, 16, x, 241, 29, 16);
  }
  return ctx;
}

/**
 * Les travées des ailes sont celles du centre, sans l'arche de la porte qui y dépasse au rez-de-chaussée :
 * du mur la remplace, dans l'image et dans la carte des profondeurs.
 */
function effacerArche(ctx, carte) {
  const pixels = ctx.getImageData(0, 0, L, H);
  for (let y = 242; y < H; y++) {
    // [premier pixel à remplacer, dernier, axe du miroir]
    for (const [a, b, axe] of [[194, 203, 193.5], [373, 383, 383.5]]) {
      for (let x = a; x <= b; x++) {
        const source = y * L + Math.round(2 * axe - x);
        carte[y * L + x] = carte[source];
        for (let c = 0; c < 3; c++) pixels.data[(y * L + x) * 4 + c] = pixels.data[source * 4 + c];
      }
    }
  }
  // Ni lanterne ici, ni son ombre peinte sur le mur : trois rangs de pierres propres, repris de plus bas.
  for (let y = 242; y < 316; y++) {
    for (const [a, b] of [[169, 203], [373, 407]]) {
      for (let x = a; x <= b; x++) {
        const source = (316 + ((y - 238) % 39)) * L + x;
        for (let c = 0; c < 3; c++) pixels.data[(y * L + x) * 4 + c] = pixels.data[source * 4 + c];
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

/** Ombres portées et arêtes éclairées, calculées d'après les profondeurs (lumière d'en haut à gauche, comme dans l'image). */
function eclairer(ctx, carte, avecToile) {
  const pixels = ctx.getImageData(0, 0, L, H);
  const d = pixels.data;
  const haut = (x, y) => {
    if (x < 0 || y < 0 || x >= L || y >= H) return DOS;
    return Math.max(carte[y * L + x], avecToile && dansToile(x, y) ? 0.5 : DOS);
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < L; x++) {
      const p = carte[y * L + x];
      let ombre = 0;
      for (const pente of [0.75, 1, 1.3]) {
        for (let k = 1; k < 26; k++) {
          if (haut(Math.round(x - k * 0.55), y - k) > p + k * U * pente + 0.015) {
            ombre += 1 / 3;
            break;
          }
        }
      }
      const i = (y * L + x) * 4;
      const allumee = p === P.vitre && d[i] > 200 && d[i + 2] < 120;
      let f = 1 - ombre * (allumee ? 0.12 : 0.44);
      if (carte[y * L + x] > haut(x, y - 1) + 0.03 || carte[y * L + x] > haut(x - 1, y) + 0.03) f *= 1.22;
      for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, d[i + c] * f);
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

/**
 * Le mur en volume : `morceaux` = [[x1, x2], …], des tranches de colonnes de l'image mises bout à bout.
 * Posé sur y = 0, centré en x, le nu du mur en z = 0. Logique pure (BufferGeometry sans rendu).
 */
export function geometrieRelief(carte, morceaux) {
  const colonnes = morceaux.flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => a + i));
  const l = colonnes.length;
  const p = (x, y) => (x < 0 || x >= l || y < 0 || y >= H ? DOS : carte[y * L + colonnes[x]]);
  const positions = [];
  const normales = [];
  const uvs = [];
  const teintes = [];
  const indices = [];
  const quad = (coins, normale, teinte, dehors = normale) => {
    const n = positions.length / 3;
    for (const [x, y, z, u, v] of coins) {
      positions.push((x - l / 2) * U, (H - y) * U, z);
      normales.push(...normale);
      uvs.push(u / L, 1 - v / H);
      teintes.push(teinte, teinte, teinte);
    }
    // Le bon sens de parcours, d'après la normale voulue.
    const [a, b, c] = coins.map(([x, y, z]) => new THREE.Vector3(x * U, -y * U, z));
    const sens = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...dehors)) > 0;
    indices.push(...(sens ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2]));
  };

  // Faces avant : des rectangles aussi grands que possible, de même profondeur et pris d'un seul tenant dans l'image.
  const fait = new Uint8Array(l * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < l; x++) {
      if (fait[y * l + x]) continue;
      const z = p(x, y);
      let x2 = x + 1;
      while (x2 < l && !fait[y * l + x2] && p(x2, y) === z && colonnes[x2] === colonnes[x2 - 1] + 1) x2++;
      let y2 = y + 1;
      suite: while (y2 < H) {
        for (let k = x; k < x2; k++) if (fait[y2 * l + k] || p(k, y2) !== z) break suite;
        y2++;
      }
      for (let j = y; j < y2; j++) fait.fill(1, j * l + x, j * l + x2);
      const [u1, u2] = [colonnes[x], colonnes[x2 - 1] + 1];
      quad([[x, y2, z, u1, y2], [x2, y2, z, u2, y2], [x2, y, z, u2, y], [x, y, z, u1, y]], [0, 0, 1], 1);
    }
  }

  /** Vers où tombe le bord d'une pièce, à quelques pixels près : une courbe ou un biais est éclairé d'un seul tenant, sans dents de scie. */
  const versLeVide = (x, y, z, secours) => {
    let [nx, ny] = [0, 0];
    for (let j = -4; j <= 4; j++) {
      for (let i = -4; i <= 4; i++) {
        if (i * i + j * j > 18 || p(x + i, y + j) > z - 0.045) continue;
        nx += i;
        ny -= j;
      }
    }
    const n = Math.hypot(nx, ny);
    return n < 4 ? secours : [nx / n, ny / n, 0];
  };

  // Tranches : de la pièce la plus avancée à sa voisine, avec les pixels pris juste à l'intérieur de la pièce.
  const PAS = 7;
  const tranche = (x, y, dx, dy, long) => {
    // (x, y) : premier pixel de la pièce en avant ; (dx, dy) : vers sa voisine ; long : longueur du bord.
    const z1 = p(x, y);
    const z2 = p(x + dx, y + dy);
    let dedans = PAS;
    while (dedans > 1 && p(x - dx * dedans, y - dy * dedans) < z1 - 0.05) dedans--;
    const bandes = Math.max(1, Math.round((z1 - z2) / U / PAS));
    const bx = dx > 0 ? x + 1 : x;
    const by = dy > 0 ? y + 1 : y;
    const m = Math.floor(long / 2);
    const normale = versLeVide(x + (dx ? 0 : m), y + (dx ? m : 0), z1, [dx, -dy, 0]);
    const teinte = 0.86 - normale[0] * 0.16 + normale[1] * 0.26;
    const c = colonnes[x];
    for (let k = 0; k < bandes; k++) {
      const [za, zb] = [z1 + ((z2 - z1) * k) / bandes, z1 + ((z2 - z1) * (k + 1)) / bandes];
      const [da, db] = k % 2 ? [dedans, 0] : [0, dedans];
      const point = (t, z, d) =>
        dx
          ? [bx, y + t, z, c + 0.5 - dx * (d + 0.5), y + t]
          : [x + t, by, z, c + t, y + 0.5 - dy * (d + 0.5)];
      quad([point(0, za, da), point(long, za, da), point(long, zb, db), point(0, zb, db)], normale, teinte, [dx, -dy, 0]);
    }
  };
  for (const s of [-1, 1]) {
    for (let x = 0; x < l; x++) {
      for (let y = 0; y < H; y++) {
        if (p(x, y) <= p(x + s, y)) continue;
        const debut = y;
        while (y + 1 < H && p(x, y + 1) === p(x, debut) && p(x + s, y + 1) === p(x + s, debut)) y++;
        tranche(x, debut, s, 0, y - debut + 1);
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < l; x++) {
        if (p(x, y) <= p(x, y + s)) continue;
        const debut = x;
        while (x + 1 < l && colonnes[x + 1] === colonnes[x] + 1 && p(x + 1, y) === p(debut, y) && p(x + 1, y + s) === p(debut, y + s)) x++;
        tranche(debut, y, 0, s, x - debut + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(teintes, 3));
  g.setIndex(indices);
  return g;
}

/**
 * Vent dans la bannière : déplacement d'un point de la toile, `cote` de -1 à 1, `bas` de 0 (la hampe) à 1 (la pointe).
 * Le haut reste accroché, et la toile est toujours poussée vers l'avant : elle ne rentre jamais dans le mur.
 */
export function ventBanniere(cote, bas, t) {
  const rafale = 0.7 + 0.3 * Math.sin(t * 0.55) * Math.sin(t * 0.23 + 1);
  const prise = Math.pow(bas, 0.7);
  // De grands plis qui descendent en biais, et de plus petits qui courent d'un bord à l'autre.
  const onde = Math.sin(bas * 9 - t * 3.4 + cote * 1.6) + 0.5 * Math.sin(cote * 4.2 + bas * 3 - t * 4.6);
  return {
    x: bas * bas * rafale * (0.2 * Math.sin(t * 1.25) + 0.1 * Math.sin(t * 2.7 + bas * 4)),
    y: bas * bas * rafale * (0.1 + 0.05 * Math.sin(t * 2.1 + cote * 2)),
    z: prise * rafale * (0.33 + 0.2 * onde),
  };
}

/** La toile, découpée dans l'image. `animer(dt)` la fait onduler. */
function banniere(texture) {
  const [l, h] = [TOILE.x2 - TOILE.x1, TOILE.pointe - TOILE.y1];
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.beginPath();
  const e = TOILE.epaule - TOILE.y1;
  for (const [x, y] of [[0, 0], [l, 0], [l, e], [l / 2, h], [0, e]]) ctx.lineTo(x, y);
  ctx.clip();
  ctx.drawImage(texture.image, -TOILE.x1, -TOILE.y1);
  const map = filtrerDecor(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(l * U, h * U, 18, 36);
  geo.translate(0, (-h * U) / 2, 0);
  const pos = geo.attributes.position;
  const repos = pos.array.slice();
  const teintes = new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3);
  geo.setAttribute('color', teintes);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  let t = 0;
  const animer = (dt) => {
    t += dt;
    for (let i = 0; i < pos.count; i++) {
      const [x, y] = [repos[i * 3], repos[i * 3 + 1]];
      const v = ventBanniere(x / ((l * U) / 2), -y / (h * U), t);
      pos.setXYZ(i, x + v.x, y + v.y, v.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    // Le creux des plis s'assombrit et leur dos s'éclaire (lumière d'en haut à gauche).
    const n = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const c = THREE.MathUtils.clamp(1.05 + n.getY(i) * 0.75 - n.getX(i) * 0.6, 0.5, 1.5);
      teintes.setXYZ(i, c, c, c);
    }
    teintes.needsUpdate = true;
  };
  animer(0);
  return { objet: m, animer };
}

/**
 * Objet rond (hampe, lanterne) tourné autour de son axe, habillé de sa propre image vue de face.
 * `profil` : [[position le long de l'axe, rayon], …] en pixels de l'image ; `axe` : l'autre coordonnée de l'axe.
 */
function tourner(map, profil, axe, couche, { eclat = 0 } = {}) {
  const cotes = 16;
  const milieu = (profil[0][0] + profil.at(-1)[0]) / 2;
  const geo = new THREE.LatheGeometry(profil.map(([a, r]) => new THREE.Vector2(r * U, (milieu - a) * U)), cotes);
  const uv = geo.attributes.uv;
  for (let i = 0; i <= cotes; i++) {
    const s = Math.sin((i / cotes) * Math.PI * 2);
    profil.forEach(([a, r], j) => {
      const b = axe + (couche ? -s : s) * r * 0.88;
      uv.setXY(i * profil.length + j, (couche ? a : b) / L, 1 - (couche ? b : a) / H);
    });
  }
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, ...(eclat ? { emissive: new THREE.Color(0xffffff), emissiveMap: map, emissiveIntensity: eclat } : {}) }));
  // L'axe de la forme est vertical : on le couche (le début du profil à gauche).
  if (couche) m.rotation.z = Math.PI / 2;
  const [x, y] = couche ? [milieu, axe] : [axe, milieu];
  m.position.set((x - L / 2) * U, (H - y) * U, 0);
  return m;
}

const HAMPE = [[220.5, 0.5], [223, 3], [226, 5.5], [229, 6], [233, 3.4], [241, 3.4], [241.1, 6], [252, 6], [252.1, 3.4], [324, 3.4], [324.1, 6], [335, 6], [335.1, 3.4], [343, 3.4], [346, 6], [350, 5.5], [353, 3], [356, 0.5]];
const LANTERNE = [[245, 0.5], [248, 2], [251, 1.7], [255, 4], [259, 8], [263, 12], [265.5, 12], [266, 10], [286, 8], [287, 9.5], [289, 7], [292, 3.4], [295, 5], [298, 2.8], [303, 0.5]];

let cache = null;

/** Le décor de la guilde, ou null si l'image manque. */
export function facadeGuilde(texture) {
  if (!texture?.image || texture.image.width !== L || texture.image.height !== H) return null;
  if (cache?.texture !== texture) {
    const preparer = (aile) => {
      const ctx = image(texture);
      const { data } = ctx.getImageData(0, 0, L, H);
      const carte = profondeursFacade((x, y) => {
        const i = (Math.min(H - 1, Math.max(0, y)) * L + Math.min(L - 1, Math.max(0, x))) * 4;
        return [data[i], data[i + 1], data[i + 2]];
      });
      if (aile) effacerArche(ctx, carte);
      eclairer(ctx, carte, !aile);
      const map = filtrerDecor(new THREE.CanvasTexture(ctx.canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      const geometries = new Map();
      /** Un pan de mur fait de tranches de colonnes de l'image (geometrieRelief). */
      return (morceaux) => {
        const cle = morceaux.join('|');
        if (!geometries.has(cle)) geometries.set(cle, geometrieRelief(carte, morceaux));
        return new THREE.Mesh(geometries.get(cle), new THREE.MeshLambertMaterial({ map, vertexColors: true }));
      };
    };
    cache = { texture, centre: preparer(false), pan: preparer(true) };
  }
  const { centre, pan } = cache;

  /** Bloc habillé d'un morceau de l'image, répété tous les `pas` unités dans sa longueur (poutres, marches). */
  const bloc = (l, h, p, [x, y, dl, dh], teinte = '#ffffff') => {
    const c = document.createElement('canvas');
    c.width = dl;
    c.height = dh;
    c.getContext('2d').drawImage(texture.image, x, y, dl, dh, 0, 0, dl, dh);
    const face = (a, b) => {
      const t = filtrerDecor(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(a / (dl * U), Math.max(1, Math.round(b / (dh * U))));
      return new THREE.MeshLambertMaterial({ map: t, color: teinte });
    };
    const [cote, dessus, avant] = [face(p, h), face(l, p), face(l, h)];
    return new THREE.Mesh(new THREE.BoxGeometry(l, h, p), [cote, cote, dessus, dessus, avant, avant]);
  };

  const devant = new THREE.Group();
  devant.add(centre([[0, L]]));
  // La bannière sur sa hampe, tenue au mur par deux bras.
  const toile = banniere(texture);
  const Z = 0.55;
  const xToile = ((TOILE.x1 + TOILE.x2) / 2 - L / 2) * U;
  toile.objet.position.set(xToile, (H - TOILE.y1 + 2.5) * U, Z);
  const hampe = tourner(texture, HAMPE, 25, true);
  hampe.position.z = Z - 0.02;
  devant.add(toile.objet, hampe);
  const BOIS = [30, 3, 160, 13];
  for (const x of [236.5, 339.5]) {
    const bras = bloc(0.1, 0.1, Z, BOIS);
    bras.position.set((x - L / 2) * U, (H - 25) * U, Z / 2);
    devant.add(bras);
  }
  for (const x of LANTERNES) {
    const lanterne = tourner(texture, LANTERNE, x, false, { eclat: 0.45 });
    lanterne.position.z = 0.42;
    const bras = bloc(0.08, 0.08, 0.42, BOIS, '#a08a78');
    bras.position.set((x - L / 2) * U, (H - 249) * U, 0.21);
    const plaque = bloc(0.18, 0.5, 0.06, BOIS, '#a08a78');
    plaque.position.set((x - L / 2) * U, (H - 256) * U, 0.03);
    devant.add(lanterne, bras, plaque);
  }
  return { devant, pan, bloc, animer: toile.animer, BOIS };
}

/** Les trois marches devant la porte, dans le repère de la ville (z du nez de chaque marche). */
export const MARCHES = { hauteur: 0.18, largeurs: [6, 5.2, 4.4], nez: [-40.75, -41.2, -41.65] };

/** Hauteur du sol sur les marches de la guilde : une pente douce, pour monter sans à-coups. */
export function hauteurMarches(x, z) {
  const { hauteur, largeurs, nez } = MARCHES;
  const ax = Math.abs(x);
  if (z >= nez[0] + 0.1 || ax >= largeurs[0] / 2) return 0;
  const enZ = (nez[0] + 0.1 - z) / (nez[0] - nez[2] + 0.1);
  const enX = (largeurs[0] / 2 - ax) / 0.8;
  return hauteur * 3 * Math.min(1, enZ, enX);
}
