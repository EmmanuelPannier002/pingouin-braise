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
import * as THREE from 'three';
import actions from '../../../content/fairy/actions.json';
import heros from '../../../content/fairy/heros.json';
import ennemis from '../../../content/fairy/ennemis.json';
import guilde from '../../../content/fairy/guilde.json';
import missions from '../../../content/fairy/missions.json';
import ville from '../../../content/fairy/ville.json';
import monde from '../../../content/fairy/monde.json';
import hargeon from '../../../content/fairy/hargeon.json';
import shirotsume from '../../../content/fairy/shirotsume.json';
import residence from '../../../content/fairy/residence.json';
import foret from '../../../content/fairy/foret.json';
import hakobe from '../../../content/fairy/hakobe.json';
import peche from '../../../content/fairy/peche.json';
import { actualiserGroupes, creerRodeurs, etatRodeurs, mettreAJourRodeurs, nomRodeur, renvoyerRodeur, repousserRodeur, vaincreRodeur } from '../../progression/rodeurs.js';
import { attribuerHeros, autreRole, joueurDuHeros, normaliserRoles } from '../../progression/roles.js';
import { construireCabane, POINTS_CABANE } from './cabanePecheurs.js';
import { construireDecorCascade } from './cascadeCombat.js';
import { creerSceneCle } from './cleTombee.js';
import { creerSceneMur } from './murBrise.js';
import { PLANS_HAKOBE } from './decorHakobe.js';
import { creerEnlevement } from './enlevement.js';
import { creerSceneSentier } from './foret.js';
import { hauteurShirotsume, LIEUX_SHIROTSUME } from './planShirotsume.js';
import { creerSceneShirotsume } from './shirotsume.js';
import { construireAuberge, construireMagasinVetements, POINTS_VETEMENTS, TABLES_AUBERGE } from './interieursShirotsume.js';
import { construireSalonMelon, PLAN_SALON_MELON } from './salonMelon.js';
import { construireBibliotheque, PLAN_BIBLIOTHEQUE } from './bibliothequeEbar.js';
import { construireDecorBibliotheque, construireDecorManoir, construireDecorSouterrain } from './combatResidence.js';
import { construireSouterrain, PLAN_SOUTERRAIN } from './souterrainEbar.js';
import { scenesBibliotheque, scenesSouterrain } from './scenesResidence.js';
import { scenesGrille } from './sceneGrille.js';
import { scenesVraiLivre } from './sceneVraiLivre.js';
import { acteur, creerTroupe } from './troupe.js';
import { creerSceneHargeon, creerScenePort, fondu, jouerScene, raconter } from './hargeon.js';
import { construireMagasinEquipement } from './interieursVille.js';
import { construireAppartement, PLAN_APPARTEMENT } from './appartementLucy.js';
import { POINTS_PORT } from './decorHargeon.js';
import { creerSceneDefaiteBora } from './defaiteBora.js';
import { creerSceneNaufrage } from './naufrage.js';
import { asseoirClient, construireCaleBateau, construireMagasinMagie, construireRestaurant, creerSceneInterieur, POINTS_BATEAU, POINTS_REPAS } from './interieursHargeon.js';
import { nomJoueur } from '../../engine/panneauJoueurs.js';
import { creerChoixHeros, creerEcranParties, creerSalon } from '../../engine/ecrans.js';
import { el } from '../../engine/exploration.js';
import { creerChoixEquipe, creerCompositionEquipe } from '../../engine/menu.js';
import { creerReseau, lienInvitation } from '../../engine/reseau.js';
import { chargerPartie, copierPartie, creerPartie, enregistrerPartie, garderPartieAmi, listerParties, supprimerPartie } from '../../engine/sauvegardes.js';
import { creerSceneCombat } from '../../engine/sceneCombat.js';
import { construireDecorClairiere, construireDecorGrotte, construireDecorNeige, construireDecorPontBateau, construireDecorPortNuit } from './decorCombat.js';
import { creerSceneGuilde } from './guilde.js';
import { creerSceneCarte } from './carte.js';
import { objectifActuel, quetesADecouvrir } from './objectifs.js';
import { equipeConvient, estAccomplie, formaterJoyaux, recompenseMission, terminerMission } from './missions.js';
import {
  acheterTenue,
  appliquerAction,
  avancerHistoire,
  changerEquipe,
  composerEquipe,
  drapeauxPartie,
  herosLibres,
  LIBRE,
  modeLibre,
  chargerDonnees,
  coffreOuvert,
  trouverCle,
  ouvrirCoffre,
  preparerLucy,
  quitterEquipe,
  quitterMage,
  rejoindreEquipe,
  rendreMission,
  soignerTous,
  equipeActive,
  equipeDeCombat,
  equipeImposee,
  equipePrincipale,
  ficheEquipe,
  garantirCle,
  espritsDeCombat,
  exporterDonnees,
  finDeCombat,
  menuPartie,
  debutAJouer,
  donneesPartieCreee,
  objetsDeCombat,
  ouvrirBoutique,
  perteGameOver,
  partie,
  portrait,
  relireBilan,
  revenirAvantCombat,
  preparerPortraits,
  reglerAttribution,
  reglerSurAction,
  seReposer,
  derniereAuberge,
  subirGameOver,
  tenuePortee,
  texteAvis,
} from './partie.js';
import { adressesTextures, feuilleExploration, feuillesCombat } from './sprites.js';
import { chargerTextures } from '../../engine/textures.js';
import { creerSceneVille } from './ville.js';

const MONDE = 'fairy';
const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const H = parId(heros);
const E = parId(ennemis);

let dejaAccueilli = false;

/**
 * La session en cours :
 * { id (sauvegarde, null = pas de sauvegarde), mode: 'solo'|'duo', role: 'hote'|'invite'|null,
 *   reseau, choix: { hote, invite, combat } (qui joue qui, voir progression/roles.js), jeu, retourHub, scene: nom du lieu actuel }
 */
let session = null;

// ---------- Entrée dans le monde ----------

export async function creerScene(jeu, { retourHub }) {
  // En développement seulement : accès à la partie depuis la console (tests).
  if (import.meta.env?.DEV) window.__partie = partie;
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
  // En développement seulement : …&lieu=hargeon (ou port)&etape=<étape> pour tester l'histoire de Hargeon.
  if (import.meta.env?.DEV && ['ville', 'shirotsume', 'auberge', 'vetements', 'melon', 'bibliotheque', 'souterrain', 'residence', 'hargeon', 'port', 'histoire', 'naufrage', 'defaiteBora', 'restaurant', 'magie', 'equipement', 'appartement', 'bateau', 'guilde', 'foret', 'foret_fond', 'hakobe', 'hauteurs', 'grotte', 'cabane', 'cascade'].includes(params.get('lieu'))) {
    demarrerSession({ jeu, retourHub, id: null, mode: 'solo' });
    partie.histoire = { ...partie.histoire, [hargeon.mission]: params.get('etape') ?? 'acceptee' };
    if (params.has('jour')) partie.histoire.hargeon_jour = true; // …&etape=terminee&jour : Hargeon de jour, une fois Bora vaincu
    if (params.get('equipe')) partie.equipe = params.get('equipe').split(',');
    // &drapeaux=lucy_membre,disparition_macao : moments de l'histoire déjà passés.
    // &peche=indice : où en est la quête « Let's Fishing ».
    // &comte=acceptee : la quête du comte (sinon le drapeau comte_ebar).
    if (params.get('comte')) partie.histoire[shirotsume.mission] = params.get('comte');
    if (params.get('peche')) partie.histoire[peche.mission] = params.get('peche');
    for (const cle of params.get('drapeaux')?.split(',') ?? []) partie.histoire[cle] = true;
    if (params.get('lieu') === 'histoire') return fabriquer('histoire', { combat: params.get('combat') ?? 'bateau', graine: Date.now() });
    if (['bibliotheque', 'souterrain'].includes(params.get('lieu'))) return fabriquer(params.get('lieu'), { recit: params.get('recit') ?? undefined });
    if (['auberge', 'vetements', 'melon', 'restaurant', 'magie', 'equipement', 'appartement', 'bateau', 'cabane', 'cascade'].includes(params.get('lieu'))) return fabriquer(params.get('lieu'), { arrivee: params.get('arrivee') ?? undefined });
    if (params.get('lieu') === 'guilde') return fabriquer('guilde', { arrivee: params.get('arrivee') ?? 'porte' });
    // &recit=enlevement&place=0,-43 : une scène jouée à l'arrivée, et où l'on se tient.
    const [x, z] = params.get('place')?.split(',').map(Number) ?? [];
    return fabriquer(params.get('lieu'), { arrivee: x === undefined ? params.get('arrivee') ?? (params.get('lieu') === 'port' ? 'ville' : 'carte') : { x, z }, recit: params.get('recit') ?? undefined });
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
    // Les esprits des clés portées, au niveau de Lucy.
    chargerDonnees({ ...exporterDonnees(), esprits: undefined });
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
    copier: (id) => copierPartie(id),
    retour: retourHub,
    nouvelle: (mode, nom) => {
      const n = listerParties(MONDE).length + 1;
      const p = creerPartie({ monde: MONDE, mode, nom: nom || (mode === 'duo' ? `Partie à 2 n° ${n}` : `Partie n° ${n}`), donnees: donneesPartieCreee() });
      lancerPartie(jeu, retourHub, p, local);
    },
    reprendre: (p) => (p.invite ? jeu.changerScene(() => rejoindrePartie(jeu, retourHub, p.id, local)) : lancerPartie(jeu, retourHub, chargerPartie(p.id), local)),
  });
}

function lancerPartie(jeu, retourHub, p, local) {
  chargerDonnees(p.donnees);
  dejaAccueilli = Boolean(p.donnees.guilde?.accomplies?.length);
  if (p.mode === 'solo') {
    demarrerSession({ jeu, retourHub, id: p.id, mode: 'solo', choix: { hote: p.roles?.hote ?? guilde.meneur, invite: null } });
    return allerAuberge({ debut: true });
  }
  return jeu.changerScene(() => salonHote(jeu, retourHub, p, local));
}

// ---------- Session et déplacements ----------

function demarrerSession(s) {
  // horloge : temps passé en exploration (s'arrête pendant les combats), pour la réapparition des ennemis.
  session = { role: null, reseau: null, choix: { hote: guilde.meneur, invite: null }, horloge: 0, rodeurs: {}, posAmi: null, numero: 0, arriveAmi: 0, recits: [], ...s };
  reglerAttribution(optionsAttribution());
  reglerSurAction((action, resultat) => {
    if (session?.reseau && resultat?.ok) {
      const texte = texteAvis(action, H[session.choix[session.role]]?.nom ?? '');
      if (texte) session.reseau.envoyer('avis', texte);
    }
    session?.api?.rafraichir();
    if (session?.role === 'invite') session.reseau.envoyer('action', action);
    else {
      sauvegarder();
      if (session?.role === 'hote') session.reseau.envoyer('partie', exporterDonnees());
    }
  });
}

function terminerSession() {
  session?.reseau?.fermer();
  // Le lieu quitté lit encore la session pendant le fondu.
  session?.jeu.figer();
  session = null;
  reglerSurAction(null);
  reglerAttribution(null);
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
  // À 2 : on est déjà en train de partir ailleurs (les deux ont pris une sortie en même temps).
  // Sans cette garde, l'invité irait là où l'hôte ne va pas.
  if (session.role === 'hote' && session.jeu.ferme) return;
  sauvegarder();
  if (nom === 'hub') {
    session.reseau?.envoyer('fin', {});
    const retour = session.retourHub;
    terminerSession();
    return retour();
  }
  const numero = (session.compteur = (session.compteur ?? 0) + 1);
  // L'équipe a pu changer (enlèvement, nouveau venu) : chacun garde un personnage à lui.
  if (!COMBATS.includes(nom)) session.choix = accorderChoix(session.choix);
  // Un ami revenu pendant le combat attendait ce moment pour nous rejoindre.
  session.amiAttend = false;
  session.reseau?.vider('choix');
  session.reseau?.envoyer('scene', { nom, params, numero, choix: session.choix, donnees: exporterDonnees() });
  return session.jeu.changerScene(() => fabriquer(nom, params, numero));
}

// En développement seulement : changer de lieu depuis la console (tests à 2).
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__aller = (nom, params) => aller(nom, params);

/** numero : le numéro du changement de lieu, le même chez les deux joueurs (les messages le portent). */
function fabriquer(nom, params, numero = 0) {
  session.scene = nom;
  session.numero = numero;
  const jeu = session.jeu;
  if (nom === 'ville') return sceneVille(jeu, params);
  if (nom === 'guilde') return sceneGuilde(jeu, params);
  if (nom === 'carte') return sceneCarte(jeu, params);
  if (nom === 'mission') return sceneMission(jeu, params);
  if (nom === 'rencontre') return sceneRencontre(jeu, params);
  if (nom === 'hargeon') return sceneHargeon(jeu, params);
  if (nom === 'shirotsume') return sceneShirotsume(jeu, params);
  if (nom === 'auberge') return sceneAuberge(jeu);
  if (nom === 'vetements') return sceneVetements(jeu);
  if (nom === 'melon') return sceneMelon(jeu);
  if (nom === 'bibliotheque') return sceneBibliotheque(jeu, params);
  if (nom === 'souterrain') return sceneSouterrain(jeu, params);
  if (nom === 'residence') return sceneResidence(jeu, params);
  if (nom === 'port') return scenePort(jeu, params);
  if (nom === 'cabane') return sceneCabane(jeu);
  if (nom === 'cascade') return sceneCascade(jeu, params);
  if (nom === 'foret') return sceneForet(jeu, params);
  if (nom === 'foret_fond') return sceneFondForet(jeu, params);
  if (nom === 'hakobe') return sceneHakobe(jeu, params);
  if (nom === 'hauteurs') return sceneHauteurs(jeu, params);
  if (nom === 'grotte') return sceneGrotte(jeu, params);
  if (nom === 'restaurant') return sceneRestaurant(jeu, params);
  if (nom === 'bateau') return sceneBateau(jeu, params);
  if (nom === 'magie') return sceneMagie(jeu, params);
  if (nom === 'equipement') return sceneEquipement(jeu, params);
  if (nom === 'appartement') return sceneAppartement(jeu);
  if (nom === 'histoire') return sceneHistoire(jeu, params);
  if (nom === 'naufrage') return sceneNaufrage(jeu);
  if (nom === 'defaiteBora') return sceneDefaiteBora(jeu);
  throw new Error(`Lieu inconnu : ${nom}`);
}

/** Lieux où l'on se bat : l'attribution des personnages n'y change pas. */
const COMBATS = ['mission', 'rencontre', 'histoire'];

/** Le choix, d'accord avec l'équipe du moment. Seul, on joue tout le monde : il ne reste que le meneur. */
function accorderChoix(choix) {
  if (session.mode === 'duo') return normaliserRoles(choix, partie.equipe);
  if (partie.equipe.includes(choix.hote)) return choix;
  return { ...choix, hote: partie.equipe.includes(guilde.meneur) ? guilde.meneur : partie.equipe[0] };
}

/** Joueur 1 : l'hôte (ou le joueur seul). Joueur 2 : l'invité. */
const NUMEROS = { hote: 1, invite: 2 };
const ROLE_DE = { 1: 'hote', 2: 'invite' };
const demanderAttribution = (d) => {
  // L'hôte décide : l'invité lui demande, puis reçoit le nouveau choix.
  if (session.role === 'invite') session.reseau.envoyer('attribuer', d);
  else changerAttribution(d);
};

/** Ce que montre « Qui joue qui ? » pour ces héros (voir panneauJoueurs) : au salon, dans le menu et avant un combat. */
function etatJoueurs(ids = partie.equipe, attribuer = demanderAttribution) {
  const { choix } = session;
  const duo = session.mode === 'duo';
  return {
    moi: NUMEROS[session.role ?? 'hote'],
    heros: ids.map((id) => ({
      id,
      nom: H[id].nom,
      couleur: H[id].couleur,
      portrait: portrait(id),
      joueur: duo ? NUMEROS[joueurDuHeros(choix, id)] : 1,
      dirige: choix.hote === id ? 1 : duo && choix.invite === id ? 2 : null,
    })),
    attribuer: (id, joueur) => attribuer({ id, role: ROLE_DE[joueur] }),
  };
}

/** L'onglet « Qui joue qui ? » du menu. */
function optionsAttribution() {
  return {
    duo: session.mode === 'duo',
    joueurs: () => etatJoueurs(),
    info: () => (session.personnagesFixes ? guilde.textes.attribution.plusTard : null),
  };
}

/** Hôte (ou seul) : applique un changement, le sauvegarde et le montre aux deux joueurs. */
function changerAttribution({ id, role }) {
  // Trop tard : le combat ou « Qui joue qui ? » a commencé.
  if (COMBATS.includes(session.scene) || session.choixRoles) return;
  let choix;
  if (session.mode !== 'duo') choix = partie.equipe.includes(id) ? { ...session.choix, hote: id } : session.choix;
  else choix = attribuerHeros(session.choix, partie.equipe, id, role);
  recevoirAttribution(choix);
  if (session.id) enregistrerPartie(session.id, { roles: { ...choix } });
  session.reseau?.envoyer('attribution', choix);
}

/** Le nouveau choix arrive : on l'annonce, et les personnages changent sous nos yeux. */
function recevoirAttribution(choix) {
  const avant = session.choix;
  session.choix = choix;
  session.surChoix?.();
  const api = session.apiPromenade;
  if (!api) return;
  if (session.mode === 'duo') {
    const TA = guilde.textes.attribution;
    for (const id of partie.equipe) {
      const joueur = joueurDuHeros(choix, id);
      if (joueur !== joueurDuHeros(avant, id)) api.avis(TA.change.replace('{joueur}', nomJoueur(NUMEROS[joueur])).replace('{heros}', H[id].nom));
    }
  }
  api.rafraichir();
  recomposerPromenade();
}

/** Met à jour les personnages du lieu où l'on se promène (rien à faire s'ils n'ont pas changé). */
async function recomposerPromenade() {
  const { apiPromenade: api, joueurs: actuels } = session;
  if (!api || !actuels || session.personnagesFixes) return;
  const nouveaux = personnagesPromenade();
  if (nouveaux.cle === actuels.cle) return;
  // Les scènes gardent cet objet : elles savent toujours qui est qui.
  Object.assign(actuels, nouveaux);
  const fiche = async (d) => ({ id: d.id, nom: d.nom, feuille: await feuilleExploration(d) });
  const [joueur, compagnons, distants] = await Promise.all([
    fiche(nouveaux.meneur),
    Promise.all(nouveaux.suite.map(fiche)),
    Promise.all((nouveaux.distants ?? []).map(fiche)),
  ]);
  // Un autre changement est arrivé pendant le chargement, ou on a quitté le lieu.
  if (session?.apiPromenade !== api || actuels.cle !== nouveaux.cle) return;
  api.recomposer({ joueur, compagnons, distants });
}

