/**
 * Un lieu où l'on suit un sentier (bois, montagne) : on marche à moins de `largeur` du sentier et dans les
 * clairières ; au-delà, le décor marque la limite. Sert aux collisions, au dessin du sol et à la plantation.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { creerHasard } from '../../combat/hasard.js';

function distanceSegment(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** @param {{ lignes: [x, z][][], largeur: number, clairieres: {x, z, r}[] }} o */
export function creerSentier({ lignes, largeur, clairieres }) {
  /** Distance au milieu du sentier (détours compris). */
  const distance = (x, z) => {
    let d = Infinity;
    for (const ligne of lignes) for (let k = 1; k < ligne.length; k++) d = Math.min(d, distanceSegment(x, z, ligne[k - 1], ligne[k]));
    return d;
  };
  /** Distance à la zone où l'on marche (négative : on est dedans). */
  const hors = (x, z) => {
    let d = distance(x, z) - largeur;
    for (const c of clairieres) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
    return d;
  };
  return { distance, hors };
}

/**
 * Le sentier peint sur un calque transparent, aux bords irréguliers.
 * `dedans(x, z)` : négatif sur le sentier ; `couleurs` : 4 teintes [r, v, b] ; `bord` : teinte du liseré ;
 * `pas` : taille des carreaux du sol, s'il a du relief (`epouserRelief`).
 */
export function calqueSentier({ x1, z1, x2, z2 }, { dedans, couleurs, bord, graine = 5, pas }) {
  const PX = 16;
  const l = (x2 - x1) * PX;
  const h = (z2 - z1) * PX;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  const img = ctx.createImageData(l, h);
  const hasard = creerHasard(graine);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < l; i++) {
      const x = x1 + i / PX;
      const z = z1 + j / PX;
      const vague = Math.sin(x * 2.1 + z * 0.7) * 0.18 + Math.sin(z * 2.9 - x) * 0.14 + (hasard() - 0.5) * 0.3;
      const d = dedans(x, z) + vague;
      if (d > 0) continue;
      const c = d > -0.14 ? bord : couleurs[Math.floor(hasard() * hasard() * 4)];
      img.data.set([...c, 255], (j * l + i) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(toile);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1, ...(pas ? [(x2 - x1) / pas, (z2 - z1) / pas] : [])), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
  m.receiveShadow = true;
  return m;
}
