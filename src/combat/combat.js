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
 *     { type: 'degats', base: 'atk' | 'mag', puissance, element? }
 *   | { type: 'statut', statut: 'hate' | 'lenteur' | 'defense', duree }
 * }
 *
 * Format d'un combattant :
 * { id, nom, stats: { pv, pm, atk, mag, def, res, vit }, actions: [ids], faiblesses?: [elements], ia?: { idAction: poids } }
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

export const BONUS_FAIBLESSE = 1.5;
export const REDUCTION_DEFENSE = 0.5;

function creerUnite(def, camp, ordre, { id, nom }) {
  return {
    id,
    modele: def.id,
    nom,
    camp,
    ordre,
    stats: { ...def.stats },
    pvMax: def.stats.pv,
    pmMax: def.stats.pm ?? 0,
    pv: def.stats.pv,
    pm: def.stats.pm ?? 0,
    actions: [...def.actions],
    faiblesses: [...(def.faiblesses ?? [])],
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
      return camp(etat, acteur.camp).filter(estVivant).map((u) => u.id);
    case 'ennemi':
    case 'tous_ennemis':
      return camp(etat, campAdverse(acteur.camp)).filter(estVivant).map((u) => u.id);
    default:
      throw new Error(`Type de cible inconnu : ${action.cible}`);
  }
}

/** Calcule les dégâts d'une action sur une cible (sans les appliquer). */
export function calculerDegats(acteur, cible, effet, hasard) {
  const physique = effet.base !== 'mag';
  const attaque = physique ? acteur.stats.atk : acteur.stats.mag;
  const resistance = physique ? cible.stats.def : cible.stats.res;
  let degats = attaque * effet.puissance - resistance * 0.5;
  degats *= 0.9 + hasard() * 0.2;
  const faiblesse = Boolean(effet.element && cible.faiblesses.includes(effet.element));
  if (faiblesse) degats *= BONUS_FAIBLESSE;
  if (cible.statuts.defense > 0) degats *= REDUCTION_DEFENSE;
  return { montant: Math.max(1, Math.round(degats)), faiblesse };
}

function verifierIssue(etat) {
  if (camp(etat, 'ennemis').every((u) => !estVivant(u))) etat.issue = 'victoire';
  else if (camp(etat, 'heros').every((u) => !estVivant(u))) etat.issue = 'defaite';
  return etat.issue;
}

/**
 * Exécute l'action de l'unité active et renvoie la liste des événements
 * (pour que l'affichage les anime) :
 *  { type: 'action', acteur, action, cibles }
 *  { type: 'degats', cible, montant, faiblesse }
 *  { type: 'ko', cible }
 *  { type: 'statut', cible, statut, duree }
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

  for (const idCible of cibles) {
    const cible = unite(etat, idCible);
    if (effet.type === 'degats') {
      const { montant, faiblesse } = calculerDegats(acteur, cible, effet, etat.hasard);
      cible.pv = Math.max(0, cible.pv - montant);
      evenements.push({ type: 'degats', cible: cible.id, montant, faiblesse });
      if (!estVivant(cible)) {
        cible.statuts = { hate: 0, lenteur: 0, defense: 0 };
        evenements.push({ type: 'ko', cible: cible.id });
      }
    } else if (effet.type === 'statut') {
      if (effet.statut in MULTIPLICATEURS_VITESSE) {
        appliquerStatutVitesse(cible, effet.statut, effet.duree);
      } else {
        cible.statuts[effet.statut] = effet.duree ?? 1;
      }
      evenements.push({ type: 'statut', cible: cible.id, statut: effet.statut, duree: effet.duree });
    } else {
      throw new Error(`Effet inconnu : ${effet.type}`);
    }
  }

  replacerApresAction(acteur, action.rang ?? 1);
  etat.actifId = null;
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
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
  if (ids.length === 0) throw new Error(`${acteur.nom} n'a aucune action possible`);
  const actionId = choisirPondere(hasard, options);
  const action = etat.actions[actionId];
  const cibles = ciblesParAction[actionId];

  let cibleId;
  if (action.cible === 'tous_ennemis' || action.cible === 'soi') {
    cibleId = cibles[0];
  } else if (action.effet.type === 'statut' && action.effet.statut === 'lenteur') {
    // Ralentir la cible la plus rapide.
    cibleId = [...cibles].sort((a, b) => unite(etat, b).stats.vit - unite(etat, a).stats.vit)[0];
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
