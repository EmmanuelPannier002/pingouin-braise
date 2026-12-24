/**
 * Le quartier des pêcheurs, à l'est du port de Hargeon : un petit quai tranquille, trois maisonnettes de bois,
 * et la cabane où l'on entre (quête « Let's Fishing »). Le quai de pierre continue celui du port ; devant, un ponton
 * de bois où sont amarrées les barques.
 *
 * Bâti avec les briques du port (decorHargeon.js), passées dans `outils`.
 */
import * as THREE from 'three';
import { amarre } from './navires.js';
import { enRelief } from './relief.js';
import { planche } from './armurerie.js';

/** Le quai (pierre) et le ponton (bois) du quartier. */
export const QUARTIER = { x1: 20, x2: 43, z1: -10, z2: 9.5, bois: 3.2 };
/** Là où l'on marche : le passage depuis le grand quai est compris. */
export const ZONE_QUARTIER = { x1: 18.5, z1: -8.8, x2: 42.2, z2: 8.8 };
/** La cabane de pêcheurs, et l'endroit où l'on se tient pour y entrer. */
export const CABANE = { x: 31, z: -5.6, l: 6, p: 4.4 };
export const PORTE_CABANE = { x: 31, z: -2.4 };

/** Fil à sécher entre deux poteaux, avec des poissons pendus par la queue. */
function sechoir(o, largeur, nombre) {
  const g = new THREE.Group();
  const H = 1.75;
  for (const cote of [-1, 1]) {
    const poteau = planche(o, 0.14, H + 0.15, 0.14, '#b08a6a');
    poteau.position.set(cote * (largeur / 2), (H + 0.15) / 2, 0);
    g.add(poteau);
  }
  const barre = planche(o, largeur + 0.3, 0.1, 0.1, '#c89a72');
  barre.position.y = H;
  g.add(barre);
  const corps = new THREE.SphereGeometry(0.5, 10, 8);
  const queue = new THREE.ConeGeometry(0.5, 1, 4);
  for (let k = 0; k < nombre; k++) {
    const poisson = new THREE.Group();
    const dos = new THREE.MeshLambertMaterial({ color: ['#8fa9bd', '#a9b7c2', '#7f9bb0'][k % 3] });
    const c = new THREE.Mesh(corps, dos);
    c.scale.set(0.2, 0.52, 0.13);
    c.position.y = -0.4;
    const ventre = new THREE.Mesh(corps, new THREE.MeshLambertMaterial({ color: '#e8ecec' }));
    ventre.scale.set(0.14, 0.42, 0.14);
    ventre.position.set(0.03, -0.42, 0.012);
    const q = new THREE.Mesh(queue, dos);
    q.scale.set(0.2, 0.2, 0.06);
    q.position.y = -0.1;
    poisson.add(c, ventre, q);
    poisson.position.set(-largeur / 2 + (largeur * (k + 0.75)) / (nombre + 0.5), H - 0.04, 0.02);
    poisson.rotation.z = Math.sin(k * 5.1) * 0.06;
    g.add(poisson);
  }
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/** Deux cannes à pêche appuyées contre un mur. */
export function cannes() {
  const g = new THREE.Group();
  for (const [x, penche, h] of [[0, 0.1, 2.7], [0.3, 0.17, 2.4]]) {
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.035, h, 6), new THREE.MeshLambertMaterial({ color: '#b98a4a' }));
    tige.position.set(x, h / 2, 0);
    tige.rotation.set(-0.12, 0, -penche);
    const moulinet = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), new THREE.MeshLambertMaterial({ color: '#3a3f4a' }));
    moulinet.rotation.x = Math.PI / 2;
    moulinet.position.set(x - penche * 0.6, 0.7, 0.1);
    g.add(tige, moulinet);
  }
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/**
 * @param outils les briques du port : { textures, maison, styleFacades, ornementsPort, enseigneEnVolume, sol, bordure, image, matImage, plat,
 *   texturePonton, objetPort, tonneau, caisse, bitte, lampadaireMarin, emprise, effaceur, nuit }
 * @returns {{ cabane: THREE.Object3D, barques: object[], fumee: THREE.Vector3 }} `barques` : à mettre dans la flotte du port.
 */
