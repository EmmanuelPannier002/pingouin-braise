/**
 * Décor de Shirotsume, petite ville du sud au pied des montagnes, surplombée par le manoir du comte.
 *
 * Plan (x vers l'est, z vers la caméra/le sud) :
 *  - au sud, la route de la carte (z ≈ 26) et la rue qui monte entre des maisons basses ;
 *  - la place et sa petite fontaine (z ≈ 0) ; au nord de la place, l'auberge à gauche, le magasin de vêtements à droite ;
 *  - à l'ouest de la rue, la vigne ; à l'est, un petit jardin ;
 *  - à l'est, au bout de la rue qui part de la place, la cour et le petit manoir de Kaby Melon (x ≈ 36), et un verger en face ;
 *  - au nord, l'escalier (z ≈ -11 à -17) monte à la terrasse du manoir, 3 unités plus haut, jusqu'à la grille (z ≈ -26).
 *
 * Les façades du sud, l'auberge, le magasin et le manoir ont leurs propres images, dessinées sur le même découpage que
 * les maisons de Magnolia et de Hargeon : leur relief est donc celui de facadesVille.js.
 * Les noms et les textes sont dans content/fairy/shirotsume.json.
 */
import * as THREE from 'three';
import { toile } from './armurerie.js';
import { calerAuMonde } from '../../engine/textures.js';
import { volumeImage } from './decorCarte.js';
import { briques, declarerFacade, reglerTexturesDecor } from './decorVille.js';
import { objetsDecor } from './decorHargeon.js';
import { construireColline } from './colline.js';
import { creerLisiere } from './lisiere.js';
import { blocTaille, construireCloture, construireClotureBasse, construireManoir, construirePetitManoir, pilier } from './manoir.js';
import { enRelief } from './relief.js';
import { repeindre } from './repeindre.js';
import { etalEnVolume, ombreDouce, piedArbre } from './volumesVille.js';
import { COLLINE, HAUT, hauteurColline, hauteurShirotsume, sentierColline, LIEUX_SHIROTSUME as L } from './planShirotsume.js';

const { HAUT_STORE, maison, enseigneEnVolume, creerEffaceur, reverbere, fumees, plat, ombres, boite, hasardGraine, image, panneau, vegetal, pigeons, herbeHaute, avancerTemps } = briques;

// ---------- Les couleurs du sud ----------

/** Les maisons d'enduit : murs nus et écailles (en pixels de l'image), angles de pierre et soubassement clair. */
const MAISONS_SUD = ['facade_sud_ocre', 'facade_sud_miel', 'facade_sud_brique', 'facade_sud_creme'];
const ENDUIT = [50, 117, 50, 7];
const ECAILLES = [[30, 8, 72, 86], [286, 8, 66, 92], [30, 338, 72, 34], [276, 338, 78, 34]];
/** La lucarne ovale des pignons, faite de l'arc de la porte et du vitrage de la fenêtre. */
const OCULUS = { arche: { x: 192, y: 251, dehors: [57, 45], dedans: [42, 28], cle: [9, 47] }, vitre: [47, 251, 50, 62] };
/** Les pierres de taille roses du manoir : deux rangs entiers, qui se répètent sans raccord. */
const PIERRES_MANOIR = [34, 343, 78, 37];

