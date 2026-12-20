/**
 * Logique du combat au tour par tour. Aucune dépendance au rendu ni au DOM :
 * tout se joue et se teste dans Node.
 *
 * Les personnages, ennemis et actions viennent des données d'un monde (dossier `content/`).
 *
 * Format d'une action :
 * {
 *   nom, description,
 *   cible: 'ennemi' | 'tous_ennemis' | 'allie' | 'soi',
 *   cout: PM dépensés, rang: multiplicateur d'attente après l'action (1 = normal),
 *   effet:
 *     { type: 'degats', base: 'force' | 'magie', puissance, element? }
 *   | { type: 'statut', statut: 'hate' | 'lenteur' | 'defense', duree }
 *   | { type: 'envol', puis: <effet joué au retour> }   l'acteur s'envole (on ne peut plus le viser)
 *        et agit au début de son tour suivant : puis = { type: 'degats', … } ou { type: 'soin', puissance, bonusSoi? }
 *   | { type: 'soin', puissance, bonusSoi? }            soin = puissance + magie (× bonusSoi si l'acteur se soigne)
 * }
 *
 * Statistiques d'un combattant :
 *   pv, pm      points de vie et de magie
 *   force       attaque physique          defense    défense physique
 *   magie       attaque magique           esprit     défense magique
 *   resistance  résiste aux altérations   precision  réussit les altérations
 *   chance      coups critiques           vitesse    fréquence des tours (frise)
 *
 * Format d'un combattant :
 * { id, nom, stats: {…}, actions: [ids],
 *   resistances?: { element: valeur }   résistance élémentaire en % : négative = faiblesse (-50 : +50 % de dégâts),
 *        0 à 100 = dégâts réduits (100 : aucun dégât), au-delà de 100 = l'élément soigne
 *        (150 : soigne 50 % des dégâts qu'il aurait faits, et rend la moitié de ce soin en PM ; Natsu mange le feu)
 *   ia?: { idAction: poids }, xp? }
 */
import {
  appliquerStatutVitesse,
  avancerJusquAuProchain,
  debuterTourUnite,
  estVivant,
  MULTIPLICATEURS_VITESSE,
  predireTours,
  replacerApresAction,
  delai,
} from './frise.js';
import { choisir, choisirPondere } from './hasard.js';

export const ESQUIVE_MAX = 0.3;
export const REDUCTION_DEFENSE = 0.5;
export const BONUS_CRITIQUE = 1.5;

/** Valeurs par défaut des statistiques (et conversion des anciens noms). */
const STATS_DEFAUT = { pv: 1, pm: 0, force: 5, defense: 5, magie: 5, esprit: 5, resistance: 5, precision: 5, chance: 5, vitesse: 10 };
const ANCIENS_NOMS = { atk: 'force', mag: 'magie', def: 'defense', res: 'esprit', vit: 'vitesse' };
export function normaliserStats(stats) {
  const s = { ...STATS_DEFAUT };
  for (const [cle, valeur] of Object.entries(stats ?? {})) s[ANCIENS_NOMS[cle] ?? cle] = valeur;
  return s;
}

/** Probabilité d'un coup critique selon la chance. */
export function chanceCritique(chance) {
  return Math.min(0.5, 0.03 + chance * 0.004);
}

/**
 * Probabilité d'esquiver une attaque physique : plus rapide que l'attaquant et chanceux,
 * on esquive plus souvent (au plus 30 %).
 */
export function chanceEsquive(attaquant, cible) {
  const p = 0.03 + (cible.stats.vitesse - attaquant.stats.vitesse) * 0.01 + cible.stats.chance * 0.002;
  return Math.min(ESQUIVE_MAX, Math.max(0, p));
}

/** Résistance d'une unité à un élément (0 si aucun élément). */
export function resistance(unite, element) {
  return element ? (unite.resistances[element] ?? 0) : 0;
}

/** Probabilité qu'une altération (lenteur…) prenne, selon la précision de l'acteur et la résistance de la cible. */
export function chanceAlteration(precision, resistance) {
  return Math.min(1, Math.max(0.2, 0.75 + (precision - resistance) * 0.03));
}