export function construireQuartierPecheurs(scene, carte, outils) {
  const { textures, maison, styleFacades, ornementsPort, enseigneEnVolume, sol, bordure, image, matImage, plat, texturePonton, objetPort, tonneau, caisse, bitte, lampadaireMarin, emprise, effaceur, nuit, enseigne } = outils;
  const Q = QUARTIER;
  const poser = (objet, x, z, y = 0) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };
  const gener = (x, z, r) => carte.obstacles.push({ x, z, r });

  // Le quai de pierre, puis le ponton de bois devant, une marche de planches au-dessus.
  const paves = image('sol_paves');
  if (paves) sol(scene, paves, Q.x1 - 0.2, Q.z1, Q.x2, Q.bois + 0.2, '#ffffff', 0.0085);
  bordure(scene, carte, Q.x1 + 0.2, Q.z1 - 0.2, Q.x2, Q.z1 + 0.2);
  bordure(scene, carte, Q.x2 - 0.2, Q.z1, Q.x2 + 0.2, Q.bois);
  const largeur = Q.x2 - Q.x1;
  const profondeur = Q.z2 - Q.bois;
  const planches = texturePonton();
  if (textures.sol_ponton) planches.repeat.set(largeur / 6.4, profondeur / 6.4);
  else planches.repeat.set(largeur / 4, profondeur / 2);
  const flanc = plat('#4a3020');
  const ponton = new THREE.Mesh(new THREE.BoxGeometry(largeur, 0.3, profondeur), [flanc, flanc, matImage(planches), flanc, flanc, flanc]);
  ponton.receiveShadow = true;
  poser(ponton, Q.x1 + largeur / 2 + 0.05, Q.bois + profondeur / 2, -0.12);
  for (let x = Q.x1 + 0.6; x < Q.x2; x += 3.6) poser(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.4, 8), flanc), x, Q.z2 - 0.05, -0.55);

  // Trois maisonnettes d'un étage ; la cabane, au milieu, est la plus décorée.
  const poserMaison = (def, x, z, avec = []) => {
    const m = maison({ ...styleFacades(textures), ornements: ornementsPort, etages: 1, face: 'sud', colombages: false, couleur: '#c9b79a', ...def });
    poser(m.objet, x, z);
    m.objet.updateMatrixWorld(true);
    effaceur.ajouter([m.objet, ...avec], emprise(m, x, z));
    carte.obstacles.push({ x1: x - m.largeurX / 2 - 0.3, z1: z - m.profondeurZ / 2 - 0.6, x2: x + m.largeurX / 2 + 0.3, z2: z + m.profondeurZ / 2 + 0.6 });
    return m;
  };
  poserMaison({ l: 4.6, p: 3.8, graine: 131, toit: '#b4523a', cheminee: false }, 24.4, -6);
  poserMaison({ l: 5, p: 3.8, graine: 134, toit: '#b4523a', cheminee: true }, 38.4, -6);
  const devant = CABANE.z + CABANE.p / 2;
  const nom = enseigneEnVolume(enseigne);
  nom.position.set(CABANE.x, 2.95, devant + 0.16);
  scene.add(nom);
  const cabane = poserMaison({ l: CABANE.l, p: CABANE.p, graine: 130, toit: '#4f6a8f' }, CABANE.x, CABANE.z, [nom]);

  // Devant les maisons : ce qui sert à la pêche, rangé contre les murs.
  poser(cannes(), 27.4, -3.1);
  gener(27.5, -3, 0.35);
  for (const [nomObjet, l, x, z, r] of [
    ['casier', 1.3, 41, 1.4, 0.55],
    ['casier', 1.2, 33.9, 7.6, 0.5],
    ['caisse_poissons', 1.2, 24.6, -2.6, 0.55],
    ['cordage', 1.1, 41.2, -1.6, 0.45],
    ['caisse_poissons', 1.3, 38.6, 6.9, 0.6],
    ['casier', 1.3, 23.2, 7.4, 0.55],
    ['cordage', 1.1, 29.4, 7.9, 0.45],
  ]) {
    const o = objetPort(nomObjet, l);
    if (!o) continue;
    poser(o, x, z, z > Q.bois ? 0.03 : 0);
    gener(x, z, r);
  }
  // Un filet tendu à sécher, et le poisson pendu sur son fil.
  if (textures.filet) {
    const filet = enRelief(textures.filet, { largeur: 2.4, profondeur: 0.14, bombe: 0.4 });
    poser(filet, 22.6, 1.4);
    carte.obstacles.push({ x1: 21.4, z1: 1.2, x2: 23.8, z2: 1.8 });
  }
  poser(sechoir(outils, 2.6, 6), 38.4, 1.2);
  carte.obstacles.push({ x1: 37, z1: 0.95, x2: 39.8, z2: 1.45 });
  poser(tonneau(1.15), 41.4, -2.9);
  gener(41.4, -2.9, 0.5);
  poser(caisse(0.95), 41.2, 5).rotation.y = 0.3;
  gener(41.2, 5, 0.75);

  for (const [x, z] of [[27.5, -1.7], [35, -1.7]]) {
    poser(lampadaireMarin(), x, z);
    gener(x, z, 0.2);
    if (nuit) {
      const lampe = new THREE.PointLight(0xffd8a0, 14, 11, 1.6);
      lampe.position.set(x, 3, z);
      scene.add(lampe);
    }
  }
  // Les barques, amarrées devant le ponton.
  for (const x of [25.4, 33.6]) {
    poser(bitte(), x, 8.9, 0.03);
    gener(x, 8.9, 0.4);
  }
  scene.add(amarre([25.4, 0.4, 8.9], [26.2, 0.2, 10.6], 0.2), amarre([33.6, 0.4, 8.9], [34.6, 0.2, 10.7], 0.2));

  return {
    cabane: cabane.objet,
    barques: [
      { type: 'barque', x: 27.6, z: 11, largeur: 3.2 },
      { type: 'barque', dessin: 'barque_bois', x: 36, z: 11.1, largeur: 3.2 },
      { type: 'peche', x: 46.4, z: -3, largeur: 6.4, cap: -Math.PI / 2 },
    ],
  };
}
