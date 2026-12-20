/**
 * Objets et inventaire (logique pure, testée dans Node).
 *
 * Format d'un objet (content/<monde>/objets.json) :
 * { id, nom, description, prix, effet: { pv?, pm? } }   soigne des PV et/ou rend des PM
 *
 * Inventaire : { idObjet: quantité }.
 */
import { statsDuHeros } from './progression.js';

export const QUANTITE_MAX = 99;

export function quantite(inventaire, id) {
  return inventaire[id] ?? 0;
}

export function ajouterObjet(inventaire, id, n = 1) {
  return { ...inventaire, [id]: Math.min(QUANTITE_MAX, quantite(inventaire, id) + n) };
}

export function retirerObjet(inventaire, id, n = 1) {
  if (quantite(inventaire, id) < n) throw new Error(`Pas assez de « ${id} » dans l'inventaire`);
  const nouveau = { ...inventaire, [id]: quantite(inventaire, id) - n };
  if (nouveau[id] === 0) delete nouveau[id];
  return nouveau;
}

/**
 * Achat dans une boutique. Renvoie { ok, inventaire, joyaux, raison? }
 * (raison : 'joyaux' s'il manque de l'argent, 'plein' si le sac est plein).
 */
export function acheter(inventaire, joyaux, objet, n = 1) {
  const total = objet.prix * n;
  if (total > joyaux) return { ok: false, raison: 'joyaux', inventaire, joyaux };
  if (quantite(inventaire, objet.id) + n > QUANTITE_MAX) return { ok: false, raison: 'plein', inventaire, joyaux };
  return { ok: true, inventaire: ajouterObjet(inventaire, objet.id, n), joyaux: joyaux - total };
}

/** L'objet servirait-il à ce héros (PV ou PM pas au maximum) ? */
export function objetUtile(objet, def, etat, catalogue = {}) {
  if (!objet.effet) return false;
  const stats = statsDuHeros(def, etat, catalogue);
  return Boolean((objet.effet.pv && etat.pv < stats.pv) || (objet.effet.pm && etat.pm < (stats.pm ?? 0)));
}

/**
 * Utilise un objet hors combat sur un héros. Renvoie { etat, pv, pm } (montants réellement rendus).
 * Un héros à 0 PV ne peut pas être soigné ainsi (hors combat, les héros ont toujours au moins 1 PV).
 */
export function utiliserObjetHorsCombat(objet, def, etat, catalogue = {}) {
  const stats = statsDuHeros(def, etat, catalogue);
  const pv = Math.min(stats.pv - etat.pv, objet.effet.pv ?? 0);
  const pm = Math.min((stats.pm ?? 0) - etat.pm, objet.effet.pm ?? 0);
  return { etat: { ...etat, pv: etat.pv + pv, pm: etat.pm + pm }, pv, pm };
}
