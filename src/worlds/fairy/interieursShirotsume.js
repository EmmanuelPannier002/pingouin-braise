/**
 * Intérieurs de Shirotsume : l'auberge (on y mange, on y dort) et le magasin de vêtements.
 * Même pièce et mêmes meubles que les autres intérieurs ; les vêtements en volume viennent de vetements.js.
 * Textes et personnages : content/fairy/shirotsume.json.
 */
import * as THREE from 'three';
import { boite, particulesFlottantes } from '../../engine/decor.js';
import { filtrerDecor } from '../../engine/textures.js';
import { buffet, COUCHES_CHEMINEE, fenetre, parquetClair, tacheDeSoleil } from './appartementLucy.js';
import { coussin, etagere, ombrer, pieces, placer, planche, registre, toile, tourner } from './armurerie.js';
import { objetsDecor } from './decorHargeon.js';
import { chemineeImage, COTES_TABLE, lanterneMurale, piece, poser, poserTapisEpais, SALLE, tableRonde, tabouret, tapis } from './interieursHargeon.js';
import { boiseries, comptoirSculpte } from './interieursVille.js';
import { enRelief, meubleEnCouches } from './relief.js';
import { chargerVetements, dessinVetement, tenueDrapee } from './vetements.js';
import { ombreDouce } from './volumesVille.js';

/** Le plein soleil du sud qui entre dans la pièce, et ses ombres. */
export function eclairer(scene, { force = 1.9 } = {}) {
  const jour = new THREE.DirectionalLight(0xfff0d0, force);
  jour.position.set(-6.5, 11, 9);
  jour.castShadow = true;
  jour.shadow.mapSize.set(2048, 2048);
  Object.assign(jour.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 40 });
  jour.shadow.bias = -0.0008;
  jour.shadow.normalBias = 0.02;
  scene.add(jour);
  scene.traverse((m) => {
    if (m.isPointLight) m.castShadow = false;
    if (m.isMesh) m.receiveShadow = true;
  });
}

/** Fenêtres des murs de côté, avec leur tache de soleil au sol. `places` : [côté (-1 ouest, 1 est), z]. */
export function fenetres(scene, o, textures, S, places) {
  for (const [cote, z] of places) {
    const f = fenetre(o, textures, false);
    if (f) {
      f.rotation.y = (-cote * Math.PI) / 2;
      poser(scene, f, cote * -S.x1, z, 1.6);
      // Du côté du soleil, le cadre barrerait la pièce d'une grande ombre.
      if (cote < 0) f.traverse((m) => (m.castShadow = false));
    }
    const tache = tacheDeSoleil();
    tache.rotation.z = Math.PI / 2;
    poser(scene, tache, cote * (-S.x1 - 2.3), z + 0.3, 0.021);
  }
}

/** Grande plante verte en pot. */
export function plante(scene, carte, textures, x, z, l = 1.2) {
  const p = enRelief(textures.plante_pot, { largeur: l, profondeur: 0.3, bosses: 0.14 });
  if (!p) return;
  p.add(ombreDouce(l, l * 0.7, 0.5));
  poser(scene, p, x, z);
  carte.obstacles.push({ x, z: z + 0.1, r: l * 0.36 });
}

// ---------- L'auberge ----------

const SALLE_AUBERGE = { x1: -8.5, x2: 8.5, z1: -6.5, z2: 6 };

/** Les tables rondes de l'auberge : leur centre. Les clients (shirotsume.json, auberge.clients) s'y assoient. */
export const TABLES_AUBERGE = [
  { x: -5.2, z: 0.4 },
  { x: 4.6, z: 0.9 },
  { x: -3.8, z: 4 },
  { x: 4.9, z: 4.2 },
];

