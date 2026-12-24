/**
 * Intérieurs de Magnolia : le magasin d'équipement.
 * Même pièce que les intérieurs de Hargeon (interieursHargeon.js) ; ses objets en volume sont dans armurerie.js ;
 * textes et personnages dans content/fairy/ville.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import {
  arme, armure, bouclier, coussin, dagues, embleme, enclume, etagere, forge, meule, ombrer, pieces, pin, pins, placer, planche, presentoir, ratelierMural,
  registre, tonneauArmes, tourner,
} from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { HAUTEUR, lanterneMurale, piece, poser, poserTapisEpais, SALLE, tapis } from './interieursHargeon.js';
import { enRelief, meubleEnCouches } from './relief.js';

export { toile } from './armurerie.js';

/** Les pins en vitrine : la couleur de leur pierre (claire, sombre). */
const PIERRES = [['#d8321f', '#8a1f14'], ['#2f7fe0', '#1a4fa8'], ['#3f9a6a', '#246a45'], ['#8a3fd0', '#5a2590'], ['#ffd84a', '#c8902a'], ['#9fe6ff', '#4aa8d0'], ['#ff7a1f', '#b04a10'], ['#c79bff', '#8a5ac8']];

/** Le comptoir sculpté (planche « objets_taverne », sans ses chopes) : panneaux en retrait, colonnes, socle et plateau qui avancent. */
const COUCHES_COMPTOIR = [
  [[6, 60, 226, 98], 0, 0.72],
  [[14, 74, 22, 66], 0.7, 0.1],
  [[74, 74, 22, 66], 0.7, 0.1],
  [[146, 74, 22, 66], 0.7, 0.1],
  [[202, 74, 22, 66], 0.7, 0.1],
  [[4, 138, 230, 20], 0.7, 0.14],
  [[2, 56, 234, 18], 0.7, 0.18],
];

export function comptoirSculpte(o, textures, l) {
  const g = new THREE.Group();
  const corps = meubleEnCouches(o, 'comptoir', textures.comptoir, l, COUCHES_COMPTOIR);
  if (corps) g.add(corps);
  else placer(g, planche(o, l, 1, 0.75), 0, 0.5, 0.37);
  const haut = corps ? (102 * l) / 238 : 1;
  placer(g, planche(o, l + 0.16, 0.09, 1.02, '#e8b898'), 0, haut + 0.04, 0.45);
  g.userData.haut = haut + 0.085;
  return ombrer(g);
}

/** Plinthe, cimaise, corniche, lattes et poteaux : les trois murs ne sont plus de simples images. */
export function boiseries(scene, o, S = SALLE, poteaux = [-1.9, 1.9]) {
  const [l, p] = [S.x2 - S.x1, S.z2 - S.z1 + 2];
  const zc = (S.z1 + S.z2) / 2 + 1;
  for (const [y, h, e, teinte] of [[0.11, 0.22, 0.12, '#a87860'], [1.26, 0.13, 0.17, '#e0ac88'], [HAUTEUR - 0.14, 0.28, 0.3, '#c89878']]) {
    poser(scene, planche(o, l, h, e, teinte), 0, S.z1 + e / 2, y);
    for (const cote of [-1, 1]) poser(scene, planche(o, e, h, p, teinte), cote * (S.x2 - e / 2), zc, y);
  }
  // Lattes du lambris, et le même bas de mur sur les côtés.
  const lattes = [];
  for (let x = S.x1 + 0.25; x < S.x2; x += 0.5) lattes.push([x, S.z1 + 0.03, 0]);
  for (const cote of [-1, 1]) {
    poser(scene, planche(o, 0.04, 1.2, p, '#906450'), cote * (S.x2 - 0.02), zc, 0.6);
    for (let z = S.z1 + 0.4; z < S.z2 + 2; z += 0.5) lattes.push([cote * (S.x2 - 0.06), z, 1]);
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1, 0.07), new THREE.MeshLambertMaterial({ color: '#744634' }), lattes.length);
  const place = new THREE.Matrix4();
  lattes.forEach(([x, z, tourne], k) => m.setMatrixAt(k, place.makeRotationY((tourne * Math.PI) / 2).setPosition(x, 0.7, z)));
  m.receiveShadow = true;
  scene.add(m);
  // Poteaux aux angles et entre les râteliers.
  for (const x of [S.x1 + 0.14, ...poteaux, S.x2 - 0.14]) poser(scene, planche(o, 0.26, HAUTEUR, 0.26, '#c89878'), x, S.z1 + 0.13, HAUTEUR / 2);
  for (const cote of [-1, 1]) for (const z of [-1.9, 2.1]) poser(scene, planche(o, 0.24, HAUTEUR, 0.26, '#c89878'), cote * (S.x2 - 0.12), z, HAUTEUR / 2);
}

