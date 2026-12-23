/**
 * Collisions simples pour l'exploration, sur le plan du sol (x, z).
 * Logique pure : se teste dans Node.
 *
 * - `zones` : rectangles où l'on peut marcher { x1, z1, x2, z2 } (le personnage doit y tenir entier,
 *   dans au moins une zone) ;
 * - `obstacles` : cercles { x, z, r } ou rectangles { x1, z1, x2, z2 } infranchissables ;
 * - `libre(x, z)` (facultatif) : fonction qui dit si un point est praticable (grandes cartes, comme
 *   la carte du monde : terre ferme, hors montagnes). Le personnage doit l'être sur ses quatre côtés ;
 * - `obstaclesPres(x, z)` (facultatif) : les obstacles proches de ce point, quand il y en a des centaines (lisière d'un bois).
 */

export const RAYON_PERSONNAGE = 0.35;

function dansRectangle(x, z, r, marge) {
  return x >= r.x1 + marge && x <= r.x2 - marge && z >= r.z1 + marge && z <= r.z2 - marge;
}

function toucheObstacle(x, z, o, rayon) {
  if ('r' in o) return Math.hypot(x - o.x, z - o.z) < o.r + rayon;
  // Rectangle : distance du point au rectangle.
  const dx = Math.max(o.x1 - x, 0, x - o.x2);
  const dz = Math.max(o.z1 - z, 0, z - o.z2);
  return Math.hypot(dx, dz) < rayon;
}

/** Vrai si le personnage ne peut pas se tenir en (x, z). */
export function bloque(x, z, { zones = [], obstacles = [], libre, obstaclesPres }, rayon = RAYON_PERSONNAGE) {
  if (libre && !(libre(x - rayon, z) && libre(x + rayon, z) && libre(x, z - rayon) && libre(x, z + rayon))) return true;
  if (zones.length && !zones.some((zone) => dansRectangle(x, z, zone, rayon))) return true;
  const touche = (o) => toucheObstacle(x, z, o, rayon);
  return obstacles.some(touche) || Boolean(obstaclesPres?.(x, z).some(touche));
}

/** La place libre la plus proche de (x, z) : ce point s'il est praticable ; null s'il n'y en a pas à moins de `portee`. */
export function placeLibre(x, z, carte, { portee = 12, rayon = RAYON_PERSONNAGE } = {}) {
  if (!bloque(x, z, carte, rayon)) return { x, z };
  for (let r = 0.25; r <= portee; r += 0.25) {
    const n = Math.ceil(r * 12);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
      if (!bloque(p.x, p.z, carte, rayon)) return p;
    }
  }
  return null;
}

/**
 * Déplace de (dx, dz) en glissant le long des obstacles : on essaie chaque axe séparément.
 * Renvoie la nouvelle position { x, z }.
 */
export function glisser(x, z, dx, dz, carte, rayon = RAYON_PERSONNAGE) {
  let nx = x;
  let nz = z;
  if (!bloque(nx + dx, nz, carte, rayon)) nx += dx;
  if (!bloque(nx, nz + dz, carte, rayon)) nz += dz;
  return { x: nx, z: nz };
}

/**
 * Chemin pour aller de `depart` à `arrivee` en contournant les obstacles (A* sur une grille).
 * Renvoie une liste de points { x, z } (sans le départ, arrivée comprise), ou null si c'est impossible.
 * Si l'arrivée est dans un obstacle, on vise la case libre la plus proche.
 */
