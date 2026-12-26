/**
 * La partie en cours dans le monde Fairy Tail : guilde (joyaux, missions), héros (niveau, XP, PV/PM)
 * et sac d'objets. Vit le temps de la session (elle sera sauvegardée avec les comptes, étape 2).
 *
 * Ce module fait le lien entre les règles pures (src/progression, missions.js)
 * et les fenêtres communes (menu, boutique, commande « Objets » du combat).
 */
import heros from '../../../content/fairy/heros.json';
import actions from '../../../content/fairy/actions.json';
import objets from '../../../content/fairy/objets.json';
import objetsCles from '../../../content/fairy/objetsCles.json';
import esprits from '../../../content/fairy/esprits.json';
import equipements from '../../../content/fairy/equipements.json';
import guilde from '../../../content/fairy/guilde.json';
import { coutAction } from '../../combat/index.js';
import { creerBoutique, creerMenu } from '../../engine/menu.js';
import {
  actionsAuNiveau,
  apprendreTechnique,
  avancementXp,
  creerEtatHeros,
  definitionCombat,
  NIVEAU_MAX,
  recupererPm,
  recupererPv,
  resistancesDuHeros,
  soignerHeros,
  statsDuHeros,
  terminerCombat,
  xpDesEnnemis,
} from '../../progression/progression.js';
import { avancementEsprit, creerEtatEsprit, espritsAuCombat, gagnerXpEsprit, statsEsprit, xpPourNiveau } from '../../progression/esprits.js';
import { acheter, ajouterObjet, objetUtile, quantite, retirerObjet, utiliserObjetHorsCombat } from '../../progression/inventaire.js';
import { bonusEquipement, dejaPorte, desequiper, emplacements, equiper, equipementsPortes, occupes, rangerEnTrop, typeEmplacement } from '../../progression/equipement.js';
import missions from '../../../content/fairy/missions.json';
import { imageObjetCle } from './imagesObjetsCles.js';
import { creerEtatGuilde, estAccomplie, formaterJoyaux, memeEquipe, terminerMission } from './missions.js';
import hakobe from '../../../content/fairy/hakobe.json';
import shirotsume from '../../../content/fairy/shirotsume.json';
import residence from '../../../content/fairy/residence.json';
import { feuilleExploration, suivreTenues } from './sprites.js';

const H = Object.fromEntries(heros.map((d) => [d.id, d]));
const O = Object.fromEntries(objets.map((d) => [d.id, d]));
/** Catalogue des équipements (pins, bracelets, clés). */
export const E = Object.fromEntries(equipements.map((d) => [d.id, d]));
/** Tout ce qui peut s'acheter. */
const ARTICLES = { ...O, ...E };
const NOMS_EMPLACEMENTS = { pin: 'Pin', bracelet: 'Bracelet', fouet: 'Fouet', cigarette: 'Cigarette', baluchon: 'Baluchon', foulard: 'Foulard', cle_or: "Clé d'or", cle_argent: "Clé d'argent" };
const REFUS = {
  pour: "{heros} ne peut pas porter ça.",
  plein: "{heros} n'a plus d'emplacement libre pour ça.",
  manque: "Tu n'en as plus dans le sac.",
  double: '{heros} porte déjà le même.',
};
const portraitsFichiers = import.meta.glob('../../../assets/portraits/fairy/*.png', { eager: true, query: '?url', import: 'default' });
const PORTRAITS = Object.fromEntries(Object.entries(portraitsFichiers).map(([c, url]) => [c.split('/').pop().replace('.png', ''), url]));

/** Version des scènes de Hargeon : on la monte quand l'histoire change trop pour reprendre au milieu. */
const VERSION_HARGEON = 4;

/** Version des règles de mana : 2 depuis que la jauge est fixe (environ 100 PM par héros, sans gain à chaque niveau). */
const VERSION_MANA = 2;

/** Ce qu'on a au début de l'aventure. */
/** Part des joyaux perdue en cas de game over. */
export const PERTE_GAME_OVER = 0.1;
const DEPART = { joyaux: 1000, objets: { potion: 3, ether: 1 } };

/** Données d'une nouvelle partie (ce qui est sauvegardé). */
export function nouvellesDonnees() {
  return {
    guilde: { ...creerEtatGuilde(), joyaux: DEPART.joyaux },
    heros: Object.fromEntries(heros.map((d) => [d.id, creerEtatHeros(d)])),
    // Niveau et expérience des esprits des clés d'or (Lucy commence avec Aquarius ; les autres arrivent avec leur clé).
    esprits: { aquarius: creerEtatEsprit() },
    objets: { ...DEPART.objets },
    // Héros qui partent en mission (Lucy les rejoint après Hargeon).
    equipe: [...guilde.equipe],
    // Avancée de l'histoire (missions de l'histoire, étapes franchies…).
    histoire: { version_hargeon: VERSION_HARGEON, version_mana: VERSION_MANA },
  };
}

/**
 * Une partie qu'on vient de créer : elle s'ouvre sur la scène du début, devant la guilde (`histoire.debut`).
 * Ce drapeau n'est pas dans nouvellesDonnees(), qui complète aussi les anciennes sauvegardes : elles joueraient la scène.
 */
export function donneesPartieCreee() {
  const d = nouvellesDonnees();
  return { ...d, histoire: { ...d.histoire, debut: 'a_jouer' } };
}

/** La scène du début n'a pas encore été vue (jamais vrai pour une partie commencée avant qu'elle existe). */
export const debutAJouer = () => partie.histoire.debut === 'a_jouer';

/** Les héros de l'équipe (ids). */
export function equipe() {
  return partie.equipe;
}

/** L'équipe en route : id de guilde.equipes (« shadow_gear »), LIBRE (composée par le joueur), ou null : celle de l'histoire. */
export const equipeActive = () => partie.histoire.equipe_active ?? null;

/** Les héros de l'équipe de l'histoire (Natsu, Happy, Lucy…), même pendant qu'une autre équipe est en mission. */
export const equipePrincipale = () => partie.histoire.equipe_attente?.equipe ?? partie.equipe;

/** `equipe_active` d'une équipe composée par le joueur qui n'est ni celle de l'histoire, ni une de guilde.equipes. */
export const LIBRE = 'libre';

/** Le mode libre : une fois la quête du mont Hakobe finie, on compose l'équipe qu'on veut. */
export const modeLibre = () => Boolean(partie.histoire[guilde.modeLibre.si]);

/** partie.histoire, plus qui est en route : `avec:<id de héros>` et `en_route:<id d'équipe>` (conditions `si` des dialogues, missions et objectifs). */
export function drapeauxPartie() {
  const active = equipeActive();
  return {
    ...partie.histoire,
    ...Object.fromEntries(partie.equipe.map((id) => [`avec:${id}`, true])),
    ...(active && { [`en_route:${active}`]: true }),
  };
}

