/**
 * Missions de guilde : règles pures (sans rendu ni DOM), testées dans Node.
 *
 * Format d'une mission (content/fairy/missions.json) :
 * { id, titre, rang: 'D'|'C'|'B'|'A'|'S', lieu, client, description, recompense (joyaux),
 *   recompenses?: [{ si: drapeau, joyaux }]   la récompense change en cours de quête (le premier drapeau vrai gagne)
 *   etage: 'rez' | 'etage', combat: { intro, ennemis: [ids] },
 *   affichee?: false        (pas sur le tableau : anciennes missions, gardées pour les tests)
 *   si?: drapeau            (n'apparaît que si partie.histoire[drapeau] est vrai, ex. « lucy_membre »)
 *   avec?: [ids de héros]   (exactement ces héros, ni plus ni moins ; écrit sur l'affiche)
 *   auMoins?: [ids de héros] (ces héros sont dans l'équipe, les autres places sont libres ; écrit sur l'affiche)
 *   equipe?: id de guilde.equipes (elle part dès l'acceptation)
 *   bonus?: { objets?: { id: nombre }, techniques?: { héros: [actions] } }   donné en plus des joyaux quand on rend la mission
 *   histoire?: { etape, depart, scene? }   mission de l'histoire : pas de combat tout de suite, on part
 *                           en voyage (l'avancée est dans partie.histoire[id]) ;
 *                           scene : répliques jouées à l'acceptation, à la place de « depart » }
 *
 * État du mage dans la guilde : { rang, joyaux, accomplies: [ids] }.
 */

export const RANGS = ['D', 'C', 'B', 'A', 'S'];

export function creerEtatGuilde() {
  return { rang: 'D', joyaux: 0, accomplies: [] };
}

/** Missions affichées sur un tableau (« rez » : le mur de quêtes, « etage » : rang S), de la plus facile à la plus dure. `histoire` : partie.histoire. */
export function missionsDuTableau(missions, tableau, histoire = {}) {
  return missions
    .filter((m) => (m.etage ?? 'rez') === tableau && m.affichee !== false && (!m.si || histoire[m.si]))
    .sort((a, b) => RANGS.indexOf(a.rang) - RANGS.indexOf(b.rang) || a.recompense - b.recompense);
}

/** L'étage n'est accessible qu'aux mages de rang S. */
export function peutMonterALEtage(etat) {
  return etat.rang === 'S';
}

/**
 * Peut-on accepter cette mission ? Toutes celles du mur de quêtes, oui ;
 * celles de l'étage seulement pour un mage de rang S. Renvoie { ok, raison? }.
 */
export function peutAccepter(mission, etat) {
  if ((mission.etage === 'etage' || mission.rang === 'S') && !peutMonterALEtage(etat)) {
    return { ok: false, raison: 'rang_s' };
  }
  return { ok: true };
}

/** Les deux équipes ont les mêmes héros, dans n'importe quel ordre. */
export const memeEquipe = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

/** Cette équipe (ids de héros) peut-elle faire la mission ? `avec` : exactement ces héros ; `auMoins` : au moins ceux-là. */
export function equipeConvient(mission, equipe) {
  if (mission.avec && !memeEquipe(mission.avec, equipe)) return false;
  return (mission.auMoins ?? []).every((id) => equipe.includes(id));
}

export function estAccomplie(mission, etat) {
  return etat.accomplies.includes(mission.id);
}

/** Les filtres du tableau, dans l'ordre des onglets ; le premier est choisi à l'ouverture. */
export const FILTRES = ['en_cours', 'terminees', 'toutes'];

/** Les missions à montrer avec ce filtre. « en_cours » : tout ce qui n'est pas terminé, déjà accepté ou encore à prendre. */
export function filtrerMissions(missions, filtre, etat) {
  if (filtre === 'toutes') return [...missions];
  return missions.filter((m) => estAccomplie(m, etat) === (filtre === 'terminees'));
}

/** Ce que rapporte la mission, là où en est l'histoire (`histoire` : partie.histoire). */
export function recompenseMission(mission, histoire = {}) {
  return mission.recompenses?.find((r) => histoire[r.si])?.joyaux ?? mission.recompense;
}

/** Termine une mission réussie : renvoie le nouvel état (l'ancien n'est pas modifié). */
export function terminerMission(etat, mission, histoire = {}) {
  return {
    ...etat,
    joyaux: etat.joyaux + recompenseMission(mission, histoire),
    accomplies: etat.accomplies.includes(mission.id) ? [...etat.accomplies] : [...etat.accomplies, mission.id],
  };
}

/** « 150000 » → « 150 000 ». */
export function formaterJoyaux(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}
