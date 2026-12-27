/**
 * Le grand manoir du comte Ebar, à explorer : neuf pièces autour d'une galerie (plan : planResidence.js, meubles : mobilierEbar.js).
 *
 * Comme dans une maison de poupée, les murs au nord du joueur montent jusqu'en haut, et ceux qui sont entre la caméra et lui
 * s'abaissent (avec les meubles posés contre eux) : on voit toujours où l'on marche, et jamais dans la pièce suivante.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { buffet, bureau, canape, COUCHES_CHEMINEE, parquetClair } from './appartementLucy.js';
import { armure, placer, ratelierMural } from './armurerie.js';
import { coffre, objetsDecor } from './decorHargeon.js';
import { briques } from './decorVille.js';
import { chemineeImage, lacryma, materiauTexture, poser, poserTapisEpais, tapis } from './interieursHargeon.js';
import { plante } from './interieursShirotsume.js';
import {
  chaise, chandelierSurPied, colonne, dalles, damier, fauteuil, fourneau, globe, litBaldaquin, moellons, OR, papierPeint, piano, pileDeLivres,
  planDeTravail, portraitComte, pupitre, rayonnage, statueComte, tableDressee, vitrineTrophees,
} from './mobilierEbar.js';
import { BORNES_RESIDENCE, COFFRES_RESIDENCE, pansDeMur, PIECES, POINTS_RESIDENCE as P, PORTES, zonesResidence } from './planResidence.js';
import { enRelief, meubleEnCouches } from './relief.js';
import { ombreDouce } from './volumesVille.js';

export { BORNES_RESIDENCE, COFFRES_RESIDENCE, POINTS_RESIDENCE } from './planResidence.js';

const HAUTEUR = 3.9;
const BAS = 0.1; // part de la hauteur d'un mur abaissé
const EPAIS = 0.4;
const PORTE = 2.5; // hauteur des portes

/** Le papier peint, le bas de mur et le sol de chaque pièce. */
const HABITS = {
  cellier: { mur: () => moellons(), sol: () => dalles(), pas: 4, lambris: '#5a4c48' },
  cuisine: { papier: ['#d8c8a0', '#cdb98a', '#b89a64', '#c87a4a'], sol: () => damier('#d8cdb8', '#a8644a'), pas: 4, lambris: '#8a5a3c' },
  salle: { papier: ['#7a2f3c', '#8a3a46', '#5e2230', '#d9a336'], sol: 'parquet', pas: 3, lambris: '#6a3c2a' },
  galerie: { papier: ['#3c4a6a', '#46567a', '#2e3a56', '#d9a336'], sol: () => damier('#d8d0c4', '#4a4a62'), pas: 4, lambris: '#6a4a38' },
  musique: { papier: ['#6a7a5a', '#768866', '#546248', '#e0c070'], sol: 'parquet', pas: 3, lambris: '#7a5038' },
  hall: { papier: ['#6a3a5e', '#78466c', '#54304a', '#e0b040'], sol: () => damier('#e4dccc', '#7c5a78'), pas: 4, lambris: '#6a3f34' },
  serre: { papier: ['#b8ccb4', '#c6d8c0', '#94ac90', '#6a9a5a'], sol: 'paves', pas: 4, lambris: '#7a8a6a' },
  chambre: { papier: ['#8a5a86', '#966894', '#70466c', '#f0c868'], sol: 'parquet', pas: 3, lambris: '#7a4a3a' },
  cabinet: { papier: ['#4a3a30', '#56453a', '#382a22', '#c08a3c'], sol: 'parquet', pas: 3, lambris: '#5a3a28' },
  trophees: { papier: ['#3a5a5a', '#446868', '#2c4646', '#e0b040'], sol: () => damier('#cfc8bc', '#3f5f60'), pas: 4, lambris: '#6a4634' },
};