/**
 * L'équipe imposée par une mission (id de guilde.equipes) ou null. Retenue à l'acceptation : une mission acceptée
 * avant que cette règle existe se finit avec l'équipe qu'on veut.
 */
export const equipeImposee = (idMission) => partie.histoire[`equipe:${idMission}`] ?? null;

export const partie = nouvellesDonnees();

/** Charge une sauvegarde (les héros ajoutés depuis au contenu partent du niveau de départ). */
export function chargerDonnees(d) {
  const neuves = nouvellesDonnees();
  partie.guilde = { ...neuves.guilde, ...d.guilde };
  partie.heros = { ...neuves.heros, ...d.heros };
  partie.objets = { ...d.objets };
  partie.esprits = { ...d.esprits };
  partie.equipe = d.equipe ? [...d.equipe] : neuves.equipe;
  // Une sauvegarde sans version date d'avant les versions : sans ce 1, elle passerait pour une partie neuve, jamais mise à jour.
  partie.histoire = { ...neuves.histoire, version_hargeon: 1, version_mana: 1, ...d.histoire };
  // Anciennes sauvegardes : l'équipement de départ (clé d'Aquarius de Lucy).
  for (const [id, e] of Object.entries(partie.heros)) if (!e.equipement) partie.heros[id] = { ...e, equipement: [...(H[id]?.equipementDepart ?? [])] };
  // Sauvegardes d'avant ce drapeau : Hargeon rendue, Lucy est déjà dans la guilde.
  if (partie.guilde.accomplies.includes('imposteur_hargeon')) partie.histoire.lucy_membre = true;
  migrerHistoire();
  corrigerCleGrotte();
  corrigerLacrymaGrotte();
  // Les emplacements ont pu changer depuis la sauvegarde (Happy n'a plus que 3 pins) et un même pin ne se porte plus en double : le surplus va dans le sac.
  for (const id of Object.keys(partie.heros).filter((x) => H[x])) {
    const avant = partie.heros[id];
    const { etat, inventaire } = rangerEnTrop(H[id], avant, partie.objets, E);
    if (etat.equipement.length === avant.equipement.length) continue;
    partie.heros[id] = bornerPvPm(id, etat);
    partie.objets = inventaire;
  }
  // Équipement de départ ajouté depuis (clé de Plue et fouet de Lucy, cigarette de Macao) : reçu seulement si on ne l'a nulle part.
  // On ne peut ni vendre ni perdre un équipement : s'il manque, c'est que la partie a commencé avant lui. Sans place libre, il va dans le sac.
  for (const id of Object.keys(partie.heros).filter((x) => H[x])) {
    for (const objet of H[id].equipementDepart ?? []) {
      if (partie.heros[id].equipement.includes(objet) || quantite(partie.objets, objet) > 0) continue;
      const r = equiper(H[id], partie.heros[id], ajouterObjet(partie.objets, objet), E[objet], E);
      partie.heros[id] = r.etat;
      partie.objets = r.inventaire;
    }
  }
  remplirMana();
  // Les maximums ont pu baisser depuis la sauvegarde : les jauges ne les dépassent pas.
  for (const id of Object.keys(partie.heros).filter((x) => H[x])) partie.heros[id] = bornerPvPm(id, partie.heros[id]);
  if (partie.histoire.mage_rentre) laisserPartirMage();
  accueillirEsprits();
}

/**
 * Macao reste avec Roméo (demande d'Emmanuel) : il quitte l'équipe, une seule fois (drapeau « mage_parti »), aussi dans les
 * parties où il y était encore. Il garde son niveau et sa cigarette ; l'équipement qu'on lui avait prêté revient dans le sac.
 */
function laisserPartirMage() {
  if (partie.histoire.mage_parti) return;
  partie.histoire = { ...partie.histoire, mage_parti: true };
  const equipe = partie.equipe.filter((id) => id !== 'mauvefeu');
  partie.equipe = equipe.length ? equipe : ['natsu'];
  // Une autre équipe est en mission : il quitte aussi celle qui attend à la guilde.
  const attente = partie.histoire.equipe_attente;
  if (attente) partie.histoire.equipe_attente = { ...attente, equipe: attente.equipe.filter((id) => id !== 'mauvefeu') };
  for (const objet of [...partie.heros.mauvefeu.equipement]) {
    if (!E[objet] || H.mauvefeu.equipementDepart.includes(objet)) continue;
    const { etat, inventaire } = desequiper(partie.heros.mauvefeu, partie.objets, objet);
    partie.heros.mauvefeu = bornerPvPm('mauvefeu', etat);
    partie.objets = inventaire;
  }
}

/**
 * Sauvegardes d'avant la nouvelle version de Hargeon (restaurant, nuit, vieille dame) :
 * si on était entre la place et le port, on reprend juste avant la scène de la place.
 * Lucy possède déjà Plue, et ce n'est plus Magnolia qui vend les clés.
 */
function migrerHistoire() {
  const h = partie.histoire;
  const version = h.version_hargeon ?? 1;
  if (version >= VERSION_HARGEON) return;
  // Version 3 : Lucy n'est plus montée au niveau de Happy ; tant qu'elle n'a pas rejoint l'équipe,
  // elle repart du niveau 1 (avec son équipement).
  if (version < 3 && partie.heros.lucy && !partie.equipe.includes('lucy')) {
    partie.heros.lucy = { ...creerEtatHeros(H.lucy), equipement: [...partie.heros.lucy.equipement] };
  }
  // Version 4 : Lucy fait équipe dès la victoire du bateau (avant : seulement à la fin).
  if (version < 4 && h.imposteur_hargeon === 'ruines' && !partie.equipe.includes('lucy')) partie.equipe = [...partie.equipe, 'lucy'];
  // Version 2 (avant : on reprend juste avant la scène de la place).
  if (version < 2 && ['rencontre', 'enlevement'].includes(h.imposteur_hargeon)) partie.histoire = { ...h, imposteur_hargeon: 'acceptee' };
  partie.histoire = { ...partie.histoire, version_hargeon: VERSION_HARGEON };
  const lucy = partie.heros.lucy;
  if (version < 2 && lucy && !lucy.equipement.includes('cle_plue') && !(partie.objets.cle_plue > 0)) {
    // Sur elle si une place d'argent est libre, sinon dans le sac.
    const argentPris = lucy.equipement.some((id) => E[id]?.rang === 'argent');
    if (argentPris) partie.objets = { ...partie.objets, cle_plue: 1 };
    else partie.heros.lucy = { ...lucy, equipement: [...lucy.equipement, 'cle_plue'] };
  }
}

