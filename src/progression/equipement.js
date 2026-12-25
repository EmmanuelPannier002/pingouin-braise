/**
 * Équipement des héros (logique pure, testée dans Node).
 *
 * Format d'un équipement (content/<monde>/equipements.json) :
 * { id, nom, description, prix,
 *   type: 'pin' | 'bracelet' | 'fouet' | 'cigarette' | 'baluchon' | 'foulard' | 'cle',
 *   bonus?: { stat: +n },              ajouté aux statistiques (pv et pm : maximum)
 *   resistances?: { element: +n },     ajouté aux résistances élémentaires
 *   degatsMagiques?: { element: +n },  dégâts magiques (basés sur la Magie) de cet élément, en %
 *   esquive?: n,                       points d'esquive en plus
 *   degatsActions?: { idAction: +n },  dégâts de cette technique, en %
 *   coutsActions?: { idAction: -n },   coût en PM de cette technique, en %
 *   rang?: 'or' | 'argent',            pour une clé
 *   action?: idAction,                 technique donnée par une clé (invocation)
 *   pour?: [idHeros],                  seuls ces héros peuvent l'équiper
 *   horlogeAuto?: true }               sauve une fois par combat un allié d'un coup fatal
 *
 * État d'un héros : `equipement: [ids]` (un même bracelet peut être porté en plusieurs exemplaires,
 * jamais un même pin ni une même clé : voir UNIQUES).
 * Les équipements non portés sont dans l'inventaire de la partie ({ id: quantité }).
 *
 * Emplacements, selon le héros (heros.json) :
 *   emplacements: { pin: 3, foulard: 1 }  nombre de places de chaque sorte (par défaut : 3 pins et 2 bracelets)
 *   cles: { or: n, argent: n, bonus?: [{ niveau, rang }] }  (un emplacement de plus à chacun de ces niveaux)
 */
import { ajouterObjet, quantite, retirerObjet } from './inventaire.js';

export const EMPLACEMENTS = { pin: 3, bracelet: 2 };

/** Sortes d'équipement qu'un héros ne porte jamais en double. Deux pins différents (« mana » et « mana plus ») vont ensemble. */
const UNIQUES = ['pin', 'cle'];

/** Ce héros porte déjà cet objet, et n'a pas le droit d'en porter un deuxième. */
export function dejaPorte(etat, objet) {
  return UNIQUES.includes(objet.type) && (etat.equipement ?? []).includes(objet.id);
}

/** Nom de l'emplacement d'un équipement : son type, ou 'cle_or' et 'cle_argent' pour une clé. */
export function typeEmplacement(objet) {
  return objet.type === 'cle' ? `cle_${objet.rang}` : objet.type;
}

/** Nombre d'emplacements de chaque sorte pour un héros à un niveau. */
export function emplacements(def, niveau) {
  const e = { ...(def.emplacements ?? EMPLACEMENTS) };
  if (def.cles) {
    e.cle_or = def.cles.or ?? 0;
    e.cle_argent = def.cles.argent ?? 0;
    for (const b of def.cles.bonus ?? []) if (niveau >= b.niveau) e[`cle_${b.rang}`] += 1;
  }
  return e;
}

/** Équipements portés (objets du catalogue). Les identifiants inconnus sont ignorés. */
export function equipementsPortes(etat, catalogue) {
  return (etat.equipement ?? []).map((id) => catalogue[id]).filter(Boolean);
}

/** Total des bonus de l'équipement porté. */
export function bonusEquipement(etat, catalogue) {
  const stats = {};
  const resistances = {};
  const degatsMagiques = {};
  const degatsActions = {};
  const coutsActions = {};
  let esquive = 0;
  const actions = [];
  let horlogeAuto = false;
  for (const o of equipementsPortes(etat, catalogue)) {
    for (const [cle, n] of Object.entries(o.bonus ?? {})) stats[cle] = (stats[cle] ?? 0) + n;
    for (const [cle, n] of Object.entries(o.resistances ?? {})) resistances[cle] = (resistances[cle] ?? 0) + n;
    for (const [cle, n] of Object.entries(o.degatsMagiques ?? {})) degatsMagiques[cle] = (degatsMagiques[cle] ?? 0) + n;
    for (const [cle, n] of Object.entries(o.degatsActions ?? {})) degatsActions[cle] = (degatsActions[cle] ?? 0) + n;
    for (const [cle, n] of Object.entries(o.coutsActions ?? {})) coutsActions[cle] = (coutsActions[cle] ?? 0) + n;
    esquive += o.esquive ?? 0;
    if (o.action && !actions.includes(o.action)) actions.push(o.action);
    if (o.horlogeAuto) horlogeAuto = true;
  }
  return { stats, resistances, degatsMagiques, degatsActions, coutsActions, esquive, actions, horlogeAuto };
}

/** Nombre d'emplacements occupés d'une sorte. */
export function occupes(etat, catalogue, type) {
  return equipementsPortes(etat, catalogue).filter((o) => typeEmplacement(o) === type).length;
}

/**
 * Équipe un objet de l'inventaire. Renvoie { ok, etat, inventaire, raison? }
 * (raison : 'pour' si ce héros ne peut pas le porter, 'plein' si les emplacements sont pris,
 * 'manque' s'il n'est pas dans l'inventaire, 'double' pour un pin ou une clé déjà portés).
 */
export function equiper(def, etat, inventaire, objet, catalogue) {
  const refus = (raison) => ({ ok: false, raison, etat, inventaire });
  if (objet.pour && !objet.pour.includes(def.id)) return refus('pour');
  const type = typeEmplacement(objet);
  const max = emplacements(def, etat.niveau)[type] ?? 0;
  if (max === 0) return refus('pour');
  if (quantite(inventaire, objet.id) < 1) return refus('manque');
  if (dejaPorte(etat, objet)) return refus('double');
  if (occupes(etat, catalogue, type) >= max) return refus('plein');
  return {
    ok: true,
    etat: { ...etat, equipement: [...(etat.equipement ?? []), objet.id] },
    inventaire: retirerObjet(inventaire, objet.id),
  };
}

/** Retire un équipement porté et le remet dans l'inventaire. */
export function desequiper(etat, inventaire, id) {
  const liste = [...(etat.equipement ?? [])];
  const i = liste.indexOf(id);
  if (i < 0) return { ok: false, etat, inventaire };
  liste.splice(i, 1);
  return { ok: true, etat: { ...etat, equipement: liste }, inventaire: ajouterObjet(inventaire, id) };
}

/**
 * Remet dans l'inventaire ce qu'un héros porte en trop (ses emplacements ou les règles ont changé
 * depuis sa sauvegarde) : plus de place, ou un deuxième exemplaire du même pin.
 * Les premiers équipés restent ; les identifiants inconnus ne sont pas touchés.
 */
export function rangerEnTrop(def, etat, inventaire, catalogue) {
  const places = emplacements(def, etat.niveau);
  const gardes = [];
  for (const id of etat.equipement ?? []) {
    const type = catalogue[id] && typeEmplacement(catalogue[id]);
    if (type && (!(places[type] > 0) || dejaPorte({ equipement: gardes }, catalogue[id]))) inventaire = ajouterObjet(inventaire, id);
    else {
      if (type) places[type] -= 1;
      gardes.push(id);
    }
  }
  return { etat: { ...etat, equipement: gardes }, inventaire };
}