/** L'escalier des chambres : il monte vers l'est, le long du mur du fond, avec sa rampe de bois tourné. */
function escalierDesChambres(o) {
  const g = new THREE.Group();
  const [n, l, h, p] = [9, 0.46, 0.34, 1.35];
  for (let k = 0; k < n; k++) {
    const haut = (k + 1) * h;
    const x = (k + 0.5) * l;
    placer(g, planche(o, l, haut - 0.06, p, '#b88a70'), x, (haut - 0.06) / 2, p / 2);
    placer(g, planche(o, l + 0.07, 0.08, p + 0.1, '#f0c0a0'), x - 0.03, haut - 0.03, p / 2 + 0.03);
    const balustre = new THREE.Mesh(
      new THREE.LatheGeometry([[0.05, 0], [0.03, 0.1], [0.06, 0.28], [0.03, 0.52], [0.045, 0.74]].map(([r, y]) => new THREE.Vector2(r, y)), 8),
      new THREE.MeshLambertMaterial({ color: '#8a5230' }),
    );
    placer(g, balustre, x, haut, p - 0.06);
  }
  const pente = Math.atan2(h, l);
  placer(g, planche(o, Math.hypot(n * l, n * h), 0.1, 0.14, '#e0a888'), (n * l) / 2, (n * h) / 2 + 0.95, p - 0.06, [0, 0, pente]);
  // Le poteau de départ, sa boule, et un tapis rouge qui monte.
  placer(g, planche(o, 0.2, 1.35, 0.2, '#c89878'), -0.02, 0.67, p - 0.06);
  placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshLambertMaterial({ color: '#d9a336' })), -0.02, 1.46, p - 0.06);
  for (let k = 0; k < n; k++) placer(g, boite(l + 0.09, 0.03, 0.72, k % 2 ? '#8e2f34' : '#983840'), (k + 0.5) * l - 0.03, (k + 1) * h + 0.02, p / 2 - 0.08);
  return ombrer(g);
}

/** Tresses d'ail et saucissons pendus à une barre : on mange bien ici. */
function provisions(o) {
  const g = new THREE.Group();
  placer(g, planche(o, 2.1, 0.08, 0.08, '#c89878'), 0, 0, 0.22);
  const fil = new THREE.MeshLambertMaterial({ color: '#c8b088' });
  [-0.85, -0.45, 0, 0.45, 0.85].forEach((x, k) => {
    placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), fil), x, -0.1, 0.22);
    if (k % 2) {
      const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 4, 10), new THREE.MeshLambertMaterial({ color: k === 1 ? '#8e3a2c' : '#a04c34' }));
      placer(g, s, x, -0.44, 0.22);
      for (const y of [-0.32, -0.55]) placer(g, new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.01, 5, 12), fil), x, y, 0.22, [Math.PI / 2, 0, 0]);
      return;
    }
    for (let i = 0; i < 6; i++) {
      const gousse = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshLambertMaterial({ color: i % 2 ? '#f2e8d8' : '#e4d2c4' }));
      placer(g, gousse, x + (i % 2 ? 0.05 : -0.05), -0.24 - i * 0.09, 0.24);
    }
  });
  return ombrer(g);
}

