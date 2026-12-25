/**
 * La cinématique qui suit la victoire contre Bora furieux, la nuit, sur la jetée du port en ruines :
 * il tombe à genoux, s'écroule, refuse d'y croire, puis disparaît dans des flammes pourpres.
 *
 * L'ordre des répliques et des plans est dans content/fairy/hargeon.json (scenes.defaiteBora) : chaque « effet » est
 * une fonction de `effets` ci-dessous.
 */
import * as THREE from 'three';
import { creerCinematique } from '../../engine/cinematique.js';
import { gerbe } from '../../engine/decor.js';
import { creerFlammes } from '../../engine/effets.js';
import { LIGNE_AFFAIBLI } from '../../engine/formatSprites.js';
import { chargerTextures } from '../../engine/textures.js';
import { poserActeur } from './acteurs.js';
import { construirePortHargeon } from './decorHargeon.js';
import { jouerScene } from './hargeon.js';
import { adressesTextures } from './sprites.js';

/** Places sur la jetée (large de 6 unités). Bora à gauche, comme en combat ; personne ne se chevauche à l'image. */
export const PLACES = { bora: [-1.8, -57.6], natsu: [0.2, -57.9], happy: [1.35, -57.5], lucy: [2.45, -57.8] };
/** Cadrages : [position de la caméra, point regardé]. On vise bas : les répliques couvrent le bas de l'image. */
const PLANS = {
  large: [[-0.2, 3.7, -46.6], [0.4, 0.5, -58]],
  serre: [[-0.1, 2.9, -48.2], [0.3, 0.35, -58]],
  bora: [[-1.9, 2, -51.8], [-1.75, 0.05, -58]],
  equipe: [[1.4, 2.3, -50], [1.5, 0.45, -58]],
};
const POURPRE = { couleur: '#a31fd6', coeur: '#f58cf5' };

/** Le personnage se consume, pixel par pixel et de bas en haut, avec un liseré ardent. Renvoie le réglage : 0 intact, 1 disparu. */
function consumer(sprite, image) {
  const brule = { value: 0 };
  const { materiau } = sprite;
  materiau.onBeforeCompile = (shader) => {
    shader.uniforms.brule = brule;
    shader.uniforms.pixels = { value: new THREE.Vector2(image.width, image.height) };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float brule;\nuniform vec2 pixels;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `if (brule > 0.0) {
          vec2 px = floor(vMapUv * pixels);
          float grain = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453);
          float tache = fract(sin(dot(floor(px / 3.0), vec2(39.346, 11.135))) * 24634.6345);
          float tient = grain * 0.35 + tache * 0.4 + mod(px.y, 64.0) / 64.0 * 0.6 - brule * 1.2;
          if (tient < 0.0) discard;
          outgoingLight = mix(vec3(1.6, 0.35, 1.9), outgoingLight * (1.0 - brule * 0.5), smoothstep(0.0, 0.16, tient));
        }
        #include <opaque_fragment>`,
      );
  };
  materiau.needsUpdate = true;
  return brule;
}

