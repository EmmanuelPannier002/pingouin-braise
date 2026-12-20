/**
 * Progression des héros : niveaux, expérience, statistiques et compétences.
 * Logique pure (ni rendu ni DOM), testée dans Node.
 *
 * Dans les données d'un héros (content/<monde>/heros.json) :
 *   stats        statistiques au niveau 1
 *   croissance   gain de chaque statistique à chaque niveau
 *   actions      actions connues dès le départ
 *   competences  [{ action, niveau }] : actions apprises en atteignant ce niveau
 *
 * État d'un héros pendant la partie : { id, niveau, xp, pv, pm } (pv/pm actuels, pour garder
 * les blessures d'un combat à l'autre).
 */

export const NIVEAU_MAX = 5;

/**
 * Expérience totale nécessaire pour atteindre chaque niveau (index 0 = niveau 1).
 * Courbe volontairement lente : environ 4 combats de 3 bandits pour le niveau 2,
 * une cinquantaine pour le niveau 5.
 */
export const XP_NIVEAUX = [0, 400, 1200, 2800, 5600];

/** Niveau correspondant à une quantité d'expérience. */
export function niveauPourXp(xp) {
  let niveau = 1;
  while (niveau < NIVEAU_MAX && xp >= XP_NIVEAUX[niveau]) niveau += 1;
  return niveau;
}

/** Statistiques d'un héros à un niveau donné. */
export function statsAuNiveau(def, niveau) {
  const stats = { ...def.stats };
  for (const [cle, gain] of Object.entries(def.croissance ?? {})) {
    stats[cle] = (stats[cle] ?? 0) + gain * (niveau - 1);
  }
  return stats;
}

/** Actions connues à un niveau donné (la défense reste en dernier dans le menu). */
export function actionsAuNiveau(def, niveau) {
  const apprises = (def.competences ?? []).filter((c) => c.niveau <= niveau).map((c) => c.action);
  const toutes = [...def.actions, ...apprises.filter((a) => !def.actions.includes(a))];
  return [...toutes.filter((a) => a !== 'defense'), ...toutes.filter((a) => a === 'defense')];
}

/** État de départ d'un héros (PV et PM pleins). */
export function creerEtatHeros(def) {
  const niveau = Math.min(NIVEAU_MAX, def.niveau ?? 1);
  const stats = statsAuNiveau(def, niveau);
  return { id: def.id, niveau, xp: XP_NIVEAUX[niveau - 1], pv: stats.pv, pm: stats.pm ?? 0 };
}

/** Expérience restante avant le niveau suivant, et progression dans le niveau (0 à 1). */
export function avancementXp(etat) {
  if (etat.niveau >= NIVEAU_MAX) return { restant: 0, part: 1, prochain: null };
  const debut = XP_NIVEAUX[etat.niveau - 1];
  const prochain = XP_NIVEAUX[etat.niveau];
  return { restant: prochain - etat.xp, part: (etat.xp - debut) / (prochain - debut), prochain };
}

/** Définition prête pour creerCombat : stats et actions du niveau, PV et PM actuels. */
export function definitionCombat(def, etat) {
  const stats = statsAuNiveau(def, etat.niveau);
  return {
    ...def,
    niveau: etat.niveau,
    stats,
    actions: actionsAuNiveau(def, etat.niveau),
    pv: Math.min(stats.pv, Math.max(1, etat.pv)),
    pm: Math.min(stats.pm ?? 0, etat.pm),
  };
}

/**
 * Donne de l'expérience à un héros. Renvoie le nouvel état (l'ancien n'est pas modifié)
 * et la liste des niveaux gagnés : [{ niveau, gains: { stat: +n }, nouvellesActions: [ids] }].
 * À chaque niveau, les PV et PM actuels augmentent autant que leur maximum.
 */
export function gagnerXp(def, etat, montant) {
  const xpMax = XP_NIVEAUX[NIVEAU_MAX - 1];
  const nouveau = { ...etat, xp: Math.min(xpMax, etat.xp + Math.max(0, montant)) };
  const montees = [];
  const cible = niveauPourXp(nouveau.xp);
  while (nouveau.niveau < cible) {
    const avant = statsAuNiveau(def, nouveau.niveau);
    const actionsAvant = actionsAuNiveau(def, nouveau.niveau);
    nouveau.niveau += 1;
    const apres = statsAuNiveau(def, nouveau.niveau);
    const gains = {};
    for (const cle of Object.keys(apres)) if (apres[cle] !== avant[cle]) gains[cle] = apres[cle] - avant[cle];
    nouveau.pv += gains.pv ?? 0;
    nouveau.pm += gains.pm ?? 0;
    montees.push({
      niveau: nouveau.niveau,
      gains,
      nouvellesActions: actionsAuNiveau(def, nouveau.niveau).filter((a) => !actionsAvant.includes(a)),
    });
  }
  return { etat: nouveau, montees };
}

/** Expérience rapportée par une liste d'ennemis vaincus. */
export function xpDesEnnemis(ennemis) {
  return ennemis.reduce((total, e) => total + (e.xp ?? 0), 0);
}

/**
 * Fin de combat : les héros qui ont participé et tiennent encore debout gagnent toute l'expérience
 * (pas de partage) ; ceux qui sont tombés n'en gagnent pas. Chacun garde ses PV et PM de fin de
 * combat (un héros K.O. se relève avec 1 PV). Les héros restés à la guilde ne changent pas.
 *
 * @param {{ defs: Record<string, object>, etats: Record<string, object>, unites: {modele, camp, pv, pm}[], xp: number }} o
 * @returns {{ etats, bilan: [{ id, xp, montees }] }}
 */
export function terminerCombat({ defs, etats, unites, xp }) {
  const nouveaux = { ...etats };
  const bilan = [];
  for (const u of unites.filter((x) => x.camp === 'heros')) {
    const id = u.modele;
    let etat = { ...etats[id], pv: Math.max(1, u.pv), pm: u.pm };
    let montees = [];
    const gagne = u.pv > 0 ? xp : 0;
    if (gagne) ({ etat, montees } = gagnerXp(defs[id], etat, gagne));
    nouveaux[id] = etat;
    bilan.push({ id, xp: gagne, montees });
  }
  return { etats: nouveaux, bilan };
}

/** Soigne complètement un héros (repos à l'auberge…). */
export function soignerHeros(def, etat) {
  const stats = statsAuNiveau(def, etat.niveau);
  return { ...etat, pv: stats.pv, pm: stats.pm ?? 0 };
}