/** Une auberge claire et chaude : cheminée, comptoir et tableau des clés, escalier des chambres, tables dressées. */
export function construireAuberge(scene, { textures = {}, clients = [] } = {}) {
  const o = objetsDecor(textures);
  const S = SALLE_AUBERGE;
  const carte = piece(scene, {
    salle: S,
    murImage: textures.mur_taverne,
    solImage: parquetClair(textures.parquet_taverne),
    teinteSol: '#c08a62',
    jour: { ciel: 0xfff4e0, sol: 0xa88a68, force: 1.35, lampes: 5 },
  });
  eclairer(scene);
  boiseries(scene, o, S, [-3.2, 3.2]);
  fenetres(scene, o, textures, S, [[-1, -2.2], [-1, 2.6], [1, 1.2]]);

  // ---------- Le comptoir, les bouteilles et les clés des chambres ----------
  carte.obstacles.push({ x1: S.x1, z1: S.z1, x2: S.x2, z2: S.z1 + 0.55 });
  const bar = poser(scene, comptoirSculpte(o, textures, 3.6), 0, S.z1 + 0.95);
  carte.obstacles.push({ x1: -1.95, z1: S.z1, x2: 1.95, z2: S.z1 + 2 });
  const haut = bar.userData.haut;
  placer(bar, registre(), 1.1, haut, 0.5, [0, 0.12, 0]);
  placer(bar, pieces([[0, 0, 4], [0.16, 0.05, 2]]), 0.55, haut, 0.6);
  for (const [nom, l, x, z] of [['chope_biere', 0.34, -1.35, 0.5], ['chope_biere', 0.34, -1, 0.62], ['pile_assiettes_5', 0.5, -0.4, 0.4]]) {
    placer(bar, enRelief(textures[nom], { largeur: l, profondeur: 0.1, bosses: 0.04 }), x, haut, z);
  }
  const cles = meubleEnCouches(o, 'presentoir_cles', textures.presentoir_cles, 1.5, [
    [[0, 0, 204, 222], 0, 0.08],
    [[0, 0, 204, 46], 0.06, 0.1],
    [[0, 192, 204, 30], 0.06, 0.1],
    [[4, 40, 22, 160], 0.06, 0.08],
    [[178, 40, 22, 160], 0.06, 0.08],
  ]);
  if (cles) poser(scene, cles, 0, S.z1 + 0.05, 2.05);
  for (const x of [-2.1, 2.1]) {
    const bouteilles = enRelief(textures.etagere_bouteilles, { largeur: 1.9, profondeur: 0.24, bosses: 0.08 });
    if (bouteilles) poser(scene, bouteilles, x, S.z1 + 0.05, 2.1);
  }

  // ---------- La cheminée et son coin ----------
  const feu = o.panneau('cheminee', 1) ? chemineeImage(o, 0.4) : null;
  if (feu) {
    poser(scene, feu, -5.6, S.z1 + 0.32);
    poser(scene, meubleEnCouches(o, 'cheminee', textures.cheminee, 3, COUCHES_CHEMINEE), -5.6, S.z1);
    carte.obstacles.push({ x1: -7.2, z1: S.z1, x2: -4, z2: S.z1 + 0.95 });
  }
  poserTapisEpais(scene, carte, tapis(3.6, 2, '#8a3a2a', '#3a1a1c', { accent: '#4a6a4a' }), 3.6, 2, '#3a1a1c', '#d8b888', -5.6, -4.1);
  for (const x of [-6.5, -4.7]) {
    poser(scene, tabouret(o), x, -4);
    carte.obstacles.push({ x, z: -4, r: 0.32 });
  }

  // ---------- L'escalier des chambres ----------
  poser(scene, escalierDesChambres(o), 4.2, S.z1 + 0.05);
  carte.obstacles.push({ x1: 3.9, z1: S.z1, x2: S.x2, z2: S.z1 + 1.65 });
  poser(scene, provisions(o), -2.1, S.z1 + 0.04, 4.4);

  // ---------- Le long des murs ----------
  const vaisselier = buffet(o, textures);
  if (vaisselier) {
    vaisselier.rotation.y = -Math.PI / 2;
    poser(scene, vaisselier, S.x2 - 0.02, -2.6);
    carte.obstacles.push({ x1: S.x2 - 1, z1: -3.7, x2: S.x2, z2: -1.5 });
    for (const [nom, l, z] of [['plat_poulet', 0.55, -3.1], ['plat_salade', 0.5, -2.45], ['pile_assiettes_8', 0.5, -1.9]]) {
      const plat = enRelief(textures[nom], { largeur: l, profondeur: 0.1, bosses: 0.04 });
      if (plat) poser(scene, plat, S.x2 - 0.45, z, 1.25);
    }
  }
  plante(scene, carte, textures, -7.7, 5, 1.3);
  plante(scene, carte, textures, 7.8, 5.2, 1.3);
  for (const [x, z, h] of [[-7.8, -4.9, 1.2], [-7.7, -3.9, 1]]) {
    poser(scene, o.tonneau(h), x, z);
    carte.obstacles.push({ x, z, r: 0.5 });
  }

  // ---------- Les tables ----------
  poserTapisEpais(scene, carte, (() => {
    const t = tapis(6.4, 2.2, '#2f5a5a', '#1a2a30', { accent: '#a8482a' });
    t.rotation.z = Math.PI / 2;
    return t;
  })(), 2.2, 6.4, '#1a2a30', '#d8c8a0', 0, 1.8, { enLong: true });
  const occupes = new Set(clients.map((c) => `${c.table} ${c.cote}`));
  const chopes = [];
  TABLES_AUBERGE.forEach(({ x, z }, i) => {
    const table = poser(scene, tableRonde(o, textures, clients.filter((c) => c.table === i)), x, z);
    chopes.push(...table.userData.chopes);
    carte.obstacles.push({ x, z, r: 0.85 });
    for (const [cote, { dx, dz }] of Object.entries(COTES_TABLE)) {
      const occupe = occupes.has(`${i} ${cote}`);
      if (!occupe && cote !== 'ouest' && cote !== 'est') continue;
      poser(scene, tabouret(o), x + dx, z + dz + (occupe ? (cote === 'sud' ? 0.06 : -0.12) : 0));
      if (!occupe) carte.obstacles.push({ x: x + dx, z: z + dz, r: 0.3 });
    }
    // Un petit bouquet au milieu des tables libres.
    if (!clients.some((c) => c.table === i)) {
      const fleurs = enRelief(textures.massif_fleurs, { largeur: 0.55, profondeur: 0.12, bosses: 0.08 });
      if (fleurs) poser(scene, fleurs, x, z - 0.05, 0.77);
    }
  });
  const lustre = enRelief(textures.lustre, { largeur: 1.9, profondeur: 0.12, eclat: 0.25 });
  if (lustre) poser(scene, lustre, 0, -1.6, 3.5);
  for (const x of [-3.2, 3.2]) lanterneMurale(scene, o, x, 3.05, S.z1 + 0.6).traverse((m) => m.isPointLight && (m.intensity = 2));

  scene.traverse((m) => m.isMesh && m.material?.isMeshLambertMaterial && (m.receiveShadow = true));
  const poussieres = particulesFlottantes({ nombre: 30, boite: [14, 3, 10], centre: [0, 2, 0], couleur: 0xffe8b8, taille: 0.04 });
  scene.add(poussieres.objet);
  let temps = 0;
  return {
    carte,
    salle: S,
    chopes,
    mettreAJour(dt) {
      temps += dt;
      feu?.userData.animer(temps);
      poussieres.mettreAJour(dt);
    },
  };
}

