/**
 * Arbres, buissons, étals et lampadaires en vrai volume, bâtis à partir de leur seule image (demande d'Emmanuel :
 * « collé et en 2D, c'est moyen »). Rien n'est redessiné : chaque face reprend un morceau du dessin d'origine.
 *  - arbre : tronc arrondi, racines qui partent dans plusieurs directions, et bouquets de feuillage découpés dans l'image,
 *    bombés puis placés devant et derrière la couronne ;
 *  - étal : store en pente à deux pans, poteaux, caisses inclinées et comptoir ;
 *  - lampadaire : forme tournée d'après la silhouette du dessin.
 * Chaque objet tient dans une seule forme et une seule matière : il ne coûte qu'un dessin par image, comme avant.
 */
import * as THREE from 'three';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const cache = new Map();
const enCache = (cle, faire) => {
  if (!cache.has(cle)) cache.set(cle, faire());
  return cache.get(cle);
};

export function lirePixels(image) {
  const t = document.createElement('canvas');
  t.width = image.width;
  t.height = image.height;
  const ctx = t.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, t.width, t.height);
  const [l, h] = [t.width, t.height];
  const indice = (x, y) => (Math.floor(y) * l + Math.floor(x)) * 4;
  return {
    l,
    h,
    data,
    indice,
    plein: (x, y) => x >= 0 && y >= 0 && x < l && y < h && data[indice(x, y) + 3] > 127,
  };
}

/** Accumule des surfaces (sommets, images, teintes) dans une seule forme. */
export function creerForme(l, h) {
  const [positions, uvs, teintes, indices] = [[], [], [], []];
  return {
    /**
     * Grille de nx × ny carreaux. `point(a, b)` (de 0 à 1) renvoie { p: [x, y, z], px: [x, y] dans l'image, t: teinte }.
     * a va vers la droite et b vers le bas, vus de face. `garder(a, b)` : false pour un carreau vide.
     */
    grille(nx, ny, point, garder) {
      const n = positions.length / 3;
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const { p, px, t = 1 } = point(i / nx, j / ny);
          positions.push(...p);
          uvs.push(px[0] / l, 1 - px[1] / h);
          teintes.push(t, t, t);
          if (i === nx || j === ny || (garder && !garder((i + 0.5) / nx, (j + 0.5) / ny))) continue;
          const k = n + j * (nx + 1) + i;
          indices.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
        }
      }
    },
    /** `nuance` : part de lumière égale partout, car le dessin a déjà ses ombres. */
    finir(nuance) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(teintes, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      const n = g.getAttribute('normal');
      const v = new THREE.Vector3();
      const douce = new THREE.Vector3(0.2, 0.7, 0.68);
      for (let k = 0; k < n.count; k++) {
        v.fromBufferAttribute(n, k).lerp(douce, nuance).normalize();
        n.setXYZ(k, v.x, v.y, v.z);
      }
      return g;
    },
  };
}

// ---------------------------------------------------------------------------
// Ombre au sol
// ---------------------------------------------------------------------------

/** Ombre douce sous un objet : sans elle, il paraît collé par-dessus le sol. */
export function ombreDouce(largeur, profondeur, force = 0.5) {
  const map = enCache('ombre', () => {
    const t = document.createElement('canvas');
    t.width = t.height = 64;
    const ctx = t.getContext('2d');
    const d = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(0,0,0,1)');
    d.addColorStop(0.5, 'rgba(0,0,0,0.7)');
    d.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = d;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(t);
  });
  const mat = enCache(`ombre|${force}`, () => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: force, depthWrite: false }));
  const m = new THREE.Mesh(enCache('ombre|forme', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), mat);
  m.scale.set(largeur, 1, profondeur);
  m.position.y = 0.03;
  return m;
}

// ---------------------------------------------------------------------------
// Arbres et buissons
// ---------------------------------------------------------------------------

