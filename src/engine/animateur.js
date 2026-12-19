/**
 * Petites animations pilotées par la boucle de jeu (pas de setTimeout :
 * tout s'arrête proprement quand la scène change).
 */
export class Animateur {
  constructor() {
    this.taches = [];
  }

  /** Appelle `fn(t)` avec t de 0 à 1 pendant `duree` secondes. */
  interpoler(duree, fn, adoucir = adoucirSortie) {
    return new Promise((resoudre) => {
      this.taches.push({ duree, ecoule: 0, fn, adoucir, resoudre });
      fn(0);
    });
  }

  attendre(duree) {
    return this.interpoler(duree, () => {});
  }

  mettreAJour(dt) {
    const terminees = new Set();
    for (const t of [...this.taches]) {
      t.ecoule += dt;
      const p = Math.min(1, t.ecoule / t.duree);
      t.fn(t.adoucir(p));
      if (p >= 1) {
        terminees.add(t);
        t.resoudre();
      }
    }
    // Les tâches ajoutées pendant la boucle sont conservées.
    this.taches = this.taches.filter((t) => !terminees.has(t));
  }

  vider() {
    this.taches = [];
  }
}

export const lineaire = (t) => t;
export const adoucirSortie = (t) => 1 - (1 - t) * (1 - t);
export const allerRetour = (t) => Math.sin(t * Math.PI);
