/**
 * Le jeu : un rendu, une boucle, et une scène active à la fois (hub, combat…).
 *
 * Une scène est un objet :
 * {
 *   scene: THREE.Scene, camera: THREE.Camera,
 *   demarrer(): void,          // crée son interface HTML dans jeu.ui
 *   mettreAJour(dt): void,
 *   quitter(): void,           // libère tout
 * }
 */
import { Rendu } from './rendu.js';
import { Entrees } from './entrees.js';

export class Jeu {
  constructor({ conteneur3d, ui, voile }) {
    this.rendu = new Rendu(conteneur3d);
    this.entrees = new Entrees();
    this.ui = ui;
    this.voile = voile;
    this.sceneActive = null;
    this.enTransition = false;
    this.horloge = performance.now();
    this.boucle = this.boucle.bind(this);
    requestAnimationFrame(this.boucle);
  }

  /** Change de scène avec un fondu au noir. `fabrique` crée la nouvelle scène (peut être asynchrone). */
  async changerScene(fabrique) {
    if (this.enTransition) return;
    this.enTransition = true;
    try {
      if (this.sceneActive) await this.fondu(1);
      const nouvelle = await fabrique(this);
      if (this.sceneActive) {
        this.sceneActive.quitter();
        this.entrees.surTouche = null;
      }
      this.ui.replaceChildren();
      this.sceneActive = nouvelle;
      this.rendu.utiliser(nouvelle.scene, nouvelle.camera);
      nouvelle.demarrer();
      await this.fondu(0);
    } finally {
      this.enTransition = false;
    }
  }

  fondu(cible) {
    this.voile.style.opacity = String(cible);
    return new Promise((r) => setTimeout(r, 450));
  }

  boucle(maintenant) {
    const dt = Math.min(0.05, (maintenant - this.horloge) / 1000);
    this.horloge = maintenant;
    if (this.sceneActive) {
      this.sceneActive.mettreAJour(dt);
      this.rendu.dessiner();
    }
    requestAnimationFrame(this.boucle);
  }
}
