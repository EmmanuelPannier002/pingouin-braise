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
 *
 * Le sablier : { periode, attente }. Il avance dans la même file, à un rythme fixé au début du combat et que rien ne change
 * ensuite (ni hâte, ni lenteur, ni mort d'un combattant). À chaque passage, tous les effets à durée (STATUTS_SABLIER)
 * de tout le monde perdent 1, alliés comme ennemis. Une `duree` de 3 veut donc dire « 3 passages du sablier ».
 * La défense, l'horloge et l'étourdissement restent comptés en tours de celui qui les porte.
 *
 * Limite de vitesse (`plafondVitesse`, posée par creerCombat) : hors sorts, personne ne va plus de
 * VITESSE_RELATIVE_MAX fois plus vite que le plus lent du combat.
 */

export const DELAI_BASE = 1000;

export const MULTIPLICATEURS_VITESSE = {
  hate: 2,
  lenteur: 0.5,
  celerite: 1.4,
};

/** Hors sorts de vitesse, au plus ce nombre de fois la vitesse du combattant le plus lent. */
export const VITESSE_RELATIVE_MAX = 2;

/** Effets qui perdent 1 à chaque passage du sablier. */
export const STATUTS_SABLIER = [...Object.keys(MULTIPLICATEURS_VITESSE), 'plue', 'levitation', 'attaque', 'silence', 'chant_attaque', 'chant_defense', 'chant_esquive'];

/** Marque le passage du sablier dans l'ordre des tours (voir predireOrdre). */
export const SABLIER = '#sablier';

export function estVivant(unite) {
  return unite.pv > 0;
}

export function vitesseEffective(unite) {
  let vitesse = Math.min(unite.stats.vitesse, unite.plafondVitesse ?? Infinity);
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

function laisserPasser(unites, ecoule) {
  for (const u of unites) {
    if (estVivant(u)) u.attente = Math.max(0, u.attente - ecoule);
  }
}

/**
 * Fait avancer le temps jusqu'au prochain tour et renvoie l'unité qui joue. Si le sablier arrive avant elle, il passe
 * (`surPassage(pertes)` à chaque fois), ce qui peut changer les vitesses, donc le prochain à jouer.
 */
export function avancerJusquAuProchain(unites, sablier = null, surPassage = null) {
  let suivant = prochaineUnite(unites);
  if (!suivant) return null;
  while (sablier && sablier.attente < suivant.attente) {
    laisserPasser(unites, sablier.attente);
    sablier.attente = sablier.periode;
    const pertes = passerSablier(unites);
    surPassage?.(pertes);
    suivant = prochaineUnite(unites);
  }
  const ecoule = suivant.attente;
  laisserPasser(unites, ecoule);
  if (sablier) sablier.attente -= ecoule;
  suivant.attente = 0;
  return suivant;
}

/** Le sablier du combat : son rythme est l'attente moyenne des combattants au départ. */
export function creerSablier(unites) {
  const periode = unites.reduce((somme, u) => somme + delai(u), 0) / unites.length;
  return { periode, attente: periode };
}

/** Le sablier passe : tous les effets à durée perdent 1. Renvoie les pertes : [{ cible, statut, reste }]. */
export function passerSablier(unites) {
  const pertes = [];
  for (const u of unites) {
    if (!estVivant(u)) continue;
    const avant = delai(u);
    for (const statut of STATUTS_SABLIER) {
      if (!(u.statuts[statut] > 0)) continue;
      u.statuts[statut] -= 1;
      pertes.push({ cible: u.id, statut, reste: u.statuts[statut] });
    }
    // Un sort de vitesse s'arrête pendant l'attente : ce qu'il en reste se fait à la nouvelle vitesse.
    u.attente *= delai(u) / avant;
  }
  return pertes;
}

/** Pose la limite de vitesse sur chaque unité, d'après la plus lente de `reference`. */
export function limiterVitesses(unites, reference = unites) {
  const plafond = VITESSE_RELATIVE_MAX * Math.min(...reference.map((u) => u.stats.vitesse));
  for (const u of unites) u.plafondVitesse = plafond;
}

/** Début du tour d'une unité : la défense de son tour précédent tombe, et un esprit a un tour de moins à jouer. */
export function debuterTourUnite(unite) {
  unite.statuts.defense = 0;
  if (unite.toursRestants > 0) unite.toursRestants -= 1;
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

/** Un invoqué (`toursRestants`) a joué son dernier tour : il quitte le terrain. */
export function doitPartir(unite) {
  return unite.toursRestants === 0 && estVivant(unite);
}

/**
 * Prédit les `n` prochains tours (liste d'identifiants, avec SABLIER à chaque passage du sablier, en plus des `n`),
 * en supposant que chacun fait une action de rang 1. Ne modifie ni les unités ni le sablier reçus.
 * `actifId` : unité en train de jouer, qui sera replacée après son action.
 */
export function predireOrdre(unites, n, actifId = null, sablier = null) {
  const copie = unites.map((u) => ({
    id: u.id,
    camp: u.camp,
    ordre: u.ordre,
    pv: u.pv,
    pvMax: u.pvMax,
    doubleAction: u.doubleAction,
    stats: u.stats,
    plafondVitesse: u.plafondVitesse,
    attente: u.attente,
    toursRestants: u.toursRestants,
    statuts: { ...u.statuts },
  }));
  if (actifId) {
    const actif = copie.find((u) => u.id === actifId);
    if (actif && doitPartir(actif)) actif.pv = 0;
    else if (actif && estVivant(actif)) replacerApresAction(actif, 1);
  }
  const temoin = sablier && { ...sablier };
  const ordre = [];
  let tours = 0;
  const ajouter = (id) => {
    if (tours < n) ordre.push(id);
    tours += 1;
  };
  while (tours < n) {
    const u = avancerJusquAuProchain(copie, temoin, () => ordre.push(SABLIER));
    if (!u) break;
    ajouter(u.id);
    if (estEnrage(u)) ajouter(u.id); // ses deux actions se suivent
    debuterTourUnite(u);
    if (doitPartir(u)) u.pv = 0;
    else replacerApresAction(u, 1);
  }
  return ordre;
}

/** La même prédiction, sans le sablier dans la liste. */
export function predireTours(unites, n, actifId = null, sablier = null) {
  return predireOrdre(unites, n, actifId, sablier).filter((id) => id !== SABLIER);
}
