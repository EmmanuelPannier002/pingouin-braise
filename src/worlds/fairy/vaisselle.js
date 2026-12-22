/**
 * Vaisselle en images (planche « assiettes ») : plats, assiettes vides, chope et piles d'assiettes,
 * à poser sur n'importe quelle table du monde.
 *
 * Les images sont dessinées vues d'en haut : debout, elles paraîtraient trop hautes. On les penche
 * donc en arrière, face à la caméra (qui ne tourne pas) : on les voit exactement comme sur le dessin.
 */
import * as THREE from 'three';

/** Largeur de chaque objet, en unités. Une pile garde la taille de ses assiettes. */
const LARGEURS = {
  plat_poulet: 0.5,
  plat_omelette: 0.5,
  plat_salade: 0.5,
  plat_spaghettis: 0.5,
  assiette_vide: 0.5,
  assiette_os: 0.5,
  assiette_arete: 0.5,
  chope_biere: 0.27,
  pile_assiettes_5: 0.55,
  pile_assiettes_8: 0.55,
  pile_assiettes_11: 0.57,
  pile_assiettes_14: 0.57,
};
export const VAISSELLE = Object.keys(LARGEURS);

/** Pente de la caméra dans les intérieurs (voir decalageCamera dans interieursHargeon.js). */
const PENTE_CAMERA = 0.5;

/**
 * Un objet de vaisselle, centré sur l'origine et posé à y = 0 ; null si l'image manque.
 * @param {Record<string, THREE.Texture>} textures
 * @param {string} nom  voir VAISSELLE
 * @param {{ taille?: number, pente?: number, miroir?: boolean }} options  `taille` : 1 = taille normale ; `miroir` : anse à gauche
 */
export function vaisselle(textures, nom, { taille = 1, pente = PENTE_CAMERA, miroir = false } = {}) {
  const map = textures[nom];
  if (!map) return null;
  const largeur = LARGEURS[nom] * taille;
  const hauteur = (largeur * map.image.height) / map.image.width;
  const geo = new THREE.PlaneGeometry(largeur, hauteur);
  geo.translate(0, hauteur / 2, 0);
  // En miroir par les UV : une échelle négative rendrait l'image noire.
  if (miroir) for (let i = 0, { uv } = geo.attributes; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const image = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.5, alphaToCoverage: true }));
  // Après les silhouettes (10) et avant les personnages (20) : sinon un héros derrière la table tache les plats de bleu.
  image.renderOrder = 15;
  image.rotation.x = -pente;
  // Le bas de l'image est le bord avant de l'objet, pas son centre.
  image.position.z = largeur * 0.4;
  const g = new THREE.Group();
  g.add(image);
  // Tenu en main (k = 1), l'objet se redresse ; posé (k = 0), il est penché face à la caméra.
  g.userData.redresser = (k) => {
    image.rotation.x = -pente * (1 - k);
    image.position.z = largeur * 0.4 * (1 - k);
  };
  return g;
}

/** Une tablée : liste de [nom, x, z] posés sur un même plateau. */
export function tablee(textures, objets) {
  const g = new THREE.Group();
  for (const [nom, x, z] of objets) {
    const objet = vaisselle(textures, nom);
    if (!objet) continue;
    objet.position.set(x, 0, z);
    g.add(objet);
  }
  return g;
}
