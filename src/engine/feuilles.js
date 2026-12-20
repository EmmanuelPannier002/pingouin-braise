/**
 * Chargement des vraies feuilles de sprites (PNG) et recoloration.
 *
 * La recoloration sert à fabriquer des passants à partir des sprites existants, sans demander
 * de nouveaux dessins : on fait tourner la teinte des vêtements et des cheveux, en protégeant
 * la peau. La peau est repérée toute seule : ce sont les couleurs chaudes et claires du visage
 * (première image, vue de face).
 *
 * Les calculs de couleur sont purs (testables dans Node) ; seul le passage par un canvas
 * dépend du navigateur.
 */

const cacheImages = new Map();

/** Charge une image (une seule fois par adresse). */
export function chargerImage(url) {
  if (!cacheImages.has(url)) {
    cacheImages.set(
      url,
      new Promise((resoudre, rejeter) => {
        const image = new Image();
        image.onload = () => resoudre(image);
        image.onerror = () => rejeter(new Error(`Image introuvable : ${url}`));
        image.src = url;
      }),
    );
  }
  return cacheImages.get(url);
}

/** RVB (0-255) → TSL : teinte en degrés, saturation et luminosité entre 0 et 1. */
export function versTSL(r, v, b) {
  r /= 255;
  v /= 255;
  b /= 255;
  const max = Math.max(r, v, b);
  const min = Math.min(r, v, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (v - b) / d + (v < b ? 6 : 0);
  else if (max === v) h = (b - r) / d + 2;
  else h = (r - v) / d + 4;
  return [h * 60, s, l];
}

/** TSL → RVB (0-255). */
export function versRVB(h, s, l) {
  if (s === 0) {
    const g = Math.round(l * 255);
    return [g, g, g];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const canal = (t) => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const hh = h / 360;
  return [canal(hh + 1 / 3), canal(hh), canal(hh - 1 / 3)].map((c) => Math.round(c * 255));
}

/** Une couleur ressemble-t-elle à de la peau (chaude, assez saturée, claire) ? */
export function estCouleurPeau(r, v, b) {
  const [h, s, l] = versTSL(r, v, b);
  return (h <= 40 || h >= 350) && s > 0.25 && l > 0.35;
}

/**
 * Couleurs de peau d'une feuille d'exploration : couleurs « peau » trouvées dans la zone
 * du visage de la première image (de face). `donnees` : tableau RVBA, `largeur` en pixels.
 */
export function couleursPeau(donnees, largeur, zone = { x1: 27, x2: 38, y1: 20, y2: 31 }) {
  const peau = new Set();
  for (let y = zone.y1; y < zone.y2; y++) {
    for (let x = zone.x1; x < zone.x2; x++) {
      const i = (y * largeur + x) * 4;
      if (!donnees[i + 3]) continue;
      const [r, v, b] = [donnees[i], donnees[i + 1], donnees[i + 2]];
      if (estCouleurPeau(r, v, b)) peau.add((r << 16) | (v << 8) | b);
    }
  }
  return peau;
}

/**
 * Recolore un tableau RVBA en place.
 * @param {{ rotation?: number, saturation?: number, luminosite?: number }} reglage
 *   rotation de teinte en degrés, saturation et luminosité multipliées
 * @param {Set<number>} peau  couleurs à ne pas toucher
 */
export function recolorerDonnees(donnees, { rotation = 0, saturation = 1, luminosite = 1 } = {}, peau = new Set()) {
  for (let i = 0; i < donnees.length; i += 4) {
    if (!donnees[i + 3]) continue;
    const r = donnees[i];
    const v = donnees[i + 1];
    const b = donnees[i + 2];
    if (peau.has((r << 16) | (v << 8) | b)) continue;
    const [h, s, l] = versTSL(r, v, b);
    // Le contour très sombre garde sa couleur (sinon il « bave »).
    if (l < 0.1) continue;
    const [nr, nv, nb] = versRVB((h + rotation + 360) % 360, Math.min(1, s * saturation), Math.min(1, l * luminosite));
    donnees[i] = nr;
    donnees[i + 1] = nv;
    donnees[i + 2] = nb;
  }
  return donnees;
}

/**
 * Copie recolorée d'une feuille (image ou canvas) → canvas. La peau du visage garde sa couleur :
 * `zoneVisage` dit où chercher le visage dans la 1re image (par défaut, celle d'une feuille d'exploration).
 */
export function recolorer(image, reglage, zoneVisage) {
  const toile = document.createElement('canvas');
  toile.width = image.width;
  toile.height = image.height;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  if (!reglage) return toile;
  const pixels = ctx.getImageData(0, 0, toile.width, toile.height);
  const peau = couleursPeau(pixels.data, toile.width, zoneVisage);
  recolorerDonnees(pixels.data, reglage, peau);
  ctx.putImageData(pixels, 0, 0);
  return toile;
}

/** Miroir horizontal case par case (pour faire regarder un sprite de combat dans l'autre sens). */
export function miroirCases(image, taille) {
  const toile = document.createElement('canvas');
  toile.width = image.width;
  toile.height = image.height;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let x = 0; x < image.width; x += taille) {
    ctx.save();
    ctx.translate(x + taille, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(image, x, 0, taille, image.height, 0, 0, taille, image.height);
    ctx.restore();
  }
  return toile;
}
