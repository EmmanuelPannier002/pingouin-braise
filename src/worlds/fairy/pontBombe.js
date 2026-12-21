/**
 * Pont de pierre bombé (forme dans profilPont.js) : tablier pavé, arche ouverte sur le canal,
 * claveaux en relief, parapets qui suivent la courbe et piliers aux quatre coins.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { filtrerDecor } from '../../engine/textures.js';
import { hauteurArche, hauteurTablier, PONT } from './profilPont.js';

const PAS = 36; // facettes de la courbe
const PIXELS = 160; // pixels de pierre par unité

/** Deux rangs de pierres du quai, sans les anneaux d'amarrage ni la mousse, pour pouvoir les répéter. */
function texturePierres(quai) {
  const src = quai.image;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 76;
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 27, 256, 37, 0, 0, 256, 37);
  ctx.drawImage(src, 0, 143, 256, 39, 0, 37, 256, 39);
  const tex = new THREE.CanvasTexture(c);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(PIXELS / c.width, PIXELS / c.height); // les UV sont en unités du monde
  return tex;
}

/** Points de la courbe du tablier, décalée de `dy`, du nord au sud. */
function courbe(dy) {
  return Array.from({ length: PAS + 1 }, (_, i) => {
    const z = PONT.z1 + ((PONT.z2 - PONT.z1) * i) / PAS;
    return new THREE.Vector2(z, hauteurTablier(z) + dy);
  });
}

/** Volume d'épaisseur `largeur` centré sur x, à partir d'un contour (z, y). */
function extruder(points, x, largeur) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: largeur, bevelEnabled: false });
  geo.translate(0, 0, -largeur / 2);
  geo.rotateY(-Math.PI / 2);
  geo.translate(x, 0, 0);
  return geo;
}

/** Bande qui suit la courbe, entre deux décalages ; sur ses côtés, les rangs de pierres suivent la courbe aussi. */
function bande(bas, haut, x, largeur) {
  const geo = extruder([...courbe(bas), ...courbe(haut).reverse()], x, largeur);
  const { position, normal, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getX(i)) > 0.9) uv.setY(i, position.getY(i) - hauteurTablier(position.getZ(i)));
  }
  return geo;
}

/**
 * @param {{ paves?: THREE.Texture, quai?: THREE.Texture, materiau(map, couleur?) => THREE.Material }} o
 * @returns {THREE.Group}  à poser en (axe du pont, 0, 0) : les z sont déjà ceux de la ville
 */
export function construirePont({ paves, quai, materiau }) {
  const groupe = new THREE.Group();
  const pierres = quai ? texturePierres(quai) : null;
  const pierre = (teinte) => (pierres ? materiau(pierres, teinte) : new THREE.MeshLambertMaterial({ color: '#b8a582' }));
  const ajouter = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    groupe.add(m);
    return m;
  };
  const demi = PONT.largeur / 2;
  const { arche } = PONT;

  // Le corps du pont, percé de l'arche.
  const voute = Array.from({ length: PAS + 1 }, (_, i) => {
    const a = (Math.PI * i) / PAS;
    const z = (arche.z1 + arche.z2) / 2 + (Math.cos(a) * (arche.z2 - arche.z1)) / 2;
    return new THREE.Vector2(z, i === 0 || i === PAS ? arche.bas : hauteurArche(z));
  });
  const contour = [...courbe(0), new THREE.Vector2(PONT.z2, arche.bas), ...voute, new THREE.Vector2(PONT.z1, arche.bas)];
  ajouter(extruder(contour, 0, PONT.largeur - 0.1), pierre('#ffffff'));

  // Le tablier pavé, qui suit la courbe (les pavés ne s'étirent pas dans la pente).
  const tablier = new THREE.PlaneGeometry(PONT.passage, 1, 1, PAS);
  const pos = tablier.attributes.position;
  const uv = tablier.attributes.uv;
  let longueur = 0;
  const dessus = courbe(0.02);
  dessus.forEach((p, i) => {
    if (i) longueur += p.distanceTo(dessus[i - 1]);
    for (const k of [0, 1]) {
      const n = i * 2 + k;
      pos.setXYZ(n, (k - 0.5) * PONT.passage, p.y, p.x);
      uv.setXY(n, (k * PONT.passage) / 4, -longueur / 4);
    }
  });
  tablier.computeVertexNormals();
  ajouter(tablier, new THREE.MeshLambertMaterial(paves ? { map: paves } : { color: '#b8ae9c' }));

  // Parapets, leur chaperon de pierre claire, et un pilier à chaque bout.
  const xParapet = (demi + PONT.passage / 2) / 2;
  const epaisseur = demi - PONT.passage / 2;
  const murs = [];
  const clairs = [];
  for (const s of [-1, 1]) {
    murs.push(bande(-0.12, 0.6, s * xParapet, epaisseur));
    clairs.push(bande(0.6, 0.72, s * xParapet, epaisseur + 0.14));
    for (const z of [PONT.z1, PONT.z2]) {
      const pilier = (cote, y1, y2) =>
        extruder([[-1, y1], [1, y1], [1, y2], [-1, y2]].map(([k, y]) => new THREE.Vector2(z + (k * cote) / 2, y)), s * xParapet, cote);
      murs.push(pilier(0.62, -0.05, 0.9));
      clairs.push(pilier(0.78, 0.9, 1.04));
    }
  }

  // Claveaux : les pierres en éventail autour de l'arche, en relief sur les deux faces, clé plus haute.
  const sombres = [];
  const N = 13;
  const cz = (arche.z1 + arche.z2) / 2;
  const rz = (arche.z2 - arche.z1) / 2;
  const ry = arche.haut - arche.bas;
  const point = (a, e) => new THREE.Vector2(cz + Math.cos(a) * (rz + e), arche.bas + Math.sin(a) * (ry + e));
  for (let i = 0; i < N; i++) {
    const jeu = 0.012;
    const a1 = (Math.PI * i) / N + jeu;
    const a2 = (Math.PI * (i + 1)) / N - jeu;
    const cle = i === (N - 1) / 2;
    const e = cle ? 0.42 : 0.3;
    const pts = [point(a1, 0), point(a1, e), point((a1 + a2) / 2, e), point(a2, e), point(a2, 0), point((a1 + a2) / 2, 0)];
    for (const s of [-1, 1]) (i % 2 ? sombres : clairs).push(extruder(pts, s * demi, cle ? 0.24 : 0.16));
  }
  ajouter(mergeGeometries(murs), pierre('#ffffff'));
  ajouter(mergeGeometries(clairs), pierre('#fff2d8'));
  ajouter(mergeGeometries(sombres), pierre('#d8c4a4'));

  // L'ombre du pont sur l'eau.
  const ombre = new THREE.Mesh(
    new THREE.PlaneGeometry(PONT.largeur, arche.z2 - arche.z1),
    new THREE.MeshBasicMaterial({ color: 0x06202e, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  ombre.rotation.x = -Math.PI / 2;
  ombre.position.set(0, -0.57, cz);
  groupe.add(ombre);
  return groupe;
}
