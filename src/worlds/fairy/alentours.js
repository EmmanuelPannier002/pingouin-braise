/**
 * De quoi entourer une ville de quartiers où le joueur ne va pas (pas encore) : murs de pierre, balustrades, portails,
 * escaliers, canaux, et des maisons copiées à partir de quelques modèles. Voir terrassesMagnolia.js et canauxHargeon.js.
 *
 * Tout ce qui se répète est dessiné ensemble (InstancedMesh), par quartier : ce qui est hors de l'écran ne coûte rien.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { filtrerDecor } from '../../engine/textures.js';
import { toile } from './armurerie.js';

const PIERRE = 3.4; // une image de pierre couvre 3,4 unités

/** Le rectangle `r` privé des rectangles `trous`. */
export function decouper(r, trous) {
  return trous.reduce(
    (restes, t) =>
      restes.flatMap((a) => {
        if (t.x1 >= a.x2 || t.x2 <= a.x1 || t.z1 >= a.z2 || t.z2 <= a.z1) return [a];
        const [z1, z2] = [Math.max(a.z1, t.z1), Math.min(a.z2, t.z2)];
        return [
          { x1: a.x1, x2: a.x2, z1: a.z1, z2: z1 },
          { x1: a.x1, x2: a.x2, z1: z2, z2: a.z2 },
          { x1: a.x1, x2: t.x1, z1, z2 },
          { x1: t.x2, x2: a.x2, z1, z2 },
        ].filter((b) => b.x2 - b.x1 > 0.01 && b.z2 - b.z1 > 0.01);
      }),
    [r],
  );
}

/** Les morceaux de la ligne droite `de` → `a` qui restent hors des rectangles `trous` (une porte, un escalier). */
export function couper([x1, z1], [x2, z2], trous) {
  const vertical = x1 === x2;
  const [debut, fin] = vertical ? [z1, z2] : [x1, x2];
  const sens = Math.sign(fin - debut);
  const touche = trous.filter((t) => (vertical ? x1 >= t.x1 && x1 <= t.x2 : z1 >= t.z1 && z1 <= t.z2));
  const bords = touche.map((t) => (vertical ? [t.z1, t.z2] : [t.x1, t.x2])).sort((a, b) => sens * (a[0] - b[0]));
  const morceaux = [];
  let ici = debut;
  for (const [min, max] of bords) {
    const [entree, sortie] = sens > 0 ? [min, max] : [max, min];
    if (sens * (entree - ici) > 0.01 && sens * (fin - entree) > 0) morceaux.push([ici, entree]);
    if (sens * (sortie - ici) > 0) ici = sortie;
  }
  if (sens * (fin - ici) > 0.01) morceaux.push([ici, fin]);
  return morceaux.map(([a, b]) => (vertical ? [[x1, a], [x1, b]] : [[a, z1], [b, z1]]));
}

/** Un groupe d'objets réduit à une forme par matière, et la liste de ses halos (sprites). */
function fondre(objet) {
  objet.updateMatrixWorld(true);
  const lots = new Map();
  const halos = [];
  objet.traverse((o) => {
    if (o.isSprite) halos.push({ mat: o.material, taille: o.scale.x, position: o.getWorldPosition(new THREE.Vector3()) });
    if (!o.isMesh) return;
    const mats = [o.material].flat();
    const source = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const total = source.attributes.position.count;
    const parts = Array.isArray(o.material) ? o.geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const { start, count, materialIndex } of parts) {
      const mat = mats[materialIndex];
      if (!mat || mat.visible === false) continue;
      const fin = Math.min(total, start + count);
      const couleurs = Boolean(mat.vertexColors && source.attributes.color);
      const t = mat.map;
      const cle = [mat.type, t?.source.uuid, t?.repeat.x, t?.repeat.y, t?.offset.x, t?.offset.y, mat.color?.getHex(), mat.side, mat.alphaTest, mat.transparent, mat.opacity, couleurs, o.renderOrder].join('|');
      const geo = new THREE.BufferGeometry();
      for (const [nom, taille] of [['position', 3], ['normal', 3], ['uv', 2], ...(couleurs ? [['color', source.attributes.color.itemSize]] : [])]) {
        const a = source.attributes[nom];
        const donnees = new Float32Array((fin - start) * taille);
        if (a) for (let i = start; i < fin; i++) for (let k = 0; k < taille; k++) donnees[(i - start) * taille + k] = a.getComponent(i, k);
        geo.setAttribute(nom, new THREE.BufferAttribute(donnees, taille));
      }
      geo.applyMatrix4(o.matrixWorld);
      if (!lots.has(cle)) lots.set(cle, { mat, geos: [], ordre: o.renderOrder });
      lots.get(cle).geos.push(geo);
    }
  });
  return { halos, formes: [...lots.values()].map(({ mat, geos, ordre }) => ({ mat, ordre, geo: mergeGeometries(geos) })) };
}

