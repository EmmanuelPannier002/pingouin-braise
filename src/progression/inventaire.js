/**
 * Objets et inventaire (logique pure, testée dans Node).
 *
 * Format d'un objet (content/<monde>/objets.json) :
 * { id, nom, description, prix, effet: { pv?, partPm? } }   soigne des PV et/ou rend cette part (0 à 1) des PM max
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

/** Ce qu'un objet rend à quelqu'un, sans dépasser ses maximums : { pv, pm }. `e` : { pv, pvMax, pm, pmMax }. */
export function apportObjet(objet, e) {
  return {
    pv: Math.max(0, Math.min(e.pvMax - e.pv, objet.effet?.pv ?? 0)),
    pm: Math.max(0, Math.min(e.pmMax - e.pm, Math.round(e.pmMax * (objet.effet?.partPm ?? 0)))),
  };
}

const jauges = (def, etat, catalogue) => {
  const stats = statsDuHeros(def, etat, catalogue);
  return { pv: etat.pv, pvMax: stats.pv, pm: etat.pm, pmMax: stats.pm ?? 0 };
};

/** L'objet servirait-il à ce héros (PV ou PM pas au maximum) ? */
export function objetUtile(objet, def, etat, catalogue = {}) {
  const { pv, pm } = apportObjet(objet, jauges(def, etat, catalogue));
  return pv > 0 || pm > 0;
}

/**
 * Utilise un objet hors combat sur un héros. Renvoie { etat, pv, pm } (montants réellement rendus).
 * Un héros à 0 PV ne peut pas être soigné ainsi (hors combat, les héros ont toujours au moins 1 PV).
 */
export function utiliserObjetHorsCombat(objet, def, etat, catalogue = {}) {
  const { pv, pm } = apportObjet(objet, jauges(def, etat, catalogue));
  return { etat: { ...etat, pv: etat.pv + pv, pm: etat.pm + pm }, pv, pm };
}