/**
 * Sauvegardes d'avant la mana fixe : les jauges ont changé de taille (30 PM d'avant n'en valent plus que 10 ou 15).
 * Tout le monde repart avec sa mana pleine, une seule fois : personne n'y perd.
 */
function remplirMana() {
  if ((partie.histoire.version_mana ?? 1) >= VERSION_MANA) return;
  for (const id of Object.keys(partie.heros).filter((x) => H[x])) partie.heros[id] = { ...partie.heros[id], pm: statsDuHeros(H[id], partie.heros[id], E).pm };
  partie.histoire = { ...partie.histoire, version_mana: VERSION_MANA };
}

/**
 * La clé d'or du mont Hakobe se trouvait dans un coffre ; maintenant, Balkan la fait tomber devant Lucy (demande d'Emmanuel).
 *  - scène pas encore vue : la clé venue du coffre s'en va, on la recevra pendant la scène ;
 *  - scène déjà passée : on la garde, et on la reçoit si elle manque.
 */
function corrigerCleGrotte() {
  const { objet, drapeau, ancienCoffre } = hakobe.cle;
  const h = partie.histoire;
  const passee = h[drapeau] || h.colosse_2_vaincu || h.colosse_vaincu || h.mage_rentre || partie.guilde.accomplies.includes(hakobe.mission);
  if (passee) return donnerCle(objet);
  if (!h[`coffre:${ancienCoffre}`]) return;
  const { [`coffre:${ancienCoffre}`]: _, ...histoire } = h;
  partie.histoire = histoire;
  const { [objet]: __, ...reste } = partie.objets;
  partie.objets = reste;
  for (const [id, e] of Object.entries(partie.heros)) {
    if (e.equipement.includes(objet)) partie.heros[id] = { ...e, equipement: e.equipement.filter((x) => x !== objet) };
  }
  // L'esprit reviendra avec sa clé, au niveau de Lucy à ce moment-là.
  const { [E[objet].action]: ___, ...autres } = partie.esprits;
  partie.esprits = autres;
}

/** La lacryma du fond de la grotte n'existe plus (demande d'Emmanuel) : ceux qui l'avaient touchée reviennent à celle de l'entrée. */
function corrigerLacrymaGrotte() {
  const corriger = (o) => (o?.point_controle === 'grotte_fond' ? { ...o, point_controle: 'grotte' } : o);
  const h = corriger(partie.histoire);
  partie.histoire = h.equipe_attente ? { ...h, equipe_attente: corriger(h.equipe_attente) } : h;
}

/** Met cette clé dans le sac, sauf si on l'a déjà (dans le sac ou portée). */
function donnerCle(id) {
  if (quantite(partie.objets, id) > 0 || Object.values(partie.heros).some((e) => e.equipement.includes(id))) return;
  partie.objets = ajouterObjet(partie.objets, id);
}

/**
 * Un esprit dont on vient d'obtenir la clé arrive au niveau de son maître : au niveau 1, il ne servirait à rien
 * dans le combat où on le découvre. Vaut aussi pour les clés des sauvegardes d'avant les niveaux des esprits.
 */
function accueillirEsprits() {
  for (const s of esprits) {
    if (partie.esprits[s.id] || !cleObtenue(s)) continue;
    const { niveau } = partie.heros[s.maitre];
    partie.esprits = { ...partie.esprits, [s.id]: { niveau, xp: xpPourNiveau(s, niveau) } };
  }
}

/** On a la clé de cet esprit (portée ou dans le sac). */
function cleObtenue(s) {
  return equipements.some((o) => o.type === 'cle' && o.action === s.id && (partie.objets[o.id] > 0 || partie.heros[s.maitre].equipement?.includes(o.id)));
}

/** Les esprits que Lucy peut appeler, prêts pour un combat (niveau, statistiques, techniques). */
export function espritsDeCombat() {
  return espritsAuCombat(esprits, partie.esprits, H);
}

export function exporterDonnees() {
  return JSON.parse(
    JSON.stringify({ guilde: partie.guilde, heros: partie.heros, esprits: partie.esprits, objets: partie.objets, equipe: partie.equipe, histoire: partie.histoire }),
  );
}

/**
 * Actions qui changent la partie hors combat (acheter, utiliser un objet, se reposer).
 * `surAction(action, resultat)` est réglé par la session : l'hôte sauvegarde et prévient l'autre joueur,
 * l'invité envoie l'action à l'hôte (qui la rejoue chez lui, puis renvoie la partie à jour).
 */
let surAction = null;
export function reglerSurAction(fn) {
  surAction = fn;
}

function faire(action) {
  const r = appliquerAction(action);
  surAction?.(action, r);
  return r;
}