// ---------- Le magasin de vêtements ----------

/** Où se placer pour regarder le miroir et la cabine. */
export const POINTS_VETEMENTS = { miroir: { x: 4.9, z: 2.5 }, cabine: { x: 5.5, z: -3.1 } };

/** Une penderie : deux montants de bois, une tringle, et des vêtements serrés sur leurs cintres. `tenues` : [vêtement, couleur]. */
function penderie(o, l, tenues) {
  const g = new THREE.Group();
  const h = 1.95;
  for (const s of [-1, 1]) {
    placer(g, planche(o, 0.12, h, 0.12, '#c89878'), (s * l) / 2, h / 2, 0);
    placer(g, planche(o, 0.14, 0.12, 0.95, '#b88868'), (s * l) / 2, 0.06, 0);
    placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshLambertMaterial({ color: '#d9a336' })), (s * l) / 2, h + 0.06, 0);
  }
  const fer = new THREE.MeshLambertMaterial({ color: '#5a5048' });
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, l, 8), fer), 0, h - 0.1, 0, [0, 0, Math.PI / 2]);
  placer(g, planche(o, l, 0.07, 0.6, '#b88868'), 0, 0.2, 0);
  tenues.forEach(([nom, couleur], k) => {
    const tex = dessinVetement(nom, couleur);
    if (!tex) return;
    const largeur = { robe: 1.05, chemise: 0.92, manteau: 0.88 }[nom];
    const tenue = enRelief(tex, { largeur, profondeur: 0.13, bosses: 0.06, eclat: 0.12 });
    const x = -l / 2 + 0.42 + (k * (l - 0.84)) / (tenues.length - 1);
    const hauteur = (largeur * tex.image.height) / tex.image.width;
    // Un peu de biais, comme sur une vraie tringle : on voit la tenue et son épaisseur.
    const cintre = new THREE.Group();
    placer(cintre, tenue, 0, h - 0.05 - hauteur, -0.06); // le crochet du cintre passe par-dessus la tringle
    placer(g, cintre, x, 0, 0, [0, k % 2 ? 0.5 : 0.62, 0]);
  });
  g.add(ombreDouce(l + 0.7, 1.5, 0.45));
  return ombrer(g);
}

