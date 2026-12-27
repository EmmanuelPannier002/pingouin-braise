/**
 * L'objectif en cours (l'étoile de la mini-carte) et les quêtes à découvrir (ses « ? ») : règles pures (sans rendu ni DOM), testées dans Node.
 *
 * Les objectifs sont dans content/fairy/monde.json (`objectifs`), du plus prioritaire au moins prioritaire :
 * { lieu?: id d'un lieu de la carte (sans lui : pas d'étoile, il faut chercher), texte, si: { clé de partie.histoire: valeur attendue } }
 * Valeur attendue : true (la clé est là, quelle que soit sa valeur), false (elle n'y est pas),
 * un texte (exactement cette étape) ou une liste (l'une de ces étapes).
 *
 * Les quêtes à découvrir (`quetes`, même format) montrent où attend le client d'une quête pas encore commencée. On les
 * montre toutes à la fois. Le tableau de la guilde s'y ajoute tout seul dès qu'il porte une annonce que l'on n'a pas prise.
 */
import { estAccomplie, missionsDuTableau } from './missions.js';

/** Où se trouve le tableau des quêtes. */
const LIEU_TABLEAU = 'magnolia';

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

/**
 * Les lieux où une quête attend : { lieu, texte }[]. `guilde` : l'état du mage (missions accomplies) ;
 * `texteTableau` : la phrase du tableau, où {titres} devient la liste des annonces à prendre.
 */
export function quetesADecouvrir({ quetes, missions, histoire = {}, guilde, texteTableau = '{titres}' }) {
  const aPrendre = missionsDuTableau(missions, 'rez', histoire).filter((m) => !histoire[m.id] && !estAccomplie(m, guilde));
  const clients = quetes.filter((q) => remplie(q, histoire)).map(({ lieu, texte }) => ({ lieu, texte }));
  if (!aPrendre.length) return clients;
  return [{ lieu: LIEU_TABLEAU, texte: texteTableau.replace('{titres}', aPrendre.map((m) => m.titre).join(', ')) }, ...clients];
}
