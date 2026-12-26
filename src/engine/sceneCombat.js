/**
 * Scène de combat HD-2D : affiche et anime un combat de src/combat/ (logique pure).
 * Caméra fixe, héros à droite (regard à gauche), ennemis à gauche (regard à droite).
 * L'interface (frise, commandes, équipe) est en HTML par-dessus le canvas.
 *
 * Elle ne connaît aucun univers : les combattants, actions et textes viennent du monde qui l'appelle.
 */
import * as THREE from 'three';
import {
  actionsDisponibles,
  aUneActionEnAttente,
  atterrir,
  choisirActionIA,
  ciblesObjet,
  ciblesPossibles,
  creerCombat,
  creerHasard,
  debuterTour,
  effetsActifs,
  estMagique,
  executerAction,
  friseAvecSablier,
  gardienDe,
  BONUS_ATTAQUE,
  BONUS_CHANT_ATTAQUE,
  BONUS_CHANT_DEFENSE,
  BONUS_CHANT_ESQUIVE,
  BONUS_ESQUIVE_CELERITE,
  estEnrage,
  PM_HORLOGE,
  SOIN_HORLOGE,
  passerTour,
  SABLIER,
  tourImpose,
  unite,
  utiliserObjet,
} from '../combat/index.js';
import { feuilleAvecAbrite, REDUCTION_ABRI } from './abri.js';
import { entreeDeDepart, entreeVoisine } from './curseur.js';
import { creerEcranVictoire } from './finCombat.js';
import { Animateur, lineaire } from './animateur.js';
import { gerbe } from './decor.js';
import { creerLivreOuvert, creerPousse, eclair, faireTomberMot, jaillirRochers, laisserTomber, lancerGraine, liberer, planterBoxeuse } from './effetsCombat.js';
import { FEUILLE_COMBAT, LIGNE_AFFAIBLI, PIXELS_PAR_UNITE, TAILLES_CASE } from './formatSprites.js';
import { creerIcone, imageLecture, installerBulle, preparerIcones } from './icones.js';
import { habillerJauges } from './jauges.js';
import { creerPanneauEnnemi } from './panneauEnnemi.js';
import { portrait } from './portraits.js';
import { creerJetonSablier } from './sablier.js';
import { SpriteAnime } from './spriteAnime.js';
import { feuilleCombatProvisoire } from './spritesProvisoires.js';

const COULEURS_ELEMENTS = { feu: 0xff6a2a, glace: 0x9fe3ff, ombre: 0xa45bff, eau: 0x3fa7ff, foudre: 0xffe14a, terre: 0xb08850 };
const pourcent = (v) => `${Math.round(v * 100)}\u00a0%`;
// texte : annonce au moment où l'effet arrive ; icone, genre, nom, aide(valeur) : son icône et la bulle qui l'explique.
const STATUTS = {
  hate: { texte: 'Hâte !', couleur: 0x7dff9a, classe: 'hate', icone: 'hate', genre: 'bonus', nom: 'Hâte', aide: (v) => `Vitesse ×${v} : joue plus souvent.` },
  lenteur: { texte: 'Lenteur…', couleur: 0xc08cff, classe: 'lenteur', icone: 'lenteur', genre: 'malus', nom: 'Lenteur', aide: (v) => `Vitesse ÷${1 / v} : joue moins souvent.` },
  defense: { texte: 'Défense', couleur: 0x7db7ff, classe: 'defense', icone: 'garde_haute', genre: 'bonus', nom: 'En défense', aide: (v) => `Dégâts reçus −${v * 100}\u00a0%.` },
  plue: { texte: 'Protégé des éléments !', couleur: 0xfff3c0, classe: 'plue', icone: 'bouclier_elements', genre: 'bonus', nom: 'Protection des éléments', aide: (v) => `Résistance à tous les éléments +${v}\u00a0%.` },
  attaque: { texte: `Attaque +${Math.round(BONUS_ATTAQUE * 100)}\u00a0% !`, couleur: 0xff5a3a, classe: 'attaque', icone: 'force_plus', genre: 'bonus', nom: 'Attaque renforcée', aide: (v) => `Attaques physiques +${Math.round(v * 100)}\u00a0%.` },
  chant_attaque: { texte: `For. et Mag. +${pourcent(BONUS_CHANT_ATTAQUE)}`, couleur: 0xff8a4a, classe: 'attaque', icone: 'force_plus', genre: 'bonus', nom: 'Attaque et magie renforcées', aide: (v) => `Force et magie +${pourcent(v)}.` },
  chant_defense: { texte: `Déf. et Esp. +${pourcent(BONUS_CHANT_DEFENSE)}`, couleur: 0x7db7ff, classe: 'defense', icone: 'defense_plus', genre: 'bonus', nom: 'Défense et esprit renforcés', aide: (v) => `Défense et esprit +${pourcent(v)}.` },
  chant_esquive: { texte: `Esquive +${pourcent(BONUS_CHANT_ESQUIVE)} !`, couleur: 0x9dffd8, classe: 'hate', icone: 'envol', genre: 'bonus', nom: 'Esquive renforcée', aide: (v) => `${pourcent(v)} de chances en plus d'esquiver les attaques physiques.` },
  horloge: { texte: 'Dans l\'horloge !', couleur: 0xffd34a, classe: 'horloge', icone: 'horloge', genre: 'neutre', nom: 'Dans l\'horloge', aide: () => `Ni blessé ni soigné, ne joue pas. Récupère ${SOIN_HORLOGE * 100}\u00a0% de ses PV et ${PM_HORLOGE * 100}\u00a0% de ses PM à chaque tour passé.` },
  levitation: { texte: 'Lévitation !', couleur: 0xd8b0ff, classe: 'levitation', icone: 'resiste_terre', genre: 'bonus', nom: 'Lévitation', aide: (v) => `Flotte au-dessus du sol : résistance à la terre +${v}\u00a0%.` },
  celerite: { texte: 'Vitesse et esquive !', couleur: 0xffc04a, classe: 'hate', icone: 'hate', genre: 'bonus', nom: 'Célérité', aide: (v) => `Vitesse ×${String(v).replace('.', ',')}, et esquive +${Math.round(BONUS_ESQUIVE_CELERITE * 100)}\u00a0% contre les coups physiques.` },
  silence: { texte: 'Silence !', couleur: 0xb9c6e8, classe: 'silence', icone: 'silence', genre: 'malus', nom: 'Réduit au silence', aide: () => 'Ne peut faire que son attaque de base : ni magie, ni technique.' },
  sonne: { texte: 'Sonné !', couleur: 0xffe14a, classe: 'sonne', icone: 'etourdi', genre: 'malus', nom: 'Sonné', aide: () => 'Passe son prochain tour.' },
  malade: { texte: 'Mal des transports…', couleur: 0x9be37d, classe: 'malade', icone: 'malade', genre: 'malus', nom: 'Mal des transports', aide: () => 'Ne peut pas jouer de tout le combat, mais personne ne peut le viser.' },
};
const NB_FRISE = 10;
/** Où se place un esprit venu en renfort : derrière son invocateur (décalage [x, z]), pour ne pas le cacher. */
const DERRIERE_INVOCATEUR = [1.3, -0.9];
const placeRenfort = ([x, z]) => [x + DERRIERE_INVOCATEUR[0], z + DERRIERE_INVOCATEUR[1]];
/** Pareil chez les ennemis, avec plus de place : ceux qu'ils appellent sont grands. */
const DERRIERE_ENNEMI = [-2.1, -1.9];
/** Où il se met pour protéger quelqu'un : juste devant lui, côté ennemis (décalage). */
const DEVANT_PROTEGE = [-2.1, 0, 0.35];

/** Pose de celui qui lit (ligne, image), et où il tient son livre (décalage par rapport à ses pieds). */
const POSE_LECTURE = ['magie', 0];
const LIVRE_EN_MAIN = [-0.42, 0.98, 0.12];

/** Hauteur où passe quelqu'un qui agit sans se poser. */
const HAUTEUR_SURVOL = 1.9;

/** En dessous de cette part de PV, un combattant est affaibli (jauge rouge, pose à moitié à terre). */
export const SEUIL_AFFAIBLI = 0.25;

const POSITIONS_HEROS = [
  [2.7, -1.5],
  [3.3, 0.1],
  [3.9, 1.7],
  [2.1, -3.1],
];
/** À quatre (demande d'Emmanuel) : toujours de haut en bas dans l'ordre de l'équipe, le 4e en bas après Lucy ; Natsu monte pour lui faire de la place. */
const POSITIONS_HEROS_4 = [
  [1.8, -3.2],
  [2.45, -1.8],
  [3.1, -0.4],
  [3.75, 1],
];

/**
 * Places [x, z] des groupes nombreux, par « nombre d'ennemis / nombre de grands ». Personne ne doit cacher la tête
 * d'un autre, ni passer sous le menu en bas à gauche (z ≤ -0,7, ou bien x ≥ -2,2). Ils regardent à droite : quand des grands se
 * chevauchent, ils sont en diagonale, le plus proche à gauche.
 */
const COINS = [[-6.3, -3.3], [-2.9, -3.6], [-4.7, -0.8], [-1.1, 0.3]];
const PLACES_GROUPE = {
  '2/0': [[-3.9, -1.9], [-2, 0.5]],
  '2/2': [[-5.6, -2.2], [-2.3, -1.4]],
  '3/0': [[-4, -2], [-1.3, -2.2], [-2.4, 0.4]],
  '3/1': [[-5.6, -2.8], [-1.9, -2.9], [-3.8, -0.7]],
  '3/2': [[-5.6, -2.8], [-1.9, -2.9], [-3.8, -0.7]],
  '4/0': [[-5.9, -2.8], [-2.9, -3.2], [-3.9, -0.7], [-0.9, 0.5]],
  '4/1': COINS,
  '4/2': COINS,
  '4/3': [[-6, -1], [-4, -2.2], [-1.4, -3.4], [-2, 0.6]],
  // La grosse servante au fond, sa troupe en arc devant elle.
  '5/1': [[-4.4, -3.7], [-7, -2], [-1.1, -3.3], [-4.9, -0.9], [-2.1, -0.2]],
  // Un banc de huit poissons volants : trois rangées en quinconce, de plus en plus haut dans l'air (3e nombre).
  '8/0': [[-7.3, -4, 1.7], [-4.6, -4.1, 1.85], [-1.9, -4.2, 1.7], [-6.1, -2.6, 0.85], [-3.4, -2.7, 0.95], [-0.9, -2.8, 0.85], [-5, -0.9, 0.12], [-2.3, -0.8, 0.16]],
  '4/4': [[-5.5, -0.8], [-4.4, -1.8], [-2.9, -2.8], [-1.2, -3.8]],
};

/** Toutes les places [x, z] où un combattant peut se tenir au sol (pas celles des poissons, en l'air) : un sol de combat n'y met ni bosse ni objet. */
export function placesDeCombat() {
  const ennemis = [1, 2, 3].flatMap((n) => ['normal', 'grand'].flatMap((taille) => positionsEnnemis(Array(n).fill({ taille }))));
  return [...POSITIONS_HEROS, ...POSITIONS_HEROS_4, ...[...POSITIONS_HEROS, ...POSITIONS_HEROS_4].map(placeRenfort), ...Object.values(PLACES_GROUPE).flat().filter(([, , altitude]) => !altitude), ...ennemis];
}

/** La place [x, z] de chaque ennemi. Quand plusieurs sont identiques, les A sont devant et les B, C… derrière. */
export function positionsEnnemis(defs) {
  const pos = placesParTaille(defs);
  const total = {};
  // Rang de chacun parmi ses semblables : 0 pour A, 1 pour B… Un ennemi seul de son espèce passe entre les A et les B.
  const lettres = defs.map(({ id }) => (total[id] = (total[id] ?? -1) + 1));
  const ordre = (i) => (total[defs[i].id] ? lettres[i] : 0.5);
  // On n'échange des places qu'entre ennemis de même taille, et seulement s'il y a des semblables parmi eux.
  for (const grand of [true, false]) {
    const rangs = defs.map((_, i) => i).filter((i) => (defs[i].taille === 'grand') === grand);
    if (!rangs.some((i) => total[defs[i].id])) continue;
    const places = rangs.map((i) => pos[i]).sort((a, b) => avancee(b) - avancee(a));
    rangs.sort((a, b) => ordre(a) - ordre(b) || a - b).forEach((i, k) => (pos[i] = places[k]));
  }
  return pos;
}

/** Plus c'est grand, plus la place est « devant » : près de la caméra d'abord, puis près des héros (à droite). */
const avancee = ([x, z]) => z + 0.35 * x;

