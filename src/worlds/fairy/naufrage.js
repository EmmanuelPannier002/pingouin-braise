/**
 * La cinématique qui suit la victoire sur le bateau de Bora, en deux plans :
 *   1. le pont du bateau, encore intact : Bora à genoux, Lucy lance sa clé, l'esprit du Verseau apparaît et verse son urne ;
 *   2. le port vu du quai : le raz-de-marée soulève le navire et le brise contre les quais.
 * L'épave finit exactement là où elle est dans le port en ruines, où l'histoire continue (voir hargeon.js).
 *
 * L'ordre des répliques et des plans est dans content/fairy/hargeon.json (scenes.naufrage) : chaque « effet » est
 * une fonction de `effets` ci-dessous.
 */
import * as THREE from 'three';
import { creerCinematique } from '../../engine/cinematique.js';
import { gerbe } from '../../engine/decor.js';
import { FEUILLE_COMBAT, LIGNE_AFFAIBLI, TAILLES_CASE } from '../../engine/formatSprites.js';
import { SpriteAnime } from '../../engine/spriteAnime.js';
import { chargerTextures } from '../../engine/textures.js';
import { construireDecorPontBateau } from './decorCombat.js';
import { construirePortHargeon, NAVIRE_PORT, navireDeBora } from './decorHargeon.js';
import { jouerScene } from './hargeon.js';
import { adressesTextures } from './sprites.js';
import { creerEcume, creerRazDeMaree } from './vagueGeante.js';

/** Places sur le pont. Bora à gauche, comme pendant le combat ; Natsu, malade, est monté derrière les autres. */
const PLACES = { bora: [-2.9, 0.6], lucy: [1.7, 0.7], esprit: [3.4, -0.5], happy: [0.5, -1.4], natsu: [5.6, 0.9] };
/** Cadrages du pont : [position de la caméra, point regardé]. On vise bas : les répliques couvrent le bas de l'image. */
const PONT = {
  large: [[0, 4, 13], [0, 0.9, 0]],
  bora: [[-1.6, 2.4, 9], [-1.9, 0.35, 0]],
  lucy: [[0.9, 2.4, 9], [0.9, 0.6, 0]],
  esprit: [[1.4, 3, 12], [1.6, 0.9, 0]],
};

/** La clé d'or : quelques pixels, lumineuse. */
function creerCle() {
  const dessin = ['.###.......', '#...#......', '#...#######', '#...#..#.#.', '.###...#.#.'];
  const toile = document.createElement('canvas');
  toile.width = 13;
  toile.height = 7;
  const ctx = toile.getContext('2d');
  const poser = (couleur, dx, dy) => {
    ctx.fillStyle = couleur;
    dessin.forEach((ligne, y) => [...ligne].forEach((c, x) => c === '#' && ctx.fillRect(x + 1 + dx, y + 1 + dy, 1, 1)));
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poser('#7a4a10', dx, dy);
  poser('#ffd75a', 0, 0);
  const map = new THREE.CanvasTexture(toile);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const cle = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.43), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }));
  cle.renderOrder = 25;
  return cle;
}

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ hargeon, feuilles: Record<string, CanvasImageSource>, esprit: { id, taille? }, surFin(attendre) }} o
 *   feuilles : celles de feuillesCombat (« heros:lucy », « ennemis:bora », « esprit:<id> »…)
 */