/** @returns {{ carte, coffres, lacryma, mettreAJour(dt, joueur) }} */
export function construireResidence(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  scene.background = new THREE.Color(0x0d080c);
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x6a5058, 1.25));
  const jour = new THREE.DirectionalLight(0xffe6c0, 1.5);
  jour.castShadow = true;
  jour.shadow.mapSize.set(2048, 2048);
  Object.assign(jour.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 50 });
  jour.shadow.bias = -0.0008;
  jour.shadow.normalBias = 0.03;
  scene.add(jour, jour.target);

  const carte = { zones: zonesResidence(), obstacles: [], hauteurSol: () => 0 };
  const obstacle = (x1, z1, x2, z2) => carte.obstacles.push({ x1, z1, x2, z2 });
  const rond = (x, z, r) => carte.obstacles.push({ x, z, r });
  const poserEn = (objet, x, z, y = 0) => objet && poser(scene, objet, x, z, y);

  // ---------- Sols ----------
  const parquet = parquetClair(textures.parquet_taverne);
  const teintes = { salle: '#d4a088', musique: '#d8b090', chambre: '#d0a4a0', cabinet: '#cc9e7c' };
  const papiers = {};
  for (const [id, h] of Object.entries(HABITS)) {
    papiers[id] = h.papier ? papierPeint(h.papier) : h.mur();
    const { x1, x2, z1, z2 } = PIECES[id];
    const motif = h.sol === 'parquet' ? parquet : h.sol === 'paves' ? textures.sol_paves : h.sol();
    const mat = materiauTexture(motif ?? 'parquet', (x2 - x1) / h.pas, (z2 - z1) / h.pas, teintes[id]);
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), mat);
    sol.receiveShadow = true;
    poser(scene, sol, (x1 + x2) / 2, (z1 + z2) / 2);
  }
  const boyau = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4).rotateX(-Math.PI / 2), materiauTexture(dalles(), 0.7, 1, '#8a8088'));
  poser(scene, boyau, -20.5, 24);

  // ---------- Murs ----------
  // `z` : au sud de cette ligne, le mur est haut ; au nord, il s'abaisse, et ce qui est contre lui avec.
  const mobiles = [];
  const mobile = (z) => {
    const g = new THREE.Group();
    scene.add(g);
    mobiles.push({ g, z, part: null });
    return g;
  };
  const contre = Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, mobile(p.z1)]));
  const boiserie = new THREE.MeshLambertMaterial({ color: '#8a5a40' });
  const panneau = (texture, l, h, x0, y0) => {
    const m = materiauTexture(texture, l / 2.4, h / 2.4);
    m.map.offset.set(x0 / 2.4, y0 / 2.4);
    return m;
  };
  /** Un pan de mur sur `longueur`, ses deux faces tapissées ; dans un repère où il va d'ouest en est. */
  const pan = (g, longueur, x0, y1, y2, [sud, nord], epais = EPAIS) => {
    const face = (id) => (id ? panneau(papiers[id], longueur, y2 - y1, x0, y1) : boiserie);
    const m = new THREE.Mesh(new THREE.BoxGeometry(longueur, y2 - y1, epais), [boiserie, boiserie, boiserie, boiserie, face(sud), face(nord)]);
    m.castShadow = m.receiveShadow = true;
    placer(g, m, 0, (y1 + y2) / 2, 0);
    if (y1 === 0) {
      for (const [id, s] of [[sud, 1], [nord, -1]]) {
        if (!id) continue;
        const teinte = HABITS[id].lambris;
        placer(g, boite(longueur, 0.95, 0.06, teinte), 0, 0.475, s * (epais / 2 + 0.02));
        placer(g, boite(longueur, 0.1, 0.14, '#b98a5c'), 0, 0.98, s * (epais / 2 + 0.04));
        placer(g, boite(longueur, 0.18, 0.12, '#4a2e24'), 0, 0.09, s * (epais / 2 + 0.04));
        const n = Math.floor(longueur / 0.62);
        for (let k = 0; k < n; k++) placer(g, boite(0.4, 0.52, 0.04, '#a87a54'), -longueur / 2 + ((k + 0.5) * longueur) / n, 0.54, s * (epais / 2 + 0.05));
      }
    }
    placer(g, boite(longueur + 0.02, 0.16, epais + 0.24, '#b98a5c'), 0, y2 - 0.08, 0);
    placer(g, boite(longueur + 0.02, 0.05, epais + 0.28, OR), 0, y2 - 0.2, 0);
  };
  for (const m of pansDeMur()) {
    if (m.mur === 'h') {
      const g = new THREE.Group();
      contre[m.sud].add(g);
      g.position.set((m.x1 + m.x2) / 2, 0, m.z);
      pan(g, m.x2 - m.x1, m.x1, 0, HAUTEUR, [m.sud, null]);
      continue;
    }
    const g = new THREE.Group();
    mobile((m.z1 + m.z2) / 2 - 0.4).add(g);
    g.position.set(m.x, 0, (m.z1 + m.z2) / 2);
    g.rotation.y = Math.PI / 2; // +z du pan regarde l'est
    pan(g, m.z2 - m.z1, -m.z2, 0, HAUTEUR, [m.est, m.ouest]);
  }
  // Le mur du sud, toujours bas : la caméra regarde par-dessus.
  for (const [x1, x2] of [[-27, -21.6], [-19.4, 27]]) poser(scene, boite(x2 - x1, 0.4, EPAIS, '#6a4636'), (x1 + x2) / 2, 22.1, 0.2);
  for (const x of [-21.8, -19.2]) poser(scene, boite(0.4, 0.4, 3, '#5a4c48'), x, 23.6, 0.2);

  // Les portes : un linteau et deux montants, dans le mur ; un seuil au sol.
  const cloison = Object.entries(PIECES);
  for (const p of PORTES) {
    const l = p.demi * 2;
    const id = p.mur === 'h' ? cloison.find(([, q]) => q.z1 === p.z && p.x > q.x1 && p.x < q.x2)[0] : null;
    const autour = id ? contre[id] : mobile(p.z - p.demi - 0.2);
    const g = new THREE.Group();
    autour.add(g);
    g.position.set(p.x, 0, p.z);
    if (!id) g.rotation.y = Math.PI / 2;
    const [est, ouest] = id ? [id, null] : ['est', 'ouest'].map((c) => cloison.find(([, q]) => q[c === 'est' ? 'x1' : 'x2'] === p.x && p.z > q.z1 && p.z < q.z2)[0]);
    pan(g, l, 0, PORTE, HAUTEUR, [est, ouest]);
    for (const s of [-1, 1]) placer(g, boite(0.22, PORTE, EPAIS + 0.22, '#a8744c'), s * p.demi, PORTE / 2, 0);
    placer(g, boite(l + 0.5, 0.24, EPAIS + 0.3, '#c08a5c'), 0, PORTE, 0);
    placer(g, boite(0.4, 0.34, 0.12, OR), 0, PORTE + 0.08, EPAIS / 2 + 0.14);
    const seuil = boite(id ? l : EPAIS + 0.3, 0.02, id ? EPAIS + 0.3 : l, '#8a5a40');
    seuil.receiveShadow = true;
    poser(scene, seuil, p.x, p.z, 0.01);
  }

  // ---------- Contre les murs ----------
  /** Pose un objet contre le mur nord d'une pièce ; `demi`, `p` : ce qu'il occupe au sol. */
  const adosser = (id, objet, x, { y = 0, dz = EPAIS / 2, demi = 0, p = 0 } = {}) => {
    if (!objet) return null;
    const z = PIECES[id].z1;
    placer(contre[id], objet, x, y, z + dz);
    if (demi) obstacle(x - demi, z, x + demi, z + dz + p);
    return objet;
  };
  const lueurs = []; // les flammes à faire vaciller
  const lampes = []; // où sont les lampes : les plus proches du joueur éclairent vraiment
  const applique = (id, x, y = 2.5) => {
    const g = new THREE.Group();
    placer(g, boite(0.14, 0.4, 0.08, OR), 0, 0, 0.04);
    placer(g, boite(0.08, 0.08, 0.3, OR), 0, -0.05, 0.18);
    const verre = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.08, 0.26, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(1.25) }));
    placer(g, verre, 0, 0.12, 0.32);
    const h = o.halo(1.1, 0xffb860);
    placer(g, h, 0, 0.12, 0.36);
    adosser(id, g, x, { y });
    lueurs.push([h, 1.1]);
    lampes.push([x, PIECES[id].z1 + 1.1, y]);
  };
  const bougies = (x, z, l) => {
    const c = poserEn(chandelierSurPied(o, textures, l), x, z);
    lueurs.push([c.userData.flamme, 1.3]);
    lampes.push([x, z + 0.4, 1.7]);
    rond(x, z, 0.32);
  };
  const lustre = (x, z, l = 2.2, y = 3) => {
    const m = enRelief(textures.lustre, { largeur: l, profondeur: 0.14, eclat: 0.25 });
    if (!m) return;
    // Accroché au plafond : il disparaît avec le mur quand on passe derrière.
    const g = mobile(z - 0.5);
    placer(g, m, x, y, z);
    lampes.push([x, z + 1.6, 4]);
  };
  const rideaux = (id, x, l = 1.3) => {
    for (const s of [-1, 1]) {
      const r = enRelief(textures.guilde_rideau, { largeur: l, profondeur: 0.14, bosses: 0.1 });
      if (!r) return;
      r.scale.set(s, 1.75, 1);
      if (s < 0) r.traverse((m) => m.isMesh && (m.material = Object.assign(m.material.clone(), { side: THREE.DoubleSide })));
      adosser(id, r, x + s * l * 0.62, { y: 1 });
    }
  };
  const cheminee = (id, x) => {
    if (!textures.cheminee) return;
    const feu = chemineeImage(o, 0.45);
    adosser(id, feu, x, { dz: 0.5 });
    adosser(id, meubleEnCouches(o, 'cheminee', textures.cheminee, 3, COUCHES_CHEMINEE), x, { demi: 1.6, p: 0.75 });
    feux.push(feu);
  };
  const feux = [];
  const tapisDe = (l, p, x, z, fond, bord, accent = '#d9a336', enLong = p > l) => poserTapisEpais(scene, carte, tapis(l, p, fond, bord, { accent }), l, p, bord, '#e0c890', x, z, { enLong });

  // Cellier : tonneaux couchés sur leur chantier, caisses, bouteilles.
  for (const [x, z, h] of [[-15.2, 11.4, 1.25], [-15.3, 12.8, 1.1], [-25.9, 14, 1.2], [-25.8, 15.4, 1.15]]) {
    poserEn(o.tonneau(h), x, z);
    rond(x, z, 0.5);
  }
  for (const [x, z, t] of [[-15.3, 20.6, 1], [-16.4, 21, 0.75], [-25.8, 20.4, 0.9], [-25.7, 19.2, 0.7]]) {
    poserEn(o.caisse(t), x, z);
    rond(x, z, t * 0.72);
  }
  for (const x of [-23.6, -17.4]) adosser('cellier', meubleEnCouches(o, 'etagere_bouteilles', textures.etagere_bouteilles, 1.9, [[[0, 0, 208, 208], 0, 0.42], [[0, 0, 208, 24], 0.4, 0.1], [[0, 70, 208, 14], 0.4, 0.1], [[0, 126, 208, 14], 0.4, 0.1], [[0, 186, 208, 22], 0.4, 0.1]]), x, { demi: 0.95, p: 0.6 });
  applique('cellier', -21.9);
  applique('cellier', -16);

  // Cuisine : le fourneau et sa marmite, deux plans de travail, le buffet.
  const four = fourneau(o);
  adosser('cuisine', four, -10, { demi: 1.3, p: 1 });
  lueurs.push([four.userData.feu, 1]);
  adosser('cuisine', meubleEnCouches(o, 'etagere_bouteilles', textures.etagere_bouteilles, 2, [[[0, 0, 208, 208], 0, 0.42], [[0, 0, 208, 24], 0.4, 0.1], [[0, 186, 208, 22], 0.4, 0.1]]), -7.6, { demi: 1, p: 0.6 });
  adosser('cuisine', buffet(o, textures), -1.8, { demi: 1.05, p: 0.9 });
  const pile = enRelief(textures.pile_assiettes_11, { largeur: 0.55, profondeur: 0.12, bosses: 0.04 });
  adosser('cuisine', pile, -2.2, { y: 1.24, dz: 0.55 });
  for (const [x, z, l] of [[-7.4, 16.2, 3.2], [-0.8, 15.2, 2.8]]) {
    poserEn(planDeTravail(o, l), x, z);
    obstacle(x - l / 2, z - 0.6, x + l / 2, z + 0.6);
  }
  for (const [x, z] of [[-13, 20.8], [-12, 21.2]]) {
    poserEn(o.tonneau(0.95), x, z);
    rond(x, z, 0.42);
  }
  applique('cuisine', -12.9);
  applique('cuisine', 0.6);
  lustre(-4.4, 16.6, 1.7);

  // Salle à manger : une table pour vingt, un seul couvert.
  tapisDe(13.4, 5, 14.6, 15.6, '#5e2230', '#2c141c');
  poserEn(tableDressee(textures, 10, 1.7), 14.6, 15.6);
  obstacle(9.5, 14.7, 19.7, 16.5);
  for (const x of [10.8, 13.3, 15.9, 18.4]) {
    poserEn(chaise(o), x, 14.2);
    const c = poserEn(chaise(o), x, 17);
    c.rotation.y = Math.PI;
    rond(x, 14.3, 0.32);
    rond(x, 17, 0.32);
  }
  cheminee('salle', 21.4);
  adosser('salle', buffet(o, textures), 8, { demi: 1.05, p: 0.9 });
  adosser('salle', portraitComte({ l: 1.5, h: 1.3, fond: '#2f4a6a' }), 21.4, { y: 2.5 });
  rideaux('salle', 11.8, 1.1);
  for (const x of [5.6, 18.7, 24.2]) applique('salle', x);
  lustre(14.6, 15.2, 2.6);
  plante(scene, carte, textures, 25.6, 11.6, 1.2);
  plante(scene, carte, textures, 5.4, 20.6, 1.2);

  // Galerie : un long tapis, le comte partout, des armures au garde-à-vous.
  tapisDe(44, 2.6, 0, 6.6, '#8a2436', '#3a1420', '#d9a336', false);
  const fonds = ['#6a3a52', '#2f4a6a', '#3a5a48', '#6a4a2f', '#5a3a62'];
  [-24, -14, -9.6, -5.4, 5.4, 9.6, 14, 24].forEach((x, k) => adosser('galerie', portraitComte({ l: k % 2 ? 1.2 : 1.6, h: k % 2 ? 1.5 : 1.9, fond: fonds[k % 5], profil: k % 3 === 1 }), x, { y: 1.35 }));
  for (const x of [-26, -21.9, -11.8, -7.5, -3, 3, 7.5, 11.8, 21.9, 26]) applique('galerie', x);
  for (const [x, teinte] of [[-16.2, '#ffffff'], [-3.2, '#ffd890'], [3.2, '#ffd890'], [16.2, '#ffffff']]) {
    adosser('galerie', armure(o, textures, teinte), x, { dz: 0.7, demi: 0.5, p: 0.5 });
  }
  for (const [x, z] of [[-26, 8.8], [26, 8.8], [-10, 9.2], [10, 9.2]]) plante(scene, carte, textures, x, z, 1.1);

  // Salon de musique : le piano, un canapé et deux fauteuils pour l'écouter.
  tapisDe(6.4, 5.6, -22.6, -7, '#3f5a48', '#22342a');
  poserEn(piano(), P.piano.x, P.piano.z - 0.6);
  obstacle(P.piano.x - 1.1, P.piano.z - 2.7, P.piano.x + 1.1, P.piano.z + 0.6);
  for (const [x, z, r] of [[-22.4, -1.4, Math.PI], [-24.6, -1.8, Math.PI * 0.85], [-14.6, -0.2, -Math.PI / 2]]) {
    poserEn(fauteuil('#4a6a8a', '#34506c'), x, z).rotation.y = r;
    rond(x, z, 0.65);
  }
  adosser('musique', rayonnage(o, textures), -11.4, { demi: 0.95, p: 0.7 });
  adosser('musique', rayonnage(o, textures), -13.4, { demi: 0.95, p: 0.7 });
  adosser('musique', portraitComte({ l: 2, h: 1.6, fond: '#5a3a62', profil: true }), -23.4, { y: 1.8 });
  rideaux('musique', -15.8, 1);
  for (const x of [-25.6, -21, -16.8]) applique('musique', x);
  bougies(-11.4, 1.8);
  bougies(-26, -10.6);
  poserEn(globe(), -11.3, -8.4);
  rond(-11.3, -8.4, 0.45);
  lustre(-18, -5, 2);

  // Grand hall : colonnes, statues, et le plus grand portrait de la maison.
  tapisDe(4.4, 11.6, 0, -3.9, '#8a2436', '#3a1420');
  for (const s of [-1, 1]) {
    placer(mobile(-10.1), colonne(HAUTEUR), s * 8.4, 0, -9.6);
    rond(s * 8.4, -9.6, 0.45);
    poserEn(statueComte(s < 0 ? '#d8d2c4' : '#d8b45a'), s * 5, -9.6);
    rond(s * 5, -9.6, 0.75);
    adosser('hall', portraitComte({ l: 1.5, h: 1.9, fond: s < 0 ? '#2f4a6a' : '#3a5a48', profil: true }), s * 7, { y: 1.4 });
    rideaux('hall', s * 2.9, 0.9);
    applique('hall', s * 9.2);
    applique('hall', s * 1.9);
    bougies(s * 3.4, 1.6, 1);
  }
  adosser('hall', portraitComte({ l: 1.7, h: 1.05, fond: '#7a2f3f' }), 0, { y: 2.74 });
  lustre(0, -4, 3, 2.8);
  const cristal = poserEn(lacryma(o), P.lacryma.x, P.lacryma.z);
  cristal.traverse((m) => m.isPointLight && (m.intensity = 2.5)); // à l'intérieur, elle éblouirait
  rond(P.lacryma.x, P.lacryma.z, 0.6);

  // Jardin d'hiver : une fontaine, des arbres en bacs, des massifs.
  const fontaine = briques.panneau('fontaine', 3.4, { eau: true });
  if (fontaine) {
    fontaine.add(ombreDouce(3.8, 2.2, 0.5));
    poserEn(fontaine, 18.5, -6);
    rond(18.5, -6, 1.5);
  }
  for (const [nom, x, z, l] of [['cerisier', 12.2, -9.6, 3.2], ['arbre_porte_sud', 24.6, -6.2, 3.2], ['cerisier', 25, 0.6, 2.8], ['buisson_fleuri', 12.4, 1, 1.9], ['buisson_rond', 14.6, 1.4, 1.3], ['buisson_fleuri', 22.6, 1.2, 1.9], ['buisson_rond', 22.4, -9.8, 1.4], ['buisson_fleuri', 14.6, -10.4, 1.9]]) {
    const v = briques.vegetal(nom, l);
    if (!v) continue;
    // Sa jardinière de pierre : une bordure, de la terre.
    const r = l * 0.26 + 0.2;
    const bac = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.34, 18), new THREE.MeshLambertMaterial({ color: '#b8ab94' }));
    const terre = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.1, r - 0.1, 0.36, 18), new THREE.MeshLambertMaterial({ color: '#4a3424' }));
    bac.castShadow = bac.receiveShadow = true;
    const g = nom.startsWith('buisson') ? scene : mobile(z - 0.4);
    placer(g, bac, x, 0.17, z);
    placer(g, terre, x, 0.17, z);
    placer(g, v, x, 0.32, z);
    rond(x, z, r + 0.1);
  }
  for (const x of [11.4, 16, 21.2, 25.6]) applique('serre', x);
  for (const x of [15.2, 22.2]) {
    const banc = briques.panneau('banc', 1.8);
    if (!banc) break;
    poserEn(banc, x, -2.2);
    obstacle(x - 0.9, -2.5, x + 0.9, -1.9);
  }

  // Chambre du comte : le lit, le secrétaire (la clé est dedans), des miroirs.
  tapisDe(6.4, 5.4, P.lit.x, -20.2, '#7c3870', '#3c1a38');
  poserEn(litBaldaquin(o), P.lit.x, P.lit.z - 1.6);
  obstacle(P.lit.x - 1.6, P.lit.z - 3.4, P.lit.x + 1.6, P.lit.z + 0.2);
  const secretaire = bureau(o, textures);
  if (secretaire) {
    poserEn(secretaire, P.secretaire.x, P.secretaire.z - 1.1);
    poserEn(pileDeLivres(2, 3), P.secretaire.x - 0.6, P.secretaire.z - 0.7, 0.98);
  }
  obstacle(P.secretaire.x - 1, P.secretaire.z - 1.1, P.secretaire.x + 1, P.secretaire.z - 0.2);
  adosser('chambre', portraitComte({ l: 2.2, h: 1.5, fond: '#6a3a52' }), -22.9, { y: 1.9 });
  adosser('chambre', portraitComte({ l: 1.4, h: 1.8, fond: '#2f4a6a', profil: true }), -13.3, { y: 1.5 });
  adosser('chambre', buffet(o, textures), -25.4, { demi: 1.05, p: 0.9 });
  for (const x of [-20.6, -14.8, -10.2]) applique('chambre', x);
  poserEn(fauteuil('#96508a', '#7c3870'), -11.4, -16.4).rotation.y = -0.8;
  rond(-11.4, -16.4, 0.65);
  bougies(-14.6, -23.6);
  bougies(-26, -17.4);

  // Salle des trophées : vitrines, armures, armes jamais décrochées.
  tapisDe(8, 5, 18, -18.6, '#2c4646', '#182828');
  for (const x of [11.8, P.vitrine.x]) adosser('trophees', vitrineTrophees(o), x, { demi: 1.2, p: 0.7 });
  adosser('trophees', ratelierMural(o, textures, 3.4, 1.9, [['arme_epee', -1.1, 0.3], ['arme_hache', -0.35, 0.3], ['arme_bouclier', 0.55, 0.5], ['arme_heaume', 1.2, 0.8]]), 18.6, { y: 1.15 });
  adosser('trophees', portraitComte({ l: 1.4, h: 1.7, fond: '#6a4a2f' }), 22.4, { y: 1.5 });
  for (const [x, z] of [[11, -15.4], [11, -18.4], [25.4, -15.4], [25.4, -18.4]]) {
    poserEn(armure(o, textures, x > 20 ? '#ffd890' : '#ffffff'), x, z).rotation.y = x > 20 ? -1.2 : 1.2;
    rond(x, z, 0.5);
  }
  poserEn(statueComte('#d8b45a'), 18, -18.6);
  rond(18, -18.6, 0.75);
  for (const x of [9.9, 16.2, 20.9, 25.8]) applique('trophees', x);
  lustre(18, -20.5, 1.9);

  // Cabinet de lecture : le calme, un pupitre, un fauteuil, des livres jusqu'au plafond.
  tapisDe(6, 5, 0, -19.6, '#3a4a6a', '#222c44');
  poserEn(pupitre(), P.pupitre.x, P.pupitre.z);
  rond(P.pupitre.x, P.pupitre.z, 0.45);
  poserEn(fauteuil('#2f5a4a', '#1f4034'), -2.6, -20.8).rotation.y = 0.6;
  rond(-2.6, -20.8, 0.65);
  for (const x of [-8, -6.1, -4.2, 4.2, 6.1, 8]) adosser('cabinet', rayonnage(o, textures), x, { demi: 0.95, p: 0.7 });
  cheminee('cabinet', 0);
  adosser('cabinet', portraitComte({ l: 1.6, h: 1.1, fond: '#3a5a48' }), 0, { y: 2.6 });
  for (const s of [-1, 1]) {
    bougies(s * 2.6, -23.6);
    bougies(s * 8, -13.8);
  }
  const sofa = canape(o, textures);
  if (sofa) {
    poserEn(sofa, -7.6, -18.6);
    obstacle(-8.8, -18.8, -6.7, -16.5);
  }
  for (const [x, z, n, k] of [[5.6, -18, 6, 1], [6.4, -17.2, 4, 4], [3.4, -23.8, 5, 2], [-5, -22.8, 7, 3]]) {
    poserEn(pileDeLivres(n, k), x, z);
    rond(x, z, 0.28);
  }

  // ---------- Coffres ----------
  const coffres = {};
  for (const [id, p] of Object.entries(COFFRES_RESIDENCE)) {
    coffres[id] = poserEn(coffre(), p.x, p.z);
    rond(p.x, p.z, 0.55);
  }

  scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  const poussieres = particulesFlottantes({ nombre: 60, boite: [24, 3.4, 18], centre: [0, 2, 0], couleur: 0xffe8b8, taille: 0.04 });
  scene.add(poussieres.objet);
  const eclairages = Array.from({ length: 5 }, () => {
    const l = new THREE.PointLight(0xffb868, 9, 8, 1.5);
    scene.add(l);
    return l;
  });

  let temps = 0;
  /** Un mur monte ou s'abaisse ; une fois bas, ce qui était accroché dessus ne se voit plus. */
  const regler = (m, joueur, dt) => {
    const but = joueur.z > m.z + 0.15 ? 1 : BAS;
    const avant = m.part;
    if (avant === null) m.part = but;
    else if (avant === but) return;
    else m.part = but > avant ? Math.min(but, avant + dt * 3.4) : Math.max(but, avant - dt * 3.4);
    m.g.scale.y = m.part;
  };
  return {
    carte,
    coffres,
    lacryma: cristal,
    mettreAJour(dt, joueur) {
      temps += dt;
      lueurs.forEach(([h, taille], k) => h.scale.setScalar(taille * (1 + Math.sin(temps * 9 + k * 1.7) * 0.07)));
      feux.forEach((f) => f.userData.animer(temps));
      briques.avancerTemps(dt);
      cristal.userData.cristal && (cristal.userData.cristal.position.y = (cristal.userData.hauteurCristal ?? 0.72) + Math.sin(temps * 1.6) * 0.07);
      poussieres.mettreAJour(dt);
      if (!joueur) return;
      for (const m of mobiles) regler(m, joueur, dt);
      poussieres.objet.position.set(joueur.x, 0, joueur.z);
      jour.position.set(joueur.x - 6, 15, joueur.z + 9);
      jour.target.position.set(joueur.x, 0, joueur.z - 2);
      // Les cinq lampes les plus proches éclairent vraiment.
      const proches = lampes.map((l) => [Math.hypot(l[0] - joueur.x, l[1] - joueur.z + 1.5), l]).sort((a, b) => a[0] - b[0]);
      eclairages.forEach((l, k) => {
        const [d, [x, z, y]] = proches[k];
        l.position.set(x, y, z);
        l.intensity = 9 * Math.max(0, 1 - d / 14);
      });
    },
  };
}
