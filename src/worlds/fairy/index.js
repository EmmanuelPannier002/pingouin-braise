/**
 * Monde Fairy Tail : on choisit sa partie (solo ou à 2), on arrive par la porte de la ville,
 * on se promène jusqu'à la guilde, on prend une mission au mur de quêtes, et la mission lance un combat.
 * En sortant de la ville, on arrive sur la carte du royaume.
 * Tout le contenu de l'univers (noms, magies, textes) est dans content/fairy/.
 *
 * Chaque partie a sa propre sauvegarde (dans le navigateur, voir src/engine/sauvegardes.js).
 *
 * Jeu à 2 : l'hôte crée une partie à 2 et envoie le lien ; chacun choisit son personnage.
 * L'hôte fait autorité : c'est lui qui change de lieu (l'invité le lui demande) et qui garde la sauvegarde.
 * Chacun dirige son personnage ; en combat, les deux navigateurs jouent le même combat (même graine)
 * et s'envoient seulement les choix de leurs héros.
 */
import actions from '../../../content/fairy/actions.json';
import heros from '../../../content/fairy/heros.json';
import ennemis from '../../../content/fairy/ennemis.json';
import guilde from '../../../content/fairy/guilde.json';
import missions from '../../../content/fairy/missions.json';
import ville from '../../../content/fairy/ville.json';
import monde from '../../../content/fairy/monde.json';
import { creerEcranParties, creerSalon } from '../../engine/ecrans.js';
import { el } from '../../engine/exploration.js';
import { creerReseau, lienInvitation } from '../../engine/reseau.js';
import { chargerPartie, creerPartie, enregistrerPartie, listerParties, supprimerPartie } from '../../engine/sauvegardes.js';
import { creerSceneCombat } from '../../engine/sceneCombat.js';
import { construireDecorClairiere } from './decorCombat.js';
import { creerSceneGuilde } from './guilde.js';
import { creerSceneCarte } from './carte.js';
import { formaterJoyaux, terminerMission } from './missions.js';
import {
  appliquerAction,
  avancerHistoire,
  chargerDonnees,
  equipeDeCombat,
  exporterDonnees,
  finDeCombat,
  menuPartie,
  nouvellesDonnees,
  objetsDeCombat,
  ouvrirBoutique,
  partie,
  portrait,
  preparerPortraits,
  reglerSurAction,
  seReposer,
} from './partie.js';
import { feuillesCombat } from './sprites.js';
import { creerSceneVille } from './ville.js';

const MONDE = 'fairy';
const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const E = parId(ennemis);

let dejaAccueilli = false;

/**
 * La session en cours :
 * { id (sauvegarde, null = pas de sauvegarde), mode: 'solo'|'duo', role: 'hote'|'invite'|null,
 *   reseau, choix: { hote, invite } (personnages), jeu, retourHub, scene: nom du lieu actuel }
 */
let session = null;

// ---------- Entrée dans le monde ----------

export async function creerScene(jeu, { retourHub }) {
  await preparerPortraits();
  terminerSession();
  const params = new URLSearchParams(location.search);
  const local = params.get('reseau') === 'local';
  if (params.get('rejoindre')) {
    const id = params.get('rejoindre');
    // On retire le lien de l'adresse : un rechargement ramène au hub, pas à la partie.
    history.replaceState(null, '', location.pathname + (params.has('debug') ? '?debug' : ''));
    return rejoindrePartie(jeu, retourHub, id, local);
  }
  // Pour tester : …/?monde=fairy&lieu=carte arrive directement sur la carte du royaume (partie non sauvegardée).
  if (params.get('lieu') === 'carte') {
    demarrerSession({ jeu, retourHub, id: null, mode: 'solo' });
    return fabriquer('carte', { arrivee: 'magnolia' });
  }
  // En développement seulement : …&lieu=mission&mission=<id> lance directement un combat.
  if (import.meta.env?.DEV && params.get('lieu') === 'mission') {
    demarrerSession({ jeu, retourHub, id: null, mode: 'solo' });
    const mission = missions.find((m) => m.id === params.get('mission')) ?? missions.find((m) => m.combat);
    // &equipe=natsu,happy,lucy : choisir l'équipe ; &ennemis=bora,faux_mage_glace : choisir les ennemis ;
    // &cles=cle_plue,cle_horologium : clés de Lucy ; &malade=natsu : mal des transports.
    if (params.get('equipe')) partie.equipe = params.get('equipe').split(',');
    if (params.get('cles')) partie.heros.lucy = { ...partie.heros.lucy, equipement: params.get('cles').split(',') };
    if (params.has('xp')) {
      const { niveauPourXp } = await import('../../progression/progression.js');
      for (const id of partie.equipe) {
        const xp = Number(params.get('xp'));
        partie.heros[id] = { ...partie.heros[id], xp, niveau: niveauPourXp(xp) };
        partie.heros[id] = { ...partie.heros[id], pv: 9999, pm: 9999 };
      }
    }
    return fabriquer('mission', {
      mission: mission.id,
      graine: Date.now(),
      ennemis: params.get('ennemis')?.split(','),
      malades: params.get('malade')?.split(','),
    });
  }
  return ecranParties(jeu, retourHub, local);
}

