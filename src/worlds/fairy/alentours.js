/**
 * Les alentours d'une ville : des quartiers entiers derrière un séparateur que le joueur ne franchit pas.
 *  - canaux : des bras d'eau entre deux quais ;
 *  - terrasses : la ville monte en gradins, derrière des murs de soutènement et des balustrades ;
 *  - grilles : un muret, une grille en fer forgé et une haie, puis des rues au même niveau.
 *
 * Les maisons lointaines sont des copies de quelques modèles (InstancedMesh) : une centaine de maisons coûte
 * à peu près autant à dessiner que les modèles seuls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Un groupe d'objets réduit à une forme par matière. */
function fondre(objet) {
  objet.updateMatrixWorld(true);
  const lots = new Map();
  objet.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const mats = [o.material].flat();
    const source = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const total = source.attributes.position.count;
    const parts = Array.isArray(o.material) ? o.geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const { start, count, materialIndex } of parts) {
      const mat = mats[materialIndex];
      if (!mat || mat.visible === false) continue;
      const fin = Math.min(total, start + count);
      const couleurs = Boolean(mat.vertexColors && source.attributes.color);
      const r = mat.map?.repeat;
      const cle = [mat.type, mat.map?.source.uuid, r?.x, r?.y, mat.map?.offset.x, mat.map?.offset.y, mat.color?.getHex(), mat.side, mat.alphaTest, mat.transparent, mat.opacity, couleurs].join('|');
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
  return [...lots.values()].map(({ mat, geos, ordre }) => ({ mat, ordre, geo: mergeGeometries(geos) }));
}

/** Des copies d'un objet, une par place { x, y, z, tour, echelle }. */
function copier(scene, objet, places) {
  if (!objet || !places.length) return;
  const repere = new THREE.Object3D();
  for (const { mat, geo, ordre } of fondre(objet)) {
    const m = new THREE.InstancedMesh(geo, mat, places.length);
    places.forEach((p, i) => {
      repere.position.set(p.x, p.y ?? 0, p.z);
      repere.rotation.y = p.tour ?? 0;
      repere.scale.setScalar(p.echelle ?? 1);
      repere.updateMatrix();
      m.setMatrixAt(i, repere.matrix);
    });
    m.renderOrder = ordre;
    m.frustumCulled = false;
    scene.add(m);
  }
}

/** Le rectangle `r` privé des rectangles `trous`. */
export function decouper(r, trous) {
  let restes = [r];
  for (const t of trous) {
    restes = restes.flatMap((a) => {
      if (t.x1 >= a.x2 || t.x2 <= a.x1 || t.z1 >= a.z2 || t.z2 <= a.z1) return [a];
      const [z1, z2] = [Math.max(a.z1, t.z1), Math.min(a.z2, t.z2)];
      return [
        { x1: a.x1, x2: a.x2, z1: a.z1, z2: z1 },
        { x1: a.x1, x2: a.x2, z1: z2, z2: a.z2 },
        { x1: a.x1, x2: t.x1, z1, z2 },
        { x1: t.x2, x2: a.x2, z1, z2 },
      ].filter((b) => b.x2 - b.x1 > 0.01 && b.z2 - b.z1 > 0.01);
    });
  }
  return restes;
}

/**
 * @param o  { matiere(nom, rx, ry), pierre(l, h, teinte), sol(nom, rect, y), eau() → matière }
 */