export async function creerSceneNaufrage(jeu, { hargeon, feuilles, esprit, surFin }) {
  const textures = await chargerTextures(adressesTextures);

  // ---------- Plan 1 : le pont ----------
  const pont = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(35, 1, 0.1, 200), flou: [0.4, 2] };
  const decorPont = construireDecorPontBateau(pont.scene);
  // Une lampe basse face aux personnages : la lune est derrière eux, ils seraient tout noirs. Elle ne touche pas le plancher.
  const face = new THREE.DirectionalLight(0xffe6c8, 1.9);
  face.position.set(0, 1, 12);
  pont.scene.add(face);
  const sprites = [];
  const personnage = (cle, place, taille = 'normal') => {
    const image = feuilles[cle];
    const cote = TAILLES_CASE[taille];
    const lignes = image.height / cote > FEUILLE_COMBAT.lignes.length ? [...FEUILLE_COMBAT.lignes, LIGNE_AFFAIBLI] : FEUILLE_COMBAT.lignes;
    const s = new SpriteAnime(image, { taille: cote, colonnes: FEUILLE_COMBAT.colonnes, lignes });
    s.objet.position.set(place[0], 0, place[1]);
    pont.scene.add(s.objet);
    sprites.push(s);
    return s;
  };
  const bora = personnage('ennemis:bora', PLACES.bora);
  const lucy = personnage('heros:lucy', PLACES.lucy);
  const happy = personnage('heros:happy', PLACES.happy);
  const natsu = personnage('heros:natsu', PLACES.natsu);
  bora.jouer(LIGNE_AFFAIBLI);
  natsu.jouer(LIGNE_AFFAIBLI);
  const verseau = personnage(`esprit:${esprit.id}`, PLACES.esprit, esprit.taille);
  verseau.objet.visible = false;
  const vaguePont = creerRazDeMaree({ largeur: 44, hauteur: 11, ecart: 0.5 });
  vaguePont.objet.position.set(0, -11.5, -5.6);
  pont.scene.add(vaguePont.objet);
  const ecumePont = creerEcume(pont.scene, { taille: 0.22 });

  // ---------- Plan 2 : le port ----------
  const port = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(35, 1, 0.1, 260), flou: [0.45, 1.5] };
  const decorPort = construirePortHargeon(port.scene, { textes: hargeon.textes, textures, nuit: true });
  const navire = decorPort.bateau;
  const epave = navireDeBora({ epave: true, nuit: true });
  epave.visible = false;
  port.scene.add(epave);
  const vague = creerRazDeMaree({ largeur: 190, hauteur: 25, ecart: 3 });
  vague.objet.position.set(0, -27, -108);
  port.scene.add(vague.objet);
  const ecume = creerEcume(port.scene, { taille: 0.75, nombre: 1400, gravite: 14 });
  let planPort = false;

  let c = null;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const effets = {
    /** Bora, à genoux, au milieu du pont intact. */
    async bora() {
      await c.animateur.attendre(0.8);
      await c.filmer(...PONT.bora, 1.4);
    },
    async lucy() {
      await c.filmer(...PONT.lucy, 1);
    },
    /** Lucy lance sa clé, comme en combat : elle tourne en l'air dans une gerbe d'étoiles. */
    async cle() {
      const [x, z] = PLACES.lucy;
      lucy.jouer('magie', { redemarrer: true });
      await c.animateur.attendre(0.35);
      const cle = creerCle();
      const depart = V(x - 0.7, 1, z + 0.1);
      const haut = V(x - 0.5, 2.35, z + 0.1);
      pont.scene.add(cle);
      gerbe(pont.scene, c.animateur, depart.clone(), { couleur: 0xffd34a, nombre: 25, vitesse: 1.5, gravite: 1 });
      await c.animateur.interpoler(0.7, (t) => {
        cle.position.lerpVectors(depart, haut, t);
        cle.rotation.z = t * Math.PI * 4;
      });
      gerbe(pont.scene, c.animateur, haut.clone(), { couleur: 0xfff1a8, nombre: 40, vitesse: 2.2, gravite: 0 });
      // Elle flotte et scintille pendant la formule, jusqu'à l'arrivée de l'esprit.
      c.cle = cle;
    },
    /** L'esprit du Verseau apparaît derrière Lucy. */
    async verseau() {
      const [x, z] = PLACES.esprit;
      const cercle = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.45, 40),
        new THREE.MeshBasicMaterial({ color: 0xffe48a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      cercle.rotation.x = -Math.PI / 2;
      cercle.position.set(x, 0.04, z);
      pont.scene.add(cercle);
      c.filmer(...PONT.esprit, 1.1);
      await c.animateur.interpoler(0.5, (t) => cercle.scale.setScalar(0.1 + t * 0.9));
      if (c.cle) c.cle.visible = false;
      for (const [y, nombre] of [[0.3, 70], [1.8, 50]]) gerbe(pont.scene, c.animateur, V(x, y, z + 0.2), { couleur: 0xfff1a8, nombre, vitesse: 2.6, gravite: -2 });
      ecumePont.jaillir([x, 0.2, z + 0.2], { nombre: 90, vitesse: 4, etendue: [0.8, 0.1, 0.3] });
      verseau.opacite = 0;
      verseau.objet.visible = true;
      await c.animateur.interpoler(0.5, (t) => (verseau.opacite = t));
      await c.animateur.interpoler(0.5, (t) => (cercle.material.opacity = 1 - t));
      pont.scene.remove(cercle);
      lucy.jouer('attente');
      // Elles se parlent : Lucy se tourne vers son esprit.
      lucy.retourner();
    },
    /** Elle verse son urne : un mur d'eau se dresse derrière la rambarde et s'abat sur tout le monde. */
    async vague() {
      verseau.jouer('attaque', { redemarrer: true });
      c.filmer(...PONT.large, 1.3);
      await c.animateur.attendre(0.75);
      verseau.jouer('magie', { redemarrer: true });
      const [x, z] = PLACES.esprit;
      c.secouer(0.12, 5);
      const mur = vaguePont.objet.position;
      c.animateur.interpoler(1.9, (t) => (mur.y = -11.5 + t * 10.5));
      for (let k = 0; k < 9; k++) {
        ecumePont.jaillir([x - 1.6, 0.8, z + 0.3], { nombre: 14, vitesse: 2.5, etendue: [0.4, 0.4, 0.2], elan: [-4, 0.5, 0] });
        ecumePont.jaillir([0, Math.max(0.4, mur.y + 9.5), -5], { nombre: 26, vitesse: 3, etendue: [9, 0.4, 0.3] });
        await c.animateur.attendre(0.2);
      }
      bora.jouer('degats', { redemarrer: true });
      lucy.jouer('degats', { redemarrer: true });
      happy.jouer('degats', { redemarrer: true });
      // La vague passe par-dessus le pont, jusque sur la caméra.
      ecumePont.jaillir([0, 3, -2], { nombre: 260, vitesse: 5, etendue: [8, 3, 1], elan: [0, 0, 7] });
      c.animateur.attendre(0.5).then(() => c.voiler('#bfe0f2', 0, 1, 0.4));
      await c.animateur.interpoler(0.95, (t) => (mur.z = -5.6 + t * 15), (t) => t * t);
    },
    /** Vu du quai : la vague soulève le navire et le jette contre les quais. */
    async naufrage() {
      planPort = true;
      c.cadrer([-7, 8, -38], [2, 4.5, -80]);
      c.couper(port);
      c.secouer(0.05, 3);
      c.filmer([-5, 7, -41], [3, 6, -78], 3.4);
      await c.voiler('#bfe0f2', 1, 0, 0.7);
      await c.animateur.attendre(0.9);
      // Le mur d'eau monte derrière le navire.
      c.secouer(0.35, 7);
      const mur = vague.objet.position;
      const place = navire.position.clone();
      const bouger = (x, y, z, penche) => {
        navire.position.set(x, y, z);
        navire.userData.penche = penche;
      };
      const cretes = async (duree) => {
        for (let k = 0; k < duree / 0.1; k++) {
          ecume.jaillir([0, mur.y + 21, mur.z + 6], { nombre: 34, vitesse: 6, etendue: [42, 1.5, 1], elan: [0, 1, 3] });
          await c.animateur.attendre(0.1);
        }
      };
      cretes(3.3);
      for (const o of decorPort.amarrage) o.visible = false;
      await c.animateur.interpoler(2.1, (t) => {
        mur.y = -27 + t * 26;
        bouger(place.x, place.y + t * t * 2, place.z, t * 0.1);
      });
      // Il emporte le navire.
      const arrivee = V(NAVIRE_PORT.epave.x, 0, NAVIRE_PORT.epave.z);
      await c.animateur.interpoler(1.2, (t) => {
        mur.z = -108 + t * 34;
        const saut = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.8) * 7;
        bouger(place.x + (arrivee.x - place.x) * t, place.y + 2 * (1 - t) + saut, place.z + (arrivee.z - place.z) * t, 0.1 - t * 0.75);
      }, (t) => t * t);
      // Le choc : un éclair, une montagne d'écume, et il ne reste qu'une épave.
      c.voiler('#ffffff', 0.9, 0, 0.45);
      c.secouer(1, 1.8);
      navire.visible = false;
      epave.visible = true;
      const { x, z } = arrivee;
      ecume.jaillir([x, 2, z + 1], { nombre: 420, vitesse: 15, etendue: [7, 2, 1], duree: 2.2 });
      ecume.jaillir([x - 14, 0, z - 4], { nombre: 260, vitesse: 11, etendue: [22, 1, 2], duree: 2 });
      debris(V(x, 3, z + 0.6));
      c.animateur.interpoler(1.6, (t) => {
        mur.y = -1 - t * 27;
        mur.z = -74 + t * 6;
      });
      // L'épave retombe et s'immobilise ; la caméra s'approche.
      c.animateur.interpoler(1.8, (t) => {
        epave.position.set(x, Math.abs(Math.cos(t * Math.PI * 2.5)) * (1 - t) * 2.6, z);
        epave.rotation.z = Math.sin(t * Math.PI * 3) * (1 - t) * 0.22;
      });
      await c.filmer([4, 6.5, -39], [9, 4.5, -68], 2.6);
      await c.animateur.attendre(1.3);
    },
  };

  /** Des planches arrachées qui volent en tournant, puis retombent à l'eau. */
  function debris(centre) {
    for (let k = 0; k < 16; k++) {
      const planche = new THREE.Mesh(new THREE.BoxGeometry(1.2 + Math.random() * 1.6, 0.18, 0.4), new THREE.MeshLambertMaterial({ color: k % 3 ? '#7a5030' : '#4f3420' }));
      const v = V((Math.random() - 0.5) * 20, 7 + Math.random() * 9, Math.random() * 7);
      const tourne = V(Math.random() * 8, Math.random() * 5, Math.random() * 8);
      port.scene.add(planche);
      c.animateur
        .interpoler(2, (t) => {
          const s = t * 2;
          planche.position.set(centre.x + v.x * s, centre.y + v.y * s - 7 * s * s, centre.z + v.z * s);
          planche.rotation.set(tourne.x * s, tourne.y * s, tourne.z * s);
        }, (t) => t)
        .then(() => port.scene.remove(planche));
    }
  }

  let temps = 0;
  return creerCinematique(jeu, {
    premierPlan: pont,
    textes: { passer: hargeon.textes.passer, suivant: hargeon.textes.suivant, attente: hargeon.textes.attenteAmi },
    surFin,
    async jouer(film) {
      c = film;
      c.cadrer(...PONT.large);
      await jouerScene(null, hargeon, 'naufrage', { raconter: (_, lignes) => c.dire(lignes), effet: (nom) => effets[nom]() });
    },
    mettreAJour(dt, camera) {
      temps += dt;
      if (planPort) {
        decorPort.mettreAJour(dt, null, camera);
        navire.rotation.z += navire.userData.penche ?? 0;
        vague.mettreAJour(dt);
        ecume.mettreAJour(dt);
        return;
      }
      decorPont.mettreAJour?.(dt);
      for (const s of sprites) s.mettreAJour(dt);
      if (c?.cle) c.cle.position.y = 2.35 + Math.sin(temps * 4) * 0.06;
      vaguePont.mettreAJour(dt);
      ecumePont.mettreAJour(dt);
    },
    liberer() {
      for (const s of sprites) s.liberer();
      for (const x of [vaguePont, vague, ecumePont, ecume]) x.liberer();
    },
  });
}
