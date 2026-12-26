/**
 * La bibliothèque du comte Ebar, où l'on entre par la fenêtre : rayonnages jusqu'au plafond, deux rayons au milieu de la
 * pièce, le bureau du comte, et un passage secret derrière les deux bibliothèques du fond, qui pivotent.
 * Textes et scènes : content/fairy/residence.json ; la mise en scène est dans scenesResidence.js.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { bureau, parquetClair } from './appartementLucy.js';
import { ombrer, placer, planche } from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { lanterneMurale, piece, poser, poserTapisEpais, tapis } from './interieursHargeon.js';
import { eclairer, plante } from './interieursShirotsume.js';
import { boiseries } from './interieursVille.js';
import { chandelierSurPied, echelle, fauteuil, globe, papierPeint, pileDeLivres, portraitComte, rayonnage } from './mobilierEbar.js';
import { enRelief } from './relief.js';

const S = { x1: -9.6, x2: 9.6, z1: -7, z2: 6 };

/** Où est chaque chose, et où chacun se tient pendant les scènes. */
export const PLAN_BIBLIOTHEQUE = {
  salle: S,
  entree: [0, 4.6],
  // Là où l'on fouille : [x, z] devant l'endroit, et le côté où l'on regarde.
  fouilles: {
    fouilleOuest: { x: -7.6, z: -5.4, regard: 'haut' },
    fouilleEst: { x: 7.6, z: -5.4, regard: 'haut' },
    fouilleRayonGauche: { x: -5.6, z: -0.6, regard: 'haut' },
    fouilleRayonDroit: { x: 5.6, z: -0.6, regard: 'haut' },
    fouilleBureau: { x: 6.6, z: 4.2, regard: 'haut' },
  },
  passage: { x: 0, z: -5.6 },
  trappe: { x: -4.4, z: 0.9 },
  equipe: { natsu: [-1.5, 1.9, 'haut'], lucy: [0.1, 2.3, 'haut'], happy: [1.6, 1.9, 'haut'] },
  porte: [-9.1, -3.2], // la double porte du comte, dans le mur de l'ouest : ses servantes arrivent par là
  comte: [0.1, -1],
  servantes: { grosse_servante: [0.1, -2.1], servante_balai: [-3.2, -2.9], servante_plumeau: [-1.7, -4], servante_plateau: [1.9, -4], servante_seau: [3.4, -2.9] },
  renforts: { servante_plateau: [-1.9, -3.2], servante_balai: [0.1, -3.8], servante_seau: [2.1, -3.2] },
};

const PASSAGE = { demi: 1.9, haut: 2.3 };

/** L'ouverture noire derrière les bibliothèques : un encadrement de pierre, trois marches qui s'enfoncent. */
function ouverture() {
  const g = new THREE.Group();
  const { demi, haut } = PASSAGE;
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(demi * 2, haut), new THREE.MeshBasicMaterial({ color: 0x07050a })), 0, haut / 2, 0.02);
  for (let k = 0; k < 4; k++) placer(g, boite(demi * 2 - 0.5 - k * 0.2, 0.12, 0.05, ['#4a4048', '#38303a', '#28222c', '#1a161e'][k]), 0, 0.06 + k * 0.17, 0.05);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) placer(g, boite(0.3 + (k % 2) * 0.1, haut / 6 - 0.02, 0.22, k % 2 ? '#8a7e78' : '#a0938a'), s * (demi - 0.14), ((k + 0.5) * haut) / 6, 0.1);
  for (let k = 0; k < 7; k++) placer(g, boite((demi * 2) / 7 - 0.03, 0.34, 0.26, k % 2 ? '#8a7e78' : '#a0938a'), -demi + ((k + 0.5) * demi * 2) / 7, haut - 0.1, 0.12);
  return ombrer(g);
}