function creerUnite(def, camp, ordre, { id, nom }) {
  return {
    id,
    modele: def.id,
    nom,
    camp,
    ordre,
    stats: normaliserStats(def.stats),
    pvMax: def.stats.pv,
    pmMax: def.stats.pm ?? 0,
    // Un héros peut entrer en combat blessé (pv/pm actuels donnés par sa progression).
    pv: def.pv ?? def.stats.pv,
    pm: def.pm ?? def.stats.pm ?? 0,
    actions: [...def.actions],
    // Anciennes données : « faiblesses: ['feu'] » vaut une résistance de -50.
    resistances: { ...Object.fromEntries((def.faiblesses ?? []).map((e) => [e, -50])), ...(def.resistances ?? {}) },
    envol: null,
    ia: def.ia ? { ...def.ia } : null,
    statuts: { hate: 0, lenteur: 0, defense: 0 },
    attente: 0,
  };
}

/** Donne un identifiant unique à chaque combattant (« mage_noir_1 », « mage_noir_2 »…). */
function identifiants(defs) {
  const compte = {};
  for (const d of defs) compte[d.id] = (compte[d.id] ?? 0) + 1;
  const vus = {};
  return defs.map((d) => {
    if (compte[d.id] === 1) return { id: d.id, nom: d.nom };
    vus[d.id] = (vus[d.id] ?? 0) + 1;
    // Les doublons sont distingués : « Gobelin A », « Gobelin B »…
    return { id: `${d.id}_${vus[d.id]}`, nom: `${d.nom} ${String.fromCharCode(64 + vus[d.id])}` };
  });
}

/**
 * Crée un combat.
 * @param {{ heros: object[], ennemis: object[], actions: Record<string, object>, hasard: () => number }} options
 */
export function creerCombat({ heros, ennemis, actions, hasard }) {
  if (!hasard) throw new Error('creerCombat : un générateur « hasard » est obligatoire');
  const idsHeros = identifiants(heros);
  const idsEnnemis = identifiants(ennemis);
  const unites = [
    ...heros.map((d, i) => creerUnite(d, 'heros', i, idsHeros[i])),
    ...ennemis.map((d, i) => creerUnite(d, 'ennemis', heros.length + i, idsEnnemis[i])),
  ];
  for (const u of unites) {
    for (const a of u.actions) {
      if (!actions[a]) throw new Error(`Action inconnue « ${a} » pour ${u.nom}`);
    }
    // Premier passage : chacun part avec un délai complet, légèrement décalé au hasard
    // pour que deux combats ne se ressemblent pas tout à fait.
    u.attente = delai(u) * (0.85 + hasard() * 0.3);
  }
  return {
    unites,
    actions,
    hasard,
    actifId: null,
    tour: 0,
    issue: null, // null tant que le combat dure, puis 'victoire' ou 'defaite'
  };
}

export function unite(etat, id) {
  return etat.unites.find((u) => u.id === id);
}

export function camp(etat, nomCamp) {
  return etat.unites.filter((u) => u.camp === nomCamp);
}

export function campAdverse(nomCamp) {
  return nomCamp === 'heros' ? 'ennemis' : 'heros';
}

/** Démarre le tour suivant et renvoie l'unité qui doit jouer. */
export function debuterTour(etat) {
  if (etat.issue) return null;
  const u = avancerJusquAuProchain(etat.unites);
  if (!u) return null;
  debuterTourUnite(u);
  etat.actifId = u.id;
  etat.tour += 1;
  return u;
}

export function uniteActive(etat) {
  return etat.actifId ? unite(etat, etat.actifId) : null;
}

/** Liste des actions d'une unité, avec l'indication « utilisable » (assez de PM). */
export function actionsDisponibles(etat, id) {
  const u = unite(etat, id);
  return u.actions.map((idAction) => {
    const def = etat.actions[idAction];
    return { id: idAction, ...def, utilisable: u.pm >= (def.cout ?? 0) };
  });
}

/** Identifiants des cibles valides pour une action. */
export function ciblesPossibles(etat, acteurId, idAction) {
  const acteur = unite(etat, acteurId);
  const action = etat.actions[idAction];
  switch (action.cible) {
    case 'soi':
      return [acteur.id];
    case 'allie':
      return camp(etat, acteur.camp)
        .filter((u) => estVivant(u) && (!u.envol || u.id === acteur.id))
        .map((u) => u.id);
    case 'ennemi':
    case 'tous_ennemis':
      // On ne peut pas viser quelqu'un qui s'est envolé.
      return camp(etat, campAdverse(acteur.camp))
        .filter((u) => estVivant(u) && !u.envol)
        .map((u) => u.id);
    default:
      throw new Error(`Type de cible inconnu : ${action.cible}`);
  }
}

