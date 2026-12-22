/**
 * Donner de l'épaisseur à une image découpée (demande d'Emmanuel : « je veux du relief »). La forme de l'image est
 * extrudée : une face avant, et des tranches sur tout son contour (trous compris), qui reprennent les couleurs du bord.
 * On superpose ensuite plusieurs morceaux, plus ou moins en avant : corniche, piliers, socle, rideaux…
 */
import * as THREE from 'three';

const pixels = new WeakMap();
const geometries = new Map();

/** Les pixels d'une texture (lus une seule fois). */
function lire(texture) {
  const { image } = texture;
  if (pixels.has(image)) return pixels.get(image);
  const t = document.createElement('canvas');
  t.width = image.width;
  t.height = image.height;
  const ctx = t.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const lu = { l: t.width, h: t.height, donnees: ctx.getImageData(0, 0, t.width, t.height).data };
  pixels.set(image, lu);
  return lu;
}

/** Les tranches du contour : pour chaque bord de pixel, des bandes en profondeur prises juste à l'intérieur de l'image. */
function contour({ l, h, donnees }, u, profondeur) {
  const plein = (x, y) => x >= 0 && y >= 0 && x < l && y < h && donnees[(y * l + x) * 4 + 3] > 127;
  const positions = [];
  const normales = [];
  const uvs = [];
  const indices = [];
  const pas = 10; // pixels d'image par bande
  const bandes = Math.max(1, Math.round(profondeur / u / pas));
  const X = (x) => (x - l / 2) * u;
  const Y = (y) => (h - y) * u;
  // nx, ny : vers l'extérieur (dans l'image, y vers le bas) ; a → b : le bord, sur un ou plusieurs pixels.
  const bord = (x, y, nx, ny, long) => {
    const dedans = (d) => {
      while (d > 0 && !plein(x - nx * d, y - ny * d)) d--;
      return d;
    };
    const [d1, d2] = [dedans(5), dedans(12)];
    const a = nx ? [x + (nx > 0 ? 1 : 0), y] : [x, y + (ny > 0 ? 1 : 0)];
    const b = nx ? [a[0], y + long] : [x + long, a[1]];
    for (let k = 0; k < bandes; k++) {
      const n = positions.length / 3;
      for (const [p, t, dz] of [[a, 0, 0], [b, long, 0], [b, long, 1], [a, 0, 1]]) {
        positions.push(X(p[0]), Y(p[1]), profondeur * (1 - (k + dz) / bandes));
        normales.push(nx, -ny, 0);
        // Une bande sur deux est en miroir : pas de raccord visible.
        const d = (k + dz) % 2 ? d2 : d1;
        const px = nx ? x - nx * d + 0.5 : x + t;
        const py = nx ? y + t : y - ny * d + 0.5;
        uvs.push(px / l, 1 - py / h);
      }
      indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  };
  for (const n of [-1, 1]) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < l; x++) {
        if (!plein(x, y) || plein(x, y + n)) continue;
        const x0 = x;
        while (x + 1 < l && plein(x + 1, y) && !plein(x + 1, y + n)) x++;
        bord(x0, y, 0, n, x - x0 + 1);
      }
    }
    for (let x = 0; x < l; x++) {
      for (let y = 0; y < h; y++) {
        if (!plein(x, y) || plein(x + n, y)) continue;
        const y0 = y;
        while (y + 1 < h && plein(x, y + 1) && !plein(x + n, y + 1)) y++;
        bord(x, y0, n, 0, y - y0 + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

/** Face avant ; avec `bosses`, ses parties claires avancent et ses plis sombres reculent (rideaux, coussins). */
function face({ l, h, donnees }, u, profondeur, bosses) {
  const pas = 3;
  const [nx, ny] = bosses ? [Math.ceil(l / pas), Math.ceil(h / pas)] : [1, 1];
  const g = new THREE.PlaneGeometry(l * u, h * u, nx, ny);
  g.translate(0, (h * u) / 2, profondeur);
  if (!bosses) return g;
  const clarte = (cx, cy) => {
    let somme = 0;
    let n = 0;
    for (let y = Math.max(0, cy - 4); y <= Math.min(h - 1, cy + 4); y += 2) {
      for (let x = Math.max(0, cx - 2); x <= Math.min(l - 1, cx + 2); x++) {
        const i = (y * l + x) * 4;
        if (donnees[i + 3] < 128) continue;
        somme += donnees[i] + donnees[i + 1] + donnees[i + 2];
        n++;
      }
    }
    return n ? somme / n / 765 : 0.5;
  };
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const c = clarte(Math.round(g.attributes.uv.getX(i) * (l - 1)), Math.round((1 - g.attributes.uv.getY(i)) * (h - 1)));
    p.setZ(i, profondeur + bosses * THREE.MathUtils.clamp((c - 0.5) * 3, -0.5, 1));
  }
  g.computeVertexNormals();
  return g;
}

/**
 * @param {THREE.Texture} texture image découpée (ou morceau d'image)
 * @param {{ largeur: number, profondeur: number, bosses?: number, eclat?: number }} o
 *   L'objet est posé sur y = 0, centré en x ; son dos est en z = 0 et sa face avant en z = profondeur.
 */
export function enRelief(texture, { largeur, profondeur, bosses = 0, eclat = 0 }) {
  if (!texture?.image) return null;
  const lu = lire(texture);
  const u = largeur / lu.l;
  const cle = `${texture.uuid}|${largeur}|${profondeur}|${bosses}`;
  if (!geometries.has(cle)) geometries.set(cle, [face(lu, u, profondeur, bosses), contour(lu, u, profondeur)]);
  const [avant, tranches] = geometries.get(cle);
  const lumiere = eclat ? { emissive: new THREE.Color(0xffffff), emissiveMap: texture, emissiveIntensity: eclat } : {};
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(avant, new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.5, alphaToCoverage: true, ...lumiere })),
    new THREE.Mesh(tranches, new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide, ...lumiere })),
  );
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
}

/**
 * Un meuble fait de plusieurs couches découpées dans une même image.
 * `couches` : [[x, y, l, h] dans l'image, z du dos, profondeur, bosses?]. L'image entière mesure `largeur`, posée sur y = 0.
 */
export function meubleEnCouches(o, nom, texture, largeur, couches) {
  if (!texture?.image) return null;
  const { width: l, height: h } = texture.image;
  const u = largeur / l;
  const g = new THREE.Group();
  for (const [[x, y, dl, dh], z, profondeur, bosses] of couches) {
    const m = enRelief(o.morceau(nom, [x, y, dl, dh]), { largeur: dl * u, profondeur, bosses });
    m.position.set((x + dl / 2 - l / 2) * u, (h - y - dh) * u, z);
    g.add(m);
  }
  return g;
}
