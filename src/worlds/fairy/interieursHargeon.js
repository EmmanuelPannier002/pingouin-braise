/**
 * Intérieurs de Hargeon :
 *  - le Goéland Doré (restaurant et taverne) : la scène du repas avec Lucy (étape « rencontre »),
 *    puis une taverne où le tavernier soigne l'équipe ;
 *  - le magasin de magie « Magie & Esprits » : un vendeur de pins, une vendeuse de clés.
 *
 * Une pièce : sol en parquet, trois murs (celui du sud, côté caméra, est ouvert), la porte au sud.
 * Les textes et les personnages sont dans content/fairy/hargeon.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes, textureInterieur, tonneau } from '../../engine/decor.js';
import { creerSceneExploration } from '../../engine/exploration.js';
import { feuilleExploration } from './sprites.js';

const SALLE = { x1: -7, x2: 7, z1: -6, z2: 6 };
const HAUTEUR = 5;
const BOIS = '#6b4226';
const BOIS_CLAIR = '#8a5a34';
const BOIS_SOMBRE = '#4a2c18';
/** Au-delà de ce z, on sort par la porte. */
const SORTIE = 6.4;

/** Points de la scène du repas (la table est dans le coin ouest de la salle). */
export const POINTS_REPAS = {
  table: { x: -4.3, z: 1.4 },
  natsu: [-5.8, 1.2],
  happy: [-5.6, 2.1],
  lucy: [-2.8, 1.4],
  // La nuit, la vieille dame entre réveiller Natsu et Happy endormis à table.
  vieille: [-3.4, 3.4],
};

const plat = (couleur) => new THREE.MeshLambertMaterial({ color: couleur });

function materiauTexture(type, repetX, repetY, teinte = '#ffffff') {
  const tex = textureInterieur(type);
  tex.repeat.set(repetX, repetY);
  return new THREE.MeshLambertMaterial({ map: tex, color: teinte });
}

/** Sol, murs (nord, ouest, est), lumières chaudes ; renvoie la carte de collisions. */
function piece(scene, { mur = 'brique', teinteMur = '#ffffff', ambiance = 0xffe2b8, nuit = false }) {
  scene.background = new THREE.Color(0x140e0a);
  const l = SALLE.x2 - SALLE.x1;
  const p = SALLE.z2 - SALLE.z1;
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(l, p + 2), materiauTexture('parquet', l / 2, (p + 2) / 2));
  sol.rotation.x = -Math.PI / 2;
  sol.position.set(0, 0, 1);
  sol.receiveShadow = true;
  scene.add(sol);
  const murNord = new THREE.Mesh(new THREE.PlaneGeometry(l, HAUTEUR), materiauTexture(mur, l / 2, HAUTEUR / 2, teinteMur));
  murNord.position.set(0, HAUTEUR / 2, SALLE.z1);
  const murOuest = new THREE.Mesh(new THREE.PlaneGeometry(p + 2, HAUTEUR), materiauTexture(mur, (p + 2) / 2, HAUTEUR / 2, teinteMur));
  murOuest.rotation.y = Math.PI / 2;
  murOuest.position.set(SALLE.x1, HAUTEUR / 2, 1);
  const murEst = murOuest.clone();
  murEst.rotation.y = -Math.PI / 2;
  murEst.position.x = SALLE.x2;
  // Bas des murs en lambris.
  const lambris = materiauTexture('lambris', l / 2, 0.6);
  const bas = new THREE.Mesh(new THREE.PlaneGeometry(l, 1.2), lambris);
  bas.position.set(0, 0.6, SALLE.z1 + 0.01);
  scene.add(murNord, murOuest, murEst, bas);
  // Seuil de la porte, au sud.
  const seuil = boite(2.2, 0.06, 0.8, BOIS_SOMBRE);
  seuil.position.set(0, 0.03, SALLE.z2 + 0.4);
  scene.add(seuil);

  // La nuit : lumière bleutée, lampes plus faibles.
  scene.add(new THREE.HemisphereLight(nuit ? 0x9aa4d8 : ambiance, 0x3a2a20, nuit ? 1.0 : 1.1));
  const lampe = new THREE.PointLight(0xffc880, nuit ? 10 : 16, 16, 1.4);
  lampe.position.set(0, 4.2, -1);
  lampe.castShadow = true;
  scene.add(lampe);
  const lampe2 = new THREE.PointLight(0xffc880, 8, 12, 1.6);
  lampe2.position.set(0, 3.5, 4);
  scene.add(lampe2);

  return {
    zones: [{ x1: SALLE.x1 + 0.5, z1: SALLE.z1 + 0.6, x2: SALLE.x2 - 0.5, z2: SALLE.z2 + 1.2 }],
    obstacles: [],
  };
}