function placesParTaille(defs) {
  // Les grands au fond au centre, les autres devant, répartis.
  const normaux = defs.map((d, i) => ({ d, i })).filter(({ d }) => d.taille !== 'grand');
  const grands = defs.map((d, i) => ({ d, i })).filter(({ d }) => d.taille === 'grand');
  const pos = [];
  // Groupes nombreux : des places fixes, les grands au fond (d'abord les places des grands, puis des autres).
  const places = PLACES_GROUPE[`${defs.length}/${grands.length}`];
  if (places) {
    [...grands, ...normaux].forEach(({ i }, k) => (pos[i] = places[k]));
    return pos;
  }
  const zNormaux = normaux.length === 1 ? [1.2] : normaux.length === 2 ? [-1.6, 2.2] : [-1.8, 0.1, 2.0];
  normaux.forEach(({ i }, k) => (pos[i] = [-2.7 - (k % 2) * 0.5, zNormaux[k] ?? k]));
  // Trois grands : écartés, celui du milieu devant, sinon ils se cachent les uns les autres.
  const trois = [[-6.1, -2.6], [-3.7, 0.7], [-1.6, -3.4]];
  grands.forEach(({ i }, k) => (pos[i] = grands.length === 3 ? trois[k] : [-4.6 + k * 0.6, -0.4 + k * 1.5]));
  return pos;
}

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/**
 * @param {import('./jeu.js').Jeu} jeu
 * @param {{ heros, ennemis, actions, textes, intro, construireDecor, retourHub, surFin?, graine?, feuilles? }} options
 *   textes : { victoire, defaite, retour, recommencer, malade? (« {nom} a le mal des transports… ») }
 *   Une action avec `invocation: { id, nom, couleur, cheveux }` fait apparaître l'esprit derrière le héros
 *     (feuille « esprit:<id> » si fournie, sinon sprite provisoire).
 *   `feuilles` : images des feuilles de combat déjà chargées, par « camp:id » (sinon sprites provisoires)
 *   surFin(issue, etat) : appelée à la fin du combat ('victoire' | 'defaite') ; peut renvoyer un texte à afficher,
 *     ou { texte, bilan, monnaie } pour l'écran de victoire (voir finCombat.js ; les portraits sont ajoutés ici).
 *   Jeu à 2 (facultatif) : les deux navigateurs jouent le même combat (même graine) ; seul le choix
 *     des héros passe par le réseau.
 *     controle(unite) → 'local' | 'distant' ; choixDistant(acteur, etat) → Promise<choix | null>
 *     (null : l'ami est parti, on joue à sa place) ; envoyerChoix(choix, etat) ; recommencer() remplace
 *     « Recommencer » (pour que les deux joueurs relancent ensemble).
 *   `fuir` (facultatif) : ajoute la commande « Fuir » (textes.fuir, textes.aideFuir, textes.fuite) ;
 *     surFin('fuite', etat) puis fuir() sont appelées, sans écran de fin.
 *   `renforts` (facultatif) : { id: définition } des esprits qu'un effet 'renfort' fait venir (feuille « heros:<id> »).
 *   `arrivee` (facultatif) : { avec, heros } un héros qui rejoint le combat en route (voir creerCombat).
 *   `meteo` (facultatif) : { nom, resume, elements } (voir creerCombat), rappelée sous l'ordre des tours.
 *   `objets` (facultatif) : { liste() → [{ id, nom, description, effet, quantite }], utiliser(id) }
 *     pour la commande « Objets » (l'inventaire reste au monde).
 */