/** Macao est libéré du mauvais sort, mais il n'a pas encore retrouvé Roméo, qui l'attend devant la porte de la guilde. */
const macaoAttendu = () => Boolean(partie.histoire.colosse_vaincu) && !partie.histoire.mage_rentre;
/** … et c'est bien l'équipe de l'histoire qui se promène : une autre équipe (Shadow Gear) ne joue pas leurs retrouvailles. */
const macaoEnRetour = () => macaoAttendu() && !equipeActive();

/** Qui je dirige, qui me suit, et le personnage de mon ami (à 2). */
function personnagesPromenade() {
  const groupe = composerPromenade();
  // La clé dit qui est là, et dans quelle tenue : si elle change, on recharge les images.
  const cle = [groupe.meneur, ...groupe.suite, null, ...(groupe.distants ?? [])].map((d) => (d ? `${d.id} ${tenuePortee(d.id) ?? ''}` : '|')).join();
  return { ...groupe, cle };
}
function composerPromenade() {
  const { equipe } = partie;
  if (session?.mode !== 'duo') {
    // Toute l'équipe suit le meneur (Lucy aussi, une fois qu'elle l'a rejointe).
    const { hote } = accorderChoix(session.choix);
    return { meneur: H[hote], suite: equipe.filter((id) => id !== hote).map((id) => H[id]) };
  }
  const moi = session.choix[session.role];
  const ami = session.choix[autreRole(session.role)];
  // Les autres suivent le joueur qui les a choisis. Chacun fait marcher les siens ; ceux de l'ami arrivent par le réseau.
  const autres = equipe.filter((id) => id !== moi && id !== ami);
  const suiveurs = (role) => autres.filter((id) => joueurDuHeros(session.choix, id) === role).map((id) => H[id]);
  return { meneur: H[moi], suite: suiveurs(session.role), distants: [H[ami], ...suiveurs(autreRole(session.role))] };
}

/** Les personnages du lieu, et ce qui les anime (horloge, réseau). */
function joueurs() {
  // L'horloge d'exploration (réapparition des ennemis) avance dans tous les lieux où l'on marche.
  const duo = session.mode === 'duo';
  const reseau = duo ? synchroPositions() : null;
  const j = {
    ...personnagesPromenade(),
    decalage: session.role === 'invite' ? [1.2, 0.4] : [0, 0],
    synchro: {
      surDemarrer(api) {
        session.apiPromenade = api;
        reseau?.surDemarrer(api);
        // Le choix a pu changer pendant le chargement du lieu.
        recomposerPromenade();
      },
      chaqueImage(api, dt) {
        if (!api.occupe?.()) session.horloge += dt;
        reseau?.chaqueImage(api, dt);
      },
      surQuitter() {
        if (session) session.apiPromenade = null;
        reseau?.surQuitter();
      },
    },
  };
  session.joueurs = j;
  // Le lieu quitté ne change plus : le nouveau se mettra à jour en démarrant.
  session.apiPromenade = null;
  session.personnagesFixes = false;
  return j;
}

/**
 * Ennemis visibles d'un lieu : ils viennent vers les joueurs ; s'ils touchent l'un des deux, le combat se lance.
 * L'hôte (ou le joueur seul) les fait bouger et envoie leurs positions à l'autre.
 * Leur état (qui est vaincu, depuis quand) dure toute la session.
 */
async function optionsRodeurs(lieu, defs) {
  // Si l'histoire a changé les ennemis de ce lieu (port en ruines), on repart de la nouvelle liste.
  const connus = session.rodeurs[lieu];
  const memes = connus?.length === defs.length && connus.every((r, i) => r.id === defs[i].id);
  const etat = memes ? connus : (session.rodeurs[lieu] = creerRodeurs(defs));
  if (memes) actualiserGroupes(etat, defs);
  if (import.meta.env?.DEV) window.__rodeurs = session.rodeurs;
  // Les gardes du ponton, une fois vaincus, ne reviennent plus (même dans une nouvelle session).
  for (const r of etat) if (r.def.drapeau && partie.histoire[r.def.drapeau]) Object.assign(r, { vivant: false, mortA: Infinity });
  // Un sprite par sorte d'ennemi possible (les groupes tirés au hasard changent de chef).
  const sortes = [...new Set(defs.flatMap((d) => d.ennemis ?? [...(d.chef ? [d.chef] : []), ...d.groupe.parmi]))];
  // Le sprite montré est celui du premier ennemi du groupe, sauf si le chef est au milieu (`chefAffiche`)
  // ou si la composition est cachée (`apparence`).
  const chefDe = (i, ids) => defs[i]?.apparence ?? defs[i]?.chefAffiche ?? ids[0];
  const feuillesSortes = Object.fromEntries(await Promise.all(sortes.map(async (id) => [id, await feuilleExploration({ ...E[id], id })])));
  // Un groupe peut cacher sa composition (`apparence`) : on ne la découvre qu'au début du combat.
  const apparences = [...new Set(defs.map((d) => d.apparence).filter(Boolean))];
  for (const a of apparences) feuillesSortes[a] = await feuilleExploration(hargeon.personnages[a]);
  const autorite = session.role !== 'invite';
  let attente = 0;
  let arreter = null;
  let touche = false;
  const nomDe = (i, ennemis) => nomRodeur(defs[i], ennemis, E);
  const placer = (api, liste) => liste.forEach((r, i) => api.placerRodeur(i, { ...r, chef: chefDe(i, r.ennemis), nom: nomDe(i, r.ennemis) }));
  return {
    rodeurs: etat.map((r, i) => ({ feuille: feuillesSortes[chefDe(i, r.ennemis)], feuilles: feuillesSortes, chef: chefDe(i, r.ennemis), nom: nomDe(i, r.ennemis) })),
    surDemarrer(api) {
      placer(api, etatRodeurs(etat));
      if (!autorite) arreter = session.reseau.sur('rodeurs', (d) => d.lieu === lieu && placer(api, d.liste));
    },
    chaqueImage(api, dt, libre) {
      if (!autorite || touche) return;
      // Menu, boutique ou dialogue ouvert : les ennemis s'arrêtent (à 2, seulement si c'est l'hôte).
      if (api.occupe()) return;
      const moi = api.etatJoueur();
      const ami = session.posAmi?.lieu === session.scene ? [session.posAmi] : [];
      const r = mettreAJourRodeurs(etat, { dt, maintenant: session.horloge, joueurs: [moi, ...ami], libre, hasard: Math.random });
      placer(api, etatRodeurs(etat));
      if (session.reseau) {
        attente -= dt;
        if (attente <= 0) {
          attente = 0.1;
          session.reseau.envoyer('rodeurs', { lieu, liste: etatRodeurs(etat) });
        }
      }
      if (r) {
        touche = true;
        const position = { x: moi.x, z: moi.z };
        // Bora rôde sur le port avec deux faux mages : le toucher lance la scène, puis le combat
        // de l'histoire (on ne peut pas fuir).
        const boss = defs.find((d) => d.id === r.id)?.boss;
        if (boss) {
          api.arreter?.();
          // En cas de défaite, il attendra à sa place, avec un nouveau groupe.
          const { ennemis } = r;
          renvoyerRodeur(etat, r.id);
          jouerScene(api, universDuCombat(boss), boss, { raconter: raconterPartage, fondu: fonduPartage, effet: effetPartage }).then(() =>
            preparerCombatHistoire(boss, ennemis),
          );
          return;
        }
        api.partir(() =>
          aller('rencontre', {
            ennemis: r.ennemis,
            position,
            graine: Date.now(),
            rodeur: { lieu, id: r.id },
            retour: { nom: session.scene, params: { ...(session.dernierLieu ?? {}), arrivee: position, recit: undefined } },
          }),
        );
      }
    },
    surQuitter() {
      arreter?.();
    },
  };
}

/** Jeu à 2 : chacun envoie sa position ~10 fois par seconde et place le personnage de l'autre. */
function synchroPositions() {
  const { reseau } = session;
  const lieu = session.scene;
  const numero = session.numero;
  let attente = 0;
  let arreter = null;
  let bandeau = null;
  let arreterEtat = null;
  return {
    surDemarrer(api) {
      session.api = api;
      arreter = reseau.sur('pos', (p) => {
        session.posAmi = p;
        if (p.lieu !== lieu) return;
        for (const d of [p, ...(p.suite ?? [])]) api.deplacerDistant(d);
      });
      // Un clic ouvre directement « Qui joue qui ? ».
      bandeau = el('button', 'bandeau-duo');
      bandeau.addEventListener('click', () => !api.occupe() && api.ouvrirFenetre((fermer) => menuPartie.ouvrir(fermer, 'attribution')));
      const maj = (etat) => {
        bandeau.textContent = !etat.connecte ? '👥 Ton ami s\'est déconnecté…' : etat.autreVersion ? AUTRE_VERSION : `👥 À 2 · tu es le ${nomJoueur(NUMEROS[session.role])}`;
        bandeau.classList.toggle('coupe', !etat.connecte || etat.autreVersion);
        if (!etat.connecte) api.oublierAmi();
      };
      maj(reseau.etat);
      arreterEtat = reseau.surEtat(maj);
      api.ui.append(bandeau);
      // Dialogues, habitants, pigeons… : les mêmes chez les deux joueurs.
      api.brancherPartage({
        autorite: session.role === 'hote',
        envoyer: (quoi, d) => reseau.envoyer('partage', { numero, quoi, d }),
        sur: (fn) => reseau.sur('partage', (m) => m.numero === numero && fn(m.quoi, m.d)),
      });
      session.numeroApi = numero;
      reseau.envoyer('arrive', numero);
      viderRecits();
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
      if (session) session.api = null;
    },
  };
}

// ---------- Jeu à 2 : salon ----------

const AUTRE_VERSION = '⚠ Vous n\'avez pas la même version du jeu : rechargez la page tous les deux.';
const PAS_LA = 'Ton ami n\'a pas encore ouvert la partie. Dès qu\'il clique sur « Reprendre », tu le rejoins tout seul.';
const ENCORE_OUVERTE = 'L\'ancienne connexion de cette partie se termine (une minute au plus). Ça repart tout seul…';
const erreurReseau = (e) => ({ 'peer-unavailable': PAS_LA, 'unavailable-id': ENCORE_OUVERTE })[e.erreur] ?? `⚠ Problème de connexion (${e.erreur}). Nouvel essai…`;

/** Lieux qu'on ne peut pas prendre en route : celui qui revient attend la suite. */
const enCombat = () => [...COMBATS, 'naufrage', 'defaiteBora'].includes(session.scene);

/** La partie vient d'être ouverte dans une autre page : celle-ci s'arrête. */
async function pageRemplacee() {
  const { jeu, retourHub } = session;
  terminerSession();
  await retourHub();
  jeu.ui.append(el('div', 'bandeau-duo coupe', 'Cette partie continue dans une autre page.'));
}

async function salonHote(jeu, retourHub, p, local) {
  const reseau = await creerReseau({ role: 'hote', idPartie: p.id, local });
  demarrerSession({ jeu, retourHub, id: p.id, mode: 'duo', role: 'hote', reseau });
  // On reprend les personnages de la dernière fois : on peut commencer sans rien toucher.
  session.choix = accorderChoix({ hote: p.roles?.hote ?? guilde.meneur, invite: p.roles?.invite, combat: p.roles?.combat, equipe: p.roles?.equipe });
  ecouterChoixRoles(reseau);
  ecouterRecits(reseau);
  let message = null;
  const etat = () => ({ connecte: reseau.connecte, message });
  const salon = creerSalon(jeu, {
    role: 'hote',
    titre: `Partie à 2 : ${p.nom}`,
    lien: lienInvitation(MONDE, p.id, { local }),
    joueurs: () => etatJoueurs(),
    etat,
    commencer: () => {
      enregistrerPartie(p.id, { roles: { ...session.choix } });
      reseau.envoyer('debut', { choix: session.choix });
      allerAuberge({ debut: true });
    },
    retour: () => {
      terminerSession();
      jeu.changerScene((j) => ecranParties(j, retourHub, local));
    },
  });
  session.surChoix = () => salon.rafraichir();
  function envoyerSalon() {
    reseau.envoyer('salon', { choix: session.choix });
    salon.rafraichir();
  }
  reseau.surEtat((e, quoi) => {
    if (!session) return;
    if (quoi === 'remplace') return pageRemplacee();
    if (quoi === 'erreur') message = erreurReseau(e);
    if (quoi === 'pret') message = null;
    if (quoi === 'version') message = e.autreVersion ? AUTRE_VERSION : null;
    if (quoi === 'connecte') {
      message = null;
      reseau.envoyer('fiche', { nom: p.nom });
      reseau.envoyer('partie', exporterDonnees());
      if (session.scene && enCombat()) {
        // On ne reprend pas un combat en route : l'hôte le finit seul, et l'ami arrive avec le lieu suivant.
        session.amiAttend = true;
        reseau.envoyer('patience', {});
      } else if (session.scene) {
        // Il revient en cours de partie (page rechargée…) : on le remet dans le même lieu, sans rejouer une scène finie.
        const params = { ...session.dernierLieu };
        if (session.api && !session.api.occupe()) delete params.recit;
        reseau.envoyer('scene', { nom: session.scene, params, numero: session.numero, choix: session.choix, donnees: exporterDonnees() });
      } else envoyerSalon();
    }
    if (!session?.scene) salon.rafraichir();
  });
  // Pendant la partie : ce que demande l'invité.
  reseau.sur('aller', ({ nom, params }) => {
    // Les deux ont cliqué sur la même sortie : on n'y va qu'une fois.
    if (nom === session.scene && JSON.stringify(params) === JSON.stringify(session.dernierLieu)) return;
    aller(nom, params);
  });
  reseau.sur('attribuer', changerAttribution);
  reseau.sur('action', (action) => {
    appliquerAction(action);
    sauvegarder();
    reseau.envoyer('partie', exporterDonnees());
    session.api?.rafraichir();
  });
  return salon;
}