/** Déclare les façades de Shirotsume : chacune reprend le découpage de son modèle. */
function declarerFacades(textures) {
  for (const nom of MAISONS_SUD) {
    declarerFacade(nom, 'facade_maison_c', {
      plan: { chaines: true, pierre: null, socle: [2, 39, 14, 15], enduit: ENDUIT, ecailles: ECAILLES, geraniums: true },
      mur: { mur: [nom, ENDUIT], enduit: true, oculus: OCULUS },
    });
  }
  declarerFacade('facade_manoir', 'facade_maison_c', {
    plan: { chaines: true, pierre: PIERRES_MANOIR, pierreJusqua: 99, enduit: [40, 347, 20, 10], geraniums: true },
    mur: { mur: ['facade_manoir', PIERRES_MANOIR], entier: true, ech: 68.8 },
  });
  for (const nom of ['facade_auberge', 'facade_tailleur']) declarerFacade(nom, 'facade_port_b');
  // La maison de Kaby Melon n'a pas encore son image : la maison rose de Magnolia, repeinte en vert tendre et volets orangés.
  textures.facade_melon ??= repeindre(textures.facade_maison_c, 'facade_melon', [
    { quand: { teinte: [330, 14], s: [0.2, 1], l: [0.58, 1] }, vers: { t: 70, s: 1, l: 1 } },
    { quand: { teinte: [330, 8], s: [0.5, 1], l: [0, 0.6] }, vers: { t: 18, s: 0.95, l: 0.95 } },
  ]);
  declarerFacade('facade_melon', 'facade_maison_c', {
    plan: { chaines: true, pierreJusqua: 1.3 },
    mur: { mur: ['facade_melon', [20, 100, 8, 26]], enduit: true, socle: ['facade_melon', [15, 330, 105, 50]] },
  });
  textures.balustrade_pierre ??= repeindre(textures.guilde_balustrade, 'pierre', [{ quand: { s: [0.12, 1], l: [0.12, 1] }, vers: { t: 36, s: 0.42, l: 1.45 } }]);
}

// ---------- Petites pièces ----------

/** Le mur qui retient la terrasse : pierres de taille, contreforts, couronnement, et une balustrade au-dessus. */
function murDeSoutenement(x1, x2, textures) {
  const g = new THREE.Group();
  const l = x2 - x1;
  const milieu = (x1 + x2) / 2;
  const mur = blocTaille(l, HAUT, 0.8);
  mur.position.set(milieu, HAUT / 2, L.murZ - 0.4);
  const socle = blocTaille(l, 0.5, 1.1);
  socle.position.set(milieu, 0.25, L.murZ - 0.35);
  const bord = blocTaille(l, 0.2, 1.05);
  bord.position.set(milieu, HAUT + 0.02, L.murZ - 0.35);
  g.add(mur, socle, bord);
  const n = Math.max(1, Math.round(l / 4.6));
  for (let k = 0; k <= n; k++) {
    const x = x1 + (k * l) / n;
    const contrefort = blocTaille(0.8, HAUT - 0.2, 0.42);
    contrefort.position.set(x, HAUT / 2 - 0.1, L.murZ + 0.12);
    const tablette = boite(0.96, 0.16, 0.56, '#cfc4ae');
    tablette.position.set(x, HAUT - 0.24, L.murZ + 0.14);
    g.add(contrefort, tablette);
  }
  // Balustres en pierre, d'après la balustrade de la guilde.
  const nb = Math.round(l / 2.2);
  for (let k = 0; k < nb; k++) {
    const b = enRelief(textures.balustrade_pierre, { largeur: l / nb, profondeur: 0.18, bosses: 0.05 });
    if (!b) break;
    b.position.set(x1 + ((k + 0.5) * l) / nb, HAUT + 0.1, L.murZ - 0.5);
    b.scale.y = 0.72;
    g.add(b);
  }
  return ombres(g);
}

/** Le dessus d'une marche : de longues dalles claires, le nez usé et brillant côté ville. `decale` change les joints. */
function dalleDeMarche(largeur, decale) {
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

/** L'escalier de pierre, entre deux murets à gradins. */
function escalier() {
  const g = new THREE.Group();
  const { demi, bas, haut } = L.escalier;
  const n = 10;
  const pas = (bas - haut) / n;
  for (let k = 0; k < n; k++) {
    const y = ((k + 1) * HAUT) / n;
    const z = bas - k * pas;
    // Contremarche sombre, dalle claire qui déborde un peu.
    const corps = boite(demi * 2, y - 0.1, pas, '#8f7a5c');
    corps.position.set(0, (y - 0.1) / 2, z - pas / 2);
    const dalle = boite(demi * 2, 0.1, pas + 0.12, '#d8c8a4');
    dalle.position.set(0, y - 0.05, z - pas / 2 + 0.06);
    const dessus = new THREE.Mesh(new THREE.PlaneGeometry(demi * 2, pas + 0.12), new THREE.MeshLambertMaterial({ map: dalleDeMarche(demi * 2, k) }));
    dessus.rotation.x = -Math.PI / 2;
    dessus.position.set(0, y + 0.002, z - pas / 2 + 0.06);
    g.add(dessus);
    g.add(corps, dalle);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const z1 = bas - (k * (bas - haut)) / 4;
      const p = (bas - haut) / 4;
      const h = ((k + 1) * HAUT) / 4 + 0.55;
      const muret = blocTaille(0.6, h, p);
      muret.position.set(s * (demi + 0.3), h / 2, z1 - p / 2);
      const dessus = boite(0.8, 0.13, p + 0.08, '#d9cfbc');
      dessus.position.set(s * (demi + 0.3), h + 0.05, z1 - p / 2);
      g.add(muret, dessus);
    }
  }
  return ombres(g);
}

