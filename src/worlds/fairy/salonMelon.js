/**
 * Le salon de Kaby Melon, dans son petit manoir de Shirotsume : cheminée entre deux bibliothèques, canapé, table basse
 * et sa coupe de melons. Mêmes meubles et même lumière que les autres intérieurs de la ville.
 * Textes et personnages : content/fairy/shirotsume.json (`melon`).
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { buffet, canape, COUCHES_BIBLIOTHEQUE, COUCHES_CHEMINEE, parquetClair } from './appartementLucy.js';
import { ombrer, placer, planche, toile } from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { chemineeImage, lanterneMurale, piece, poser, poserTapisEpais, tapis } from './interieursHargeon.js';
import { eclairer, fenetres, plante } from './interieursShirotsume.js';
import { boiseries } from './interieursVille.js';
import { enRelief, meubleEnCouches } from './relief.js';
import { repeindre } from './repeindre.js';
import { ombreDouce } from './volumesVille.js';

const S = { x1: -7, x2: 7, z1: -5.5, z2: 6 };

/** Où se tient chacun pendant la scène du livre, et ce que l'on peut regarder. */
export const PLAN_SALON_MELON = {
  salle: S,
  entree: [0, 4.4],
  places: { natsu: [-1.3, 0.2, 'haut'], lucy: [0, 0.4, 'haut'], happy: [1.2, 0.3, 'haut'] },
  client: [-0.75, -2.7],
  epouse: [0.8, -2.8],
  table: { x: 4.1, z: 0.9 },
  bibliotheque: { x: 3.4, z: -4.3 },
};

/** Papier peint vert tendre, à rayures et petites feuilles. */
function papierPeint() {
  return toile(64, 64, (ctx) => {
    ctx.fillStyle = '#dfe3bd';
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) {
      ctx.fillStyle = '#c9d2a0';
      ctx.fillRect(x, 0, 7, 64);
      ctx.fillStyle = '#a9b67c';
      ctx.fillRect(x + 7, 0, 1, 64);
      for (let y = x % 32 ? 8 : 24; y < 64; y += 32) {
        ctx.fillStyle = '#6f8a4c';
        ctx.fillRect(x + 11, y, 1, 7);
        ctx.fillRect(x + 9, y + 2, 2, 2);
        ctx.fillRect(x + 12, y + 1, 2, 2);
        ctx.fillStyle = '#e09a4a';
        ctx.fillRect(x + 10, y - 2, 3, 3);
      }
    }
  }).map;
}

/** Un melon : sa boule côtelée, un peu aplatie, et sa queue. */
function melon(r) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(r, 30, 16);
  const p = geo.attributes.position;
  const couleurs = [];
  const [clair, sombre] = [new THREE.Color('#d9d083'), new THREE.Color('#7d9448')];
  for (let i = 0; i < p.count; i++) {
    const cote = Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5));
    const creux = 0.9 + 0.1 * cote ** 0.5;
    p.setXYZ(i, p.getX(i) * creux, p.getY(i) * 0.88, p.getZ(i) * creux);
    couleurs.push(...sombre.clone().lerp(clair, Math.min(1, cote * 1.5)).toArray());
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  geo.computeVertexNormals();
  placer(g, new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })), 0, r * 0.86, 0);
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(r * 0.07, r * 0.12, r * 0.4, 6), new THREE.MeshLambertMaterial({ color: '#6a7a3a' })), 0, r * 1.8, 0, [0, 0, 0.3]);
  return g;
}

/** La table basse au plateau épais, et la coupe de melons dessus. */
function tableAuxMelons(o) {
  const g = new THREE.Group();
  placer(g, planche(o, 1.5, 0.1, 1.05, '#e0a888'), 0, 0.52, 0);
  placer(g, planche(o, 1.36, 0.1, 0.92, '#a87860'), 0, 0.43, 0);
  placer(g, planche(o, 1.3, 0.06, 0.86, '#a87860'), 0, 0.14, 0);
  const pied = [[0.07, 0], [0.05, 0.06], [0.09, 0.16], [0.05, 0.3], [0.08, 0.42]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const x of [-0.6, 0.6]) for (const z of [-0.4, 0.4]) placer(g, new THREE.Mesh(new THREE.LatheGeometry(pied, 10), new THREE.MeshLambertMaterial({ color: '#8a5230' })), x, 0, z);
  const coupe = [[0, 0], [0.2, 0], [0.18, 0.03], [0.05, 0.07], [0.05, 0.13], [0.3, 0.18], [0.44, 0.28], [0.42, 0.28], [0.28, 0.21], [0, 0.18]].map(([r, y]) => new THREE.Vector2(r, y));
  placer(g, new THREE.Mesh(new THREE.LatheGeometry(coupe, 24), new THREE.MeshLambertMaterial({ color: '#e8d8b8', side: THREE.DoubleSide })), 0, 0.57, 0);
  for (const [x, y, z, r, a] of [[-0.18, 0.77, 0.08, 0.2, 0.4], [0.19, 0.77, 0.06, 0.19, 1.7], [0.01, 0.78, -0.17, 0.18, 2.6]]) placer(g, melon(r), x, y, z, [0.1, a, 0]);
  g.add(ombreDouce(2.1, 1.6, 0.5));
  return ombrer(g);
}