async function rejoindrePartie(jeu, retourHub, idPartie, local) {
  const reseau = await creerReseau({ role: 'invite', idPartie, local });
  demarrerSession({ jeu, retourHub, id: null, mode: 'duo', role: 'invite', reseau });
  let message = null;
  let nom = 'Partie de ton ami';
  let recue = false; // la partie de l'hôte est arrivée : avant, on ne connaît pas ses personnages
  let patience = false;
  const garder = () => garderPartieAmi({ id: idPartie, monde: MONDE, nom, donnees: exporterDonnees() });
  /** L'hôte n'est plus dans un lieu où l'on peut le suivre : retour au salon, en attendant. */
  const revenirAuSalon = () => {
    session.fermerRoles?.();
    if (!session.scene) return salon.rafraichir();
    session.scene = null;
    session.recits = [];
    jeu.changerScene(() => salon, { garder: true });
  };
  const salon = creerSalon(jeu, {
    role: 'invite',
    titre: 'Rejoindre une partie à 2',
    joueurs: () => etatJoueurs(recue && !patience ? partie.equipe : []),
    etat: () => ({ connecte: reseau.connecte, message }),
    retour: () => {
      terminerSession();
      retourHub();
    },
  });
  session.choix = { hote: null, invite: null };
  session.surChoix = () => salon.rafraichir();
  ecouterChoixRoles(reseau);
  ecouterRecits(reseau);
  reseau.surEtat((e, quoi) => {
    if (!session) return;
    if (quoi === 'remplace') return pageRemplacee();
    if (quoi === 'erreur') message = erreurReseau(e);
    if (quoi === 'connecte' || quoi === 'deconnecte') message = null;
    if (quoi === 'version' && e.autreVersion) message = AUTRE_VERSION;
    if (!session?.scene) salon.rafraichir();
  });
  reseau.sur('salon', ({ choix }) => {
    session.choix = choix;
    patience = false;
    revenirAuSalon();
  });
  reseau.sur('patience', () => {
    patience = true;
    message = 'Ton ami est en plein combat. Tu le rejoins tout seul dès qu\'il a fini.';
    revenirAuSalon();
  });
  reseau.sur('fiche', (fiche) => (nom = fiche.nom));
  reseau.sur('partie', (donnees) => {
    chargerDonnees(donnees);
    recue = true;
    garder();
    // Au salon : les personnages à choisir sont ceux de cette partie.
    if (!session?.scene) salon.rafraichir();
    session?.api?.rafraichir();
    // Lucy a peut-être changé de tenue.
    if (session?.apiPromenade) recomposerPromenade();
  });
  reseau.sur('debut', ({ choix }) => (session.choix = choix));
  reseau.sur('attribution', recevoirAttribution);
  reseau.sur('scene', ({ nom, params, numero, choix, donnees }) => {
    chargerDonnees(donnees);
    recue = true;
    patience = false;
    message = null;
    garder();
    session.fermerRoles?.();
    reseau.vider('choix');
    if (choix) session.choix = choix;
    // On suit toujours l'hôte, même s'il change de lieu pendant qu'on charge encore le précédent.
    jeu.changerScene(() => fabriquer(nom, params, numero), { garder: true });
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
    ouvrirBoutique(api, { titre: def.titre ?? def.nom, accueil: def.accueil ?? S.boutiqueAccueil, articles: def.articles, arrivage: def.arrivage });
    return true;
  }
  if (def.service === 'auberge') {
    reposerALAuberge(api, def.nom, S.prixAuberge, S, 'magnolia');
    return true;
  }
  return false;
}

/** Auberge : on paie, l'écran devient noir un instant (une nuit de sommeil), puis l'aubergiste parle. */
async function reposerALAuberge(api, qui, prix, textes, lieu) {
  const r = seReposer(prix, textes, lieu);
  if (r.ok) await fonduPartage(api, '', 0.9);
  api.ouvrirDialogue([{ qui, texte: r.texte }]);
}

/** Au fond de la grotte, juste après le 3e combat : le récit où Balkan redevient Macao. */
const FIN_DU_SORT = { arrivee: { x: 0, z: -28 }, recit: 'malediction' };

/** Après une défaite, on se réveille près de la lacryma du mont Hakobe, ou du manoir du comte (tant que l'équipe de la quête est là) ; sinon null. */
function lacrymaDeReveil() {
  const lieu = partie.histoire.point_controle;
  if (['hakobe', 'grotte'].includes(lieu)) return { lieu, textes: { defaite: hakobe.textes.defaiteLacryma, retour: hakobe.textes.retourLacryma } };
  if (lieu === 'residence' && equipeDuComte()) return { lieu, textes: { defaite: residence.textes.defaite, retour: residence.textes.retourLacryma } };
  return null;
}

/**
 * Aller à la dernière auberge où l'on a dormi (reprise d'une partie, game over).
 * Sans auberge encore : devant la guilde pour une partie toute neuve, à l'entrée de Magnolia quand on la reprend, à l'auberge après un game over.
 */
function allerAuberge({ debut = false } = {}) {
  // Partie toute neuve : Natsu et Happy rentrent à la guilde.
  if (debutAJouer()) return aller('ville', { arrivee: 'debut' });
  // Le 3e combat du mont Hakobe est gagné, mais la partie s'est arrêtée avant que Macao rejoigne l'équipe : on reprend là.
  if (macaoEnRetour() && !partie.equipe.includes('mauvefeu')) return aller('grotte', FIN_DU_SORT);
  // Point de sauvegarde de la lacryma, dans le bateau de Bora (tant que le bateau existe).
  if (partie.histoire.point_controle === 'bateau' && etapeHargeon() === 'enlevement') return aller('bateau', {});
  // Lacrymas du mont Hakobe (au pied, et à l'entrée de la grotte) et du manoir du comte.
  const lacrymaProche = lacrymaDeReveil();
  if (lacrymaProche) return aller(lacrymaProche.lieu, lacrymaProche.lieu === 'residence' ? { arrivee: REVEIL_RESIDENCE } : {});
  // Lacryma du bois, devant le camp des bandits (tant que cette équipe peut y aller).
  if (partie.histoire.point_controle === 'foret_fond' && foretPermise()) return aller('foret_fond', { arrivee: { x: 7.4, z: -26 } });
  const lieu = derniereAuberge();
  if (lieu === 'hargeon') return aller('restaurant', {});
  if (lieu === 'shirotsume') return aller('auberge', {});
  if (lieu === 'magnolia' || !debut) return aller('ville', { arrivee: 'auberge' });
  return aller('ville', { arrivee: 'porte' });
}

/** Game over : -10 % des joyaux (une seule fois, chez l'hôte), l'équipe se réveille soignée. Renvoie le texte. */
function gameOver(texte = lacrymaDeReveil()?.textes.defaite ?? guilde.textes.gameOver) {
  // L'invité affiche la même perte, calculée sur la bourse d'avant le combat ; seul l'hôte l'applique.
  const perte = session.role === 'invite' ? perteGameOver(session.avantCombat.guilde.joyaux) : subirGameOver();
  return texte.replace('{joyaux}', formaterJoyaux(perte));
}

/**
 * Complète la fin d'un combat pour l'écran de victoire : la bourse qui augmente, et les PV et PM du moment.
 * `soignes` : l'histoire soigne toute l'équipe après cette victoire ; `recompense` : joyaux de la mission, que
 * seul l'hôte verse (l'invité les voit quand même arriver).
 */
function finComplete(surFin, { soignes = false, recompense = 0 } = {}) {
  return (issue, etatCombat) => {
    const invite = session.role === 'invite';
    if (invite) revenirAvantCombat(session.avantCombat);
    const avant = partie.guilde.joyaux;
    const fin = surFin(issue, etatCombat);
    if (issue !== 'victoire') return fin;
    const gain = partie.guilde.joyaux - avant + (invite ? recompense : 0);
    return { ...fin, bilan: relireBilan(fin.bilan, soignes), monnaie: { nom: guilde.textes.bourseVictoire, avant, gain, formater: formaterJoyaux } };
  };
}

/** Textes de fin de combat communs (game over, fuite). */
const textesCombat = (T, retour) => ({
  victoire: T.victoireCombat,
  defaite: T.defaite,
  retour,
  retourDefaite: lacrymaDeReveil()?.textes.retour ?? T.retourAuberge,
  recommencer: T.recommencer,
  malade: T.malade,
  fuir: T.fuir,
  aideFuir: T.aideFuir,
  fuite: T.fuite,
});

function retenir(nom, params) {
  session.dernierLieu = params;
  session.scene = nom;
}

function sceneVille(jeu, { arrivee }) {
  retenir('ville', { arrivee });
  const debut = arrivee === 'debut' && debutAJouer() ? sceneDebut() : null;
  const retour = !debut && macaoEnRetour() ? retrouvailles() : null;
  return creerSceneVille(jeu, {
    ville,
    guilde,
    pnj: retour?.pnj,
    plan: (debut ?? retour)?.plan,
    occupe: debut?.occupe,
    joueurs: joueurs(),
    arrivee,
    menu: menuPartie,
    surPnj: surPnjVille,
    entrerGuilde: () => aller('guilde', { arrivee: 'porte' }),
    entrerEquipement: () => aller('equipement', {}),
    entrerAppartement: partie.histoire.mage_rentre ? () => aller('appartement') : undefined,
    chezLucyFerme: amisPresents() ? null : ville.appartement.textes[partie.equipe.includes('lucy') ? 'fermeEntreAmis' : 'ferme'],
    surDemarrer: debut?.surDemarrer ?? annoncerAppartement,
    quitterVille: () => aller('carte', { arrivee: 'magnolia' }),
  });
}

/**
 * Tout début d'une nouvelle partie : Natsu et Happy sont devant la guilde et parlent, puis on joue.
 * À 2, l'hôte mène la scène et chacun la voit chez soi.
 */
function sceneDebut() {
  const D = ville.debut;
  const histoire = optionsHistoire();
  let plan = { position: new THREE.Vector3(...D.plan.position), cible: new THREE.Vector3(...D.plan.cible) };

  /** Chacun pose les siens (à 2, l'ami suit par le réseau). `fige` : les compagnons restent à leur place. */
  const placer = (api, places, fige) => {
    const { meneur, suite } = session.joueurs;
    [meneur, ...suite].forEach((d, i) => {
      const place = places[d.id];
      if (!place) return;
      if (i === 0) api.placerJoueur(...place);
      else api.placerCompagnon(i - 1, ...place, fige);
    });
  };
  const cacherPassants = (api, cache) => D.passantsCaches.forEach((id) => api.cacherPnj(id, cache));

  histoire.enregistrerEffets({
    faceAFace: () => session.apiPromenade && placer(session.apiPromenade, D.faceAFace, true),
    finDebut: () => {
      plan = null;
      const api = session.apiPromenade;
      if (!api) return;
      placer(api, D.faceAFace, false);
      cacherPassants(api, false);
    },
  });
  return {
    plan: () => plan,
    occupe: () => Boolean(plan),
    surDemarrer: async (api) => {
      placer(api, D.places, true);
      cacherPassants(api, true); // ils passeraient devant la caméra
      if (!histoire.meneurDeScene) return;
      await attendreAmi();
      await attendre(1.2); // le temps de voir la guilde
      if (session?.apiPromenade !== api) return;
      await jouerScene(api, D, 'debut', { raconter: raconterPartage, effet: effetPartage });
      avancerHistoire('debut', 'vu');
    },
  };
}

/**
 * Le bois : avec l'équipe imposée tant que Barbak n'est pas battu, puis avec n'importe qui. Quête commencée avant cette règle :
 * l'équipe de l'histoire ou Shadow Gear, pas une équipe composée librement (les scènes du bois n'ont pas ses répliques).
 */
const foretPermise = () => {
  if (partie.histoire[foret.drapeauChef]) return true;
  const imposee = equipeImposee(foret.mission);
  return imposee ? imposee === equipeActive() : equipeActive() !== LIBRE;
};

/** Le mont Hakobe raconte l'histoire de Natsu, Happy et Lucy ; une fois finie, on y retourne avec qui on veut. */
const hakobePermis = () => !equipeActive() || modeLibre();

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
    // Ennemis visibles (à la place des combats aléatoires).
    rodeurs: (defs) => optionsRodeurs('carte', defs),
    hargeonOuvert: Boolean(partie.histoire[hargeon.mission]),
    entrerHargeon: () => aller('hargeon', { arrivee: 'carte' }),
    entrerShirotsume: () => aller('shirotsume', { arrivee: 'carte' }),
    foretOuverte: Boolean(partie.histoire[foret.mission]) && foretPermise(),
    foretFermee: foretPermise() ? undefined : monde.textes.foretEquipe,
    entrerForet: () => aller('foret', {}),
    hakobeOuvert: Boolean(partie.histoire[hakobe.mission]) && hakobePermis(),
    hakobeFerme: hakobePermis() ? undefined : monde.textes.hakobeEquipe,
    entrerHakobe: () => aller('hakobe', {}),
    secrets: { ...(etapePeche() && etapePeche() !== 'acceptee' && { cascade: { invite: peche.textes.invite, action: passerLesRochers } }) },
    objectif: () => objectifActuel(monde.objectifs, drapeauxPartie()),
    quetes: () => quetesADecouvrir({ quetes: monde.quetes, missions, histoire: drapeauxPartie(), guilde: partie.guilde, texteTableau: monde.textes.miniCarte.tableau }),
    ami: () => (session?.reseau?.connecte && session.posAmi?.lieu === 'carte' ? session.posAmi : null),
  });
}

function sceneGuilde(jeu, { arrivee, equipe }) {
  retenir('guilde', { arrivee, equipe });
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
    // Roméo est sorti attendre son père devant la porte (voir `retrouvailles`) ; Macao nous accompagne (mode libre).
    absents: [...(macaoAttendu() ? ['romeo'] : []), ...(partie.equipe.includes('mauvefeu') ? ['macao'] : [])],
    pnj: equipeEnAttente(),
    equipe: partie.equipe,
    texteEquipe: (mission) => {
      if (mission.avec) return guilde.textes.equipeHistoire.replace('{membres}', nomsHeros(mission.avec));
      if (mission.auMoins) return guilde.textes.equipeAuMoins.replace('{membres}', nomsHeros(mission.auMoins));
      if (!mission.equipe) return null;
      const { nom, membres } = guilde.equipes[mission.equipe];
      return guilde.textes.equipeMission.replace('{nom}', nom).replace('{membres}', nomsHeros(membres));
    },
    refusEquipe,
    partirEnEquipe,
    menu: menuPartie,
    sortir: () => aller('ville', { arrivee: 'guilde' }),
    surPnj: (def, api) => presenterLucy(def, api) || proposerEquipe(def, api) || proposerComposition(def, api),
    surDemarrer: annoncerModeLibre,
    histoire: (id) => partie.histoire[id],
    drapeaux: drapeauxPartie,
    raconter: raconterPartage,
    accepterHistoire: (mission) => avancerHistoire(mission.id, mission.histoire.etape),
    lancerMission: (mission) => aller('mission', { mission: mission.id, graine: Date.now() }),
  });
}

const nomsHeros = (ids) => new Intl.ListFormat('fr').format(ids.map((id) => H[id].nom));

/** Pourquoi l'équipe en route ne peut pas prendre cette mission (texte), ou null. Une mission à `equipe` la fait partir elle-même. */
function refusEquipe(mission) {
  const T = guilde.textes;
  if (mission.equipe) return null;
  if (!modeLibre()) return equipeActive() ? T.autreEquipe.replace('{membres}', nomsHeros(equipePrincipale())) : null;
  if (equipeConvient(mission, partie.equipe)) return null;
  return mission.avec ? T.refusExact.replace('{membres}', nomsHeros(mission.avec)) : T.refusAuMoins.replace('{membres}', nomsHeros(mission.auMoins));
}

/** Ceux de l'équipe de l'histoire qui ne sont pas de la partie attendent dans la salle. */
const equipeEnAttente = () =>
  equipeActive()
    ? equipePrincipale()
        .filter((id) => guilde.enAttente[id] && !partie.equipe.includes(id))
        .map((id) => ({ ...H[id], ...guilde.enAttente[id] }))
    : [];

/** Le changement d'équipe : l'écran devient noir, et la salle se recharge avec les nouveaux personnages. */
async function rechargerGuilde(api, arrivee) {
  const id = equipeActive();
  const nom = id === LIBRE ? nomsHeros(partie.equipe) : ficheEquipe(id).nom;
  await fonduPartage(api, guilde.textes.changerEquipe.fondu.replace('{nom}', nom), 1.2);
  // `equipe` : sans lui, l'hôte prendrait la demande de l'invité pour un double clic (même lieu, même arrivée).
  api.partir(() => aller('guilde', { arrivee, equipe: partie.equipe.join() }));
}

/** Une mission réservée à une équipe : elle part tout de suite, les autres restent à la guilde. */
async function partirEnEquipe(api, mission) {
  avancerHistoire(mission.id, mission.histoire.etape);
  avancerHistoire(`equipe:${mission.id}`, mission.equipe);
  changerEquipe(mission.equipe);
  await raconterPartage(api, mission.histoire.scene);
  await rechargerGuilde(api, 'tableau');
}

/** Maître Makarov : dès qu'une mission d'équipe a été acceptée, on change d'équipe quand on veut. */
function proposerEquipe(def, api) {
  if (def.id !== 'makarov') return false;
  const ids = [...new Set(missions.filter((m) => m.equipe && partie.histoire[m.id]).map((m) => m.equipe))];
  if (!ids.length) return false;
  api.ouvrirFenetre((fermer) =>
    creerChoixEquipe(
      {
        textes: guilde.textes.changerEquipe,
        joyaux: () => guilde.textes.bourse.replace('{joyaux}', formaterJoyaux(partie.guilde.joyaux)),
        equipes: () => [null, ...ids].map(ficheEquipe),
        choisir: (id) => {
          changerEquipe(id);
          rechargerGuilde(api, 'makarov');
        },
        discuter: () => api.ouvrirDialogue([{ qui: def.nom, texte: def.dialogue[Math.floor(Math.random() * def.dialogue.length)] }]),
      },
      fermer,
    ),
  );
  return true;
}

/** Mode libre : Mirajane compose l'équipe qui part, parmi tous les mages disponibles. */
function proposerComposition(def, api) {
  const L = guilde.modeLibre;
  if (def.id !== L.pnj || !modeLibre()) return false;
  // Les quêtes en cours qui demandent une équipe précise, pour savoir qui emmener.
  const enCours = missions.filter((m) => partie.histoire[m.id] && !estAccomplie(m, partie.guilde));
  const exigences = enCours.flatMap((m) => {
    const ids = m.avec ?? m.auMoins ?? guilde.equipes[m.equipe]?.membres;
    if (!ids) return [];
    return [{ titre: m.titre, texte: (m.auMoins ? L.textes.exigeAuMoins : L.textes.exige).replace('{membres}', nomsHeros(ids)) }];
  });
  api.ouvrirFenetre((fermer) =>
    creerCompositionEquipe(
      {
        textes: L.textes,
        joyaux: () => guilde.textes.bourse.replace('{joyaux}', formaterJoyaux(partie.guilde.joyaux)),
        heros: herosLibres,
        actuelle: () => partie.equipe,
        // À deux, chacun joue au moins un personnage.
        min: session.mode === 'duo' ? 2 : 1,
        max: L.max,
        raccourcis: L.raccourcis,
        exigences,
        choisir: (ids) => composerEquipe(ids) && rechargerGuilde(api, 'tableau'),
        discuter: () => api.ouvrirDialogue([{ qui: def.nom, texte: def.dialogue[Math.floor(Math.random() * def.dialogue.length)] }]),
      },
      fermer,
    ),
  );
  return true;
}

/** La première fois qu'on entre à la guilde en mode libre (aussi dans les parties où le mont Hakobe était déjà fini) : Mirajane l'explique. */
async function annoncerModeLibre(api) {
  const { drapeauAnnonce, annonce } = guilde.modeLibre;
  if (!modeLibre() || partie.histoire[drapeauAnnonce] || session.role === 'invite') return;
  await attendreAmi();
  await attendre(0.8);
  // On a déjà ouvert le tableau, parlé à quelqu'un ou quitté la salle : ce sera pour la prochaine fois.
  if (session?.apiPromenade !== api || api.occupe()) return;
  avancerHistoire(drapeauAnnonce, true);
  await raconterPartage(api, annonce.map((l) => ({ ...l, a: partie.equipe.map((id) => H[id].nom) })));
}

/**
 * Fin de la quête du mont Hakobe, devant la porte de la guilde : on parle à Roméo, son père le serre dans ses bras,
 * et la mission est payée. À 2, l'hôte mène la scène (l'invité lui demande de la lancer) ; chacun la voit chez soi.
 */
function retrouvailles() {
  const D = hakobe.devantGuilde;
  const T = hakobe.textes;
  const fiche = (id) => guilde.pnj.find((p) => p.id === id);
  const histoire = optionsHistoire();
  let enCours = false;
  let plan = null; // cadrage serré pendant la scène

  /** L'équipe fait cercle, puis Macao court vers son fils, et ils se serrent dans les bras (elle commence dans le noir d'un fondu). */
  const etreinte = async () => {
    const api = session.apiPromenade;
    if (!api) return;
    session.personnagesFixes = true;
    plan = { position: new THREE.Vector3(...D.plan.position), cible: new THREE.Vector3(...D.plan.cible) };
    // Chacun pose les siens (l'ami suit par le réseau) ; Macao, même dirigé par un joueur, est joué par un PNJ.
    const { meneur, suite, distants = [] } = session.joueurs;
    [meneur, ...suite, ...distants].forEach((d, i) => {
      if (d.id === 'mauvefeu') api.cacherPersonnage(i);
      const rang = partie.equipe.filter((id) => id !== 'mauvefeu').indexOf(d.id);
      const place = D.places[rang];
      if (!place) return;
      if (i === 0) api.placerJoueur(...place);
      else api.placerCompagnon(i - 1, ...place, true);
    });
    const macao = api.pnjParId('mauvefeu');
    const petit = api.pnjParId('romeo');
    [macao.x, macao.z] = D.departMacao;
    [petit.x, petit.z] = D.departRomeo;
    api.cacherPnj('mauvefeu', false);
    for (const id of D.passantsCaches) api.cacherPnj(id); // ils passeraient juste devant la caméra
    await attendre(0.7); // le voile se lève
    const [x, z] = D.etreinte;
    await Promise.all([api.marcherPnj('mauvefeu', x + 0.4, z), api.marcherPnj('romeo', x - 0.4, z)]);
    api.cacherPnj('mauvefeu');
    api.cacherPnj('romeo');
    api.cacherPnj('etreinte', false);
  };

  const parler = async (api) => {
    if (!histoire.meneurDeScene) return void envoyerRecit('effet', { nom: 'romeo' });
    if (enCours) return;
    enCours = true;
    const mission = missions.find((m) => m.id === hakobe.mission);
    await jouerScene(api, hakobe, 'retrouvaillesRomeo', { raconter: raconterPartage, fondu: fonduPartage, effet: effetPartage });
    await raconterPartage(api, [
      { qui: T.missionRendueQui, texte: T.missionRendue.replace('{joyaux}', formaterJoyaux(mission.recompense)) },
      { qui: T.missionRendueQui, texte: T.mageQuitte },
    ]);
    rendreMission(mission.id);
    avancerHistoire('mage_rentre', true);
    // On ne se réveille plus au fond de la grotte après une défaite.
    avancerHistoire('point_controle', null);
    quitterMage();
    soignerTous(partie.equipe);
    sauvegarder();
    // Macao reste avec son fils (il a quitté l'équipe) ; les trois autres se retrouvent chez Lucy.
    await fonduPartage(api, ville.appartement.textes.transition, 2.6);
    api.partir(() => aller('appartement'));
  };

  histoire.enregistrerEffets({
    etreinte,
    mirajane: () => session.apiPromenade?.cacherPnj('mirajane', false),
    romeo: () => histoire.meneurDeScene && session.apiPromenade && parler(session.apiPromenade),
  });
  return {
    plan: () => plan,
    pnj: [
      { ...fiche('romeo'), ...D.romeo, action: parler },
      { ...fiche('mirajane'), ...D.mirajane, cache: true },
      { ...H.mauvefeu, position: D.departMacao, direction: 'gauche', cache: true, fixe: true, portee: 0 },
      { id: 'etreinte', nom: D.nomEtreinte, voix: D.voixEtreinte, position: D.etreinte, etreinte: true, cache: true, fixe: true, portee: 0 },
    ],
  };
}

