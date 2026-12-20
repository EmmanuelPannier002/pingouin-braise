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
import guilde from '../../../content/fairy/guilde.json';
import { creerBoutique, creerMenu } from '../../engine/menu.js';
import {
  actionsAuNiveau,
  avancementXp,
  creerEtatHeros,
  definitionCombat,
  NIVEAU_MAX,
  soignerHeros,
  statsAuNiveau,
  terminerCombat,
  xpDesEnnemis,
} from '../../progression/progression.js';
import { acheter, objetUtile, quantite, retirerObjet, utiliserObjetHorsCombat } from '../../progression/inventaire.js';
import { creerEtatGuilde, formaterJoyaux } from './missions.js';
import { feuilleExploration } from './sprites.js';

const H = Object.fromEntries(heros.map((d) => [d.id, d]));
const O = Object.fromEntries(objets.map((d) => [d.id, d]));
const portraitsFichiers = import.meta.glob('../../../assets/portraits/fairy/*.png', { eager: true, query: '?url', import: 'default' });
const PORTRAITS = Object.fromEntries(Object.entries(portraitsFichiers).map(([c, url]) => [c.split('/').pop().replace('.png', ''), url]));

/** Ce qu'on a au début de l'aventure. */
const DEPART = { joyaux: 1000, objets: { potion: 3, ether: 1 } };

/** Données d'une nouvelle partie (ce qui est sauvegardé). */
export function nouvellesDonnees() {
  return {
    guilde: { ...creerEtatGuilde(), joyaux: DEPART.joyaux },
    heros: Object.fromEntries(heros.map((d) => [d.id, creerEtatHeros(d)])),
    objets: { ...DEPART.objets },
  };
}

export const partie = nouvellesDonnees();

/** Charge une sauvegarde (les héros ajoutés depuis au contenu partent du niveau de départ). */
export function chargerDonnees(d) {
  const neuves = nouvellesDonnees();
  partie.guilde = { ...neuves.guilde, ...d.guilde };
  partie.heros = { ...neuves.heros, ...d.heros };
  partie.objets = { ...d.objets };
}

export function exporterDonnees() {
  return JSON.parse(JSON.stringify({ guilde: partie.guilde, heros: partie.heros, objets: partie.objets }));
}

/**
 * Actions qui changent la partie hors combat (acheter, utiliser un objet, se reposer).
 * `surAction` est réglé par la session : l'hôte sauvegarde et prévient l'autre joueur,
 * l'invité envoie l'action à l'hôte (qui la rejoue chez lui, puis renvoie la partie à jour).
 */
let surAction = null;
export function reglerSurAction(fn) {
  surAction = fn;
}

function faire(action) {
  const r = appliquerAction(action);
  surAction?.(action);
  return r;
}

export function appliquerAction(action) {
  if (action.type === 'acheter') {
    const r = acheter(partie.objets, partie.guilde.joyaux, O[action.objet]);
    if (!r.ok) return { ok: false, texte: r.raison === 'plein' ? 'Ton sac est plein.' : "Tu n'as pas assez de joyaux." };
    partie.objets = r.inventaire;
    partie.guilde = { ...partie.guilde, joyaux: r.joyaux };
    return { ok: true, texte: `Merci ! Tu as acheté : ${O[action.objet].nom}.` };
  }
  if (action.type === 'utiliser') {
    const { objet: idObjet, heros: idHeros } = action;
    const objet = O[idObjet];
    if (!objetUtile(objet, H[idHeros], partie.heros[idHeros]) || !partie.objets[idObjet]) {
      return { ok: false, texte: `${H[idHeros].nom} n'en a pas besoin.` };
    }
    const r = utiliserObjetHorsCombat(objet, H[idHeros], partie.heros[idHeros]);
    partie.heros[idHeros] = r.etat;
    partie.objets = retirerObjet(partie.objets, idObjet);
    const gains = [r.pv && `+${r.pv} PV`, r.pm && `+${r.pm} PM`].filter(Boolean).join(', ');
    return { ok: true, texte: `${objet.nom} : ${H[idHeros].nom} récupère ${gains}.` };
  }
  if (action.type === 'reposer') {
    const { prix, textes } = action;
    const tousEnForme = guilde.equipe.every((id) => {
      const e = partie.heros[id];
      const s = statsAuNiveau(H[id], e.niveau);
      return e.pv >= s.pv && e.pm >= s.pm;
    });
    if (tousEnForme) return { ok: false, texte: textes.enForme };
    if (partie.guilde.joyaux < prix) return { ok: false, texte: textes.pasAssez.replace('{prix}', formaterJoyaux(prix)) };
    partie.guilde = { ...partie.guilde, joyaux: partie.guilde.joyaux - prix };
    for (const id of guilde.equipe) partie.heros[id] = soignerHeros(H[id], partie.heros[id]);
    return { ok: true, texte: textes.repose.replace('{prix}', formaterJoyaux(prix)) };
  }
  throw new Error(`Action inconnue : ${action.type}`);
}