export function appliquerAction(action) {
  if (action.type === 'acheter') {
    const article = ARTICLES[action.objet];
    const r = acheter(partie.objets, partie.guilde.joyaux, article);
    if (!r.ok) return { ok: false, texte: r.raison === 'plein' ? 'Ton sac est plein.' : "Tu n'as pas assez de joyaux." };
    partie.objets = r.inventaire;
    partie.guilde = { ...partie.guilde, joyaux: r.joyaux };
    accueillirEsprits();
    const suite = E[action.objet] ? ' (à équiper depuis le menu, onglet Équipement)' : '';
    return { ok: true, texte: `Merci ! Tu as acheté : ${article.nom}.${suite}` };
  }
  if (action.type === 'equiper') {
    const { heros: idHeros, objet: idObjet } = action;
    const r = equiper(H[idHeros], partie.heros[idHeros], partie.objets, E[idObjet], E);
    if (!r.ok) return { ok: false, texte: REFUS[r.raison].replace('{heros}', H[idHeros].nom) };
    partie.heros[idHeros] = bornerPvPm(idHeros, r.etat);
    partie.objets = r.inventaire;
    return { ok: true, texte: `${H[idHeros].nom} équipe : ${E[idObjet].nom}.` };
  }
  if (action.type === 'desequiper') {
    const { heros: idHeros, objet: idObjet } = action;
    const r = desequiper(partie.heros[idHeros], partie.objets, idObjet);
    if (!r.ok) return { ok: false, texte: '' };
    partie.heros[idHeros] = bornerPvPm(idHeros, r.etat);
    partie.objets = r.inventaire;
    return { ok: true, texte: `${H[idHeros].nom} retire : ${E[idObjet].nom}.` };
  }
  if (action.type === 'utiliser') {
    const { objet: idObjet, heros: idHeros } = action;
    const objet = O[idObjet];
    if (!objetUtile(objet, H[idHeros], partie.heros[idHeros], E) || !partie.objets[idObjet]) {
      return { ok: false, texte: `${H[idHeros].nom} n'en a pas besoin.` };
    }
    const r = utiliserObjetHorsCombat(objet, H[idHeros], partie.heros[idHeros], E);
    partie.heros[idHeros] = r.etat;
    partie.objets = retirerObjet(partie.objets, idObjet);
    const gains = [r.pv && `+${r.pv} PV`, r.pm && `+${r.pm} PM`].filter(Boolean).join(', ');
    return { ok: true, texte: `${objet.nom} : ${H[idHeros].nom} récupère ${gains}.` };
  }
  if (action.type === 'reposer') {
    const { prix, textes } = action;
    // Parler à l'aubergiste suffit (même sans dormir) : on reprendra la partie, et on reviendra après
    // un game over, dans cette auberge. Elle remplace aussi le point de sauvegarde d'une lacryma.
    if (action.lieu) partie.histoire = { ...partie.histoire, derniere_auberge: action.lieu, point_controle: null };
    const tousEnForme = partie.equipe.every((id) => {
      const e = partie.heros[id];
      const s = statsDuHeros(H[id], e, E);
      return e.pv >= s.pv && e.pm >= s.pm;
    });
    if (tousEnForme) return { ok: false, texte: textes.enForme };
    if (partie.guilde.joyaux < prix) return { ok: false, texte: textes.pasAssez.replace('{prix}', formaterJoyaux(prix)) };
    partie.guilde = { ...partie.guilde, joyaux: partie.guilde.joyaux - prix };
    for (const id of partie.equipe) partie.heros[id] = soignerHeros(H[id], partie.heros[id], E);
    return { ok: true, texte: textes.repose.replace('{prix}', formaterJoyaux(prix)) };
  }
  if (action.type === 'gameOver') {
    // Game over : on perd 10 % de ses joyaux, et on se réveille soigné à la dernière auberge.
    const perte = perteGameOver(partie.guilde.joyaux);
    partie.guilde = { ...partie.guilde, joyaux: partie.guilde.joyaux - perte };
    for (const id of Object.keys(partie.heros)) partie.heros[id] = soignerHeros(H[id], partie.heros[id], E);
    return { ok: true, perte, texte: '' };
  }
  if (action.type === 'histoire') {
    partie.histoire = { ...partie.histoire, [action.cle]: action.valeur };
    return { ok: true, texte: '' };
  }
  if (action.type === 'acheterTenue') {
    // Une tenue ne s'achète qu'une fois ; elle est mise tout de suite.
    const { prix, drapeaux } = shirotsume.tenue;
    if (partie.histoire[drapeaux.achetee] || partie.guilde.joyaux < prix) return { ok: false, texte: '' };
    partie.guilde = { ...partie.guilde, joyaux: partie.guilde.joyaux - prix };
    partie.histoire = { ...partie.histoire, [drapeaux.achetee]: true, [drapeaux.portee]: true };
    return { ok: true, texte: '' };
  }
  if (action.type === 'coffre') {
    // Un coffre ne s'ouvre qu'une fois par partie.
    const cle = `coffre:${action.id}`;
    if (partie.histoire[cle]) return { ok: false, texte: '' };
    partie.histoire = { ...partie.histoire, [cle]: true };
    for (const [id, n] of Object.entries(action.contenu)) partie.objets = ajouterObjet(partie.objets, id, n);
    accueillirEsprits();
    const noms = Object.entries(action.contenu).map(([id, n]) => `${ARTICLES[id]?.nom ?? id}${n > 1 ? ` ×${n}` : ''}`);
    return { ok: true, texte: noms.join(', ') };
  }
  if (action.type === 'trouverCle') {
    // La clé et le moment de l'histoire vont ensemble : jamais l'un sans l'autre dans une sauvegarde.
    donnerCle(action.cle);
    partie.histoire = { ...partie.histoire, [action.drapeau]: true };
    accueillirEsprits();
    return { ok: true, texte: '' };
  }
  if (action.type === 'preparerLucy') {
    // Lucy arrive au combat à son niveau (niveau 1 au début), en pleine forme.
    partie.heros.lucy = soignerHeros(H.lucy, partie.heros.lucy, E);
    return { ok: true, texte: '' };
  }
  if (action.type === 'soigner') {
    for (const id of action.heros) partie.heros[id] = soignerHeros(H[id], partie.heros[id], E);
    return { ok: true, texte: '' };
  }
  if (action.type === 'rejoindre') {
    if (!partie.equipe.includes(action.heros)) partie.equipe = [...partie.equipe, action.heros];
    return { ok: true, texte: '' };
  }
  if (action.type === 'changerEquipe') {
    // Une autre équipe part (id de guilde.equipes) ou l'équipe de l'histoire revient (null). Celle qui attend garde
    // sa composition du moment (Lucy enlevée, Macao arrivé…) et son point de sauvegarde (lacryma).
    const { equipe_active: active = null, equipe_attente: attente } = partie.histoire;
    const id = action.equipe ?? null;
    if (id === active || (id && !guilde.equipes[id]?.membres)) return { ok: false, texte: '' };
    const principale = active ? attente : { equipe: [...partie.equipe], point_controle: partie.histoire.point_controle ?? null };
    // Macao a pu quitter l'équipe pendant qu'elle attendait (`mage_parti`) : il ne revient pas avec elle.
    const restes = (ids) => ids.filter((h) => h !== 'mauvefeu' || !partie.histoire.mage_parti);
    partie.equipe = id ? [...guilde.equipes[id].membres] : restes(principale.equipe);
    partie.histoire = {
      ...partie.histoire,
      equipe_active: id,
      equipe_attente: id ? principale : null,
      point_controle: id ? null : principale.point_controle,
    };
    return { ok: true, texte: '' };
  }
  if (action.type === 'composerEquipe') {
    const { membres, max } = guilde.modeLibre;
    // L'ordre de la liste, pas celui des clics : la même équipe est toujours rangée pareil.
    const choisis = membres.filter((id) => action.membres.includes(id));
    if (!modeLibre() || !choisis.length || choisis.length > max || choisis.length !== action.membres.length) return { ok: false, texte: '' };
    if (memeEquipe(choisis, partie.equipe)) return { ok: false, texte: '' };
    const { equipe_active: active = null, equipe_attente: attente, point_controle = null } = partie.histoire;
    const principale = active ? attente : { equipe: [...partie.equipe], point_controle };
    // Une équipe connue garde son nom, donc ses scènes et ses missions.
    const connue = Object.keys(guilde.equipes).find((id) => guilde.equipes[id].membres && memeEquipe(guilde.equipes[id].membres, choisis));
    const id = memeEquipe(principale.equipe, choisis) ? null : (connue ?? LIBRE);
    partie.equipe = id ? choisis : [...principale.equipe];
    partie.histoire = { ...partie.histoire, equipe_active: id, equipe_attente: id ? principale : null, point_controle: id ? null : principale.point_controle };
    return { ok: true, texte: '' };
  }
  if (action.type === 'garantirCle') {
    // Le combat de l'histoire a besoin de cette clé : si le joueur ne l'a pas équipée, Lucy la prend (à la place de sa clé d'or, s'il n'y a plus de place).
    const e = partie.heros[action.heros];
    if (e.equipement.includes(action.cle)) return { ok: true, texte: '' };
    const memeRang = e.equipement.find((id) => E[id]?.type === 'cle' && E[id].rang === E[action.cle].rang);
    let objets = partie.objets[action.cle] > 0 ? partie.objets : ajouterObjet(partie.objets, action.cle, 1);
    let etat = e;
    const complet = occupes(e, E, typeEmplacement(E[action.cle])) >= emplacements(H[action.heros], e.niveau)[typeEmplacement(E[action.cle])];
    if (memeRang && complet) ({ etat, inventaire: objets } = desequiper(etat, objets, memeRang));
    ({ etat, inventaire: objets } = equiper(H[action.heros], etat, objets, E[action.cle], E));
    partie.heros[action.heros] = etat;
    partie.objets = objets;
    accueillirEsprits();
    return { ok: true, texte: '' };
  }
  if (action.type === 'quitter') {
    partie.equipe = partie.equipe.filter((id) => id !== action.heros);
    return { ok: true, texte: '' };
  }
  if (action.type === 'departMage') {
    laisserPartirMage();
    return { ok: true, texte: '' };
  }
  if (action.type === 'rendreMission') {
    const mission = missions.find((m) => m.id === action.mission);
    // Les deux joueurs l'ont rendue en même temps : une seule récompense.
    if (estAccomplie(mission, partie.guilde)) return { ok: false, texte: '' };
    partie.guilde = terminerMission(partie.guilde, mission, partie.histoire);
    // Ce que le client donne en plus des joyaux : des objets, et des techniques qui ne s'apprennent que là.
    for (const [id, n] of Object.entries(mission.bonus?.objets ?? {})) partie.objets = ajouterObjet(partie.objets, id, n);
    for (const [id, liste] of Object.entries(mission.bonus?.techniques ?? {})) {
      for (const technique of liste) partie.heros[id] = apprendreTechnique(partie.heros[id], technique);
    }
    return { ok: true, texte: '' };
  }
  throw new Error(`Action inconnue : ${action.type}`);
}

