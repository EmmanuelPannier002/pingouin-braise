/**
 * Ordre des tours selon la vitesse (façon FF X).
 *
 * Chaque unité a un compteur `attente` : le temps qu'il lui reste avant de jouer.
 * L'unité dont l'attente est la plus basse joue ; on retire cette attente à tout le monde.
 * Après avoir agi, l'unité repart avec une attente de `delai(unité) × rang de l'action`.
 * Le délai est inversement proportionnel à la vitesse : deux fois plus rapide = joue deux fois plus souvent.
 *
 * Statuts de vitesse :
 *  - hâte    : vitesse × 2
 *  - lenteur : vitesse × 0,5
 *  - célérité : vitesse × 1,4 (se cumule avec les deux autres)
 * Quand la vitesse change, l'attente restante est recalculée tout de suite :
 * l'unité avance ou recule immédiatement sur la frise.
 */

export const DELAI_BASE = 1000;

export const MULTIPLICATEURS_VITESSE = {
  hate: 2,
  lenteur: 0.5,
  celerite: 1.4,
};

export function estVivant(unite) {
  return unite.pv > 0;
}

export function vitesseEffective(unite) {
  let vitesse = unite.stats.vitesse;
  for (const [statut, mult] of Object.entries(MULTIPLICATEURS_VITESSE)) {
    if (unite.statuts[statut] > 0) vitesse *= mult;
  }
  return Math.max(vitesse, 0.1);
}

export function delai(unite) {
  return DELAI_BASE / vitesseEffective(unite);
}

/**
 * Ordre de départage en cas d'égalité : la plus rapide d'abord,
 * puis les héros avant les ennemis, puis l'ordre d'arrivée dans le combat.
 */
function comparer(a, b) {
  if (Math.abs(a.attente - b.attente) > 1e-9) return a.attente - b.attente;
  const va = vitesseEffective(a);
  const vb = vitesseEffective(b);
  if (va !== vb) return vb - va;
  if (a.camp !== b.camp) return a.camp === 'heros' ? -1 : 1;
  return a.ordre - b.ordre;
}

/** Renvoie l'unité vivante qui jouera la prochaine, sans rien modifier. */
export function prochaineUnite(unites) {
  const vivants = unites.filter(estVivant);
  if (vivants.length === 0) return null;
  return [...vivants].sort(comparer)[0];
}

/** Fait avancer le temps jusqu'au prochain tour et renvoie l'unité qui joue. */
export function avancerJusquAuProchain(unites) {
  const suivant = prochaineUnite(unites);
  if (!suivant) return null;
  const ecoule = suivant.attente;
  for (const u of unites) {
    if (estVivant(u)) u.attente = Math.max(0, u.attente - ecoule);
  }
  suivant.attente = 0;
  return suivant;
}

/**
 * Début du tour d'une unité : la défense de son tour précédent tombe,
 * et ses statuts à durée perdent un tour (ils disparaissent à 0).
 */
export function debuterTourUnite(unite) {
  unite.statuts.defense = 0;
  if (unite.toursRestants > 0) unite.toursRestants -= 1;
  for (const statut of Object.keys(MULTIPLICATEURS_VITESSE)) {
    if (unite.statuts[statut] > 0) unite.statuts[statut] -= 1;
  }
}

/** Après son action, l'unité repart sur la frise. */
export function replacerApresAction(unite, rang = 1) {
  unite.attente = delai(unite) * rang;
}

/**
 * Change un statut qui touche la vitesse, en recalculant l'attente restante.
 * Hâte et lenteur s'annulent l'une l'autre.
 */
export function appliquerStatutVitesse(unite, statut, duree) {
  const avant = delai(unite);
  const oppose = { hate: 'lenteur', lenteur: 'hate' }[statut];
  if (oppose) unite.statuts[oppose] = 0;
  unite.statuts[statut] = duree;
  const apres = delai(unite);
  unite.attente = unite.attente * (apres / avant);
}

/**
 * Un ennemi enragé (`doubleAction` : part des PV) fait deux actions dans le même tour quand il lui reste
 * moins de PV que ce seuil.
 */
export function estEnrage(unite) {
  return Boolean(unite.doubleAction) && estVivant(unite) && unite.pv < unite.pvMax * unite.doubleAction;
}

/** Augmente la vitesse d'une unité jusqu'à la fin du combat, en recalculant l'attente restante. */
export function accelerer(unite, bonus) {
  const avant = delai(unite);
  unite.stats.vitesse += bonus;
  unite.attente *= delai(unite) / avant;
}

/**
 * Prédit les `n` prochains tours (liste d'identifiants), en supposant
 * que chacun fait une action de rang 1. Ne modifie pas les unités reçues.
 * `actifId` : unité en train de jouer, qui sera replacée après son action.
 */
/** Un invoqué (`toursRestants`) a joué son dernier tour : il quitte le terrain. */
export function doitPartir(unite) {
  return unite.toursRestants === 0 && estVivant(unite);
}

export function predireTours(unites, n, actifId = null) {
  const copie = unites.map((u) => ({
    id: u.id,
    camp: u.camp,
    ordre: u.ordre,
    pv: u.pv,
    pvMax: u.pvMax,
    doubleAction: u.doubleAction,
    stats: u.stats,
    attente: u.attente,
    toursRestants: u.toursRestants,
    statuts: { ...u.statuts },
  }));
  if (actifId) {
    const actif = copie.find((u) => u.id === actifId);
    if (actif && doitPartir(actif)) actif.pv = 0;
    else if (actif && estVivant(actif)) replacerApresAction(actif, 1);
  }
  const ordre = [];
  while (ordre.length < n) {
    const u = avancerJusquAuProchain(copie);
    if (!u) break;
    ordre.push(u.id);
    if (estEnrage(u)) ordre.push(u.id); // ses deux actions se suivent
    debuterTourUnite(u);
    if (doitPartir(u)) u.pv = 0;
    else replacerApresAction(u, 1);
  }
  return ordre.slice(0, Math.max(0, n));
}