function poser(scene, objet, x, z, y = 0) {
  objet.position.set(x, y, z);
  scene.add(objet);
  return objet;
}

function assiette(remplie, couleurPlat = '#c8642c') {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.04, 12), plat('#cfc8b8'));
  g.add(a);
  if (remplie) {
    const mets = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), plat(couleurPlat));
    mets.position.y = 0.02;
    mets.scale.set(1.2, 0.8, 0.9);
    g.add(mets);
  }
  return g;
}

/** Une pile d'assiettes vides. */
function pile(n) {
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const a = assiette(false);
    a.position.set((Math.random() - 0.5) * 0.04, k * 0.045, (Math.random() - 0.5) * 0.04);
    g.add(a);
  }
  return g;
}

function tabouret() {
  const g = new THREE.Group();
  const assise = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), plat(BOIS_CLAIR));
  assise.position.y = 0.5;
  const pied = boite(0.1, 0.5, 0.1, BOIS_SOMBRE);
  pied.position.y = 0.25;
  g.add(assise, pied);
  return g;
}

/** Comptoir le long du mur du fond, avec ses étagères. */
function comptoir(scene, carte, x, largeur, couleurs) {
  const c = boite(largeur, 1.1, 0.8, BOIS);
  poser(scene, c, x, -4.6, 0.55);
  const dessus = boite(largeur + 0.2, 0.08, 0.95, BOIS_CLAIR);
  poser(scene, dessus, x, -4.6, 1.12);
  carte.obstacles.push({ x1: x - largeur / 2, z1: -5.1, x2: x + largeur / 2, z2: -4.15 });
  for (const y of [1.8, 2.7]) {
    const etagere = boite(largeur, 0.08, 0.4, BOIS_SOMBRE);
    poser(scene, etagere, x, SALLE.z1 + 0.25, y);
    for (let k = 0; k < Math.floor(largeur / 0.45); k++) {
      const objet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 8), plat(couleurs[k % couleurs.length]));
      poser(scene, objet, x - largeur / 2 + 0.3 + k * 0.45, SALLE.z1 + 0.25, y + 0.2);
    }
  }
}

/** Le Goéland Doré : tables, comptoir du tavernier, tonneaux, et la table du repas. */
export function construireRestaurant(scene, { nuit = false } = {}) {
  const carte = piece(scene, { mur: 'brique', teinteMur: '#c8b09a', nuit });
  comptoir(scene, carte, 0, 5, ['#d9b45a', '#7a3a2a', '#3f6f8f', '#e8e2d4']);
  for (const [x, z] of [
    [-6, -5],
    [6, -5],
    [6.1, -3.9],
  ]) {
    poser(scene, tonneau(0.9), x, z);
    carte.obstacles.push({ x, z, r: 0.5 });
  }
  // La grande table du repas (dans le coin ouest) et deux petites tables rondes.
  const T = POINTS_REPAS.table;
  const table = boite(1.8, 0.1, 1.4, BOIS_CLAIR);
  poser(scene, table, T.x, T.z, 0.8);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const pied = boite(0.1, 0.8, 0.1, BOIS_SOMBRE);
    poser(scene, pied, T.x + sx * 0.75, T.z + sz * 0.55, 0.4);
  }
  carte.obstacles.push({ x1: T.x - 0.95, z1: T.z - 0.75, x2: T.x + 0.95, z2: T.z + 0.75 });
  for (const [x, z] of [
    [1.6, 0.6],
    [4.6, 2.2],
  ]) {
    const ronde = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 12), plat(BOIS_CLAIR));
    poser(scene, ronde, x, z, 0.8);
    poser(scene, boite(0.12, 0.8, 0.12, BOIS_SOMBRE), x, z, 0.4);
    for (const a of [0, Math.PI]) poser(scene, tabouret(), x + Math.cos(a) * 1.1, z + Math.sin(a) * 0.4);
    carte.obstacles.push({ x, z, r: 0.85 });
  }
  // Le repas : quelques plats pleins… puis des piles d'assiettes vides.
  const repas = new THREE.Group();
  [
    [-0.45, -0.3, '#c8642c'],
    [0.1, 0.25, '#e0b850'],
    [0.5, -0.35, '#7aa84a'],
    [-0.2, 0.3, '#c8342c'],
  ].forEach(([x, z, c]) => {
    const a = assiette(true, c);
    a.position.set(x, 0, z);
    repas.add(a);
  });
  poser(scene, repas, T.x, T.z, 0.87);
  const piles = new THREE.Group();
  [
    [-0.6, -0.35, 9],
    [-0.25, 0.3, 12],
    [0.15, -0.3, 7],
    [0.55, 0.25, 10],
    [-0.65, 0.35, 5],
  ].forEach(([x, z, n]) => {
    const p = pile(n);
    p.position.set(x, 0, z);
    piles.add(p);
  });
  piles.visible = false;
  poser(scene, piles, T.x, T.z, 0.87);
  const poussieres = particulesFlottantes({ nombre: 40, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xffe0a0, taille: 0.05 });
  scene.add(poussieres.objet ?? poussieres);
  return {
    carte,
    repas,
    piles,
    mettreAJour(dt) {
      poussieres.mettreAJour?.(dt);
    },
  };
}

