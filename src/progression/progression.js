/**
 * Progression des héros : niveaux, expérience, statistiques et compétences.
 * Logique pure (ni rendu ni DOM), testée dans Node.
 *
 * Dans les données d'un héros (content/<monde>/heros.json) :
 *   stats        statistiques au niveau 1
 *   croissance   gain de chaque statistique à chaque niveau : un nombre, ou la liste des gains
 *                aux niveaux 2, 3, 4… (force de Happy : [1, 2, 2, 1…]) ; au-delà, la liste recommence.
 *                Pas de `pm` : la mana suit PM_PAR_PALIER, la même règle pour tous
 *   actions      actions connues dès le départ
 *   competences  [{ action, niveau }] : actions apprises en atteignant ce niveau
 *   resistances  résistances élémentaires au niveau 1
 *   croissanceResistances  gain de résistance à chaque niveau (Happy : feu +1)
 *   attaque, menus  commandes de combat (voir src/engine/sceneCombat.js) ; un sous-menu
 *                { nom, cles: 'or' | 'argent' } liste les invocations des clés de ce rang portées
 *   equipementDepart  équipement porté en début de partie (clé d'Aquarius de Lucy)
 *
 * État d'un héros pendant la partie : { id, niveau, xp, pv, pm, equipement, techniques? } (pv/pm actuels, pour
 * garder les blessures d'un combat à l'autre ; equipement : ids portés, voir equipement.js ; techniques : actions
 * apprises grâce à une quête, quel que soit le niveau).
 *
 * Les fonctions qui prennent un `catalogue` (équipements par id) comptent l'équipement porté.
 */
import { bonusEquipement } from './equipement.js';

export const NIVEAU_MAX = 8;

/** La mana ne monte presque pas avec les niveaux : `PM_PAR_PALIER` PM de plus tous les `NIVEAUX_PAR_PALIER` niveaux (10, 20, 30…). */
export const PM_PAR_PALIER = 10;
export const NIVEAUX_PAR_PALIER = 10;

/**
 * Expérience totale nécessaire pour atteindre chaque niveau (index 0 = niveau 1).
 * Courbe volontairement lente : environ 4 combats de 3 bandits pour le niveau 2,
 * une cinquantaine pour le niveau 5. Ensuite, chaque niveau coûte 4 400, 6 400 puis 8 800.
 */
export const XP_NIVEAUX = [0, 400, 1200, 2800, 5600, 10000, 16400, 25200];

/** Niveau correspondant à une quantité d'expérience. */
export function niveauPourXp(xp) {
  let niveau = 1;
  while (niveau < NIVEAU_MAX && xp >= XP_NIVEAUX[niveau]) niveau += 1;
  return niveau;
}

/** Total gagné en `nombre` montées de niveau. Une liste plus courte que le nombre de montées recommence au début. */
function cumulGains(gain, nombre) {
  if (!Array.isArray(gain)) return gain * nombre;
  let total = 0;
  for (let i = 0; i < nombre; i += 1) total += gain[i % gain.length];
  return total;
}

/** Statistiques d'un héros à un niveau donné. */
export function statsAuNiveau(def, niveau) {
  const stats = { ...def.stats };
  for (const [cle, gain] of Object.entries(def.croissance ?? {})) {
    const total = cumulGains(gain, niveau - 1);
    stats[cle] = (stats[cle] ?? 0) + total;
  }
  if (stats.pm) stats.pm += PM_PAR_PALIER * Math.floor(niveau / NIVEAUX_PAR_PALIER);
  return stats;
}

/** Statistiques d'un héros avec son niveau et son équipement. */
export function statsDuHeros(def, etat, catalogue = {}) {
  const stats = statsAuNiveau(def, etat.niveau);
  for (const [cle, n] of Object.entries(bonusEquipement(etat, catalogue).stats)) {
    stats[cle] = Math.max(cle === 'pv' ? 1 : 0, (stats[cle] ?? 0) + n);
  }
  return stats;
}

/** Résistances élémentaires d'un héros : de base, gagnées avec les niveaux, et données par l'équipement. */
export function resistancesDuHeros(def, etat, catalogue = {}) {
  const r = { ...(def.resistances ?? {}) };
  for (const [el, gain] of Object.entries(def.croissanceResistances ?? {})) r[el] = (r[el] ?? 0) + gain * (etat.niveau - 1);
  for (const [el, n] of Object.entries(bonusEquipement(etat, catalogue).resistances)) r[el] = (r[el] ?? 0) + n;
  for (const el of Object.keys(r)) if (r[el] === 0) delete r[el];
  return r;
}

