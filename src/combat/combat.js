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
 *   cout: PM dépensés, coutParNiveau?: PM en plus à chaque niveau de l'esprit invoqué après le premier, un nombre ou des
 *     paliers [{ jusquAu?: niveau, gain }] (voir coutAction),
 *   coutTotal?: true : coûte tous les PM du lanceur, qui doit avoir sa jauge pleine (Cancer),
 *   saufSoi?: true : « allie » sans le lanceur lui-même,
 *   rang: multiplicateur d'attente après l'action (1 = normal),
 *   effet:
 *     { type: 'degats', base: 'force' | 'magie', puissance, element?, couleur?, coups?, part? }
 *        statut: { statut, duree } : altération tentée sur chaque cible touchée et encore debout (Filet violet)
 *        brise : true pour une attaque qui casse la protection de la cible (Poing d'acier du dragon) : le coup porte en entier, et
 *        `statut` ne s'applique pas ; sans protection à casser, c'est `statut` qui s'applique
 *        critique : false pour une attaque qui ne fait jamais de coup critique (Enfer de la protubérance)
 *        coups : autant de petits coups, chacun sur une cible au hasard parmi celles de l'action ; part : part des dégâts par coup
 *        (statut.certain : true = ne peut pas rater, sauf sur une cible immunisée)
 *   | { type: 'statut', statut: 'hate' | 'lenteur' | 'defense', duree }
 *        duree : nombre de passages du sablier (voir frise.js), pour les alliés comme pour les ennemis. Seuls « defense »
 *        (jusqu'au prochain tour), « horloge » et « sonne » se comptent en tours de celui qui les porte
 *   | { type: 'envol', puis: <effet joué au retour> }   l'acteur s'envole (on ne peut plus le viser)
 *        et agit au début de son tour suivant : puis = { type: 'degats', … } ou { type: 'soin', puissance, multiplicateur?, bonusSoi? }
 *        passages : l'effet se joue à autant de tours de suite ; il ne se pose qu'au dernier (Poisson volant : 2)
 *   | { type: 'charge', puis: <effet> }                 l'acteur se concentre (il reste visible) et lâche
 *        l'effet au début de son tour suivant ; puis.eclaboussure (0 à 1) : part des dégâts reçue aussi
 *        par les autres membres du camp visé (Enfer de la protubérance de Bora)
 *   | { type: 'soin', puissance, multiplicateur?, bonusSoi? }  soin = puissance + magie × multiplicateur (× bonusSoi sur soi)
 *        partPv, partPm (0 à 1) : à la place, cette part des PV (et des PM) max de la cible
 *   | { type: 'analyse' }                           révèle les PV, PM, faiblesses et résistances de la cible jusqu'à la fin du combat
 *   | { type: 'hasard', tirages: [{ nom, poids, effet }] }  un seul effet, tiré au sort, pour toutes les cibles (Lyra)
 *   | { type: 'renfort', unite: id, duree }              un esprit vient se battre `duree` de ses propres tours (voir dureeRenfort), avec ses PV
 *        et ses attaques (définitions : `renforts` de creerCombat) ; un seul esprit des `renforts` (clés d'or) à la fois
 *        Reparti ou tombé, un esprit des `renforts` ne peut être rappelé qu'après 3 tours de l'invocateur (TOURS_REPOS)
 *   | { type: 'garde', genre? }                      un esprit prend tous les coups à la place de ses alliés de ce genre (Meuh love :
 *        'feminin'), ou de son seul invocateur sans `genre`, jusqu'à son propre prochain tour (impossible à son dernier tour, ou s'il
 *        n'y a personne à protéger)
 *   | { type: 'graine', multiplicateur }             plante une graine sur la cible jusqu'à la fin du combat : à la fin de chacun de
 *        ses tours elle perd magie du lanceur × multiplicateur, et le lanceur regagne autant de PV (une seule graine par cible)
 *   Options d'un effet de dégâts : bonusContre: { idModele: multiplicateur } (Fouet contre Happy).
 *   Options d'une action : atteintEnVol (peut viser une unité envolée, qui retombe),
 *   rejoue : true = le lanceur rejoue aussitôt, mais cette action est bloquée pendant ce tour en plus (Dash de Jet),
 *   uneFoisParTour : true = un ennemi en furie, qui joue deux fois, ne peut pas l'enchaîner dans le même tour (Marteler),
 *   invocation ({ id… } de l'esprit invoqué, pour l'affichage). S'il est dans les `renforts` de creerCombat,
 *   l'action utilise ses statistiques à lui, pas celles de l'invocateur (Aquarius a son propre niveau).
 * }
 *
 * Cibles : 'ennemi' | 'tous_ennemis' | 'allie' | 'tous_allies' | 'soi'
 *   | 'tous' (tout le monde, alliés et lanceur compris : Aquarius n'est pas contrôlable).
 *
 * Statuts particuliers (en plus de hâte, lenteur, défense) :
 *   plue     +25 de résistance à tous les éléments 
 *   attaque  +15 % de force, donc sur les coups physiques seulement
 *   chant_attaque  +15 % de force et de magie ; chant_defense  +50 % de défense et d'esprit ; chant_esquive  +15 points d'esquive
 *            (musiques de Lyra)
 *   horloge  enfermé dans l'horloge (Horologium) : ne joue pas, ne peut être ni blessé ni soigné,
 *            et récupère 20 % de ses PV max à chacun de ses tours sautés (`duree` tours)
 *   levitation  +50 de résistance à la terre
 *   celerite  vitesse × 1,4 et +15 points d'esquive, qui peut alors monter à 40 %
 *   silence  ne peut plus faire que son attaque de base ou se défendre ;
 *            une attaque déjà en préparation part quand même
 *   sonne    passe son prochain tour, et perd l'attaque qu'elle chargeait
 *   malade   mal des transports (Natsu sur un bateau) : ne joue pas, et on ne peut pas le viser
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
 *   bonusMagie?: { element: n }         dégâts magiques de cet élément, en % de plus (Bracelet de feu)
 *   esquive?: n                         points d'esquive en plus, sans dépasser le maximum (Foulard des courants d'air)
 *   bonusActions?: { idAction: n }      dégâts de cette action, en % de plus (Foulard d'aviateur)
 *   coutsActions?: { idAction: n }      coût de cette action, en % : -25 = un quart de PM en moins (Foulard léger)
 *   protection?: part des dégâts arrêtée (0.5 : la moitié) par un bouclier, jusqu'à ce qu'une attaque « brise » le casse
 *        1 : la garde arrête tout, même les sorts et les statuts qui vont avec un coup
 *   gardeRevient?: n                    une protection brisée revient à la fin du n-ième tour de celui qui la porte
 *   immunites?: ['sonne', …]            altérations qui ne prennent jamais sur lui
 *   ia?: { idAction: poids }, xp?,
 *   tetu?: true : il ne retient pas qu'une cible résiste à un élément, et continue de l'attaquer avec (Balkan : la Lévitation sert
 *        donc à chaque coup). Une cible qui ne craint rien du tout (100 et plus) est quand même évitée
 *   genre?: 'feminin'                    qui un esprit protège avec Meuh love
 *   accelerationSeul?: vitesse gagnée, une seule fois, quand tous ses alliés sont tombés (Bora au port)
 *   furieSeul?: true : il entre en furie (deux actions par tour, jusqu'à la fin) quand tous ses alliés sont tombés
 *   appel?: { action, part } : dès qu'il lui reste moins de cette part de PV, il fait cette action (un `renfort`) chaque fois qu'elle
 *        est possible, et jamais avant }
 */
import {
  accelerer,
  appliquerStatutVitesse,
  avancerJusquAuProchain,
  creerSablier,
  debuterTourUnite,
  estEnrage,
  doitPartir,
  estVivant,
  limiterVitesses,
  MULTIPLICATEURS_VITESSE,
  predireOrdre,
  replacerApresAction,
  SABLIER,
  STATUTS_SABLIER,
  delai,
} from './frise.js';
import { choisir, choisirPondere } from './hasard.js';

export const ESQUIVE_MAX = 0.3;
/** Célérité : chances d'esquive en plus, et le plafond qui va avec. */
export const BONUS_ESQUIVE_CELERITE = 0.15;
export const ESQUIVE_MAX_CELERITE = 0.4;
export const REDUCTION_DEFENSE = 0.5;
export const BONUS_CRITIQUE = 1.5;
/** L'esprit (défense magique) n'arrête jamais plus que cette part d'un sort : sinon les sorts de glace ne font plus que 2 à Lucy. */
export const ESPRIT_ARRETE_MAX = 0.5;

/** Éléments du jeu. */
export const ELEMENTS = ['feu', 'glace', 'foudre', 'terre', 'eau'];
/** Bonus de résistance à tous les éléments donné par Plue. */
export const BONUS_PLUE = 25;
/** Lévitation : résistance à la terre en plus. */
export const BONUS_LEVITATION = 50;
/** Cri de guerre : part de force en plus. */
export const BONUS_ATTAQUE = 0.15;
/** Musiques de Lyra : part de force et de magie en plus, part de défense et d'esprit en plus, chances d'esquive en plus. */
export const BONUS_CHANT_ATTAQUE = 0.15;
export const BONUS_CHANT_DEFENSE = 0.5;
export const BONUS_CHANT_ESQUIVE = 0.15;
/** Un esprit venu se battre reste un tour de plus tous les 10 niveaux de son invocateur. */
export const NIVEAUX_PAR_TOUR = 10;
/** Tours que l'invocateur joue sans un esprit de clé d'or, une fois celui-ci reparti, avant de pouvoir le rappeler. */
export const TOURS_REPOS = 3;
/** Part des PV max récupérée à chaque tour passé dans l'horloge. */
export const SOIN_HORLOGE = 0.2;
/** Part des PM max récupérée à chaque tour passé dans l'horloge. À garder : jamais plus que ce que l'invocation coûte. */
export const PM_HORLOGE = 0.1;
/**
 * « La douleur recharge la magie » : un héros touché regagne ce quart de la part de vie perdue, en part de ses PM max
 * (perdre 20 % de ses PV max rend 5 % de ses PM max).
 */
export const PM_PAR_PART_PERDUE = 0.25;

/** PM rendus à un héros qui vient de perdre `perdus` PV : au moins 1 par coup, sans dépasser sa jauge. */
export function pmDuCoup(heros, perdus) {
  if (perdus <= 0) return 0;
  const gain = Math.round(heros.pmMax * (perdus / heros.pvMax) * PM_PAR_PART_PERDUE);
  return Math.min(heros.pmMax - heros.pm, Math.max(1, gain));
}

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
 * on esquive plus souvent (au plus 30 %, 40 % avec la célérité).
 */
export function chanceEsquive(attaquant, cible) {
  const celerite = cible.statuts?.celerite > 0;
  const chant = cible.statuts?.chant_esquive > 0;
  const bonus = (celerite ? BONUS_ESQUIVE_CELERITE : 0) + (chant ? BONUS_CHANT_ESQUIVE : 0) + (cible.esquive ?? 0) / 100;
  const p = 0.03 + (cible.stats.vitesse - attaquant.stats.vitesse) * 0.01 + cible.stats.chance * 0.002 + bonus;
  return Math.min(celerite ? ESQUIVE_MAX_CELERITE : ESQUIVE_MAX, Math.max(0, p));
}

/** Résistance d'une unité à un élément (0 si aucun élément). */
export function resistance(unite, element) {
  if (!element) return 0;
  const levitation = element === 'terre' && unite.statuts.levitation > 0 ? BONUS_LEVITATION : 0;
  return (unite.resistances[element] ?? 0) + (unite.statuts.plue > 0 ? BONUS_PLUE : 0) + levitation;
}

/**
 * Effets en cours sur une unité, pour l'affichage : [{ statut, valeur?, sabliers?, tours? }].
 *   valeur : multiplicateur de vitesse (hâte, lenteur), part des dégâts en moins (défense), points de résistance (plue, lévitation),
 *            part de force en plus (attaque), bonus des musiques (chant_*)
 *   sabliers : passages du sablier avant la fin (STATUTS_SABLIER)
 *   tours  : pour les autres, tours de l'unité avant la fin (1 = s'arrête au début de son prochain tour) ;
 *            absent quand l'effet dure tout le combat (malade)
 */
export function effetsActifs(unite) {
  if (!estVivant(unite)) return [];
  const valeurs = {
    ...MULTIPLICATEURS_VITESSE,
    defense: 1 - REDUCTION_DEFENSE,
    plue: BONUS_PLUE,
    levitation: BONUS_LEVITATION,
    attaque: BONUS_ATTAQUE,
    chant_attaque: BONUS_CHANT_ATTAQUE,
    chant_defense: BONUS_CHANT_DEFENSE,
    chant_esquive: BONUS_CHANT_ESQUIVE,
  };
  return Object.entries(unite.statuts)
    .filter(([, tours]) => tours > 0)
    .map(([statut, reste]) => ({
      statut,
      ...(statut in valeurs ? { valeur: valeurs[statut] } : {}),
      ...(statut === 'malade' ? {} : STATUTS_SABLIER.includes(statut) ? { sabliers: reste } : { tours: reste }),
    }));
}

/** Une unité qu'on peut viser : vivante, pas envolée, pas clouée par le mal des transports. */
export function estCiblable(unite) {
  return estVivant(unite) && !unite.envol && !(unite.statuts.malade > 0);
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
    niveau: def.niveau ?? 1,
    stats: normaliserStats(def.stats),
    pvMax: def.stats.pv,
    pmMax: def.stats.pm ?? 0,
    // Un héros peut entrer en combat blessé (pv/pm actuels donnés par sa progression).
    pv: def.pv ?? def.stats.pv,
    pm: def.pm ?? def.stats.pm ?? 0,
    actions: [...def.actions],
    // Anciennes données : « faiblesses: ['feu'] » vaut une résistance de -50.
    resistances: { ...Object.fromEntries((def.faiblesses ?? []).map((e) => [e, -50])), ...(def.resistances ?? {}) },
    bonusMagie: { ...(def.bonusMagie ?? {}) },
    esquive: def.esquive ?? 0,
    bonusActions: { ...(def.bonusActions ?? {}) },
    coutsActions: { ...(def.coutsActions ?? {}) },
    protection: def.protection ?? 0,
    gardeRevient: def.gardeRevient ?? null,
    gardeBrisee: null, // { protection, tours } : sa garde vient d'être brisée, elle reviendra
    immunites: [...(def.immunites ?? [])],
    analyse: false, // vrai une fois scanné : l'interface montre ses PV, PM, faiblesses et résistances
    envol: null,
    charge: null,
    genre: def.genre ?? null,
    garde: null, // ids des unités dont il prend les coups (effet 'garde')
    // Plongé dans un livre, il ne joue qu'un tour sur deux. Ce que sera son prochain tour : 'joue' ou 'lit' (null : il ne lit pas).
    lecture: def.lecture ? 'joue' : null,
    ia: def.ia ? { ...def.ia } : null,
    // IA quand il reste moins de la moitié des PV (Bora devient plus dangereux).
    iaAffaibli: def.iaAffaibli ? { ...def.iaAffaibli } : null,
    accelerationSeul: def.accelerationSeul ?? null,
    furieSeul: def.furieSeul ?? false,
    appel: def.appel ?? null,
    // Part des PV sous laquelle il fait deux actions par tour (0.3 : sous 30 %).
    doubleAction: def.doubleAction ?? null,
    attaquesVariees: def.attaquesVariees ?? false,
    tetu: def.tetu ?? false,
    rejoue: false, // vrai entre sa première et sa deuxième action du même tour
    bloquee: null, // action interdite pendant un tour gagné avec elle (`rejoue` d'une action)
    repos: {}, // { idEsprit: tours } : esprits de clé d'or repartis, à attendre avant de les rappeler
    graine: null, // { source, montant } : graine plantée sur lui (effet 'graine')
    premiereDifferee: false, // vrai si la première était un atterrissage ou la fin d'une charge
    // Menus de commandes du héros (« Magie », « Invocation »…) et attaque de base.
    menus: def.menus ?? null,
    attaque: def.attaque ?? null,
    statuts: { hate: 0, lenteur: 0, defense: 0, plue: 0, levitation: 0, attaque: 0, chant_attaque: 0, chant_defense: 0, chant_esquive: 0, celerite: 0, silence: 0, sonne: 0, horloge: 0, malade: 0, ...(def.statuts ?? {}) },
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
 * @param {{ heros: object[], ennemis: object[], actions: Record<string, object>, hasard: () => number, meteo?: object }} options
 *   meteo : { nom, resume, elements: { feu: 0.75 } } multiplie les dégâts de ces éléments, pour les deux camps (blizzard)
 *   renforts : { id: définition } des esprits que les actions peuvent appeler, avec leurs statistiques du moment
 *     (voir src/progression/esprits.js)
 *   arrivee : { avec: id de renfort, heros: définition } un héros qui rejoint le combat en même temps que ce renfort, la première fois
 */
export function creerCombat({ heros, ennemis, actions, hasard, meteo = null, renforts = {}, arrivee = null }) {
  if (!hasard) throw new Error('creerCombat : un générateur « hasard » est obligatoire');
  const idsHeros = identifiants(heros);
  const idsEnnemis = identifiants(ennemis);
  const unites = [
    ...heros.map((d, i) => creerUnite(d, 'heros', i, idsHeros[i])),
    ...ennemis.map((d, i) => creerUnite(d, 'ennemis', heros.length + i, idsEnnemis[i])),
  ];
  // Un héros malade ne joue pas : sa vitesse ne compte ni pour la limite, ni pour le rythme du sablier.
  const joueurs = unites.filter((u) => !(u.statuts.malade > 0));
  limiterVitesses(unites, joueurs.length ? joueurs : unites);
  const sablier = creerSablier(joueurs.length ? joueurs : unites);
  for (const u of unites) {
    for (const a of u.actions) {
      if (!actions[a]) throw new Error(`Action inconnue « ${a} » pour ${u.nom}`);
    }
    // Premier passage : chacun part avec un délai complet, légèrement décalé au hasard
    // pour que deux combats ne se ressemblent pas tout à fait.
    u.attente = delai(u) * (0.85 + hasard() * 0.3);
  }
  // Clé d'Horologium équipée : une fois par combat, l'horloge sauve un héros d'un coup fatal.
  const gardien = unites.find((u, i) => u.camp === 'heros' && heros[i].horlogeAuto);
  return {
    unites,
    sablier,
    passages: [], // passages du sablier juste avant le tour en cours (pour l'affichage), voir debuterTour
    actions,
    hasard,
    meteo,
    renforts,
    arrivee,
    gardien: gardien ? { proprietaire: gardien.id, disponible: true } : null,
    // Ce que chaque camp a appris pendant le combat : les éléments auxquels une cible résiste
    // (les ennemis ne savent pas que Natsu ne craint pas le feu… avant d'avoir essayé).
    connaissances: { heros: {}, ennemis: {} },
    apparus: [], // ids des esprits apparus pendant ce combat (ils gagnent de l'expérience)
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

/**
 * Démarre le tour suivant et renvoie l'unité qui doit jouer. Si le sablier est passé entre-temps, `etat.passages`
 * donne, pour chaque passage, ce que chacun a perdu : [[{ cible, statut, reste }]].
 */
export function debuterTour(etat) {
  if (etat.issue) return null;
  etat.passages = [];
  // Deuxième action du même tour : personne ne s'intercale, et ses effets ne perdent pas un tour de plus.
  const encore = etat.unites.find((x) => x.rejoue && estVivant(x));
  if (encore) {
    etat.actifId = encore.id;
    etat.tour += 1;
    return encore;
  }
  const u = avancerJusquAuProchain(etat.unites, etat.sablier, (pertes) => etat.passages.push(pertes));
  if (!u) return null;
  debuterTourUnite(u);
  u.garde = null;
  etat.actifId = u.id;
  etat.tour += 1;
  return u;
}

export function uniteActive(etat) {
  return etat.actifId ? unite(etat, etat.actifId) : null;
}

/** Identifiant de l'esprit que cette action invoque (ou undefined). */
function espritDe(action) {
  return action.effet.type === 'renfort' ? action.effet.unite : action.invocation?.id;
}

/** PM en plus pour un esprit de ce niveau. Avec des paliers, chaque niveau gagné ajoute le `gain` du palier où il se trouve. */
function surcoutNiveau(parNiveau, niveau) {
  if (!Array.isArray(parNiveau)) return (parNiveau ?? 0) * (niveau - 1);
  let total = 0;
  for (let n = 2; n <= niveau; n++) total += parNiveau.find((p) => n <= (p.jusquAu ?? Infinity))?.gain ?? 0;
  return Math.floor(total);
}

/**
 * PM que coûte une action. Invoquer un esprit coûte plus cher à chaque niveau qu'il gagne (`coutParNiveau`).
 * `esprits` : { id: { niveau } }, les `renforts` du combat ou les esprits de la partie.
 * `pmMax` : ceux du lanceur, pour une action qui les coûte tous (`coutTotal`).
 * `variation` : en %, ce que l'équipement du lanceur change au coût (-25 : un quart en moins).
 */
export function coutAction(action, esprits = {}, pmMax = 0, variation = 0) {
  if (action.coutTotal) return pmMax;
  const niveau = esprits[espritDe(action)]?.niveau ?? 1;
  return Math.round(((action.cout ?? 0) + surcoutNiveau(action.coutParNiveau, niveau)) * (1 + variation / 100));
}

/** Liste des actions d'une unité, avec leur coût du moment et l'indication « utilisable » (assez de PM). */
export function actionsDisponibles(etat, id) {
  const u = unite(etat, id);
  return u.actions.map((idAction) => {
    const def = etat.actions[idAction];
    const epuisee = horlogeEpuisee(etat, u, def.effet);
    const cout = coutAction(def, etat.renforts, u.pmMax, u.coutsActions[idAction]);
    const bloquee = actionBloquee(u, idAction);
    const present = espritEnPlace(etat, u, def);
    const toursRepos = u.repos[espritDe(def)] ?? 0;
    const enRepos = toursRepos > 0;
    const utilisable = !epuisee && !bloquee && u.pm >= cout && !present && !enRepos && !gardeImpossible(etat, u, def.effet);
    return { id: idAction, ...def, cout, epuisee, bloquee, espritEnPlace: present?.nom ?? null, enRepos, toursRepos, utilisable };
  });
}

/** L'attaque de base d'une unité : celle de ses données, sinon « attaque », sinon la première de sa liste. */
export function attaqueDeBase(u) {
  return u.attaque ?? (u.actions.includes('attaque') ? 'attaque' : u.actions[0]);
}

/** Action interdite pour l'instant : elle vient de le faire rejouer, ou il est réduit au silence. */
function actionBloquee(u, idAction) {
  return u.bloquee === idAction || (u.statuts.silence > 0 && idAction !== attaqueDeBase(u) && idAction !== 'defense');
}

/** Après avoir sauvé quelqu'un d'un coup fatal, l'esprit de l'horloge ne revient plus de tout le combat. */
function horlogeEpuisee(etat, u, effet) {
  return effet.type === 'statut' && effet.statut === 'horloge' && etat.gardien?.proprietaire === u.id && !etat.gardien.disponible;
}

/**
 * L'esprit de clé d'or déjà sur le terrain, qui empêche d'en invoquer un autre (ou null). Un seul à la fois, même pour ceux qui
 * ne font que passer (Aquarius). Les esprits des clés d'argent ne sont pas dans les `renforts` : ils viennent toujours.
 */
function espritEnPlace(etat, acteur, action) {
  if (!etat.renforts[espritDe(action)]) return null;
  return etat.unites.find((u) => u.invocateur && u.camp === acteur.camp && estVivant(u)) ?? null;
}

/** L'esprit de clé d'or vient de repartir : son invocateur doit d'abord jouer TOURS_REPOS tours sans lui. */
function espritEnRepos(u, action) {
  return u.repos[espritDe(action)] > 0;
}

/** Un esprit de clé d'or venu se battre quitte le terrain (dernier tour ou K.O.) : il se repose TOURS_REPOS tours de son invocateur. */
function mettreAuRepos(etat, esprit) {
  const invocateur = invocateurDe(etat, esprit);
  if (invocateur) invocateur.repos[esprit.modele] = TOURS_REPOS;
}

/** L'unité que cet esprit protégerait : son invocateur, s'il est debout. */
function invocateurDe(etat, u) {
  return etat.unites.find((x) => u.invocateur && x.camp === u.camp && x.modele === u.invocateur && !x.invocateur && estVivant(x));
}

/** À son dernier tour, il repart aussitôt : il ne protégerait personne. */
function gardeImpossible(etat, u, effet) {
  return effet.type === 'garde' && (u.toursRestants === 0 || !protegesPar(etat, u, effet).length);
}

/** Les unités dont cet esprit prendrait les coups. */
function protegesPar(etat, u, effet) {
  if (!effet.genre) return [invocateurDe(etat, u)].filter(Boolean);
  return camp(etat, u.camp).filter((x) => x !== u && x.genre === effet.genre && estVivant(x));
}

/** Celui qui prend les dégâts à la place de cette unité (ou null). */
export function gardienDe(etat, u) {
  return etat.unites.find((g) => g.garde?.includes(u.id) && estVivant(g)) ?? null;
}

/** Tours d'un esprit sur le terrain : ceux de l'action, plus un tous les 10 niveaux de l'invocateur. */
export function dureeRenfort(effet, niveauInvocateur) {
  return effet.duree + Math.floor(niveauInvocateur / NIVEAUX_PAR_TOUR);
}

/** Un esprit entre sur le terrain, dans le camp de l'invocateur. Il joue bientôt, sans hasard : la frise le montre. */
function appelerRenfort(etat, acteur, effet) {
  const def = etat.renforts[effet.unite];
  if (!def) throw new Error(`Renfort inconnu : ${effet.unite}`);
  // Un identifiant neuf à chaque appel : l'exemplaire précédent reste dans la liste, hors combat.
  const numero = etat.unites.filter((u) => u.modele === def.id).length + 1;
  const u = creerUnite(def, acteur.camp, etat.unites.length, { id: `${def.id}_${numero}`, nom: def.nom });
  u.invocateur = acteur.modele;
  u.plafondVitesse = acteur.plafondVitesse;
  u.toursRestants = dureeRenfort(effet, acteur.niveau);
  u.attente = delai(u) * 0.5;
  etat.unites.push(u);
  return u;
}

/** Un héros resté en arrière arrive en plein combat. Comme un esprit, il joue bientôt et sans hasard. */
function rejoindre(etat, def) {
  const u = creerUnite(def, 'heros', etat.unites.length, { id: def.id, nom: def.nom });
  u.plafondVitesse = etat.unites[0].plafondVitesse;
  u.attente = delai(u) * 0.5;
  etat.unites.push(u);
  return u;
}

/** Il est enragé et n'a pas encore fait sa deuxième action de ce tour. */
function deuxiemeActionPossible(u) {
  return !u.rejoue && estEnrage(u);
}

function enAttente(u) {
  return Boolean(u.envol || u.charge);
}

/** Fin du tour d'une unité : un esprit dont c'était le dernier tour s'en va. */
function finDeTour(etat, acteur, evenements) {
  // Une action qui fait rejouer : le tour n'est pas fini, mais elle ne peut pas resservir tout de suite.
  const idAction = evenements[0].type === 'action' ? evenements[0].action : null;
  if (etat.actions[idAction]?.rejoue && !acteur.rejoue && estVivant(acteur) && camp(etat, campAdverse(acteur.camp)).some(estVivant)) {
    acteur.rejoue = true;
    acteur.bloquee = idAction;
    evenements.push({ type: 'rejoue', cible: acteur.id });
    etat.actifId = null;
    return;
  }
  const aAgi = !['passe', 'tour_horloge', 'malade', 'tour_sonne', 'tour_lecture'].includes(evenements[0].type);
  if (aAgi && deuxiemeActionPossible(acteur) && !enAttente(acteur) && camp(etat, campAdverse(acteur.camp)).some(estVivant)) {
    acteur.rejoue = true;
    if (etat.actions[idAction]?.uneFoisParTour) acteur.bloquee = idAction;
    acteur.premiereDifferee = ['atterrissage', 'declenchement'].includes(evenements[0].type);
    evenements.push({ type: 'rejoue', cible: acteur.id });
    etat.actifId = null;
    return;
  }
  acteur.rejoue = false;
  acteur.bloquee = null;
  // Il vient de jouer : au prochain tour, il lit.
  if (acteur.lecture && (aAgi || evenements[0].type === 'passe')) acteur.lecture = 'lit';
  if (acteur.gardeBrisee && estVivant(acteur) && --acteur.gardeBrisee.tours <= 0) {
    acteur.protection = acteur.gardeBrisee.protection;
    acteur.gardeBrisee = null;
    evenements.push({ type: 'garde_reprise', cible: acteur.id });
  }
  for (const id of Object.keys(acteur.repos)) acteur.repos[id] = Math.max(0, acteur.repos[id] - 1);
  // Un esprit de clé d'or qui ne fait que passer (Aquarius) est déjà reparti : son repos commence maintenant.
  const passage = idAction && etat.actions[idAction].invocation?.id;
  if (etat.renforts[passage]) acteur.repos[passage] = TOURS_REPOS;
  if (acteur.graine && estVivant(acteur)) nourrirGraine(etat, acteur, evenements);
  if (doitPartir(acteur)) {
    acteur.pv = 0;
    acteur.parti = true;
    mettreAuRepos(etat, acteur);
    viderStatuts(acteur);
    evenements.push({ type: 'depart', cible: acteur.id });
  }
  etat.actifId = null;
}

/** La graine plantée sur cette unité lui prend un peu de PV, et les rend à celui qui l'a plantée. */
function nourrirGraine(etat, u, evenements) {
  const suite = [];
  const source = unite(etat, u.graine.source);
  const pris = Math.min(u.pv, u.graine.montant);
  infliger(etat, u, u.graine.montant, {}, suite);
  if (source && estVivant(source) && !(source.statuts.horloge > 0)) {
    const montant = Math.min(source.pvMax - source.pv, pris);
    source.pv += montant;
    if (montant > 0) suite.push({ type: 'soin', cible: source.id, montant });
  }
  if (!estVivant(u)) accelererDernier(etat, suite);
  // `graine` : l'affichage les montre à part, une fois l'action du tour terminée.
  evenements.push(...suite.map((e) => ({ ...e, graine: true })));
}

/** Identifiants des cibles valides pour une action. */
export function ciblesPossibles(etat, acteurId, idAction) {
  const acteur = unite(etat, acteurId);
  const action = etat.actions[idAction];
  switch (action.cible) {
    case 'soi':
      return [acteur.id];
    case 'allie':
    case 'tous_allies':
      return camp(etat, acteur.camp)
        .filter((u) => (u.id === acteur.id ? !action.saufSoi : estCiblable(u)))
        .map((u) => u.id);
    case 'tous':
      return etat.unites.filter((u) => u.id === acteur.id || estCiblable(u)).map((u) => u.id);
    case 'ennemi':
    case 'tous_ennemis':
      // On ne peut pas viser quelqu'un qui s'est envolé (sauf avec une attaque qui atteint en vol).
      return camp(etat, campAdverse(acteur.camp))
        .filter((u) => !aLAbri(u))
        .filter((u) => estCiblable(u) || (action.atteintEnVol && estVivant(u) && u.envol))
        // Inutile de scanner deux fois le même ennemi.
        .filter((u) => action.effet.type !== 'analyse' || !u.analyse)
        // Une seule graine par ennemi.
        .filter((u) => action.effet.type !== 'graine' || !u.graine)
        .map((u) => u.id);
    default:
      throw new Error(`Type de cible inconnu : ${action.cible}`);
  }
}

/** Force, magie, défense ou esprit d'une unité, avec les effets en cours. */
function statDuMoment(u, stat) {
  const s = u.statuts ?? {};
  let bonus = 1;
  if (stat === 'force' && s.attaque > 0) bonus += BONUS_ATTAQUE;
  if (['force', 'magie'].includes(stat) && s.chant_attaque > 0) bonus += BONUS_CHANT_ATTAQUE;
  if (['defense', 'esprit'].includes(stat) && s.chant_defense > 0) bonus += BONUS_CHANT_DEFENSE;
  return u.stats[stat] * bonus;
}

/** Calcule les dégâts d'une action sur une cible (sans les appliquer). */
export function estMagique(effet) {
  return effet.base === 'magie' || effet.base === 'mag';
}

export function calculerDegats(acteur, cible, effet, hasard, meteo = null) {
  const magique = estMagique(effet);
  const attaque = statDuMoment(acteur, magique ? 'magie' : 'force');
  const protection = statDuMoment(cible, magique ? 'esprit' : 'defense');
  const bonus = effet.bonusContre?.[cible.modele] ?? 1;
  const brut = attaque * effet.puissance * bonus;
  let degats = brut - protection * 0.5;
  if (magique) degats = Math.max(degats, brut * (1 - ESPRIT_ARRETE_MAX));
  degats *= effet.part ?? 1;
  if (magique) degats *= 1 + (acteur.bonusMagie?.[effet.element] ?? 0) / 100;
  degats *= meteo?.elements?.[effet.element] ?? 1;
  degats *= 0.9 + hasard() * 0.2;
  // Le hasard est tiré dans tous les cas : les deux joueurs restent au même point.
  const critique = hasard() < chanceCritique(acteur.stats.chance) && effet.critique !== false;
  if (critique) degats *= BONUS_CRITIQUE;
  if (cible.statuts.defense > 0) degats *= REDUCTION_DEFENSE;
  degats *= 1 - (cible.protection ?? 0);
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

/**
 * Montant d'un soin : puissance + magie × multiplicateur (1 par défaut).
 * Se soigner soi-même peut valoir plus (`bonusSoi`). Avec `partPv` : cette part des PV max de la cible.
 */
export function calculerSoin(acteur, cible, effet) {
  if (effet.partPv) return Math.round(cible.pvMax * effet.partPv);
  let soin = (effet.puissance ?? 0) + statDuMoment(acteur, 'magie') * (effet.multiplicateur ?? 1);
  if (acteur.id === cible.id) soin *= effet.bonusSoi ?? 1;
  return Math.round(soin);
}

/** Tous ses alliés sont tombés : `accelerationSeul`, elle joue plus vite jusqu'à la fin ; `furieSeul`, elle joue deux fois par tour. */
function accelererDernier(etat, evenements) {
  for (const u of etat.unites) {
    if (!(u.accelerationSeul || u.furieSeul) || !estVivant(u)) continue;
    const allies = camp(etat, u.camp).filter((a) => a !== u);
    if (!allies.length || allies.some(estVivant)) continue;
    if (u.furieSeul) {
      u.furieSeul = false;
      u.doubleAction = 2; // au-dessus de ses PV max : en furie jusqu'à la fin
    }
    if (!u.accelerationSeul) continue;
    accelerer(u, u.accelerationSeul);
    u.accelerationSeul = null;
    evenements.push({ type: 'acceleration', cible: u.id });
  }
}

function verifierIssue(etat) {
  if (camp(etat, 'ennemis').every((u) => !estVivant(u))) etat.issue = 'victoire';
  // Défaite quand plus personne ne peut se battre (ni un héros malade, ni un esprit sans son invocatrice ne comptent).
  else if (camp(etat, 'heros').every((u) => !estVivant(u) || u.statuts.malade > 0 || u.invocateur)) etat.issue = 'defaite';
  return etat.issue;
}

function viderStatuts(u) {
  for (const cle of Object.keys(u.statuts)) if (cle !== 'malade') u.statuts[cle] = 0;
  u.envol = null;
  u.charge = null;
  u.garde = null;
  u.graine = null;
}

/**
 * Un héros va tomber : si la clé d'Horologium est équipée (et pas encore servie), l'horloge
 * le sauve avec 1 PV et l'enferme 2 tours (20 % des PV rendus à chacun), puis ne peut plus être invoquée. Il faut que la constellationniste tienne debout
 * (ou que ce soit elle qui tombe).
 */
function sauverParHorloge(etat, cible, evenements) {
  const g = etat.gardien;
  if (!g?.disponible || cible.camp !== 'heros' || cible.invocateur) return false;
  const proprietaire = unite(etat, g.proprietaire);
  if (proprietaire !== cible && !estVivant(proprietaire)) return false;
  g.disponible = false;
  cible.pv = 1;
  cible.envol = null;
  cible.charge = null;
  cible.statuts.horloge = 2;
  evenements.push({ type: 'horloge', cible: cible.id, automatique: true, duree: 2 });
  return true;
}

/** Inflige des dégâts déjà calculés (montant) et gère le K.O. */
function infliger(etat, cible, montant, details, evenements) {
  const fatal = cible.pv - montant <= 0;
  const perdus = Math.min(cible.pv, montant);
  cible.pv = Math.max(0, cible.pv - montant);
  // Un héros qui encaisse recharge un peu ses PM, selon la part de vie perdue.
  const pm = cible.camp === 'heros' && cible.pv > 0 ? pmDuCoup(cible, perdus) : 0;
  if (pm > 0) cible.pm += pm;
  evenements.push({ type: 'degats', cible: cible.id, montant, ...details, ...(pm > 0 ? { pm } : {}) });
  if (fatal && sauverParHorloge(etat, cible, evenements)) return;
  if (!estVivant(cible)) {
    mettreAuRepos(etat, cible);
    viderStatuts(cible);
    evenements.push({ type: 'ko', cible: cible.id });
    // Sauvé par l'horloge, on n'arrive pas ici : ses esprits restent.
    renvoyerEsprits(etat, cible, evenements);
  }
}

/** L'invocateur est tombé : les esprits qu'il avait appelés repartent aussitôt. */
function renvoyerEsprits(etat, invocateur, evenements) {
  if (invocateur.invocateur) return;
  for (const u of etat.unites) {
    if (u.invocateur !== invocateur.modele || u.camp !== invocateur.camp || !estVivant(u)) continue;
    u.pv = 0;
    u.parti = true;
    viderStatuts(u);
    evenements.push({ type: 'depart', cible: u.id, sansInvocateur: true });
  }
}

/** Applique un effet d'action à une cible et ajoute les événements correspondants. */
/** Le camp `nomCamp` a vu que `cibleId` résiste à `element`. */
function apprendreResistance(etat, nomCamp, cibleId, element) {
  const connu = (etat.connaissances[nomCamp][cibleId] ??= []);
  if (!connu.includes(element)) connu.push(element);
}

/** Le camp `nomCamp` sait-il que `cibleId` résiste à `element` ? */
export function resistanceConnue(etat, nomCamp, cibleId, element) {
  return Boolean(element && etat.connaissances?.[nomCamp]?.[cibleId]?.includes(element));
}

/** Enfermé dans l'horloge : aucun ennemi ne peut plus le viser ni le toucher. */
function aLAbri(u) {
  return u.statuts.horloge > 0;
}

/** Ceux vers qui part vraiment une attaque, pour l'affichage : le gardien plutôt que celui qu'il protège. */
function ciblesVisibles(etat, acteur, cibles, effet) {
  if (effet.type !== 'degats') return cibles;
  return [...new Set(cibles.map((id) => {
    const u = unite(etat, id);
    return (u.camp !== acteur.camp && gardienDe(etat, u)?.id) || id;
  }))];
}

/** L'effet d'une action, avec les dégâts en plus que donne l'équipement de celui qui la fait. */
function effetRenforce(acteur, actionId, effet) {
  const bonus = acteur.bonusActions[actionId];
  return bonus && effet.type === 'degats' ? { ...effet, part: (effet.part ?? 1) * (1 + bonus / 100) } : effet;
}

function appliquerEffet(etat, acteur, cible, effet, evenements) {
  if (effet.type === 'degats') {
    // Enfermé dans l'horloge : rien ne l'atteint.
    if (cible.statuts.horloge > 0) {
      evenements.push({ type: 'protege', cible: cible.id });
      return;
    }
    // Un esprit s'est placé devant lui : c'est lui qui reçoit le coup (avec sa propre défense).
    const gardien = gardienDe(etat, cible);
    if (gardien) {
      evenements.push({ type: 'interpose', cible: gardien.id, protege: cible.id });
      cible = gardien;
    }
    // Esquive (attaques physiques seulement).
    if (!estMagique(effet) && cible.camp !== acteur.camp && etat.hasard() < chanceEsquive(acteur, cible)) {
      evenements.push({ type: 'esquive', cible: cible.id });
      return;
    }
    // Le bouclier vole en éclats avant le coup, qui porte donc en entier.
    const brisee = effet.brise && cible.protection > 0;
    const gardeAvant = cible.protection;
    if (brisee) {
      cible.protection = 0;
      evenements.push({ type: 'brise', cible: cible.id });
    }
    if (brisee && cible.gardeRevient) cible.gardeBrisee = { protection: gardeAvant, tours: cible.gardeRevient };
    const { montant, faiblesse, resiste, critique, absorbe, soin } = calculerDegats(acteur, cible, effet, etat.hasard, etat.meteo);
    if (cible.protection >= 1) {
      evenements.push({ type: 'bloque', cible: cible.id });
      return;
    }
    const aRetenir = absorbe || (resiste && (!acteur.tetu || montant === 0));
    if (aRetenir && effet.element && cible.camp !== acteur.camp) apprendreResistance(etat, acteur.camp, cible.id, effet.element);
    if (absorbe) {
      // L'élément le soigne (au-delà de 100 de résistance) : des PV, et un peu de PM.
      const pv = Math.min(cible.pvMax - cible.pv, soin);
      const pm = Math.min(cible.pmMax - cible.pm, Math.round(soin * 0.5));
      cible.pv += pv;
      cible.pm += pm;
      evenements.push({ type: 'absorbe', cible: cible.id, element: effet.element, pv, pm });
      return;
    }
    // Touché en plein vol : il retombe et perd son attaque.
    if (cible.envol) {
      cible.envol = null;
      evenements.push({ type: 'chute', cible: cible.id });
    }
    infliger(etat, cible, montant, { faiblesse, resiste, critique }, evenements);
    if (effet.statut && !brisee && estVivant(cible) && !aLAbri(cible)) appliquerEffet(etat, acteur, cible, { type: 'statut', ...effet.statut }, evenements);
    if (effet.eclaboussure && montant > 0) {
      // Une partie des dégâts touche aussi les autres membres de son camp.
      const eclat = Math.max(1, Math.round(montant * effet.eclaboussure));
      for (const voisin of camp(etat, cible.camp).filter((u) => u !== cible && estCiblable(u))) {
        if (aLAbri(voisin)) continue;
        const autre = gardienDe(etat, voisin) ?? voisin;
        if (!estVivant(autre)) continue;
        if (autre.protection >= 1) {
          evenements.push({ type: 'bloque', cible: autre.id });
          continue;
        }
        const r = resistance(autre, effet.element);
        if (autre !== voisin) evenements.push({ type: 'interpose', cible: autre.id, protege: voisin.id });
        if (r < 100) infliger(etat, autre, Math.max(1, Math.round(eclat * (1 - r / 100))), { eclaboussure: true }, evenements);
      }
    }
  } else if (effet.type === 'soin') {
    if (cible.statuts.horloge > 0) {
      evenements.push({ type: 'protege', cible: cible.id });
      return;
    }
    const montant = Math.min(cible.pvMax - cible.pv, calculerSoin(acteur, cible, effet));
    cible.pv += montant;
    evenements.push({ type: 'soin', cible: cible.id, montant });
    if (effet.partPm && cible.pmMax > 0) {
      const pm = Math.min(cible.pmMax - cible.pm, Math.round(cible.pmMax * effet.partPm));
      cible.pm += pm;
      evenements.push({ type: 'pm', cible: cible.id, montant: pm });
    }
  } else if (effet.type === 'analyse') {
    cible.analyse = true;
    evenements.push({ type: 'analyse', cible: cible.id });
  } else if (effet.type === 'statut') {
    if (cible.immunites.includes(effet.statut)) {
      evenements.push({ type: 'immunise', cible: cible.id, statut: effet.statut });
      return;
    }
    // Une altération lancée sur un adversaire peut échouer (précision contre résistance).
    if (cible.camp !== acteur.camp && !effet.certain && etat.hasard() >= chanceAlteration(acteur.stats.precision, cible.stats.resistance)) {
      evenements.push({ type: 'rate', cible: cible.id, statut: effet.statut });
      return;
    }
    if (effet.statut in MULTIPLICATEURS_VITESSE) appliquerStatutVitesse(cible, effet.statut, effet.duree);
    else cible.statuts[effet.statut] = effet.duree ?? 1;
    if (effet.statut === 'sonne') cible.charge = null; // il perd sa concentration
    if (effet.statut === 'horloge') {
      cible.envol = null;
      cible.charge = null;
      cible.garde = null; // enfermé, il ne protège plus personne
    }
    evenements.push({ type: 'statut', cible: cible.id, statut: effet.statut, duree: effet.duree });
  } else if (effet.type === 'graine') {
    cible.graine = { source: acteur.id, montant: Math.max(1, Math.round(acteur.stats.magie * effet.multiplicateur)) };
    evenements.push({ type: 'graine', cible: cible.id, montant: cible.graine.montant });
  } else if (effet.type === 'renfort') {
    const u = appelerRenfort(etat, acteur, effet);
    evenements.push({ type: 'renfort', cible: u.id, duree: u.toursRestants });
    if (etat.arrivee?.avec === effet.unite) {
      evenements.push({ type: 'rejoint', cible: rejoindre(etat, etat.arrivee.heros).id });
      etat.arrivee = null;
    }
  } else if (effet.type === 'garde') {
    acteur.garde = protegesPar(etat, acteur, effet).map((x) => x.id);
    evenements.push({ type: 'garde', cible: acteur.id, protege: acteur.garde });
  } else {
    throw new Error(`Effet inconnu : ${effet.type}`);
  }
}

/** Applique un effet à chaque cible. Un gardien tombé en prenant un coup à la place d'un autre n'en reçoit plus. */
function appliquerATous(etat, acteur, cibles, effet, evenements) {
  for (const cible of cibles.map((id) => unite(etat, id))) if (estVivant(cible)) appliquerEffet(etat, acteur, cible, effet, evenements);
}

/**
 * Retour d'une unité envolée (ou fin d'une charge), au début de son tour : elle joue l'effet prévu
 * (`puis`) sur sa cible, ou sur une autre si la cible n'est plus là. Renvoie les événements,
 * comme executerAction ({ type: 'atterrissage' } ou { type: 'declenchement' } en premier ; `reste: true` : il ne s'est pas posé).
 */
export function atterrir(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  const differe = acteur.envol ?? acteur.charge;
  if (!differe) throw new Error(`${acteur.nom} n'a rien en attente`);
  const type = acteur.envol ? 'atterrissage' : 'declenchement';
  const { actionId, cibleId } = differe;
  // Il agit sans se poser tant qu'il lui reste des passages (Poisson volant).
  const passages = (acteur.envol?.passages ?? 1) - 1;
  const reste = passages > 0;
  acteur.envol = reste ? { actionId, cibleId, passages } : null;
  acteur.charge = null;
  const action = etat.actions[actionId];
  const effet = effetRenforce(acteur, actionId, action.effet.puis);
  const allies = effet.type === 'soin';
  const candidats = camp(etat, allies ? acteur.camp : campAdverse(acteur.camp)).filter((u) => estCiblable(u) && (allies || !aLAbri(u)));
  let cible = candidats.find((u) => u.id === cibleId);
  // Sa cible s'est mise à l'abri dans l'horloge : l'attaque se perd, elle ne se reporte sur personne.
  const perdue = !allies && aLAbri(unite(etat, cibleId));
  if (!cible && allies) cible = acteur; // l'allié est tombé : il se soigne lui-même
  if (!cible && !perdue) cible = candidats.length ? choisir(etat.hasard, candidats) : null;
  const evenements = [{ type, acteur: acteur.id, action: actionId, cibles: cible ? ciblesVisibles(etat, acteur, [cible.id], effet) : [], ...(reste ? { reste } : {}) }];
  if (cible) appliquerEffet(etat, acteur, cible, effet, evenements);
  replacerApresAction(acteur, 1);
  accelererDernier(etat, evenements);
  finDeTour(etat, acteur, evenements);
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
}

/** Vrai si l'unité a une action en attente (envol, charge) à jouer au début de son tour. */
export function aUneActionEnAttente(u) {
  return enAttente(u);
}

/**
 * Tour imposé : l'unité ne choisit rien ce tour-ci. Renvoie les événements, ou null si elle joue normalement.
 *  - sonné : { type: 'tour_sonne', acteur } (une seule fois : il rejoue normalement ensuite)
 *  - malade : { type: 'malade', acteur }
 *  - plongé dans son livre (`lecture`), un tour sur deux : { type: 'tour_lecture', acteur }
 *  - dans l'horloge : { type: 'tour_horloge', acteur, cibles }, puis { type: 'soin', … } (20 % des PV max),
 *    { type: 'pm', … } (10 % des PM max, s'il lui en manque) et { type: 'liberation', cible } quand l'horloge s'ouvre.
 */
export function tourImpose(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  let evenements = null;
  if (acteur.statuts.horloge > 0) {
    evenements = [{ type: 'tour_horloge', acteur: acteur.id, cibles: [acteur.id] }];
    const montant = Math.min(acteur.pvMax - acteur.pv, Math.max(1, Math.round(acteur.pvMax * SOIN_HORLOGE)));
    acteur.pv += montant;
    evenements.push({ type: 'soin', cible: acteur.id, montant });
    const pm = Math.min(acteur.pmMax - acteur.pm, Math.round(acteur.pmMax * PM_HORLOGE));
    if (pm > 0) {
      acteur.pm += pm;
      evenements.push({ type: 'pm', cible: acteur.id, montant: pm });
    }
    acteur.statuts.horloge -= 1;
    if (acteur.statuts.horloge === 0) evenements.push({ type: 'liberation', cible: acteur.id });
  } else if (acteur.statuts.malade > 0) {
    evenements = [{ type: 'malade', acteur: acteur.id, cibles: [] }];
  } else if (acteur.statuts.sonne > 0) {
    evenements = [{ type: 'tour_sonne', acteur: acteur.id, cibles: [] }];
    acteur.statuts.sonne -= 1;
  } else if (acteur.lecture === 'lit' && !acteur.rejoue && !enAttente(acteur)) {
    evenements = [{ type: 'tour_lecture', acteur: acteur.id, cibles: [] }];
    acteur.lecture = 'joue';
  }
  if (!evenements) return null;
  replacerApresAction(acteur, 1);
  finDeTour(etat, acteur, evenements);
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
}

/**
 * L'unité active ne peut rien faire (aucune cible) : elle passe son tour. Si le seul adversaire encore là est à l'abri dans
 * l'horloge, elle le frappe quand même, pour rien : { type: 'passe', acteur, vise }, puis { type: 'insensible', cible }.
 */
export function passerTour(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  replacerApresAction(acteur, 0.5);
  const abrite = acteur.camp === 'ennemis' ? camp(etat, 'heros').find((u) => estVivant(u) && aLAbri(u)) : null;
  const evenements = [{ type: 'passe', acteur: acteurId, ...(abrite && { vise: abrite.id }) }];
  if (abrite) evenements.push({ type: 'insensible', cible: abrite.id });
  finDeTour(etat, acteur, evenements);
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
}

/**
 * Exécute l'action de l'unité active et renvoie la liste des événements
 * (pour que l'affichage les anime) :
 *  { type: 'action', acteur, action, cibles }
 *  { type: 'degats', cible, montant, faiblesse, critique }
 *  { type: 'ko', cible }
 *  { type: 'absorbe', cible, element, pm, pv }   (affinité : Natsu mange le feu)
 *  { type: 'soin', cible, montant }
 *  { type: 'statut', cible, statut, duree }   ou   { type: 'rate', cible, statut }   ou   { type: 'immunise', cible, statut }
 *  { type: 'brise', cible }                   (sa protection vole en éclats, avant les dégâts)
 *  { type: 'bloque', cible }                  (sa garde arrête tout le coup)
 *  { type: 'garde_reprise', cible }           (à la fin de son tour, sa garde brisée est revenue)
 *  { type: 'rejoint', cible }                 (un héros arrive en plein combat, voir `arrivee` de creerCombat)
 *  { type: 'envol', acteur }                  (l'acteur agira au début de son prochain tour : atterrir)
 *  { type: 'acceleration', cible }            (resté seul, il joue plus vite)
 *  { type: 'rejoue', cible }                 (enragé, il fait une deuxième action dans le même tour)
 *  { type: 'graine', cible, montant }        (une graine est plantée ; elle prendra `montant` PV à la fin de chacun de ses tours)
 *  { …, graine: true }                       (dégâts, soin ou K.O. dus à une graine, après l'action du tour)
 *  { type: 'renfort', cible, duree }          (un esprit entre sur le terrain ; `cible` : son identifiant)
 *  { type: 'depart', cible, sansInvocateur? } (il a joué son dernier tour, ou son invocateur vient de tomber)
 *  { type: 'garde', cible, protege }          (un esprit prend les coups à la place de `protege` : liste d'ids)
 *  { type: 'interpose', cible, protege }      (il prend le coup suivant à sa place)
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
  if (actionBloquee(acteur, actionId)) throw new Error(`${acteur.nom} ne peut pas utiliser « ${action.nom} » ce tour-ci`);
  const cout = coutAction(action, etat.renforts, acteur.pmMax, acteur.coutsActions[actionId]);
  if (acteur.pm < cout) throw new Error(`${acteur.nom} n'a pas assez de PM`);
  const present = espritEnPlace(etat, acteur, action);
  if (present) throw new Error(`${present.nom} est déjà sur le terrain`);
  if (espritEnRepos(acteur, action)) throw new Error(`${action.nom} se repose encore`);
  if (horlogeEpuisee(etat, acteur, action.effet)) throw new Error(`${action.nom} a déjà servi pendant ce combat`);
  if (gardeImpossible(etat, acteur, action.effet)) throw new Error(`${acteur.nom} ne peut protéger personne`);

  const possibles = ciblesPossibles(etat, acteurId, actionId);
  let cibles;
  if (action.cible === 'tous_ennemis' || action.cible === 'tous_allies' || action.cible === 'tous') cibles = possibles;
  else if (action.cible === 'soi') cibles = [acteur.id];
  else {
    if (!possibles.includes(cibleId)) throw new Error(`Cible invalide : ${cibleId}`);
    cibles = [cibleId];
  }

  acteur.pm -= cout;
  const evenements = [{ type: 'action', acteur: acteur.id, action: actionId, cibles: ciblesVisibles(etat, acteur, cibles, action.effet) }];
  let effet = action.effet;
  if (effet.type === 'hasard') {
    // Un seul tirage pour toute l'équipe : l'effet tiré se joue comme s'il était celui de l'action.
    const tire = effet.tirages[choisirPondere(etat.hasard, Object.fromEntries(effet.tirages.map((t, i) => [i, t.poids])))];
    evenements.push({ type: 'tirage', acteur: acteur.id, nom: tire.nom });
    effet = tire.effet;
  }
  effet = effetRenforce(acteur, actionId, effet);
  const idEsprit = effet.type === 'renfort' ? effet.unite : action.invocation?.id;
  if (idEsprit && acteur.camp === 'heros' && !etat.apparus.includes(idEsprit)) etat.apparus.push(idEsprit);

  if (effet.type === 'envol') {
    // L'acteur disparaît jusqu'à son prochain tour ; il agira en revenant.
    acteur.envol = { actionId, cibleId: cibles[0], ...(effet.passages > 1 ? { passages: effet.passages } : {}) };
    evenements.push({ type: 'envol', acteur: acteur.id });
  } else if (effet.type === 'charge') {
    // L'acteur se concentre : l'attaque partira à son prochain tour.
    acteur.charge = { actionId, cibleId: cibles[0] };
    evenements.push({ type: 'charge', acteur: acteur.id, cible: cibles[0] });
  } else if (action.invocation && etat.renforts[action.invocation.id]) {
    // L'esprit agit avec ses propres statistiques, puis repart.
    const esprit = { ...acteur, stats: normaliserStats(etat.renforts[action.invocation.id].stats) };
    appliquerATous(etat, esprit, cibles, effet, evenements);
  } else if (effet.coups) {
    for (let coup = 0; coup < effet.coups; coup++) {
      // Un ennemi tombé en route ne reçoit plus rien : les coups suivants vont aux autres.
      // Et celui que l'horloge vient de sauver n'est plus touché non plus.
      const debout = cibles.map((id) => unite(etat, id)).filter((u) => estVivant(u) && !aLAbri(u));
      if (!debout.length) break;
      const evts = [];
      appliquerEffet(etat, acteur, choisir(etat.hasard, debout), effet, evts);
      evenements.push(...evts.map((e) => ({ ...e, coup })));
    }
  } else {
    appliquerATous(etat, acteur, cibles, effet, evenements);
  }
  replacerApresAction(acteur, action.rang ?? 1);
  accelererDernier(etat, evenements);
  finDeTour(etat, acteur, evenements);
  if (verifierIssue(etat)) evenements.push({ type: 'fin', issue: etat.issue });
  return evenements;
}

/**
 * L'unité active utilise un objet (potion, éther…) sur un allié vivant.
 * `objet` : { id, nom, effet: { pv?, partPm? (0 à 1) } }. Le monde retire l'objet de l'inventaire.
 * Événements : { type: 'objet', acteur, objet, nom, cibles }, puis 'soin' et/ou 'pm'.
 */
export function utiliserObjet(etat, { acteurId, objet, cibleId }) {
  if (etat.issue) throw new Error('Le combat est terminé');
  if (acteurId !== etat.actifId) throw new Error(`Ce n'est pas le tour de ${acteurId}`);
  const acteur = unite(etat, acteurId);
  const cible = unite(etat, cibleId);
  if (!cible || cible.camp !== acteur.camp || !ciblesObjet(etat, acteurId).includes(cible.id)) {
    throw new Error(`Cible invalide : ${cibleId}`);
  }
  const evenements = [{ type: 'objet', acteur: acteur.id, objet: objet.id, nom: objet.nom, cibles: [cible.id] }];
  if (objet.effet.pv) {
    const montant = Math.min(cible.pvMax - cible.pv, objet.effet.pv);
    cible.pv += montant;
    evenements.push({ type: 'soin', cible: cible.id, montant });
  }
  if (objet.effet.partPm) {
    const montant = Math.min(cible.pmMax - cible.pm, Math.round(cible.pmMax * objet.effet.partPm));
    cible.pm += montant;
    evenements.push({ type: 'pm', cible: cible.id, montant });
  }
  replacerApresAction(acteur, 1);
  finDeTour(etat, acteur, evenements);
  return evenements;
}

/** Cibles possibles d'un objet : les alliés vivants (pas ceux qui sont envolés ni dans l'horloge). */
export function ciblesObjet(etat, acteurId) {
  const acteur = unite(etat, acteurId);
  return camp(etat, acteur.camp)
    .filter((u) => (u.id === acteur.id || estCiblable(u)) && !(u.statuts.horloge > 0))
    .map((u) => u.id);
}

/**
 * Ordre des prochains tours pour la frise : l'unité active en premier (si un tour est en cours),
 * puis la prédiction. SABLIER marque chaque passage du sablier, en plus des `n` tours.
 */
export function friseAvecSablier(etat, n = 8) {
  if (etat.actifId) {
    const debut = deuxiemeActionPossible(uniteActive(etat)) ? [etat.actifId, etat.actifId] : [etat.actifId];
    return [...debut, ...predireOrdre(etat.unites, n - debut.length, etat.actifId, etat.sablier)];
  }
  return predireOrdre(etat.unites, n, null, etat.sablier);
}

/** Les mêmes tours, sans le sablier. */
export function frise(etat, n = 8) {
  return friseAvecSablier(etat, n).filter((id) => id !== SABLIER);
}

/** Une action sur une cible au hasard parmi celles qu'on peut blesser (ou rien, s'il n'y en a pas). */
function cibleAuHasard(etat, acteurId, action) {
  const cibles = ciblesPossibles(etat, acteurId, action.id).filter((id) => !(unite(etat, id).statuts.horloge > 0));
  return cibles.length ? { acteurId, actionId: action.id, cibleId: choisir(etat.hasard, cibles) } : { acteurId, actionId: null };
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
  // Sous la moitié des PV, certains changent de tactique (iaAffaibli).
  const poids = acteur.iaAffaibli && acteur.pv < acteur.pvMax / 2 ? acteur.iaAffaibli : acteur.ia;
  const { appel } = acteur;
  if (appel && acteur.pv < acteur.pvMax * appel.part && actionsDisponibles(etat, acteurId).find((a) => a.id === appel.action).utilisable) {
    return { acteurId, actionId: appel.action, cibleId: acteurId };
  }

  for (const a of actionsDisponibles(etat, acteurId)) {
    if (!a.utilisable || a.id === appel?.action) continue;
    // Réduit au silence, il attaque même s'il ne le fait jamais d'habitude.
    if (acteur.statuts.silence > 0 && a.id === attaqueDeBase(acteur)) return cibleAuHasard(etat, acteurId, a);
    if ((poids?.[a.id] ?? 1) <= 0) continue; // poids 0 : jamais (Bora garde ses gros sorts pour plus tard)
    let cibles = ciblesPossibles(etat, acteurId, a.id);
    if (a.effet.type === 'statut') {
      // Un effet de groupe ne se relance pas tant que le lanceur l'a encore.
      if (a.cible === 'tous_allies' && acteur.statuts[a.effet.statut] > 0) cibles = [];
      cibles = cibles.filter((id) => !(unite(etat, id).statuts[a.effet.statut] > 0));
    }
    const effet = a.effet.puis ?? a.effet;
    if (effet.type === 'degats') {
      // Inutile de viser quelqu'un d'enfermé dans l'horloge, ou dont on a vu qu'il résiste
      // à cet élément (après une première boule de feu sur Natsu, on ne recommence pas).
      cibles = cibles.filter((id) => !(unite(etat, id).statuts.horloge > 0) && !resistanceConnue(etat, acteur.camp, id, effet.element));
    }
    if (cibles.length === 0) continue;
    ciblesParAction[a.id] = cibles;
    options[a.id] = poids?.[a.id] ?? 1;
  }

  // Première de ses deux actions : une attaque immédiate, car s'envoler ou se concentrer finirait son tour.
  // Et s'il vient d'atterrir, il ne repart pas aussitôt : on ne pourrait plus jamais le toucher.
  if (deuxiemeActionPossible(acteur) || (acteur.rejoue && acteur.premiereDifferee)) {
    const immediates = Object.keys(options).filter((id) => !etat.actions[id].effet.puis);
    if (immediates.length) for (const id of Object.keys(options)) if (!immediates.includes(id)) delete options[id];
  }

  const ids = Object.keys(options);
  // Plus personne à viser (tous envolés…) : on passe son tour.
  if (ids.length === 0) return { acteurId, actionId: null };
  const actionId = choisirPondere(hasard, options);
  const action = etat.actions[actionId];
  const cibles = ciblesParAction[actionId];

  let cibleId;
  if (action.cible === 'tous_ennemis' || action.cible === 'soi' || action.cible === 'tous' || action.cible === 'tous_allies') {
    cibleId = cibles[0];
  } else if (action.effet.type === 'statut' && action.effet.statut === 'lenteur') {
    // Ralentir la cible la plus rapide.
    cibleId = [...cibles].sort((a, b) => unite(etat, b).stats.vitesse - unite(etat, a).stats.vitesse)[0];
  } else if ((action.effet.puis ?? action.effet).type === 'degats') {
    // On achève parfois une cible vraiment affaiblie (moins de 35 % de ses PV) ;
    // sinon on vise au hasard, pour que toute l'équipe soit menacée.
    // (Avant, on visait souvent la cible qui avait le moins de PV : toujours la même.)
    const affaiblies = cibles.filter((id) => {
      const u = unite(etat, id);
      return u.pv / u.stats.pv < 0.35;
    });
    cibleId = affaiblies.length && hasard() < 0.35 ? choisir(hasard, affaiblies) : choisir(hasard, cibles);
    // Une cible dont on connaît une résistance (Natsu et le feu) : on lui envoie
    // ce qu'on a de plus puissant parmi ce qui marche sur elle.
    // Sauf un combattant aux attaques variées : il garde l'attaque qu'il a tirée, qui marche déjà sur elle.
    if (!acteur.attaquesVariees && etat.connaissances?.[acteur.camp]?.[cibleId]?.length) {
      const puissance = (id) => (etat.actions[id].effet.puis ?? etat.actions[id].effet).puissance ?? 0;
      const fortes = Object.keys(ciblesParAction)
        .filter((id) => {
          const a = etat.actions[id];
          const e = a.effet.puis ?? a.effet;
          return e.type === 'degats' && (a.cible === 'ennemi' || a.cible === 'tous_ennemis') && ciblesParAction[id].includes(cibleId);
        })
        .sort((a, b) => puissance(b) - puissance(a));
      if (fortes.length) return { acteurId, actionId: fortes[0], cibleId: etat.actions[fortes[0]].cible === 'tous_ennemis' ? ciblesParAction[fortes[0]][0] : cibleId };
    }
  } else {
    cibleId = choisir(hasard, cibles);
  }
  return { acteurId, actionId, cibleId };
}