/** Jeu à 2 : ce que l'autre joueur lit quand on achète, équipe ou utilise un objet (null : rien à dire). */
export function texteAvis(action, joueur) {
  const modele = guilde.textes.avis[action.type];
  if (!modele) return null;
  return modele
    .replace('{joueur}', joueur)
    .replace('{objet}', ARTICLES[action.objet]?.nom ?? '')
    .replace('{heros}', H[action.heros]?.nom ?? '');
}

/** Les PV et PM actuels ne dépassent pas le maximum (après avoir retiré un Pin d'endurance…). */
function bornerPvPm(id, e) {
  const s = statsDuHeros(H[id], e, E);
  return { ...e, pv: Math.min(e.pv, s.pv), pm: Math.min(e.pm, s.pm ?? 0) };
}

/** Lucy lit Daybreak depuis sa fuite dans le manoir jusqu'aux frères Vanish : elle ne joue qu'un tour sur deux. */
function litEnCombattant(id) {
  const { heros, depuis, jusqua } = residence.lecture;
  return id === heros && Boolean(partie.histoire[depuis]) && !partie.histoire[jusqua];
}

/**
 * Les héros de l'équipe, prêts pour un combat (niveau, stats, équipement, PV actuels).
 * `ids` : pour choisir qui se bat (Natsu malade sur le bateau…) ; `statuts` : { id: { statut: durée } }.
 */
export function equipeDeCombat(ids = partie.equipe, statuts = {}) {
  return ids.map((id) => {
    const d = definitionCombat(H[id], partie.heros[id], E);
    return { ...d, ...(statuts[id] && { statuts: statuts[id] }), ...(litEnCombattant(id) && { lecture: true }) };
  });
}

/**
 * Fin d'un combat (victoire, défaite ou fuite) : expérience pour ceux qui y étaient,
 * puis un peu de PV et de PM rendus, seulement si on a gagné (fuir ne rend rien).
 * Renvoie le bilan pour l'écran de fin (avec noms et barres d'XP).
 */
export function finDeCombat(etatCombat, ennemis) {
  const victoire = etatCombat.issue === 'victoire';
  const avantCombat = partie.heros;
  const { etats, bilan } = terminerCombat({
    defs: H,
    etats: partie.heros,
    // Un héros malade (mal des transports) n'a rien fait : pas d'expérience.
    unites: etatCombat.unites.filter((u) => !(u.statuts.malade > 0) && !u.invocateur),
    xp: victoire ? xpDesEnnemis(ennemis) : 0,
  });
  partie.heros = etats;
  if (victoire) {
    // Après une victoire, chacun récupère 35 % de ses PM max.
    partie.heros = Object.fromEntries(Object.entries(etats).map(([id, e]) => [id, H[id] ? recupererPm(H[id], e, E) : e]));
    // Toute l'équipe récupère 15 % de ses PV max, ainsi que ceux qui ont combattu sans en faire partie (Lucy au bateau).
    const combattants = etatCombat.unites.filter((u) => u.camp === 'heros' && !u.invocateur).map((u) => u.modele);
    for (const id of new Set([...partie.equipe, ...combattants])) partie.heros[id] = recupererPv(H[id], partie.heros[id], E);
  }
  const bilanEsprits = progresserEsprits(etatCombat, victoire ? xpDesEnnemis(ennemis) : 0);
  const bilanHeros = bilan.map((b) => {
    const e = partie.heros[b.id];
    const avant = avantCombat[b.id];
    const u = etatCombat.unites.find((x) => x.modele === b.id && x.camp === 'heros');
    return {
      ...b,
      nom: H[b.id].nom,
      couleur: H[b.id].couleur,
      note: b.xp ? undefined : "K.O. : pas d'XP",
      niveau: e.niveau,
      ...pick(avancementXp(e), ['part', 'restant']),
      ...etatAffiche(b.id),
      avant: { niveau: avant.niveau, part: avancementXp(avant).part, pv: Math.max(0, u.pv), pm: u.pm },
      montees: nommerActions(b.montees),
      debloque: [...techniquesApprises(b.montees), ...nouveautesHeros(b.id, avant.niveau, e.niveau)],
    };
  });
  return [...bilanHeros, ...bilanEsprits];
}

