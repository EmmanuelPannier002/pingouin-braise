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
    this.entreeEnCours = false;
    this.enAttente = null;
    this.fige = false;
    this.horloge = performance.now();
    this.boucle = this.boucle.bind(this);
    requestAnimationFrame(this.boucle);
  }

  /** La partie est finie : la scène reste affichée jusqu'à la suivante, mais elle n'avance plus. */
  figer() {
    this.fige = true;
  }

  /** Un changement de scène demandé maintenant serait ignoré (l'ancienne scène est en train de se fermer). */
  get ferme() {
    return this.enTransition && !this.entreeEnCours;
  }

  /**
   * Change de scène avec un fondu au noir. `fabrique` crée la nouvelle scène (peut être asynchrone).
   * garder : pendant une transition, la demande attend toujours son tour (l'invité qui suit l'hôte).
   */
  async changerScene(fabrique, { garder = false } = {}) {
    if (this.enTransition) {
      // La nouvelle scène tourne déjà pendant le fondu d'entrée (ex. un ennemi nous touche dès l'arrivée) :
      // on garde la demande pour la fin du fondu, sinon la scène resterait figée.
      if (this.entreeEnCours || garder) this.enAttente = fabrique;
      return;
    }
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
      this.fige = false;
      this.rendu.utiliser(nouvelle.scene, nouvelle.camera);
      nouvelle.demarrer();
      this.entreeEnCours = true;
      await this.fondu(0);
    } finally {
      this.fige = false;
      this.enTransition = false;
      this.entreeEnCours = false;
    }
    const suivante = this.enAttente;
    this.enAttente = null;
    if (suivante) return this.changerScene(suivante);
  }

  fondu(cible) {
    this.voile.style.opacity = String(cible);
    return new Promise((r) => setTimeout(r, 450));
  }

  boucle(maintenant) {
    // Demandée d'abord : une erreur dans une image n'arrête pas le jeu pour de bon.
    requestAnimationFrame(this.boucle);
    const dt = Math.min(0.05, (maintenant - this.horloge) / 1000);
    this.horloge = maintenant;
    if (this.sceneActive) {
      if (!this.fige) this.sceneActive.mettreAJour(dt);
      this.rendu.dessiner();
    }
  }
}
