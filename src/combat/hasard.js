/**
 * Générateur de nombres pseudo-aléatoires à graine (mulberry32).
 * Le combat reçoit toujours son générateur en paramètre : les tests utilisent
 * une graine fixe pour obtenir des résultats reproductibles.
 */
export function creerHasard(graine = Date.now()) {
  let a = graine >>> 0;
  return function hasard() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Choisit un élément au hasard dans une liste non vide. */
export function choisir(hasard, liste) {
  return liste[Math.floor(hasard() * liste.length)];
}

/** Choisit une clé selon des poids : { a: 2, b: 1 } → « a » deux fois plus souvent. */
export function choisirPondere(hasard, poids) {
  const entrees = Object.entries(poids).filter(([, p]) => p > 0);
  const total = entrees.reduce((s, [, p]) => s + p, 0);
  let tirage = hasard() * total;
  for (const [cle, p] of entrees) {
    tirage -= p;
    if (tirage < 0) return cle;
  }
  return entrees[entrees.length - 1][0];
}
