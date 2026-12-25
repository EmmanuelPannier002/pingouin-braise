/**
 * Le curseur d'un menu joué au clavier : une liste d'entrées, dont certaines grisées (`desactive`).
 * Logique pure, sans DOM.
 */

/** L'entrée suivante (sens 1) ou précédente (sens -1) qu'on peut choisir ; on tourne en rond. -1 si tout est grisé. */
export function entreeVoisine(entrees, depuis, sens) {
  const n = entrees.length;
  for (let k = 1; k <= n; k++) {
    const i = (((depuis + sens * k) % n) + n) % n;
    if (!entrees[i].desactive) return i;
  }
  return -1;
}

/** Où poser le curseur en ouvrant un menu : là où il était (`souvenir`) si c'est encore possible, sinon en haut. */
export function entreeDeDepart(entrees, souvenir) {
  if (entrees[souvenir] && !entrees[souvenir].desactive) return souvenir;
  return entrees.findIndex((e) => !e.desactive);
}
