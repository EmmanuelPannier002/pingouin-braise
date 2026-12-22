/**
 * Bilan de fin de combat : comment la barre d'expérience avance, niveau après niveau.
 * Logique pure (ni rendu ni DOM), testée dans Node ; l'écran est dans src/engine/finCombat.js.
 */

/**
 * Les morceaux de barre à remplir l'un après l'autre : un par niveau traversé.
 * @param {{ niveau: number, part: number }} avant niveau et remplissage (0 à 1) avant le combat
 * @param {{ niveau: number, part: number }} apres les mêmes, après le combat
 * @returns {{ niveau: number, de: number, a: number }[]}
 */
export function etapesXp(avant, apres) {
  if (apres.niveau <= avant.niveau) return [{ niveau: avant.niveau, de: avant.part, a: apres.part }];
  const etapes = [{ niveau: avant.niveau, de: avant.part, a: 1 }];
  for (let n = avant.niveau + 1; n < apres.niveau; n++) etapes.push({ niveau: n, de: 0, a: 1 });
  etapes.push({ niveau: apres.niveau, de: 0, a: apres.part });
  return etapes;
}

/** Où en est la barre à un moment de l'animation (p de 0 à 1) : { niveau, part }. */
export function etatXp(etapes, p) {
  const longueurs = etapes.map((e) => Math.max(0, e.a - e.de));
  const total = longueurs.reduce((s, l) => s + l, 0);
  const fin = etapes.at(-1);
  if (p >= 1 || total === 0) return { niveau: fin.niveau, part: fin.a };
  let reste = Math.max(0, p) * total;
  for (const [i, e] of etapes.entries()) {
    if (reste < longueurs[i]) return { niveau: e.niveau, part: e.de + reste };
    reste -= longueurs[i];
  }
  return { niveau: fin.niveau, part: fin.a };
}

/** Total des gains de statistiques des niveaux au-dessus de `niveau` : { force: 4, pv: 22… }. */
export function gainsApres(montees, niveau) {
  const gains = {};
  for (const m of montees) {
    if (m.niveau <= niveau) continue;
    for (const [cle, n] of Object.entries(m.gains)) gains[cle] = (gains[cle] ?? 0) + n;
  }
  return gains;
}
