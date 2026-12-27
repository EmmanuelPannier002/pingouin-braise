/**
 * L'objectif en cours (l'étoile de la mini-carte) et les quêtes à découvrir (ses « ? ») : règles pures (sans rendu ni DOM), testées dans Node.
 *
 * Les objectifs sont dans content/fairy/monde.json (`objectifs`), du plus prioritaire au moins prioritaire :
 * { lieu?: id d'un lieu de la carte (sans lui : pas d'étoile, il faut chercher), texte, si: { clé de partie.histoire: valeur attendue } }
 * Valeur attendue : true (la clé est là, quelle que soit sa valeur), false (elle n'y est pas),
 * un texte (exactement cette étape) ou une liste (l'une de ces étapes).
 *
 * Les quêtes à découvrir (`quetes`, même format) montrent où attend un personnage qui donne une quête quand on lui parle.
 * On les montre toutes à la fois. Pas celles du tableau de la guilde : on sait qu'il y a des quêtes à Magnolia.
 */

function condition(valeur, attendu) {
  if (typeof attendu === 'boolean') return Boolean(valeur) === attendu;
  if (Array.isArray(attendu)) return attendu.includes(valeur);
  return valeur === attendu;
}

const remplie = (o, histoire) => Object.entries(o.si ?? {}).every(([cle, attendu]) => condition(histoire[cle], attendu));

/** Le premier objectif dont toutes les conditions sont remplies, ou null. `histoire` : partie.histoire. */
export function objectifActuel(objectifs, histoire = {}) {
  return objectifs.find((o) => remplie(o, histoire)) ?? null;
}

/** Les lieux où une quête attend, pas seulement la première. */
export function quetesADecouvrir(quetes, histoire = {}) {
  return quetes.filter((q) => remplie(q, histoire));
}