/** Le buste de couture nu : son image tournée autour de l'axe, trois pieds de bois compris. */
function busteNu(textures, l = 0.72) {
  const g = new THREE.Group();
  const buste = enRelief(textures.magasin_mannequin, { largeur: l, profondeur: 0.16, bombe: 0.16, eclat: 0.1 });
  if (buste) placer(g, buste, 0, 0, -0.12);
  g.add(ombreDouce(1.1, 0.8, 0.5));
  return ombrer(g);
}

/** Un mannequin de couture, sa tenue drapée tout autour (l'image fait le tour du corps), sur un pied de bois tourné. */
function mannequin([nom, couleur], chapeau) {
  const g = new THREE.Group();
  const bois = new THREE.MeshLambertMaterial({ color: '#9a6238' });
  const tour = (profil) => new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), 16), bois);
  g.add(tour([[0.34, 0], [0.34, 0.06], [0.1, 0.12], [0.05, 0.2], [0.05, 0.6]]));
  const tex = tenueDrapee(nom, couleur);
  if (!tex) return g;
  const l = nom === 'robe' ? 1.2 : 0.95;
  const h = (l * tex.image.height) / tex.image.width;
  const pied = nom === 'robe' ? 0.22 : 0.42;
  placer(g, tourner(tex, l, 0.62), 0, pied, 0);
  const y = pied + h * 0.95;
  const lin = new THREE.MeshLambertMaterial({ color: '#ead8b8' });
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.22, 12), lin), 0, y + 0.04, 0);
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), lin);
  tete.scale.y = 1.2;
  placer(g, tete, 0, y + 0.3, 0);
  if (chapeau) placer(g, tourner(dessinVetement('chapeau', chapeau), 0.74), 0, y + 0.3, 0);
  g.add(ombreDouce(1.3, 0.9, 0.5));
  return ombrer(g);
}

/** Rouleaux d'étoffe debout dans un casier. */
function rouleaux(o, couleurs) {
  const g = new THREE.Group();
  const l = couleurs.length * 0.26 + 0.2;
  placer(g, planche(o, l, 0.5, 0.5, '#b88868'), 0, 0.25, 0);
  couleurs.forEach((c, k) => {
    const h = 1.15 + ((k * 7) % 4) * 0.09;
    const x = -l / 2 + 0.23 + k * 0.26;
    const tissu = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, h, 14), toile(24, 32, (ctx) => {
      const base = new THREE.Color(c);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `#${base.clone().multiplyScalar(0.86 + 0.2 * Math.abs(Math.sin(i * 1.3))).getHexString()}`;
        ctx.fillRect(i, 0, 1, 32);
      }
      ctx.fillStyle = 'rgba(255,244,214,0.55)';
      if (k % 2) for (let y = 3; y < 32; y += 7) for (let i = (y % 2) * 3; i < 24; i += 6) ctx.fillRect(i, y, 2, 2);
      else for (const y of [4, 27]) ctx.fillRect(0, y, 24, 2);
    }));
    placer(g, tissu, x, 0.3 + h / 2, 0.02 * (k % 3), [-0.05, 0, ((k % 3) - 1) * 0.03]);
    placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h + 0.1, 8), new THREE.MeshLambertMaterial({ color: '#d8c49a' })), x, 0.3 + h / 2, 0.02 * (k % 3), [-0.05, 0, ((k % 3) - 1) * 0.03]);
  });
  g.add(ombreDouce(l + 0.4, 1, 0.45));
  return ombrer(g);
}