function resume(donnees) {
  const niveaux = (donnees.equipe ?? guilde.equipe).map((id) => `${H[id].nom} Nv ${donnees.heros?.[id]?.niveau ?? 1}`).join(', ');
  return `${niveaux} · ${formaterJoyaux(donnees.guilde?.joyaux ?? 0)} J`;
}

function ecranParties(jeu, retourHub, local) {
  return creerEcranParties(jeu, {
    titre: 'Fairy Tail : choisis ta partie',
    parties: () => listerParties(MONDE).map((p) => ({ ...p, resume: resume(p.donnees) })),
    supprimer: supprimerPartie,
    retour: retourHub,
    nouvelle: (mode, nom) => {
      const n = listerParties(MONDE).length + 1;
      const p = creerPartie({ monde: MONDE, mode, nom: nom || (mode === 'duo' ? `Partie à 2 n° ${n}` : `Partie n° ${n}`), donnees: nouvellesDonnees() });
      lancerPartie(jeu, retourHub, p, local);
    },
    reprendre: (p) => lancerPartie(jeu, retourHub, chargerPartie(p.id), local),
  });
}

function lancerPartie(jeu, retourHub, p, local) {
  chargerDonnees(p.donnees);
  dejaAccueilli = Boolean(p.donnees.guilde?.accomplies?.length);
  if (p.mode === 'solo') {
    demarrerSession({ jeu, retourHub, id: p.id, mode: 'solo' });
    return aller('ville', { arrivee: 'porte' });
  }
  return jeu.changerScene(() => salonHote(jeu, retourHub, p, local));
}

// ---------- Session et déplacements ----------

function demarrerSession(s) {
  session = { role: null, reseau: null, choix: { hote: guilde.meneur, invite: null }, ...s };
  reglerSurAction((action) => {
    if (session?.role === 'invite') session.reseau.envoyer('action', action);
    else {
      sauvegarder();
      if (session?.role === 'hote') session.reseau.envoyer('partie', exporterDonnees());
    }
  });
}

function terminerSession() {
  session?.reseau?.fermer();
  session = null;
  reglerSurAction(null);
}

function sauvegarder() {
  if (session?.id && session.role !== 'invite') enregistrerPartie(session.id, { donnees: exporterDonnees() });
}

/**
 * Aller dans un lieu : 'ville' | 'guilde' | 'carte' | 'mission' | 'rencontre' | 'hub'.
 * En solo et pour l'hôte, on y va (et l'hôte emmène l'invité) ; l'invité, lui, le demande à l'hôte.
 */
function aller(nom, params = {}) {
  if (!session) return;
  if (session.role === 'invite') {
    session.reseau.envoyer('aller', { nom, params });
    return;
  }
  sauvegarder();
  if (nom === 'hub') {
    session.reseau?.envoyer('fin', {});
    const retour = session.retourHub;
    terminerSession();
    return retour();
  }
  session.reseau?.envoyer('scene', { nom, params, donnees: exporterDonnees() });
  return session.jeu.changerScene(() => fabriquer(nom, params));
}

function fabriquer(nom, params) {
  session.scene = nom;
  const jeu = session.jeu;
  if (nom === 'ville') return sceneVille(jeu, params);
  if (nom === 'guilde') return sceneGuilde(jeu, params);
  if (nom === 'carte') return sceneCarte(jeu, params);
  if (nom === 'mission') return sceneMission(jeu, params);
  if (nom === 'rencontre') return sceneRencontre(jeu, params);
  throw new Error(`Lieu inconnu : ${nom}`);
}

