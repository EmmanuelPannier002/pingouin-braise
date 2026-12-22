/**
 * Textures de décor en images (PNG), chargées quand elles existent.
 * Le décor garde ses textures dessinées en code en attendant (voir decor.js).
 */
import * as THREE from 'three';
import { chargerImage } from './feuilles.js';

/**
 * Filtrage des textures de décor. De loin, version réduite et lissée (mipmaps) : sans cela, murs et pavés
 * grésillent dès que la caméra bouge. De près, les images détaillées sont lissées aussi : leurs pixels ne
 * tombent jamais juste sur ceux de l'écran, ce qui fait des contours en escalier (très visible à la fontaine).
 * `grosPixels` : pour les petites textures dessinées en code, qui deviendraient floues.
 */
export function filtrerDecor(tex, { grosPixels = false } = {}) {
  tex.magFilter = grosPixels ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8; // garde le sol net quand il est vu de biais
  return tex;
}

/**
 * Charge toutes les images d'une liste { nom: url } et renvoie { nom: THREE.Texture }.
 * Une image qui ne se charge pas est simplement absente du résultat.
 */
export async function chargerTextures(adresses) {
  const textures = {};
  await Promise.all(
    Object.entries(adresses).map(async ([nom, url]) => {
      try {
        const image = await chargerImage(url);
        const tex = new THREE.Texture(image);
        filtrerDecor(tex);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        textures[nom] = tex;
      } catch (erreur) {
        console.warn(erreur);
      }
    }),
  );
  return textures;
}

/** Copie d'une texture chargée, répétée (repetX × repetY) ; null si la texture n'existe pas. */
export function repeter(textures, nom, repetX = 1, repetY = 1) {
  const base = textures?.[nom];
  if (!base) return null;
  const tex = base.clone();
  tex.repeat.set(repetX, repetY);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cale la texture d'un sol sur les coordonnées du monde (une répétition tous les `pas` unités), au lieu du coin de
 * chaque dalle : deux dalles voisines ou superposées montrent alors exactement les mêmes pavés, sans raccord visible.
 */
export function calerAuMonde(tex, x1, z1, x2, z2, pas = 4) {
  tex.repeat.set((x2 - x1) / pas, (z2 - z1) / pas);
  tex.offset.set((x1 / pas) % 1, (-z2 / pas) % 1);
  return tex;
}