/** Un pot de terre cuite garni d'un buisson fleuri. */
function potFleuri(textures, l = 1.1) {
  const g = new THREE.Group();
  const pot = enRelief(textures.plante_pot, { largeur: l, profondeur: l * 0.26, bosses: 0.12 });
  if (pot) {
    pot.position.z = -l * 0.13;
    g.add(pot);
  }
  g.add(ombreDouce(l * 1.05, l * 0.7, 0.5));
  return g;
}

/**
 * Grand bac de pierre rond, plein de fleurs, tout en volume : les pierres de l'image font le tour du bac, et les fleurs
 * forment un dôme de touffes bombées qui débordent, de face comme de côté.
 */
function bacFleuri(o, textures) {
  if (!textures.massif_fleurs) return null;
  const g = new THREE.Group();
  const pierre = o.morceau('massif_fleurs', [34, 136, 146, 46]).clone();
  pierre.wrapS = THREE.MirroredRepeatWrapping;
  pierre.repeat.x *= 2;
  pierre.needsUpdate = true;
  const profil = [[0.6, 0], [0.7, 0.08], [0.76, 0.3], [0.78, 0.56]].map(([r, y]) => new THREE.Vector2(r, y));
  const cuve = new THREE.Mesh(new THREE.LatheGeometry(profil, 28), new THREE.MeshLambertMaterial({ map: pierre }));
  const claire = new THREE.MeshLambertMaterial({ color: '#cbb095' });
  const bord = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.085, 8, 28).rotateX(Math.PI / 2), claire);
  bord.position.y = 0.58;
  const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.08, 28), claire);
  pied.position.y = 0.04;
  const terre = new THREE.Mesh(new THREE.CircleGeometry(0.76, 24).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3a2a1c' }));
  terre.position.y = 0.6;
  g.add(cuve, bord, pied, terre);
  g.add(ombreDouce(2.2, 2, 0.5));
  ombres(g);
  // [morceau de l'image, largeur, angle autour du bac, distance au centre, hauteur, couché vers l'arrière] : du fond vers
  // l'avant, de plus en plus bas ; les touffes du bord regardent le ciel et passent par-dessus la pierre.
  const tout = [0, 0, 218, 124];
  const violet = [12, 36, 98, 80];
  const rose = [84, 0, 90, 66];
  const blanc = [116, 50, 92, 72];
  for (const [rect, l, angle, r, y, couche] of [
    [tout, 1.45, 0, -0.5, 0.66, 0.1],
    [rose, 0.85, -1.2, 0.3, 0.6, 0.3],
    [violet, 0.85, 1.2, 0.3, 0.6, 0.3],
    [tout, 1.7, 0, -0.16, 0.58, 0.2],
    [violet, 0.92, -0.5, 0.42, 0.55, 0.45],
    [blanc, 0.92, 0.5, 0.42, 0.55, 0.45],
    [rose, 0.62, 0, 0.52, 0.56, 0.45],
  ]) {
    const touffe = enRelief(o.morceau('massif_fleurs', rect), { largeur: l, profondeur: 0.14, bosses: 0.09, bombe: 0.12, eclat: 0.22 });
    if (!touffe) continue;
    touffe.position.z = r;
    touffe.position.y = y;
    touffe.rotation.x = -couche;
    // Pas d'ombre d'une touffe sur l'autre : le bac deviendrait noir.
    touffe.traverse((m) => (m.castShadow = m.receiveShadow = false));
    const autour = new THREE.Group();
    autour.rotation.y = angle;
    autour.add(touffe);
    g.add(autour);
  }
  return g;
}