/** Qui je dirige, qui me suit, et le personnage de mon ami (à 2). */
function joueurs() {
  if (session?.mode !== 'duo') {
    // Toute l'équipe suit le meneur (Lucy aussi, une fois qu'elle l'a rejointe).
    return { meneur: H[guilde.meneur], suite: partie.equipe.filter((id) => id !== guilde.meneur).map((id) => H[id]) };
  }
  const moi = session.choix[session.role];
  const ami = session.choix[session.role === 'hote' ? 'invite' : 'hote'];
  return {
    meneur: H[moi],
    suite: [],
    distants: [H[ami]],
    decalage: session.role === 'invite' ? [1.2, 0.4] : [0, 0],
    synchro: synchroPositions(),
  };
}

/** Jeu à 2 : chacun envoie sa position ~10 fois par seconde et place le personnage de l'autre. */
function synchroPositions() {
  const { reseau } = session;
  const lieu = session.scene;
  let attente = 0;
  let arreter = null;
  let bandeau = null;
  let arreterEtat = null;
  return {
    surDemarrer(api) {
      arreter = reseau.sur('pos', (p) => p.lieu === lieu && api.deplacerDistant(0, p));
      bandeau = el('div', 'bandeau-duo');
      const maj = (etat) => {
        bandeau.textContent = etat.connecte ? '👥 À 2' : '👥 Ton ami s\'est déconnecté…';
        bandeau.classList.toggle('coupe', !etat.connecte);
      };
      maj(reseau.etat);
      arreterEtat = reseau.surEtat(maj);
      api.ui.append(bandeau);
    },
    chaqueImage(api, dt) {
      attente -= dt;
      if (attente > 0) return;
      attente = 0.1;
      reseau.envoyer('pos', { lieu, ...api.etatJoueur() });
    },
    surQuitter() {
      arreter?.();
      arreterEtat?.();
    },
  };
}

// ---------- Jeu à 2 : salon ----------

function herosDuSalon() {
  return guilde.equipe.map((id) => ({ id, nom: H[id].nom, couleur: H[id].couleur, portrait: portrait(id) }));
}

async function salonHote(jeu, retourHub, p, local) {
  const reseau = await creerReseau({ role: 'hote', idPartie: p.id, local });
  demarrerSession({ jeu, retourHub, id: p.id, mode: 'duo', role: 'hote', reseau });
  // On reprend les personnages choisis la dernière fois.
  session.choix = { hote: p.roles?.hote ?? guilde.meneur, invite: null };
  let message = null;
  const etat = () => ({ connecte: reseau.connecte, choix: session.choix, message });
  const salon = creerSalon(jeu, {
    role: 'hote',
    titre: `Partie à 2 : ${p.nom}`,
    lien: lienInvitation(MONDE, p.id, { local }),
    heros: herosDuSalon(),
    etat,
    choisir: (id) => {
      if (id === session.choix.invite) return;
      session.choix.hote = id;
      envoyerSalon();
    },
    commencer: () => {
      enregistrerPartie(p.id, { roles: { ...session.choix } });
      reseau.envoyer('debut', { choix: session.choix });
      aller('ville', { arrivee: 'porte' });
    },
    retour: () => {
      terminerSession();
      jeu.changerScene((j) => ecranParties(j, retourHub, local));
    },
  });
  function envoyerSalon() {
    reseau.envoyer('salon', { choix: session.choix });
    salon.rafraichir();
  }
  reseau.surEtat((e, quoi) => {
    if (!session) return;
    if (quoi === 'erreur') message = `⚠ Problème de connexion (${e.erreur}).`;
    if (quoi === 'connecte') {
      message = null;
      // L'ami arrive : il prend le personnage libre (s'il en choisit un autre, il le dira).
      if (!session.choix.invite) session.choix.invite = guilde.equipe.find((id) => id !== session.choix.hote) ?? null;
      reseau.envoyer('partie', exporterDonnees());
      if (session.scene) {
        // Il revient en cours de partie (page rechargée…) : on le remet dans le même lieu.
        reseau.envoyer('debut', { choix: session.choix });
        reseau.envoyer('scene', { nom: session.scene, params: session.dernierLieu ?? {}, donnees: exporterDonnees() });
      } else envoyerSalon();
    }
    if (!session?.scene) salon.rafraichir();
  });
  reseau.sur('choisir', (id) => {
    if (session.scene || id === session.choix.hote) return envoyerSalon();
    session.choix.invite = id;
    envoyerSalon();
  });
  // Pendant la partie : ce que demande l'invité.
  reseau.sur('aller', ({ nom, params }) => {
    // Les deux ont cliqué sur la même sortie : on n'y va qu'une fois.
    if (nom === session.scene && JSON.stringify(params) === JSON.stringify(session.dernierLieu)) return;
    aller(nom, params);
  });
  reseau.sur('action', (action) => {
    appliquerAction(action);
    sauvegarder();
    reseau.envoyer('partie', exporterDonnees());
  });
  return salon;
}

