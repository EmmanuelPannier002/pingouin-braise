/**
 * L'intérieur de la cabane de pêcheurs, au port de Hargeon (quête « Let's Fishing »).
 * Une petite pièce de planches face à la mer : l'établi du pêcheur, sa barque en réparation, les filets, la cheminée
 * où mijote la soupe, et au mur le cadre vide de son poisson de légende.
 * Textes et personnage : content/fairy/peche.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { COUCHES_CHEMINEE, tacheDeSoleil } from './appartementLucy.js';
import { etagere, ombrer, placer, planche, toile } from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { chemineeImage, COTES_TABLE, lanterneMurale, piece, poser, poserTapisEpais, tableRonde, tabouret, tapis } from './interieursHargeon.js';
import { eclairer } from './interieursShirotsume.js';
import { boiseries } from './interieursVille.js';
import { barqueEnVolume } from './navires.js';
import { enRelief, meubleEnCouches } from './relief.js';
import { ombreDouce } from './volumesVille.js';

export const SALLE_CABANE = { x1: -5.6, x2: 5.6, z1: -5, z2: 6 };
/** Le cadre au mur, et la barque en réparation : on peut les regarder. */
export const POINTS_CABANE = { cadre: { x: 3.9, z: -2.4 }, barque: { x: 3.1, z: 2.1 } };

/** Une fenêtre de bois brut sur la mer. */
function fenetreMarine(o) {
  const g = new THREE.Group();
  const [l, h] = [1.7, 1.5];
  const vue = toile(48, 42, (ctx, L, H) => {
    const ciel = ['#8fd0f0', '#a4daf4', '#bce5f8', '#d6f0fb'];
    for (let y = 0; y < 24; y++) {
      ctx.fillStyle = ciel[Math.floor(y / 6)];
      ctx.fillRect(0, y, L, 1);
    }
    ctx.fillStyle = '#ffffff';
    for (const [x, y, w] of [[5, 6, 11], [8, 4, 6], [28, 11, 13], [31, 9, 7]]) ctx.fillRect(x, y, w, 2);
    for (let y = 24; y < H; y++) {
      ctx.fillStyle = ['#1c8f9c', '#1a9aa6', '#17848f'][y % 3];
      ctx.fillRect(0, y, L, 1);
      ctx.fillStyle = '#bff0ee';
      ctx.fillRect((y * 13) % 41, y, 3 + (y % 4), 1);
    }
    // Une voile au loin.
    ctx.fillStyle = '#f4efe2';
    for (let k = 0; k < 8; k++) ctx.fillRect(33 - Math.floor(k / 2), 14 + k, 1 + Math.floor(k / 2), 1);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(29, 22, 8, 2);
  });
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: vue.map })), 0, h / 2, 0.02);
  for (const [L, H, x, y, p] of [[l + 0.36, 0.18, 0, h + 0.05, 0.22], [l + 0.5, 0.14, 0, -0.05, 0.4], [0.16, h, -l / 2, h / 2, 0.2], [0.16, h, l / 2, h / 2, 0.2], [0.08, h, 0, h / 2, 0.1], [l, 0.08, 0, h * 0.55, 0.1]]) {
    placer(g, planche(o, L, H, p, '#d8a888'), x, y, p / 2);
  }
  return ombrer(g);
}