/**
 * Réglages par image. `couronne` : [centre x, centre y, demi-largeur, demi-hauteur] du feuillage, en part de l'image ;
 * `touffe` : rayon d'un bouquet (part de la largeur) ; `etire` : bouquets plus hauts que larges (saule) ;
 * `racines` : [gauche, droite, haut] du pied dans l'image.
 */
const VEGETAUX = {
  cerisier: { couronne: [0.52, 0.38, 0.47, 0.36], touffe: 0.105, plein: 0.62, etire: 1, racines: [0.19, 0.77, 0.86] },
  arbre_porte_sud: { couronne: [0.5, 0.36, 0.48, 0.36], touffe: 0.14, etire: 1, racines: [0.1, 0.88, 0.86] },
  saule_pleureur: { couronne: [0.5, 0.4, 0.47, 0.38], touffe: 0.11, etire: 1.6, racines: [0.2, 0.83, 0.88] },
  olivier: { couronne: [0.5, 0.36, 0.48, 0.36], touffe: 0.13, plein: 0.62, etire: 1, racines: [0.08, 0.85, 0.9] },
  cypres: { couronne: [0.5, 0.46, 0.46, 0.45], touffe: 0.3, etire: 1.5, racines: [0.16, 0.84, 0.95] },
  cep_vigne: { couronne: [0.5, 0.4, 0.48, 0.38], touffe: 0.13, plein: 0.6, etire: 0.9, racines: [0.17, 0.76, 0.86] },
  buisson_rond: { couronne: [0.5, 0.5, 0.48, 0.46], touffe: 0.2, etire: 0.9 },
  buisson_baies: { couronne: [0.5, 0.52, 0.46, 0.46], touffe: 0.17, etire: 0.9 },
  buisson_fleuri: { couronne: [0.5, 0.55, 0.46, 0.42], touffe: 0.16, etire: 0.8 },
};

/** Demi-largeur et demi-profondeur du pied (racines), pour un arbre de cette largeur. */
export function piedArbre(nom, largeur) {
  const r = VEGETAUX[nom]?.racines;
  return r ? { x: ((r[1] - r[0]) / 2) * largeur, z: ((r[1] - r[0]) / 2) * largeur * 0.5, decalage: ((r[0] + r[1]) / 2 - 0.5) * largeur } : null;
}

