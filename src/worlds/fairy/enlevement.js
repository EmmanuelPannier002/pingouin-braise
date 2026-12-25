/**
 * L'enlèvement de Lucy, après le premier combat du mont Hakobe : le colosse bondit sur elle, la charge sur son épaule et
 * s'enfuit en trois bonds par le chemin de la corniche. Les textes sont dans content/fairy/hakobe.json (scène « enlevement »).
 */
import * as THREE from 'three';
import { Animateur, lineaire } from '../../engine/animateur.js';
import { creerHasard } from '../../combat/hasard.js';
import { hauteurCorniche, milieuCorniche } from './cheminCorniche.js';

/** Où se tient chacun au début, et le cadre : tout le monde au-dessus de la bulle, et le chemin au fond. */
const PLACES = { heros: { x: -1.7, z: -43.4 }, compagnon: { x: -0.4, z: -42.7 }, captive: { x: 2.3, z: -44.4 }, colosse: { x: 0, z: -48.2 } };
const CADRE = { position: new THREE.Vector3(0.6, 11, -28.6), cible: new THREE.Vector3(0.6, 0.7, -46) };
/** Lucy sur l'épaule du colosse : à côté de lui, en hauteur, couchée. */
const EPAULE = { x: 0.55, y: 2.2, devant: 0.12, angle: -1 };

/** Une gerbe de neige là où il frappe le sol. */
function gerbe(scene) {
  const hasard = creerHasard(17);
  const n = 26;
  const boules = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: '#dbe6f3', flatShading: true }), n);
  boules.frustumCulled = false;
  boules.visible = false;
  scene.add(boules);
  const grains = Array.from({ length: n }, () => ({ a: hasard() * Math.PI * 2, v: 1.3 + hasard() * 2, h: 2 + hasard() * 2.6, t: 0.5 + hasard() }));
  const pivot = new THREE.Object3D();
  return (animateur, { x, y, z }) => {
    boules.visible = true;
    return animateur.interpoler(0.6, (t) => {
      const s = t * 0.6;
      grains.forEach((g, k) => {
        pivot.position.set(x + Math.cos(g.a) * (0.7 + g.v * s), Math.max(y, y + g.h * s - 7 * s * s) + 0.05, z + Math.sin(g.a) * (0.3 + g.v * s * 0.6));
        pivot.scale.setScalar(g.t * (1 - t) + 0.001);
        pivot.updateMatrix();
        boules.setMatrixAt(k, pivot.matrix);
      });
      boules.instanceMatrix.needsUpdate = true;
      if (t >= 1) boules.visible = false;
    }, lineaire);
  };
}

/**
 * @param {{ colosse, captive, bout: { x, z }, second?: boolean }} o  leurs fiches, le départ du
 *   chemin de la corniche, et à 2 : est-on celui qui se tient à la place du compagnon ?
 * @returns {{ pnj, effets, plan() }}  à donner à creerSceneSentier ; chaque joueur joue la scène chez lui
 */
export function creerEnlevement({ colosse, captive, bout, second = false }) {
  const animateur = new Animateur();
  let filme = true;
  let porte = 0; // 0 : elle est debout à côté ; 1 : sur son épaule
  let temps = 0;
  let elle = null; // le sprite de la captive
  let souffler = null;
  const depuis = new THREE.Vector3(PLACES.captive.x, 0, PLACES.captive.z);

  const animer = (sprite, dt) => {
    temps += dt;
    animateur.mettreAJour(dt);
    sprite.mettreAJour(dt, false);
    if (!elle || !porte) return;
    const p = sprite.objet.position;
    const s = sprite.objet.scale.y;
    elle.objet.position.set(
      THREE.MathUtils.lerp(depuis.x, p.x + EPAULE.x, porte),
      THREE.MathUtils.lerp(0, p.y + EPAULE.y * s, porte) + Math.sin(porte * Math.PI) * 0.7,
      THREE.MathUtils.lerp(depuis.z, p.z + EPAULE.devant, porte),
    );
    // Elle se débat.
    elle.maillage.rotation.z = porte * (EPAULE.angle + Math.sin(temps * 11) * 0.09);
    elle.ombre.visible = false;
  };
  const pnj = [
    { ...colosse, position: [PLACES.colosse.x, PLACES.colosse.z], direction: 'bas', fixe: true, portee: 0, dialogue: ['…'], animer },
    { ...captive, position: [PLACES.captive.x, PLACES.captive.z], direction: 'haut', fixe: true, portee: 0, dialogue: ['…'], animer: (sprite, dt) => sprite.mettreAJour(dt, porte > 0) },
  ];

  /** Il se ramasse, bondit jusqu'en (x, y, z), et la neige vole à l'arrivée. */
  async function bondir(sprite, { x, y = 0, z }, { haut, duree, elan = 0.18 }) {
    const { position, scale } = sprite.objet;
    await animateur.interpoler(elan, (t) => scale.set(1 + 0.1 * t, 1 - 0.16 * t, 1));
    const de = position.clone();
    await animateur.interpoler(duree, (t) => {
      scale.set(1, 1, 1);
      position.set(THREE.MathUtils.lerp(de.x, x, t), THREE.MathUtils.lerp(de.y, y, t) + 4 * haut * t * (1 - t), THREE.MathUtils.lerp(de.z, z, t));
      sprite.ombre.position.y = 0.02 - 4 * haut * t * (1 - t); // l'ombre reste au sol
    }, lineaire);
    sprite.ombre.position.y = 0.02;
    souffler(animateur, position.clone());
  }

  /** Un point du chemin, à `d` unités de son départ. */
  const surChemin = (d) => ({ x: bout.x + milieuCorniche(d), y: hauteurCorniche(d), z: bout.z - d });

  return {
    pnj,
    plan: () => (filme ? CADRE : null),
    effets: {
      /** Avant la première réplique : chacun à sa place (à 2, l'ami est posé par le réseau). */
      enlevementPlaces(api) {
        const { x, z } = second ? PLACES.compagnon : PLACES.heros;
        api.placerJoueur(x, z, 'haut');
        api.placerCompagnon(0, PLACES.compagnon.x, PLACES.compagnon.z, 'haut');
      },
      async saisir(api) {
        const lui = api.pnjParId(colosse.id).sprite;
        elle = api.pnjParId(captive.id).sprite;
        souffler ??= gerbe(lui.objet.parent);
        await bondir(lui, { x: PLACES.captive.x - 0.2, z: PLACES.captive.z - 0.5 }, { haut: 1.7, duree: 0.5 });
        pnj[1].tenu = true; // portée, on la voit de face
        elle.jouer('bas');
        await animateur.interpoler(0.32, (t) => (porte = Math.max(0.001, t)));
      },
      async bond(api) {
        const lui = api.pnjParId(colosse.id).sprite;
        lui.jouer('haut');
        const [moi, ami] = [0, 1].map((i) => api.positionPersonnage(i));
        api.placerJoueur(moi.x, moi.z, 'haut');
        if (ami) api.placerCompagnon(0, ami.x, ami.z, 'haut');
        await bondir(lui, surChemin(0.4), { haut: 2, duree: 0.55, elan: 0.26 });
        await bondir(lui, surChemin(7), { haut: 2, duree: 0.5, elan: 0.1 });
        await bondir(lui, surChemin(16), { haut: 1.6, duree: 0.55, elan: 0.08 });
        api.cacherPnj(colosse.id);
        api.cacherPnj(captive.id);
        await new Promise((suite) => setTimeout(suite, 450));
      },
      /** Tout est dit : la caméra revient sur le joueur. */
      finEnlevement() {
        filme = false;
      },
    },
  };
}
