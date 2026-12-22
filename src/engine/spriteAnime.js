/**
 * Sprite pixel art posé dans le décor 3D (principe du HD-2D) :
 * un plan vertical texturé par une feuille de sprites, éclairé par les lumières de la scène,
 * avec une ombre ronde au sol.
 */
import * as THREE from 'three';
import { ANIMATIONS, PIXELS_PAR_UNITE } from './formatSprites.js';

const textureOmbre = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    tex = new THREE.CanvasTexture(c);
    return tex;
  };
})();

export class SpriteAnime {
  /**
   * @param {HTMLCanvasElement|HTMLImageElement} image  la feuille de sprites
   * @param {{ taille: number, colonnes: number, lignes: string[] }} format
   */
  constructor(image, { taille, colonnes, lignes }) {
    this.colonnes = colonnes;
    this.lignes = lignes;
    this.texture = new THREE.Texture(image);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.LinearFilter; // lissé quand le personnage est loin
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.repeat.set(1 / colonnes, 1 / lignes.length);
    this.texture.needsUpdate = true;

    const cote = taille / PIXELS_PAR_UNITE;
    this.hauteur = cote;
    this.materiau = new THREE.MeshLambertMaterial({
      map: this.texture,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0,
    });
    const plan = new THREE.PlaneGeometry(cote, cote);
    plan.translate(0, cote / 2, 0);
    this.maillage = new THREE.Mesh(plan, this.materiau);
    // Les personnages se dessinent après les silhouettes (renderOrder 10) : une silhouette n'apparaît
    // qu'à travers le décor (murs, toits), jamais à travers un autre personnage.
    this.maillage.renderOrder = 20;

    const ombre = new THREE.Mesh(
      new THREE.PlaneGeometry(cote * 0.7, cote * 0.3),
      new THREE.MeshBasicMaterial({ map: textureOmbre(), transparent: true, depthWrite: false }),
    );
    ombre.rotation.x = -Math.PI / 2;
    ombre.position.y = 0.02;
    this.ombre = ombre;

    this.objet = new THREE.Group();
    this.objet.add(ombre, this.maillage);
    this.objet.userData.sprite = this;

    this.animation = null;
    this.image = 0;
    this.temps = 0;
    this.finie = false;
    this.surFin = null;
    this.jouer(lignes[0]);
  }

  /** Change de personnage sur place (même découpage de feuille). */
  changerFeuille(image) {
    // dispose : la nouvelle feuille n'a pas forcément la même taille, la carte graphique repart de zéro.
    this.texture.dispose();
    this.texture.image = image;
    this.texture.needsUpdate = true;
  }

  /** Lance une animation. Renvoie une promesse résolue à la fin (animations non bouclées). */
  jouer(nom, { redemarrer = false } = {}) {
    if (!this.lignes.includes(nom)) throw new Error(`Animation inconnue : ${nom}`);
    if (this.animation === nom && !redemarrer) return Promise.resolve();
    this.animation = nom;
    this.image = 0;
    this.temps = 0;
    this.finie = false;
    this.appliquerImage();
    return new Promise((resoudre) => {
      this.surFin = resoudre;
      if (ANIMATIONS[nom]?.boucle) resoudre();
    });
  }

  /** Affiche une image fixe d'une animation (pose), sans l'animer. */
  figer(nom, image) {
    if (!this.lignes.includes(nom)) throw new Error(`Animation inconnue : ${nom}`);
    this.animation = nom;
    this.image = Math.min(image, this.colonnes - 1);
    this.temps = 0;
    this.finie = true;
    this.appliquerImage();
  }

  appliquerImage() {
    const ligne = this.lignes.indexOf(this.animation);
    this.texture.offset.set(this.image / this.colonnes, 1 - (ligne + 1) / this.lignes.length);
  }

  /** Penche le personnage : le haut de l'image se décale de `dx`, les pieds ne bougent pas (bercement). */
  pencher(dx) {
    const { position } = this.maillage.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const cote = i % 2 ? 1 : -1; // PlaneGeometry : gauche, droite, gauche, droite
      position.setX(i, (cote * this.hauteur) / 2 + (position.getY(i) > 0.01 ? dx : 0));
    }
    position.needsUpdate = true;
  }

  /** Couche l'ombre dans la pente du sol (pente vers le sud : 0 = sol plat). */
  pencherOmbre(pente) {
    this.ombre.rotation.x = -Math.PI / 2 - Math.atan(pente);
  }

  /** Avance l'animation. `enMouvement` : pour la marche, l'image 0 sert quand on est immobile. */
  mettreAJour(dt, enMouvement = true) {
    const def = ANIMATIONS[this.animation] ?? { ips: 6, boucle: true };
    if (!enMouvement && def.boucle && ['bas', 'gauche', 'droite', 'haut'].includes(this.animation)) {
      this.image = 0;
      this.temps = 0;
      this.appliquerImage();
      return;
    }
    if (this.finie) return;
    this.temps += dt;
    const duree = 1 / def.ips;
    while (this.temps >= duree) {
      this.temps -= duree;
      this.image += 1;
      if (this.image >= this.colonnes) {
        if (def.boucle) this.image = 0;
        else {
          this.image = this.colonnes - 1;
          this.finie = true;
          this.surFin?.();
          break;
        }
      }
    }
    this.appliquerImage();
  }

  /**
   * Silhouette visible à travers le décor : quand une maison cache le personnage, on voit sa forme
   * en couleur (elle n'est dessinée que là où quelque chose est devant lui).
   */
  activerSilhouette(couleur = 0x9fc4ff) {
    if (this.silhouette) return;
    const materiau = new THREE.MeshBasicMaterial({
      map: this.texture,
      color: couleur,
      transparent: true,
      opacity: 0.6,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
    });
    this.silhouette = new THREE.Mesh(this.maillage.geometry, materiau);
    this.silhouette.renderOrder = 10;
    this.maillage.add(this.silhouette);
  }

  /** Flash blanc (coup reçu). */
  set eclat(valeur) {
    this.materiau.emissiveIntensity = valeur;
  }

  set opacite(valeur) {
    this.materiau.opacity = valeur;
  }

  liberer() {
    this.texture.dispose();
    this.materiau.dispose();
    this.silhouette?.material.dispose();
    this.maillage.geometry.dispose();
  }
}