async function rejoindrePartie(jeu, retourHub, idPartie, local) {
  const reseau = await creerReseau({ role: 'invite', idPartie, local });
  demarrerSession({ jeu, retourHub, id: null, mode: 'duo', role: 'invite', reseau });
  let message = null;
  const salon = creerSalon(jeu, {
    role: 'invite',
    titre: 'Rejoindre une partie à 2',
    heros: herosDuSalon(),
    etat: () => ({ connecte: reseau.connecte, choix: session.choix, message }),
    choisir: (id) => reseau.envoyer('choisir', id),
    retour: () => {
      terminerSession();
      retourHub();
    },
  });
  session.choix = { hote: null, invite: null };
  reseau.surEtat((e, quoi) => {
    if (!session) return;
    if (quoi === 'erreur') message = e.erreur === 'peer-unavailable' ? 'La partie n\'est pas ouverte : ton ami doit lancer le salon.' : `⚠ Problème de connexion (${e.erreur}).`;
    if (quoi === 'connecte') message = null;
    if (!session?.scene) salon.rafraichir();
  });
  reseau.sur('salon', ({ choix }) => {
    session.choix = choix;
    salon.rafraichir();
  });
  reseau.sur('partie', (donnees) => chargerDonnees(donnees));
  reseau.sur('debut', ({ choix }) => (session.choix = choix));
  reseau.sur('scene', ({ nom, params, donnees }) => {
    chargerDonnees(donnees);
    jeu.changerScene(() => fabriquer(nom, params));
  });
  reseau.sur('fin', () => {
    terminerSession();
    retourHub();
  });
  return salon;
}

// ---------- Les lieux ----------

/** PNJ « de service » de la ville : la boutique et l'auberge. */
function surPnjVille(def, api) {
  const S = ville.services;
  if (def.service === 'boutique') {
    ouvrirBoutique(api, { titre: def.nom, accueil: def.accueil ?? S.boutiqueAccueil, articles: def.articles });
    return true;
  }
  if (def.service === 'auberge') {
    api.ouvrirDialogue([{ qui: def.nom, texte: seReposer(S.prixAuberge, S) }]);
    return true;
  }
  return false;
}

function retenir(nom, params) {
  session.dernierLieu = params;
  session.scene = nom;
}

function sceneVille(jeu, { arrivee }) {
  retenir('ville', { arrivee });
  return creerSceneVille(jeu, {
    ville,
    guilde,
    joueurs: joueurs(),
    arrivee,
    menu: menuPartie,
    surPnj: surPnjVille,
    entrerGuilde: () => aller('guilde', { arrivee: 'porte' }),
    quitterVille: () => aller('carte', { arrivee: 'magnolia' }),
  });
}

function sceneCarte(jeu, { arrivee }) {
  retenir('carte', { arrivee });
  return creerSceneCarte(jeu, {
    monde,
    nomVille: ville.nom,
    guilde,
    joueurs: joueurs(),
    arrivee,
    menu: menuPartie,
    entrerVille: () => aller('ville', { arrivee: 'porte' }),
    retourHub: () => aller('hub'),
    // Les combats aléatoires sont décidés par l'hôte (ou en solo).
    ...(session.role !== 'invite' && {
      rencontre: (ennemis, position) => aller('rencontre', { ennemis, position, graine: Date.now() }),
    }),
  });
}

function sceneGuilde(jeu, { arrivee }) {
  retenir('guilde', { arrivee });
  const accueil = !dejaAccueilli;
  dejaAccueilli = true;
  return creerSceneGuilde(jeu, {
    guilde,
    missions,
    ennemisParId: E,
    joueurs: joueurs(),
    etat: () => partie.guilde,
    arrivee,
    accueil,
    menu: menuPartie,
    sortir: () => aller('ville', { arrivee: 'guilde' }),
    histoire: (id) => partie.histoire[id],
    accepterHistoire: (mission) => avancerHistoire(mission.id, mission.histoire.etape),
    lancerMission: (mission) => aller('mission', { mission: mission.id, graine: Date.now() }),
  });
}

