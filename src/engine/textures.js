/**
 * Textures de décor en images (PNG), chargées quand elles existent.
 * Le décor garde ses textures dessinées en code en attendant (voir decor.js).
 */
import * as THREE from 'three';
import { chargerImage } from './feuilles.js';

/**
 * Filtrage des textures de décor : gros pixels nets de près, mais version réduite et lissée (mipmaps)
 * quand la texture est plus fine que l'écran. Sans cela, murs et pavés grésillent dès que la caméra bouge.
 */
export function filtrerDecor(tex) {
  tex.magFilter = THREE.NearestFilter;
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