/** La trace de brûlé laissée sur les planches : un ovale irrégulier, en gros pixels. */
function traceBrulee() {
  const toile = document.createElement('canvas');
  [toile.width, toile.height] = [64, 28];
  const ctx = toile.getContext('2d');
  for (let y = 0; y < 28; y++) {
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot((x - 32) / 31, (y - 14) / 13) + (Math.random() - 0.5) * 0.35;
      if (d > 0.95) continue;
      ctx.fillStyle = `rgba(14,6,18,${d < 0.55 ? 0.8 : 0.5})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const map = new THREE.CanvasTexture(toile);
  map.magFilter = THREE.NearestFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  const trace = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.9), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false }));
  trace.rotation.x = -Math.PI / 2;
  return trace;
}

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ hargeon, feuilles: Record<string, CanvasImageSource>, surFin(attendre) }} o
 *   feuilles : celles de feuillesCombat (« heros:lucy », « ennemis:bora_furieux »…)
 */
export async function creerSceneDefaiteBora(jeu, { hargeon, feuilles, surFin }) {
  const textures = await chargerTextures(adressesTextures);
  const port = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(35, 1, 0.1, 260), flou: [0.45, 1.5] };
  const decor = construirePortHargeon(port.scene, { textes: hargeon.textes, textures, ruines: true, nuit: true });
  decor.coffres.coffre_jetee.visible = false; // il se retrouverait juste derrière la tête de Natsu
  // Une lampe basse face aux personnages : sans elle, la nuit les noie. Elle ne touche pas le plancher.
  const face = new THREE.DirectionalLight(0xffe6c8, 1.1);
  face.position.set(0, 0, 10);
  port.scene.add(face);

  const [bx, bz] = PLACES.bora;
  const feuilleBora = feuilles['ennemis:bora_furieux'];
  const bora = poserActeur(port.scene, feuilleBora, PLACES.bora);
  const equipe = ['natsu', 'happy', 'lucy'].map((id) => poserActeur(port.scene, feuilles[`heros:${id}`], PLACES[id]));
  const sprites = [bora, ...equipe];
  bora.jouer(LIGNE_AFFAIBLI);
  const brule = consumer(bora, feuilleBora);

  // Le feu entoure Bora : une nappe derrière lui, une autre devant (dessinée après les personnages, renderOrder 20).
  const derriere = creerFlammes(port.scene, POURPRE);
  const devant = creerFlammes(port.scene, { ...POURPRE, ordre: 26 });
  const lueur = new THREE.PointLight(0xc040ff, 0, 11, 1.6);
  lueur.position.set(bx, 1, bz + 0.9);
  port.scene.add(lueur);
  const trace = traceBrulee();
  trace.position.set(bx, 0.03, bz);
  port.scene.add(trace);
  let feu = 0; // force de la lueur, de 0 à 1

  let c = null;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const braises = (nombre, y = 0.3) => gerbe(port.scene, c.animateur, V(bx, y, bz + 0.3), { couleur: 0xd060ff, nombre, vitesse: 2.4, gravite: 1.2, duree: 1.4, taille: 0.09 });

  const effets = {
    /** À genoux face à l'équipe, il vacille puis s'écroule sur les planches. */
    async chute() {
      c.filmer(...PLANS.serre, 2.6);
      await c.animateur.attendre(1.5);
      bora.jouer('degats', { redemarrer: true });
      await c.animateur.attendre(0.7);
      bora.jouer('ko', { redemarrer: true });
      c.secouer(0.09, 0.5);
      gerbe(port.scene, c.animateur, V(bx, 0.1, bz + 0.3), { couleur: 0x6a5a48, nombre: 30, vitesse: 1.8, gravite: -1, duree: 0.8, taille: 0.1 });
      await c.animateur.attendre(0.7);
    },
    async bora() {
      await c.filmer(...PLANS.bora, 1.3);
    },
    async equipe() {
      await c.filmer(...PLANS.equipe, 1.2);
    },
    /** Ses propres flammes lui échappent : elles courent autour de lui. */
    async etincelles() {
      braises(30);
      c.animateur.interpoler(0.8, (t) => (feu = t * 0.35));
      for (const dx of [-0.75, 0.7]) derriere.allumer(bx + dx, bz - 0.25, { taille: 0.4, duree: 9 });
      await c.animateur.attendre(0.9);
    },
    /** Le brasier l'engloutit ; quand il retombe, il ne reste qu'une trace noire. */
    async disparition() {
      c.filmer(...PLANS.serre, 2);
      c.secouer(0.06, 2.6);
      c.animateur.interpoler(0.6, (t) => (feu = 0.35 + t * 0.65));
      for (const dx of [-0.8, -0.4, 0, 0.4, 0.8]) {
        derriere.allumer(bx + dx, bz - 0.3, { taille: 1.05 - Math.abs(dx) * 0.4, duree: 2.7 });
        devant.allumer(bx + dx, bz + 0.3, { taille: 0.7 - Math.abs(dx) * 0.25, duree: 2.3 });
      }
      braises(60);
      await c.animateur.attendre(0.8);
      c.animateur.interpoler(1.2, (t) => (trace.material.opacity = t));
      await c.animateur.interpoler(1.4, (t) => {
        brule.value = t;
        bora.ombre.material.opacity = 1 - t;
      });
      bora.objet.visible = false;
      braises(90, 0.6);
      await c.animateur.interpoler(1.3, (t) => (feu = 1 - t));
      // Le silence, puis le noir : la suite se joue sur le port.
      c.filmer(...PLANS.large, 2.2);
      await c.animateur.attendre(1.4);
      await c.voiler('#000000', 0, 1, 0.8);
    },
  };

  let temps = 0;
  return creerCinematique(jeu, {
    premierPlan: port,
    textes: { passer: hargeon.textes.passer, suivant: hargeon.textes.suivant, attente: hargeon.textes.attenteAmi },
    surFin,
    async jouer(film) {
      c = film;
      c.cadrer(...PLANS.large);
      await jouerScene(null, hargeon, 'defaiteBora', { raconter: (_, lignes) => c.dire(lignes), effet: (nom) => effets[nom]() });
    },
    mettreAJour(dt, camera) {
      temps += dt;
      decor.mettreAJour(dt, null, camera);
      for (const s of sprites) s.mettreAJour(dt);
      derriere.mettreAJour(dt);
      devant.mettreAJour(dt);
      lueur.intensity = feu * (15 + Math.sin(temps * 23) * 2.5 + Math.sin(temps * 37) * 2);
    },
    liberer() {
      for (const s of sprites) s.liberer();
      for (const f of [derriere, devant]) f.liberer();
    },
  });
}