/** Actions connues à un niveau donné (la défense reste en dernier dans le menu). */
export function actionsAuNiveau(def, niveau) {
  const apprises = (def.competences ?? []).filter((c) => c.niveau <= niveau).map((c) => c.action);
  const toutes = [...def.actions, ...apprises.filter((a) => !def.actions.includes(a))];
  return [...toutes.filter((a) => a !== 'defense'), ...toutes.filter((a) => a === 'defense')];
}

/** Actions connues par ce héros : celles de son niveau, puis celles qu'une quête lui a apprises. */
export function actionsDuHeros(def, etat) {
  const connues = actionsAuNiveau(def, etat.niveau);
  const apprises = (etat.techniques ?? []).filter((a) => !connues.includes(a));
  return [...connues.filter((a) => a !== 'defense'), ...apprises, ...connues.filter((a) => a === 'defense')];
}

/** Il apprend une technique grâce à une quête (une seule fois). */
export function apprendreTechnique(etat, action) {
  return etat.techniques?.includes(action) ? etat : { ...etat, techniques: [...(etat.techniques ?? []), action] };
}

/** État de départ d'un héros (PV et PM pleins). */
export function creerEtatHeros(def) {
  const niveau = Math.min(NIVEAU_MAX, def.niveau ?? 1);
  const stats = statsAuNiveau(def, niveau);
  return { id: def.id, niveau, xp: XP_NIVEAUX[niveau - 1], pv: stats.pv, pm: stats.pm ?? 0, equipement: [...(def.equipementDepart ?? [])] };
}

/** Expérience restante avant le niveau suivant, et progression dans le niveau (0 à 1). */
export function avancementXp(etat) {
  if (etat.niveau >= NIVEAU_MAX) return { restant: 0, part: 1, prochain: null };
  const debut = XP_NIVEAUX[etat.niveau - 1];
  const prochain = XP_NIVEAUX[etat.niveau];
  return { restant: prochain - etat.xp, part: (etat.xp - debut) / (prochain - debut), prochain };
}

/**
 * Définition prête pour creerCombat : stats, résistances et actions du niveau et de l'équipement,
 * PV et PM actuels, menus de commandes (les sous-menus de clés reçoivent les invocations portées).
 */
export function definitionCombat(def, etat, catalogue = {}) {
  const stats = statsDuHeros(def, etat, catalogue);
  const bonus = bonusEquipement(etat, catalogue);
  const connues = actionsDuHeros(def, etat);
  const actions = [...connues.filter((a) => a !== 'defense'), ...bonus.actions.filter((a) => !connues.includes(a))];
  if (connues.includes('defense')) actions.push('defense');
  const invocations = (rang) =>
    (etat.equipement ?? []).map((id) => catalogue[id]).filter((o) => o?.type === 'cle' && o.rang === rang && o.action).map((o) => o.action);
  const resoudre = (m) =>
    m.sous ? { ...m, sous: m.sous.map(resoudre) } : m.cles ? { nom: m.nom, aide: m.aide, actions: invocations(m.cles) } : m;
  return {
    ...def,
    niveau: etat.niveau,
    stats,
    resistances: resistancesDuHeros(def, etat, catalogue),
    actions,
    menus: def.menus ? def.menus.map(resoudre) : undefined,
    bonusMagie: bonus.degatsMagiques,
    bonusActions: bonus.degatsActions,
    coutsActions: bonus.coutsActions,
    esquive: bonus.esquive,
    horlogeAuto: bonus.horlogeAuto,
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

/** Part des PM max rendue après chaque victoire. */
export const PM_APRES_COMBAT = 0.35;

/** Après une victoire, un héros récupère `part` de ses PM max, sans dépasser son maximum. */
export function recupererPm(def, etat, catalogue = {}, part = PM_APRES_COMBAT) {
  const max = statsDuHeros(def, etat, catalogue).pm ?? 0;
  return { ...etat, pm: Math.min(max, etat.pm + Math.round(max * part)) };
}

/** Part des PV max rendue après chaque victoire. */
export const SOIN_APRES_COMBAT = 0.15;

/** Après une victoire, un héros récupère `part` de ses PV max, sans dépasser son maximum. */
export function recupererPv(def, etat, catalogue = {}, part = SOIN_APRES_COMBAT) {
  const max = statsDuHeros(def, etat, catalogue).pv;
  return { ...etat, pv: Math.min(max, etat.pv + Math.round(max * part)) };
}

/** Soigne complètement un héros (repos à l'auberge…). */
export function soignerHeros(def, etat, catalogue = {}) {
  const stats = statsDuHeros(def, etat, catalogue);
  return { ...etat, pv: stats.pv, pm: stats.pm ?? 0 };
}