/** Le quartier d'une place : à l'ouest, à l'est, et plus au nord ; chacun se dessine seulement s'il est à l'écran. */
const quartier = ({ x, z }) => `${x < 0 ? 'o' : 'e'}${z < -29 ? 'n' : ''}`;

/** Des copies d'un objet, une par place { x, y?, z, tour? }. */
function copier(scene, objet, places) {
  if (!objet || !places.length) return;
  const { formes, halos } = fondre(objet);
  const repere = new THREE.Object3D();
  const matrice = (p) => {
    repere.position.set(p.x, p.y ?? 0, p.z);
    repere.rotation.y = p.tour ?? 0;
    repere.updateMatrix();
    return repere.matrix;
  };
  const groupes = new Map();
  for (const p of places) groupes.set(quartier(p), [...(groupes.get(quartier(p)) ?? []), p]);
  for (const groupe of groupes.values()) {
    for (const { mat, geo, ordre } of formes) {
      const m = new THREE.InstancedMesh(geo, mat, groupe.length);
      groupe.forEach((p, i) => m.setMatrixAt(i, matrice(p)));
      m.renderOrder = ordre;
      m.computeBoundingSphere();
      scene.add(m);
    }
  }
  // Les lueurs des lanternes : un seul nuage de points par lueur du modèle.
  for (const h of halos) {
    const points = places.map((p) => h.position.clone().applyMatrix4(matrice(p)));
    // (un point de taille 1 paraît tan(19°) fois plus petit qu'un sprite de taille 1, avec la caméra de l'exploration)
    const mat = new THREE.PointsMaterial({ map: h.mat.map, color: h.mat.color, size: h.taille / Math.tan(THREE.MathUtils.degToRad(19)), blending: h.mat.blending, depthWrite: false, transparent: true });
    scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(points), mat));
  }
}

/** Le dessus d'une marche : de longues dalles claires, le nez usé et brillant côté ville. `decale` change les joints. */
export function dalleDeMarche(largeur, decale) {
  return toile(Math.round(largeur * 20), 16, (ctx, l, h) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < l; x++) {
        const grain = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + decale * 37.7) * 43758.5453) % 1;
        const c = 196 + Math.floor(grain * 3) * 9 - (y < 3 ? 26 : 0);
        ctx.fillStyle = `rgb(${c}, ${c - 14}, ${c - 42})`;
        ctx.fillRect(x, y, 1, 1);
      }
    ctx.fillStyle = '#7d6a50';
    for (let x = decale % 2 ? 24 : 46; x < l; x += 47) ctx.fillRect(x, 0, 1, h);
    ctx.fillStyle = '#f6ecd4';
    ctx.fillRect(0, h - 3, l, 2);
  }).map;
}

/**
 * Les outils pour bâtir des alentours dans `scene`.
 * @param o  { pierre() → matière de pierre (image de 3,4 unités), quai(rx, ry) → matière du bord de quai }
 */