/** Calcule les dégâts d'une action sur une cible (sans les appliquer). */
export function estMagique(effet) {
  return effet.base === 'magie' || effet.base === 'mag';
}

export function calculerDegats(acteur, cible, effet, hasard) {
  const magique = estMagique(effet);
  const attaque = magique ? acteur.stats.magie : acteur.stats.force;
  const protection = magique ? cible.stats.esprit : cible.stats.defense;
  let degats = attaque * effet.puissance - protection * 0.5;
  degats *= 0.9 + hasard() * 0.2;
  const critique = hasard() < chanceCritique(acteur.stats.chance);
  if (critique) degats *= BONUS_CRITIQUE;
  if (cible.statuts.defense > 0) degats *= REDUCTION_DEFENSE;
  const r = resistance(cible, effet.element);
  if (r > 100) {
    // L'élément soigne : `soin` = part des dégâts qu'il aurait faits.
    const soin = Math.max(1, Math.round(Math.max(1, degats) * ((r - 100) / 100)));
    return { montant: 0, absorbe: true, soin, faiblesse: false, resiste: false, critique: false };
  }
  degats *= 1 - r / 100;
  const montant = r >= 100 ? 0 : Math.max(1, Math.round(degats));
  return { montant, faiblesse: r < 0, resiste: r > 0, critique };
}

/** Montant d'un soin. Se soigner soi-même peut valoir plus (`bonusSoi`). */
export function calculerSoin(acteur, cible, effet) {
  let soin = (effet.puissance ?? 0) + acteur.stats.magie;
  if (acteur.id === cible.id) soin *= effet.bonusSoi ?? 1;
  return Math.round(soin);
}

function verifierIssue(etat) {
  if (camp(etat, 'ennemis').every((u) => !estVivant(u))) etat.issue = 'victoire';
  else if (camp(etat, 'heros').every((u) => !estVivant(u))) etat.issue = 'defaite';
  return etat.issue;
}

/** Applique un effet d'action à une cible et ajoute les événements correspondants. */
function appliquerEffet(etat, acteur, cible, effet, evenements) {
  if (effet.type === 'degats') {
    // Esquive (attaques physiques seulement).
    if (!estMagique(effet) && cible.camp !== acteur.camp && etat.hasard() < chanceEsquive(acteur, cible)) {
      evenements.push({ type: 'esquive', cible: cible.id });
      return;
    }
    const { montant, faiblesse, resiste, critique, absorbe, soin } = calculerDegats(acteur, cible, effet, etat.hasard);
    if (absorbe) {
      // L'élément le soigne (au-delà de 100 de résistance) : des PV, et un peu de PM.
      const pv = Math.min(cible.pvMax - cible.pv, soin);
      const pm = Math.min(cible.pmMax - cible.pm, Math.round(soin * 0.5));
      cible.pv += pv;
      cible.pm += pm;
      evenements.push({ type: 'absorbe', cible: cible.id, element: effet.element, pv, pm });
      return;
    }
    cible.pv = Math.max(0, cible.pv - montant);
    evenements.push({ type: 'degats', cible: cible.id, montant, faiblesse, resiste, critique });
    if (!estVivant(cible)) {
      cible.statuts = { hate: 0, lenteur: 0, defense: 0 };
      cible.envol = null;
      evenements.push({ type: 'ko', cible: cible.id });
      return;
    }
  } else if (effet.type === 'soin') {
    const montant = Math.min(cible.pvMax - cible.pv, calculerSoin(acteur, cible, effet));
    cible.pv += montant;
    evenements.push({ type: 'soin', cible: cible.id, montant });
  } else if (effet.type === 'statut') {
    // Une altération lancée sur un adversaire peut échouer (précision contre résistance).
    if (cible.camp !== acteur.camp && etat.hasard() >= chanceAlteration(acteur.stats.precision, cible.stats.resistance)) {
      evenements.push({ type: 'rate', cible: cible.id, statut: effet.statut });
      return;
    }
    if (effet.statut in MULTIPLICATEURS_VITESSE) appliquerStatutVitesse(cible, effet.statut, effet.duree);
    else cible.statuts[effet.statut] = effet.duree ?? 1;
    evenements.push({ type: 'statut', cible: cible.id, statut: effet.statut, duree: effet.duree });
  } else {
    throw new Error(`Effet inconnu : ${effet.type}`);
  }
}