/** La quête du comte : on raconte tout à Maître Makarov, qui paie ce que la ville peut offrir. Ceux qui sont là écoutent. */
function rendreLeComte(api) {
  const T = shirotsume.textes;
  if (!equipeDuComte()) return false;
  rendreMission(missionDuComte.id);
  avancerHistoire('comte_ebar_rendue', true);
  sauvegarder();
  const paye = T.missionRendue.replace('{joyaux}', formaterJoyaux(recompenseMission(missionDuComte, partie.histoire)));
  raconterPartage(api, [...shirotsume.scenes.makarov, { qui: T.missionRendueQui, texte: paye }]).then(async () => {
    await fonduPartage(api, guilde.textes.plusTard, 1.2);
    api.partir(() => aller('guilde', { arrivee: 'tableau' }));
  });
  return true;
}

/**
 * Après Hargeon : parler à Maître Makarov rend la mission (récompense) et fait entrer Lucy dans la guilde.
 * Renvoie vrai si la scène a eu lieu (sinon Makarov dit ses répliques habituelles).
 */
function presenterLucy(def, api) {
  if (def.id !== 'makarov') return false;
  if (partie.histoire[shirotsume.melon.drapeauLivre] && !estAccomplie(missionDuComte, partie.guilde)) return rendreLeComte(api);
  const mission = missions.find((m) => m.id === hargeon.mission);
  if (etapeHargeon() !== 'terminee' || estAccomplie(mission, partie.guilde)) return false;
  const TH = hargeon.textes;
  rendreMission(mission.id);
  avancerHistoire('lucy_membre', true);
  const scene = hargeon.scenes.lucyGuilde.filter((l) => l.texte);
  const lignes = [...scene, { qui: TH.missionRendueQui, texte: TH.missionRendue.replace('{joyaux}', formaterJoyaux(mission.recompense)) }];
  raconterPartage(api, lignes).then(async () => {
    // Le tableau a de nouvelles quêtes et Roméo arrive : on recharge la salle.
    await fonduPartage(api, guilde.textes.plusTard, 1.4);
    api.partir(() => aller('guilde', { arrivee: 'tableau' }));
  });
  return true;
}

async function sceneMission(jeu, { mission: idMission, graine, ennemis: idsEnnemis, malades = [] }) {
  retenir('mission', { mission: idMission, graine, ennemis: idsEnnemis, malades });
  const mission = missions.find((m) => m.id === idMission);
  const T = guilde.textes;
  // Seuls les héros de l'équipe partent (et gagnent de l'expérience), à leur niveau et avec leurs PV actuels.
  const herosMission = equipeDeCombat(undefined, Object.fromEntries(malades.map((id) => [id, { malade: 99 }])));
  const ennemisMission = (idsEnnemis ?? mission.combat.ennemis).map((id) => E[id]);
  const renforts = espritsDeCombat();
  let issueFinale = null;
  return creerSceneCombat(jeu, {
    heros: herosMission,
    ennemis: ennemisMission,
    graine,
    feuilles: await feuillesCombat(herosMission, ennemisMission, renforts),
    actions,
    renforts,
    objets: objetsDeCombat,
    intro: mission.combat.intro,
    textes: textesCombat(T, T.retourGuilde),
    sansRecommencer: true,
    construireDecor: construireDecorClairiere,
    ...optionsDuo(() => aller('mission', { mission: idMission, graine: Date.now() })),
    surFin: finComplete((issue, etatCombat) => {
      issueFinale = issue;
      const bilan = finDeCombat(etatCombat, ennemisMission);
      if (issue === 'victoire') partie.guilde = terminerMission(partie.guilde, mission);
      const texte = issue === 'victoire' ? T.victoireMission.replace('{joyaux}', formaterJoyaux(mission.recompense)) : gameOver();
      sauvegarder();
      return { texte, bilan };
    }),
    retourHub: () => (issueFinale === 'victoire' ? aller('guilde', { arrivee: 'tableau' }) : allerAuberge()),
  });
}

/** Combat aléatoire sur la carte : on reprend la route au même endroit ; en cas de défaite, retour en ville. */
async function sceneRencontre(jeu, { ennemis: ids, position, graine, rodeur, retour }) {
  retenir('rencontre', { ennemis: ids, position, graine, rodeur, retour });
  const R = monde.rencontres;
  const T = guilde.textes;
  const herosCombat = equipeDeCombat();
  const ennemisCombat = ids.map((id) => E[id]);
  const renforts = espritsDeCombat();
  let issueFinale = null;
  return creerSceneCombat(jeu, {
    heros: herosCombat,
    ennemis: ennemisCombat,
    graine,
    feuilles: await feuillesCombat(herosCombat, ennemisCombat, renforts),
    actions,
    renforts,
    objets: objetsDeCombat,
    intro: { port: hargeon.textes.introPort, hakobe: hakobe.textes.introEnnemis, hauteurs: hakobe.textes.introEnnemis, grotte: hakobe.textes.introEnnemisGrotte, residence: residence.textes.introRodeurs }[retour?.nom] ?? R.intro,
    // Dehors le blizzard, dans la grotte le froid : le feu y est affaibli aussi (demande d'Emmanuel).
    meteo: { hakobe: hakobe.meteo, hauteurs: hakobe.meteo, grotte: hakobe.grotte.meteo }[retour?.nom],
    textes: textesCombat(T, R.retour),
    sansRecommencer: true,
    // Au port de Hargeon (la nuit), le combat se passe sur les quais ; au mont Hakobe, dans la neige.
    construireDecor: { port: construireDecorPortNuit, hakobe: construireDecorNeige, hauteurs: construireDecorNeige, grotte: construireDecorGrotte, residence: construireDecorManoir }[retour?.nom] ?? construireDecorClairiere,
    ...optionsDuo(() => aller('rencontre', { ennemis: ids, position, graine: Date.now(), rodeur, retour })),
    // Fuir : retour là où l'on était ; l'ennemi est repoussé et sonné quelques secondes.
    fuir: () => (retour ? aller(retour.nom, retour.params) : aller('carte', { arrivee: position })),
    surFin: finComplete((issue, etatCombat) => {
      issueFinale = issue;
      // Un ennemi visible vaincu disparaît (il reviendra) ; après une fuite, il est repoussé ;
      // après une défaite, il rentre chez lui.
      const rodeurs = rodeur && session.rodeurs[rodeur.lieu];
      if (rodeurs) {
        if (issue === 'victoire') vaincreRodeur(rodeurs, rodeur.id, session.horloge);
        else if (issue === 'fuite') repousserRodeur(rodeurs, rodeur.id, position);
        else renvoyerRodeur(rodeurs, rodeur.id);
        // Les gardes du ponton vaincus : le chemin du bateau est libre (pour de bon).
        const def = rodeurs.find((r) => r.id === rodeur.id)?.def;
        if (issue === 'victoire' && def?.drapeau) avancerHistoire(def.drapeau, true);
      }
      const bilan = finDeCombat(etatCombat, ennemisCombat);
      let texte = null;
      if (issue === 'victoire') {
        const butin = ennemisCombat.reduce((s, e) => s + (e.joyaux ?? 0), 0);
        partie.guilde = { ...partie.guilde, joyaux: partie.guilde.joyaux + butin };
      } else if (issue === 'defaite') texte = gameOver();
      sauvegarder();
      return { texte, bilan };
    }),
    retourHub: () => {
      if (issueFinale === 'victoire') return retour ? aller(retour.nom, retour.params) : aller('carte', { arrivee: position });
      // Game over : on se réveille à la dernière auberge.
      return allerAuberge();
    },
  });
}


// ---------- Hargeon (mission de l'imposteur) ----------

const etapeHargeon = () => partie.histoire[hargeon.mission];
/** Jeu à 2 : un dialogue ou une ellipse de l'histoire s'affiche aussi chez l'autre joueur. */
function raconterPartage(api, lignes) {
  envoyerRecit('recit', { lignes });
  return raconter(api, lignes);
}
function fonduPartage(api, texte, duree) {
  envoyerRecit('fondu', { texte, duree });
  return fondu(api, texte, duree);
}
/** Jeu à 2 : un effet de l'histoire (flammes violettes, assiettes vides…) se joue aussi chez l'autre joueur. */
function effetPartage(nom) {
  envoyerRecit('effet', { nom });
  return session.effets?.[nom]?.();
}
function envoyerRecit(quoi, d) {
  session.reseau?.envoyer('histoire', { numero: session.numero, quoi, d });
}
function ecouterRecits(reseau) {
  reseau.sur('histoire', (m) => {
    if (!session) return;
    session.recits.push(m);
    viderRecits();
  });
  reseau.sur('avis', (texte) => session?.api?.avis(texte));
  reseau.sur('arrive', (numero) => {
    if (!session) return;
    session.arriveAmi = numero;
    // Il revient alors que « Qui joue qui ? » est ouvert : on l'ouvre aussi chez lui.
    if (session.role === 'hote') session.annoncerRoles?.();
  });
}
/** Joue ce que l'autre a envoyé pour ce lieu ; ce qui concerne le lieu qu'on charge encore attend. */
function viderRecits() {
  if (!session.api) return;
  const recus = session.recits;
  session.recits = recus.filter((m) => m.numero > session.numeroApi);
  for (const { numero, quoi, d } of recus) {
    if (numero !== session.numeroApi) continue;
    if (quoi === 'recit') raconter(session.api, d.lignes);
    if (quoi === 'fondu') fondu(session.api, d.texte, d.duree);
    if (quoi === 'effet') session.effets?.[d.nom]?.();
  }
}
/** Avant une scène qui démarre toute seule, l'hôte attend que l'autre joueur soit arrivé (10 s au plus). */
async function attendreAmi() {
  if (!session?.reseau) return;
  const { numero } = session;
  for (let k = 0; k < 50 && session?.reseau?.connecte && session.numero === numero && session.arriveAmi < numero; k++) await attendre(0.2);
}

const optionsHistoire = () => ({
  hargeon,
  raconter: raconterPartage,
  fondu: fonduPartage,
  etape: etapeHargeon,
  avancer: (etape) => avancerHistoire(hargeon.mission, etape),
  drapeau: (cle) => Boolean(partie.histoire[cle]),
  marquer: (cle) => avancerHistoire(cle, true),
  effet: effetPartage,
  enregistrerEffets: (effets) => {
    if (session) session.effets = effets;
  },
  // Jeu à 2 : c'est l'hôte qui lance les scènes qui démarrent toutes seules (l'invité les voit aussi).
  meneurDeScene: session?.role !== 'invite',
  attendreAmi,
  menu: menuPartie,
});

function sceneHargeon(jeu, { arrivee, recit }) {
  retenir('hargeon', { arrivee, recit });
  return creerSceneHargeon(jeu, {
    ...optionsHistoire(),
    joueurs: joueurs(),
    arrivee,
    recit,
    surPnj: (def, api) => {
      if (def.service !== 'boutique') return false;
      ouvrirBoutique(api, { titre: hargeon.boutique.nom, accueil: hargeon.boutique.accueil, articles: hargeon.boutique.articles });
      return true;
    },
    entrerRestaurant: () => aller('restaurant', {}),
    entrerMagie: () => aller('magie', {}),
    allerCarte: () => {
      // Bora vaincu : en quittant Hargeon, la nuit s'achève (au retour, il fera jour, sans faux mages).
      if (etapeHargeon() === 'terminee') avancerHistoire('hargeon_jour', true);
      return aller('carte', { arrivee: 'hargeon' });
    },
    allerPort: () => aller('port', { arrivee: 'ville' }),
    recharger: (ou) => aller('hargeon', { arrivee: ou }),
  });
}

// ---------- Shirotsume (la ville du comte Ebar) ----------

const missionDuComte = missions.find((m) => m.id === shirotsume.mission);
/** La quête du comte se fait exactement avec l'équipe de son affiche. */
const equipeDuComte = () => equipeConvient(missionDuComte, partie.equipe);

/**
 * Où en est la quête du comte : 'fermee' (pas encore acceptée), 'autreEquipe' (elle demande l'équipe de l'affiche), 'client' (Kaby
 * Melon attend), 'sansTenue' (à acheter), 'remettre' (achetée, mais retirée), 'pret' (on peut sonner chez le comte), 'infiltrer'
 * (refusés : tout se passe derrière la fenêtre), 'livre' (le comte est vaincu, le livre à rapporter) ou 'finie'.
 */
function etapeComte() {
  const h = partie.histoire;
  const { achetee, portee } = shirotsume.tenue.drapeaux;
  if (!h[missionDuComte.id]) return 'fermee';
  if (h[shirotsume.melon.drapeauLivre]) return 'finie';
  if (!equipeDuComte()) return 'autreEquipe';
  if (h[residence.drapeaux.comte]) return 'livre';
  if (h[residence.drapeaux.refus]) return 'infiltrer';
  if (!h[shirotsume.melon.drapeau]) return 'client';
  if (!h[achetee]) return 'sansTenue';
  return h[portee] ? 'pret' : 'remettre';
}

/** Une scène où l'équipe est jouée par des acteurs (troupe.js) : leurs fiches, avec celles des autres personnages. */
const acteursEquipe = () => missionDuComte.avec.map((id) => acteur(H[id]));
const nouvelleTroupe = (hauteurSol) => creerTroupe({ api: () => session?.apiPromenade, joueurs: () => session.joueurs, heros: missionDuComte.avec, hauteurSol });

/**
 * Des scènes que l'hôte mène et que les deux joueurs voient : l'invité lui demande de les lancer. Une seule à la fois.
 * `scenes` : { nom: async (api) => … } ; `effets` : ce qui se joue chez chacun. Renvoie { lancer(nom, api) }.
 */
function scenesDeLHote(histoire, scenes, effets = {}) {
  let enCours = false;
  const lancer = async (nom, api) => {
    if (!histoire.meneurDeScene) return void envoyerRecit('effet', { nom: `demande:${nom}` });
    if (enCours) return;
    enCours = true;
    await scenes[nom](api).finally(() => (enCours = false));
  };
  const demandes = Object.keys(scenes).map((nom) => [`demande:${nom}`, () => {
    if (histoire.meneurDeScene && session.apiPromenade) lancer(nom, session.apiPromenade);
  }]);
  histoire.enregistrerEffets({ ...effets, ...Object.fromEntries(demandes) });
  return { lancer };
}

function sceneShirotsume(jeu, { arrivee }) {
  retenir('shirotsume', { arrivee });
  // La vue d'ensemble, une seule fois ; seul l'hôte la note (l'invité reçoit la partie de l'hôte).
  const decouverte = arrivee === 'carte' && !partie.histoire.shirotsume_vue;
  if (decouverte && session.role !== 'invite') avancerHistoire('shirotsume_vue', true);
  const T = shirotsume.textes;
  const histoire = optionsHistoire();
  const client = shirotsume.melon.client;
  const j = joueurs();
  /** La porte de Kaby Melon : on frappe, il ouvre, et on se retrouve dans son salon. */
  const frapper = async (api) => {
    await fonduPartage(api, T.toc, 1.3);
    effetPartage('ouvrirMelon');
    await attendre(0.9);
    await jouerScene(api, shirotsume, 'melonPorte', histoire);
    await fonduPartage(api, T.entree, 1.6);
    api.partir(() => aller('melon'));
  };
  const troupe = nouvelleTroupe(hauteurShirotsume);
  const grille = scenesGrille({ T: troupe, pivoter: (t) => session?.decorGrille?.(t), garde: residence.sonnette.garde });
  /** Lucy sonne : la grosse servante, puis le comte, qui ne veut pas d'elle. Il faudra passer par le côté. */
  const sonner = async (api) => {
    await fonduPartage(api, '', 0.7);
    await jouerScene(api, residence, 'sonner', histoire);
    avancerHistoire(residence.drapeaux.refus, true);
    effetPartage('finSonner');
    sauvegarder();
  };
  const parHote = scenesDeLHote(histoire, { frapper, sonner }, {
    ...grille,
    // Il apparaît sur le perron ; chacun recule d'un pas, pour qu'on voie tout le monde.
    ouvrirMelon: () => {
      const api = session?.apiPromenade;
      if (!api) return;
      const { x, z } = LIEUX_SHIROTSUME.melon;
      const pas = session.role === 'invite' ? -0.6 : 0.6;
      api.placerJoueur(x + pas, z + 2.9, 'haut');
      j.suite.forEach((def, i) => api.placerCompagnon(i, x + (session.mode === 'duo' ? pas * (3 + 2 * i) : i ? 1.8 : -0.6), z + 3 + i * 0.1, 'haut', true));
      api.cacherPnj(client.id, false);
    },
  });
  return creerSceneShirotsume(jeu, {
    shirotsume,
    joueurs: j,
    arrivee,
    decouverte,
    plan: troupe.plan,
    surDecor: (decor) => (session.decorGrille = decor.grille.userData.ouvrir),
    acteurs: etapeComte() === 'pret' ? [...acteursEquipe(), ...[residence.comte, E.grosse_servante, ...residence.sonnette.servantes.map((id) => E[id])].map((d) => acteur(d))] : [],
    // La fenêtre de l'annexe, derrière la petite colline : on n'entre qu'une fois refusés à la grille.
    fenetre: {
      invite: () => (['infiltrer', 'livre', 'finie'].includes(etapeComte()) && equipeDuComte() ? residence.textes.fenetre : residence.textes.fenetreRegarder),
      action: async (api, dire) => {
        const TR = residence.textes;
        const etape = etapeComte();
        if (!partie.histoire[residence.drapeaux.refus]) return dire(TR.fenetreQui, TR.fenetreFermee)(api);
        if (etape === 'autreEquipe' || !equipeDuComte()) return dire(TR.fenetreQui, TR.fenetreAutreEquipe)(api);
        await fonduPartage(api, TR.escalade, 1.4);
        api.partir(() => aller('bibliotheque', {}));
      },
    },
    // La grille du comte : il faut avoir vu Kaby Melon, et la tenue de Lucy.
    sonnerGrille: (api, dire) => {
      const etape = etapeComte();
      if (etape === 'pret') return parHote.lancer('sonner', api);
      const textes = { fermee: T.grilleFermee, autreEquipe: T.grilleAutreEquipe, sansTenue: T.grilleSansTenue, client: T.grilleSansClient, remettre: T.grilleRemettreTenue, infiltrer: T.grilleRefus, livre: T.grilleApres, finie: T.grilleFinie };
      return dire(T.grilleQui, textes[etape])(api);
    },
    melon: {
      invite: partie.histoire[shirotsume.melon.drapeau] ? T.melonEntrer : T.melon,
      pnj: [{ ...client, position: [LIEUX_SHIROTSUME.melon.x, LIEUX_SHIROTSUME.melon.z + 0.75], direction: 'bas', cache: true, fixe: true, portee: 0 }],
      action: (api, dire) => {
        if (partie.histoire[shirotsume.melon.drapeau]) return api.partir(() => aller('melon'));
        const etape = etapeComte();
        if (etape === 'client') return parHote.lancer('frapper', api);
        return dire(T.melonQui, etape === 'autreEquipe' ? T.melonAutreEquipe : T.melonFerme)(api);
      },
    },
    menu: menuPartie,
    allerCarte: () => aller('carte', { arrivee: 'shirotsume' }),
    entrerAuberge: () => aller('auberge', {}),
    entrerVetements: () => aller('vetements', {}),
  });
}