/** Forme d'un arbre ou d'un buisson, de largeur 1, posée sur y = 0 ; null si l'image n'a pas de réglage. */
export function formeVegetal(nom, image) {
  const R = VEGETAUX[nom];
  if (!R || !image) return null;
  return enCache(`vegetal|${nom}`, () => {
    const lu = lirePixels(image);
    const { l, h, data, indice, plein } = lu;
    const f = creerForme(l, h);
    const Y = (py) => (h - py) / l;
    const X = (px) => px / l - 0.5;
    // Bois : brun, ni rose, ni vert.
    const bois = (x, y) => {
      if (!R.racines || !plein(x, y)) return false;
      const i = indice(x, y);
      const [r, v, b] = [data[i], data[i + 1], data[i + 2]];
      return r > 45 && r < 235 && r > v * 1.2 && b < r * 0.58;
    };
    const [cx, cy, rx, ry] = [R.couronne[0] * l, R.couronne[1] * h, R.couronne[2] * l, R.couronne[3] * h];

    // 1. Le dessin entier : le tronc et les branches sont ronds, le feuillage du fond reste en retrait et plus sombre.
    const pas = 8;
    const [nx, ny] = [Math.round(l / pas), Math.round(h / pas)];
    const epaisseurBois = (x, y) => {
      if (!bois(x, y)) return 0;
      let d = 1;
      while (d < 40 && bois(x - d, y) && bois(x + d, y)) d += 2;
      return d;
    };
    const releve = (a, b) => {
      let e = 0;
      let n = 0;
      for (const dx of [-5, 0, 5]) {
        for (const dy of [-5, 0, 5]) {
          const d = epaisseurBois(a * l + dx, b * h + dy);
          e += d;
          if (d) n++;
        }
      }
      // Le cœur jaune d'une fleur a la couleur du bois : il faut du bois tout autour pour bomber.
      return n < 5 ? 0 : Math.min(e / 9, 30) / l;
    };
    const occupe = (a, b) => {
      for (let y = b * h - pas / 2 - 1; y <= b * h + pas / 2 + 1; y += 2) {
        for (let x = a * l - pas / 2 - 1; x <= a * l + pas / 2 + 1; x += 2) if (plein(x, y)) return true;
      }
      return false;
    };
    f.grille(nx, ny, (a, b) => {
      const e = releve(a, b);
      const dans = R.racines ? 1 - smoothstep(b, R.couronne[1] + R.couronne[3] * 0.6, R.couronne[1] + R.couronne[3]) : 1;
      return { p: [X(a * l), Y(b * h), e * 1.7], px: [a * l, b * h], t: e > 0.008 ? 1 : lerp(1, R.racines ? 0.84 : 0.9, dans) };
    }, occupe);

    // 2. Les racines, reprises en travers : elles s'écartent aussi vers l'avant et vers l'arrière.
    if (R.racines) {
      const [g, d, haut] = R.racines;
      const milieu = (g + d) / 2;
      for (const angle of [0.75, -0.75]) {
        f.grille(16, 3, (a, b) => {
          const px = lerp(g, d, a);
          const py = lerp(haut, 1, b);
          const cote = px - milieu;
          return {
            p: [milieu - 0.5 + cote * Math.cos(angle) * 0.95, Y(py * h) * 0.8, cote * Math.sin(angle) * 0.72],
            px: [px * l, py * h],
            t: 0.86,
          };
        });
      }
    }

    // 3. Les bouquets : des morceaux de feuillage bombés, au bord dentelé.
    let graine = 7;
    const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;
    const rayon = R.touffe * l;
    const feuillage = (x, y, r) => {
      let n = 0;
      let bon = 0;
      for (let v = -1; v <= 1; v += 0.25) {
        for (let u = -1; u <= 1; u += 0.25) {
          if (u * u + v * v > 1) continue;
          n++;
          if (plein(x + u * r, y + v * r * R.etire) && !bois(x + u * r, y + v * r * R.etire)) bon++;
        }
      }
      return bon / n;
    };
    const profondeur = R.racines ? 0.27 : 0.3;
    const bouquet = (x, y, r, z, y3, tourne, teinte) => {
      const tours = 30;
      const anneaux = 4;
      const lobes = 7 + Math.floor(hasard() * 3);
      const phase = hasard() * 6.28;
      const penche = 0.35; // tourné un peu vers le ciel, comme la caméra le voit
      f.grille(tours, anneaux, (a, b) => {
        const angle = -a * Math.PI * 2; // dans ce sens, la face éclairée est bien celle de devant
        const bord = 0.84 + 0.16 * Math.abs(Math.sin((angle * lobes) / 2 + phase));
        const k = 1 - b; // du bord vers le centre : la face avant tourne dans le bon sens
        const [u, v] = [Math.cos(angle) * k * bord, Math.sin(angle) * k * bord * R.etire];
        const bosse = (1 - k * k) * 0.42; // bombement doux : une pente raide au bord étirerait le dessin
        const local = [(u * r) / l, (v * r) / l, (bosse * r) / l];
        const yy = local[1] * Math.cos(penche) + local[2] * Math.sin(penche);
        const zz = local[2] * Math.cos(penche) - local[1] * Math.sin(penche);
        const xx = local[0] * Math.cos(tourne) + zz * Math.sin(tourne);
        const z2 = zz * Math.cos(tourne) - local[0] * Math.sin(tourne);
        const ombre = k > 0.99 ? 0.68 : k > 0.7 ? 0.93 : 1.06;
        return {
          p: [X(x) + xx, Math.max(0.005, y3 + yy), z + z2],
          px: [clamp(x + u * r, 0, l), clamp(y - v * r, 0, h)],
          t: teinte * ombre * (1.02 + 0.16 * v),
        };
      });
    };
    const poses = [];
    for (let essai = 0; essai < 900 && poses.length < 34; essai++) {
      const x = cx + (hasard() * 2 - 1) * rx;
      const y = cy + (hasard() * 2 - 1) * ry;
      const r = rayon * (0.8 + hasard() * 0.4);
      if (poses.some((p) => Math.hypot(p.x - x, (p.y - y) / R.etire) < rayon * 0.92)) continue;
      if (feuillage(x, y, r * 0.95) < (R.plein ?? 0.8)) continue;
      poses.push({ x, y, r });
    }
    for (const { x, y, r } of poses) {
      const [u, v] = [(x - cx) / rx, (y - cy) / ry];
      const creux = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u + v * v)));
      const z = 0.03 + profondeur * creux * (0.55 + hasard() * 0.45);
      // Avancé vers la caméra, le bouquet descend à l'écran : on le remonte d'autant, le dessin garde sa silhouette.
      bouquet(x, y, r, z, Y(y) + (R.racines ? z * 0.55 : z * 0.1), u * 0.7, (R.racines ? 1 : 0.88) - 0.09 * v);
      // Son pendant derrière, plus sombre : il arrondit le haut et les côtés quand on se déplace.
      if (v < 0.35) bouquet(x, y, r * 1.05, -0.02 - profondeur * (0.35 + creux * 0.6), Y(y) - 0.05 * (1 - v), u * 0.7, R.racines ? 0.78 : 0.88);
    }
    return f.finir(0.55);
  });
}