/** Points du bateau de Bora (la cale). */
export const POINTS_BATEAU = {
  lacryma: { x: -4.6, z: 2.4 },
  bora: [0, -4.3],
  lucy: [1.7, -3.7],
  // Au-delà (vers le nord), on arrive face à Bora : la scène et le combat se lancent.
  limiteBora: -1.2,
};

/** Une lacryma : un cristal qui flotte et brille (sprite définitif plus tard). */
function lacryma() {
  const g = new THREE.Group();
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.5, 8), plat('#4a3a2a'));
  socle.position.y = 0.25;
  const cristal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38),
    new THREE.MeshLambertMaterial({ color: '#8fe0ff', emissive: '#2aa8ff', emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }),
  );
  cristal.scale.y = 1.5;
  cristal.position.y = 1.25;
  const lueur = new THREE.PointLight(0x7fd4ff, 6, 6, 1.6);
  lueur.position.y = 1.3;
  g.add(socle, cristal, lueur);
  g.userData.cristal = cristal;
  return g;
}

/** La cale du bateau de Bora, la nuit : planches, tonneaux, caisses, lanternes, et une lacryma. */
export function construireCaleBateau(scene) {
  const carte = piece(scene, { mur: 'lambris', teinteMur: '#a88a6a', nuit: true });
  for (const [x, z] of [
    [-6, -5],
    [-5, -5.2],
    [6, -5],
    [6.1, -3.9],
    [6, 3.5],
  ]) {
    poser(scene, tonneau(0.9), x, z);
    carte.obstacles.push({ x, z, r: 0.5 });
  }
  for (const [x, z, t] of [
    [-6, 4.6, 1],
    [5.6, 1.2, 0.9],
    [-6.1, -2.6, 0.8],
  ]) {
    poser(scene, boite(t, t, t, BOIS), x, z, t / 2);
    carte.obstacles.push({ x, z, r: t * 0.75 });
  }
  // Le mât traverse la cale.
  poser(scene, new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5, 10), plat(BOIS_SOMBRE)), -3, 0.6, 2.5);
  carte.obstacles.push({ x: -3, z: 0.6, r: 0.45 });
  const L = POINTS_BATEAU.lacryma;
  const cristal = lacryma();
  poser(scene, cristal, L.x, L.z);
  carte.obstacles.push({ x: L.x, z: L.z, r: 0.6 });
  const poussieres = particulesFlottantes({ nombre: 30, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xbfe8ff, taille: 0.05 });
  scene.add(poussieres.objet ?? poussieres);
  let temps = 0;
  return {
    carte,
    lacryma: cristal,
    mettreAJour(dt) {
      temps += dt;
      poussieres.mettreAJour?.(dt);
      cristal.userData.cristal.position.y = 1.25 + Math.sin(temps * 2) * 0.08;
      cristal.userData.cristal.rotation.y += dt;
      // La cale tangue doucement.
      scene.rotation.z = Math.sin(temps * 0.8) * 0.012;
    },
  };
}

