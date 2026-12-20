/**
 * Combats aléatoires sur la carte du monde (logique pure, testée dans Node).
 *
 * Réglages (content/<monde>/monde.json, « rencontres ») :
 * { distanceMin, chanceParUnite, loinDesLieux, groupes: [{ ennemis: [ids], poids }] }
 */

export function creerCompteurRencontres(reglages) {
  return { reglages, parcouru: 0 };
}

/**
 * Le joueur a marché `distance` unités. Renvoie le groupe d'ennemis rencontré, ou null.
 * `presDUnLieu` : vrai près d'une ville (pas de combat là).
 */
export function avancer(compteur, distance, presDUnLieu, hasard) {
  const r = compteur.reglages;
  if (presDUnLieu || distance <= 0) return null;
  compteur.parcouru += distance;
  if (compteur.parcouru < r.distanceMin) return null;
  // Probabilité pour ce petit pas : 1 - (1 - p)^distance.
  if (hasard() >= 1 - (1 - r.chanceParUnite) ** distance) return null;
  compteur.parcouru = 0;
  return tirerGroupe(r.groupes, hasard);
}

export function tirerGroupe(groupes, hasard) {
  const total = groupes.reduce((s, g) => s + (g.poids ?? 1), 0);
  let t = hasard() * total;
  for (const g of groupes) {
    t -= g.poids ?? 1;
    if (t < 0) return g.ennemis;
  }
  return groupes.at(-1).ennemis;
}