/** L'auberge de Shirotsume : on y mange et on y dort (point de sauvegarde). */
async function sceneAuberge(jeu) {
  retenir('auberge', {});
  const A = shirotsume.auberge;
  const T = shirotsume.textes;
  const scene = new THREE.Scene();
  const decor = construireAuberge(scene, { textures: await chargerTextures(adressesTextures), clients: A.clients });
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: T.titreAuberge,
    ombres: true,
    joueurs: joueurs(),
    pnj: [A.aubergiste, ...A.clients.map((c) => asseoirClient(c, TABLES_AUBERGE))],
    menu: menuPartie,
    surPnj: (def, api) => {
      if (def.service !== 'auberge') return false;
      reposerALAuberge(api, def.nom, A.prix, A, 'shirotsume');
      return true;
    },
    sortir: () => aller('shirotsume', { arrivee: 'auberge' }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortieAuberge },
  });
}

/** Le salon de Kaby Melon : la première fois, il raconte ce qu'il attend de nous (le livre à brûler) ; ensuite, on y revient librement. */
async function sceneMelon(jeu) {
  retenir('melon', {});
  const T = shirotsume.textes;
  const { client, epouse, drapeau, drapeauLivre } = shirotsume.melon;
  const P = PLAN_SALON_MELON;
  const scene = new THREE.Scene();
  const decor = construireSalonMelon(scene, { textures: await chargerTextures(adressesTextures) });
  const histoire = optionsHistoire();
  const j = joueurs();
  const etape = etapeComte();
  const premiere = etape === 'client';
  const rendre = etape === 'livre'; // on lui rapporte Daybreak
  const troupe = nouvelleTroupe();
  let plan = premiere ? { position: new THREE.Vector3(0, 5.2, 6.9), cible: new THREE.Vector3(0, 0.3, -1.6) } : null;
  if (premiere) {
    j.decalage = [0, 0];
    session.personnagesFixes = true;
  }
  histoire.enregistrerEffets({
    ...scenesVraiLivre({ T: troupe }),
    finLivre: () => {
      plan = null;
      const api = session?.apiPromenade;
      if (!api) return;
      session.personnagesFixes = false;
      j.suite.forEach((def, i) => api.placerCompagnon(i, ...P.places[def.id], false));
      recomposerPromenade();
    },
  });
  const dire = (qui, texte) => (api) => api.ouvrirDialogue([{ qui, texte }]);
  const [x, z, direction] = (premiere && P.places[j.meneur.id]) || [...P.entree, 'haut'];
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: T.titreMelon,
    ombres: true,
    joueurs: j,
    pnj: [
      ...[[client, P.client], [epouse, P.epouse]].map(([def, position]) => ({
        ...def,
        position,
        direction: 'bas',
        ...(partie.histoire[drapeauLivre] && { dialogue: shirotsume.melon.apres[def.id] }),
      })),
      ...(rendre ? acteursEquipe() : []),
    ],
    menu: menuPartie,
    plan: () => plan ?? troupe.plan(),
    occupe: () => Boolean(plan) || troupe.enScene,
    depart: [x, z],
    direction,
    interactifs: [
      { x: P.table.x - 1, z: P.table.z + 0.4, portee: 1.3, invite: T.melons, objet: decor.table, regard: 'droite', action: dire(T.melonsQui, T.melonsTexte) },
      { ...P.bibliotheque, portee: 1.3, invite: T.livres, regard: 'haut', action: dire(T.livresQui, T.livresTexte) },
    ],
    sortir: () => aller('shirotsume', { arrivee: 'melon' }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortieMelon },
    surDemarrer: async (api) => {
      if (rendre && histoire.meneurDeScene) {
        effetPartage('miseEnPlace');
        await attendreAmi();
        await attendre(0.6);
        if (session?.apiPromenade !== api) return;
        await jouerScene(api, shirotsume, 'vraiLivre', histoire);
        histoire.marquer(drapeauLivre);
        // Les deux habitants ne parlent plus du livre à brûler : on recharge la pièce.
        await fonduPartage(api, '', 0.8);
        api.partir(() => aller('melon'));
        return;
      }
      if (!premiere) return;
      j.suite.forEach((def, i) => api.placerCompagnon(i, ...P.places[def.id], true));
      if (!histoire.meneurDeScene) return;
      await attendreAmi();
      await attendre(0.8);
      if (session?.apiPromenade !== api) return;
      await jouerScene(api, shirotsume, 'melonLivre', histoire);
      histoire.marquer(drapeau);
      effetPartage('finLivre');
    },
  });
}

/** Ce qui suit chaque combat de la résidence : le drapeau qu'il pose, le texte de victoire et la scène au retour. */
const RESIDENCE_COMBATS = {
  servantes: { drapeau: 'servantes', texte: 'victoireServantes', recit: 'apresServantes' },
  passage: { drapeau: 'passage', texte: 'victoirePassage', recit: 'evasion' },
  freres_vanish: { drapeau: 'freres', texte: 'victoireFreres', recit: 'apresFreres' },
  comte_ebar: { drapeau: 'comte', texte: 'victoireComte', recit: 'victoireComte' },
};
const REVEIL_RESIDENCE = { x: 5.6, z: 1.4 };

/** La bibliothèque du comte. Ce qui s'y joue dépend de l'avancée ; `recit` : la scène qui suit un combat gagné. */
async function sceneBibliotheque(jeu, { recit } = {}) {
  retenir('bibliotheque', {});
  const T = residence.textes;
  const D = residence.drapeaux;
  const h = partie.histoire;
  const P = PLAN_BIBLIOTHEQUE;
  const F = P.fouilles;
  const scene = new THREE.Scene();
  const decor = construireBibliotheque(scene, { textures: await chargerTextures(adressesTextures), ouvert: Boolean(h[D.passage]), trappeOuverte: Boolean(h[D.lecture]) });
  const histoire = optionsHistoire();
  const troupe = nouvelleTroupe();
  const effets = scenesBibliotheque({ T: troupe, decor });
  // Ce qui démarre tout seul : [scène, combat qui suit].
  const enchainement = () => {
    if (recit) return null;
    if (!h[D.servantes]) return [h.bibliotheque_vue ? 'encoreServantes' : 'decouverte', 'servantes'];
    if (h[D.livre] && !h[D.passage]) return ['encorePassage', 'passage'];
    if (h[D.freres] && !h[D.comte]) return [h.comte_attend_vu ? 'encoreComte' : 'comteAttend', 'comte_ebar'];
    return null;
  };
  const suite = enchainement();
  const enScene = Boolean(recit || suite);
  // Après les frères Vanish, Natsu dort encore en bas.
  if (suite?.[1] === 'comte_ebar') {
    const tous = effets.miseEnPlace;
    effets.miseEnPlace = () => {
      tous();
      troupe.cacher('natsu');
    };
  }
  let commence = false;
  const placer = () => {
    commence = true;
    effets.miseEnPlace();
    if (recit === 'apresServantes') effets.servantesATerre();
    if (recit === 'evasion') effets.passageOuvert();
  };
  const jouer = (api, cle) => jouerScene(api, residence, cle, histoire);
  const fouilles = new Set();
  const chercher = (id) => async (api) => {
    if (partie.histoire[D.livre]) return;
    if (fouilles.has(id)) return raconterPartage(api, [{ qui: '', texte: T.dejaFouille }]);
    fouilles.add(id);
    await jouer(api, id);
    if (fouilles.size < 3) return;
    effetPartage('placer');
    await jouer(api, 'daybreak');
    avancerHistoire(D.livre, true);
    await preparerCombatHistoire('passage');
  };
  const parHote = scenesDeLHote(histoire, {
    ...Object.fromEntries(Object.keys(F).map((id) => [id, chercher(id)])),
    trappe: async (api) => {
      if (!partie.histoire[D.lecture]) {
        effetPartage('leverTrappe');
        await attendre(1.2);
      }
      await fonduPartage(api, '', 0.8);
      api.partir(() => aller('souterrain', {}));
    },
  }, { ...effets, placer, leverTrappe: () => decor.trappe.ouvrir() });
  const dire = (qui, texte) => (api) => api.ouvrirDialogue([texte].flat().map((ligne) => ({ qui, texte: ligne })));
  const chercheLivre = () => partie.histoire[D.servantes] && !partie.histoire[D.livre];
  const libre = Boolean(h[D.passage]);
  const versLaTrappe = () => Boolean(partie.histoire[D.cle]);
  const comte = acteur(residence.comte);
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: T.titreBibliotheque,
    ombres: true,
    joueurs: joueurs(),
    pnj: enScene || !h[D.livre] ? [...acteursEquipe(), comte, { ...comte, id: 'comte_battu', pose: 'affaibli' }, ...Object.keys(P.servantes).map((id) => acteur(E[id]))] : [],
    menu: menuPartie,
    plan: troupe.plan,
    occupe: () => troupe.enScene || (enScene && !commence),
    depart: P.entree,
    interactifs: [
      ...(h[D.livre] ? [] : Object.entries(F).map(([id, p]) => ({
        ...p, portee: 1.5, invite: () => (chercheLivre() ? T.fouiller : null), objet: decor.fouille[id], action: (api) => parHote.lancer(id, api),
      }))),
      { x: P.porte[0] + 0.6, z: P.porte[1], portee: 1.3, invite: T.porteComte, objet: decor.porte.objet, regard: 'gauche', action: dire(T.porteQui, T.porteTexte) },
      { x: P.trappe.x + 1.2, z: P.trappe.z + 0.2, portee: 1.6, objet: decor.trappe.objet, regard: 'gauche',
        invite: () => (partie.histoire[D.lecture] ? T.trappeDescendre : versLaTrappe() ? T.trappeOuvrir : T.trappe),
        action: (api) => (versLaTrappe() ? parHote.lancer('trappe', api) : dire(T.trappeQui, libre ? T.trappeFermee : T.trappePlancher)(api)) },
      ...(libre ? [{ x: P.passage.x, z: P.passage.z + 0.4, portee: 1.6, invite: T.passage, regard: 'haut', action: (api) => api.partir(() => aller('residence', {})) }] : []),
    ],
    sortir: () => aller('shirotsume', { arrivee: 'fenetre' }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortieFenetre },
    surDemarrer: async (api) => {
      if (!enScene) return;
      // Chacun place les siens avant la première image : on ne voit pas l'équipe sauter d'un endroit à l'autre.
      placer();
      if (!histoire.meneurDeScene) return;
      await attendreAmi();
      await attendre(0.6);
      if (session?.apiPromenade !== api) return;
      if (suite) {
        const [cle, combat] = suite;
        await jouer(api, cle);
        avancerHistoire(cle === 'comteAttend' ? 'comte_attend_vu' : 'bibliotheque_vue', true);
        return preparerCombatHistoire(combat);
      }
      await jouer(api, recit);
      if (recit === 'evasion') {
        await fonduPartage(api, T.noirPassage, 1.6);
        return api.partir(() => aller('residence', {}));
      }
      effetPartage('fin');
    },
  });
}

/** La cachette sous la bibliothèque : Lucy y lit Daybreak pendant que Natsu et Happy retiennent les frères Vanish. */
async function sceneSouterrain(jeu, { recit } = {}) {
  retenir('souterrain', {});
  const T = residence.textes;
  const D = residence.drapeaux;
  const h = partie.histoire;
  const P = PLAN_SOUTERRAIN;
  const scene = new THREE.Scene();
  const decor = construireSouterrain(scene, { textures: await chargerTextures(adressesTextures) });
  const histoire = optionsHistoire();
  const troupe = nouvelleTroupe();
  const effets = scenesSouterrain({ T: troupe, decor });
  const combat = !h[D.freres];
  const cle = recit ?? (combat ? (h[D.lecture] ? 'encoreFreres' : 'lecture') : null);
  const placer = () => {
    effets.miseEnPlace();
    if (recit === 'apresFreres') effets.freresVaincus();
  };
  histoire.enregistrerEffets({ ...effets, placer });
  const freres = ['frere_poele', 'frere_sauteur'];
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: T.titreSouterrain,
    ombres: true,
    joueurs: joueurs(),
    pnj: cle
      ? [
          ...acteursEquipe(),
          ...freres.map((id) => acteur(E[id])),
          ...freres.map((id) => ({ ...acteur(E[id]), id: `${id.slice(6)}_battu`, sprite: id, pose: 'affaibli' })),
        ]
      : [],
    menu: menuPartie,
    plan: troupe.plan,
    occupe: () => troupe.enScene,
    depart: P.entree,
    interactifs: [{ x: P.pupitre.x, z: P.pupitre.z + 1, portee: 1.4, invite: T.pupitre, objet: decor.pupitre, regard: 'haut', action: (api) => api.ouvrirDialogue([{ qui: T.pupitreQui, texte: T.pupitreTexte }]) }],
    sortir: () => aller('bibliotheque', {}),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.remonter },
    surDemarrer: async (api) => {
      if (!cle) return;
      placer();
      if (!histoire.meneurDeScene) return;
      await attendreAmi();
      await attendre(0.6);
      if (session?.apiPromenade !== api) return;
      await jouerScene(api, residence, cle, histoire);
      if (combat) {
        avancerHistoire(D.lecture, true);
        return preparerCombatHistoire('freres_vanish');
      }
      await fonduPartage(api, '', 0.8);
      api.partir(() => aller('bibliotheque', {}));
    },
  });
}

/** Le grand manoir : neuf pièces, des servantes qui rôdent, et la clé de la trappe dans le secrétaire du comte. */
function sceneResidence(jeu, { arrivee, recit }) {
  retenir('residence', { arrivee, recit });
  const T = residence.textes;
  const dire = (qui, texte) => (api) => api.ouvrirDialogue([{ qui, texte }]);
  const apaise = Boolean(partie.histoire[residence.drapeaux.comte]); // sans leur maître, les servantes ont rendu leur tablier
  return creerSceneSentier(jeu, {
    ...optionsHistoire(),
    decor: 'residence',
    lieu: { ...residence, nom: T.titreResidence, rodeurs: apaise ? [] : avecGroupes(residence.rodeurs, residence.groupes) },
    joueurs: joueurs(),
    arrivee,
    recit,
    rodeurs: (defs) => optionsRodeurs('residence', defs),
    coffreOuvert,
    ouvrirCoffre: (id) => T.coffreTrouve.replace('{objets}', ouvrirCoffre(id, residence.coffres[id])),
    interactifs: (decor, P) => [
      lacrymaDuLieu('residence', decor, P, T),
      {
        x: P.secretaire.x, z: P.secretaire.z + 0.5, portee: 1.6, invite: T.secretaire, regard: 'haut',
        action: (api) => {
          const { cle } = residence.drapeaux;
          if (partie.histoire[cle]) return dire(T.secretaireQui, T.secretaireVide)(api);
          avancerHistoire(cle, true);
          return raconterPartage(api, [{ qui: T.secretaireQui, texte: T.clePrise }]);
        },
      },
      ...P.portraits.map((x, k) => ({ x, z: 4.4, portee: 1.2, invite: T.portrait, regard: 'haut', action: dire(T.portraitQui, T.portraits[k]) })),
      ...[['statue', 1.2], ['piano', 1.7], ['marmite', 1.4], ['lit', 1.2], ['vitrine', 1.6]].map(([nom, dz]) => {
        const cle = nom === 'vitrine' ? 'trophee' : nom;
        return { x: P[nom].x, z: P[nom].z + dz, portee: 1.4, invite: T[cle], regard: 'haut', action: dire(T[`${cle}Qui`], T[`${cle}Texte`]) };
      }),
    ],
    sortir: () => aller('bibliotheque', {}),
  });
}

