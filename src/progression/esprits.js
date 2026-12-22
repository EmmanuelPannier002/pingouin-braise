/**
 * Progression des esprits (clés d'or) : ils ont leur propre niveau et gagnent de l'expérience à chaque
 * combat où ils apparaissent. Logique pure (ni rendu ni DOM), testée dans Node.
 *
 * Dans les données d'un esprit (content/<monde>/esprits.json) :
 *   maitre         id du héros qui l'invoque : son niveau est le plafond de l'esprit, et ses
 *                  statistiques de base (sans équipement) servent de modèle
 *   partXp         part de l'expérience d'un héros nécessaire à chaque niveau (0.75 : 75 %)
 *   ecart          { stat: n } en plus de celles du maître, au même niveau
 *   ecartParNiveau { stat: n } encore en plus à chaque niveau après le premier
 *   actions, competences  comme un héros (voir progression.js) ; absentes pour un esprit qui ne fait
 *                  que passer (son action utilise ses statistiques, il ne reste pas en combat)
 *
 * État d'un esprit : { niveau, xp }.
 */
import { actionsAuNiveau, NIVEAU_MAX, statsAuNiveau, XP_NIVEAUX } from './progression.js';

export function creerEtatEsprit() {
  return { niveau: 1, xp: 0 };
}

/** Expérience totale nécessaire à cet esprit pour atteindre un niveau. */
export function xpPourNiveau(def, niveau) {
  return Math.round(XP_NIVEAUX[niveau - 1] * def.partXp);
}

/** Statistiques d'un esprit à un niveau : celles de son maître au même niveau, plus ses points forts. */
export function statsEsprit(def, maitre, niveau) {
  const stats = statsAuNiveau(maitre, niveau);
  for (const [cle, n] of Object.entries(def.ecart ?? {})) stats[cle] = (stats[cle] ?? 0) + n;
  for (const [cle, n] of Object.entries(def.ecartParNiveau ?? {})) stats[cle] = (stats[cle] ?? 0) + n * (niveau - 1);
  return stats;
}

/** Avancement vers le niveau suivant : `bloque` quand l'esprit attend que son maître progresse. */
export function avancementEsprit(def, etat, niveauMaitre) {
  if (etat.niveau >= NIVEAU_MAX) return { restant: 0, part: 1, bloque: false };
  const debut = xpPourNiveau(def, etat.niveau);
  const prochain = xpPourNiveau(def, etat.niveau + 1);
  const restant = Math.max(0, prochain - etat.xp);
  return { restant, part: Math.min(1, (etat.xp - debut) / (prochain - debut)), bloque: restant === 0 && etat.niveau >= niveauMaitre };
}

/**
 * Donne de l'expérience à un esprit, sans dépasser le niveau de son maître. Au plafond, sa barre se
 * remplit et attend : il monte dès que le maître monte (rappeler cette fonction avec 0 d'expérience).
 * @returns {{ etat, montees: [{ niveau, gains, nouvellesActions }] }}
 */
export function gagnerXpEsprit(def, maitre, etat, montant, niveauMaitre) {
  const plafond = Math.min(NIVEAU_MAX, niveauMaitre + 1);
  const xp = Math.max(etat.xp, Math.min(xpPourNiveau(def, plafond), etat.xp + Math.max(0, montant)));
  const nouveau = { niveau: etat.niveau, xp };
  const montees = [];
  while (nouveau.niveau < Math.min(NIVEAU_MAX, niveauMaitre) && xp >= xpPourNiveau(def, nouveau.niveau + 1)) {
    const avant = statsEsprit(def, maitre, nouveau.niveau);
    const apres = statsEsprit(def, maitre, ++nouveau.niveau);
    montees.push({
      niveau: nouveau.niveau,
      gains: Object.fromEntries(Object.keys(apres).filter((c) => apres[c] !== avant[c]).map((c) => [c, apres[c] - avant[c]])),
      nouvellesActions: (def.competences ?? []).filter((c) => c.niveau === nouveau.niveau).map((c) => c.action),
    });
  }
  return { etat: nouveau, montees };
}

/** Définitions prêtes pour creerCombat (`renforts`) : { id: esprit avec le niveau, les stats et les actions du moment }. */
export function espritsAuCombat(defs, etats, maitres) {
  return Object.fromEntries(
    defs.map((def) => {
      const { niveau } = etats[def.id] ?? creerEtatEsprit();
      const actions = actionsAuNiveau({ ...def, actions: def.actions ?? [] }, niveau);
      return [def.id, { ...def, niveau, stats: statsEsprit(def, maitres[def.maitre], niveau), actions }];
    }),
  );
}