/** Le grand miroir sur pied : la glace en retrait dans son cadre doré, et deux pieds qui s'écartent vers l'avant. */
function miroirSurPied(textures) {
  const g = new THREE.Group();
  const l = 1.6;
  const cadre = enRelief(textures.magasin_miroir, { largeur: l, profondeur: 0.2, bosses: 0.09, eclat: 0.22 });
  if (cadre) placer(g, cadre, 0, 0, -0.1);
  const dore = new THREE.MeshLambertMaterial({ color: '#c98a2c' });
  for (const s of [-1, 1]) {
    placer(g, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.85), dore), s * l * 0.42, 0.065, 0);
    for (const z of [-0.42, 0.42]) placer(g, new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), dore), s * l * 0.42, 0.09, z);
  }
  g.add(ombreDouce(1.8, 1.1, 0.5));
  return ombrer(g);
}

/** Le tour de l'ouverture de la cabine, dans son image : tout ce qui est dedans est effacé, pour y creuser une vraie pièce. */
const OUVERTURE_CABINE = [21, 46, 134, 168];
const RIDEAU_CABINE = [19, 54, 68, 160];
const cadresCabine = new WeakMap();
function cadreCabine(texture) {
  if (!cadresCabine.has(texture)) {
    const toileCadre = document.createElement('canvas');
    toileCadre.width = texture.image.width;
    toileCadre.height = texture.image.height;
    const ctx = toileCadre.getContext('2d');
    ctx.drawImage(texture.image, 0, 0);
    ctx.clearRect(...OUVERTURE_CABINE);
    const cadre = filtrerDecor(new THREE.CanvasTexture(toileCadre));
    cadre.colorSpace = THREE.SRGBColorSpace;
    cadresCabine.set(texture, cadre);
  }
  return cadresCabine.get(texture);
}

/** La cabine d'essayage : une vraie petite pièce de bois derrière son cadre sculpté, et un lourd rideau à moitié tiré. */
function cabine(o, textures) {
  const g = new THREE.Group();
  const tex = textures.magasin_cabine;
  if (!tex) return g;
  const [l, p] = [2.45, 1.4];
  const u = l / tex.image.width;
  const h = tex.image.height * u;
  const X = (px) => px * u - l / 2;
  const Y = (py) => h - py * u;
  placer(g, enRelief(cadreCabine(tex), { largeur: l, profondeur: 0.2, bosses: 0.08, eclat: 0.12 }), 0, 0, p / 2 - 0.16);
  const [ox, oy, ol, oh] = OUVERTURE_CABINE;
  const haut = Y(oy) + 0.12;
  for (const x of [X(ox) - 0.06, X(ox + ol) + 0.06]) placer(g, planche(o, 0.12, haut, p - 0.2, '#a87048'), x, haut / 2, -0.1);
  placer(g, planche(o, ol * u, haut, 0.08, '#7a4c30'), X(ox + ol / 2), haut / 2, -p / 2 + 0.04);
  placer(g, planche(o, l - 0.1, 0.1, p, '#c08a58'), 0, haut + 0.05, -0.08);
  placer(g, planche(o, ol * u, 0.1, p - 0.1, '#c08a58'), X(ox + ol / 2), Y(oy + oh) - 0.05, -0.02);
  placer(g, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ol * u, 8), new THREE.MeshLambertMaterial({ color: '#d9a336' })), X(ox + ol / 2), Y(52), p / 2 - 0.22, [0, 0, Math.PI / 2]);
  const [rx, ry, rl, rh] = RIDEAU_CABINE;
  const rideau = enRelief(o.morceau('magasin_cabine', RIDEAU_CABINE), { largeur: rl * u, profondeur: 0.14, bosses: 0.14, eclat: 0.12 });
  if (rideau) placer(g, rideau, X(rx + rl / 2), Y(ry + rh), p / 2 - 0.36);
  placer(g, tabouret(o), 0.55, Y(oy + oh), -0.15);
  return ombrer(g);
}