const PORTE = { demi: 1.05, haut: 2.55 };
/** La double porte du comte, à panneaux et poignées dorées ; `userData.pousser(t)` : 0 fermée, 1 grande ouverte. */
function doublePorte(o) {
  const g = new THREE.Group();
  const { demi, haut } = PORTE;
  placer(g, new THREE.Mesh(new THREE.PlaneGeometry(demi * 2, haut), new THREE.MeshBasicMaterial({ color: 0x0a0608 })), 0, haut / 2, 0.02);
  for (const s of [-1, 1]) placer(g, planche(o, 0.22, haut + 0.1, 0.26, '#b8845c'), s * (demi + 0.11), haut / 2, 0.1);
  placer(g, planche(o, demi * 2 + 0.7, 0.26, 0.32, '#c89468'), 0, haut + 0.12, 0.12);
  placer(g, boite(demi * 2 + 0.76, 0.05, 0.36, '#d9a336'), 0, haut + 0.27, 0.12);
  const battants = [-1, 1].map((s) => {
    const gond = new THREE.Group();
    placer(gond, planche(o, demi - 0.02, haut - 0.04, 0.09, '#8a4a3e'), (-s * demi) / 2, haut / 2, 0);
    for (const [y, h] of [[0.62, 0.8], [1.72, 1.1]]) {
      placer(gond, boite(demi - 0.34, h, 0.05, '#6a342e'), (-s * demi) / 2, y, 0.04);
      placer(gond, boite(demi - 0.5, h - 0.18, 0.05, '#a05a48'), (-s * demi) / 2, y, 0.06);
    }
    placer(gond, new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshLambertMaterial({ color: '#eeb02e' })), -s * (demi - 0.14), 1.1, 0.12);
    gond.position.set(s * demi, 0, 0.1);
    g.add(gond);
    return { gond, s };
  });
  g.userData.pousser = (t) => battants.forEach(({ gond, s }) => (gond.rotation.y = s * t * 1.75));
  return ombrer(g);
}

const TRAPPE = 1.5;
/** La trappe dans le plancher : un couvercle à lames, sa serrure en or, et dessous une échelle qui descend dans le noir. */
function trappe(o) {
  const g = new THREE.Group();
  const cadre = new THREE.Group();
  for (const s of [-1, 1]) {
    placer(cadre, boite(TRAPPE + 0.2, 0.05, 0.1, '#5a3828'), 0, 0.02, (s * TRAPPE) / 2);
    placer(cadre, boite(0.1, 0.05, TRAPPE + 0.2, '#5a3828'), (s * TRAPPE) / 2, 0.02, 0);
  }
  const trou = new THREE.Group();
  placer(trou, new THREE.Mesh(new THREE.PlaneGeometry(TRAPPE, TRAPPE), new THREE.MeshBasicMaterial({ color: 0x08050a })), 0, 0.012, 0, [-Math.PI / 2]);
  for (let k = 0; k < 4; k++) placer(trou, boite(TRAPPE - 0.3 - k * 0.16, 0.02, 0.2, ['#8a6248', '#6a4a38', '#46302a', '#2a1e1e'][k]), 0, 0.02, 0.5 - k * 0.33);
  const couvercle = new THREE.Group();
  for (let k = 0; k < 5; k++) placer(couvercle, planche(o, TRAPPE - 0.04, 0.07, TRAPPE / 5 - 0.02, k % 2 ? '#9a6a50' : '#a87458'), 0, 0.045, (k + 0.5) * (TRAPPE / 5));
  for (const x of [-0.5, 0.5]) placer(couvercle, boite(0.09, 0.03, TRAPPE - 0.1, '#3a2c2c'), x, 0.09, TRAPPE / 2);
  placer(couvercle, boite(0.3, 0.05, 0.36, '#d9a336'), 0, 0.1, TRAPPE - 0.32);
  placer(couvercle, boite(0.07, 0.02, 0.16, '#1a1014'), 0, 0.13, TRAPPE - 0.32);
  couvercle.position.z = -TRAPPE / 2; // il tourne sur son bord du fond
  g.add(cadre, trou, couvercle);
  g.userData.lever = (t) => (couvercle.rotation.x = -t * 1.9);
  return ombrer(g);
}