export function creerAlentours(scene, o) {
  const fer = new THREE.MeshLambertMaterial({ color: '#2b3140' });
  const or = new THREE.MeshLambertMaterial({ color: '#d9a93e' });
  const joindre = (objet, x, z, y = 0) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };
  const bloc = (l, h, p, mat) => new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat);

  function pilier(h, dore = false) {
    const g = new THREE.Group();
    const corps = bloc(0.7, h, 0.7, o.pierre(0.7, h, '#c4bcab'));
    corps.position.y = h / 2;
    const pied = bloc(0.86, 0.3, 0.86, o.pierre(0.86, 0.3, '#b3ab9b'));
    pied.position.y = 0.15;
    const chapeau = bloc(0.92, 0.2, 0.92, o.pierre(0.92, 0.3, '#ddd5c4'));
    chapeau.position.y = h + 0.1;
    const boule = new THREE.Mesh(new THREE.SphereGeometry(dore ? 0.2 : 0.25, 14, 10), dore ? fer : o.pierre(0.6, 0.6, '#ddd5c4'));
    boule.position.y = h + 0.42;
    g.add(pied, corps, chapeau, boule);
    return g;
  }

  /** Une travée de séparateur de longueur l, le long de x, centrée. */
  function travee(type, l) {
    const g = new THREE.Group();
    if (type === 'balustrade') {
      const bas = bloc(l, 0.28, 0.5, o.pierre(l, 0.3, '#b9b1a0'));
      bas.position.y = 0.14;
      const main = bloc(l, 0.2, 0.52, o.pierre(l, 0.3, '#ddd5c4'));
      main.position.y = 1.12;
      g.add(bas, main);
      const profil = [[0.09, 0], [0.13, 0.05], [0.08, 0.12], [0.16, 0.3], [0.13, 0.45], [0.07, 0.62], [0.12, 0.7], [0.12, 0.75]].map(([r, y]) => new THREE.Vector2(r, y));
      const forme = new THREE.LatheGeometry(profil, 8);
      const n = Math.round(l / 0.44);
      const mat = new THREE.MeshLambertMaterial({ color: '#c2ab84' });
      for (let i = 0; i < n; i++) {
        const b = new THREE.Mesh(forme, mat);
        b.position.set(-l / 2 + ((i + 0.5) * l) / n, 0.28, 0);
        g.add(b);
      }
      return g;
    }
    // Grille : un muret, deux traverses, des barreaux à pointe dorée.
    const portail = type === 'portail';
    const h = portail ? 2.7 : 2;
    const muret = portail ? 0.08 : 0.62;
    if (!portail) {
      const bas = bloc(l, 0.55, 0.48, o.pierre(l, 0.55, '#b9b1a0'));
      bas.position.y = 0.275;
      const dessus = bloc(l, 0.12, 0.6, o.pierre(l, 0.3, '#ddd5c4'));
      dessus.position.y = 0.6;
      g.add(bas, dessus);
    }
    for (const y of [muret + 0.18, h - 0.3]) {
      const t = bloc(l, 0.07, 0.07, fer);
      t.position.y = y;
      g.add(t);
    }
    const n = Math.round(l / 0.3);
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + ((i + 0.5) * l) / n;
      // Le haut d'un portail monte en arc vers le milieu.
      const haut = h + (portail ? 0.7 * Math.cos((x / l) * Math.PI) : 0);
      const b = bloc(0.06, haut - muret, 0.06, fer);
      b.position.set(x, (haut + muret) / 2, 0);
      const pointe = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 6), or);
      pointe.position.set(x, haut + 0.1, 0);
      g.add(b, pointe);
      if (i % 2 === 0) {
        const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 5, 12), fer);
        anneau.position.set(x + l / n / 2, h - 0.46, 0);
        g.add(anneau);
      }
    }
    return g;
  }

  const travees = new Map();
  const piliers = [];
  const noter = (cle, objet, place) => {
    if (!travees.has(cle)) travees.set(cle, { objet, places: [] });
    travees.get(cle).places.push(place);
  };
  /** Un séparateur en ligne droite, découpé en travées entre des piliers. */
  function ligne(type, [x1, z1], [x2, z2], y = 0, pas = 4) {
    const longueur = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.round(longueur / pas));
    const l = longueur / n;
    const tour = -Math.atan2(z2 - z1, x2 - x1);
    const cle = `${type}|${l.toFixed(2)}`;
    for (let i = 0; i <= n; i++) {
      const place = (t) => ({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, y, tour });
      const p = place(i / n);
      if (!piliers.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.5)) piliers.push({ ...p, haut: type === 'portail' ? 2.9 : type === 'grille' ? 2 : 1.3 });
      if (i < n) noter(cle, travees.get(cle)?.objet ?? travee(type, l), place((i + 0.5) / n));
    }
  }

  /** Un bras de canal : rectangle d'eau, ses murs de quai sur les côtés donnés ('o', 'e', 'n', 's'). */
  function canal(r, cotes, niveau = -0.61) {
    const [l, p] = [r.x2 - r.x1, r.z2 - r.z1];
    // (un simple mur de quai n'a pas d'eau à lui)
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(l, p), o.eau(r));
    lit.rotation.x = -Math.PI / 2;
    if (l > 0.1 && p > 0.1) joindre(lit, (r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2, niveau);
    for (const c of cotes) {
      const vertical = c === 'o' || c === 'e';
      const long = vertical ? p : l;
      const quai = bloc(long, 1, 0.5, o.matiere('bord_canal', long / 1.5, 1.2));
      if (vertical) quai.rotation.y = Math.PI / 2;
      joindre(quai, vertical ? (c === 'o' ? r.x1 : r.x2) : (r.x1 + r.x2) / 2, vertical ? (r.z1 + r.z2) / 2 : c === 'n' ? r.z1 : r.z2, -0.46);
    }
  }

  /** Une terrasse pavée : le dessus, et ses murs de soutènement avec une corniche. */
  function terrasse(r, y, bas = 0, cotes = ['s']) {
    o.sol('sol_paves', r, y);
    const [l, p] = [r.x2 - r.x1, r.z2 - r.z1];
    const h = y - bas;
    for (const [cote, long, x, z, tour] of [
      ['s', l, (r.x1 + r.x2) / 2, r.z2, 0],
      ['o', p, r.x1, (r.z1 + r.z2) / 2, -Math.PI / 2],
      ['e', p, r.x2, (r.z1 + r.z2) / 2, Math.PI / 2],
    ]) {
      if (!cotes.includes(cote)) continue;
      const mur = new THREE.Mesh(new THREE.PlaneGeometry(long, h), o.pierre(long, h, '#b5ad9d'));
      mur.rotation.y = tour;
      joindre(mur, x, z, bas + h / 2);
      const corniche = bloc(long, 0.22, 0.55, o.pierre(long, 0.4, '#d2cab9'));
      corniche.rotation.y = tour;
      joindre(corniche, x, z, y - 0.08);
      // Des contreforts qui sortent du mur, tous les six mètres environ.
      const n = Math.max(1, Math.round(long / 6));
      for (let i = 0; i < n; i++) {
        const t = -long / 2 + ((i + 0.5) * long) / n;
        const c = bloc(0.9, h - 0.15, 0.5, o.pierre(0.9, h, '#a8a090'));
        c.rotation.y = tour;
        joindre(c, x + Math.cos(tour) * t, z - Math.sin(tour) * t, bas + (h - 0.15) / 2);
      }
    }
  }

  /** Un escalier de pierre qui monte vers `sens` ('o', 'e', 'n'), depuis le pied (x, z). */
  function escalier(x, z, largeur, hauteur, sens, bas = 0) {
    const n = Math.round(hauteur / 0.25);
    const g = new THREE.Group();
    const claire = new THREE.MeshLambertMaterial({ color: '#9c8a68' });
    const bord = new THREE.MeshLambertMaterial({ color: '#d2bd92' });
    const sombre = o.pierre(largeur, 0.3, '#8f887a');
    for (let i = 0; i < n; i++) {
      const h = ((i + 1) * hauteur) / n;
      const marche = new THREE.Mesh(new THREE.BoxGeometry(largeur, h, 0.42), [sombre, sombre, claire, sombre, sombre, sombre]);
      marche.position.set(0, h / 2, -(i + 0.5) * 0.4);
      const nez = bloc(largeur, 0.07, 0.1, bord);
      nez.position.set(0, h - 0.03, -i * 0.4 + 0.02);
      g.add(marche, nez);
    }
    for (const s of [-1, 1]) {
      const long = n * 0.4;
      const rampe = bloc(0.4, 0.5, Math.hypot(long, hauteur) + 0.2, o.pierre(long, 0.5, '#cbc3b2'));
      rampe.position.set(s * (largeur / 2 + 0.15), hauteur / 2 + 0.35, -long / 2);
      rampe.rotation.x = Math.atan2(hauteur, long);
      g.add(rampe);
    }
    g.rotation.y = { n: 0, o: Math.PI / 2, e: -Math.PI / 2 }[sens];
    joindre(g, x, z, bas);
    return n * 0.4;
  }

  return {
    ligne, canal, terrasse, escalier,
    copier: (objet, places) => copier(scene, objet, places),
    /** À appeler une fois tout posé : les travées et les piliers identiques sont dessinés ensemble. */
    finir() {
      for (const { objet, places } of travees.values()) copier(scene, objet, places);
      for (const haut of new Set(piliers.map((p) => p.haut))) copier(scene, pilier(haut, haut > 1.5), piliers.filter((p) => p.haut === haut));
    },
  };
}