/** Un poisson volant empaillé, tout en volume : corps fuselé, grandes nageoires déployées. */
function trophee() {
  const g = new THREE.Group();
  const dos = new THREE.MeshLambertMaterial({ color: '#2f78c0' });
  const ventre = new THREE.MeshLambertMaterial({ color: '#e6f2f6' });
  const aile = new THREE.MeshLambertMaterial({ color: '#7fd0ea', side: THREE.DoubleSide });
  const boule = new THREE.SphereGeometry(0.5, 16, 12);
  const corps = new THREE.Mesh(boule, dos);
  corps.scale.set(1.15, 0.34, 0.26);
  const sous = new THREE.Mesh(boule, ventre);
  sous.scale.set(1, 0.26, 0.25);
  sous.position.set(-0.02, -0.05, 0.015);
  g.add(corps, sous);
  const nageoire = (points, x, y, z, ry, rx) => {
    const f = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: false }), aile);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    g.add(m);
  };
  nageoire([[0, 0], [0.18, 0.62], [0.42, 0.55], [0.55, 0.3], [0.3, 0.02]], -0.12, 0.05, 0.1, -0.2, 0.5);
  nageoire([[0, 0], [0.12, -0.3], [0.32, -0.26], [0.26, 0]], -0.05, -0.08, 0.1, -0.2, -0.4);
  nageoire([[0, 0], [0.34, 0.3], [0.24, 0], [0.34, -0.26]], 0.52, 0, -0.01, 0, 0);
  for (const [r, couleur, z] of [[0.045, '#ffffff', 0.09], [0.026, '#10202c', 0.125]]) {
    const oeil = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshLambertMaterial({ color: couleur }));
    oeil.position.set(-0.43, 0.04, z);
    g.add(oeil);
  }
  return ombrer(g);
}

/** L'établi : un plateau épais sur ses tréteaux, avec la prise du jour. */
function etabli(o, textures) {
  const g = new THREE.Group();
  const [l, h, p] = [3, 0.86, 1];
  placer(g, planche(o, l, 0.13, p, '#e0b090'), 0, h, 0);
  for (const cote of [-1, 1]) {
    for (const z of [-0.36, 0.36]) placer(g, planche(o, 0.14, h, 0.14, '#b08468'), cote * (l / 2 - 0.25), h / 2, z, [0, 0, cote * 0.08]);
    placer(g, planche(o, 0.1, 0.1, 0.8, '#a07860'), cote * (l / 2 - 0.22), 0.3, 0);
  }
  placer(g, planche(o, l - 0.5, 0.1, 0.1, '#a07860'), 0, 0.3, 0);
  const haut = h + 0.07;
  placer(g, enRelief(textures.caisse_poissons, { largeur: 0.95, profondeur: 0.34, bosses: 0.06 }), -0.85, haut, -0.25);
  placer(g, enRelief(textures.cordage, { largeur: 0.6, profondeur: 0.14, bosses: 0.06 }), 1.05, haut + 0.02, 0.1, [-Math.PI / 2 + 0.25, 0, 0]);
  // La planche à découper et son couteau.
  placer(g, boite(0.62, 0.05, 0.4, '#d8b078'), 0.15, haut + 0.025, 0.12);
  placer(g, boite(0.3, 0.02, 0.06, '#c8d2da'), 0.2, haut + 0.06, 0.22, [0, 0.3, 0]);
  placer(g, boite(0.14, 0.04, 0.06, '#4a2c18'), -0.01, haut + 0.07, 0.29, [0, 0.3, 0]);
  g.add(ombreDouce(l + 0.5, p + 0.5, 0.5));
  return ombrer(g);
}

/** Le chaudron de soupe, sur son trépied devant le feu. */
function chaudron() {
  const g = new THREE.Group();
  const fonte = new THREE.MeshLambertMaterial({ color: '#34323a' });
  const cuve = new THREE.Mesh(new THREE.LatheGeometry([[0.05, 0], [0.3, 0.06], [0.42, 0.26], [0.38, 0.48], [0.44, 0.54], [0.4, 0.56]].map(([r, y]) => new THREE.Vector2(r, y)), 20), Object.assign(fonte.clone(), { side: THREE.DoubleSide }));
  placer(g, cuve, 0, 0.2, 0);
  placer(g, new THREE.Mesh(new THREE.CircleGeometry(0.37, 20), new THREE.MeshLambertMaterial({ color: '#d88a3a' })), 0, 0.68, 0, [-Math.PI / 2, 0, 0]);
  for (const [x, z, c] of [[-0.14, 0.08, '#f0e4c8'], [0.12, 0.14, '#e85a3a'], [0.05, -0.12, '#7fb04a'], [-0.08, -0.14, '#f0e4c8']]) placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshLambertMaterial({ color: c })), x, 0.69, z);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.34, 6), fonte), Math.cos(a) * 0.3, 0.16, Math.sin(a) * 0.3);
  }
  g.add(ombreDouce(1.2, 1, 0.5));
  return ombrer(g);
}

