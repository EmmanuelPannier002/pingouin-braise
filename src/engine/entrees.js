/**
 * Entrées clavier. Le pointeur (souris / doigt) est géré par chaque scène,
 * pour que tout reste jouable sans clavier (téléphone plus tard).
 */
const TOUCHES = {
  haut: ['KeyW', 'KeyZ', 'ArrowUp'],
  bas: ['KeyS', 'ArrowDown'],
  gauche: ['KeyA', 'KeyQ', 'ArrowLeft'],
  droite: ['KeyD', 'ArrowRight'],
  valider: ['Enter', 'Space'],
};

export class Entrees {
  constructor() {
    this.enfoncees = new Set();
    this.surTouche = null;
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      this.enfoncees.add(e.code);
      this.surTouche?.(e);
    });
    window.addEventListener('keyup', (e) => this.enfoncees.delete(e.code));
    window.addEventListener('blur', () => this.enfoncees.clear());
  }

  /** Vrai si une des touches de l'action est enfoncée (« haut », « valider »…). */
  actif(action) {
    return TOUCHES[action].some((t) => this.enfoncees.has(t));
  }

  est(evenement, action) {
    return TOUCHES[action].includes(evenement.code);
  }
}