export function chemin(depart, arrivee, carte, { pas = 0.5, rayon = RAYON_PERSONNAGE, limite = 6000 } = {}) {
  const libre = (x, z) => !bloque(x, z, carte, rayon);
  const cle = (i, j) => `${i},${j}`;
  const versCase = (p) => ({ i: Math.round(p.x / pas), j: Math.round(p.z / pas) });
  const versPoint = (c) => ({ x: c.i * pas, z: c.j * pas });

  const d = versCase(depart);
  let a = versCase(arrivee);
  // Arrivée bloquée : case libre la plus proche (en spirale).
  if (!libre(versPoint(a).x, versPoint(a).z)) {
    let trouve = null;
    for (let r = 1; r < 12 && !trouve; r++) {
      let meilleur = Infinity;
      for (let di = -r; di <= r; di++)
        for (let dj = -r; dj <= r; dj++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const c = { i: a.i + di, j: a.j + dj };
          const p = versPoint(c);
          // À distance égale, on préfère le côté d'où l'on vient.
          const dist = Math.hypot(p.x - arrivee.x, p.z - arrivee.z) + Math.hypot(p.x - depart.x, p.z - depart.z) * 0.01;
          if (libre(p.x, p.z) && dist < meilleur) {
            meilleur = dist;
            trouve = c;
          }
        }
    }
    if (!trouve) return null;
    a = trouve;
  }

  const voisins = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ];
  const h = (c) => Math.hypot(c.i - a.i, c.j - a.j);
  const ouverts = [{ ...d, g: 0, f: h(d) }];
  const venantDe = new Map([[cle(d.i, d.j), null]]);
  const cout = new Map([[cle(d.i, d.j), 0]]);
  let iterations = 0;
  while (ouverts.length && iterations++ < limite) {
    // Petite file de priorité naïve : suffisant pour quelques milliers de cases.
    let k = 0;
    for (let n = 1; n < ouverts.length; n++) if (ouverts[n].f < ouverts[k].f) k = n;
    const c = ouverts.splice(k, 1)[0];
    if (c.i === a.i && c.j === a.j) {
      const cases = [];
      let cur = cle(c.i, c.j);
      while (cur && cur !== cle(d.i, d.j)) {
        const [i, j] = cur.split(',').map(Number);
        cases.unshift(versPoint({ i, j }));
        cur = venantDe.get(cur);
      }
      return lisser(depart, cases, carte, rayon);
    }
    for (const [di, dj, w] of voisins) {
      const n = { i: c.i + di, j: c.j + dj };
      const p = versPoint(n);
      if (!libre(p.x, p.z)) continue;
      // En diagonale, on ne coupe pas les coins.
      if (di && dj && (!libre(versPoint({ i: c.i + di, j: c.j }).x, c.j * pas) || !libre(c.i * pas, versPoint({ i: c.i, j: c.j + dj }).z))) continue;
      const g = c.g + w;
      const k2 = cle(n.i, n.j);
      if (cout.has(k2) && cout.get(k2) <= g) continue;
      cout.set(k2, g);
      venantDe.set(k2, cle(c.i, c.j));
      ouverts.push({ ...n, g, f: g + h(n) });
    }
  }
  return null;
}

/** Vrai si on peut aller en ligne droite de p à q sans rien toucher. */
export function ligneLibre(p, q, carte, rayon = RAYON_PERSONNAGE) {
  const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.2);
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    if (bloque(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t, carte, rayon)) return false;
  }
  return true;
}

/** Retire les points intermédiaires inutiles (quand on voit plus loin en ligne droite). */
function lisser(depart, points, carte, rayon) {
  const resultat = [];
  let courant = depart;
  let k = 0;
  while (k < points.length) {
    let loin = k;
    for (let m = points.length - 1; m > k; m--) {
      if (ligneLibre(courant, points[m], carte, rayon)) {
        loin = m;
        break;
      }
    }
    resultat.push(points[loin]);
    courant = points[loin];
    k = loin + 1;
  }
  return resultat;
}

/** Vrai si le point (x, z) est dans le polygone [[x, z], …] (règle du nombre de croisements). */
export function dansPolygone(x, z, polygone) {
  let dedans = false;
  for (let i = 0, j = polygone.length - 1; i < polygone.length; j = i++) {
    const [xi, zi] = polygone[i];
    const [xj, zj] = polygone[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dedans = !dedans;
  }
  return dedans;
}
