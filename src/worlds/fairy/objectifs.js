/**
 * L'objectif en cours, montré par l'étoile de la mini-carte : règles pures (sans rendu ni DOM), testées dans Node.
 *
 * Les objectifs sont dans content/fairy/monde.json (`objectifs`), du plus prioritaire au moins prioritaire :
 * { lieu?: id d'un lieu de la carte (sans lui : pas d'étoile, il faut chercher), texte, si: { clé de partie.histoire: valeur attendue } }
 * Valeur attendue : true (la clé est là, quelle que soit sa valeur), false (elle n'y est pas),
 * un texte (exactement cette étape) ou une liste (l'une de ces étapes).
 */

function condition(valeur, attendu) {
  if (typeof attendu === 'boolean') return Boolean(valeur) === attendu;
  if (Array.isArray(attendu)) return attendu.includes(valeur);
  return valeur === attendu;
}

/** Le premier objectif dont toutes les conditions sont remplies, ou null. `histoire` : partie.histoire. */
export function objectifActuel(objectifs, histoire = {}) {
  return objectifs.find((o) => Object.entries(o.si ?? {}).every(([cle, attendu]) => condition(histoire[cle], attendu))) ?? null;
}