/**
 * Retour d'une unité envolée, au début de son tour : elle joue l'effet prévu (`puis`) sur sa cible,
 * ou sur une autre si la cible n'est plus là. Renvoie les événements, comme executerAction.
 */
export function atterrir(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  if (!acteur.envol) throw new Error(`${acteur.nom} ne vole pas`);
  const { actionId, cibleId } = acteur.envol;
  acteur.envol = null;
  const action = etat.actions[actionId];
  const effet = action.effet.puis;
  const allies = effet.type === 'soin';
  const candidats = camp(etat, allies ? acteur.camp : campAdverse(acteur.camp)).filter((u) => estVivant(u) && !u.envol);
  let cible = candidats.find((u) => u.id === cibleId);
  if (!cible && allies) cible = acteur; // l'allié est tombé : il se soigne lui-même
  if (!cible) cible = candidats.length ? choisir(etat.hasard, candidats) : null;
  const evenements = [{ type: 'atterrissage', acteur: acteur.id, action: actionId, cibles: cible ? [cible.id] : [] }];
  if (cible) appliquerEffet(etat, acteur, cible, effet, evenements);
  replacerApresAction(acteur, 1);
  etat.actifId = null;
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
}

/** L'unité active ne peut rien faire (aucune cible) : elle passe son tour. */
export function passerTour(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  replacerApresAction(acteur, 0.5);
  etat.actifId = null;
  return [{ type: 'passe', acteur: acteurId }];
}

/**
 * Exécute l'action de l'unité active et renvoie la liste des événements
 * (pour que l'affichage les anime) :
 *  { type: 'action', acteur, action, cibles }
 *  { type: 'degats', cible, montant, faiblesse, critique }
 *  { type: 'ko', cible }
 *  { type: 'absorbe', cible, element, pm, pv }   (affinité : Natsu mange le feu)
 *  { type: 'soin', cible, montant }
 *  { type: 'statut', cible, statut, duree }   ou   { type: 'rate', cible, statut }
 *  { type: 'envol', acteur }                  (l'acteur agira au début de son prochain tour : atterrir)
 *  { type: 'fin', issue }
 */
export function executerAction(etat, { acteurId, actionId, cibleId }) {
  if (etat.issue) throw new Error('Le combat est terminé');
  if (acteurId !== etat.actifId) throw new Error(`Ce n'est pas le tour de ${acteurId}`);
  const acteur = unite(etat, acteurId);
  const action = etat.actions[actionId];
  if (!action || !acteur.actions.includes(actionId)) {
    throw new Error(`${acteur.nom} ne connaît pas l'action « ${actionId} »`);
  }
  const cout = action.cout ?? 0;
  if (acteur.pm < cout) throw new Error(`${acteur.nom} n'a pas assez de PM`);

  const possibles = ciblesPossibles(etat, acteurId, actionId);
  let cibles;
  if (action.cible === 'tous_ennemis') cibles = possibles;
  else if (action.cible === 'soi') cibles = [acteur.id];
  else {
    if (!possibles.includes(cibleId)) throw new Error(`Cible invalide : ${cibleId}`);
    cibles = [cibleId];
  }

  acteur.pm -= cout;
  const evenements = [{ type: 'action', acteur: acteur.id, action: actionId, cibles }];
  const effet = action.effet;

  if (effet.type === 'envol') {
    // L'acteur disparaît jusqu'à son prochain tour ; il agira en revenant.
    acteur.envol = { actionId, cibleId: cibles[0] };
    evenements.push({ type: 'envol', acteur: acteur.id });
  } else {
    for (const idCible of cibles) appliquerEffet(etat, acteur, unite(etat, idCible), effet, evenements);
  }
  replacerApresAction(acteur, action.rang ?? 1);
  etat.actifId = null;
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
}

/**
 * L'unité active utilise un objet (potion, éther…) sur un allié vivant.
 * `objet` : { id, nom, effet: { pv?, pm? } }. Le monde retire l'objet de l'inventaire.
 * Événements : { type: 'objet', acteur, objet, nom, cibles }, puis 'soin' et/ou 'pm'.
 */