/** Le magasin de vêtements de Shirotsume : pour la quête du comte, on y achète la tenue de servante de Lucy ; la cabine sert à se changer. */
async function sceneVetements(jeu) {
  retenir('vetements', {});
  const T = shirotsume.textes;
  const P = POINTS_VETEMENTS;
  const scene = new THREE.Scene();
  const decor = construireMagasinVetements(scene, { textures: await chargerTextures(adressesTextures) });
  const dire = (qui, texte) => (api) => api.ouvrirDialogue([{ qui, texte }]);
  const { heros: habille, prix, drapeaux } = shirotsume.tenue;
  const histoire = optionsHistoire();
  const j = joueurs();
  // Les répliques de la couturière donnent le prix.
  const scenes = Object.fromEntries(Object.entries(shirotsume.scenes).map(([cle, lignes]) => [cle, lignes.map((l) => (l.texte ? { ...l, texte: l.texte.replace('{prix}', formaterJoyaux(prix)) } : l))]));
  const jouer = (api, cle) => jouerScene(api, { ...shirotsume, scenes }, cle, histoire);
  /** Change Lucy de tenue dans le noir d'un fondu : elle ressort de la cabine. */
  const changer = async (api, action) => {
    const noir = fonduPartage(api, T.essayage, 1.8);
    await attendre(0.8);
    action();
    effetPartage('sortirDeCabine');
    await noir;
    await attendre(0.5);
  };
  const parHote = scenesDeLHote(histoire, {
    acheter: async (api) => {
      await jouer(api, 'tenueDemande');
      if (partie.guilde.joyaux < prix) return jouer(api, 'tenuePasAssez');
      await changer(api, acheterTenue);
      return jouer(api, 'tenueEssai');
    },
    changer: (api) => changer(api, () => avancerHistoire(drapeaux.portee, !partie.histoire[drapeaux.portee])),
  }, {
    sortirDeCabine: () => {
      const api = session?.apiPromenade;
      if (!api) return;
      const { x, z } = P.cabine;
      if (j.meneur.id === habille) api.placerJoueur(x, z, 'bas');
      else j.suite.forEach((def, i) => def.id === habille && api.placerCompagnon(i, x, z, 'bas'));
      recomposerPromenade();
    },
  });
  /** Lucy est là, et sa tenue est achetée : la cabine sert à la mettre ou à la retirer. */
  const peutSeChanger = () => Boolean(partie.histoire[drapeaux.achetee]) && partie.equipe.includes(habille);
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: T.titreVetements,
    ombres: true,
    joueurs: j,
    pnj: shirotsume.magasinVetements.personnages,
    menu: menuPartie,
    surPnj: (def, api) => {
      if (def.service !== 'tenue') return false;
      // La tenue du comte d'abord, quand on vient pour elle ; sinon, sa boutique.
      if (etapeComte() !== 'sansTenue') {
        ouvrirBoutique(api, { titre: def.titre, accueil: def.accueil, articles: def.articles });
        return true;
      }
      parHote.lancer('acheter', api);
      return true;
    },
    interactifs: [
      { ...P.miroir, portee: 1.3, invite: T.miroir, objet: decor.miroir, regard: 'droite', action: dire(T.miroirQui, T.miroirTexte) },
      {
        ...P.cabine,
        portee: 1.4,
        invite: () => (!peutSeChanger() ? T.cabine : partie.histoire[drapeaux.portee] ? T.cabineRetirer : T.cabineMettre),
        objet: decor.cabine,
        regard: 'haut',
        action: (api) => (peutSeChanger() ? parHote.lancer('changer', api) : dire(T.cabineQui, T.cabineTexte)(api)),
      },
    ],
    sortir: () => aller('shirotsume', { arrivee: 'vetements' }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortieVetements },
  });
}

const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));

/**
 * Le Goéland Doré. À l'étape « rencontre » : le repas avec Lucy (Natsu et Happy à table, « Plus tard… »,
 * les assiettes vides, Lucy s'en va), puis la nuit tombe : Natsu et Happy s'endorment à table.
 * Au réveil (arrivee 'reveil') : la vieille dame entre les prévenir (Lucy a été enlevée).
 * Sinon : une taverne, le tavernier soigne l'équipe ; la nuit, la vieille dame y est encore.
 */
async function sceneRestaurant(jeu, { arrivee } = {}) {
  retenir('restaurant', { arrivee });
  const TH = hargeon.textes;
  const etape = etapeHargeon();
  const repas = etape === 'rencontre';
  const reveil = etape === 'enlevement' && arrivee === 'reveil' && !partie.histoire.reveil_hargeon;
  const nuit = etape === 'enlevement' || etape === 'ruines' || (etape === 'terminee' && !partie.histoire.hargeon_jour);
  const scene = new THREE.Scene();
  // Les clients attablés : la salle se vide la nuit. Ils viennent de content/ : à 2, chacun voit les mêmes.
  const clients = hargeon.taverne.clients.filter((c) => !nuit || c.nuit).map((c) => asseoirClient(c));
  const decor = construireRestaurant(scene, { nuit, clients, textures: await chargerTextures(adressesTextures) });
  // La nuit, les assiettes vides du repas sont encore sur la table.
  if (etape === 'enlevement') {
    decor.repas.visible = false;
    decor.piles.visible = true;
  }
  const histoire = optionsHistoire();
  let apiScene = null;
  const effets = {
    assiettes: () => {
      decor.repas.visible = false;
      decor.piles.visible = true;
    },
    // Lucy file vers la porte, puis disparaît.
    departLucy: () =>
      new Promise((fin) => {
        const lucy = apiScene?.pnjParId('lucy');
        if (!lucy) return fin();
        const p = lucy.sprite.objet.position;
        lucy.sprite.jouer('bas');
        const chemin = [
          [-2.4, 3.4],
          [0.6, 5.6],
        ];
        let etape = 0;
        const pas = setInterval(() => {
          const [x, z] = chemin[etape];
          const dx = x - p.x;
          const dz = z - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.1) {
            etape++;
            if (etape >= chemin.length) {
              clearInterval(pas);
              apiScene.cacherPnj('lucy');
              fin();
            }
            return;
          }
          const v = Math.min(d, 0.12);
          p.x += (dx / d) * v;
          p.z += (dz / d) * v;
          lucy.sprite.mettreAJour(0.03, true);
        }, 30);
      }),
  };
  histoire.enregistrerEffets(effets);
  let enCinematique = repas || reveil;
  const vieille = hargeon.pnj.find((p) => p.id === 'vieille_hargeon');
  const vieilleDedans = {
    ...vieille,
    balade: undefined,
    position: POINTS_REPAS.vieille,
    direction: 'gauche',
    dialogue: [TH.vieilleNuit],
  };
  const pnj = repas
    ? [{ ...hargeon.personnages.lucy, id: 'lucy', position: POINTS_REPAS.lucy, direction: 'gauche', dialogue: ['…'] }, ...clients]
    : [hargeon.taverne.aubergiste, ...(nuit && etape === 'enlevement' ? [vieilleDedans] : []), ...clients];
  const aTable = repas || reveil;
  // À table, chacun s'assoit à sa place (à 2 aussi : pas de décalage, il mettrait l'invité dans la table).
  const j = joueurs();
  const place = (id, defaut) => POINTS_REPAS[id] ?? defaut;
  if (aTable) j.decalage = [0, 0];
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: TH.titreRestaurant,
    joueurs: j,
    pnj,
    menu: menuPartie,
    occupe: () => enCinematique,
    depart: aTable ? place(j.meneur.id, POINTS_REPAS.natsu) : undefined,
    direction: aTable ? 'droite' : 'haut',
    surPnj: (def, api) => {
      if (def.service !== 'auberge') return false;
      reposerALAuberge(api, def.nom, hargeon.taverne.prix, hargeon.taverne, 'hargeon');
      return true;
    },
    sortir: () => aller('hargeon', { arrivee: 'restaurant' }),
    textes: { aide: TH.aide, parler: TH.parler, suivant: TH.suivant, sortie: TH.sortieRestaurant },
    surDemarrer: async (api) => {
      apiScene = api;
      if (!aTable) return;
      j.suite.forEach((def, i) => api.placerCompagnon(i, ...place(def.id, POINTS_REPAS.happy), 'droite', 'depart'));
      if (!histoire.meneurDeScene) {
        // Jeu à 2 : l'invité voit la scène que l'hôte lance (les dialogues arrivent par le réseau).
        if (reveil) enCinematique = false;
        return;
      }
      await attendreAmi();
      await attendre(0.8);
      if (repas) {
        await jouerScene(api, hargeon, 'restaurant', histoire);
        histoire.avancer('enlevement');
        // Natsu et Happy ont dormi à la taverne : c'est là qu'on reprendra la partie.
        avancerHistoire('derniere_auberge', 'hargeon');
        await histoire.fondu(api, TH.nuitTombe, 2.8);
        api.partir(() => aller('restaurant', { arrivee: 'reveil' }));
        return;
      }
      // La vieille dame les réveille : Lucy a été emmenée sur le bateau du faux Salamandre.
      histoire.marquer('reveil_hargeon');
      await jouerScene(api, hargeon, 'enlevement', histoire);
      enCinematique = false;
    },
  });
}

/**
 * La cale du bateau de Bora : une lacryma (soins + point de sauvegarde), la sortie vers le port,
 * et au fond Bora face à Lucy : en s'approchant, la scène puis « Qui joue qui ? » et le combat.
 */
async function sceneBateau(jeu) {
  retenir('bateau', {});
  const TH = hargeon.textes;
  const scene = new THREE.Scene();
  const decor = construireCaleBateau(scene, { textures: await chargerTextures(adressesTextures) });
  const histoire = optionsHistoire();
  const P = POINTS_BATEAU;
  let enCinematique = false;
  let faceABora = false;
  const affronter = async (api) => {
    // À 2, c'est l'hôte qui mène la scène : l'invité lui demande de la lancer (sinon elle se jouerait deux fois).
    if (!histoire.meneurDeScene) return void envoyerRecit('effet', { nom: 'affronter' });
    if (faceABora) return;
    faceABora = true;
    enCinematique = true;
    await jouerScene(api, hargeon, 'bateau', histoire);
    enCinematique = false;
    // Puis « Qui joue qui ? » (à 2) et le combat : on ne revient pas en arrière.
    await preparerCombatHistoire('bateau');
  };
  histoire.enregistrerEffets({ affronter: () => histoire.meneurDeScene && session.api && affronter(session.api) });
  // Natsu a le mal des transports : il reste accroupi près de l'entrée, on ne joue que Happy.
  // Seul : Happy mène, Natsu est un personnage figé. À deux : le joueur de Natsu ne peut plus bouger.
  const j = joueurs();
  const natsuMalade = { ...H.natsu, pose: 'affaibli' };
  const estNatsu = (d) => d?.id === 'natsu';
  // On ne change pas de marcheur ici (Natsu est figé) : le nouveau choix se verra au lieu suivant.
  session.personnagesFixes = true;
  let vitesse;
  const pnjBateau = [];
  if (session?.mode === 'duo') {
    if (estNatsu(j.meneur)) {
      j.meneur = natsuMalade;
      vitesse = 0;
    }
    j.distants = (j.distants ?? []).map((d) => (estNatsu(d) ? natsuMalade : d));
  } else if (estNatsu(j.meneur) || j.suite.some(estNatsu)) {
    if (estNatsu(j.meneur)) j.meneur = H.happy;
    j.suite = j.suite.filter((d) => !estNatsu(d) && d.id !== j.meneur.id);
    pnjBateau.push({ ...natsuMalade, id: 'natsu', position: P.natsu, direction: 'gauche', fixe: true, dialogue: TH.natsuMalade });
  }
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: TH.titreBateau,
    joueurs: j,
    vitesse,
    pnj: [
      // Lucy, assise sur le canapé, regarde à gauche ; en face d'elle, Bora la regarde.
      { ...hargeon.personnages.bora, id: 'bora', position: P.bora, direction: 'droite', fixe: true, action: affronter },
      { ...hargeon.personnages.lucy, id: 'lucy', position: P.lucy, direction: 'gauche', fixe: true, hauteur: P.lucyAssise, action: affronter },
      ...pnjBateau,
    ],
    menu: menuPartie,
    occupe: () => enCinematique,
    interactifs: [
      {
        x: P.lacryma.x + 1.1,
        z: P.lacryma.z,
        portee: 1.6,
        invite: TH.lacryma,
        objet: decor.lacryma,
        regard: 'gauche',
        action: async (api) => {
          soignerTous(partie.equipe);
          avancerHistoire('point_controle', 'bateau');
          await fonduPartage(api, '', 0.6);
          api.ouvrirDialogue([{ qui: TH.lacrymaQui, texte: TH.lacrymaTexte }]);
        },
      },
    ],
    // En avançant vers le fond de la cale, on arrive face à Bora (à 2 : l'un ou l'autre ; c'est l'hôte qui mène la scène).
    chaqueImage: (api) => {
      if (!histoire.meneurDeScene || faceABora || api.occupe()) return;
      const amiArrive = session.posAmi?.lieu === 'bateau' && session.posAmi.z < P.limiteBora;
      if (amiArrive || api.joueur.objet.position.z < P.limiteBora) affronter(api);
    },
    sortir: () => aller('port', { arrivee: 'bateau' }),
    textes: { aide: TH.aide, parler: TH.parler, suivant: TH.suivant, sortie: TH.sortieBateau },
    surDemarrer: async (api) => {
      if (partie.histoire.entree_bateau || !histoire.meneurDeScene) return;
      histoire.marquer('entree_bateau');
      enCinematique = true;
      await attendreAmi();
      await attendre(0.6);
      await jouerScene(api, hargeon, 'entreeBateau', histoire);
      enCinematique = false;
    },
  });
}

/** Le magasin d'équipement de Magnolia : l'armurier au comptoir, un soldat et un aventurier qui flânent. */
async function sceneEquipement(jeu) {
  retenir('equipement', {});
  const T = ville.textes;
  const scene = new THREE.Scene();
  const decor = construireMagasinEquipement(scene, { textures: await chargerTextures(adressesTextures) });
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: ville.magasinEquipement.titre,
    ombres: true,
    joueurs: joueurs(),
    pnj: ville.magasinEquipement.personnages,
    menu: menuPartie,
    surPnj: surPnjVille,
    sortir: () => aller('ville', { arrivee: 'equipement' }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortirEquipement },
  });
}

/** Natsu, Lucy et Happy sont là : ni une autre équipe (`equipe_active`, quêtes secondaires), ni l'un d'eux absent. */
const amisPresents = () => !partie.histoire.equipe_active && ville.appartement.habitants.every((id) => partie.equipe.includes(id));

/** Parties où la quête du mont Hakobe était déjà finie : Lucy dit une fois où elle habite, et on y va quand on veut. */
async function annoncerAppartement(api) {
  const h = partie.histoire;
  if (!h.mage_rentre || h.appartement_lucy || h.appartement_annonce || !amisPresents() || session.role === 'invite') return;
  await attendreAmi();
  await attendre(0.8);
  // On a déjà ouvert le menu, parlé à quelqu'un ou quitté la ville : ce sera pour la prochaine fois.
  if (session?.apiPromenade !== api || api.occupe()) return;
  await jouerScene(api, ville.appartement, 'annonce', { raconter: raconterPartage });
  avancerHistoire('appartement_annonce', true);
}

/**
 * L'appartement de Lucy. La première fois (drapeau « appartement_lucy ») : elle rentre, Natsu et Happy sont déjà à table.
 * À 2, l'hôte mène la scène et chacun la voit ; ensuite, on y revient librement.
 */
async function sceneAppartement(jeu) {
  retenir('appartement', {});
  const A = ville.appartement;
  const T = { ...ville.textes, ...A.textes };
  const P = PLAN_APPARTEMENT;
  const premiere = !partie.histoire.appartement_lucy && amisPresents();
  const scene = new THREE.Scene();
  const decor = construireAppartement(scene, { textures: await chargerTextures(adressesTextures), etiquettes: A.etiquettes, festin: premiere });
  const histoire = optionsHistoire();
  const j = joueurs();
  const place = (id) => P.places[id] ?? [...P.entree, 'haut'];
  // Un seul cadrage pour les trois, assez haut pour que la bulle ne cache personne.
  let plan = premiere ? { position: new THREE.Vector3(1.7, 5.6, 8.6), cible: new THREE.Vector3(1.7, -0.2, 0.6) } : null;
  let enCinematique = premiere;
  if (premiere) {
    j.decalage = [0, 0];
    session.personnagesFixes = true;
  }
  histoire.enregistrerEffets({
    // Dans le noir d'un fondu : tout le monde se retrouve au milieu de la pièce, libre de se promener.
    finArrivee: () => {
      plan = null;
      enCinematique = false;
      const api = session?.apiPromenade;
      if (!api) return;
      session.personnagesFixes = false;
      const [cx, cz] = P.milieu;
      const invite = session.role === 'invite';
      const [mx, cote] = invite ? [cx + 1.2, 1.1] : [cx, -1.1];
      api.placerJoueur(mx, cz, 'bas');
      j.suite.forEach((def, i) => api.placerCompagnon(i, mx + cote * (i + 1), cz + 0.3, 'bas'));
      recomposerPromenade();
    },
  });
  const [x, z, direction] = place(j.meneur.id);
  const dire = (lignes) => (api) => api.ouvrirDialogue(lignes);
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: A.titre,
    ombres: true,
    joueurs: j,
    pnj: [],
    menu: menuPartie,
    plan: () => plan,
    occupe: () => enCinematique,
    depart: premiere ? [x, z] : P.entree,
    direction: premiere ? direction : 'haut',
    interactifs: [
      { x: 4.1, z: 2.4, portee: 1.3, invite: T.carton, objet: decor.cartons[0], regard: 'droite', action: dire(A.details.cartons[0]) },
      { x: -4, z: 3.9, portee: 1.3, invite: T.carton, objet: decor.cartons[3], regard: 'gauche', action: dire(A.details.cartons[1]) },
      { x: P.bureau.x, z: P.bureau.z + 0.95, portee: 1.2, invite: T.roman, objet: decor.roman, regard: 'haut', action: dire(A.details.roman) },
      { x: P.cheminee.x, z: P.cheminee.z + 1.2, portee: 1.2, invite: T.cheminee, regard: 'haut', action: dire(A.details.cheminee) },
      { x: P.baignoire.x, z: P.baignoire.z + 1.2, portee: 1.3, invite: T.baignoire, objet: decor.bain, regard: 'haut', action: dire(A.details.baignoire) },
    ],
    sortir: () => aller('ville', { arrivee: 'appartement' }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortie },
    surDemarrer: async (api) => {
      if (!premiere) return;
      j.suite.forEach((def, i) => api.placerCompagnon(i, ...place(def.id), true));
      if (!histoire.meneurDeScene) return;
      await attendreAmi();
      await attendre(1);
      if (session?.apiPromenade !== api) return;
      await jouerScene(api, A, 'arrivee', histoire);
      histoire.marquer('appartement_lucy');
      const noir = fonduPartage(api, A.textes.apres, 1.8);
      await attendre(0.9);
      effetPartage('finArrivee');
      await noir;
    },
  });
}