async function sceneMission(jeu, { mission: idMission, graine, ennemis: idsEnnemis, malades = [] }) {
  retenir('mission', { mission: idMission, graine, ennemis: idsEnnemis, malades });
  const mission = missions.find((m) => m.id === idMission);
  const T = guilde.textes;
  // Seuls les héros de l'équipe partent (et gagnent de l'expérience), à leur niveau et avec leurs PV actuels.
  const herosMission = equipeDeCombat(undefined, Object.fromEntries(malades.map((id) => [id, { malade: 99 }])));
  const ennemisMission = (idsEnnemis ?? mission.combat.ennemis).map((id) => E[id]);
  return creerSceneCombat(jeu, {
    heros: herosMission,
    ennemis: ennemisMission,
    graine,
    feuilles: await feuillesCombat(herosMission, ennemisMission),
    actions,
    objets: objetsDeCombat,
    intro: mission.combat.intro,
    textes: {
      victoire: T.victoireCombat,
      defaite: T.defaite,
      retour: T.retourGuilde,
      recommencer: T.recommencer,
      malade: T.malade,
    },
    construireDecor: construireDecorClairiere,
    ...optionsDuo(() => aller('mission', { mission: idMission, graine: Date.now() })),
    surFin: (issue, etatCombat) => {
      const bilan = finDeCombat(etatCombat, ennemisMission);
      if (issue === 'victoire') partie.guilde = terminerMission(partie.guilde, mission);
      sauvegarder();
      if (issue !== 'victoire') return { bilan };
      return { texte: T.victoireMission.replace('{joyaux}', formaterJoyaux(mission.recompense)), bilan };
    },
    retourHub: () => aller('guilde', { arrivee: 'tableau' }),
  });
}

/** Combat aléatoire sur la carte : on reprend la route au même endroit ; en cas de défaite, retour en ville. */
async function sceneRencontre(jeu, { ennemis: ids, position, graine }) {
  retenir('rencontre', { ennemis: ids, position, graine });
  const R = monde.rencontres;
  const T = guilde.textes;
  const herosCombat = equipeDeCombat();
  const ennemisCombat = ids.map((id) => E[id]);
  let issueFinale = null;
  return creerSceneCombat(jeu, {
    heros: herosCombat,
    ennemis: ennemisCombat,
    graine,
    feuilles: await feuillesCombat(herosCombat, ennemisCombat),
    actions,
    objets: objetsDeCombat,
    intro: R.intro,
    textes: { victoire: T.victoireCombat, defaite: T.defaite, retour: R.retour, recommencer: T.recommencer, malade: T.malade },
    construireDecor: construireDecorClairiere,
    ...optionsDuo(() => aller('rencontre', { ennemis: ids, position, graine: Date.now() })),
    surFin: (issue, etatCombat) => {
      issueFinale = issue;
      const bilan = finDeCombat(etatCombat, ennemisCombat);
      let texte = null;
      if (issue === 'victoire') {
        const butin = ennemisCombat.reduce((s, e) => s + (e.joyaux ?? 0), 0);
        partie.guilde = { ...partie.guilde, joyaux: partie.guilde.joyaux + butin };
        if (butin) texte = `Butin : +${formaterJoyaux(butin)} joyaux`;
      }
      sauvegarder();
      return { texte, bilan };
    },
    retourHub: () => (issueFinale === 'victoire' ? aller('carte', { arrivee: position }) : aller('ville', { arrivee: 'porte' })),
  });
}

/** Options de combat pour le jeu à 2 (rien en solo). */
function optionsDuo(recommencer) {
  if (session.mode !== 'duo') return {};
  const moi = session.choix[session.role];
  return {
    controle: (u) => (u.modele === moi ? 'local' : 'distant'),
    envoyerChoix: (choix, etat) => session.reseau.envoyer('choix', { tour: etat.tour, choix }),
    choixDistant: (acteur, etat) => attendreChoixDistant(etat.tour),
    recommencer,
  };
}

/**
 * Attend le choix de l'ami pour ce tour. S'il se déconnecte (ou l'est déjà), on joue à sa place :
 * l'hôte choisit pour lui (renvoie null).
 */
function attendreChoixDistant(tour) {
  const { reseau } = session;
  return new Promise((resoudre) => {
    let fini = false;
    const finir = (v) => {
      if (fini) return;
      fini = true;
      arreter();
      resoudre(v);
    };
    const arreter = reseau.surEtat((e) => !e.connecte && session.role === 'hote' && finir(null));
    if (!reseau.connecte && session.role === 'hote') return finir(null);
    reseau.attendre('choix', (d) => d.tour === tour).then((d) => finir(d.choix));
  });
}