export function creerAlentours(scene, o) {
  const fer = new THREE.MeshLambertMaterial({ color: '#2b3140' });
  const or = new THREE.MeshLambertMaterial({ color: '#c99a3a' });
  const maconnerie = new Map(); // un groupe par quartier, fondu à la fin
  const matieres = new Map();
  const pierre = (teinte) => {
    if (!matieres.has(teinte)) {
      const m = o.pierre();
      m.color.set(teinte);
      matieres.set(teinte, m);
    }
    return matieres.get(teinte);
  };
  const [MUR, CONTREFORT, CLAIR, SOCLE] = ['#dcd8cf', '#c9c4ba', '#f4efe4', '#d0cbc0'].map(pierre);
  const LISSE = new THREE.MeshLambertMaterial({ color: '#c9b690' });

  /** Un bloc de pierre : l'image garde partout la même taille de pierres. */
  function bloc(l, h, p, mat) {
    const geo = new THREE.BoxGeometry(l, h, p);
    const uv = geo.attributes.uv;
    [[p, h], [p, h], [l, p], [l, p], [l, h], [l, h]].forEach(([a, b], face) => {
      for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, (uv.getX(i) * a) / PIERRE, (uv.getY(i) * b) / PIERRE);
    });
    return new THREE.Mesh(geo, mat);
  }
  const poser = (objet, x, y, z, tour = 0) => {
    objet.position.set(x, y, z);
    objet.rotation.y = tour;
    const cle = quartier({ x, z });
    if (!maconnerie.has(cle)) maconnerie.set(cle, new THREE.Group());
    maconnerie.get(cle).add(objet);
    return objet;
  };
  const barreau = (l, h, p, mat) => new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat);

  function pilier(h, portail) {
    const g = new THREE.Group();
    const ajouter = (m, y) => ((m.position.y = y), g.add(m));
    ajouter(bloc(0.86, 0.3, 0.86, SOCLE), 0.15);
    ajouter(bloc(0.7, h, 0.7, MUR), h / 2);
    ajouter(bloc(0.94, 0.14, 0.94, CLAIR), h + 0.03);
    ajouter(bloc(0.76, 0.12, 0.76, SOCLE), h + 0.16);
    ajouter(new THREE.Mesh(new THREE.SphereGeometry(portail ? 0.24 : 0.22, 12, 8), LISSE), h + 0.42);
    return g;
  }

  /** Une travée de longueur l, le long de x, centrée : balustrade de pierre, ou battant de portail en fer forgé. */
  function travee(type, l) {
    const g = new THREE.Group();
    const ajouter = (m, x, y) => (m.position.set(x, y, 0), g.add(m));
    if (type === 'balustrade') {
      ajouter(bloc(l, 0.28, 0.5, SOCLE), 0, 0.14);
      ajouter(bloc(l, 0.18, 0.54, CLAIR), 0, 1.12);
      const profil = [[0.13, 0], [0.08, 0.12], [0.16, 0.32], [0.07, 0.6], [0.13, 0.75]].map(([r, y]) => new THREE.Vector2(r, y));
      const forme = new THREE.LatheGeometry(profil, 6);
      const n = Math.round(l / 0.46);
      for (let i = 0; i < n; i++) ajouter(new THREE.Mesh(forme, LISSE), -l / 2 + ((i + 0.5) * l) / n, 0.28);
      return g;
    }
    for (const y of [0.26, 2.3]) ajouter(barreau(l, 0.08, 0.08, fer), 0, y);
    const n = 2 * Math.round(l / 0.6);
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + ((i + 0.5) * l) / n;
      const haut = 2.6 + 0.7 * Math.cos((x / l) * Math.PI); // le haut monte en arc vers le milieu
      ajouter(barreau(0.065, haut - 0.08, 0.065, fer), x, (haut + 0.08) / 2);
      ajouter(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 5), or), x, haut + 0.1);
      if (i % 2 === 0) ajouter(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 5, 10), fer), x + l / n / 2, 2.12);
    }
    // Le montant du milieu, où les deux battants se ferment, et la serrure.
    ajouter(barreau(0.12, 3.1, 0.12, fer), 0, 1.6);
    ajouter(barreau(0.34, 0.4, 0.16, or), 0, 1.25);
    return g;
  }

  const travees = new Map();
  const piliers = [];
  /** Un séparateur en ligne droite, découpé en travées entre des piliers. */
  function ligne(type, [x1, z1], [x2, z2], y = 0) {
    const longueur = Math.hypot(x2 - x1, z2 - z1);
    const n = type === 'portail' ? 1 : Math.max(1, Math.round(longueur / 4));
    const l = longueur / n;
    const tour = -Math.atan2(z2 - z1, x2 - x1);
    // (les longueurs voisines partagent le même modèle, étiré d'un rien)
    const cle = `${type}|${l.toFixed(1)}`;
    if (!travees.has(cle)) travees.set(cle, { objet: travee(type, l), places: [] });
    for (let i = 0; i <= n; i++) {
      const place = (t) => ({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, y, tour });
      const p = place(i / n);
      const haut = type === 'portail' ? 2.7 : 1.25;
      const voisin = piliers.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.6 && q.y === y);
      if (!voisin) piliers.push({ ...p, haut });
      else voisin.haut = Math.max(voisin.haut, haut);
      if (i < n) travees.get(cle).places.push(place((i + 0.5) / n));
    }
  }

  /** Un mur de soutènement de `de` à `a`, tourné vers la droite de ce trajet : corniche et contreforts. */
  function mur([x1, z1], [x2, z2], bas, y, { contreforts = true } = {}) {
    const long = Math.hypot(x2 - x1, z2 - z1);
    const tour = -Math.atan2(z2 - z1, x2 - x1);
    const h = y - bas;
    // Un point du mur : `t` le long, `d` vers l'extérieur.
    const point = (t, d) => [(x1 + x2) / 2 + Math.cos(tour) * t + Math.sin(tour) * d, (z1 + z2) / 2 - Math.sin(tour) * t + Math.cos(tour) * d];
    const assise = (l, haut, p, mat, t, d, yc) => {
      const [x, z] = point(t, d);
      poser(bloc(l, haut, p, mat), x, yc, z, tour);
    };
    assise(long, h - 0.02, 0.4, MUR, 0, -0.2, bas + (h - 0.02) / 2);
    assise(long, 0.4, 0.24, SOCLE, 0, 0.06, bas + 0.2);
    assise(long + 0.1, 0.2, 0.62, CLAIR, 0, -0.08, y - 0.08);
    const n = contreforts ? Math.max(1, Math.round(long / 4.2)) : 0;
    for (let i = 0; i < n; i++) {
      const t = -long / 2 + ((i + 0.5) * long) / n;
      assise(0.8, h - 0.5, 0.42, CONTREFORT, t, 0.1, bas + (h - 0.5) / 2);
      assise(0.96, 0.18, 0.54, CLAIR, t, 0.1, y - 0.42);
    }
  }

  /** Un escalier de pierre : `n` marches de profondeur `pas`, entre deux murets à gradins. sens : 'o', 'e' ou 'n'. */
  function escalier({ x, z, largeur, sens, bas, y }, n, pas) {
    const g = new THREE.Group();
    const h = y - bas;
    const demi = largeur / 2;
    const sombre = new THREE.MeshLambertMaterial({ color: '#8f7a5c' });
    const claire = new THREE.MeshLambertMaterial({ color: '#d8c8a4' });
    const dalles = [0, 1].map((k) => new THREE.MeshLambertMaterial({ color: '#fff0d6', map: filtrerDecor(dalleDeMarche(largeur, k), { grosPixels: true }) }));
    for (let k = 0; k < n; k++) {
      const haut = ((k + 1) * h) / n;
      const zc = -(k + 0.5) * pas;
      const corps = barreau(largeur, haut - 0.1, pas, sombre);
      corps.position.set(0, (haut - 0.1) / 2, zc);
      const dalle = barreau(largeur, 0.1, pas + 0.08, claire);
      dalle.position.set(0, haut - 0.05, zc + 0.04);
      const dessus = new THREE.Mesh(new THREE.PlaneGeometry(largeur, pas + 0.08), dalles[k % 2]);
      dessus.rotation.x = -Math.PI / 2;
      dessus.position.set(0, haut + 0.004, zc + 0.04);
      g.add(corps, dalle, dessus);
    }
    const gradins = 4;
    const p = (n * pas) / gradins;
    for (const s of [-1, 1]) {
      for (let k = 0; k < gradins; k++) {
        const haut = ((k + 1) * h) / gradins + 0.5;
        const muret = bloc(0.44, haut, p, MUR);
        muret.position.set(s * (demi + 0.18), haut / 2, -(k + 0.5) * p);
        const dessus = bloc(0.6, 0.14, p + 0.06, CLAIR);
        dessus.position.set(s * (demi + 0.18), haut + 0.05, -(k + 0.5) * p);
        g.add(muret, dessus);
      }
    }
    poser(g, x, bas, z, { n: 0, o: Math.PI / 2, e: -Math.PI / 2 }[sens]);
  }

  /** Le mur de quai qui descend dans l'eau, de `de` à `a`. */
  function quai([x1, z1], [x2, z2]) {
    const long = Math.hypot(x2 - x1, z2 - z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(long, 1, 0.5), o.quai(long / 1.5, 1.2));
    m.position.set((x1 + x2) / 2, -0.46, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    scene.add(m);
  }

  return {
    ligne, mur, escalier, quai,
    copier: (objet, places) => copier(scene, objet, places),
    /** Des maisons réparties entre quelques modèles. */
    lotir(modeles, places) {
      // Sans carte de relief (leurs éléments sont déjà en volume) : un mur vu par la tranche y donnait un pixel invalide,
      // que le halo du rendu étalait en grande tache blanche.
      for (const m of modeles) {
        m.traverse((objet) => {
          for (const mat of objet.isMesh ? [objet.material].flat() : []) mat.bumpMap = null;
        });
      }
      const lots = modeles.map(() => []);
      places.forEach((p, i) => lots[(i * 3 + Math.round(Math.abs(p.x))) % modeles.length].push(p));
      lots.forEach((lot, i) => copier(scene, modeles[i], lot));
    },
    /** À appeler une fois tout posé : la maçonnerie, les travées et les piliers sont dessinés ensemble. */
    finir() {
      for (const g of maconnerie.values()) for (const { mat, geo } of fondre(g).formes) scene.add(new THREE.Mesh(geo, mat));
      for (const { objet, places } of travees.values()) copier(scene, objet, places);
      for (const haut of new Set(piliers.map((p) => p.haut))) copier(scene, pilier(haut, haut > 1.5), piliers.filter((p) => p.haut === haut));
    },
  };
}

/** Rotation d'une maison dont le modèle regarde le sud. */
export const TOUR = { sud: 0, est: Math.PI / 2, ouest: -Math.PI / 2 };