/** Un guéridon rond et son chandelier allumé. Renvoie { objet, flamme }. */
function gueridon(o, textures) {
  const g = new THREE.Group();
  const bois = new THREE.MeshLambertMaterial({ color: '#9a6238' });
  const profil = [[0.3, 0], [0.28, 0.06], [0.08, 0.12], [0.06, 0.3], [0.11, 0.42], [0.06, 0.56], [0.1, 0.72], [0.4, 0.76], [0.42, 0.82], [0, 0.82]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profil, 20), bois));
  const chandelier = enRelief(textures.chandelier, { largeur: 0.5, profondeur: 0.1, bosses: 0.04 });
  if (chandelier) placer(g, chandelier, 0, 0.82, -0.05);
  g.add(ombreDouce(1.1, 0.8, 0.5));
  const flamme = o.halo(0.6, 0xffc870);
  placer(g, flamme, 0, 1.62, 0.1);
  return { objet: ombrer(g), flamme };
}

/** Un tableau dans son cadre doré : un paysage de collines. */
function tableau(teinte) {
  const g = new THREE.Group();
  const peinture = toile(40, 28, (ctx, l, h) => {
    ctx.fillStyle = '#b8d4dc';
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#f0dca0';
    ctx.fillRect(27, 5, 5, 5);
    for (const [y, a, c] of [[13, 3, '#8aa07a'], [18, 2.4, teinte], [23, 1.6, '#4a5a34']]) {
      ctx.fillStyle = c;
      for (let x = 0; x < l; x++) ctx.fillRect(x, Math.round(y + Math.sin(x / 5 + y) * a), 1, h);
    }
  });
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.84), peinture), 0, 0, 0.05);
  for (const [l, h, x, y] of [[1.42, 0.12, 0, 0.47], [1.42, 0.12, 0, -0.47], [0.12, 0.9, 0.65, 0], [0.12, 0.9, -0.65, 0]]) placer(g, boite(l, h, 0.14, '#d9a336'), x, y, 0.07);
  for (const x of [-0.65, 0.65]) for (const y of [-0.47, 0.47]) placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshLambertMaterial({ color: '#f0c050' })), x, y, 0.1);
  return ombrer(g);
}