/** Le magasin de magie : un vendeur de pins, une vendeuse de clés. */
async function sceneMagie(jeu) {
  retenir('magie', {});
  const TH = hargeon.textes;
  const scene = new THREE.Scene();
  const decor = construireMagasinMagie(scene, { textures: await chargerTextures(adressesTextures) });
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: TH.titreMagie,
    joueurs: joueurs(),
    pnj: hargeon.magasinMagie.vendeurs,
    menu: menuPartie,
    surPnj: (def, api) => {
      if (def.service !== 'boutique') return false;
      ouvrirBoutique(api, { titre: def.titre, accueil: def.accueil, articles: def.articles, arrivage: def.arrivage });
      return true;
    },
    sortir: () => aller('hargeon', { arrivee: 'magie' }),
    textes: { aide: TH.aide, parler: TH.parler, suivant: TH.suivant, sortie: TH.sortieMagie },
  });
}

function scenePort(jeu, { arrivee, recit }) {
  retenir('port', { arrivee, recit });
  const j = joueurs();
  return creerScenePort(jeu, {
    ...optionsHistoire(),
    joueurs: j,
    arrivee,
    recit,
    rodeurs: (defs) => optionsRodeurs('port', defs),
    coffreOuvert,
    ouvrirCoffre: (id) => hargeon.textes.coffreTrouve.replace('{objets}', ouvrirCoffre(id, hargeon.coffres[id])),
    allerVille: () => aller('hargeon', { arrivee: 'port' }),
    // Lucy est soignée AVANT de partir : l'autre joueur reçoit les mêmes données avec le changement de lieu
    // (sinon les deux navigateurs ne jouent plus le même combat, et le jeu se bloque au tour de Lucy).
    entrerBateau: () => aller('bateau', {}),
    cabane: { textes: peche.textes, entrer: () => aller('cabane', {}) },
  });
}

// ---------- « Let's Fishing » : la cabane de pêcheurs et la Cascade des poissons volants ----------

const missionPeche = missions.find((m) => m.id === peche.mission);
/** Où en est la quête : undefined, 'acceptee', 'indice' (le client a parlé), 'poissons' (ils sont pêchés) ou 'terminee'. */
const etapePeche = () => partie.histoire[peche.mission];
/** Il faut Happy : pour le client, pour passer la faille et pour attraper des poissons qui volent. */
const equipeDePeche = () => equipeConvient(missionPeche, partie.equipe);

/** La cabane de pêcheurs, au port de Hargeon : le client donne son indice, puis paie ; ensuite, on y mange à volonté. */
async function sceneCabane(jeu) {
  retenir('cabane', {});
  const T = peche.textes;
  const P = POINTS_CABANE;
  const scene = new THREE.Scene();
  const finie = () => estAccomplie(missionPeche, partie.guilde);
  const decor = construireCabane(scene, { textures: await chargerTextures(adressesTextures), rapporte: finie() });
  const histoire = optionsHistoire();
  histoire.enregistrerEffets({ trophee: () => decor.accrocher() });
  let enCours = false;
  return creerSceneInterieur(jeu, {
    scene,
    decor,
    titre: T.titreCabane,
    ombres: true,
    joueurs: joueurs(),
    pnj: [peche.client],
    menu: menuPartie,
    surPnj: (def, api) => {
      if (def.id !== peche.client.id) return false;
      if (enCours) return true;
      enCours = true;
      parlerAuPecheur(api).finally(() => (enCours = false));
      return true;
    },
    interactifs: [
      { ...P.cadre, portee: 1.3, invite: T.cadre, objet: decor.cadre, regard: 'haut', action: (api) => api.ouvrirDialogue([{ qui: T.cadreQui, texte: finie() ? T.cadrePlein : T.cadreVide }]) },
      { ...P.barque, portee: 1.2, invite: T.barque, objet: decor.barque, regard: 'bas', action: (api) => api.ouvrirDialogue([{ qui: T.barqueQui, texte: T.barqueTexte }]) },
    ],
    sortir: () => aller('port', { arrivee: { x: POINTS_PORT.cabane.x, z: POINTS_PORT.cabane.z + 0.6 } }),
    textes: { aide: T.aide, parler: T.parler, suivant: T.suivant, sortie: T.sortieCabane },
  });
}

async function parlerAuPecheur(api) {
  const etape = etapePeche();
  const jouer = (cle) => jouerScene(api, peche, cle, { raconter: raconterPartage, fondu: fonduPartage, effet: effetPartage });
  // La marmite reste ouverte à toute l'équipe (sans changer l'auberge où l'on se réveille après une défaite).
  if (estAccomplie(missionPeche, partie.guilde)) return reposerALAuberge(api, peche.client.nom, 0, peche.repas);
  if (!etape) return jouer(partie.histoire[missionPeche.si] ? 'annonce' : 'avantQuete');
  if (!equipeDePeche()) return jouer(etape === 'poissons' ? 'attenteHappy' : 'sansHappy');
  if (etape === 'acceptee') {
    await jouer('indice');
    return avancerHistoire(peche.mission, 'indice');
  }
  if (etape === 'indice') return jouer('rappel');
  await jouer('retour');
  rendreMission(peche.mission);
  avancerHistoire(peche.mission, 'terminee');
  await fonduPartage(api, peche.textes.fondu, 1.4);
  soignerTous(partie.equipe);
  const T = peche.textes;
  await raconterPartage(api, [
    { qui: T.recompenseQui, texte: T.recompense.replace('{joyaux}', formaterJoyaux(missionPeche.recompense)) },
    { qui: T.sortQui, texte: T.sort },
  ]);
}

/** Entre les trois rochers de la carte : le passage de la cascade, qu'on ne franchit qu'avec Happy. */
function passerLesRochers(api) {
  const T = peche.textes;
  if (!equipeDePeche()) return api.ouvrirDialogue(T.passageSansHappy.map((texte) => ({ qui: T.passageQui, texte })));
  return api.partir(() => aller('cascade', {}));
}

/** La Cascade des poissons volants : le combat se lance au bord du bassin. */
function sceneCascade(jeu, { arrivee, recit }) {
  retenir('cascade', { arrivee, recit });
  const T = peche.textes;
  const histoire = optionsHistoire();
  let enCours = false;
  return creerSceneSentier(jeu, {
    ...histoire,
    decor: 'cascade',
    lieu: peche,
    joueurs: joueurs(),
    arrivee,
    recit,
    rodeurs: (defs) => optionsRodeurs('cascade', defs),
    coffreOuvert,
    interactifs: (decor, P) => [
      {
        ...P.bassin,
        portee: 2.4,
        invite: T.bassin,
        regard: 'haut',
        action: async (api) => {
          if (etapePeche() !== 'indice') return api.ouvrirDialogue([{ qui: T.bassinQui, texte: T.bassinCalme }]);
          if (!equipeDePeche()) return api.ouvrirDialogue([{ qui: T.bassinQui, texte: T.bassinEquipe }]);
          if (enCours) return undefined;
          enCours = true;
          await jouerScene(api, peche, 'avantCombat', { raconter: raconterPartage });
          enCours = false;
          return preparerCombatHistoire('poissons_volants');
        },
      },
    ],
    sortir: () => {
      const [px, py] = monde.secrets.cascade.position;
      return aller('carte', { arrivee: { x: (px - monde.origine[0]) * monde.echelle, z: (py - monde.origine[1]) * monde.echelle + 1.8 } });
    },
  });
}

/** Le bois, avec les répliques de l'équipe en route. */
const boisActuel = () => ({ ...foret, scenes: { ...foret.scenes, ...foret.scenesEquipe[equipeActive()], ...(equipeActive() === LIBRE && SANS_ARRIVEE) } });

/** Une équipe composée librement découvre un lieu sans rien dire : ses répliques seraient celles d'absents. */
const SANS_ARRIVEE = { arrivee: [], arriveeFond: [] };

/** Une zone du bois : `zone` 'foret' (la lisière) ou 'foret_fond' ; `lieu` : ce qui lui est propre dans foret.json. */
function sceneBois(jeu, zone, lieu, { arrivee, recit }, o) {
  retenir(zone, { arrivee, recit });
  return creerSceneSentier(jeu, {
    ...optionsHistoire(),
    decor: zone,
    lieu: { ...lieu, rodeurs: avecGroupes(lieu.rodeurs, foret.groupes) },
    joueurs: joueurs(),
    arrivee,
    recit,
    rodeurs: (defs) => optionsRodeurs(zone, defs),
    coffreOuvert,
    ouvrirCoffre: (id) => foret.textes.coffreTrouve.replace('{objets}', ouvrirCoffre(id, lieu.coffres[id])),
    ...o,
  });
}

/** La lisière du bois de Magnolia : les bandits rôdent par trois. */
function sceneForet(jeu, params) {
  return sceneBois(jeu, 'foret', boisActuel(), params, {
    sortir: () => aller('carte', { arrivee: 'foret' }),
    passage: { invite: foret.textes.versFond, action: () => aller('foret_fond', {}) },
  });
}

/** Le fond du bois : des groupes plus nombreux, une lacryma, puis le camp de leur chef. */
function sceneFondForet(jeu, params) {
  const bois = boisActuel();
  return sceneBois(jeu, 'foret_fond', { ...bois, ...foret.fond, scenes: { ...bois.scenes, arrivee: bois.scenes.arriveeFond } }, params, {
    inviteSortie: foret.textes.versLisiere,
    interactifs: (decor, P) => [lacrymaDuLieu('foret_fond', decor, P, foret.textes)],
    sortir: () => aller('foret', { arrivee: { x: 0, z: -42 } }),
  });
}

/** « groupe » : le nom d'un groupe tiré au hasard, décrit une seule fois dans les données du lieu. */
const avecGroupes = (rodeurs, groupes) => rodeurs.map((r) => (r.groupe ? { ...r, groupe: groupes[r.groupe] } : r));

/**
 * Un lieu du mont Hakobe : `lieu` 'hakobe' (le bas), 'hauteurs' ou 'grotte' ; `o` : ce qui lui est propre.
 * Tant que Lucy est prisonnière, les groupes tirés au hasard y sont plus petits si le lieu a un `groupeSansLucy`.
 */
function sceneMontagne(jeu, lieu, { arrivee, recit }, o) {
  retenir(lieu, { arrivee, recit });
  const scenes = { ...hakobe.scenes, ...hakobe[lieu]?.scenes, ...(equipeActive() && SANS_ARRIVEE) };
  const donnees = { ...hakobe, ...(lieu !== 'hakobe' && hakobe[lieu]), scenes };
  const lucyPrisonniere = partie.histoire[hakobe.drapeauEnlevement] && !partie.histoire.colosse_2_vaincu;
  const petitGroupe = lucyPrisonniere && hakobe[lieu]?.groupeSansLucy;
  const rodeurs = (o.rodeurs ?? donnees.rodeurs).map((r) => (petitGroupe && r.groupe ? { ...r, groupe: petitGroupe } : r));
  return creerSceneSentier(jeu, {
    ...optionsHistoire(),
    decor: lieu,
    lieu: { ...donnees, rodeurs: avecGroupes(rodeurs, hakobe.groupes) },
    joueurs: joueurs(),
    arrivee,
    recit,
    coffreOuvert,
    ouvrirCoffre: (id) => hakobe.textes.coffreTrouve.replace('{objets}', ouvrirCoffre(id, donnees.coffres[id])),
    ...o,
    rodeurs: (defs) => optionsRodeurs(lieu, defs),
  });
}

/** Une lacryma : soigne l'équipe, et on reviendra dans ce lieu après une défaite. */
const lacrymaDuLieu = (lieu, decor, P, textes = hakobe.textes) => ({
  // On la touche par la droite, ou par la gauche si le sentier arrive de ce côté (`cote: -1`).
  x: P.lacryma.x + 1.1 * (P.lacryma.cote ?? 1),
  z: P.lacryma.z + 0.2,
  portee: 1.7,
  invite: textes.lacryma,
  objet: decor.lacryma,
  regard: P.lacryma.cote === -1 ? 'droite' : 'gauche',
  action: async (api) => {
    soignerTous(partie.equipe);
    avancerHistoire('point_controle', lieu);
    await fonduPartage(api, '', 0.6);
    api.ouvrirDialogue([{ qui: textes.lacrymaQui, texte: textes.lacrymaTexte }]);
  },
});

/** Le bas de la montagne : les bêtes rôdent, une lacryma au pied, le colosse devant le chemin de la corniche, libre une fois qu'il s'est enfui. */
function sceneHakobe(jeu, params) {
  const T = hakobe.textes;
  const libre = Boolean(partie.histoire[hakobe.drapeauEnlevement]);
  const enlevement = params.recit === 'enlevement' && creerEnlevement({ colosse: E.colosse_neige, captive: H.lucy, bout: PLANS_HAKOBE.hakobe.points.corniche, second: session.role === 'invite' });
  return sceneMontagne(jeu, 'hakobe', params, {
    ...(enlevement && { pnj: enlevement.pnj, effetsRecit: enlevement.effets, plan: enlevement.plan }),
    ...(libre && { passage: { invite: T.corniche, action: () => aller('hauteurs', {}) } }),
    interactifs: (decor, P) => [
      lacrymaDuLieu('hakobe', decor, P),
      ...(libre
        ? []
        : [{
            x: P.corniche.x,
            z: P.corniche.z + 1.6,
            portee: 2.2,
            invite: T.corniche,
            regard: 'haut',
            action: (api) => api.ouvrirDialogue(T.cornicheFermee.map((texte) => ({ qui: T.cornicheQui, texte }))),
          }]),
    ],
    sortir: () => aller('carte', { arrivee: 'hakobe' }),
  });
}

/** Les hauteurs : encore le blizzard, et l'entrée de la grotte. */
function sceneHauteurs(jeu, params) {
  const T = hakobe.textes;
  return sceneMontagne(jeu, 'hauteurs', params, {
    inviteSortie: T.redescendre,
    // On entre en avançant sous la voûte, comme pour les autres passages.
    passage: { invite: T.entrerGrotte, action: () => aller('grotte', {}) },
    sortir: () => aller('hakobe', { arrivee: { x: 0, z: -48 } }),
  });
}

/** Un PNJ devient blanc, disparaît, et un autre apparaît à sa place dans la même lumière. */
async function metamorphose(api, avant, apres) {
  const [a, b] = [avant, apres].map((id) => api.pnjParId(id)?.sprite);
  if (!a || !b) return;
  const eclairer = (sprite, de, vers, duree) =>
    new Promise((fini) => {
      const debut = performance.now();
      const pas = () => {
        const t = Math.min(1, (performance.now() - debut) / (duree * 1000));
        sprite.eclat = de + (vers - de) * t;
        if (t < 1) requestAnimationFrame(pas);
        else fini();
      };
      pas();
    });
  await eclairer(a, 0, 2.5, 1.3);
  api.cacherPnj(avant);
  api.cacherPnj(apres, false);
  await eclairer(b, 2.5, 0, 1.3);
}

/**
 * La grotte. Au fond, Lucy est enfermée derrière un mur de glace :
 *  1. Balkan fait tomber une clé d'or, qu'elle ramasse (drapeau « lucy_retrouvee ») : elle apparaît dans l'onglet Équipement ;
 *  2. on revient la voir : son combat avec l'esprit (elle prend la clé elle-même si on a oublié de l'équiper) ;
 *  3. Natsu brise le mur (murBrise.js, « colosse_2_vaincu ») : le colosse attend toute l'équipe.
 */
function sceneGrotte(jeu, params) {
  const T = hakobe.textes;
  const h = partie.histoire;
  const libre = Boolean(h.colosse_2_vaincu);
  const finDuSort = params.recit === 'malediction';
  // Le combat de Lucy vient d'être gagné : Natsu brise la glace sous nos yeux.
  const sceneMur = params.recit === 'arriveeNatsu' && creerSceneMur({ D: hakobe.grotte.sceneMur, heros: H, aTerre: E.colosse_blesse, debout: E.colosse_furieux, equipe: () => session.joueurs });
  const histoire = optionsHistoire();
  let enCours = false;
  const D = hakobe.grotte.sceneCle;
  const sceneCle = creerSceneCle({
    D,
    api: () => session.apiPromenade,
    balkan: 'colosse_blesse',
    prisonniere: 'lucy',
    // Chacun pose les siens ; ceux de l'ami suivent par le réseau.
    placerEquipe: (api) => {
      const { meneur, suite } = session.joueurs;
      [meneur, ...suite].forEach((d, i) => {
        const place = D.equipe[partie.equipe.indexOf(d.id)];
        if (!place) return;
        if (i === 0) api.placerJoueur(...place);
        else api.placerCompagnon(i - 1, ...place, true);
      });
    },
  });
  // Après la scène, les compagnons nous suivent de nouveau.
  const finCle = () => {
    sceneCle.effets.finCle();
    const api = session.apiPromenade;
    session.joueurs.suite.forEach((_, i) => {
      const p = api?.positionPersonnage(i + 1);
      if (p) api.placerCompagnon(i, p.x, p.z);
    });
  };
  // Avant le combat, Balkan n'est pas encore revenu.
  const miseEnPlaceCombat = () => {
    sceneCle.effets.miseEnPlace();
    session.apiPromenade?.cacherPnj('colosse_blesse');
  };
  const approcher = async (api) => {
    // À 2, c'est l'hôte qui mène la scène : l'invité lui demande de la lancer.
    if (!histoire.meneurDeScene) return void envoyerRecit('effet', { nom: 'mur' });
    if (enCours) return;
    enCours = true;
    const suite = { raconter: raconterPartage, fondu: fonduPartage, effet: effetPartage };
    if (!partie.histoire.lucy_retrouvee) {
      await jouerScene(api, hakobe, 'retrouvailles', suite);
      trouverCle(hakobe.cle.objet, hakobe.cle.drapeau);
    } else {
      await jouerScene(api, hakobe, 'colosse_2', suite);
      await preparerCombatHistoire('colosse_2');
    }
    enCours = false;
  };
  return sceneMontagne(jeu, 'grotte', params, {
    inviteSortie: T.redescendre,
    optionsDecor: { mur: !libre || Boolean(sceneMur) },
    plan: sceneMur ? sceneMur.plan : sceneCle.plan,
    effets: { ...sceneCle.effets, finCle, miseEnPlaceCombat, mur: () => histoire.meneurDeScene && session.api && approcher(session.api) },
    rodeurs: [...hakobe.grotte.rodeurs, ...(libre && !h.colosse_vaincu ? [hakobe.grotte.boss] : [])],
    pnj: [
      ...(libre
        ? []
        : [
            { ...H.lucy, position: D.prisonniere.slice(0, 2), direction: 'droite', fixe: true, portee: 0, dialogue: ['…'] },
            { ...E.colosse_blesse, position: D.balkan.slice(0, 2), direction: 'gauche', fixe: true, portee: 0, dialogue: ['…'], cache: Boolean(h.lucy_retrouvee) },
          ]),
      // Balkan, vaincu, à genoux ; puis Macao à sa place, sonné (« metamorphose »).
      ...(finDuSort
        ? [E.colosse_furieux, { ...H.mauvefeu, cache: true }].map((d) => ({ ...d, position: [1.3, -30.2], pose: 'affaibli', fixe: true, portee: 0, dialogue: ['…'] }))
        : []),
      ...(sceneMur ? sceneMur.pnj : []),
    ],
    interactifs: (decor, P) => [
      lacrymaDuLieu('grotte', decor, P),
      ...(libre ? [] : [{ x: 0, z: P.mur + 1.2, portee: 2.6, invite: T.mur, regard: 'haut', action: approcher }]),
    ],
    effetsRecit: { ...(sceneMur && sceneMur.effets), metamorphose: (api) => metamorphose(api, 'colosse_furieux', 'mauvefeu') },
    // Macao est dans l'équipe : il nous suit, et on redescend à pied jusqu'à la guilde, où Roméo l'attend.
    apresRecit: (api, recit) => {
      if (recit !== 'malediction' || !histoire.meneurDeScene) return;
      rejoindreEquipe('mauvefeu');
      sauvegarder();
      api.partir(() => aller('grotte', { arrivee: FIN_DU_SORT.arrivee }));
    },
    sortir: () => aller('hauteurs', { arrivee: { x: 0, z: -32 } }),
  });
}