// ---------------------------------------------------------------------------
// Lampadaires
// ---------------------------------------------------------------------------

/** `verre` : lignes de la lanterne (elle brille) ; `volutes` : lignes et demi-largeur du fût là où des volutes dépassent. */
const LAMPADAIRES = {
  reverbere_magnolia: { axe: 38, verre: [46, 77], volutes: { lignes: [83, 114], fut: 10, rects: [[0, 84, 30, 32], [46, 84, 32, 32]] } },
  lampadaire_port: { axe: 29.5, verre: [35, 60], clair: 1.5 },
  phare: { axe: 55, verre: [44, 70], clair: 1.15 },
};

/** Lampadaire tourné d'après sa silhouette, de cette largeur, posé sur y = 0. */
export function lampadaire(nom, texture, largeur) {
  const R = LAMPADAIRES[nom];
  if (!R || !texture?.image) return null;
  const { geo, mat } = enCache(`lampadaire|${nom}|${largeur}|${texture.uuid}`, () => {
    const { l, h, plein } = lirePixels(texture.image);
    const f = creerForme(l, h);
    const u = largeur / l;
    const rayons = [];
    for (let y = 0; y < h; y++) {
      let r = 0;
      for (let x = 0; x < l; x++) if (plein(x, y)) r = Math.max(r, Math.abs(x + 0.5 - R.axe) + 0.5);
      const v = R.volutes;
      if (v && y >= v.lignes[0] && y < v.lignes[1]) r = v.fut;
      if (r) rayons.push([y, Math.min(r, R.axe, l - R.axe)]);
    }
    // Une section par changement de largeur : peu de facettes, silhouette exacte.
    const sections = [[rayons[0][0], 0.01]];
    rayons.forEach(([y, r], k) => {
      const suivant = rayons[k + 1];
      const verre = (yy) => yy >= R.verre[0] && yy <= R.verre[1];
      if (!k || r !== rayons[k - 1][1] || !suivant || r !== suivant[1] || verre(y) !== verre(y - 1) || verre(y) !== verre(y + 1)) sections.push([y + (suivant ? 0 : 1), r]);
    });
    f.grille(16, sections.length - 1, (a, b) => {
      const [y, r] = sections[Math.round(b * (sections.length - 1))];
      const angle = (a - 0.5) * Math.PI * 2;
      const verre = y >= R.verre[0] && y <= R.verre[1];
      return {
        p: [Math.sin(angle) * r * u, (h - y) * u, Math.cos(angle) * r * u],
        px: [R.axe + Math.sin(angle) * r * 0.9, y + 0.5],
        t: verre ? 1.7 : (R.clair ?? 1.15),
      };
    });
    if (R.volutes) {
      for (const [x, y, dl, dh] of R.volutes.rects) {
        for (const quart of [0, 1]) {
          for (const e of [-1.5, -0.5, 0.5, 1.5]) {
            f.grille(1, 1, (a, b) => {
              const d = (x + a * dl - R.axe) * u;
              const p = quart ? [e * 1.6 * u, (h - y - b * dh) * u, d] : [d, (h - y - b * dh) * u, e * 1.6 * u];
              return { p, px: [x + a * dl, y + b * dh], t: e === 1.5 ? 1.1 : 0.7 };
            });
          }
        }
      }
    }
    return { geo: f.finir(0.25), mat: new THREE.MeshLambertMaterial({ map: texture, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }) };
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Étals
// ---------------------------------------------------------------------------

/**
 * Lignes de l'image où commence chaque partie : volant du store, bas du volant, marchandises du haut, planche des caisses du
 * haut, marchandises du bas, planche des caisses du bas, comptoir, bas du comptoir, sol.
 */
const LIGNES_ETAL = {
  etal_marche: { volant: 90, basVolant: 122, haut: 148, plancheHaut: 203, bas: 220, plancheBas: 274, comptoir: 294, face: 312, sol: 374 },
  defaut: { volant: 82, basVolant: 114, haut: 119, plancheHaut: 209, bas: 231, plancheBas: 292, comptoir: 313, face: 331, sol: 381 },
};

/** Étal en volume, de cette largeur, posé sur y = 0 ; sa face avant est vers +z. */
export function etalEnVolume(nom, texture, largeur) {
  if (!texture?.image) return null;
  const { geo, mat } = enCache(`etal|${nom}|${largeur}|${texture.uuid}`, () => {
    const { l, h, data, indice, plein } = lirePixels(texture.image);
    const L = LIGNES_ETAL[nom] ?? LIGNES_ETAL.defaut;
    const f = creerForme(l, h);
    const u = largeur / l;
    const X = (px) => (px - l / 2) * u;
    const clarte = (x, y) => {
      let s = 0;
      let n = 0;
      for (let dy = -4; dy <= 4; dy += 2) {
        for (let dx = -4; dx <= 4; dx += 2) {
          n++;
          if (!plein(x + dx, y + dy)) continue;
          const i = indice(x + dx, y + dy);
          s += Math.max(data[i], data[i + 1], data[i + 2]);
        }
      }
      return s / n / 255;
    };
    /** Bande de l'image (y1 → y2) tendue entre deux arêtes [y, z] ; `bosse` : les parties claires avancent. */
    const bande = (x1, x2, y1, y2, haut, bas, { t = 1, bosse = 0, couches = 1, recul = 0.035 } = {}) => {
      const [dy, dz] = [haut[0] - bas[0], haut[1] - bas[1]];
      const n = Math.hypot(dy, dz);
      const [ny, nz] = [-dz / n, dy / n];
      const [gx, gy] = bosse ? [Math.ceil((x2 - x1) / 6), Math.ceil((y2 - y1) / 6)] : [1, 1];
      for (let c = couches - 1; c >= 0; c--) {
        f.grille(c ? 1 : gx, c ? 1 : gy, (a, b) => {
          const [px, py] = [lerp(x1, x2, a), lerp(y1, y2, b)];
          const e = (c ? 0 : bosse * smoothstep(clarte(px, py), 0.35, 0.95)) - c * recul;
          return { p: [X(px), lerp(haut[0], bas[0], b) + ny * e, lerp(haut[1], bas[1], b) + nz * e], px: [px, py], t: c ? 0.6 : t };
        });
      }
    };
    /** Planches de bois tendues sur un côté ou un dessus, prises sur la face du comptoir. */
    const planche = (coins, t) => {
      f.grille(1, 1, (a, b) => {
        const p = [0, 1, 2].map((k) => lerp(lerp(coins[0][k], coins[1][k], a), lerp(coins[3][k], coins[2][k], a), b));
        return { p, px: [lerp(l * 0.33, l * 0.6, a), lerp(L.face + 8, L.sol - 20, b)], t };
      });
    };
    const caisson = (x1, x2, y1, y2, z1, z2) => {
      planche([[x1, y2, z1], [x1, y2, z2], [x1, y1, z2], [x1, y1, z1]], 0.72);
      planche([[x2, y2, z2], [x2, y2, z1], [x2, y1, z1], [x2, y1, z2]], 0.72);
      planche([[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]], 0.85);
      planche([[x2, y2, z1], [x1, y2, z1], [x1, y1, z1], [x2, y1, z1]], 0.6);
    };
    const yComptoir = (L.sol - L.comptoir) * u;
    const yFace = (L.sol - L.face) * u;
    const [avant, milieu, fond] = [0.72, 0.12, -0.62];

    // Comptoir : sa face, son rebord qui dépasse, ses côtés.
    bande(4, l - 4, L.face, L.sol, [yFace, avant], [0, avant]);
    caisson(X(16), X(l - 16), 0, yFace, fond, avant - 0.01);
    bande(0, l, L.comptoir, L.face, [yComptoir, avant + 0.1], [yFace - 0.01, avant + 0.1], { t: 1.05 });
    caisson(X(6), X(l - 6), yFace, yComptoir, fond, avant + 0.095);

    // Caisses du bas, inclinées vers le client.
    const yPlanche = yComptoir + (L.comptoir - L.plancheBas) * u;
    const yHautBas = yPlanche + 0.36;
    bande(0, l, L.plancheBas, L.comptoir, [yPlanche, avant], [yComptoir, avant], { bosse: 0.03 });
    bande(0, l, L.bas, L.plancheBas, [yHautBas, milieu + 0.04], [yPlanche, avant - 0.02], { bosse: 0.17 });
    // Joues des caisses.
    for (const s of [-1, 1]) {
      const x = s * X(l - 12);
      const joue = [[x, yHautBas, milieu], [x, yPlanche, avant - 0.02], [x, yComptoir, avant - 0.02], [x, yComptoir, milieu]];
      planche(joue, 0.75);
    }
    // Étagère du fond et ses caisses.
    const yEtagere = yHautBas + (L.bas - L.plancheHaut) * u;
    bande(38, l - 38, L.plancheHaut, L.bas, [yEtagere, milieu + 0.06], [yHautBas, milieu + 0.06], { bosse: 0.03 });
    caisson(X(38), X(l - 38), yComptoir, yEtagere - 0.02, fond, milieu + 0.05);
    bande(44, l - 44, L.haut, L.plancheHaut, [yEtagere + (L.plancheHaut - L.haut) * u, milieu - 0.12], [yEtagere, milieu + 0.04], { bosse: 0.13, couches: 6 });

    // Poteaux.
    const poteau = (x, z, y1, y2, cote) => {
      const e = 0.08;
      for (const [k, t] of [[0, 1], [1, 0.75], [3, 0.7]]) {
        const angle = (k * Math.PI) / 2;
        f.grille(1, 1, (a, b) => {
          const [d, n] = [(a - 0.5) * 2 * e, e];
          return {
            p: [x + d * Math.cos(angle) + n * Math.sin(angle), lerp(y2, y1, b), z + n * Math.cos(angle) - d * Math.sin(angle)],
            px: [cote < 0 ? lerp(24, 38, a) : lerp(l - 38, l - 24, a), lerp(L.basVolant + 32, L.plancheHaut, b)],
            t,
          };
        });
      }
    };
    const [yBord, zBord, yFaite, zFaite, yDos, zDos] = [2.52, 0.66, 3.12, -0.24, 2.62, -0.92];
    for (const s of [-1, 1]) {
      poteau(s * X(l - 31), milieu, yComptoir, yBord + 0.35, s);
      poteau(s * X(l - 31), fond, 0, yBord + 0.3, s);
    }

    // Store : deux pans qui se creusent entre les poteaux, un volant sur l'avant et les côtés, deux pignons de toile.
    const bas = (a) => [lerp(5, l - 5, a), L.volant];
    const pan = (yb, zb, t) =>
      f.grille(18, 5, (a, b) => {
        const creux = 0.07 * Math.sin(b * Math.PI) + 0.018 * Math.cos(a * Math.PI * 22) * b;
        return {
          p: [lerp(X(lerp(34, l - 34, a)), X(bas(a)[0]), b), lerp(yFaite, yb, b) - creux, lerp(zFaite, zb, b)],
          px: [lerp(lerp(50, l - 50, a), bas(a)[0], b), lerp(21, L.volant, b)],
          t,
        };
      });
    pan(yBord, zBord, 1.04);
    pan(yDos, zDos, 0.8);
    const hVolant = (L.basVolant - L.volant) * u;
    for (const c of [2, 1, 0]) {
      f.grille(36, 2, (a, b) => ({
        p: [X(a * l), yBord - b * hVolant, zBord + 0.02 - c * 0.02 + 0.035 * b * Math.cos(a * Math.PI * 22)],
        px: [a * l, lerp(L.volant, L.basVolant + 1, b)],
        t: c ? 0.6 : 0.98,
      }), (a, b) => plein(a * l, lerp(L.volant, L.basVolant, b)) || b < 0.6);
    }
    for (const s of [-1, 1]) {
      const x = s * X(l - 5);
      const xf = s * X(l - 34);
      f.grille(12, 2, (a, b) => ({
        p: [x, lerp(yDos, yBord, a) - b * hVolant, lerp(zDos, zBord, a)],
        px: [lerp(l * 0.28, l * 0.72, a), lerp(L.volant, L.basVolant + 1, b)],
        t: 0.8,
      }));
      // Pignon : du faîte (en haut) jusqu'au bord.
      f.grille(6, 3, (a, b) => ({
        p: [lerp(xf, x, b), lerp(yFaite, lerp(yDos, yBord, a), b), lerp(zFaite, lerp(zDos, zBord, a), b)],
        px: [lerp(l * 0.28, l * 0.72, a), lerp(24, L.volant, b)],
        t: 0.85,
      }));
      // Pommeau tourné au bout du faîte, comme sur le dessin.
      const profil = [[0, 0.02], [3, 9], [8, 12], [13, 11], [16, 8], [20, 11], [26, 11], [32, 8], [34, 6]];
      const cx = s < 0 ? 35 : l - 35;
      f.grille(12, profil.length - 1, (a, b) => {
        const [y, r] = profil[Math.round(b * (profil.length - 1))];
        const angle = (a - 0.5) * Math.PI * 2;
        return { p: [s * X(l - 35) + Math.sin(angle) * r * u, yFaite + (26 - y) * u, zFaite + Math.cos(angle) * r * u], px: [cx + Math.sin(angle) * r * 0.8, y + 1], t: 1 };
      });
    }
    return { geo: f.finir(0.3), mat: new THREE.MeshLambertMaterial({ map: texture, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }) };
  });
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  const ombre = ombreDouce(largeur * 1.25, 2.6, 0.55);
  ombre.position.x = 0.12;
  g.add(ombre, m);
  return g;
}