/** @param {{ textures?: object, trophee?: boolean }} o `trophee` : le poisson volant a été rapporté, il est dans le cadre. */
export function construireCabane(scene, { textures = {}, trophee: rapporte = false } = {}) {
  const o = objetsDecor(textures);
  const S = SALLE_CABANE;
  const carte = piece(scene, {
    salle: S,
    murImage: textures.sol_ponton,
    solImage: textures.parquet_taverne,
    teinteSol: '#b8a084',
    tuile: 4.4,
    jour: { ciel: 0xfff2dc, sol: 0xa88a68, force: 1.4, lampes: 5 },
  });
  eclairer(scene, { force: 1.8 });
  boiseries(scene, o, S, [-1.6, 1.9]);
  carte.obstacles.push({ x1: S.x1, z1: S.z1, x2: S.x2, z2: S.z1 + 0.6 });

  // ---------- Les fenêtres sur la mer ----------
  poser(scene, fenetreMarine(o), 0.15, S.z1 + 0.03, 1.9);
  for (const [cote, z] of [[-1, 0.9], [1, -0.6]]) {
    const f = poser(scene, fenetreMarine(o), cote * (S.x2 - 0.02), z, 1.7);
    f.rotation.y = (-cote * Math.PI) / 2;
    if (cote < 0) f.traverse((m) => (m.castShadow = false));
    const tache = tacheDeSoleil();
    tache.rotation.z = Math.PI / 2;
    poser(scene, tache, cote * (S.x2 - 2.1), z + 0.3, 0.021);
  }

  // ---------- La cheminée et la soupe ----------
  const feu = o.panneau('cheminee', 1) ? chemineeImage(o, 0.4) : null;
  if (feu) {
    poser(scene, feu, -3.6, S.z1 + 0.32);
    poser(scene, meubleEnCouches(o, 'cheminee', textures.cheminee, 3, COUCHES_CHEMINEE), -3.6, S.z1);
    carte.obstacles.push({ x1: -5.2, z1: S.z1, x2: -2, z2: S.z1 + 0.95 });
  }
  poser(scene, chaudron(), -4.7, -3.2);
  carte.obstacles.push({ x: -4.7, z: -3.2, r: 0.55 });
  const vapeur = particulesFlottantes({ nombre: 14, boite: [0.5, 1.2, 0.4], centre: [-4.7, 1.4, -3.2], couleur: 0xf4ece0, taille: 0.09 });
  scene.add(vapeur.objet);
  const bouteilles = enRelief(textures.etagere_bouteilles, { largeur: 1.7, profondeur: 0.24, bosses: 0.08 });
  if (bouteilles) poser(scene, bouteilles, -3.6, S.z1 + 0.05, 3.05);

  // ---------- L'établi : le pêcheur est derrière ----------
  poser(scene, etabli(o, textures), 0.3, -2);
  carte.obstacles.push({ x1: -1.25, z1: -2.6, x2: 1.85, z2: -1.4 });

  // ---------- Le mur des trophées ----------
  const cadre = new THREE.Group();
  placer(cadre, boite(1.9, 1.15, 0.06, '#3c5a66'), 0, 0.6, 0.04);
  for (const [L, H, x, y] of [[2.1, 0.14, 0, 1.22], [2.1, 0.14, 0, 0], [0.14, 1.3, -1, 0.6], [0.14, 1.3, 1, 0.6]]) placer(cadre, planche(o, L, H, 0.16, '#e0ac84'), x, y, 0.1);
  for (const x of [-1, 1]) for (const y of [0, 1.22]) placer(cadre, new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshLambertMaterial({ color: '#d9a336' })), x, y, 0.2);
  placer(cadre, boite(0.8, 0.16, 0.05, '#d9a336'), 0, 0.2, 0.1);
  if (rapporte) placer(cadre, trophee(), 0, 0.72, 0.22);
  else {
    // Deux clous qui attendent, et l'ombre pâle de ce qui devrait être là.
    for (const x of [-0.35, 0.35]) placer(cadre, new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshLambertMaterial({ color: '#c8d2da' })), x, 0.72, 0.1);
  }
  poser(scene, ombrer(cadre), 3.8, S.z1 + 0.03, 1.75);
  poser(scene, etagere(o, 2.2, []), 3.8, S.z1 + 0.02, 3.3);
  for (const [nom, l, x] of [['bouee', 0.75, 3.1], ['gouvernail', 0.85, 4.4]]) {
    const objet = enRelief(textures[nom], { largeur: l, profondeur: 0.14, bombe: 0.4 });
    if (objet) poser(scene, objet, x, S.z1 + 0.16, 3.36);
  }

  // Le filet pend du mur, derrière les caisses.
  const filet = enRelief(textures.filet, { largeur: 2, profondeur: 0.12, bombe: 0.4 });
  if (filet) {
    filet.rotation.y = Math.PI / 2;
    poser(scene, filet, S.x1 + 0.15, 3.4, 1.5);
  }
  for (const [x, z, t] of [[3, -4, 0.85], [4.9, -3.95, 0.95]]) {
    poser(scene, o.caisse(t), x, z).rotation.y = x * 0.1;
    carte.obstacles.push({ x, z, r: t * 0.7 });
  }
  for (const [nom, l, x, z, r] of [['casier', 1.1, -4.75, 2.9, 0.55], ['casier', 1, -4.8, 3.9, 0.5]]) {
    const objet = o.objetPort(nom, l);
    if (!objet) continue;
    poser(scene, objet, x, z);
    carte.obstacles.push({ x, z, r });
  }
  poser(scene, o.tonneau(1.15), -4.85, 5.1);
  carte.obstacles.push({ x: -4.85, z: 5.1, r: 0.5 });

  // ---------- La barque en réparation, sur ses tréteaux ----------
  const barque = barqueEnVolume(textures, 'barque_bois', { largeur: 3 });
  if (barque) {
    const chantier = new THREE.Group();
    placer(chantier, barque, 0, 0.42, 0);
    for (const x of [-0.8, 0.8]) {
      placer(chantier, planche(o, 0.16, 0.14, 1.5, '#c09070'), x, 0.44, 0);
      for (const z of [-0.6, 0.6]) placer(chantier, planche(o, 0.13, 0.48, 0.13, '#a07860'), x, 0.22, z, [z < 0 ? 0.2 : -0.2, 0, 0]);
    }
    chantier.add(ombreDouce(3.4, 1.9, 0.55));
    poser(scene, ombrer(chantier), 3.7, 3.2);
    carte.obstacles.push({ x1: 2.1, z1: 2.5, x2: S.x2, z2: 4 });
  }

  // ---------- La table des invités ----------
  poserTapisEpais(scene, carte, tapis(3.4, 2.4, '#2f5a6a', '#1a2a34', { accent: '#b8582a' }), 3.4, 2.4, '#1a2a34', '#d8c8a0', -2, 1.2);
  const [tx, tz] = [-2, 1];
  const table = poser(scene, tableRonde(o, textures, [{ id: 'a', cote: 'ouest', plat: 'plat_poulet' }, { id: 'b', cote: 'est', plat: 'plat_salade' }]), tx, tz);
  table.updateMatrixWorld();
  carte.obstacles.push({ x: tx, z: tz, r: 0.85 });
  for (const cote of ['ouest', 'est']) {
    const { dx, dz } = COTES_TABLE[cote];
    poser(scene, tabouret(o), tx + dx, tz + dz);
    carte.obstacles.push({ x: tx + dx, z: tz + dz, r: 0.3 });
  }

  for (const x of [-1.6, 1.9]) lanterneMurale(scene, o, x, 3.1, S.z1 + 0.6).traverse((m) => m.isPointLight && (m.intensity = 2));
  scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  const poussieres = particulesFlottantes({ nombre: 22, boite: [9, 3, 8], centre: [0, 2, 0], couleur: 0xffe8b8, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    carte,
    salle: S,
    cadre,
    barque,
    mettreAJour(dt) {
      temps += dt;
      feu?.userData.animer(temps);
      vapeur.mettreAJour(dt);
      poussieres.mettreAJour(dt);
    },
  };
}
