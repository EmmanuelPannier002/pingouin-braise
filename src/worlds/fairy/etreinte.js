/**
 * Roméo et Macao dans les bras l'un de l'autre (assets/sprites/fairy/romeo_calin.png, une seule pose en case de 128).
 * L'image ne bouge pas toute seule : le jeu les berce doucement, les pieds et les genoux restant au sol, et fait monter
 * de petits cœurs (coeur.png) au-dessus d'eux.
 */
import * as THREE from 'three';
import { FEUILLE_EXPLORATION, PIXELS_PAR_UNITE } from '../../engine/formatSprites.js';
import { feuilleReelle } from './sprites.js';

/** L'image est deux fois plus fine que les autres sprites : à cette échelle, chacun garde sa taille habituelle. */
export const ECHELLE_ETREINTE = 0.5;

/** Bercement : décalage du haut de l'image (en unités, avant l'échelle) et durée d'un aller-retour. */
const BERCEMENT = { ampleur: 0.09, duree: 2.8 };
/** Cœurs : combien à la fois, combien de temps ils montent, d'où ils partent et jusqu'où. */
const COEURS = { nombre: 3, duree: 2.7, depart: 2.75, montee: 1.3, taille: 16 / PIXELS_PAR_UNITE };

/** La même pose dans toutes les cases d'une feuille d'exploration. */
export async function feuilleEtreinte() {
  const pose = await feuilleReelle('romeo_calin');
  const { colonnes, lignes } = FEUILLE_EXPLORATION;
  const toile = document.createElement('canvas');
  toile.width = pose.width * colonnes;
  toile.height = pose.height * lignes.length;
  const ctx = toile.getContext('2d');
  for (let j = 0; j < lignes.length; j++) for (let i = 0; i < colonnes; i++) ctx.drawImage(pose, i * pose.width, j * pose.height);
  return toile;
}

/** Prépare l'animation : renvoie la fonction à appeler à chaque image avec le sprite des deux personnages. */
export async function creerAnimationEtreinte() {
  const texture = new THREE.Texture(await feuilleReelle('coeur'));
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  let coeurs = null;
  let temps = 0;
  return (sprite, dt) => {
    if (!coeurs) {
      coeurs = Array.from({ length: COEURS.nombre }, () => {
        const coeur = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false }));
        coeur.renderOrder = 21; // devant les personnages
        sprite.objet.add(coeur);
        return coeur;
      });
    }
    temps += dt;
    sprite.pencher(BERCEMENT.ampleur * Math.sin((temps / BERCEMENT.duree) * Math.PI * 2));
    coeurs.forEach((coeur, i) => {
      const age = temps / COEURS.duree - i / COEURS.nombre;
      const t = age < 0 ? 0 : age % 1;
      const cote = i % 2 ? 1 : -1;
      // Il apparaît en grossissant, monte en ondulant, puis s'efface.
      const taille = COEURS.taille * (i % 2 ? 0.75 : 1) * Math.min(1, t * 5);
      coeur.position.set(cote * 0.2 + 0.14 * Math.sin(t * 6 + i), COEURS.depart + COEURS.montee * t, 0.05);
      coeur.scale.set(taille, taille, 1);
      coeur.material.opacity = age < 0 ? 0 : Math.min(1, t * 6, (1 - t) * 2.5);
    });
  };
}