/** Magie & Esprits : deux comptoirs (pins à gauche, clés à droite), boule de cristal, lueurs. */
export function construireMagasinMagie(scene) {
  const carte = piece(scene, { mur: 'brique', teinteMur: '#b8a8d8', ambiance: 0xe0d0ff });
  comptoir(scene, carte, -3.2, 3.2, ['#f0c850', '#c8342c', '#9fe3ff', '#7a3fb0']);
  comptoir(scene, carte, 3.2, 3.2, ['#e8d8a0', '#c0c0d0', '#e0b850', '#a0743a']);
  // Boule de cristal au centre, sur un guéridon.
  const gueridon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.9, 10), plat('#3a2a5a'));
  poser(scene, gueridon, 0, -1, 0.45);
  const boule = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), new THREE.MeshBasicMaterial({ color: 0xb08aff, transparent: true, opacity: 0.85 }));
  poser(scene, boule, 0, -1, 1.25);
  const lueur = new THREE.PointLight(0xb08aff, 10, 6, 1.5);
  lueur.position.set(0, 1.6, -1);
  scene.add(lueur);
  carte.obstacles.push({ x: 0, z: -1, r: 0.7 });
  // Clés géantes accrochées au mur, côté clés.
  for (let k = 0; k < 3; k++) {
    const cle = new THREE.Group();
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 12), plat(k === 1 ? '#e0b850' : '#c8c8d8'));
    const tige = boite(0.06, 0.6, 0.04, k === 1 ? '#e0b850' : '#c8c8d8');
    tige.position.y = -0.45;
    cle.add(anneau, tige);
    poser(scene, cle, 2.2 + k * 1, SALLE.z1 + 0.05, 3.9);
  }
  const etincelles = particulesFlottantes({ nombre: 50, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xd0b0ff, taille: 0.06 });
  scene.add(etincelles.objet ?? etincelles);
  let temps = 0;
  return {
    carte,
    mettreAJour(dt) {
      temps += dt;
      boule.material.opacity = 0.75 + Math.sin(temps * 2) * 0.12;
      lueur.intensity = 9 + Math.sin(temps * 2) * 3;
      etincelles.mettreAJour?.(dt);
    },
  };
}

/**
 * Une scène d'intérieur jouable (le joueur entre par la porte du sud).
 * @param {{ decor, titre, joueurs, pnj: def[], menu, surPnj, sortir(), textes, depart?: [x, z], direction?,
 *           surDemarrer?(api), occupe?(), interactifs?, chaqueImage?(api, dt) }} o
 */
export async function creerSceneInterieur(jeu, o) {
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = o.joueurs;
  const [feuilleJoueur, feuillesSuite, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((d) => feuilleExploration(d))),
    Promise.all(distants.map((d) => feuilleExploration(d))),
    ...o.pnj.map((d) => feuilleExploration(d)),
  ]);
  const depart = o.depart ?? [0, 4.4];
  const T = o.textes;
  return creerSceneExploration(jeu, {
    scene: o.scene,
    menu: o.menu,
    surPnj: o.surPnj,
    occupe: o.occupe,
    carte: o.decor.carte,
    mettreAJourDecor: (dt) => o.decor.mettreAJour(dt),
    bornes: { x1: SALLE.x1 + 0.5, x2: SALLE.x2 - 0.5, z1: SALLE.z1 + 0.5, z2: SORTIE + 1 },
    decalageCamera: new THREE.Vector3(0, 6.2, 8.2),
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, -3.4, 3.4), z: THREE.MathUtils.clamp(pos.z, -1.5, 4) }),
    avanceCamera: 0.5,
    flou: [0.45, 2.5],
    joueur: { feuille: feuilleJoueur, nom: meneur.nom, position: [depart[0] + decalage[0], depart[1] + decalage[1]], direction: o.direction ?? 'haut' },
    compagnons: suite.map((def, i) => ({ nom: def.nom, feuille: feuillesSuite[i] })),
    distants: distants.map((def, i) => ({ nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: (api, dt) => {
      synchro.chaqueImage?.(api, dt);
      o.chaqueImage?.(api, dt);
    },
    surQuitter: synchro.surQuitter,
    surDemarrer: (api) => {
      synchro.surDemarrer?.(api);
      o.surDemarrer?.(api);
    },
    pnj: o.pnj.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs: o.interactifs ?? [],
    sorties: [
      {
        invite: T.sortie,
        proche: (pos) => pos.z > SORTIE - 1.6 && Math.abs(pos.x) < 2,
        franchie: (pos) => pos.z > SORTIE,
        action: o.sortir,
      },
    ],
    textes: { titre: o.titre, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