/** Les héros de l'équipe, prêts pour un combat (niveau, stats, PV actuels). */
export function equipeDeCombat() {
  return guilde.equipe.map((id) => definitionCombat(H[id], partie.heros[id]));
}

/**
 * Fin d'un combat : expérience pour ceux qui y étaient, PV/PM gardés.
 * Renvoie le bilan pour l'écran de fin (avec noms et barres d'XP).
 */
export function finDeCombat(etatCombat, ennemis) {
  const victoire = etatCombat.issue === 'victoire';
  const { etats, bilan } = terminerCombat({
    defs: H,
    etats: partie.heros,
    unites: etatCombat.unites,
    xp: victoire ? xpDesEnnemis(ennemis) : 0,
  });
  partie.heros = etats;
  return bilan.map((b) => {
    const e = partie.heros[b.id];
    return {
      ...b,
      nom: H[b.id].nom,
      niveau: e.niveau,
      part: avancementXp(e).part,
      montees: b.montees.map((m) => ({ ...m, nouvellesActions: m.nouvellesActions.map((a) => actions[a].nom) })),
    };
  });
}

/** Commande « Objets » en combat : le sac, et retirer un objet utilisé. */
export const objetsDeCombat = {
  liste: () => objets.map((o) => ({ ...o, quantite: quantite(partie.objets, o.id) })),
  utiliser: (id) => (partie.objets = retirerObjet(partie.objets, id)),
};

// ---------- Portraits ----------
const portraitsProvisoires = {};
/** Prépare un portrait pour chaque héros sans image : la tête de son sprite d'exploration. */
export async function preparerPortraits() {
  await Promise.all(
    guilde.equipe
      .filter((id) => !PORTRAITS[id] && !portraitsProvisoires[id])
      .map(async (id) => {
        const feuille = await feuilleExploration(H[id]);
        // Case « bas », image 0 : on cadre le haut du personnage (partie non transparente).
        const caseImg = document.createElement('canvas');
        caseImg.width = caseImg.height = 64;
        const c0 = caseImg.getContext('2d');
        c0.drawImage(feuille, 0, 0, 64, 64, 0, 0, 64, 64);
        const alpha = c0.getImageData(0, 0, 64, 64).data;
        let x1 = 64, y1 = 64, x2 = 0;
        for (let i = 3; i < alpha.length; i += 4) {
          if (alpha[i] < 128) continue;
          const p = (i - 3) / 4;
          x1 = Math.min(x1, p % 64);
          x2 = Math.max(x2, p % 64);
          y1 = Math.min(y1, Math.floor(p / 64));
        }
        const taille = Math.max(16, Math.min(40, x2 - x1 + 4));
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
  const stats = statsAuNiveau(def, e.niveau);
  const av = avancementXp(e);
  const connues = actionsAuNiveau(def, e.niveau).filter((a) => a !== 'defense');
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
    resistances: def.resistances ?? {},
    techniques: [
      ...connues.map((a) => ({ nom: actions[a].nom, description: actions[a].description, acquise: true })),
      ...futures.map((c) => ({ nom: actions[c.action].nom, description: actions[c.action].description, niveau: c.niveau, acquise: false })),
    ],
  };
}

/** Menu du joueur (équipe, objets), pour l'exploration. */
export const menuPartie = {
  texte: '☰ Menu',
  ouvrir: (fermer) =>
    creerMenu(
      {
        equipe: () => guilde.equipe.map(ficheHeros),
        objets: objetsDeCombat.liste,
        joyaux: () => partie.guilde.joyaux,
        utiliserObjet: (idObjet, idHeros) => faire({ type: 'utiliser', objet: idObjet, heros: idHeros }),
      },
      fermer,
    ),
};

/** Boutique d'objets (un PNJ marchand). */
export function ouvrirBoutique(api, { titre, accueil }) {
  api.ouvrirFenetre((fermer) =>
    creerBoutique(
      {
        titre,
        accueil,
        articles: () => objets.map((o) => ({ ...o, possede: quantite(partie.objets, o.id) })),
        joyaux: () => partie.guilde.joyaux,
        acheter: (id) => faire({ type: 'acheter', objet: id }),
      },
      fermer,
    ),
  );
}

/** Se reposer (auberge) : soigne toute l'équipe contre quelques joyaux. Renvoie le texte à dire. */
export function seReposer(prix, textes) {
  return faire({ type: 'reposer', prix, textes }).texte;
}
