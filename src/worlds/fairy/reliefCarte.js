/**
 * Relief de la carte du royaume : collines, plages en pente, lits de rivière, pied des massifs.
 * Logique pure (ni Three.js ni DOM), testée dans Node. Le niveau de l'eau est à 0 : tout ce qui est
 * plus bas est sous l'eau. Les rivières sont des gués : on les traverse les pieds dans l'eau.
 */
import { dansPolygone } from '../../engine/collisions.js';

export const PLAINE = 0.5; // hauteur du sol plat (villes, abords des routes de côte)
const COLLINES = 4.2; // hauteur maximale ajoutée par les collines
const FOND = -3;
const LIT = -0.32; // fond des rivières : l'eau arrive aux chevilles

const borner = (v, a, b) => Math.min(b, Math.max(a, v));
/** Passage en douceur de 0 (en a) à 1 (en b). */
export function adoucir(a, b, v) {
  const t = borner((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Bruit doux entre 0 et 1 (bosses d'environ 1 unité de large : diviser x et z pour l'agrandir). */
export function bruit(x, z, graine = 0) {
  const alea = (i, j) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(graine, 144665);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = adoucir(0, 1, x - i);
  const v = adoucir(0, 1, z - j);
  const haut = alea(i, j) * (1 - u) + alea(i + 1, j) * u;
  const bas = alea(i, j + 1) * (1 - u) + alea(i + 1, j + 1) * u;
  return haut * (1 - v) + bas * v;
}

/** Distance du point (x, z) à une ligne brisée [[x, z], …]. */
export function distanceLigne(x, z, points, fermee = false) {
  let min = Infinity;
  for (let k = fermee ? 0 : 1; k < points.length; k++) {
    const [ax, az] = points[(k || points.length) - 1];
    const [bx, bz] = points[k];
    const dx = bx - ax;
    const dz = bz - az;
    const t = borner(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    min = Math.min(min, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return min;
}

/**
 * Calcule le relief sur une grille, en coordonnées du monde.
 * @param {{ terres: [x, z][][], rivieres: [x, z][][], plats: { x, z, r }[], montagnes: { x, z, r }[],
 *           forets: { x, z, r }[], emprise: { x1, x2, z1, z2 }, pas?: number }} o
 *   plats : endroits gardés plats (villes, portail…), avec leur rayon
 *   buttes : petites collines voulues, au milieu d'un endroit plat (un manoir qui domine sa ville) : { x, z, r, h }
 * Renvoie la grille ({ nx, nz, pas, hauteurs, cotes, bois, roche }) et hauteur(x, z).
 *   cotes : distance à la mer (négative dans l'eau) ; bois et roche : de 0 à 1.
 */
export function creerRelief({ terres, rivieres, etangs = [], buttes = [], plats, montagnes, forets, emprise, pas = 0.8 }) {
  const nx = Math.ceil((emprise.x2 - emprise.x1) / pas) + 1;
  const nz = Math.ceil((emprise.z2 - emprise.z1) / pas) + 1;
  const hauteurs = new Float32Array(nx * nz);
  const cotes = new Float32Array(nx * nz);
  const bois = new Float32Array(nx * nz);
  const roche = new Float32Array(nx * nz);

  // Les rivières se prolongent jusque dans la mer, au-delà de la plage.
  const lits = rivieres.map((r) => {
    const [[ax, az], [bx, bz]] = r.slice(-2);
    const l = Math.hypot(bx - ax, bz - az);
    return [...r, [bx + ((bx - ax) / l) * 8, bz + ((bz - az) / l) * 8]];
  });

  const tache = (groupes, x, z, bord, debut = 0.75, fin = 1.25) => {
    let max = 0;
    for (const g of groupes) max = Math.max(max, 1 - adoucir(g.r * debut, g.r * fin, Math.hypot(x - g.x, z - g.z) + bord));
    return max;
  };

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = emprise.x1 + i * pas;
      const z = emprise.z1 + j * pas;
      const k = j * nx + i;
      let d = -Infinity;
      // Bien à l'intérieur d'une terre, inutile de mesurer les autres.
      for (const t of terres) if (d < 6) d = Math.max(d, distanceLigne(x, z, t, true) * (dansPolygone(x, z, t) ? 1 : -1));
      // 0 au centre d'un endroit plat, 1 loin de lui.
      let loin = 1;
      for (const p of plats) loin = Math.min(loin, adoucir(p.r, p.r + 9, Math.hypot(x - p.x, z - p.z)));
      // La côte ondule vers le large (jamais vers la terre : on ne marche pas dans la mer).
      d += (bruit(x / 7, z / 7, 1) * 2.6 + bruit(x / 2.6, z / 2.6, 2) * 0.7) * loin;
      const irregulier = (bruit(x / 3, z / 3, 3) - 0.5) * 5;
      bois[k] = tache(forets, x, z, irregulier);
      roche[k] = tache(montagnes, x, z, irregulier) * adoucir(4, 8, d);

      let h = d < 0 ? Math.max(FOND, 0.25 + d * 0.24) : 0.25 + (PLAINE - 0.25) * adoucir(0, 4, d);
      const terreFerme = adoucir(4, 16, d) * loin;
      const bosses = bruit(x / 17, z / 17, 4) * 0.75 + bruit(x / 7.5, z / 7.5, 5) * 0.25;
      h += COLLINES * adoucir(0.3, 0.85, bosses) * terreFerme;
      h += 1.8 * tache(montagnes, x, z, 0, 0.5, 1.5) * terreFerme; // socle lisse, même si la rocaille a un bord irrégulier
      let riviere = Infinity;
      for (const r of lits) riviere = Math.min(riviere, distanceLigne(x, z, r));
      if (riviere < 19) {
        riviere += (bruit(x / 4, z / 4, 6) - 0.5) * 1.2;
        // La vallée descend de loin, puis la berge plonge dans l'eau.
        if (h > PLAINE) h = PLAINE + (h - PLAINE) * adoucir(3, 18, riviere);
        // À l'embouchure, le lit rejoint le fond de la mer.
        h = Math.min(h, LIT + (h - LIT) * adoucir(0.6, 3.2, riviere));
      }
      // Étangs : une cuvette dans la plaine.
      for (const m of etangs) h = Math.min(h, -0.5 + (h + 0.5) * adoucir(m.r * 0.55, m.r * 1.25, Math.hypot((x - m.x) * 0.75, z - m.z) + (bruit(x / 1.6, z / 1.6, 7) - 0.5) * 0.7));
      for (const b of buttes) h += b.h * (1 - adoucir(b.r * 0.4, b.r, Math.hypot(x - b.x, z - b.z)));
      hauteurs[k] = h;
      cotes[k] = d;
    }
  }

  /** Valeur lissée d'une grille au point (x, z). */
  const lire = (grille, x, z) => {
    const u = borner((x - emprise.x1) / pas, 0, nx - 1.001);
    const v = borner((z - emprise.z1) / pas, 0, nz - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const k = j * nx + i;
    return (grille[k] * (1 - fu) + grille[k + 1] * fu) * (1 - fv) + (grille[k + nx] * (1 - fu) + grille[k + nx + 1] * fu) * fv;
  };
  return { emprise, pas, nx, nz, hauteurs, cotes, bois, roche, hauteur: (x, z) => lire(hauteurs, x, z) };
}