/**
 * @returns {{ carte, salle, porte: { objet, ouvrir(oui) }, trappe: { objet, ouvrir() }, passage: { ouvrir(vite), ouvert }, fouille: Record<id, objet>, mettreAJour(dt) }}
 *   ouvert, trappeOuverte : ils le sont déjà (partie en cours).
 */
export function construireBibliotheque(scene, { textures = {}, ouvert = false, trappeOuverte = false } = {}) {
  const o = objetsDecor(textures);
  const P = PLAN_BIBLIOTHEQUE;
  const carte = piece(scene, {
    salle: S,
    murImage: papierPeint(['#4a2f45', '#573750', '#3a2438', '#c89a4a']),
    solImage: parquetClair(textures.parquet_taverne),
    teinteSol: '#b07a5c',
    jour: { ciel: 0xfff0dc, sol: 0x8a6a58, force: 1.25, lampes: 7 },
  });
  eclairer(scene, { force: 1.5 });
  boiseries(scene, o, S, []);
  carte.obstacles.push({ x1: S.x1, z1: S.z1, x2: S.x2, z2: S.z1 + 0.75 });

  // ---------- Le mur du fond ----------
  const fouille = {};
  for (const x of [-8.55, -6.65, -4.75, -2.85, 2.85, 4.75, 6.65, 8.55]) {
    const r = poser(scene, rayonnage(o, textures), x, S.z1 + 0.05);
    if (x === -6.65) fouille.fouilleOuest = r;
    if (x === 6.65) fouille.fouilleEst = r;
  }
  poser(scene, ouverture(), 0, S.z1 + 0.04);
  // Les deux bibliothèques du milieu, chacune sur un gond, au bord de l'ouverture.
  const battants = [-1, 1].map((s) => {
    const gond = new THREE.Group();
    placer(gond, rayonnage(o, textures), -s * 0.95, 0, -0.3);
    return Object.assign(poser(scene, gond, s * PASSAGE.demi, S.z1 + 0.42), { userData: { cote: s } });
  });
  let part = ouvert ? 1 : 0;
  let but = part;
  const tourner = () => battants.forEach((b) => (b.rotation.y = b.userData.cote * (part * part * (3 - 2 * part)) * 1.75));
  tourner();
  for (const [x, profil, fond] of [[-7.6, false, '#5a3a62'], [-3.8, true, '#2f4a6a'], [0, false, '#7a2f3f'], [3.8, true, '#3a5a48'], [7.6, false, '#6a4a2f']]) {
    poser(scene, portraitComte({ l: x ? 1.05 : 1.4, h: x ? 1.2 : 1.5, fond, profil }), x, S.z1 + 0.1, x ? 3.05 : 2.85);
  }

  const porte = poser(scene, doublePorte(o), S.x1 + 0.02, P.porte[1]);
  porte.rotation.y = Math.PI / 2;
  let partPorte = 0;
  let butPorte = 0;

  // ---------- Au milieu ----------
  for (const s of [-1, 1]) {
    for (const dx of [-0.95, 0.95]) {
      const r = poser(scene, rayonnage(o, textures), s * 5.6 + dx, -1.9);
      if (dx < 0) fouille[s < 0 ? 'fouilleRayonGauche' : 'fouilleRayonDroit'] = r;
    }
    carte.obstacles.push({ x1: s * 5.6 - 1.95, z1: -2, x2: s * 5.6 + 1.95, z2: -1.25 });
  }
  poserTapisEpais(scene, carte, tapis(5, 5.4, '#7a2436', '#3a1626', { accent: '#d9a336' }), 5, 5.4, '#3a1626', '#e0c080', 0, 1.2, { enLong: true });
  poser(scene, echelle(o), -8.3, S.z1 + 1.35);
  carte.obstacles.push({ x: -8.3, z: S.z1 + 1.3, r: 0.4 });

  const plancher = poser(scene, trappe(o), P.trappe.x, P.trappe.z);
  let leve = trappeOuverte ? 1 : 0;
  let butTrappe = leve;
  plancher.userData.lever(leve);

  // ---------- Le coin du bureau, à droite ; le coin lecture, à gauche ----------
  poserTapisEpais(scene, carte, tapis(3.8, 3, '#3a4a6a', '#222c44', { accent: '#d9a336' }), 3.8, 3, '#222c44', '#e0d0a0', 6.6, 3);
  const table = bureau(o, textures);
  if (table) {
    fouille.fouilleBureau = poser(scene, table, 6.6, 2.5);
    poser(scene, pileDeLivres(3, 2), 6, 2.85, 0.98);
  }
  carte.obstacles.push({ x1: 5.6, z1: 2.4, x2: 7.6, z2: 3.45 });
  const siege = poser(scene, fauteuil(), -7.6, 2.6);
  siege.rotation.y = 0.7;
  carte.obstacles.push({ x: -7.6, z: 2.6, r: 0.65 });
  poser(scene, globe(), -5.4, 3.7);
  carte.obstacles.push({ x: -5.4, z: 3.7, r: 0.45 });
  for (const [x, z, n, graine] of [[-6.3, 0.2, 5, 1], [-8.7, 0.9, 6, 4], [3.1, -1.6, 7, 2], [-3.1, -1.6, 5, 5], [8.7, 0.6, 4, 3]]) {
    poser(scene, pileDeLivres(n, graine), x, z);
    carte.obstacles.push({ x, z, r: 0.28 });
  }
  const flammes = [];
  for (const [x, z] of [[-8.8, 4.5], [8.8, 4.6], [-3.1, -5.1], [3.1, -5.1]]) {
    flammes.push(poser(scene, chandelierSurPied(o, textures), x, z).userData.flamme);
    carte.obstacles.push({ x, z, r: 0.35 });
  }
  plante(scene, carte, textures, 8.6, -4.2, 1.1);
  const lustre = enRelief(textures.lustre, { largeur: 2.2, profondeur: 0.14, eclat: 0.25 });
  if (lustre) poser(scene, lustre, 0, 1.4, 3.8);
  for (const s of [-1, 1]) {
    lanterneMurale(scene, o, s * 9.2, 2.9, s < 0 ? -1.1 : -3.2).traverse((m) => m.isPointLight && (m.intensity = 3));
    // De lourdes tentures sur les murs de côté.
    if (!textures.guilde_rideau) continue;
    for (const z of [-0.4, 2.4]) {
      const t = enRelief(textures.guilde_rideau, { largeur: 1.5, profondeur: 0.16, bosses: 0.12 });
      t.rotation.y = (-s * Math.PI) / 2;
      t.scale.y = 1.7;
      poser(scene, t, s * (S.x2 - 0.06), z, 0.9);
    }
  }
  placer(scene, planche(o, 2.6, 0.14, 0.6, '#c89878'), 0, 0.07, S.z2 + 0.5);

  scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  const poussieres = particulesFlottantes({ nombre: 40, boite: [18, 3.4, 12], centre: [0, 2, 0], couleur: 0xffe8b8, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  const passage = {
    get ouvert() {
      return but === 1;
    },
    ouvrir() {
      but = 1;
    },
  };
  return {
    carte,
    salle: S,
    fouille,
    passage,
    porte: { objet: porte, ouvrir: (oui = true) => (butPorte = oui ? 1 : 0) },
    trappe: { objet: plancher, ouvrir: () => (butTrappe = 1) },
    mettreAJour(dt) {
      temps += dt;
      if (part < but) {
        part = Math.min(but, part + dt / 1.8);
        tourner();
      }
      if (partPorte !== butPorte) {
        partPorte = butPorte > partPorte ? Math.min(1, partPorte + dt / 0.4) : Math.max(0, partPorte - dt / 0.5);
        porte.userData.pousser(partPorte * (2 - partPorte));
      }
      if (leve < butTrappe) {
        leve = Math.min(1, leve + dt / 0.9);
        plancher.userData.lever(leve * leve);
      }
      flammes.forEach((f, k) => f.scale.setScalar(1.2 + Math.sin(temps * 9 + k * 1.7) * 0.1));
      poussieres.mettreAJour(dt);
    },
  };
}