const pick = (o, cles) => Object.fromEntries(cles.map((c) => [c, o[c]]));

/** Statistiques (équipement compris), PV et PM d'un héros en ce moment, pour l'écran de fin. */
function etatAffiche(id) {
  const e = partie.heros[id];
  return { stats: statsDuHeros(H[id], e, E), pv: e.pv, pm: e.pm };
}

/**
 * Le bilan avec les PV et PM du moment : l'histoire a pu soigner l'équipe juste après le combat.
 * `soignes` : à deux, l'invité ne soigne personne lui-même, il montre seulement les jauges pleines.
 */
export function relireBilan(bilan, soignes = false) {
  return bilan.map((b) => {
    if (b.esprit) return b;
    const a = etatAffiche(b.id);
    return { ...b, ...a, ...(soignes && { pv: a.stats.pv, pm: a.stats.pm ?? 0 }) };
  });
}

const nommerActions = (montees) => montees.map((m) => ({ ...m, nouvellesActions: m.nouvellesActions.map((a) => actions[a].nom) }));

/** Techniques apprises pendant ces niveaux, à annoncer. */
const techniquesApprises = (montees) =>
  montees.flatMap((m) => m.nouvellesActions).map((a) => ({ titre: `${guilde.textes.niveaux.technique} : ${actions[a].nom}`, detail: actions[a].description }));

/** Ce qu'un héros gagne d'autre entre deux niveaux : places pour ses clés, résistances. */
function nouveautesHeros(id, de, a) {
  const T = guilde.textes.niveaux;
  const def = H[id];
  const nouveautes = [];
  const avant = emplacements(def, de);
  const apres = emplacements(def, a);
  if (['cle_or', 'cle_argent'].some((t) => (apres[t] ?? 0) > (avant[t] ?? 0))) {
    const nombre = (n, [un, plusieurs]) => `${n} ${n > 1 ? plusieurs : un}`;
    nouveautes.push({
      titre: T.cles,
      detail: T.clesDetail.replace('{heros}', def.nom).replace('{or}', nombre(apres.cle_or, T.cleOr)).replace('{argent}', nombre(apres.cle_argent, T.cleArgent)),
    });
  }
  for (const [element, gain] of Object.entries(def.croissanceResistances ?? {})) {
    if (a > de) nouveautes.push({ titre: T.resistance, element, detail: `+${gain * (a - de)} %` });
  }
  return nouveautes;
}

/**
 * Les esprits apparus pendant le combat (même repartis ou tombés) gagnent la même expérience que les héros,
 * une fois par combat. Les autres ne gagnent rien, mais montent s'ils n'attendaient que leur maître.
 */
function progresserEsprits(etatCombat, xp) {
  const lignes = [];
  for (const s of esprits.filter((x) => partie.esprits[x.id])) {
    const { niveau: niveauMaitre } = partie.heros[s.maitre];
    const avant = partie.esprits[s.id];
    const gagne = etatCombat.apparus?.includes(s.id) ? xp : 0;
    const { etat, montees } = gagnerXpEsprit(s, H[s.maitre], avant, gagne, niveauMaitre);
    partie.esprits = { ...partie.esprits, [s.id]: etat };
    if (!gagne && !montees.length) continue;
    const { part, restant, bloque } = avancementEsprit(s, etat, niveauMaitre);
    lignes.push({
      id: s.id,
      nom: s.nom,
      couleur: s.couleur,
      esprit: true,
      xp: etat.xp - avant.xp,
      note: bloque ? `Attend le niveau ${etat.niveau + 1} de ${H[s.maitre].nom}` : undefined,
      niveau: etat.niveau,
      part,
      restant,
      stats: statsEsprit(s, H[s.maitre], etat.niveau),
      avant: { niveau: avant.niveau, part: avancementEsprit(s, avant, niveauMaitre).part },
      montees: nommerActions(montees),
      debloque: techniquesApprises(montees),
    });
  }
  return lignes;
}

/**
 * Jeu à 2 : remet les héros, les esprits et la bourse comme avant le combat. L'hôte peut finir le combat le premier
 * et envoyer la partie déjà à jour : sans cela, l'invité compterait l'expérience et les joyaux deux fois.
 */
export function revenirAvantCombat(donnees) {
  const { heros: h, esprits: s, guilde: g } = structuredClone(donnees);
  Object.assign(partie, { heros: h, esprits: s, guilde: g });
}

/** Commande « Objets » en combat : le sac, et retirer un objet utilisé. */
export const objetsDeCombat = {
  liste: () => objets.map((o) => ({ ...o, quantite: quantite(partie.objets, o.id) })),
  utiliser: (id) => (partie.objets = retirerObjet(partie.objets, id)),
};

// ---------- Portraits ----------
const portraitsProvisoires = {};
/** Chaque héros en pied, de face (page d'équipement) : { url, largeur, hauteur } en pixels de sprite. */
const silhouettes = {};
/** Prépare l'image en pied de chaque héros, et sa tête (utilisée s'il n'a pas de portrait), depuis son sprite d'exploration. */
export async function preparerPortraits() {
  await Promise.all(
    heros
      .map((d) => d.id)
      .filter((id) => !silhouettes[id])
      .map(async (id) => {
        const feuille = await feuilleExploration(H[id]);
        // Case « bas », image 0 : on cadre le haut du personnage (partie non transparente).
        const finesse = feuille.finesse ?? 1;
        const cote = 64 * finesse;
        const caseImg = document.createElement('canvas');
        caseImg.width = caseImg.height = cote;
        const c0 = caseImg.getContext('2d');
        c0.drawImage(feuille, 0, 0, cote, cote, 0, 0, cote, cote);
        const alpha = c0.getImageData(0, 0, cote, cote).data;
        let x1 = cote, y1 = cote, x2 = 0, y2 = 0;
        for (let i = 3; i < alpha.length; i += 4) {
          if (alpha[i] < 128) continue;
          const p = (i - 3) / 4;
          x1 = Math.min(x1, p % cote);
          x2 = Math.max(x2, p % cote);
          y1 = Math.min(y1, Math.floor(p / cote));
          y2 = Math.max(y2, Math.floor(p / cote));
        }
        const pied = document.createElement('canvas');
        pied.width = Math.max(1, x2 - x1 + 1);
        pied.height = Math.max(1, y2 - y1 + 1);
        pied.getContext('2d').drawImage(caseImg, -x1, -y1);
        silhouettes[id] = { url: pied.toDataURL(), largeur: pied.width / finesse, hauteur: pied.height / finesse };
        const taille = Math.max(16 * finesse, Math.min(40 * finesse, x2 - x1 + 4 * finesse));
        const cx = (x1 + x2) / 2;
        const toile = document.createElement('canvas');
        toile.width = toile.height = taille;
        const ctx = toile.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(caseImg, Math.round(cx - taille / 2), Math.max(0, y1 - 2), taille, taille, 0, 0, taille, taille);
        portraitsProvisoires[id] = toile.toDataURL();
      }),
  );
}