export function construireSalonMelon(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  const P = PLAN_SALON_MELON;
  const carte = piece(scene, {
    salle: S,
    murImage: papierPeint(),
    solImage: parquetClair(textures.parquet_taverne),
    teinteSol: '#c89a72',
    jour: { ciel: 0xfff4e0, sol: 0xa88a68, force: 1.35, lampes: 5 },
  });
  eclairer(scene);
  boiseries(scene, o, S, [-1.95, 1.95]);
  fenetres(scene, o, textures, S, [[-1, -1.6], [-1, 2.8], [1, -1.4]]);
  carte.obstacles.push({ x1: S.x1, z1: S.z1, x2: S.x2, z2: S.z1 + 0.6 });
  const contreMur = (x, demi, p) => carte.obstacles.push({ x1: x - demi, z1: S.z1, x2: x + demi, z2: S.z1 + p });

  // ---------- Le mur du fond : la cheminée, les livres de part et d'autre ----------
  const feu = o.panneau('cheminee', 1) ? chemineeImage(o, 0.45) : null;
  if (feu) {
    poser(scene, feu, 0, S.z1 + 0.32);
    poser(scene, meubleEnCouches(o, 'cheminee', textures.cheminee, 3, COUCHES_CHEMINEE), 0, S.z1);
    contreMur(0, 1.6, 0.95);
  }
  for (const x of [-5.2, -3.3, 3.3, 5.2]) {
    const livres = meubleEnCouches(o, 'bibliotheque', textures.bibliotheque, 1.8, COUCHES_BIBLIOTHEQUE);
    if (!livres) break;
    poser(scene, livres, x, S.z1);
    contreMur(x, 0.95, 0.85);
  }
  // De lourds rideaux verts encadrent la cheminée.
  if (textures.guilde_rideau) {
    const vert = repeindre(textures.guilde_rideau, 'vert', [{ quand: { teinte: [330, 12], s: [0.35, 1] }, vers: { t: 96, s: 0.6, l: 1.05 } }]);
    for (const s of [-1, 1]) {
      const r = enRelief(vert, { largeur: 0.8, profondeur: 0.16, bosses: 0.12 });
      if (!r) break;
      r.scale.set(s, 3.7 / ((0.8 * vert.image.height) / vert.image.width), 1);
      if (s < 0) r.traverse((m) => m.isMesh && (m.material = Object.assign(m.material.clone(), { side: THREE.DoubleSide })));
      poser(scene, r, s * 1.98, S.z1 + 0.28, 0.05);
    }
  }
  poser(scene, tableau('#a8a04a'), 0, S.z1 + 0.32, 3.55);

  // ---------- Le coin du canapé, à droite ----------
  poserTapisEpais(scene, carte, tapis(4.6, 3, '#4f7040', '#2c3a26', { accent: '#c8743a' }), 4.6, 3, '#2c3a26', '#e0d0a0', 0, -1.6);
  const T = P.table;
  poserTapisEpais(scene, carte, tapis(3.4, 3, '#8a4a34', '#4a2420', { accent: '#c8a04a' }), 3.4, 3, '#4a2420', '#e0c8a0', T.x + 0.3, T.z);
  const sofa = canape(o, textures);
  if (sofa) {
    sofa.scale.x = -1;
    sofa.traverse((m) => m.isMesh && (m.material = [m.material].flat().map((x) => Object.assign(x.clone(), { side: THREE.DoubleSide }))[0]));
    poser(scene, sofa, 6, T.z - 0.95);
    carte.obstacles.push({ x1: 5.1, z1: T.z - 1.1, x2: S.x2, z2: T.z + 1.15 });
  }
  const table = poser(scene, tableAuxMelons(o), T.x, T.z);
  carte.obstacles.push({ x1: T.x - 0.8, z1: T.z - 0.6, x2: T.x + 0.8, z2: T.z + 0.6 });

  // ---------- Le long des autres murs ----------
  const vaisselier = buffet(o, textures);
  if (vaisselier) {
    vaisselier.rotation.y = Math.PI / 2;
    poser(scene, vaisselier, S.x1 + 0.02, 0.6);
    carte.obstacles.push({ x1: S.x1, z1: -0.5, x2: S.x1 + 1, z2: 1.7 });
    const pile = enRelief(textures.pile_assiettes_5, { largeur: 0.5, profondeur: 0.1, bosses: 0.04 });
    if (pile) poser(scene, pile, S.x1 + 0.45, 0.2, 1.25);
    poser(scene, melon(0.2), S.x1 + 0.45, 1.1, 1.25);
  }
  const flammes = [];
  for (const [x, z] of [[-5.9, -2.9], [6.1, -2.9]]) {
    const { objet, flamme } = gueridon(o, textures);
    poser(scene, objet, x, z);
    flammes.push(flamme);
    carte.obstacles.push({ x, z, r: 0.5 });
  }
  plante(scene, carte, textures, -6.1, 4.8, 1.3);
  plante(scene, carte, textures, 6.1, 4.8, 1.3);
  const lustre = enRelief(textures.lustre, { largeur: 1.9, profondeur: 0.12, eclat: 0.25 });
  if (lustre) poser(scene, lustre, 0, 0.4, 3.9);
  for (const x of [-4.25, 4.25]) lanterneMurale(scene, o, x, 3.2, S.z1 + 0.6).traverse((m) => m.isPointLight && (m.intensity = 2));

  scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  const poussieres = particulesFlottantes({ nombre: 26, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xffe8b8, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    carte,
    salle: S,
    table,
    mettreAJour(dt) {
      temps += dt;
      feu?.userData.animer(temps);
      flammes.forEach((f, k) => f.scale.setScalar(0.55 + Math.sin(temps * 9 + k * 1.7) * 0.05));
      poussieres.mettreAJour(dt);
    },
  };
}