export function utiliserObjet(etat, { acteurId, objet, cibleId }) {
  if (etat.issue) throw new Error('Le combat est terminé');
  if (acteurId !== etat.actifId) throw new Error(`Ce n'est pas le tour de ${acteurId}`);
  const acteur = unite(etat, acteurId);
  const cible = unite(etat, cibleId);
  if (!cible || cible.camp !== acteur.camp || !estVivant(cible) || (cible.envol && cible.id !== acteur.id)) {
    throw new Error(`Cible invalide : ${cibleId}`);
  }
  const evenements = [{ type: 'objet', acteur: acteur.id, objet: objet.id, nom: objet.nom, cibles: [cible.id] }];
  if (objet.effet.pv) {
    const montant = Math.min(cible.pvMax - cible.pv, objet.effet.pv);
    cible.pv += montant;
    evenements.push({ type: 'soin', cible: cible.id, montant });
  }
  if (objet.effet.pm) {
    const montant = Math.min(cible.pmMax - cible.pm, objet.effet.pm);
    cible.pm += montant;
    evenements.push({ type: 'pm', cible: cible.id, montant });
  }
  replacerApresAction(acteur, 1);
  etat.actifId = null;
  return evenements;
}

/** Cibles possibles d'un objet : les alliés vivants (pas ceux qui sont envolés). */
export function ciblesObjet(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  return camp(etat, acteur.camp)
    .filter((u) => estVivant(u) && (!u.envol || u.id === acteur.id))
    .map((u) => u.id);
}

/**
 * Ordre des prochains tours pour la frise : l'unité active en premier (si un tour est en cours),
 * puis la prédiction.
 */
export function frise(etat, n = 8) {
  if (etat.actifId) return [etat.actifId, ...predireTours(etat.unites, n - 1, etat.actifId)];
  return predireTours(etat.unites, n);
}

/**
 * Choix de l'ordinateur (ennemis, et plus tard joueurs absents).
 * Pondération des actions selon `ia` du combattant ; un statut n'est pas relancé
 * sur une cible qui l'a déjà ; les attaques visent au hasard, en achevant parfois une cible très affaiblie.
 */
export function choisirActionIA(etat, acteurId) {
  const hasard = etat.hasard;
  const acteur = unite(etat, acteurId);
  const options = {};
  const ciblesParAction = {};

  for (const a of actionsDisponibles(etat, acteurId)) {
    if (!a.utilisable) continue;
    let cibles = ciblesPossibles(etat, acteurId, a.id);
    if (a.effet.type === 'statut') {
      cibles = cibles.filter((id) => !(unite(etat, id).statuts[a.effet.statut] > 0));
    }
    if (cibles.length === 0) continue;
    ciblesParAction[a.id] = cibles;
    options[a.id] = acteur.ia?.[a.id] ?? 1;
  }

  const ids = Object.keys(options);
  // Plus personne à viser (tous envolés…) : on passe son tour.
  if (ids.length === 0) return { acteurId, actionId: null };
  const actionId = choisirPondere(hasard, options);
  const action = etat.actions[actionId];
  const cibles = ciblesParAction[actionId];

  let cibleId;
  if (action.cible === 'tous_ennemis' || action.cible === 'soi') {
    cibleId = cibles[0];
  } else if (action.effet.type === 'statut' && action.effet.statut === 'lenteur') {
    // Ralentir la cible la plus rapide.
    cibleId = [...cibles].sort((a, b) => unite(etat, b).stats.vitesse - unite(etat, a).stats.vitesse)[0];
  } else if (action.effet.type === 'degats') {
    // On achève parfois une cible vraiment affaiblie (moins de 35 % de ses PV) ;
    // sinon on vise au hasard, pour que toute l'équipe soit menacée.
    // (Avant, on visait souvent la cible qui avait le moins de PV : toujours la même.)
    const affaiblies = cibles.filter((id) => {
      const u = unite(etat, id);
      return u.pv / u.stats.pv < 0.35;
    });
    cibleId = affaiblies.length && hasard() < 0.35 ? choisir(hasard, affaiblies) : choisir(hasard, cibles);
  } else {
    cibleId = choisir(hasard, cibles);
  }
  return { acteurId, actionId, cibleId };
}