/** Portrait d'un héros (image de assets/portraits, sinon la tête de son sprite). */
export function portrait(id) {
  return PORTRAITS[id] ?? portraitsProvisoires[id] ?? null;
}

// ---------- Fenêtres ----------
function ficheHeros(id) {
  const def = H[id];
  const e = partie.heros[id];
  const stats = statsDuHeros(def, e, E);
  const av = avancementXp(e);
  const { actions: toutes, coutsActions: couts } = definitionCombat(def, e, E);
  const connues = toutes.filter((a) => a !== 'defense');
  const futures = (def.competences ?? []).filter((c) => c.niveau > e.niveau);
  return {
    id,
    nom: def.nom,
    couleur: def.couleur,
    portrait: portrait(id),
    niveau: e.niveau,
    niveauMax: NIVEAU_MAX,
    xp: e.xp,
    xpRestant: av.restant,
    part: av.part,
    pv: e.pv,
    pvMax: stats.pv,
    pm: e.pm,
    pmMax: stats.pm,
    stats,
    resistances: resistancesDuHeros(def, e, E),
    esprits: fichesEsprits(id),
    techniques: [...connues.map((a) => ficheTechnique(a, undefined, couts)), ...futures.map((c) => ficheTechnique(c.action, c.niveau, couts))],
    prochaines: [...prochaines(def.competences, e.niveau), ...prochainesCles(def, e.niveau)],
  };
}

/** Une technique pour l'onglet « Compétences » ; `niveau` : celui où elle sera apprise (absent si elle l'est déjà). */
function ficheTechnique(id, niveau, couts = {}) {
  const { nom, description, effet, coutTotal } = actions[id];
  return { nom, description, coutTotal, cout: coutAction(actions[id], partie.esprits, 0, couts[id]), element: effet.element ?? effet.puis?.element, niveau, acquise: niveau === undefined };
}

/** Les compétences apprises au prochain palier : [{ niveau, nom }]. */
function prochaines(competences = [], niveau) {
  const futures = competences.filter((c) => c.niveau > niveau);
  const palier = Math.min(...futures.map((c) => c.niveau));
  return futures.filter((c) => c.niveau === palier).map((c) => ({ niveau: c.niveau, nom: actions[c.action].nom }));
}

/** La prochaine place pour une clé (Lucy n'apprend pas de technique : ses clés en tiennent lieu). */
function prochainesCles(def, niveau) {
  const T = guilde.textes.niveaux;
  const b = (def.cles?.bonus ?? []).filter((x) => x.niveau > niveau).sort((x, y) => x.niveau - y.niveau)[0];
  return b ? [{ niveau: b.niveau, nom: T.placeCle.replace('{cle}', (b.rang === 'or' ? T.cleOr : T.cleArgent)[0]) }] : [];
}

/** Les esprits d'un héros dont on possède la clé (portée ou dans le sac), pour sa fiche. */
function fichesEsprits(idHeros) {
  const maitre = partie.heros[idHeros];
  return esprits
    .filter((s) => s.maitre === idHeros && partie.esprits[s.id])
    .map((s) => {
      const e = partie.esprits[s.id];
      return {
        nom: s.nom,
        niveau: e.niveau,
        niveauMax: NIVEAU_MAX,
        ...avancementEsprit(s, e, maitre.niveau),
        attend: H[idHeros].nom,
        stats: statsEsprit(s, H[idHeros], e.niveau),
        techniques: [
          ...(s.actions ?? []).filter((a) => a !== 'defense').map((a) => ficheTechnique(a)),
          ...(s.competences ?? []).map((c) => ficheTechnique(c.action, c.niveau > e.niveau ? c.niveau : undefined)),
        ],
        prochaines: prochaines(s.competences, e.niveau),
      };
    });
}

/** Équipement d'un héros pour l'onglet « Équipement » du menu. */
function ficheEquipement(id) {
  const def = H[id];
  const e = partie.heros[id];
  const places = emplacements(def, e.niveau);
  return {
    id,
    nom: def.nom,
    couleur: def.couleur,
    portrait: portrait(id),
    silhouette: silhouettes[id],
    niveau: e.niveau,
    stats: statsDuHeros(def, e, E),
    bonus: bonusEquipement(e, E).stats,
    resistances: resistancesDuHeros(def, e, E),
    degatsMagiques: bonusEquipement(e, E).degatsMagiques,
    emplacements: Object.entries(places)
      .filter(([, max]) => max > 0)
      .map(([type, max]) => ({
        type,
        nom: NOMS_EMPLACEMENTS[type] ?? type,
        max,
        portes: equipementsPortes(e, E).filter((o) => typeEmplacement(o) === type),
        // Ce qu'on peut mettre dans cet emplacement (dans le sac, et que ce héros peut porter).
        disponibles: equipements
          .filter((o) => typeEmplacement(o) === type && quantite(partie.objets, o.id) > 0 && (!o.pour || o.pour.includes(id)))
          .map((o) => ({ ...o, quantite: quantite(partie.objets, o.id), dejaPorte: dejaPorte(e, o) })),
      })),
  };
}

/** L'équipe, et Lucy derrière le mur de glace : on lui passe ses clés avant son combat. */
const equipables = () => (partie.histoire.lucy_retrouvee && !equipeActive() && !partie.equipe.includes('lucy') ? [...partie.equipe, 'lucy'] : partie.equipe);

/** Onglet « Attribuer personnages » du menu : réglé par la session (elle sait qui joue avec qui). */
let attribution = null;
export function reglerAttribution(a) {
  attribution = a;
}

/** Les objets clés en main en ce moment : ceux dont le drapeau `si` est passé, et pas encore `sauf`. */
export const objetsClesEnMain = (histoire = partie.histoire) => objetsCles.filter((d) => histoire[d.si] && !histoire[d.sauf]);