/** Le magasin d'équipement : comptoirs garnis au fond, râteliers aux murs, armures, présentoirs et coin du forgeron. */
export function construireMagasinEquipement(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  const carte = piece(scene, { mur: 'brique', teinteMur: '#d8c0a0', murImage: textures.mur_taverne, solImage: textures.parquet_taverne, teinteSol: '#e0d0c0' });
  // Une seule lumière porte des ombres : celle du jour. Celle de la lampe se croiserait avec elle.
  scene.traverse((m) => {
    if (m.isPointLight) m.castShadow = false;
    if (m.isMesh) m.receiveShadow = true;
  });
  // Lumière du jour qui entre par la porte : sans elle, les personnages éclairés de dos seraient noirs.
  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x6a5040, 0.8));
  const jour = new THREE.DirectionalLight(0xffe8c8, 1.3);
  jour.position.set(-5, 11, 9);
  jour.castShadow = true;
  jour.shadow.mapSize.set(2048, 2048);
  Object.assign(jour.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 40 });
  jour.shadow.bias = -0.0008;
  jour.shadow.normalBias = 0.02;
  scene.add(jour);
  boiseries(scene, o);

  // Le tapis tissé, de la porte au comptoir.
  // Le motif est dessiné en largeur, puis tourné.
  const allee = tapis(7.4, 2.6, '#8a2f2a', '#3a1a1c');
  allee.rotation.z = Math.PI / 2;
  poserTapisEpais(scene, carte, allee, 2.6, 7.4, '#3a1a1c', '#c9a878', 0, 1.7, { enLong: true });

  // ---------- Au mur du fond ----------
  poser(scene, ratelierMural(o, textures, 3.3, 1.42, [
    ['arme_epee', -1.2, 0.1], ['arme_epee', -0.72, 0.1], ['arme_epee', -0.24, 0.1], ['arme_bouclier', 0.42, 0.72], ['arme_heaume', 1.15, 0.38],
  ]), -4.15, SALLE.z1 + 0.02, 1.86);
  poser(scene, ratelierMural(o, textures, 3.3, 1.42, [
    ['arme_heaume', -1.15, 0.38], ['arme_bouclier_bleu', -0.42, 0.72], ['arme_hache', 0.26, 0.2], ['arme_hache', 0.76, 0.2], ['arme_epee', 1.24, 0.1],
  ]), 4.15, SALLE.z1 + 0.02, 1.86);
  poser(scene, embleme(o, textures), 0, SALLE.z1 + 0.02, 2.2);

  // Le comptoir est ouvert au milieu : l'armurier s'y tient, et on le voit en entier.
  carte.obstacles.push({ x1: SALLE.x1, z1: SALLE.z1, x2: SALLE.x2, z2: SALLE.z1 + 0.6 });
  const garnitures = [
    () => {
      const dague = arme(textures, 'arme_dague_rouge', 0.07);
      if (dague) {
        dague.position.set(0.05, 0.22, 0.26);
        dague.rotation.x = -1.15;
      }
      return [[registre(), 0.72, 0.5, 0.12], [pieces([[0, 0, 5], [0.16, 0.05, 3], [0.06, 0.17, 2]]), 0.2, 0.62], [coussin(dague), -0.4, 0.46], [tourner(textures.arme_heaume, 0.4), -0.98, 0.42, 0.25]];
    },
    () => {
      const medaille = pin(PIERRES[1], 0.36);
      medaille.position.set(0, 0.2, 0.12);
      medaille.rotation.x = -0.9;
      const coffret = enRelief(textures.coffre_ferme, { largeur: 0.56, profondeur: 0.36, bosses: 0.03 });
      return [[coffret, -0.8, 0.22], [coussin(medaille, '#2f4f8a'), -0.08, 0.46], [enRelief(textures.marteau, { largeur: 0.24, profondeur: 0.12 }), 0.42, 0.72, 0.5, -Math.PI / 2], [tourner(textures.arme_heaume, 0.4), 0.95, 0.42, -0.25]];
    },
  ];
  [-2.45, 2.45].forEach((x, i) => {
    const c = poser(scene, comptoirSculpte(o, textures, 2.5), x, SALLE.z1 + 0.95);
    for (const [objet, dx, dz, ry = 0, rx = 0] of garnitures[i]()) placer(c, objet, dx, c.userData.haut + (rx ? 0.01 : 0), dz, [rx, 0, ry && rx ? ry : 0]) && !rx && (objet.rotation.y = ry);
    carte.obstacles.push({ x1: x - 1.33, z1: SALLE.z1, x2: x + 1.33, z2: SALLE.z1 + 1.95 });
  });

  // Dans les angles du fond : une armure, et de quoi s'armer à côté.
  for (const cote of [-1, 1]) {
    poser(scene, armure(o, textures, cote < 0 ? '#ffffff' : '#ffe2b0'), cote * 6.2, -4.75).rotation.y = -cote * 0.3;
    carte.obstacles.push({ x: cote * 6.2, z: -4.75, r: 0.6 });
  }
  poser(scene, tonneauArmes(o, textures, [['arme_epee', -0.12, -0.1, 0.12, 0.2], ['arme_epee', 0.14, -0.04, -0.14, 0.12], ['arme_hache', 0, 0.06, 0.05, 0.62]], 0.95), -4.85, -4.85);
  poser(scene, tonneauArmes(o, textures, [['arme_hache', -0.14, -0.06, 0.2, 0.6], ['arme_epee', 0.12, 0, -0.1, 0.16]], 0.95), 4.85, -4.85);
  for (const x of [-4.85, 4.85]) carte.obstacles.push({ x, z: -4.85, r: 0.5 });

  // ---------- Les présentoirs : dagues à gauche, pins à droite ----------
  for (const [x, l, p, couleur, garnir] of [
    [-4.4, 3.2, 0.95, ['#5a2018', '#6e2a20'], dagues(o, textures)],
    [4.5, 2.6, 1.1, ['#6a1826', '#7e2432'], pins(PIERRES, 4)],
  ]) {
    poser(scene, presentoir(o, l, p, couleur, garnir), x, -1.7);
    carte.obstacles.push({ x1: x - l / 2 - 0.15, z1: -1.7 - p / 2 - 0.15, x2: x + l / 2 + 0.15, z2: -1.7 + p / 2 + 0.15 });
  }

  // ---------- Le coin du forgeron, à gauche ----------
  const foyer = poser(scene, forge(o), -6.05, 0.85);
  foyer.rotation.y = Math.PI / 2;
  poser(scene, enclume(o, textures), -4.55, 1.35).rotation.y = 0.25;
  const pierre = poser(scene, meule(o, textures), -5.85, 3);
  pierre.rotation.y = 0.2;
  carte.obstacles.push({ x1: -6.7, z1: 0.05, x2: -5.4, z2: 1.65 }, { x: -4.65, z: 1.4, r: 0.65 }, { x: -5.85, z: 3, r: 0.75 });

  // ---------- L'essayage et la réserve, à droite ----------
  poser(scene, armure(o, textures, '#b9c8e8'), 6, 0.7).rotation.y = -0.4;
  carte.obstacles.push({ x: 6, z: 0.7, r: 0.6 });
  const reserve = poser(scene, o.caisse(1), 6.1, 2.9);
  reserve.rotation.y = 0.12;
  poser(scene, o.caisse(0.72), 5.15, 3.2).rotation.y = -0.3;
  const appuye = bouclier(textures, 0.92, '_vert');
  if (appuye) {
    appuye.rotation.set(-0.28, -0.1, 0);
    poser(scene, appuye, 6.05, 3.52, 0.46);
  }
  const pose = tourner(textures.arme_heaume, 0.42);
  if (pose) poser(scene, pose, 5.95, 2.9, 1).rotation.y = -0.3;
  carte.obstacles.push({ x1: 5.5, z1: 2.3, x2: 6.7, z2: 3.75 }, { x: 5.15, z: 3.2, r: 0.45 });

  // ---------- Les murs de côté ----------
  for (const cote of [-1, 1]) {
    const mur = new THREE.Group();
    // Repère du mur : x le long du mur, z vers la salle.
    const etendard = enRelief(textures.guilde_etendard, { largeur: 1.15, profondeur: 0.06, bosses: 0.07 });
    placer(mur, etendard, cote * 0.1, 1.75, 0.06);
    const trophee = new THREE.Group();
    for (const s of [-1, 1]) placer(trophee, arme(textures, 'arme_hache'), s * 0.42, -0.42, s > 0 ? 0 : 0.09, [0, 0, s * 0.62]);
    placer(trophee, bouclier(textures, 0.82, cote < 0 ? '_vert' : ''), 0, 0, 0.18);
    placer(mur, trophee, cote * -3.9, 2.6, 0.06);
    placer(mur, etagere(o, 2.2, [
      [tourner(textures.arme_heaume, 0.4), -0.75], [tourner(textures.arme_heaume, 0.4), -0.2], [enRelief(textures.coffre_ferme, { largeur: 0.56, profondeur: 0.3 }), 0.6],
    ], cote * 0.8), cote * 3.95, 1.95, 0);
    mur.rotation.y = (-cote * Math.PI) / 2;
    ombrer(mur);
    poser(scene, mur, cote * SALLE.x2, 0.1);
    lanterneMurale(scene, o, cote * (SALLE.x2 - 0.4), 2.7, -1.75).traverse((m) => m.isPointLight && (m.intensity = 2.2));
  }

  // Chandeliers près de la porte.
  const flammes = [];
  for (const x of [-3.4, 3.4]) {
    const chandelier = enRelief(textures.chandelier, { largeur: 1, profondeur: 0.1 });
    if (!chandelier) continue;
    chandelier.add(o.ombreAuSol(0.45));
    poser(scene, chandelier, x, 4.8);
    const f = o.halo(0.7, 0xffc870);
    poser(scene, f, x, 4.95, 1.6);
    flammes.push(f);
    carte.obstacles.push({ x, z: 4.8, r: 0.35 });
  }
  // Ceux qui flânent ne s'arrêtent ni devant la porte ni devant le comptoir.
  carte.promenade = {
    zones: [{ x1: -3.6, z1: -0.4, x2: 5, z2: 4.2 }],
    interdits: [{ x: 0, z: 5.5, r: 2.4 }, { x: 0, z: -3.2, r: 1.6 }],
  };
  const poussieres = particulesFlottantes({ nombre: 30, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xffe0a8, taille: 0.04 });
  scene.add(poussieres.objet ?? poussieres);
  let temps = 0;
  return {
    carte,
    mettreAJour(dt) {
      temps += dt;
      flammes.forEach((f, k) => f.scale.setScalar(0.65 + Math.sin(temps * 9 + k * 1.7) * 0.06));
      foyer.userData.animer(temps);
      pierre.userData.animer(temps);
      poussieres.mettreAJour?.(dt);
    },
  };
}