/** Le magasin de vêtements : comptoir de la couturière, penderies, mannequins, étoffes, cabine et miroir. */
export function construireMagasinVetements(scene, { textures = {} } = {}) {
  const o = objetsDecor(textures);
  chargerVetements(textures);
  const S = SALLE;
  // Des murs clairs, à fines rayures : rien à voir avec la pierre de l'armurerie.
  const papier = toile(64, 64, (ctx) => {
    ctx.fillStyle = '#f0dcc8';
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) {
      ctx.fillStyle = '#e4c2b4';
      ctx.fillRect(x, 0, 6, 64);
      ctx.fillStyle = '#d8a8a0';
      ctx.fillRect(x + 6, 0, 1, 64);
      ctx.fillStyle = '#c98a92';
      for (let y = (x % 32 ? 10 : 26); y < 64; y += 32) {
        ctx.fillRect(x + 10, y, 3, 3);
        ctx.fillRect(x + 9, y + 1, 5, 1);
        ctx.fillRect(x + 11, y - 1, 1, 5);
        ctx.fillStyle = '#7a9a6a';
        ctx.fillRect(x + 11, y + 4, 1, 3);
        ctx.fillStyle = '#c98a92';
      }
    }
  }).map;
  const carte = piece(scene, { murImage: papier, solImage: parquetClair(textures.parquet_taverne), teinteSol: '#f0d0ac', jour: { ciel: 0xfff6ec, sol: 0xb89a80, force: 1.45, lampes: 4 } });
  eclairer(scene, { force: 1.8 });
  boiseries(scene, o, S);
  fenetres(scene, o, textures, S, [[-1, 1.8], [1, 0]]);

  const allee = tapis(7.4, 2.6, '#7a3a6a', '#3a1a34', { accent: '#c8743a' });
  allee.rotation.z = Math.PI / 2;
  poserTapisEpais(scene, carte, allee, 2.6, 7.4, '#3a1a34', '#e0c8a8', 0, 1.7, { enLong: true });

  // ---------- Au fond : la couturière entre ses deux comptoirs, les étoffes au mur ----------
  carte.obstacles.push({ x1: S.x1, z1: S.z1, x2: S.x2, z2: S.z1 + 0.6 });
  const pile = (l = 0.6) => enRelief(dessinVetement('etoffes'), { largeur: l, profondeur: 0.36, bosses: 0.04, eclat: 0.12 });
  const chapeau = (c, l = 0.7) => tourner(dessinVetement('chapeau', c), l);
  const garnitures = [
    [[pile(), -0.75, 0.3], [coussin(chapeau('#3f8a6a'), '#e8d8c0'), 0.05, 0.45], [registre(), 0.8, 0.5]],
    [[coussin(chapeau(), '#e8d8c0'), -0.7, 0.45], [pile(), 0.15, 0.3], [pieces([[0, 0, 5], [0.16, 0.05, 3]]), 0.85, 0.6]],
  ];
  [-2.45, 2.45].forEach((x, k) => {
    const c = poser(scene, comptoirSculpte(o, textures, 2.4), x, S.z1 + 0.95);
    for (const [objet, dx, dz] of garnitures[k]) placer(c, objet, dx, c.userData.haut, dz);
    carte.obstacles.push({ x1: x - 1.28, z1: S.z1, x2: x + 1.28, z2: S.z1 + 1.95 });
  });
  // Au mur : une étagère d'étoffes, puis des chapeaux de paille aux rubans de toutes les couleurs.
  for (const [x, y, l, garnir] of [
    [-3.7, 1.95, 2.6, () => pile(0.62)],
    [-3.7, 2.95, 2.6, (k) => chapeau(['#2f5f8a', undefined, '#8a4a86'][k])],
    [0, 2.95, 3, (k) => chapeau(['#c8743a', '#3f8a6a', '#a83a3a'][k])],
    [3, 2.6, 2.4, (k) => (k === 1 ? chapeau('#e0b040') : pile(0.6))],
  ]) {
    const n = 3;
    poser(scene, etagere(o, l, Array.from({ length: n }, (_, k) => [garnir(k), -l / 2 + 0.55 + (k * (l - 1.1)) / (n - 1)])), x, S.z1 + 0.02, y);
  }
  poser(scene, rouleaux(o, ['#c8385a', '#e0b040', '#3f8a6a', '#8a4a86', '#2f5f8a', '#d8743a']), -5.7, -4.9);
  carte.obstacles.push({ x1: -6.8, z1: -5.4, x2: -4.7, z2: -4.4 });

  const essayage = poser(scene, cabine(o, textures), POINTS_VETEMENTS.cabine.x, -4.85);
  carte.obstacles.push({ x1: 4.2, z1: S.z1, x2: S.x2, z2: -3.85 });

  // ---------- Dans la salle ----------
  for (const [x, z, tenues] of [
    [-4.4, -1.6, [['robe', '#c8385a'], ['chemise', '#e8d8b0'], ['manteau', '#2f5f8a'], ['robe', '#e0a040'], ['chemise', '#8ab0c0']]],
    [3.9, 4.7, [['manteau', '#6a3a34'], ['robe', '#3f8a6a'], ['chemise', '#c87a8a'], ['robe', '#6a5aa8']]],
  ]) {
    const l = tenues.length * 0.68;
    poser(scene, penderie(o, l, tenues), x, z);
    carte.obstacles.push({ x1: x - l / 2 - 0.15, z1: z - 0.5, x2: x + l / 2 + 0.15, z2: z + 0.5 });
  }
  for (const [x, z, tenue, coiffe, tourne] of [
    [-5.9, 1.6, ['robe', '#8a4a86'], '#6a3a7a', 0.35],
    [-4.5, 2.9, ['manteau', '#a83a34'], null, 0.2],
    [-6, 4.3, ['robe', '#3f7a9a'], '#a83a3a', 0.4],
    [3.1, -1.1, ['robe', '#e8b8b0'], '#c8385a', -0.2],
  ]) {
    poser(scene, mannequin(tenue, coiffe), x, z).rotation.y = tourne;
    carte.obstacles.push({ x, z, r: 0.5 });
  }
  // Le buste nu de la couturière, près de ses étoffes.
  poser(scene, busteNu(textures), -2.3, -2.4).rotation.y = 0.2;
  carte.obstacles.push({ x: -2.3, z: -2.4, r: 0.4 });
  const miroir = poser(scene, miroirSurPied(textures), 6.1, 2.2);
  miroir.rotation.y = -0.75;
  carte.obstacles.push({ x: 6.15, z: 2.1, r: 0.75 });
  plante(scene, carte, textures, 6.2, 4.7, 1.2);
  for (const cote of [-1, 1]) lanterneMurale(scene, o, cote * (S.x2 - 0.4), 2.9, -1.75).traverse((m) => m.isPointLight && (m.intensity = 1.6));

  carte.promenade = {
    zones: [{ x1: -3.4, z1: -0.6, x2: 4.4, z2: 3.6 }],
    interdits: [{ x: 0, z: 5.5, r: 2.2 }, { x: 0, z: -3.2, r: 1.6 }],
  };
  const poussieres = particulesFlottantes({ nombre: 26, boite: [12, 3, 10], centre: [0, 2, 0], couleur: 0xfff0d0, taille: 0.04 });
  scene.add(poussieres.objet);
  return { carte, miroir, cabine: essayage, mettreAJour: (dt) => poussieres.mettreAJour(dt) };
}