/** Menu du joueur (équipe, objets, qui joue qui), pour l'exploration. */
export const menuPartie = {
  texte: '☰ Menu',
  ouvrir: (fermer, onglet) =>
    creerMenu(
      {
        equipe: () => partie.equipe.map(ficheHeros),
        objets: objetsDeCombat.liste,
        objetsCles: () => objetsClesEnMain().map((d) => ({ ...d, image: imageObjetCle(d.image) })),
        equipement: () => equipables().map(ficheEquipement),
        equiper: (idObjet, idHeros) => faire({ type: 'equiper', objet: idObjet, heros: idHeros }),
        desequiper: (idObjet, idHeros) => faire({ type: 'desequiper', objet: idObjet, heros: idHeros }),
        attribution,
        onglet,
        joyaux: () => partie.guilde.joyaux,
        utiliserObjet: (idObjet, idHeros) => faire({ type: 'utiliser', objet: idObjet, heros: idHeros }),
      },
      fermer,
    ),
};

/** Boutique (un PNJ marchand). `articles` : ids vendus (par défaut, les objets de soin). */
/**
 * Ce que vend un marchand : ses articles, plus son `arrivage` { mission, articles, accueil? } une fois cette mission accomplie.
 */
export function etalage({ articles, accueil, arrivage }) {
  if (!arrivage || !estAccomplie({ id: arrivage.mission }, partie.guilde)) return { articles, accueil };
  return { articles: [...articles, ...arrivage.articles], accueil: arrivage.accueil ?? accueil };
}

export function ouvrirBoutique(api, { titre, ...marchand }) {
  const { articles, accueil } = etalage(marchand);
  const vendus = (articles ?? objets.map((o) => o.id)).map((id) => ARTICLES[id]).filter(Boolean);
  api.ouvrirFenetre((fermer) =>
    creerBoutique(
      {
        titre,
        accueil,
        articles: () =>
          vendus.map((o) => {
            // Une clé ou un foulard ne s'achète qu'une fois (dans le sac ou déjà porté) : un deuxième ne servirait à rien.
            const portee = Object.values(partie.heros).some((h) => (h.equipement ?? []).includes(o.id));
            return { ...o, possede: quantite(partie.objets, o.id) + (portee ? 1 : 0), unique: ['cle', 'foulard'].includes(o.type) };
          }),
        joyaux: () => partie.guilde.joyaux,
        acheter: (id) => faire({ type: 'acheter', objet: id }),
      },
      fermer,
    ),
  );
}

/** Rend une mission de l'histoire à la guilde (une seule fois) : la récompense va dans la bourse. */
export function rendreMission(id) {
  faire({ type: 'rendreMission', mission: id });
}

/** Avance l'histoire (partagé avec l'autre joueur, sauvegardé). */
export function avancerHistoire(cle, valeur) {
  faire({ type: 'histoire', cle, valeur });
}

/** Achète la tenue de la mission du comte (content/fairy/shirotsume.json, `tenue`) ; faux s'il manque des joyaux. */
export function acheterTenue() {
  return faire({ type: 'acheterTenue' }).ok;
}

/** La tenue que porte ce héros en ce moment, ou null : ses images sont <héros>_<tenue>_exploration.png et _combat.png. */
export function tenuePortee(id) {
  const { heros: habille, image, drapeaux } = shirotsume.tenue;
  return id === habille && partie.histoire?.[drapeaux.portee] ? image : null;
}
suivreTenues(tenuePortee);

/** Ouvre un coffre (une seule fois) et met son contenu dans le sac. Renvoie la liste des objets trouvés. */
export function ouvrirCoffre(id, contenu) {
  return faire({ type: 'coffre', id, contenu }).texte;
}

export function coffreOuvert(id) {
  return Boolean(partie.histoire[`coffre:${id}`]);
}

/** Lucy au niveau de l'équipe, en pleine forme (avant son premier combat). */
export function preparerLucy() {
  faire({ type: 'preparerLucy' });
}

/** Soigne complètement ces héros (après le bateau, après une défaite de l'histoire). */
export function soignerTous(heros) {
  faire({ type: 'soigner', heros });
}

/** Un héros rejoint l'équipe pour de bon (Lucy après Hargeon). */
export function rejoindreEquipe(id) {
  faire({ type: 'rejoindre', heros: id });
}

/** Ce héros a la clé et la porte (combat de l'histoire qui en a besoin). */
export function garantirCle(id, cle) {
  faire({ type: 'garantirCle', heros: id, cle });
}

/** On reçoit une clé pendant une scène de l'histoire, qui est alors passée (`drapeau`). */
export function trouverCle(cle, drapeau) {
  faire({ type: 'trouverCle', cle, drapeau });
}

/** Part avec une autre équipe (id de guilde.equipes), ou avec celle de l'histoire (null). */
export function changerEquipe(id) {
  faire({ type: 'changerEquipe', equipe: id });
}

/** Mode libre : part avec ces héros (ids). Renvoie faux si l'équipe est refusée ou déjà en route. */
export function composerEquipe(membres) {
  return faire({ type: 'composerEquipe', membres }).ok;
}

/** Un héros à choisir : { id, nom, niveau, couleur, portrait }. */
const ficheChoix = (id) => ({ id, nom: H[id].nom, couleur: H[id].couleur, niveau: partie.heros[id].niveau, portrait: portrait(id) });

/** Les héros disponibles en mode libre. */
export const herosLibres = () => guilde.modeLibre.membres.map(ficheChoix);

/** Une équipe pour la fenêtre de Maître Makarov : { id, nom, active, membres: [{ nom, niveau, couleur, portrait }] }. */
export function ficheEquipe(id) {
  const active = id === equipeActive();
  const ids = id ? guilde.equipes[id].membres : equipePrincipale();
  return {
    id,
    nom: guilde.equipes[id ?? 'principale'].nom,
    active,
    membres: ids.map(ficheChoix),
  };
}

/** Un héros n'est plus dans l'équipe (Lucy enlevée) ; il garde son niveau et son équipement. */
export function quitterEquipe(id) {
  faire({ type: 'quitter', heros: id });
}

/** Macao a retrouvé son fils : il quitte l'équipe et rend l'équipement prêté. */
export function quitterMage() {
  faire({ type: 'departMage' });
}

/** Parler à l'aubergiste : retient le lieu, et soigne l'équipe contre quelques joyaux si besoin. Renvoie { ok, texte }. */
export function seReposer(prix, textes, lieu) {
  return faire({ type: 'reposer', prix, textes, lieu });
}

/** La dernière auberge où l'on a parlé à l'aubergiste : 'magnolia' (par défaut), 'hargeon' ou 'shirotsume'. */
export function derniereAuberge() {
  return partie.histoire.derniere_auberge ?? null;
}

export const perteGameOver = (joyaux) => Math.floor(joyaux * PERTE_GAME_OVER);

/** Game over : -10 % des joyaux, équipe soignée. Renvoie les joyaux perdus. */
export function subirGameOver() {
  return faire({ type: 'gameOver' })?.perte ?? 0;
}