/** Un rang de vigne : piquets, fil et ceps chargés de grappes. */
function rangDeVigne(l) {
  const g = new THREE.Group();
  const n = Math.round(l / 1.3);
  for (let k = 0; k <= n; k += 2) {
    const piquet = boite(0.1, 1.35, 0.1, '#7a5a38');
    piquet.position.set(-l / 2 + (k * l) / n, 0.67, 0);
    g.add(piquet);
  }
  for (const y of [0.75, 1.2]) {
    const fil = boite(l, 0.025, 0.025, '#5a5048');
    fil.position.y = y;
    g.add(fil);
  }
  for (let k = 0; k < n; k++) {
    const cep = vegetal('cep_vigne', 1.55);
    if (!cep) break;
    cep.position.set(-l / 2 + ((k + 0.5) * l) / n, 0, 0.02);
    g.add(cep);
  }
  return ombres(g);
}

// ---------- La ville ----------

/**
 * @returns {{ carte, auberge, vetements, fontaine, grille, fenetre, mettreAJour(dt, joueur, camera) }}
 */
export function construireShirotsume(scene, { textes, textures = {} }) {
  declarerFacades(textures);
  reglerTexturesDecor(textures);
  const o = objetsDecor(textures);
  const ciel = 0xa9d6f2;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 62, 150);
  scene.add(new THREE.HemisphereLight(0xe4eeff, 0x6a5840, 1.2));
  // Un soleil du sud, chaud et haut.
  const soleil = new THREE.DirectionalLight(0xffeac0, 2.3);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 90 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil, soleil.target);

  const carte = { zones: L.zones, obstacles: [...L.murs], hauteurSol: hauteurShirotsume, hauteurMax: HAUT + COLLINE.haut };
  const cheminees = [];
  const effaceur = creerEffaceur();
  /** Pose un objet sur le sol, à sa hauteur (place basse ou terrasse). */
  const poser = (objet, x, z, y = hauteurShirotsume(x, z)) => {
    objet.position.set(x, y, z);
    scene.add(objet);
    return objet;
  };
  const obstacle = (x, z, r) => carte.obstacles.push({ x, z, r });
  const obstacleRect = (x, z, dx, dz) => carte.obstacles.push({ x1: x - dx, z1: z - dz, x2: x + dx, z2: z + dz });

  // ---------- Sols ----------
  const PAS_HERBE = 6;
  const plan = (nom, x1, z1, x2, z2, y, pas = 4) => {
    const tex = calerAuMonde(image(nom), x1, z1, x2, z2, pas);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshLambertMaterial({ map: tex, color: nom === 'sol_paves' ? '#fff2dc' : '#ffffff' }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    m.receiveShadow = true;
    scene.add(m);
  };
  plan('sol_herbe', -70, L.murZ - 0.4, 98, 70, -0.02, PAS_HERBE);
  plan('sol_herbe', -70, -90, 98, L.murZ - 0.4, HAUT - 0.02, PAS_HERBE);
  // Les dalles se recouvrent : chacune a sa hauteur, sinon le sol tremble quand la caméra bouge.
  L.rues.forEach(([x1, z1, x2, z2], k) => plan('sol_paves', x1, z1, x2, z2, k * 0.0015));
  L.paves.forEach(([x1, z1, x2, z2], k) => plan('sol_paves', x1, z1, x2, z2, HAUT + k * 0.0015));

  // ---------- Maisons ----------
  const seuils = [];
  const poserMaison = (def, x, z, avec = []) => {
    const m = maison({ cheminee: true, toit: '#c0663f', ...def });
    poser(m.objet, x, z);
    m.objet.updateMatrixWorld(true);
    if (m.objet.userData.cheminee) cheminees.push(m.objet.localToWorld(m.objet.userData.cheminee.clone()));
    const s = m.objet.localToWorld(m.porte.clone());
    seuils.push({ x: s.x, z: s.z, r: 1.1 });
    obstacleRect(x, z, m.largeurX / 2 + 0.45, m.profondeurZ / 2 + 0.45);
    effaceur.ajouter([m.objet, ...avec], { x1: x - m.largeurX / 2, x2: x + m.largeurX / 2, z1: z - m.profondeurZ / 2, z2: z + m.profondeurZ / 2, hauteur: m.hauteur });
    return m;
  };
  L.maisons.forEach(({ x, z, l, p, etages, face, couleur }, k) => poserMaison({ l, p, etages, face, graine: 7 + k * 3, facades: [MAISONS_SUD[couleur]] }, x, z));

  // L'auberge : pierre dorée et boiseries vertes, deux stores, une terrasse.
  const nomAuberge = enseigneEnVolume('auberge');
  const auberge = poserMaison({ l: 8, p: 6, etages: 2, face: 'sud', graine: 77, facades: ['facade_auberge'], rayures: ['#a8322c', '#f4ead4'] }, L.auberge.x, L.auberge.z, [nomAuberge]);
  nomAuberge.position.set(L.auberge.x, HAUT_STORE, L.auberge.z + 3.12);
  scene.add(nomAuberge);
  for (const [nom, dx] of [['table_parasol_rouge', -2.9], ['table_parasol_rouge', 3.1]]) {
    const t = panneau(nom, 2.5);
    if (!t) continue;
    poser(t, L.auberge.x + dx, L.auberge.z + 5.3);
    t.add(ombreDouce(2.4, 1.4, 0.5));
    obstacle(L.auberge.x + dx, L.auberge.z + 5.3, 0.75);
  }
  for (const [dx, h] of [[-1.75, 1.15], [1.75, 1]]) {
    poser(o.tonneau(h), L.auberge.x + dx, L.auberge.z + 3.55);
    obstacle(L.auberge.x + dx, L.auberge.z + 3.55, 0.42);
  }

  // Le magasin de vêtements : ses mannequins sont dans les vitrines (pas d'étal devant).
  const nomVetements = enseigneEnVolume('vetements');
  const vetements = poserMaison({ l: 8, p: 6, etages: 2, face: 'sud', graine: 78, facades: ['facade_tailleur'], etalage: 'vitrine_vetements', rayures: ['#8a4a86', '#f6e8ee'] }, L.vetements.x, L.vetements.z, [nomVetements]);
  nomVetements.position.set(L.vetements.x, HAUT_STORE, L.vetements.z + 3.12);
  scene.add(nomVetements);
  for (const dx of [-1.35, 1.35]) {
    poser(potFleuri(textures, 1), L.vetements.x + dx, L.vetements.z + 3.65);
    obstacle(L.vetements.x + dx, L.vetements.z + 3.65, 0.4);
  }

  // Les enseignes de fer forgé, à l'angle des deux commerces, de part et d'autre de l'escalier.
  for (const [nom, x, s, z] of [['enseigne_auberge', L.auberge.x + 4.1, 1, L.auberge.z], ['enseigne_tailleur', L.vetements.x - 4.1, -1, L.vetements.z]]) {
    const potence = enRelief(textures[nom], { largeur: 1.9, profondeur: 0.12, bosses: 0.05, eclat: 0.2 });
    if (potence) poser(potence, x + s * 0.95, z + 2.75, 3.2);
  }

  // ---------- La colline du manoir ----------
  const { demi } = L.escalier;
  for (const [x1, x2] of [[-46, -demi - 0.6], [demi + 0.6, 74]]) scene.add(murDeSoutenement(x1, x2, textures));
  scene.add(escalier());
  for (const s of [-1, 1]) {
    poser(pilier(1.5, 0.95), s * (demi + 0.35), L.escalier.bas + 0.35);
    poser(pilier(1.25, 0.95), s * (demi + 0.35), L.escalier.haut - 0.55, HAUT);
  }
  const manoir = poser(construireManoir(), 0, L.manoir.z, HAUT);
  // Chaque vantail prend sa moitié de l'image : la grille s'ouvre dans l'histoire du comte.
  const imageGrille = textures.grille_manoir?.image;
  const moitie = imageGrille && imageGrille.width / 2;
  const vantaux = imageGrille ? [0, moitie].map((x) => o.morceau('grille_manoir', [x, 0, moitie, imageGrille.height])) : [];
  const grille = poser(construireCloture(30, { est: 14.6, images: vantaux }), 0, L.grille.z, HAUT);
  // Le jardin du comte, derrière la grille : buissons taillés, massifs et deux grands arbres.
  for (const s of [-1, 1]) {
    for (const [x, z, nom, l] of [
      [3.1, -28.2, 'buisson_rond', 1.5], [3.1, -30.4, 'buisson_rond', 1.5], [3.1, -32.6, 'buisson_rond', 1.5],
      [6.2, -29.4, 'buisson_fleuri', 2.4], [9.2, -31, 'buisson_fleuri', 2.4], [12.4, -29.2, 'buisson_rond', 1.8],
      [15.5, -31, 'buisson_fleuri', 2.4], [20.5, -32, 'cerisier', 5], [26.5, -34, 'arbre_porte_sud', 5.4], [20, -40, 'saule_pleureur', 5.4],
    ]) {
      if (s > 0 && x > 15) continue; // de ce côté, la petite colline
      const v = vegetal(nom, l);
      if (v) poser(v, s * x, z);
    }
  }
  // La petite colline, ses arbres, et l'annexe où l'on entre par la fenêtre.
  const { objets: colline, fenetre } = construireColline(image('sol_herbe'));
  scene.add(...colline);
  obstacleRect(L.annexe.x, L.annexe.z, L.annexe.l / 2 + 0.3, L.annexe.p / 2 + 0.3);
  for (const [nom, x, z, l] of COLLINE.arbres) {
    const v = vegetal(nom, l);
    if (!v) continue;
    poser(v, x, z);
    obstacle(x, z, nom.startsWith('buisson') ? 0.5 : 0.55);
    if (!nom.startsWith('buisson')) effaceur.ajouter([v], { x1: x - l * 0.1, x2: x + l * 0.1, z1: z, z2: z, hauteur: l });
  }
  // Une haie de buissons ferme le jardin du comte ; de grands arbres, le dos de la colline.
  for (let z = -27; z > -36; z -= 1.7) {
    const v = vegetal('buisson_rond', 1.8);
    if (v) poser(v, 15.7 + (Math.round(z) % 2) * 0.2, z);
  }
  for (const [nom, x, z, l] of [['arbre_porte_sud', 29.4, -27.6, 4.6], ['cerisier', 30.6, -32.4, 4.6], ['arbre_porte_sud', 29.4, -37.4, 5], ['saule_pleureur', 34, -29, 5]]) {
    const v = vegetal(nom, l);
    if (v) poser(v, x, z);
  }
  // La terrasse, devant la grille : bancs, réverbères, massifs.
  for (const s of [-1, 1]) {
    for (const x of [3.6, 11.5]) {
      poser(reverbere(), s * x, L.grille.z + 1.7);
      obstacle(s * x, L.grille.z + 1.7, 0.25);
    }
    for (const x of [5.6, 9.4]) {
      const m = bacFleuri(o, textures);
      if (!m) continue;
      m.rotation.y = s * (x > 7 ? -0.22 : 0.18); // pas tous tournés pareil
      poser(m, s * x, L.grille.z + 1.35);
      obstacle(s * x, L.grille.z + 1.35, 0.85);
    }
    const b = panneau('banc', 2);
    if (b) {
      b.add(ombreDouce(2.1, 1, 0.45));
      poser(b, s * 7.4, L.murZ - 1.9);
      obstacleRect(s * 7.4, L.murZ - 1.9, 1, 0.35);
    }
    const arbre = vegetal('cerisier', 4.4);
    if (arbre) {
      poser(arbre, s * 15.6, -20.4);
      obstacle(s * 15.6, -20.4, 0.6);
    }
  }

  // ---------- Chez Kaby Melon ----------
  const M = L.melon;
  const melon = poser(construirePetitManoir(), M.x, M.z, 0);
  obstacleRect(M.x, M.z - 3, 4.65, 3.4);
  obstacleRect(M.x + 6.5, M.z - 3.3, 2.95, 2.95);
  obstacle(M.x - 4.5, M.z - 0.9, 1.75);
  // Les colonnes, et les côtés du perron : on y monte par les marches.
  for (const s of [-1, 1]) carte.obstacles.push({ x1: M.x + (s > 0 ? 1.05 : -3.2), x2: M.x + (s > 0 ? 3.2 : -1.05), z1: M.z, z2: M.z + 2.2 });
  seuils.push({ x1: M.x - 3.3, x2: M.x + 3.3, z1: M.z, z2: M.z + 3.2 }); // pas d'herbe à travers les marches
  const C = M.cloture;
  poser(construireClotureBasse(C.x1, C.x2, C.ouverture), 0, C.z, 0);
  for (const [x1, x2] of [[C.x1, M.x - C.ouverture], [M.x + C.ouverture, C.x2]]) carte.obstacles.push({ x1: x1 - 0.4, x2: x2 + 0.4, z1: C.z - 0.35, z2: C.z + 0.35 });
  for (const s of [-1, 1]) {
    poser(potFleuri(textures, 0.95), M.x + s * 3.5, M.z + 1.6);
    obstacle(M.x + s * 3.5, M.z + 1.6, 0.38);
  }

  // ---------- La place ----------
  const fontaine = panneau('fontaine', 4.6, { eau: true });
  if (fontaine) {
    fontaine.add(ombreDouce(5.2, 3, 0.5));
    poser(fontaine, L.fontaine.x, L.fontaine.z);
    obstacle(L.fontaine.x, L.fontaine.z, 2);
  }
  for (const [x, z] of L.reverberes) {
    poser(reverbere(), x, z);
    obstacle(x, z, 0.22);
  }
  for (const [x, z] of L.bancs) {
    const b = panneau('banc', 2);
    if (!b) continue;
    b.add(ombreDouce(2.1, 1, 0.45));
    poser(b, x, z);
    obstacleRect(x, z, 1, 0.35);
  }
  for (const [nom, x, z] of L.etals) {
    const e = etalEnVolume(nom, textures[nom], 3.4);
    if (!e) continue;
    poser(e, x, z);
    obstacleRect(x, z, 1.65, 0.8);
  }
  const indicateur = panneau('poteau_indicateur', 1.5);
  if (indicateur) {
    indicateur.add(ombreDouce(1.1, 0.7, 0.5));
    poser(indicateur, L.indicateur.x, L.indicateur.z);
    obstacle(L.indicateur.x, L.indicateur.z, 0.3);
  }
  // Arbres et buissons : les racines dans l'herbe, jamais sur les pavés.
  for (const [nom, x, z, l] of L.arbres) {
    const v = vegetal(nom, l);
    if (!v) continue;
    poser(v, x, z);
    obstacle(x, z, nom.startsWith('buisson') ? 0.55 : 0.6);
    const pied = piedArbre(nom, l);
    if (pied && z > 0) effaceur.ajouter([v], { x1: x - l * 0.1, x2: x + l * 0.1, z1: z, z2: z, hauteur: l });
  }
  // Pots de fleurs devant les maisons, caisses et tonneaux du marché.
  for (const [x, z] of L.pots) {
    poser(potFleuri(textures, 0.95), x, z);
    obstacle(x, z, 0.38);
  }
  for (const [x, z, t] of L.caisses) {
    poser(o.caisse(t), x, z);
    obstacle(x, z, t * 0.72);
  }

  // ---------- La vigne ----------
  const V = L.vigne;
  for (let z = V.z1; z <= V.z2; z += 2.2) {
    poser(rangDeVigne(V.x2 - V.x1), (V.x1 + V.x2) / 2, z);
    obstacleRect((V.x1 + V.x2) / 2, z, (V.x2 - V.x1) / 2, 0.35);
  }

  const pigeonsPlace = pigeons(7, [4.5, 3.4], 2);
  scene.add(pigeonsPlace.objet);

  // ---------- L'horizon ----------
  // Les montagnes, derrière le manoir, dans la brume ; de grands arbres sur les côtés.
  const pics = textures.carte_montagnes?.image;
  if (pics) {
    const forme = { grille: 30, epaisseur: 0.25, penche: 0.1 };
    const formes = [volumeImage(pics, [0, 0, 128, 120], forme), volumeImage(pics, [128, 0, 128, 120], forme)];
    const mat = new THREE.MeshLambertMaterial({ map: textures.carte_montagnes, alphaTest: 0.5, fog: true, side: THREE.DoubleSide });
    for (const [k, x, z, l] of [[0, -38, -82, 42], [1, 2, -90, 52], [0, 44, -84, 44], [1, -74, -80, 40], [1, 80, -82, 44], [0, 116, -84, 46]]) {
      const m = new THREE.Mesh(formes[k], mat);
      m.scale.setScalar(l);
      m.position.set(x, HAUT - 2, z);
      scene.add(m);
    }
  }
  // Derrière le petit manoir, en haut du mur : le même parc que celui du comte.
  for (const [nom, x, z, l] of [['cerisier', 31, -20.6, 4.6], ['arbre_porte_sud', 37.4, -21.4, 5], ['saule_pleureur', 44, -20.8, 4.8], ['buisson_fleuri', 34.2, -19.4, 2.2], ['buisson_rond', 40.8, -19.4, 1.7]]) {
    const v = vegetal(nom, l);
    if (v) poser(v, x, z);
  }
  // Une haie ferme le verger, au sud.
  for (let x = 33; x < 48; x += 2.1) {
    const v = vegetal('buisson_rond', 1.9);
    if (v) poser(v, x, 22.6 + (Math.round(x) % 2) * 0.25);
  }
  const hasard = hasardGraine(42);
  for (let k = 0; k < 50; k++) {
    const nord = k < 22;
    const x = nord ? -52 + (k * 130) / 21 : k % 2 ? 52 + hasard() * 16 : -29 - hasard() * 16;
    const z = nord ? -50 - hasard() * 9 : -14 + hasard() * 52;
    const nom = ['arbre_porte_sud', 'cerisier', 'arbre_porte_sud', 'saule_pleureur'][Math.floor(hasard() * 4)];
    const a = vegetal(nom, 4.4 + hasard() * 3, { ombre: false, loin: true });
    if (a) poser(a, x, z);
  }

  // ---------- L'herbe ----------
  const cercle = (ob) => ('r' in ob ? { x: ob.x, z: ob.z, r: ob.r + 0.3 } : ob);
  const sentier = Array.from({ length: 16 }, (_, k) => ({ x: sentierColline(-23.4 - k * 0.85), z: -23.4 - k * 0.85, r: 0.95 })); // pas d'herbe sur la terre battue
  const niveaux = [
    { rues: L.rues, y: 0, bosse: () => 0, zone: { x1: -28, z1: Math.round(L.murZ), x2: 50, z2: 36 }, graine: 17 },
    { rues: L.paves, y: HAUT, bosse: hauteurColline, zone: { x1: -28, z1: -38, x2: 50, z2: Math.round(L.murZ) - 1 }, graine: 19 },
  ];
  for (const { rues, y, bosse, zone, graine } of niveaux) {
    const sols = rues.map(([x1, z1, x2, z2]) => ({ x1, z1, x2, z2 }));
    const { voile, touffes } = creerLisiere({ zone, sols, herbe: image('sol_herbe'), paves: image('sol_paves'), pasHerbe: PAS_HERBE, y: y + 0.017 });
    const hauteur = (x, z) => y + bosse(x, z);
    const exclure = [...carte.obstacles.map(cercle), ...seuils, ...sentier];
    scene.add(voile, herbeHaute({ points: touffes, exclure, taille: 0.3, graine: graine + 6, hauteur }));
    scene.add(herbeHaute({ zone, exclure: [...sols.map((r) => ({ x1: r.x1 - 0.3, z1: r.z1 - 0.3, x2: r.x2 + 0.3, z2: r.z2 + 0.3 })), ...exclure], densite: 2.2, graine, hauteur }));
  }

  const fumee = fumees(cheminees.filter((_, k) => k % 2 === 0));
  scene.add(fumee.objet);

  return {
    carte,
    auberge: auberge.objet,
    vetements: vetements.objet,
    fontaine,
    grille,
    fenetre,
    manoir,
    melon,
    mettreAJour(dt, joueur, camera) {
      effaceur.mettreAJour(dt, joueur, camera);
      avancerTemps(dt);
      pigeonsPlace.mettreAJour(dt, joueur);
      fumee.mettreAJour(dt);
      if (!joueur) return;
      soleil.position.set(joueur.x + 14, 32, joueur.z + 15);
      soleil.target.position.set(joueur.x, 0, joueur.z);
    },
  };
}
