/**
 * Découpe d'une planche d'éléments d'interface (image faite avec ChatGPT) : chaque élément est retrouvé
 * d'après ses pixels visibles, car les positions ne sont jamais exactes au pixel près.
 */

/** Taille d'un carreau (px) : deux éléments séparés d'au moins deux carreaux restent distincts. */
const CARREAU = 8;

/**
 * Zones visibles d'une image, séparées par du vide. Fonction pure.
 * @param {Uint8ClampedArray} data pixels RVBA
 * @returns {{ x, y, l, h }[]} rectangles (px), sans les poussières (moins de `mini` px de large ou de haut)
 */
export function zonesVisibles(data, largeur, hauteur, mini = 24) {
  const cols = Math.ceil(largeur / CARREAU);
  const ligs = Math.ceil(hauteur / CARREAU);
  // Cadre des pixels visibles de chaque carreau (null : vide).
  const cadres = new Array(cols * ligs).fill(null);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      if (data[(y * largeur + x) * 4 + 3] <= 24) continue;
      const i = Math.floor(y / CARREAU) * cols + Math.floor(x / CARREAU);
      const c = (cadres[i] ??= { x1: x, y1: y, x2: x, y2: y });
      c.x1 = Math.min(c.x1, x);
      c.x2 = Math.max(c.x2, x);
      c.y2 = y;
    }
  }
  const vus = new Uint8Array(cadres.length);
  const zones = [];
  for (let depart = 0; depart < cadres.length; depart++) {
    if (!cadres[depart] || vus[depart]) continue;
    const z = { x1: Infinity, y1: Infinity, x2: -1, y2: -1 };
    const pile = [depart];
    vus[depart] = 1;
    while (pile.length) {
      const i = pile.pop();
      const c = cadres[i];
      z.x1 = Math.min(z.x1, c.x1);
      z.y1 = Math.min(z.y1, c.y1);
      z.x2 = Math.max(z.x2, c.x2);
      z.y2 = Math.max(z.y2, c.y2);
      const cx = i % cols;
      const cy = Math.floor(i / cols);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          const n = ny * cols + nx;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= ligs || vus[n] || !cadres[n]) continue;
          vus[n] = 1;
          pile.push(n);
        }
      }
    }
    zones.push({ x: z.x1, y: z.y1, l: z.x2 - z.x1 + 1, h: z.y2 - z.y1 + 1 });
  }
  return zones.filter((z) => z.l >= mini && z.h >= mini);
}

/**
 * Reconnaît les 7 éléments de l'écran de victoire à leur place dans la planche : la bannière en haut, la carte
 * à gauche et le panneau de récompenses à droite, les trois barres (PV, PM, XP), le ruban en bas.
 * Renvoie { banniere, carte, recompense, barrePv, barrePm, barreXp, ruban }, ou null si la planche n'est pas comme prévu.
 */
export function reperesVictoire(zones) {
  if (zones.length !== 7) return null;
  const parHauteur = [...zones].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const banniere = parHauteur[0];
  const ruban = parHauteur.at(-1);
  const milieu = parHauteur.slice(1, -1).sort((a, b) => b.h - a.h);
  const [carte, recompense] = milieu.slice(0, 2).sort((a, b) => a.x - b.x);
  // Les barres peuvent être rangées en colonne ou en ligne.
  const [barrePv, barrePm, barreXp] = milieu.slice(2).sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.h, b.h) / 2 ? a.y - b.y : a.x - b.x));
  return { banniere, carte, recompense, barrePv, barrePm, barreXp, ruban };
}