/** Le texte de l'écran de fin d'un combat de l'histoire (une défaite applique le game over chez l'hôte). */
function texteFinHistoire(issue, combat) {
  if (issue === 'victoire' && residence.combats[combat]) return residence.textes[RESIDENCE_COMBATS[combat].texte];
  if (issue !== 'victoire') return gameOver(combat === 'colosse_2' ? hakobe.textes.defaiteColosse2 : undefined);
  if (combat === 'bateau') return null;
  if (peche.combats[combat]) return peche.textes.victoire;
  if (hakobe.combats[combat]) return hakobe.textes[{ colosse_2: 'victoireColosse2', colosse_3: 'victoireColosse3' }[combat] ?? 'victoireColosse'];
  if (combat !== 'chef_bandits') return hargeon.textes.victoireFinale;
  const mission = missions.find((m) => m.id === foret.mission);
  return foret.textes.missionAccomplie.replace('{joyaux}', formaterJoyaux(mission.recompense));
}

/** Les textes, scènes et combats d'un combat de l'histoire : ceux du bois ou ceux de Hargeon. */
const universDuCombat = (combat) => [boisActuel(), hakobe, peche, residence].find((l) => l.combats[combat]) ?? hargeon;

/**
 * Combats de l'histoire (on ne peut pas fuir) : sur le pont du bateau (Lucy et Happy, Natsu est
 * malade, hors combat), puis sur la place de Hargeon (toute l'équipe contre Bora furieux).
 */
async function sceneHistoire(jeu, { combat, graine, ennemis }) {
  retenir('histoire', { combat, graine, ennemis });
  const C = universDuCombat(combat).combats[combat];
  const T = guilde.textes;
  const TH = hargeon.textes;
  const ids = herosDuCombat(combat);
  const herosCombat = equipeDeCombat(ids);
  const ennemisCombat = (ennemis ?? C.ennemis).map((id) => E[id]);
  // Natsu rejoint le combat contre le comte, frais et dispos, avec la première Virgo.
  const arrivant = C.arrivee && equipeDeCombat([C.arrivee.heros])[0];
  const renforts = { ...espritsDeCombat(), ...(C.arrivee && { [C.arrivee.avec]: E[C.arrivee.avec] }) };
  let issueFinale = null;
  return creerSceneCombat(jeu, {
    heros: herosCombat,
    ennemis: ennemisCombat,
    graine,
    feuilles: await feuillesCombat([...herosCombat, ...(arrivant ? [arrivant] : [])], ennemisCombat, renforts),
    actions,
    renforts,
    ...(arrivant && { arrivee: { avec: C.arrivee.avec, heros: arrivant } }),
    objets: objetsDeCombat,
    intro: universDuCombat(combat).textes[C.intro],
    textes: { ...textesCombat(T, T.continuer ?? 'Continuer'), fuir: undefined },
    sansRecommencer: true,
    construireDecor: { pont: construireDecorPontBateau, port: construireDecorPortNuit, clairiere: construireDecorClairiere, neige: construireDecorNeige, grotte: construireDecorGrotte, cascade: construireDecorCascade, bibliotheque: construireDecorBibliotheque, souterrain: construireDecorSouterrain }[C.decor],
    meteo: (C.meteoDe ? universDuCombat(combat)[C.meteoDe] : universDuCombat(combat)).meteo,
    ...optionsDuo(() => aller('histoire', { combat, graine: Date.now(), ennemis })),
    surFin: finComplete((issue, etatCombat) => {
      issueFinale = issue;
      const bilan = finDeCombat(etatCombat, ennemisCombat);
      // L'invité lit le même texte de fin ; seul l'hôte change la partie.
      if (session.role === 'invite') return { texte: texteFinHistoire(issue, combat), bilan };
      if (issue === 'victoire' && combat === 'chef_bandits') {
        // Le chef des bandits est vaincu : la mission est payée tout de suite.
        const mission = missions.find((m) => m.id === foret.mission);
        partie.guilde = terminerMission(partie.guilde, mission);
        avancerHistoire(foret.drapeauChef, true);
        // La quête est finie : après une défaite, on se réveille de nouveau à l'auberge.
        avancerHistoire('point_controle', null);
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      if (issue === 'victoire' && peche.combats[combat]) {
        avancerHistoire(peche.mission, 'poissons');
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      if (issue === 'victoire' && residence.combats[combat]) {
        avancerHistoire(residence.drapeaux[RESIDENCE_COMBATS[combat].drapeau], true);
        // L'équipe reprend son souffle après chaque combat de la quête ; le comte vaincu, on se réveille de nouveau à l'auberge.
        soignerTous(missionDuComte.avec);
        if (combat === 'comte_ebar') avancerHistoire('point_controle', null);
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      if (issue === 'victoire' && combat === 'colosse_1') {
        // Le colosse s'enfuit par la corniche avec Lucy : elle quitte l'équipe jusqu'à ce qu'on la retrouve.
        avancerHistoire(hakobe.drapeauEnlevement, true);
        quitterEquipe('lucy');
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      if (issue === 'victoire' && combat === 'colosse_2') {
        // Natsu et Happy brisent la glace : Lucy revient dans l'équipe, tout le monde est soigné.
        avancerHistoire('colosse_2_vaincu', true);
        rejoindreEquipe('lucy');
        soignerTous(['natsu', 'happy', 'lucy']);
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      if (issue === 'victoire' && combat === 'colosse_3') {
        avancerHistoire('colosse_vaincu', true);
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      if (issue === 'victoire' && combat === 'bateau') {
        // Le bateau est détruit, Bora s'enfuit ; Natsu se remet, Lucy fait équipe avec eux
        // (à trois, l'expérience se partage en trois). Les gens du port soignent tout le monde.
        avancerHistoire(hargeon.mission, 'ruines');
        rejoindreEquipe('lucy');
        soignerTous(['natsu', 'happy', 'lucy']);
      } else if (issue === 'victoire') {
        // Bora est vaincu. La mission sera rendue à Maître Makarov, à la guilde (Lucy y entre).
        avancerHistoire(hargeon.mission, 'terminee');
        sauvegarder();
        return { texte: texteFinHistoire(issue, combat), bilan };
      }
      const texte = texteFinHistoire(issue, combat);
      sauvegarder();
      return { texte, bilan };
    }, {
      soignes: ['bateau', 'colosse_2', ...Object.keys(residence.combats)].includes(combat),
      recompense: combat === 'chef_bandits' ? missions.find((m) => m.id === foret.mission).recompense : 0,
    }),
    retourHub: () => {
      // Game over : on se réveille à la dernière auberge (Bora attend toujours au port).
      if (issueFinale !== 'victoire') return allerAuberge();
      if (combat === 'chef_bandits') return aller('foret_fond', { arrivee: { x: 0, z: -38 }, recit: 'finBandits' });
      if (peche.combats[combat]) return aller('cascade', { arrivee: { x: 0, z: 0 }, recit: 'capture' });
      if (residence.combats[combat]) return aller(combat === 'freres_vanish' ? 'souterrain' : 'bibliotheque', { recit: RESIDENCE_COMBATS[combat].recit });
      if (combat === 'colosse_1') return aller('hakobe', { arrivee: { x: 0, z: -43 }, recit: 'enlevement' });
      if (combat === 'colosse_2') return aller('grotte', { arrivee: { x: 0, z: -19 }, recit: 'arriveeNatsu' });
      if (combat === 'colosse_3') return aller('grotte', FIN_DU_SORT);
      if (combat === 'bateau') return aller('naufrage');
      return aller('defaiteBora');
    },
  });
}

/** Temps laissé à l'ami pour finir la cinématique (ms) : s'il a caché la page, son jeu est en pause. */
const ATTENTE_CINEMATIQUE = 40000;

/**
 * La fin d'une cinématique (surFin de creerCinematique), puis `continuer`.
 * À 2, chacun la regarde chez lui ; l'hôte emmène tout le monde plus loin quand les deux ont fini (ou passé).
 */
function finCinematique(continuer) {
  const { reseau, role, numero } = session;
  return (attendre) => {
    if (!reseau) return continuer();
    attendre();
    if (role === 'invite') return reseau.envoyer('cinematiqueFinie', numero);
    let parti = false;
    const partir = () => {
      if (parti || session?.numero !== numero) return;
      parti = true;
      arreter();
      clearTimeout(minuteur);
      continuer();
    };
    const arreter = reseau.surEtat((e) => !e.connecte && partir());
    const minuteur = setTimeout(partir, ATTENTE_CINEMATIQUE);
    if (!reseau.connecte) return partir();
    reseau.attendre('cinematiqueFinie', (n) => n === numero).then(partir);
  };
}

/**
 * La fin du bateau de Bora : une cinématique, puis le ponton avec l'épave au fond. La partie est déjà
 * sauvegardée (victoire) : fermer la page pendant la cinématique ne perd rien.
 */
async function sceneNaufrage(jeu) {
  retenir('naufrage', {});
  const surFin = finCinematique(() => aller('port', { arrivee: { x: 0, z: -46 }, recit: 'apresBateau' }));
  return creerSceneNaufrage(jeu, {
    hargeon,
    feuilles: await feuillesCombat([H.natsu, H.happy, H.lucy], [E.bora]),
    esprit: actions.aquarius.invocation,
    surFin,
  });
}

/** Bora furieux est vaincu : il s'écroule sur la jetée et disparaît dans ses flammes, puis l'équipe parle sur le port. Déjà sauvegardé aussi. */
async function sceneDefaiteBora(jeu) {
  retenir('defaiteBora', {});
  const surFin = finCinematique(() => aller('port', { arrivee: { x: 0, z: -54 }, recit: 'fin' }));
  return creerSceneDefaiteBora(jeu, { hargeon, feuilles: await feuillesCombat([H.natsu, H.happy, H.lucy], [E.bora_furieux]), surFin });
}

/**
 * Jeu à 2 : qui joue qui ? Avant les combats de l'histoire (Lucy arrive, Natsu revient…), chacun prend ou donne
 * les personnages d'un clic, même ceux de l'autre. L'hôte décide (l'invité lui demande) et lance le combat.
 * Le choix est gardé pour les combats suivants.
 * Renvoie une promesse : vrai si c'est à ce navigateur de lancer le combat (solo ou hôte).
 */
function choisirRoles(ids, combat) {
  if (session.mode !== 'duo') return Promise.resolve(true);
  if (session.choixRoles) return session.choixRoles;
  const TH = hargeon.textes;
  const { reseau, role } = session;
  const hote = role === 'hote';
  // Tous ont un joueur dès l'ouverture, sans toucher à ce qui est déjà choisi (`equipe: ids`) : on peut lancer le combat aussitôt.
  if (hote) session.choix = { ...session.choix, combat: normaliserRoles({ ...session.choix, equipe: ids }, ids).combat };
  session.choixRoles = new Promise((resoudre) => {
    let fenetre = null;
    const finir = (lancer) => {
      fenetre.fermer();
      arreter();
      session.choixRoles = session.fermerRoles = session.annoncerRoles = null;
      if (hote && session.id) enregistrerPartie(session.id, { roles: { ...session.choix } });
      resoudre(lancer);
    };
    const attribuer = (d) => {
      if (!hote) return reseau.envoyer('roles', { attribuer: d });
      session.choix = attribuerHeros(session.choix, partie.equipe, d.id, d.role);
      reseau.envoyer('roles', { choix: session.choix });
      fenetre.rafraichir();
    };
    fenetre = creerChoixHeros({
      titre: TH.choixTitre,
      texte: combat === 'colosse_2' ? hakobe.textes.choixSeule : null,
      joueurs: () => etatJoueurs(ids, attribuer),
      role,
      attente: TH.choixAttente,
      commencer: {
        texte: TH.choixCommencer,
        action: () => {
          reseau.envoyer('roles', { fermer: true, choix: session.choix });
          finir(true);
        },
      },
    });
    const arreter = reseau.sur('roles', (d) => {
      if (hote) return d.attribuer && attribuer(d.attribuer);
      if (d.choix) {
        session.choix = d.choix;
        fenetre.rafraichir();
      }
      if (d.fermer) finir(false);
    });
    session.jeu.ui.append(fenetre.element);
    session.fermerRoles = () => finir(false);
    session.annoncerRoles = () => reseau.envoyer('roles', { ouvrir: true, ids, combat, ...(hote && { choix: session.choix }) });
    session.annoncerRoles();
  });
  return session.choixRoles;
}

/** Héros de chaque combat de l'histoire (au bateau, Natsu est malade : hors combat). */
const HEROS_COMBAT_HISTOIRE = { colosse_2: ['lucy'], bateau: ['happy', 'lucy'], ruines: ['natsu', 'happy', 'lucy'] };
/** Les autres combats (chef des bandits…) se font avec toute l'équipe. */
const herosDuCombat = (combat) => HEROS_COMBAT_HISTOIRE[combat] ?? residence.combats[combat]?.heros ?? [...partie.equipe];
/** Ceux qui auront besoin d'un joueur dans ce combat : ses héros, et celui qui les rejoint en route. */
const herosAChoisir = (combat) => [...herosDuCombat(combat), ...[residence.combats[combat]?.arrivee?.heros ?? []].flat()];

/**
 * Avant un combat de l'histoire : « Qui joue qui ? » (à 2), puis l'hôte lance le combat,
 * quel que soit le joueur qui a parlé au bateau ou à Bora.
 */
function preparerCombatHistoire(combat, ennemis) {
  // Le choix est déjà ouvert (l'autre joueur l'a lancé) : celui qui l'a ouvert lancera le combat.
  if (session.choixRoles) return session.choixRoles;
  return choisirRoles(herosAChoisir(combat), combat).then((lancer) => lancer && lancerCombatHistoire(combat, ennemis));
}

function lancerCombatHistoire(combat, ennemis) {
  // Lucy est soignée AVANT de partir : l'autre joueur reçoit les mêmes données avec le changement de lieu
  // (sinon les deux navigateurs ne jouent plus le même combat, et le jeu se bloque au tour de Lucy).
  if (combat === 'bateau') preparerLucy();
  if (combat === 'colosse_2') {
    garantirCle('lucy', hakobe.cle.objet);
    preparerLucy();
    // Perdu : Natsu et Happy reviennent à l'entrée de la grotte, même sans avoir touché la lacryma.
    avancerHistoire('point_controle', 'grotte');
  }
  // Chez le comte : perdu, on se réveille près de la lacryma du manoir, même sans l'avoir touchée.
  if (['freres_vanish', 'comte_ebar'].includes(combat)) {
    soignerTous(missionDuComte.avec);
    avancerHistoire('point_controle', 'residence');
  }
  return aller('histoire', { combat, graine: Date.now(), ennemis });
}

/** Jeu à 2 : quand l'autre ouvre le choix des personnages, on l'ouvre aussi (l'hôte lancera le combat). */
function ecouterChoixRoles(reseau) {
  reseau.sur('roles', (d) => {
    if (!d.ouvrir || !session) return;
    if (d.choix && session.role === 'invite') session.choix = d.choix;
    const enCours = session.choixRoles;
    const choix = choisirRoles(d.ids, d.combat);
    if (!enCours && d.combat) choix.then((lancer) => lancer && lancerCombatHistoire(d.combat));
  });
}

/** Options de combat pour le jeu à 2 (rien en solo). */
function optionsDuo(recommencer) {
  if (session.mode !== 'duo') return {};
  session.avantCombat = exporterDonnees();
  return {
    // Chaque personnage est joué par celui qui l'a pris au choix « Qui joue qui ? » ; sinon chacun
    // joue son héros, et l'hôte joue les autres (Lucy, si personne ne l'a prise).
    controle: (u) => {
      // Un esprit invoqué sur le terrain est joué par le joueur de celui qui l'a invoqué.
      return joueurDuHeros(session.choix, u.invocateur ?? u.modele) === session.role ? 'local' : 'distant';
    },
    envoyerChoix: (choix, etat) => session.reseau.envoyer('choix', { numero: session.numero, tour: etat.tour, choix }),
    choixDistant: (acteur, etat) => attendreChoixDistant(etat.tour),
    recommencer,
  };
}

/**
 * Attend le choix de l'ami pour ce tour. S'il se déconnecte (ou l'est déjà), on joue à sa place :
 * l'hôte choisit pour lui (renvoie null).
 */
function attendreChoixDistant(tour) {
  const { reseau, numero } = session;
  const seul = () => session?.role === 'hote' && (!reseau.connecte || session.amiAttend);
  return new Promise((resoudre) => {
    let fini = false;
    const finir = (v) => {
      if (fini) return;
      fini = true;
      arreter();
      resoudre(v);
    };
    const arreter = reseau.surEtat((e) => !e.connecte && session?.role === 'hote' && finir(null));
    if (seul()) return finir(null);
    reseau.attendre('choix', (d) => d.numero === numero && d.tour === tour).then((d) => finir(d.choix));
  });
}
