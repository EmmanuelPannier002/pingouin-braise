/**
 * Roméo et Macao dans les bras l'un de l'autre (assets/sprites/fairy/romeo_calin.png, une seule pose en case de 64) :
 * ils respirent (le haut du corps descend d'un pixel) et de petits cœurs (coeur.png) montent au-dessus d'eux.
 */
import * as THREE from 'three';
import { FEUILLE_EXPLORATION, PIXELS_PAR_UNITE } from '../../engine/formatSprites.js';
import { feuilleReelle } from './sprites.js';

/** Combien à la fois, combien de temps ils montent, d'où ils partent (en unités) et de combien. */
const COEURS = { nombre: 3, duree: 2.7, depart: 1.6, montee: 0.6 };

/** Respiration : ligne de l'image au-dessus de laquelle tout descend d'un pixel, et durée de chaque pose (secondes). */
const SOUFFLE = { coupe: 42, duree: 0.8 };

/** La pose dans une feuille d'exploration : tout droit dans les colonnes 1 et 2, un pixel plus bas dans les 3 et 4. */
export async function feuilleEtreinte() {
  const pose = await feuilleReelle('romeo_calin');
  const { width: l, height: h } = pose;
  const { colonnes, lignes } = FEUILLE_EXPLORATION;
  const toile = document.createElement('canvas');
  toile.width = l * colonnes;
  toile.height = h * lignes.length;
  const ctx = toile.getContext('2d');
  for (let j = 0; j < lignes.length; j++) {
    for (let i = 0; i < colonnes; i++) {
      ctx.drawImage(pose, 0, SOUFFLE.coupe, l, h - SOUFFLE.coupe, i * l, j * h + SOUFFLE.coupe, l, h - SOUFFLE.coupe);
      ctx.drawImage(pose, 0, 0, l, SOUFFLE.coupe, i * l, j * h + (i < 2 ? 0 : 1), l, SOUFFLE.coupe);
    }
  }
  return toile;
}

/** Prépare l'animation : renvoie la fonction à appeler à chaque image avec le sprite des deux personnages. */
export async function creerAnimationEtreinte() {
  const image = await feuilleReelle('coeur');
  const texture = new THREE.Texture(image);
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const largeur = image.width / PIXELS_PAR_UNITE;
  const hauteur = image.height / PIXELS_PAR_UNITE;
  let coeurs = null;
  let temps = 0;
  return (sprite, dt) => {
    coeurs ??= Array.from({ length: COEURS.nombre }, () => {
      const coeur = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false }));
      coeur.renderOrder = 21; // devant les personnages
      coeur.scale.set(largeur, hauteur, 1);
      sprite.objet.add(coeur);
      return coeur;
    });
    temps += dt;
    sprite.figer('bas', Math.floor(temps / SOUFFLE.duree) % 2 ? 2 : 0);
    coeurs.forEach((coeur, i) => {
      const age = temps / COEURS.duree - i / COEURS.nombre;
      const t = age < 0 ? 0 : age % 1;
      const cote = i % 2 ? 1 : -1;
      coeur.position.set(cote * 0.18 + 0.1 * Math.sin(t * 6 + i), COEURS.depart + COEURS.montee * t, 0.05);
      coeur.material.opacity = age < 0 ? 0 : Math.min(1, t * 6, (1 - t) * 2.5);
    });
  };
}