export function creerSceneCombat(jeu, options) {
  const { actions, textes, construireDecor, retourHub } = options;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 4, 13);
  camera.lookAt(0, 1.2, 0);
  const decor = construireDecor(scene);
  const animateur = new Animateur();

  let etat;
  let visuels; // id → { sprite, def, base: Vector3, barre }
  let ui = null;
  let enCours = false;
  let temps = 0; // pour le flottement de la lévitation
  let quitte = false;
  let choixEnAttente = null; // résolveur de la promesse de choix du joueur
  const esprits = new Set(); // esprits invoqués visibles
  const abris = {}; // id du personnage enfermé → { sprite, feuille, abri } de l'esprit qui l'abrite
  let ciblesCliquables = [];

  function preparer() {
    for (const id of Object.keys(abris)) retirerAbri(id);
    for (const v of Object.values(visuels ?? {})) {
      scene.remove(v.sprite.objet);
      v.sprite.liberer();
      if (v.pousse) liberer(v.pousse);
    }
    etat = creerCombat({
      heros: options.heros,
      ennemis: options.ennemis,
      actions,
      hasard: creerHasard(options.graine ?? Date.now()),
      meteo: options.meteo,
      renforts: options.renforts,
      arrivee: options.arrivee,
    });
    visuels = {};
    const posE = positionsEnnemis(options.ennemis);
    const defs = [...options.heros, ...options.ennemis];
    etat.unites.forEach((u, i) => creerVisuel(u, defs[i], u.camp === 'heros' ? (options.heros.length > 3 ? POSITIONS_HEROS_4 : POSITIONS_HEROS)[i] : posE[i - options.heros.length]));
    // Pour déboguer depuis la console du navigateur : pingouinDebug.etat
    if (new URLSearchParams(location.search).has('debug')) window.pingouinDebug = { etat, visuels };
  }

  /** Le sprite d'une unité, posé à sa place. */
  function creerVisuel(u, def, [x, z, altitude = 0]) {
    const taille = TAILLES_CASE[def.taille ?? 'normal'];
    // Vraie feuille fournie par le monde (options.feuilles), sinon sprite provisoire.
    const image = options.feuilles?.[`${u.camp}:${def.id}`] ?? feuilleCombatProvisoire(def, u.camp);
    // Les vraies feuilles ont une 6e ligne « affaibli » (voir formatSprites.js).
    const lignes = image.height / (taille * (image.finesse ?? 1)) > FEUILLE_COMBAT.lignes.length ? [...FEUILLE_COMBAT.lignes, LIGNE_AFFAIBLI] : FEUILLE_COMBAT.lignes;
    const sprite = new SpriteAnime(image, { taille, colonnes: FEUILLE_COMBAT.colonnes, lignes });
    sprite.objet.position.set(x, altitude, z);
    sprite.image = Math.floor(Math.random() * 4); // pour qu'ils ne respirent pas tous en même temps
    sprite.maillage.userData.idUnite = u.id;
    scene.add(sprite.objet);
    visuels[u.id] = { sprite, def, base: sprite.objet.position.clone(), portrait: portrait(image, image.width / FEUILLE_COMBAT.colonnes) };
    if (u.lecture) {
      const livre = (visuels[u.id].livre = creerLivreOuvert());
      livre.position.set(...LIVRE_EN_MAIN);
      sprite.maillage.add(livre);
      sprite.figer(...POSE_LECTURE);
    }
  }

  // ---------- Interface ----------

  function construireUI() {
    ui = { souvenirs: {} };
    ui.racine = el('div', 'combat');
    ui.racine.style.setProperty('--icone-lecture', `url("${imageLecture()}")`);
    // Espace est déjà pris en compte à l'appui (surTouche) : le relâcher ne doit pas cliquer une 2e fois.
    ui.racine.addEventListener('keyup', (e) => e.code === 'Space' && !ui.panneau.el.contains(e.target) && e.preventDefault());
    ui.frise = el('div', 'combat-frise');
    ui.message = el('div', 'combat-message');
    ui.commandes = el('div', 'combat-commandes');
    ui.commandes.hidden = true;
    ui.equipe = el('div', 'combat-equipe');
    ui.etiquettes = el('div', 'combat-etiquettes');
    ui.popups = el('div', 'combat-popups');
    ui.fleche = el('div', 'combat-fleche', '▼');
    ui.fleche.hidden = true;
    ui.racine.append(ui.etiquettes, ui.popups, ui.fleche, ui.frise, ui.message, ui.commandes, ui.equipe);
    jeu.ui.append(ui.racine);
    ui.bulle = installerBulle(ui.racine);
    ui.panneau = creerPanneauEnnemi();
    ui.racine.append(ui.panneau.el);

    ui.lignesEquipe = {};
    ui.barresEnnemis = {};
    for (const u of etat.unites) ajouterFiche(u);
  }

  /** Sa ligne dans l'équipe (nom, PV, PM), ou son étiquette au-dessus de lui pour un ennemi. */
  function ajouterFiche(u) {
    if (u.camp === 'heros') {
      const ligne = el('div', 'membre');
      const nom = el('div', 'membre-nom', u.nom);
      const niveau = u.invocateur ? u.niveau : u.niveau;
      if (niveau) nom.append(el('span', 'membre-niveau', `Nv ${niveau}`));
      const statuts = el('span', 'membre-statuts');
      nom.append(statuts);
      const pv = jauge('PV', 'pv');
      const pm = jauge('PM', 'pm');
      const corps = el('div', 'membre-corps');
      corps.append(nom, pv.el, ...(u.pmMax ? [pm.el] : []));
      ligne.append(teteMembre(u.id), corps);
      ui.equipe.append(ligne);
      ui.lignesEquipe[u.id] = { ligne, pv, pm, statuts };
    } else {
      const bloc = el('div', 'etiquette-ennemi');
      const nom = el('div', '', u.nom);
      const statuts = el('span', 'membre-statuts');
      nom.append(statuts);
      const barre = el('div', 'mini-jauge');
      const { rempli, trace } = interieurJauge(barre);
      const valeur = el('div', 'etiquette-pv');
      bloc.append(nom, barre, valeur);
      // Toucher son nom ouvre son panneau, même pendant le choix d'une cible (toucher l'ennemi lui-même le vise).
      bloc.addEventListener('click', (e) => !e.target.closest('.icone-etat') && ui.panneau.ouvrir(u));
      ui.etiquettes.append(bloc);
      ui.barresEnnemis[u.id] = { bloc, rempli, trace, valeur, statuts };
    }
  }

  /** Le portrait encadré d'un héros ou d'un esprit : 54 px à l'écran, donc 27 ou 54 px de sa feuille (agrandis un nombre entier de fois). */
  function teteMembre(id) {
    const cadre = el('div', 'membre-tete');
    const heros = options.feuilles?.[id];
    cadre.style.setProperty('--couleur', visuels[id].def.couleur);
    const source = heros ? portrait(heros, heros.width / FEUILLE_COMBAT.colonnes, heros.finesse > 1 ? 54 : 27) : visuels[id].portrait;
    if (source) {
      const img = el('img');
      img.src = source;
      img.alt = '';
      cadre.append(img);
    }
    return cadre;
  }

  function jauge(libelle, classe) {
    const conteneur = el('div', `jauge ${classe}`);
    const lib = el('span', 'jauge-lib', libelle);
    const barre = el('div', 'jauge-barre');
    const { rempli, trace } = interieurJauge(barre);
    const valeur = el('span', 'jauge-val');
    conteneur.append(lib, barre, valeur);
    return { el: conteneur, rempli, trace, valeur };
  }

  /** Remplissage d'une jauge, avec sa trace claire qui rattrape la valeur un peu après (dégâts visibles). */
  function interieurJauge(barre) {
    const interieur = el('div', 'jauge-interieur');
    const trace = el('div', 'jauge-trace');
    const rempli = el('div', 'jauge-rempli');
    interieur.append(trace, rempli);
    barre.append(interieur);
    return { rempli, trace };
  }

  function reglerJauge(j, part) {
    const largeur = `${Math.max(0, Math.min(1, part)) * 100}%`;
    j.rempli.style.width = largeur;
    j.trace.style.width = largeur;
  }

  /** Tout ce qui est en cours sur une unité, pour ses icônes (voir creerIcone). */
  function etatsAffiches(u) {
    if (u.pv <= 0) return [];
    const liste = [];
    const pluriel = (n) => `${n} tour${n > 1 ? 's' : ''}`;
    if (u.toursRestants >= 0) {
      liste.push({ icone: 'esprit_invoque', genre: 'neutre', nom: 'Esprit invoqué', aide: u.camp === 'heros' ? 'Se bat avec l\'équipe, puis repart.' : `Se bat aux côtés de ${etat.unites.find((x) => x.modele === u.invocateur).nom}, puis repart.`, tours: u.toursRestants, duree: u.toursRestants ? `Encore ${pluriel(u.toursRestants)}.` : 'C\'est son dernier tour.' });
    }
    if (u.garde?.length) liste.push({ icone: 'protecteur', genre: 'bonus', nom: `Protège ${u.garde.map((id) => unite(etat, id).nom).join(' et ')}`, aide: `Prend tous les dégâts à la place de ${u.garde.map((id) => unite(etat, id).nom).join(' et ')}.`, duree: `S'arrête au prochain tour de ${u.nom}.` });
    const gardien = gardienDe(etat, u);
    if (gardien) liste.push({ icone: 'protege', genre: 'bonus', nom: `Derrière ${gardien.nom}`, aide: `${gardien.nom} prend tous les dégâts à sa place.`, duree: `S'arrête au prochain tour de ${gardien.nom}.` });
    if (u.lecture) liste.push({ icone: 'lecture', genre: 'neutre', nom: 'Lecture', aide: 'Lit un livre en se battant : ne joue qu\'un tour sur deux.', duree: u.lecture === 'lit' ? `Au prochain tour de ${u.nom} : lecture.` : `Au prochain tour de ${u.nom} : à toi de jouer.` });
    if (u.graine) liste.push({ icone: 'poison', genre: 'malus', nom: 'Graine', aide: `Perd ${u.graine.montant} PV chaque fois qu'il joue, et ${unite(etat, u.graine.source).nom} les récupère.`, duree: 'Jusqu\'à la fin du combat.' });
    if (u.protection > 0) liste.push({ icone: 'protege', genre: 'bonus', nom: 'Protection', aide: u.protection >= 1 ? 'Bloque toutes les attaques, tant qu\'on ne brise pas sa garde.' : `Dégâts reçus −${Math.round(u.protection * 100)}\u00a0%, tant qu'on ne la brise pas.` });
    if (u.gardeBrisee) liste.push({ icone: 'protege', genre: 'malus', nom: 'Garde brisée', aide: 'Les coups portent, pour l\'instant.', tours: u.gardeBrisee.tours, duree: `Il la reprend dans ${pluriel(u.gardeBrisee.tours)}.` });
    if (u.envol) liste.push({ icone: 'envol', genre: 'bonus', nom: sousTerre(u.id) ? 'Sous la terre' : 'En vol', aide: 'La plupart des attaques ne peuvent pas l\'atteindre.', duree: u.envol.passages > 1 ? `Agit encore ${u.envol.passages} fois avant de se poser.` : 'Redescend à son prochain tour.' });
    if (estEnrage(u)) liste.push({ icone: 'rage', genre: 'bonus', nom: 'Furie', aide: 'Joue deux fois à chaque tour.', duree: `Jusqu'à la fin du combat${u.doubleAction > 1 ? '' : ', sauf s\'il récupère assez de PV'}.` });
    // Attaque chargée : on voit qui la prépare et qui est visé, pour avoir le temps de se défendre.
    if (u.charge) liste.push({ icone: 'charge', genre: 'bonus', nom: 'Charge une attaque', aide: `Prépare ${actions[u.charge.actionId].nom}.`, duree: 'L\'attaque part à son prochain tour.' });
    const tireur = etat.unites.find((x) => x.charge?.cibleId === u.id);
    if (tireur) liste.push({ icone: 'vise', genre: 'malus', nom: 'Visé !', aide: `${tireur.nom} prépare ${actions[tireur.charge.actionId].nom} et le prend pour cible.`, duree: `L'attaque part au prochain tour de ${tireur.nom}.` });
    for (const { statut, valeur, tours, sabliers } of effetsActifs(u)) {
      const info = STATUTS[statut];
      if (!info) continue;
      const duree = sabliers ? `Encore ${sabliers} passage${sabliers > 1 ? 's' : ''} du sablier.` : !tours ? undefined : tours > 1 ? `S'arrête dans ${tours} tours de ${u.nom}.` : `S'arrête au prochain tour de ${u.nom}.`;
      liste.push({ icone: info.icone, genre: info.genre, nom: info.nom, aide: info.aide(valeur), tours: sabliers ?? tours, duree });
    }
    return liste;
  }

  /** Les icônes d'une unité, redessinées seulement si quelque chose a changé (sinon la bulle ouverte se fermerait). */
  function iconesEtats(conteneur, u) {
    const liste = etatsAffiches(u);
    const cle = JSON.stringify(liste);
    if (conteneur.dataset.cle === cle) return;
    conteneur.dataset.cle = cle;
    conteneur.replaceChildren(...liste.map(creerIcone));
    ui.bulle?.verifier();
  }

  /** Jauge et nombre de PV d'une unité (mis à jour dès que le coup porte). */
  function majPv(u) {
    if (u.camp !== 'heros') {
      const b = ui.barresEnnemis[u.id];
      reglerJauge(b, u.pv / u.pvMax);
      // Les PV en chiffres ne se voient qu'une fois l'ennemi analysé.
      b.valeur.textContent = u.analyse ? `${u.pv}/${u.pvMax} PV` : '';
      ui.panneau.rafraichir(u);
      return;
    }
    const { pv } = ui.lignesEquipe[u.id];
    reglerJauge(pv, u.pv / u.pvMax);
    pv.valeur.textContent = `${u.pv}/${u.pvMax}`;
    // Jauge verte, puis jaune sous la moitié, rouge quand le héros est affaibli.
    pv.el.classList.toggle('moyen', u.pv / u.pvMax < 0.5 && u.pv / u.pvMax >= SEUIL_AFFAIBLI);
    pv.el.classList.toggle('critique', u.pv > 0 && u.pv / u.pvMax < SEUIL_AFFAIBLI);
  }

  function majEquipe() {
    for (const u of etat.unites) {
      if (!visuels[u.id]) continue; // il rejoint le combat, mais n'est pas encore entré en scène
      majPv(u);
      if (u.camp === 'heros') {
        const l = ui.lignesEquipe[u.id];
        reglerJauge(l.pm, u.pmMax ? u.pm / u.pmMax : 0);
        l.pm.valeur.textContent = `${u.pm}/${u.pmMax}`;
        l.ligne.classList.toggle('ko', u.pv <= 0);
        l.ligne.classList.toggle('actif', etat.actifId === u.id);
        iconesEtats(l.statuts, u);
      } else {
        const b = ui.barresEnnemis[u.id];
        b.bloc.classList.toggle('ko', u.pv <= 0);
        iconesEtats(b.statuts, u);
      }
    }
  }

  function majFrise() {
    ui.frise.replaceChildren(el('div', 'frise-titre', 'Ordre des tours'));
    const liste = el('div', 'frise-liste');
    const lectures = Object.fromEntries(etat.unites.map((u) => [u.id, u.lecture]));
    friseAvecSablier(etat, NB_FRISE).forEach((id, i) => {
      if (id === SABLIER) return liste.append(creerJetonSablier());
      const u = unite(etat, id);
      const jeton = el('div', `jeton ${u.camp}${i === 0 && etat.actifId ? ' actif' : ''}`);
      jeton.style.setProperty('--couleur', visuels[id].def.couleur);
      // La tête du personnage ; pour des ennemis du même nom, leur lettre (A, B…) en plus.
      const tete = visuels[id].portrait;
      const lettre = u.nom.match(/ ([A-Z])$/)?.[1];
      if (tete) {
        const img = el('img', 'jeton-tete');
        img.src = tete;
        img.alt = '';
        jeton.append(img);
        if (lettre) jeton.append(el('span', 'jeton-lettre', lettre));
      } else jeton.append(el('span', 'jeton-initiale', u.nom.slice(0, 2) + (lettre ?? '')));
      jeton.title = u.nom;
      if (lectures[id]) {
        // Un tour sur deux, il lit : son jeton porte un petit livre.
        jeton.classList.toggle('lit', lectures[id] === 'lit');
        if (lectures[id] === 'lit') jeton.title = `${u.nom} (lecture)`;
        lectures[id] = lectures[id] === 'lit' ? 'joue' : 'lit';
      }
      if (u.statuts.hate > 0) jeton.classList.add('hate');
      if (u.statuts.lenteur > 0) jeton.classList.add('lenteur');
      liste.append(jeton);
    });
    ui.frise.append(liste);
    if (etat.meteo) ui.frise.append(el('div', 'frise-meteo', `${etat.meteo.nom} : ${etat.meteo.resume}`));
    ui.bulle?.verifier();
  }

  /** Le sablier passe : son jeton file hors de la frise, et les icônes qui viennent de perdre 1 s'allument. */
  async function animerSablier(pertes) {
    const jeton = ui.frise.querySelector('.jeton-sablier:not(.parti)');
    jeton?.classList.add('parti');
    for (const id of new Set(pertes.map((p) => p.cible))) {
      const icones = (ui.lignesEquipe[id] ?? ui.barresEnnemis[id])?.statuts;
      const touches = pertes.filter((p) => p.cible === id).map((p) => STATUTS[p.statut].nom);
      for (const icone of icones?.children ?? []) if (touches.includes(icone.etat.nom)) icone.classList.add('sablier-passe');
    }
    await animateur.attendre(0.45);
  }

  function message(texte) {
    ui.message.textContent = texte;
    ui.message.classList.toggle('visible', Boolean(texte));
  }

  function popup(idUnite, texte, classe) {
    const p = el('div', `popup ${classe}`, texte);
    const v = visuels[idUnite];
    p.monde = v.sprite.objet.position.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.75, 0));
    p.age = 0;
    const e = jeu.rendu.versEcran(p.monde);
    p.style.transform = `translate(${e.x}px, ${e.y}px) translate(-50%, -50%)`;
    ui.popups.append(p);
  }

  function placerHTML(dt) {
    if (!ui) return;
    for (const p of [...ui.popups.children]) {
      p.age += dt;
      const e = jeu.rendu.versEcran(p.monde);
      p.style.transform = `translate(${e.x}px, ${e.y - p.age * 40}px) translate(-50%, -50%)`;
      p.style.opacity = String(Math.max(0, 1 - Math.max(0, p.age - 0.8) / 0.4));
      if (p.age > 1.2) p.remove();
    }
    // Étiquettes des ennemis, de la plus basse à la plus haute : celle qui en couvrirait une autre
    // est remontée juste au-dessus, pour que tous les noms et les PV restent lisibles.
    const etiquettes = Object.entries(ui.barresEnnemis)
      .filter(([, b]) => !b.bloc.classList.contains('ko'))
      .map(([id, { bloc }]) => {
        const v = visuels[id];
        const e = jeu.rendu.versEcran(v.base.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.84, 0)));
        return { bloc, x: e.x, bas: e.y, l: bloc.offsetWidth, h: bloc.offsetHeight };
      })
      .sort((a, b) => b.bas - a.bas);
    etiquettes.forEach((e, i) => {
      for (const autre of etiquettes.slice(0, i)) {
        const memeColonne = Math.abs(e.x - autre.x) < (e.l + autre.l) / 2;
        if (memeColonne && e.bas > autre.bas - autre.h && e.bas - e.h < autre.bas) e.bas = autre.bas - autre.h - 2;
      }
      e.bloc.style.transform = `translate(${e.x}px, ${e.bas}px) translate(-50%, -100%)`;
    });
    if (ui.flecheCible) {
      const v = visuels[ui.flecheCible];
      const e = jeu.rendu.versEcran(v.sprite.objet.position.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.95, 0)));
      ui.fleche.style.transform = `translate(${e.x}px, ${e.y + Math.sin(performance.now() / 120) * 4}px) translate(-50%, -100%)`;
    }
  }

  // ---------- Choix du joueur ----------

  /**
   * Un menu : `options` (nom, detail, aide, desactive, choisir, et `cible` pour un combattant à viser), puis « Retour ».
   * Une seule entrée est choisie à la fois (ui.selection), au clavier comme à la souris.
   */
  function boutons(titre, options, retour) {
    ui.commandes.replaceChildren();
    ui.commandes.append(el('div', 'commandes-titre', titre));
    const aide = el('div', 'commandes-aide');
    const liste = el('div', 'commandes-liste');
    const entrees = [...options, ...(retour ? [{ choisir: retour }] : [])];
    const montrerAide = (i) => (aide.textContent = entrees[i]?.aide ?? '');
    ui.selection = -1;
    ui.selectionner = (i) => {
      if (i < 0 || i === ui.selection) return;
      elements[ui.selection]?.classList.remove('choisie');
      ui.selection = i;
      if (i < options.length) ui.souvenirs[titre] = i; // jamais « Retour » : on ferait des allers-retours
      elements[i].classList.add('choisie');
      elements[i].focus({ preventScroll: true });
      montrerAide(i);
      viser(entrees[i].cible ?? null);
    };
    const elements = entrees.map((opt, i) => {
      const estRetour = i === options.length;
      const b = el('button', estRetour ? 'commande retour' : 'commande', estRetour ? '← Retour' : undefined);
      if (!estRetour) {
        b.append(el('span', 'commande-touche', String(i + 1)), el('span', 'commande-nom', opt.nom));
        if (opt.detail) b.append(el('span', 'commande-detail', opt.detail));
      }
      b.disabled = opt.desactive ?? false;
      b.addEventListener('click', opt.choisir);
      // « pointermove » et pas « pointerenter » : une souris posée là sans bouger ne doit pas voler le curseur du clavier.
      b.addEventListener('pointermove', () => (b.disabled ? montrerAide(i) : ui.selectionner(i)));
      b.addEventListener('pointerleave', () => montrerAide(ui.selection));
      b.addEventListener('focus', () => ui.selectionner(i));
      return b;
    });
    liste.append(...elements.slice(0, options.length));
    ui.commandes.append(liste, aide, ...elements.slice(options.length));
    ui.commandes.append(el('div', 'commandes-clavier', `↑ ↓ choisir · Espace valider${retour ? ' · Échap retour' : ''}`));
    ui.options = options;
    ui.entrees = entrees;
    ui.retour = retour;
    ui.commandes.hidden = false;
    ui.selectionner(entreeDeDepart(entrees, ui.souvenirs[titre]));
  }

  function viser(id) {
    ui.flecheCible = id;
    ui.fleche.hidden = !id;
  }

  function choixJoueur(acteur) {
    return new Promise((resoudre) => {
      choixEnAttente = (choix) => {
        choixEnAttente = null;
        ciblesCliquables = [];
        viser(null);
        ui.commandes.hidden = true;
        resoudre(choix);
      };
      ui.souvenirs = {}; // à chaque tour, le curseur repart d'en haut
      menuActions(acteur);
    });
  }

  /** Une commande qui lance une action (puis le choix de la cible). */
  function commandeAction(acteur, a, retour) {
    // Personne à viser (l'ennemi s'est envolé…) : la commande est grisée.
    const personne = ciblesPossibles(etat, acteur.id, a.id).length === 0;
    const toutAnalyse = a.effet.type === 'analyse' && etat.unites.every((u) => u.camp === acteur.camp || u.pv <= 0 || u.analyse);
    return {
      nom: a.nom,
      detail: a.epuisee ? 'déjà servi' : a.espritEnPlace ? `${a.espritEnPlace} est là` : a.enRepos ? `se repose ${a.toursRepos} tour${a.toursRepos > 1 ? 's' : ''}` : a.bloquee ? 'bloqué ce tour' : toutAnalyse ? 'déjà analysé' : personne ? 'hors d\'atteinte' : a.cout ? `${a.cout} PM` : '',
      aide: a.description,
      desactive: !a.utilisable || personne,
      choisir: () => menuCibles(acteur, a, retour),
    };
  }

  /** Toutes les actions rangées dans un menu (et ses sous-menus). */
  function actionsDesMenus(menus) {
    return menus.flatMap((m) => (m.sous ? actionsDesMenus(m.sous) : m.actions ?? []));
  }

  /**
   * Une commande qui ouvre un menu (« Magie », « Invocation » → « Clé d'or »…).
   * Un menu sans rien d'utilisable reste visible, grisé (techniques pas encore apprises).
   */
  function commandeMenu(acteur, menu, parId, retour) {
    const contenu = actionsDesMenus([menu]).filter((id) => parId[id]);
    const ouvrir = () => {
      const revenir = () => ouvrir();
      const opts = menu.sous
        ? menu.sous.map((m) => commandeMenu(acteur, m, parId, revenir))
        : contenu.map((id) => commandeAction(acteur, parId[id], revenir));
      boutons(menu.nom, opts, retour);
    };
    return {
      nom: menu.nom,
      detail: contenu.length ? '›' : '—',
      aide: contenu.length ? menu.aide ?? '' : menu.aideVide ?? menu.aide ?? 'Rien à utiliser pour l\'instant.',
      desactive: contenu.length === 0,
      sousMenu: true,
      choisir: ouvrir,
    };
  }

  /**
   * Menu principal du tour d'un héros. Avec des menus (données du héros) :
   * Attaque, ses menus (Magie, Compétences, Invocation…), Objets, Défense.
   * Sans menus : toutes ses actions à la suite, puis Objets et Défense.
   */
  function menuActions(acteur) {
    ciblesCliquables = [];
    viser(null);
    const retour = () => menuActions(acteur);
    const disponibles = actionsDisponibles(etat, acteur.id);
    const parId = Object.fromEntries(disponibles.map((a) => [a.id, a]));
    let opts;
    if (acteur.menus) {
      const ranges = new Set([...actionsDesMenus(acteur.menus), acteur.attaque, 'defense']);
      opts = [
        ...(parId[acteur.attaque] ? [commandeAction(acteur, { ...parId[acteur.attaque], nom: 'Attaque', description: `${parId[acteur.attaque].nom} : ${parId[acteur.attaque].description}` }, retour)] : []),
        ...acteur.menus.map((m) => commandeMenu(acteur, m, parId, retour)),
        ...disponibles.filter((a) => !ranges.has(a.id)).map((a) => commandeAction(acteur, a, retour)),
        ...(parId.defense ? [commandeAction(acteur, parId.defense, retour)] : []),
      ];
    } else {
      opts = disponibles.map((a) => commandeAction(acteur, a, retour));
    }
    if (options.objets) {
      const sac = options.objets.liste().filter((o) => o.quantite > 0);
      const defense = opts.findIndex((o) => o.nom === parId.defense?.nom);
      const commande = {
        nom: 'Objets',
        detail: sac.length ? '' : 'vide',
        aide: 'Utiliser une potion ou un éther sur un allié.',
        desactive: sac.length === 0,
        sousMenu: true,
        choisir: () => menuObjets(acteur),
      };
      if (defense >= 0) opts.splice(defense, 0, commande);
      else opts.push(commande);
    }
    if (options.fuir) {
      opts.push({
        nom: textes.fuir ?? 'Fuir',
        aide: textes.aideFuir ?? '',
        choisir: () => choixEnAttente?.({ acteurId: acteur.id, fuite: true }),
      });
    }
    boutons(`Tour de ${acteur.nom}`, opts, null);
  }

  function menuObjets(acteur) {
    ciblesCliquables = [];
    viser(null);
    const opts = options.objets
      .liste()
      .filter((o) => o.quantite > 0)
      .map((o) => ({
        nom: o.nom,
        detail: `× ${o.quantite}`,
        aide: o.description,
        choisir: () => menuCiblesObjet(acteur, o),
      }));
    boutons('Objets', opts, () => menuActions(acteur));
  }

  function menuCiblesObjet(acteur, objet) {
    const ids = ciblesObjet(etat, acteur.id);
    const choisir = (id) => choixEnAttente({ acteurId: acteur.id, objet, cibleId: id });
    ciblesCliquables = ids.map((id) => ({ id, maillage: visuels[id].sprite.maillage, choisir: () => choisir(id) }));
    const opts = ids.map((id) => {
      const u = unite(etat, id);
      return {
        nom: u.nom,
        detail: objet.effet.partPm && !objet.effet.pv ? `${u.pm}/${u.pmMax} PM` : `${u.pv}/${u.pvMax} PV`,
        cible: id,
        choisir: () => choisir(id),
      };
    });
    boutons(`${objet.nom} : sur qui ?`, opts, () => menuObjets(acteur));
  }

  function menuCibles(acteur, action, retour = () => menuActions(acteur)) {
    const ids = ciblesPossibles(etat, acteur.id, action.id);
    if (['soi', 'tous_ennemis', 'tous_allies', 'tous'].includes(action.cible) || ids.length === 1) {
      // Pas de choix à faire : on lance directement.
      choixEnAttente({ acteurId: acteur.id, actionId: action.id, cibleId: ids[0] });
      return;
    }
    ciblesCliquables = ids.map((id) => ({
      id,
      maillage: visuels[id].sprite.maillage,
      choisir: () => choixEnAttente({ acteurId: acteur.id, actionId: action.id, cibleId: id }),
    }));
    const opts = ids.map((id) => {
      const u = unite(etat, id);
      return {
        nom: u.nom,
        detail: u.camp === acteur.camp || u.analyse ? `${u.pv}/${u.pvMax} PV` : '',
        cible: id,
        choisir: () => choixEnAttente({ acteurId: acteur.id, actionId: action.id, cibleId: id }),
      };
    });
    boutons(`${action.nom} : sur qui ?`, opts, retour);
  }

  function surPointeur(e) {
    const rayon = jeu.rendu.rayon(e);
    if (!choixEnAttente || ciblesCliquables.length === 0) return montrerEnnemi(rayon);
    const touches = rayon.intersectObjects(ciblesCliquables.map((c) => c.maillage), false);
    // alphaTest ne s'applique pas au lancer de rayon : on prend la cible la plus proche.
    const t = touches[0];
    if (t) ciblesCliquables.find((c) => c.maillage === t.object)?.choisir();
  }

  /** Hors du choix d'une cible, toucher un ennemi ouvre son panneau, et toucher ailleurs le ferme. */
  function montrerEnnemi(rayon) {
    const ennemis = etat.unites.filter((u) => u.camp === 'ennemis' && u.pv > 0 && visuels[u.id].sprite.objet.visible);
    const touche = rayon.intersectObjects(ennemis.map((u) => visuels[u.id].sprite.maillage), false)[0];
    if (touche) ui.panneau.ouvrir(unite(etat, touche.object.userData.idUnite));
    else ui.panneau.fermer();
  }

  function surDeplacement(e) {
    if (!choixEnAttente || ciblesCliquables.length === 0) return;
    const t = jeu.rendu.rayon(e).intersectObjects(ciblesCliquables.map((c) => c.maillage), false)[0];
    if (t) ui.selectionner(ui.options.findIndex((opt) => opt.cible === t.object.userData.idUnite));
  }

  /**
   * Tout le combat se joue au clavier : flèches ou ZQSD pour choisir, Espace ou Entrée pour valider, Échap pour revenir.
   * Dans un menu, gauche revient et droite ouvre ; pour viser quelqu'un, les quatre directions changent de cible.
   */
  function surTouche(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // Cmd+S, Ctrl+Z… : au navigateur
    if (e.key === 'Escape' && ui?.panneau.id) return ui.panneau.fermer();
    const direction = ['haut', 'bas', 'gauche', 'droite'].find((d) => jeu.entrees.est(e, d));
    const valider = jeu.entrees.est(e, 'valider');
    // Un autre bouton atteint avec Tab (fermer le panneau d'un ennemi…) garde sa validation normale.
    if (valider && ui?.panneau.el.contains(document.activeElement)) return;
    if (direction || valider) e.preventDefault(); // ni défilement de la page, ni double clic du navigateur
    const fin = ui?.racine.querySelector('.combat-fin');
    if (fin) return toucheDeFin(fin, direction, valider && !e.repeat);
    if (!ui?.options || ui.commandes.hidden) return;
    const n = Number.parseInt(e.key, 10);
    const choisie = ui.entrees[ui.selection];
    const viseQuelquUn = ui.options.some((opt) => opt.cible);
    if (n >= 1 && n <= ui.options.length) {
      const opt = ui.options[n - 1];
      if (!opt.desactive) opt.choisir();
    } else if (valider) {
      // Une touche restée enfoncée ne valide qu'une fois : elle ne traverse pas les menus.
      if (!e.repeat) choisie?.choisir();
    } else if (direction === 'haut' || direction === 'bas' || (direction && viseQuelquUn)) {
      ui.selectionner(entreeVoisine(ui.entrees, ui.selection, direction === 'bas' || direction === 'droite' ? 1 : -1));
    } else if (direction === 'droite') {
      if (!e.repeat && choisie?.sousMenu) choisie.choisir();
    } else if ((direction === 'gauche' && !e.repeat) || e.key === 'Escape' || e.key === 'Backspace') {
      ui.retour?.();
    }
  }

  /** Victoire ou défaite : les flèches passent d'un bouton à l'autre, Espace ou Entrée valide. */
  function toucheDeFin(fin, direction, valider) {
    const liste = [...fin.querySelectorAll('button')];
    const ici = liste.indexOf(document.activeElement);
    if (direction) liste[entreeVoisine(liste, ici, direction === 'bas' || direction === 'droite' ? 1 : -1)]?.focus({ preventScroll: true });
    else if (valider) (liste[ici] ?? liste[0])?.click();
  }

  /**
   * Pose au repos : la garde normale, ou, quand les PV sont dans le rouge (moins de 25 %),
   * le personnage affaibli (ligne « affaibli » si la feuille en a une, sinon 2e image de la ligne « ko »).
   */
  function poseAuRepos(u) {
    const sprite = visuels[u.id].sprite;
    // Dans l'horloge : à demi transparent. Malade : à moitié à terre.
    sprite.opacite = u.statuts.horloge > 0 && !abris[u.id] ? 0.55 : 1;
    if (u.pv / u.pvMax >= SEUIL_AFFAIBLI && !(u.statuts.malade > 0)) {
      // Entre deux pages : le nez dans son livre jusqu'à ce que ce soit à lui de jouer.
      if (u.lecture === 'joue' && etat.actifId !== u.id) sprite.figer(...POSE_LECTURE);
      else sprite.jouer('attente');
    }
    else if (sprite.lignes.includes(LIGNE_AFFAIBLI)) sprite.jouer(LIGNE_AFFAIBLI);
    else sprite.figer('ko', 1);
  }

  // ---------- Animations des événements ----------

  /** L'endroit d'où un combattant frappe une cible. */
  function devant(v, idCible) {
    const arrivee = v.base.clone().lerp(visuels[idCible].base, 0.55);
    arrivee.x += v.base.x > 0 ? 1.0 : -1.0;
    return arrivee;
  }

  async function avancerVers(idActeur, idCible, aller = true, duree = 0.38) {
    const v = visuels[idActeur];
    const depart = v.base;
    const arrivee = devant(v, idCible);
    const [de, vers] = aller ? [depart, arrivee] : [arrivee, depart];
    await animateur.interpoler(duree, (t) => v.sprite.objet.position.lerpVectors(de, vers, t), lineaire);
  }

  /** Coups de poing en rafale : il va d'une cible à l'autre et frappe chacune. Renvoie quand le coup porte. */
  async function frapper(idActeur, idCible) {
    const v = visuels[idActeur];
    const depart = v.sprite.objet.position.clone();
    const arrivee = devant(v, idCible);
    if (depart.distanceTo(arrivee) > 0.05) await animateur.interpoler(0.18, (t) => v.sprite.objet.position.lerpVectors(depart, arrivee, t), lineaire);
    v.sprite.jouer('attaque', { redemarrer: true });
    await animateur.attendre(0.35);
  }

  /** En boule, il rebondit d'une cible à l'autre : le sol tremble à chaque choc. */
  async function rebondir(idActeur, idCible) {
    const v = visuels[idActeur];
    const depart = v.sprite.objet.position.clone();
    const arrivee = visuels[idCible].base.clone().add(new THREE.Vector3(v.base.x > 0 ? 0.5 : -0.5, 0, 0.1));
    v.sprite.jouer('magie', { redemarrer: true });
    await animateur.interpoler(0.42, (t) => {
      v.sprite.objet.position.lerpVectors(depart, arrivee, t);
      v.sprite.objet.position.y += Math.sin(t * Math.PI) * 2.2;
    }, lineaire);
    impactTerre([idCible], 0.7);
  }

  async function encaisser(evt) {
    const v = visuels[evt.cible];
    majPv(unite(etat, evt.cible));
    v.sprite.jouer('degats', { redemarrer: true });
    popup(evt.cible, String(evt.montant), evt.faiblesse || evt.critique ? 'degats faiblesse' : 'degats');
    if (evt.faiblesse) popup(evt.cible, 'Faiblesse !', 'info');
    else if (evt.critique) popup(evt.cible, 'Critique !', 'info');
    else if (evt.resiste) popup(evt.cible, 'Résiste', 'info');
    const base = v.sprite.objet.position.clone();
    await animateur.interpoler(0.5, (t) => {
      v.sprite.eclat = (1 - t) * 0.9;
      v.sprite.objet.position.x = base.x + Math.sin(t * 40) * 0.08 * (1 - t);
    });
    v.sprite.objet.position.copy(base);
  }

  /** Couleur d'un effet (particules). */
  function couleurEffet(effet) {
    if (effet.couleur) return new THREE.Color(effet.couleur).getHex();
    if (effet.type === 'degats') return COULEURS_ELEMENTS[effet.element] ?? 0xffffff;
    if (effet.type === 'soin') return 0x8dffb0;
    if (effet.type === 'graine') return 0x7ed957;
    if (effet.type === 'charge') return couleurEffet(effet.puis);
    if (['renfort', 'hasard'].includes(effet.type)) return 0xffe48a;
    if (effet.type === 'analyse') return 0x9fe3ff;
    return STATUTS[effet.statut]?.couleur ?? 0xffffff;
  }

  /** Flammes (ou autre élément) qui montent autour d'un point : poing enflammé, impact… */
  function flammes(position, element, force = 1) {
    const couleurs = element === 'feu' ? [0xff4a1a, 0xffb02a, 0xffe070] : [COULEURS_ELEMENTS[element] ?? 0xffffff];
    return Promise.all(
      couleurs.map((couleur, i) =>
        gerbe(scene, animateur, position, {
          couleur,
          nombre: Math.round(32 * force),
          vitesse: 1.1 + i * 0.4,
          gravite: 3.5,
          taille: 0.32 - i * 0.06,
          duree: 0.6 + i * 0.1,
        }),
      ),
    );
  }

  /** Un petit projectile de feu tombe du ciel sur une cible (pluie de coups). */
  async function projectile(id, couleur) {
    const v = visuels[id];
    const vers = v.base.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.5, 0.2));
    const de = vers.clone().add(new THREE.Vector3(v.base.x > 0 ? -2 : 2, 4.5, 0));
    const boule = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: couleur }));
    scene.add(boule);
    await animateur.interpoler(0.24, (t) => {
      boule.position.lerpVectors(de, vers, t);
      boule.rotation.z = t * 9;
    }, lineaire);
    scene.remove(boule);
    boule.geometry.dispose();
    boule.material.dispose();
  }

  /** Ce que fait un mot magique en touchant sa cible, selon son élément. */
  function impactMot(v, element) {
    const corps = v.base.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.35, 0.2));
    if (element === 'feu') flammes(corps, 'feu', 2);
    else if (element === 'foudre') eclair(scene, animateur, v.base, COULEURS_ELEMENTS.foudre);
    else if (element === 'terre') {
      // Des éclats de roche qui retombent, et de la poussière au sol.
      gerbe(scene, animateur, corps, { couleur: COULEURS_ELEMENTS.terre, nombre: 60, vitesse: 4, gravite: 9, taille: 0.3 });
      gerbe(scene, animateur, v.base.clone().add(new THREE.Vector3(0, 0.1, 0.3)), { couleur: 0xd8c8a8, nombre: 40, vitesse: 2.6, gravite: 0.5, taille: 0.35 });
    }
  }

  /** Le sol tremble : la caméra est secouée, de moins en moins fort, puis revient à sa place. */
  function secouer(force = 0.12, duree = 0.5) {
    return animateur.interpoler(duree, (t) => {
      camera.position.set(Math.sin(t * 60) * force * (1 - t), 4 + Math.sin(t * 47) * force * (1 - t), 13);
    }, lineaire);
  }

  /** Un choc de terre : les rochers jaillissent sous chaque cible, et le sol tremble. */
  function impactTerre(ids, force = 1) {
    secouer(0.09 * force);
    return Promise.all(ids.map((id) => jaillirRochers(scene, animateur, visuels[id].base, { force })));
  }

  /** Séisme : un bond sur place, puis il frappe le sol des deux poings. */
  async function frapperLeSol(id) {
    const { sprite, base } = visuels[id];
    sprite.jouer('magie', { redemarrer: true });
    await animateur.interpoler(0.4, (t) => (sprite.objet.position.y = base.y + Math.sin(t * Math.PI / 2) * 0.9), lineaire);
    sprite.jouer('attaque', { redemarrer: true });
    await animateur.interpoler(0.18, (t) => (sprite.objet.position.y = base.y + (1 - t * t) * 0.9), lineaire);
    sprite.objet.position.copy(base);
    gerbe(scene, animateur, base.clone().add(new THREE.Vector3(0, 0.1, 0.4)), { couleur: 0x8a7258, nombre: 50, vitesse: 3, gravite: 3, taille: 0.3 });
  }

  /** Un filet de cordes tombe sur une cible et se resserre. */
  async function lancerFilet(id, couleur) {
    const v = visuels[id];
    const points = [];
    // Des cordes en diagonale, dans les deux sens, coupées aux bords d'un carré de côté 1.
    for (let c = -0.8; c <= 0.81; c += 0.2) {
      const [x1, x2] = [Math.max(-0.5, c - 0.5), Math.min(0.5, c + 0.5)];
      points.push(x1, c - x1, 0, x2, c - x2, 0, x1, x1 - c, 0, x2, x2 - c, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const filet = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: couleur, transparent: true }));
    const h = v.sprite.hauteur;
    scene.add(filet);
    await animateur.interpoler(0.45, (t) => {
      filet.position.copy(v.base).add(new THREE.Vector3(0, h * 0.45 + (1 - t) * 2.4, 0.35));
      filet.scale.setScalar(h * (1.5 - t * 0.45));
    });
    await animateur.interpoler(0.6, (t) => (filet.material.opacity = 1 - t));
    scene.remove(filet);
    geo.dispose();
    filet.material.dispose();
  }

  /** L'action qu'il prépare hors d'atteinte se passe-t-elle sous la terre (`visuel: 'tunnel'`) ? */
  const sousTerre = (id, actionId = unite(etat, id).envol?.actionId) => actions[actionId]?.visuel === 'tunnel';

  /** Il s'enfonce dans le sol (`sens` 1) ou en ressort (-1), en `place` : la terre vole autour de lui. */
  async function creuser(id, place, sens) {
    const v = visuels[id];
    const fond = v.sprite.hauteur * 1.1;
    const y = (t) => place.y - fond * (sens > 0 ? t * t : (1 - t) * (1 - t));
    v.sprite.jouer(sens > 0 ? 'magie' : 'attaque', { redemarrer: true });
    if (sens > 0) await animateur.attendre(0.25);
    secouer(0.06, 0.6);
    for (const couleur of [0x8a6a48, 0x5a4230]) gerbe(scene, animateur, place.clone().add(new THREE.Vector3(0, 0.1, 0.3)), { couleur, nombre: 55, vitesse: 3.4, gravite: 7, taille: 0.3 });
    v.sprite.ombre.visible = false;
    v.sprite.objet.position.set(place.x, y(0), place.z);
    v.sprite.objet.visible = true;
    v.sprite.opacite = 1;
    await animateur.interpoler(sens > 0 ? 0.45 : 0.3, (t) => (v.sprite.objet.position.y = y(t)), lineaire);
    v.sprite.objet.visible = sens < 0;
    v.sprite.ombre.visible = sens < 0;
  }

  /** S'envoler (Vol, Poisson…) : le sprite monte et s'efface jusqu'à son retour. */
  async function senvoler(id) {
    const v = visuels[id];
    if (sousTerre(id)) return creuser(id, v.base, 1);
    v.sprite.jouer('magie', { redemarrer: true });
    await animateur.attendre(0.3);
    const depart = v.base.clone();
    await animateur.interpoler(0.6, (t) => {
      v.sprite.objet.position.set(depart.x + t * 0.6, depart.y + t * t * 5, depart.z);
      v.sprite.opacite = 1 - t;
    });
    v.sprite.objet.visible = false;
  }

  /** Retour d'un envol : redescend sur la cible (attaque) ou à sa place (soin). */
  async function redescendre(id, cibleId, attaque, actionId) {
    const v = visuels[id];
    const arrivee = attaque ? v.base.clone().lerp(visuels[cibleId].base, 0.55) : v.base.clone();
    if (attaque) arrivee.x += v.base.x > 0 ? 1.0 : -1.0;
    if (sousTerre(id, actionId)) return creuser(id, arrivee, -1);
    v.sprite.objet.visible = true;
    v.sprite.jouer(attaque ? 'attaque' : 'magie', { redemarrer: true });
    await animateur.interpoler(0.45, (t) => {
      v.sprite.objet.position.set(arrivee.x, arrivee.y + (1 - t) * (1 - t) * 5, arrivee.z);
      v.sprite.opacite = t;
    });
    v.sprite.opacite = 1;
  }

  /** Il passe au-dessus de sa cible sans se poser, et laisse tomber son cadeau (Poisson volant). */
  async function survoler(id, cibleId, couleur) {
    const v = visuels[id];
    const vc = visuels[cibleId];
    const sens = v.base.x > 0 ? 1 : -1;
    // À côté de la cible, sauf au-dessus de lui-même ; assez bas pour rester à l'écran.
    const x = vc.base.x + (cibleId === id ? 0 : 0.7 * sens);
    v.sprite.objet.visible = true;
    v.sprite.jouer('magie', { redemarrer: true });
    await animateur.interpoler(0.45, (t) => {
      v.sprite.objet.position.set(x + (1 - t) * 1.6 * sens, HAUTEUR_SURVOL + (1 - t) * (1 - t) * 3, vc.base.z);
      v.sprite.opacite = t;
    });
    const de = new THREE.Vector3(x, HAUTEUR_SURVOL + v.sprite.hauteur * 0.25, vc.base.z + 0.3);
    const vers = vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.45, 0.3));
    await laisserTomber(scene, animateur, de, vers, couleur);
  }

  /** Il repart dans les airs après son passage. */
  async function remonter(id) {
    const v = visuels[id];
    const depart = v.sprite.objet.position.clone();
    await animateur.interpoler(0.45, (t) => {
      v.sprite.objet.position.set(depart.x, depart.y + t * t * 3, depart.z);
      v.sprite.opacite = 1 - t;
    });
    v.sprite.objet.visible = false;
  }

  /**
   * Un esprit invoqué (Aquarius, Plue…) apparaît derrière le héros, le temps de l'action.
   * `invocation` : { id, nom, couleur, cheveux, taille?, position? } (sprite provisoire sans feuille « esprit:<id> »).
   */
  async function apparaitreEsprit(idActeur, invocation) {
    const va = visuels[idActeur];
    const image = options.feuilles?.[`esprit:${invocation.id}`] ?? feuilleCombatProvisoire(invocation, 'heros');
    const sprite = new SpriteAnime(image, { taille: TAILLES_CASE[invocation.taille ?? 'normal'], colonnes: FEUILLE_COMBAT.colonnes, lignes: FEUILLE_COMBAT.lignes });
    const sens = va.base.x > 0 ? 1 : -1;
    // Derrière le héros, ou devant lui (côté ennemis, un peu plus près de la caméra) : `position: "devant"`.
    const decalage = invocation.position === 'devant' ? new THREE.Vector3(-1.4 * sens, 0, 0.7) : new THREE.Vector3(1.3 * sens, 0, -0.4);
    sprite.objet.position.copy(va.base).add(decalage);
    sprite.opacite = 0;
    scene.add(sprite.objet);
    esprits.add(sprite);
    gerbe(scene, animateur, sprite.objet.position.clone().add(new THREE.Vector3(0, 0.3, 0)), { couleur: 0xfff1a8, nombre: 40, vitesse: 1.8, gravite: -2 });
    await animateur.interpoler(0.4, (t) => (sprite.opacite = t));
    sprite.jouer('magie', { redemarrer: true });
    return async () => {
      // Les vraies feuilles d'esprit ont leur disparition dans la ligne « ko » (étincelles).
      if (options.feuilles?.[`esprit:${invocation.id}`]) {
        sprite.jouer('ko', { redemarrer: true });
        await animateur.attendre(0.6);
      }
      await animateur.interpoler(0.5, (t) => (sprite.opacite = 1 - t));
      scene.remove(sprite.objet);
      esprits.delete(sprite);
      sprite.liberer();
    };
  }

  /** L'esprit qui abrite les personnages en lui (s'il a sa vraie feuille) : { feuille, abri }, ou null. */
  function espritAbri() {
    const invocation = Object.values(actions).find((a) => a.effet.statut === 'horloge' && a.invocation?.abri)?.invocation;
    const feuille = invocation && options.feuilles?.[`esprit:${invocation.id}`];
    return feuille ? { feuille, abri: invocation.abri, taille: TAILLES_CASE[invocation.taille ?? 'normal'] } : null;
  }

  /** Le bas de la vitre, dans la scène : là où se tient le personnage abrité. */
  function placeDansAbri(base, { abri, taille }) {
    const [x, y, l, h] = abri.vitre;
    const pixel = abri.echelle / PIXELS_PAR_UNITE;
    return base.clone().add(new THREE.Vector3((x + l / 2 - taille / 2) * pixel, (taille - y - h) * pixel, 0));
  }

  /** L'esprit apparaît derrière le personnage, qui s'accroupit et entre en lui. */
  async function entrerDansAbri(id) {
    const e = espritAbri();
    if (!e || abris[id]) return;
    const v = visuels[id];
    const heros = v.sprite;
    const sprite = new SpriteAnime(e.feuille, { taille: e.taille * e.abri.echelle, colonnes: FEUILLE_COMBAT.colonnes, lignes: FEUILLE_COMBAT.lignes });
    abris[id] = { ...e, sprite };
    // Il éclaire un peu ce qu'il montre : le haut de la scène est sombre, et le personnage doit se voir derrière la vitre.
    sprite.materiau.emissiveMap = sprite.texture;
    sprite.eclat = 0.45;
    sprite.objet.position.copy(v.base).add(new THREE.Vector3(0, 0, -0.1));
    sprite.opacite = 0;
    scene.add(sprite.objet);
    esprits.add(sprite);
    const affaibli = heros.lignes.includes(LIGNE_AFFAIBLI);
    heros.opacite = 1;
    heros.figer(affaibli ? LIGNE_AFFAIBLI : 'ko', affaibli ? 0 : 1);
    sprite.jouer('magie', { redemarrer: true });
    await animateur.interpoler(0.4, (t) => (sprite.opacite = t));
    await animateur.attendre(0.4);
    // La case de sa pose à genoux, pour le dessiner derrière la vitre.
    const { image } = heros.texture;
    const taille = image.width / heros.colonnes;
    const pose = { image, x: heros.image * taille, y: heros.lignes.indexOf(heros.animation) * taille, taille };
    const vers = placeDansAbri(v.base, e);
    const petit = REDUCTION_ABRI * e.abri.echelle;
    await animateur.interpoler(0.45, (t) => {
      heros.objet.position.lerpVectors(v.base, vers, t);
      heros.objet.scale.setScalar(1 + (petit - 1) * t);
    });
    sprite.changerFeuille(feuilleAvecAbrite({ feuille: e.feuille, colonnes: FEUILLE_COMBAT.colonnes, taille: e.taille, abri: e.abri, heros: pose }));
    sprite.jouer('attente');
    heros.objet.visible = false;
    heros.objet.position.copy(v.base);
    heros.objet.scale.setScalar(1);
  }

  /** Le personnage ressort à sa place, et l'esprit repart. */
  async function sortirDeLAbri(id) {
    const a = abris[id];
    if (!a) return;
    const v = visuels[id];
    const de = placeDansAbri(v.base, a);
    const petit = REDUCTION_ABRI * a.abri.echelle;
    a.sprite.changerFeuille(a.feuille);
    v.sprite.objet.visible = true;
    await animateur.interpoler(0.45, (t) => {
      v.sprite.objet.position.lerpVectors(de, v.base, t);
      v.sprite.objet.scale.setScalar(petit + (1 - petit) * t);
    });
    a.sprite.jouer('ko', { redemarrer: true });
    await animateur.attendre(0.6);
    await animateur.interpoler(0.4, (t) => (a.sprite.opacite = 1 - t));
    retirerAbri(id);
  }

  function retirerAbri(id) {
    const { sprite } = abris[id];
    delete abris[id];
    scene.remove(sprite.objet);
    esprits.delete(sprite);
    sprite.liberer();
  }

  /** La place d'un esprit venu se battre : derrière celui qui l'a invoqué. */
  function placeDe(u) {
    const { base } = Object.entries(visuels).find(([id]) => unite(etat, id).modele === u.invocateur && !unite(etat, id).invocateur)[1];
    if (u.camp === 'ennemis') return [base.x + DERRIERE_ENNEMI[0], base.z + DERRIERE_ENNEMI[1]];
    return placeRenfort([base.x, base.z]);
  }

  /** Un héros resté en arrière arrive en courant, et prend sa place dans l'équipe. */
  async function rejoindreLeCombat(id) {
    const u = unite(etat, id);
    const rang = etat.unites.filter((x) => x.camp === 'heros' && !x.invocateur).indexOf(u);
    creerVisuel(u, options.arrivee.heros, POSITIONS_HEROS[rang]);
    ajouterFiche(u);
    majEquipe();
    message(`${u.nom} rejoint le combat !`);
    const { sprite, base } = visuels[id];
    await animateur.interpoler(0.7, (t) => sprite.objet.position.set(base.x + (1 - t) * 6, base.y + Math.abs(Math.sin(t * Math.PI * 3)) * 0.35, base.z), lineaire);
    sprite.objet.position.copy(base);
    sprite.jouer('magie', { redemarrer: true });
    gerbe(scene, animateur, base.clone().add(new THREE.Vector3(0, 0.3, 0.2)), { couleur: 0xffb02a, nombre: 70, vitesse: 2.6, gravite: 1 });
    await animateur.attendre(1);
  }

  /** Un esprit vient se battre : il apparaît dans une gerbe d'étoiles, avec sa ligne dans l'équipe. */
  async function entrerEnRenfort(id) {
    const u = unite(etat, id);
    creerVisuel(u, options.renforts[u.modele], placeDe(u));
    ajouterFiche(u);
    majEquipe();
    const { sprite, base } = visuels[id];
    sprite.opacite = 0;
    for (const [y, nombre] of [[0.2, 60], [1.6, 40]]) gerbe(scene, animateur, base.clone().add(new THREE.Vector3(0, y, 0.2)), { couleur: 0xffe48a, nombre, vitesse: 2.4, gravite: -2 });
    await animateur.interpoler(0.6, (t) => (sprite.opacite = t));
    sprite.jouer('magie', { redemarrer: true });
    await animateur.attendre(0.7);
  }

  /** Il se place devant celui qu'il protège, et y reste jusqu'à son prochain tour. */
  async function prendreLaGarde(id, proteges) {
    // Devant son invocatrice si elle est protégée, sinon devant la première.
    const { invocateur } = unite(etat, id);
    const protege = proteges.find((p) => unite(etat, p).modele === invocateur) ?? proteges[0];
    const v = visuels[id];
    v.sprite.jouer('magie', { redemarrer: true });
    await animateur.attendre(0.5);
    await deplacer(v, visuels[protege].base.clone().add(new THREE.Vector3(...DEVANT_PROTEGE)));
    for (const p of proteges) popup(p, unite(etat, p).genre === 'feminin' ? 'Protégée !' : 'Protégé !', 'statut defense');
    await gerbe(scene, animateur, v.base.clone().add(new THREE.Vector3(0, 0.4, 0.2)), { couleur: 0xff8fc0, nombre: 45, vitesse: 2, gravite: -1.5 });
  }

  /** Change la place d'un combattant sur le terrain. */
  async function deplacer(v, vers) {
    const de = v.base.clone();
    v.base.copy(vers);
    await animateur.interpoler(0.4, (t) => v.sprite.objet.position.lerpVectors(de, vers, t));
  }

  /** Un esprit qui ne protège plus personne reprend sa place. */
  async function finirLaGarde(u) {
    if (!u.invocateur || u.garde) return;
    const v = visuels[u.id];
    const [x, z] = placeDe(u);
    const place = new THREE.Vector3(x, 0, z);
    if (!v.base.equals(place)) await deplacer(v, place);
  }

  /** Il s'en va (dernier tour joué, ou K.O.) : il s'efface, et sa ligne aussi. */
  async function repartir(id) {
    const { sprite, base } = visuels[id];
    if (unite(etat, id).parti) message(`${unite(etat, id).nom} repart dans le monde des esprits.`);
    gerbe(scene, animateur, base.clone().add(new THREE.Vector3(0, 1.2, 0.2)), { couleur: 0xffe48a, nombre: 60, vitesse: 2, gravite: -2 });
    await animateur.interpoler(0.6, (t) => (sprite.opacite = 1 - t));
    sprite.objet.visible = false;
    ui.lignesEquipe[id]?.ligne.remove();
  }

  /** Anime les conséquences d'une action sur les cibles (dégâts, soins, statuts…). */
  async function animerEffets(suite, { couleur, physique }) {
    const coups = [];
    for (const evt of suite) {
      const vc = evt.cible ? visuels[evt.cible] : null;
      if (evt.type === 'degats') {
        if (!physique) {
          coups.push(
            gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.5, 0.2)), { couleur, nombre: 45, vitesse: 3.5 }),
          );
        }
        coups.push(encaisser(evt));
      } else if (evt.type === 'absorbe') {
        // L'élément le soigne (Natsu mange le feu).
        popup(evt.cible, 'Absorbe !', 'info');
        coups.push(
          animateur.attendre(0.3).then(() => {
            if (evt.pm) popup(evt.cible, `+${evt.pm} PM`, 'gain pm');
            if (evt.pv) setTimeout(() => popup(evt.cible, `+${evt.pv} PV`, 'gain pv'), 250);
            return gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.4, 0.1)), {
              couleur: 0xffa040,
              nombre: 30,
              vitesse: 1.2,
              gravite: -1.5,
            });
          }),
        );
      } else if (evt.type === 'soin' || evt.type === 'pm') {
        popup(evt.cible, evt.type === 'soin' ? `+${evt.montant} PV` : `+${evt.montant} PM`, evt.type === 'soin' ? 'gain pv' : 'gain pm');
        coups.push(
          gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, 0.2, 0.1)), {
            couleur: evt.type === 'soin' ? 0x8dffb0 : 0x7db7ff,
            nombre: 35,
            vitesse: 1.6,
            gravite: -2,
          }),
        );
      } else if (evt.type === 'statut') {
        const info = STATUTS[evt.statut] ?? { texte: evt.statut, classe: '', couleur: 0xffffff };
        // Après un coup, on laisse d'abord lire les dégâts.
        const apresCoup = suite.some((e) => e.type === 'degats' && e.cible === evt.cible);
        if (apresCoup) coups.push(animateur.attendre(0.7).then(() => popup(evt.cible, info.texte, `statut ${info.classe}`)));
        else popup(evt.cible, info.texte, `statut ${info.classe}`);
        coups.push(gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, 0.3, 0.1)), { couleur: info.couleur, nombre: 35, vitesse: 2, gravite: 2.5 }));
      } else if (evt.type === 'analyse') {
        popup(evt.cible, 'Analysé !', 'info');
        majPv(unite(etat, evt.cible));
        ui.panneau.ouvrir(unite(etat, evt.cible));
        coups.push(gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.5, 0.2)), { couleur: 0x9fe3ff, nombre: 60, vitesse: 2.2, gravite: 0 }));
      } else if (evt.type === 'graine') {
        popup(evt.cible, 'Graine plantée !', 'statut graine');
        coups.push(gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0.4, 0.1, 0.35)), { couleur: 0x7ed957, nombre: 25, vitesse: 1.4, gravite: 2 }));
      } else if (evt.type === 'garde') {
        coups.push(prendreLaGarde(evt.cible, evt.protege));
      } else if (evt.type === 'interpose') {
        popup(evt.protege, unite(etat, evt.protege).genre === 'feminin' ? 'Protégée' : 'Protégé', 'info');
      } else if (evt.type === 'rate') {
        popup(evt.cible, 'Raté', 'info');
      } else if (evt.type === 'immunise') {
        popup(evt.cible, 'Immunisé', 'info');
      } else if (evt.type === 'brise') {
        popup(evt.cible, 'Protection brisée !', 'info');
        coups.push(gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.5, 0.3)), { couleur: 0xbfe8ff, nombre: 70, vitesse: 4, gravite: 4 }));
      } else if (evt.type === 'bloque') {
        // Sa garde a tout arrêté : le choc sonne, il ne bouge pas.
        popup(evt.cible, 'Bloqué !', 'info');
        coups.push(gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(vc.base.x > 0 ? -0.6 : 0.6, vc.sprite.hauteur * 0.5, 0.3)), { couleur: 0xfff0c0, nombre: 35, vitesse: 4.5, gravite: 5, taille: 0.18 }));
      } else if (evt.type === 'protege') {
        popup(evt.cible, 'Protégé', 'info');
      } else if (evt.type === 'chute') {
        // Touché en plein vol : il retombe à sa place.
        popup(evt.cible, 'Touché en vol !', 'info');
        vc.sprite.objet.visible = true;
        vc.sprite.objet.position.copy(vc.base);
        vc.sprite.opacite = 1;
      } else if (evt.type === 'horloge') {
        // L'esprit de l'horloge le sauve d'un coup fatal (clé équipée).
        coups.push(
          animateur.attendre(0.35).then(() => {
            const esprit = Object.values(actions).find((a) => a.effet.statut === 'horloge')?.invocation?.nom;
            popup(evt.cible, esprit ? `${esprit} ${unite(etat, evt.cible).genre === 'feminin' ? 'la' : 'le'} protège !` : 'Protégé !', 'statut horloge');
            if (!espritAbri()) vc.sprite.opacite = 0.55;
            return gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, 0.6, 0.1)), { couleur: 0xffd34a, nombre: 50, vitesse: 2, gravite: -1 });
          }),
        );
      } else if (evt.type === 'liberation') {
        popup(evt.cible, 'Sort de l\'horloge', 'info');
        vc.sprite.opacite = 1;
      } else if (evt.type === 'insensible') {
        popup(evt.cible, 'Insensible !', 'statut horloge');
        coups.push(gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.5, 0.3)), { couleur, nombre: 25, vitesse: 2 }));
      } else if (evt.type === 'esquive') {
        // Petit pas de côté.
        popup(evt.cible, 'Esquive !', 'esquive');
        const base = vc.sprite.objet.position.clone();
        const sens = vc.base.x > 0 ? 1 : -1;
        coups.push(
          animateur.interpoler(0.45, (t) => {
            vc.sprite.objet.position.x = base.x + Math.sin(t * Math.PI) * 0.6 * sens;
          }),
        );
      }
    }
    await Promise.all(coups);

    for (const evt of suite) {
      if (evt.type === 'horloge' || (evt.type === 'statut' && evt.statut === 'horloge')) await entrerDansAbri(evt.cible);
      if (evt.type === 'liberation') await sortirDeLAbri(evt.cible);
    }
    for (const evt of suite.filter((e) => e.type === 'renfort')) await entrerEnRenfort(evt.cible);
    for (const evt of suite.filter((e) => e.type === 'rejoint')) await rejoindreLeCombat(evt.cible);
    for (const evt of suite.filter((e) => e.type === 'garde_reprise')) {
      popup(evt.cible, 'Reprend sa garde !', 'statut defense');
      visuels[evt.cible].sprite.jouer('magie', { redemarrer: true });
      await animateur.attendre(0.8);
    }
    for (const evt of suite.filter((e) => e.type === 'depart' && !e.sansInvocateur)) await repartir(evt.cible);

    for (const evt of suite.filter((e) => e.type === 'acceleration')) popup(evt.cible, 'Accélère !', 'statut hate');
    for (const evt of suite.filter((e) => e.type === 'rejoue')) popup(evt.cible, actions[unite(etat, evt.cible).bloquee]?.rejoue ? 'Rejoue !' : 'Deuxième action !', 'statut hate');

    const kos = suite.filter((e) => e.type === 'ko');
    await Promise.all(
      kos.map(async (evt) => {
        const v = visuels[evt.cible];
        v.sprite.objet.visible = true;
        // Celui qui flottait tombe au sol en même temps.
        const { y } = v.sprite.objet.position;
        if (v.base.y) animateur.interpoler(0.3, (t) => (v.sprite.objet.position.y = y * (1 - t * t)));
        await v.sprite.jouer('ko', { redemarrer: true });
        if (unite(etat, evt.cible).invocateur) return repartir(evt.cible);
        if (unite(etat, evt.cible).camp === 'ennemis') {
          await animateur.interpoler(0.5, (t) => (v.sprite.opacite = 1 - t));
          v.sprite.objet.visible = false;
        }
      }),
    );
    // Son invocatrice est à terre : l'esprit s'efface juste après.
    for (const evt of suite.filter((e) => e.type === 'depart' && e.sansInvocateur)) await repartir(evt.cible);
  }

  /** La pousse au pied de chaque ennemi qui porte une graine. */
  function majPousses() {
    for (const u of etat.unites) {
      const v = visuels[u.id];
      if (u.graine && !v.pousse) {
        v.pousse = creerPousse();
        v.pousse.position.copy(v.base).add(new THREE.Vector3(v.base.x > 0 ? -0.55 : 0.55, 0, 0.35));
        scene.add(v.pousse);
      } else if (!u.graine && v.pousse) {
        liberer(v.pousse);
        v.pousse = null;
      }
    }
  }

  /** Fin d'une action. `graines` : ce que prend la graine de celui qui vient de jouer, montré à part. */
  /** Un ennemi passe sous le seuil de sa furie (`doubleAction`) : on l'annonce, une seule fois. */
  const furieux = new Set();
  async function annoncerFurie() {
    for (const u of etat.unites) {
      if (!estEnrage(u) || furieux.has(u.id)) continue;
      furieux.add(u.id);
      const v = visuels[u.id];
      message(`${u.nom} entre en furie ! Il joue maintenant deux fois par tour.`);
      if (!u.envol) {
        v.sprite.jouer('magie', { redemarrer: true });
        gerbe(scene, animateur, v.base.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.5, 0.3)), { couleur: 0xff4a2a, nombre: 80, vitesse: 3, gravite: 2 });
      }
      await animateur.attendre(1.4);
      if (!u.envol) poseAuRepos(u);
    }
  }

  async function finDAction(graines = []) {
    if (graines.length) {
      await animateur.attendre(0.25);
      await animerEffets(graines, { couleur: 0x7ed957, physique: false });
    }
    majPousses();
    for (const u of etat.unites) {
      if (u.pv > 0 && !u.envol && !abris[u.id]) {
        visuels[u.id].sprite.objet.visible = true;
        poseAuRepos(u);
      }
    }
    majEquipe();
    majFrise();
    await annoncerFurie();
    await animateur.attendre(0.6);
    message('');
  }

  async function jouerEvenements(evts) {
    const [act, ...tout] = evts;
    const suite = tout.filter((e) => !e.graine);
    const graines = tout.filter((e) => e.graine);
    const acteur = unite(etat, act.acteur);
    const va = visuels[act.acteur];

    if (act.type === 'passe' && act.vise) {
      // Le seul adversaire est à l'abri dans l'horloge : il tape dessus, pour rien.
      message(`${acteur.nom} attaque…`);
      await avancerVers(act.acteur, act.vise, true);
      va.sprite.jouer('attaque', { redemarrer: true });
      await animateur.attendre(0.35);
      await animerEffets(suite, { couleur: 0xffd34a, physique: true });
      await animateur.attendre(0.4);
      await avancerVers(act.acteur, act.vise, false);
      return finDAction(graines);
    }

    if (act.type === 'passe') {
      message(`${acteur.nom} ne trouve personne à viser…`);
      await animateur.attendre(0.9);
      await animerEffets(suite, { couleur: 0xffffff, physique: false });
      return finDAction(graines);
    }

    if (act.type === 'malade') {
      message(textes.malade?.replace('{nom}', acteur.nom) ?? `${acteur.nom} ne peut rien faire…`);
      va.sprite.jouer('degats', { redemarrer: true });
      await animateur.attendre(1.2);
      return finDAction(graines);
    }

    if (act.type === 'tour_sonne') {
      message(`${acteur.nom} est sonné et passe son tour…`);
      va.sprite.jouer('degats', { redemarrer: true });
      gerbe(scene, animateur, va.base.clone().add(new THREE.Vector3(0, va.sprite.hauteur * 0.8, 0.2)), { couleur: 0xffe14a, nombre: 25, vitesse: 1.2, gravite: 0 });
      await animateur.attendre(1.2);
      await animerEffets(suite, { couleur: 0xffffff, physique: false });
      return finDAction(graines);
    }

    if (act.type === 'tour_lecture') {
      message(`${acteur.nom} a le nez dans son livre…`);
      popup(act.acteur, 'Lit…', 'statut plue');
      va.sprite.figer(...POSE_LECTURE);
      await animateur.attendre(1.5);
      await animerEffets(suite, { couleur: 0xffe9a0, physique: false });
      return finDAction(graines);
    }

    if (act.type === 'tour_horloge') {
      message(`${acteur.nom} est à l'abri dans l'horloge…`);
      await animerEffets(suite, { couleur: 0xffd34a, physique: false });
      return finDAction(graines);
    }

    if (act.type === 'objet') {
      message(`${acteur.nom} : ${act.nom}`);
      va.sprite.jouer('magie', { redemarrer: true });
      await animateur.attendre(0.4);
      await animerEffets(suite, { couleur: 0x8dffb0, physique: false });
      return finDAction(graines);
    }

    const action = actions[act.action];
    if (act.type === 'atterrissage') {
      // Retour d'un envol (Vol de Happy, Poisson…) : l'effet prévu se joue maintenant.
      const effet = action.effet.puis;
      const attaque = effet.type === 'degats';
      message(act.reste ? `${acteur.nom} reste en vol : ${action.nom} !` : `${acteur.nom} revient : ${action.nom} !`);
      if (act.reste) {
        await survoler(act.acteur, act.cibles[0], couleurEffet(effet));
        await animerEffets(suite, { couleur: couleurEffet(effet), physique: false });
        await remonter(act.acteur);
        return finDAction(graines);
      }
      await redescendre(act.acteur, act.cibles[0], attaque && act.cibles.length > 0, act.action);
      if (attaque && effet.element === 'terre' && act.cibles.length) await impactTerre(act.cibles, 1.1);
      await animerEffets(suite, { couleur: couleurEffet(effet), physique: attaque && !estMagique(effet) });
      if (attaque) {
        const depart = va.sprite.objet.position.clone();
        await animateur.interpoler(0.38, (t) => va.sprite.objet.position.lerpVectors(depart, va.base, t), lineaire);
      }
      return finDAction(graines);
    }

    if (act.type === 'declenchement') {
      // Fin d'une charge (Enfer de la protubérance) : le rayon part.
      const effet = action.effet.puis;
      message(`${acteur.nom} : ${action.nom} !`);
      if (!estMagique(effet) && act.cibles[0]) {
        // Un coup physique (Poing de l'avalanche) : il se jette sur sa cible.
        const vc = visuels[act.cibles[0]];
        const couleur = couleurEffet(effet);
        await avancerVers(act.acteur, act.cibles[0], true, 0.22);
        va.sprite.jouer('attaque', { redemarrer: true });
        await animateur.attendre(0.3);
        for (const [hauteur, vitesse] of [[0.1, 5], [0.5, 3.5]]) {
          gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * hauteur, 0.3)), { couleur, nombre: 90, vitesse, gravite: 5, taille: 0.3 });
        }
        if (effet.element === 'terre') await impactTerre(act.cibles, 1.35);
        await animerEffets(suite, { couleur, physique: true });
        await avancerVers(act.acteur, act.cibles[0], false);
        return finDAction(graines);
      }
      va.sprite.jouer('magie', { redemarrer: true });
      const cible = act.cibles[0] ? visuels[act.cibles[0]] : null;
      if (cible) {
        const de = va.base.clone().add(new THREE.Vector3(0, va.sprite.hauteur * 0.6, 0.2));
        const vers = cible.base.clone().add(new THREE.Vector3(0, cible.sprite.hauteur * 0.5, 0.2));
        for (let k = 0; k <= 6; k++) {
          gerbe(scene, animateur, de.clone().lerp(vers, k / 6), { couleur: 0xc05bff, nombre: 22, vitesse: 1.2, gravite: 0, taille: 0.35 });
        }
      }
      await animateur.attendre(0.5);
      await animerEffets(suite, { couleur: couleurEffet(effet), physique: false });
      return finDAction(graines);
    }

    message(`${acteur.nom} : ${action.nom}`);
    if (action.effet.type === 'envol') {
      // On ne dit jamais qui un ennemi va frapper en retombant ; seule une attaque chargée montre sa cible.
      if (acteur.camp === 'ennemis' && action.effet.puis.type === 'degats') message(`${acteur.nom} : ${action.nom} ! ${action.visuel === 'tunnel' ? 'Où va-t-on le voir ressortir ?' : 'Sur qui va-t-il retomber ?'}`);
      await senvoler(act.acteur);
      return finDAction(graines);
    }
    if (action.effet.type === 'charge') {
      // Il se concentre : l'attaque partira au prochain tour.
      const magique = estMagique(action.effet.puis);
      message(`${acteur.nom} ${magique ? 'concentre sa magie' : 'rassemble ses forces'} et vise ${unite(etat, act.cibles[0]).nom} ! (${action.nom} au prochain tour)`);
      va.sprite.jouer('magie', { redemarrer: true });
      for (let k = 0; k < 3; k++) {
        gerbe(scene, animateur, va.base.clone().add(new THREE.Vector3(0, 0.2, 0.1)), { couleur: magique ? 0xc05bff : couleurEffet(action.effet), nombre: 30, vitesse: 1.2, gravite: -3 });
        await animateur.attendre(0.3);
      }
      await animateur.attendre(1); // le temps de lire qui est visé
      return finDAction(graines);
    }

    let renvoyerEsprit = null;
    // Un esprit qui abrite sa cible apparaît directement sur elle (entrerDansAbri).
    if (action.invocation && !(action.invocation.abri && espritAbri())) renvoyerEsprit = await apparaitreEsprit(act.acteur, action.invocation);

    const physique = action.effet.type === 'degats' && !estMagique(action.effet);
    const couleur = couleurEffet(action.effet);
    const plantes = action.visuel === 'plante'; // des plantes frappent à sa place : il ne bouge pas
    const seisme = action.visuel === 'seisme'; // il frappe le sol, sans aller vers personne
    const auContact = physique && !plantes && !seisme;
    const rafale = physique && action.effet.coups; // chaque coup a sa cible : il avance dans la boucle des coups
    if (rafale) {
      await animateur.attendre(0.3);
    } else if (seisme) {
      await frapperLeSol(act.acteur);
      await impactTerre(act.cibles);
    } else if (auContact) {
      if (action.visuel === 'dash') gerbe(scene, animateur, va.base.clone().add(new THREE.Vector3(0, 0.3, 0)), { couleur: 0xffe0a0, nombre: 40, vitesse: 2.2, gravite: 1.5 });
      await avancerVers(act.acteur, act.cibles[0], true, action.visuel === 'dash' ? 0.12 : undefined);
      const element = action.effet.element;
      const force = Math.max(1, action.effet.puissance / 1.25); // un coup plus puissant, de plus grandes flammes
      if (element) {
        // Le poing s'embrase avant de frapper (Poing de feu…).
        const sens = va.base.x > 0 ? -1 : 1;
        const poing = va.sprite.objet.position.clone().add(new THREE.Vector3(0.45 * sens, va.sprite.hauteur * 0.5, 0.15));
        flammes(poing, element, force);
        await animateur.attendre(0.25);
      }
      va.sprite.jouer('attaque', { redemarrer: true });
      if (element) {
        const vc = visuels[act.cibles[0]];
        flammes(vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.45, 0.2)), element, 1.8 * force);
      }
      await animateur.attendre(0.35);
    } else if (action.cible !== 'soi') {
      va.sprite.jouer('magie', { redemarrer: true });
      gerbe(scene, animateur, va.base.clone().add(new THREE.Vector3(0, va.sprite.hauteur * 0.8, 0)), { couleur, nombre: 25, vitesse: 1.5, gravite: 1 });
      await animateur.attendre(0.8);
    } else {
      await animateur.attendre(0.3);
    }

    if (action.effet.coups) {
      // Les coups arrivent l'un après l'autre, puis le reste (fin du tour, victoire).
      for (let k = 0; k < action.effet.coups; k++) {
        const evts = suite.filter((e) => e.coup === k);
        if (!evts.length) break;
        if (rafale) await (action.visuel === 'boule' ? rebondir : frapper)(act.acteur, evts[0].cible);
        else await projectile(evts[0].cible, couleur);
        await animerEffets(evts, { couleur, physique });
      }
      suite.splice(0, suite.length, ...suite.filter((e) => e.coup === undefined));
    }
    const tirage = suite.find((e) => e.type === 'tirage');
    if (tirage) message(`${action.nom} joue « ${tirage.nom} »`);
    if (action.visuel === 'filet') await Promise.all(act.cibles.map((id) => lancerFilet(id, couleur)));
    if (action.visuel === 'mot') {
      const main = va.base.clone().add(new THREE.Vector3(va.base.x > 0 ? -0.8 : 0.8, va.sprite.hauteur * 0.62, 0.4));
      await Promise.all(act.cibles.map((id) => faireTomberMot(scene, animateur, main, visuels[id].base, visuels[id].sprite.hauteur, action.mot, couleur)));
      for (const id of act.cibles) impactMot(visuels[id], action.effet.element);
    }
    if (action.effet.type === 'graine') {
      const c = visuels[act.cibles[0]];
      await lancerGraine(scene, animateur, va.base.clone().add(new THREE.Vector3(0, va.sprite.hauteur * 0.6, 0.3)), c.base.clone().add(new THREE.Vector3(0.4, 0.1, 0.35)));
    }
    const rangees = plantes ? await Promise.all(act.cibles.map((id) => planterBoxeuse(scene, animateur, visuels[id].base, visuels[id].base.x < va.base.x ? 1 : -1))) : [];
    await Promise.all([animerEffets(suite, { couleur, physique }), ...rangees.map((ranger) => ranger())]);
    if (rafale) {
      const depart = va.sprite.objet.position.clone();
      await animateur.interpoler(0.38, (t) => va.sprite.objet.position.lerpVectors(depart, va.base, t), lineaire);
    } else if (auContact && va.sprite.objet.visible) await avancerVers(act.acteur, act.cibles[0], false);
    if (renvoyerEsprit) await renvoyerEsprit();
    return finDAction(graines);
  }

  // ---------- Déroulement ----------

  async function derouler() {
    enCours = true;
    message(options.intro ?? '');
    await animateur.attendre(1.4);
    message('');
    while (!etat.issue && !quitte) {
      const acteur = debuterTour(etat);
      for (const pertes of etat.passages) await animerSablier(pertes);
      if (quitte) return;
      majFrise();
      majEquipe();
      await finirLaGarde(acteur);
      if (acteur.lecture && !acteur.envol && !abris[acteur.id]) poseAuRepos(acteur); // il lève les yeux de son livre, ou s'y replonge
      let evts = tourImpose(etat, acteur.id);
      if (evts) {
        // Il ne joue pas ce tour-ci (malade, enfermé dans l'horloge).
      } else if (aUneActionEnAttente(acteur)) {
        // Il s'était envolé (ou concentré) : il agit tout de suite.
        evts = atterrir(etat, acteur.id);
      } else {
        let choix;
        if (acteur.camp === 'heros' && options.controle?.(acteur) === 'distant') {
          message(`Au tour de ${acteur.nom} (ton ami choisit…)`);
          ui.message.classList.add('combat-attente');
          choix = await options.choixDistant(acteur, etat);
          ui.message.classList.remove('combat-attente');
          message('');
          if (choix?.objet) choix = { ...choix, objet: options.objets.liste().find((o) => o.id === choix.objet) };
          if (!choix) choix = await choixJoueur(acteur);
        } else if (acteur.camp === 'heros') {
          choix = await choixJoueur(acteur);
          options.envoyerChoix?.(choix.objet ? { ...choix, objet: choix.objet.id } : choix, etat);
        } else {
          message(`Au tour de ${acteur.nom}…`);
          await animateur.attendre(0.55);
          choix = choisirActionIA(etat, acteur.id);
        }
        if (quitte) return;
        if (choix.fuite) {
          // On prend la fuite : retour à l'exploration, sans écran de fin.
          ui.commandes.hidden = true;
          message(textes.fuite ?? '');
          await animateur.attendre(1.1);
          enCours = false;
          if (quitte) return;
          options.surFin?.('fuite', etat);
          return options.fuir();
        }
        if (choix.objet) {
          evts = utiliserObjet(etat, choix);
          options.objets.utiliser(choix.objet.id);
        } else if (!choix.actionId) {
          evts = passerTour(etat, acteur.id);
        } else {
          evts = executerAction(etat, choix);
        }
      }
      await jouerEvenements(evts);
    }
    if (!quitte) afficherFin();
    enCours = false;
  }

  /**
   * Le buste d'un héros ou la tête d'un esprit, pour l'écran de victoire. Le portrait d'un héros fait 108 px à
   * l'écran : 36 px dessinés (54 pour une feuille plus fine), agrandis d'un nombre entier de fois.
   */
  function portraitBilan(id) {
    const heros = options.feuilles?.[`heros:${id}`];
    if (heros) return portrait(heros, heros.width / FEUILLE_COMBAT.colonnes, heros.finesse > 1 ? 54 : 36);
    const image = options.feuilles?.[`esprit:${id}`];
    return image ? portrait(image, image.width / FEUILLE_COMBAT.colonnes) : visuels[id]?.portrait ?? null;
  }

  async function afficherFin() {
    const victoire = etat.issue === 'victoire';
    // Tout de suite, avant l'animation : la partie est sauvegardée même si on ferme la page.
    const resultat = options.surFin?.(etat.issue, etat);
    const detail = typeof resultat === 'string' ? resultat : resultat?.texte;
    if (victoire) {
      // Le combat est gagné pendant qu'un héros est encore à l'abri : il sort.
      for (const id of Object.keys(abris)) sortirDeLAbri(id);
      for (const u of etat.unites) if (u.camp === 'heros' && u.pv > 0) visuels[u.id].sprite.jouer('magie', { redemarrer: true });
      await animateur.attendre(0.9); // le temps de voir les héros fêter leur victoire
      if (quitte) return;
      const ecran = creerEcranVictoire({
        titre: textes.victoire,
        texte: detail,
        bilan: (resultat?.bilan ?? []).map((b) => ({ ...b, portrait: portraitBilan(b.id) })),
        monnaie: resultat?.monnaie,
        retour: textes.retour,
        continuer: retourHub,
        animateur,
      });
      ui.racine.classList.add('finie');
      ui.racine.append(ecran.el);
      ecran.demarrer();
      return;
    }
    const fin = el('div', `combat-fin ${etat.issue}`);
    const boite = el('div', 'fin-boite');
    boite.append(el('h2', '', textes.defaite));
    if (detail) boite.append(el('p', 'fin-detail', detail));
    const boutonsFin = [];
    // Avec un game over (sansRecommencer), on ne rejoue pas : retour à l'auberge.
    if (!options.sansRecommencer) {
      const rejouer = el('button', 'commande', textes.recommencer);
      rejouer.addEventListener('click', () => {
        if (options.recommencer) return options.recommencer();
        fin.remove();
        relancer();
      });
      boutonsFin.push(rejouer);
    }
    const hub = el('button', 'commande', textes.retourDefaite ?? textes.retour);
    hub.addEventListener('click', () => retourHub());
    boutonsFin.push(hub);
    boite.append(...boutonsFin);
    fin.append(boite);
    ui.racine.append(fin);
    boutonsFin[0].focus({ preventScroll: true });
  }

  function relancer() {
    animateur.vider();
    preparer();
    ui.racine.remove();
    construireUI();
    majEquipe();
    majFrise();
    derouler();
  }

  preparer();

  return {
    scene,
    camera,
    demarrer() {
      habillerJauges();
      preparerIcones();
      jeu.rendu.reglerFlou(0.4, 3);
      construireUI();
      majEquipe();
      majFrise();
      jeu.rendu.renderer.domElement.addEventListener('pointerdown', surPointeur);
      jeu.rendu.renderer.domElement.addEventListener('pointermove', surDeplacement);
      jeu.entrees.surTouche = surTouche;
      if (!enCours) derouler();
    },
    mettreAJour(dt) {
      animateur.mettreAJour(dt);
      temps += dt;
      for (const [id, v] of Object.entries(visuels)) {
        v.sprite.mettreAJour(dt);
        // En lévitation, il flotte doucement au-dessus de son ombre.
        const flotte = v.base.y > 0 && unite(etat, id).pv > 0; // un poisson volant : il ondule sur place, son ombre reste au sol
        if (v.base.y) v.sprite.ombre.position.y = 0.02 - v.sprite.objet.position.y;
        const haut = unite(etat, id).statuts.levitation > 0 ? 0.35 + Math.sin(temps * 2.5) * 0.08 : flotte ? Math.sin(temps * 2.8 + v.base.x * 2) * 0.09 : 0;
        if (v.livre) {
          // Le livre n'est dans ses mains que dans sa pose de lecture : il le range pour agir, ou quand il prend un coup.
          v.livre.visible = v.sprite.finie && v.sprite.animation === POSE_LECTURE[0] && v.sprite.image === POSE_LECTURE[1];
          v.livre.userData.animer(temps);
        }
        v.sprite.maillage.position.y += (haut - v.sprite.maillage.position.y) * Math.min(1, dt * 6);
      }
      for (const e of esprits) e.mettreAJour(dt);
      decor.mettreAJour?.(dt);
      placerHTML(dt);
    },
    quitter() {
      quitte = true;
      animateur.vider();
      jeu.rendu.renderer.domElement.removeEventListener('pointerdown', surPointeur);
      jeu.rendu.renderer.domElement.removeEventListener('pointermove', surDeplacement);
      for (const id of Object.keys(abris)) retirerAbri(id);
      for (const v of Object.values(visuels)) {
        v.sprite.liberer();
        if (v.pousse) liberer(v.pousse);
        if (v.livre) for (const m of [...v.livre.children]) liberer(m);
      }
    },
  };
}
