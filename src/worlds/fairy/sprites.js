/**
 * Feuilles de sprites du monde Fairy Tail : les vraies (assets/sprites/fairy/<id>_<type>.png)
 * quand elles existent, sinon les sprites provisoires dessinés en code.
 *
 * Un personnage peut emprunter la feuille d'un autre (`"sprite": "lucy"`) et la recolorer
 * (`"teinte": { "rotation": 120, "saturation": 0.8, "luminosite": 1.1 }`) : c'est ainsi
 * qu'on peut faire des variantes.
 *
 * `"finesse": 2` : ses feuilles sont deux fois plus détaillées (cases de 128 px pour la taille normale) ; il garde la
 * même taille à l'écran. La finesse voyage avec l'image (`image.finesse`).
 *
 * Sens des feuilles de combat : celles des ennemis regardent à DROITE, toutes les autres à GAUCHE, comme à l'écran
 * (voir `regardeADroite`). Le jeu ne retourne une feuille que pour un personnage qui change de camp.
 *
 * Les habitants de la ville ont leurs propres designs, dessinés en code à partir d'une
 * `"apparence"` (voir src/engine/habitants.js).
 */
import { FEUILLE_COMBAT, FEUILLE_EXPLORATION, TAILLES_CASE } from '../../engine/formatSprites.js';
import { chargerImage, miroirCases, recolorer } from '../../engine/feuilles.js';
import actions from '../../../content/fairy/actions.json';
import ennemis from '../../../content/fairy/ennemis.json';
import esprits from '../../../content/fairy/esprits.json';
import heros from '../../../content/fairy/heros.json';
import { feuilleCombatBete, feuilleExplorationBete } from '../../engine/betes.js';
import { feuilleHabitant } from '../../engine/habitants.js';
import { feuilleCombatProvisoire, feuilleExplorationProvisoire } from '../../engine/spritesProvisoires.js';

const fichiers = import.meta.glob('../../../assets/sprites/fairy/*.png', { eager: true, query: '?url', import: 'default' });
const adresses = Object.fromEntries(
  Object.entries(fichiers).map(([chemin, url]) => [chemin.split('/').pop().replace('.png', ''), url]),
);

/** Vrai si une vraie feuille existe pour ce personnage. */
export function aUnSprite(id, type = 'exploration') {
  return Boolean(adresses[`${id}_${type}`]);
}

/** Une vraie image par son nom de fichier (sans .png), ou null si elle n'existe pas encore. */
export const feuilleReelle = (nom) => (adresses[nom] ? charger(adresses[nom], null) : null);

/**
 * Les feuilles de combat dessinées vers la droite : celles des ennemis. Un ennemi qui emprunte la feuille d'un héros ou
 * d'un esprit ne change pas le sens de cette feuille.
 */
const ALLIES = new Set([...heros, ...esprits].flatMap((d) => [d.id, d.sprite]));
const FEUILLES_A_DROITE = new Set(ennemis.flatMap((d) => (d.sprite && !ALLIES.has(d.sprite) ? [d.id, d.sprite] : [d.id])));

/** Vrai si la feuille de combat de ce personnage (la sienne ou celle qu'il emprunte) est dessinée vers la droite. */
export const regardeADroite = (def) => FEUILLES_A_DROITE.has(aUnSprite(def.id, 'combat') || !def.sprite ? def.id : def.sprite);

/** Où est le visage dans la 1re image d'une feuille de combat (de profil), selon le côté vers lequel elle regarde. */
const VISAGE_COMBAT = { gauche: { x1: 20, x2: 40, y1: 10, y2: 26 }, droite: { x1: 24, x2: 44, y1: 10, y2: 26 } };

async function charger(url, teinte, visage) {
  try {
    const image = await chargerImage(url);
    return teinte ? recolorer(image, teinte, visage) : image;
  } catch (erreur) {
    console.warn(erreur);
    return null;
  }
}

/** La tenue du moment d'un personnage (« servante »…), ou null ; partie.js dit laquelle, selon la partie en cours. */
let tenueDe = () => null;
export const suivreTenues = (fonction) => (tenueDe = fonction);

async function feuille(def, type) {
  // En tenue : <id>_<tenue>_<type>.png, si cette image existe.
  const tenue = adresses[`${def.id}_${tenueDe(def.id)}_${type}`];
  if (tenue) return avecFinesse(await charger(tenue, null), def);
  // Sa propre feuille d'abord (telle quelle), puis celle qu'il emprunte (`sprite`, recolorée par `teinte`).
  const propre = adresses[`${def.id}_${type}`];
  if (propre) return avecFinesse(await charger(propre, null), def);
  const url = def.sprite ? adresses[`${def.sprite}_${type}`] : null;
  return url ? charger(url, def.teinte, type === 'combat' ? VISAGE_COMBAT[regardeADroite(def) ? 'droite' : 'gauche'] : undefined) : null;
}

/** Note sur l'image la finesse du personnage, pour que la scène l'affiche à la bonne taille. */
function avecFinesse(image, def) {
  if (image && def.finesse) image.finesse = def.finesse;
  return image;
}

/** Côté d'une case, en pixels, dans la feuille de ce personnage. */
const caseDe = (def) => TAILLES_CASE[def.taille ?? 'normal'] * (def.finesse ?? 1);

/**
 * Feuille d'exploration : vraie feuille (la sienne ou empruntée), sinon habitant dessiné en code
 * (`apparence`), sinon sprite provisoire.
 */
export async function feuilleExploration(def) {
  const vraie = await feuille(def, 'exploration');
  if (vraie) return vraie;
  if (def.apparence) return feuilleHabitant(def.apparence);
  if (def.bete) return feuilleExplorationBete(def);
  const combat = await feuille(def, 'combat');
  if (combat && (def.taille ?? 'normal') === 'normal') return explorationDepuisCombat(combat, regardeADroite(def));
  return feuilleExplorationProvisoire(def);
}

/**
 * Feuille d'exploration figée dans la pose « affaibli » du combat (accroupi, à genoux) :
 * pour un héros qui ne peut plus marcher (Natsu malade dans le bateau). Toutes les lignes
 * montrent la même pose (tournée vers la gauche ; en miroir pour droite et haut).
 */
export async function feuilleExplorationAffaiblie(def) {
  const combat = await feuilleCombat(def, 'heros');
  const taille = caseDe(def);
  const ligneAffaibli = FEUILLE_COMBAT.lignes.length;
  if (combat.height < taille * (ligneAffaibli + 1)) return feuilleExploration(def);
  const toile = document.createElement('canvas');
  toile.width = taille * FEUILLE_EXPLORATION.colonnes;
  toile.height = taille * FEUILLE_EXPLORATION.lignes.length;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  FEUILLE_EXPLORATION.lignes.forEach((ligne, j) => {
    const miroir = ligne === 'droite' || ligne === 'haut';
    for (let i = 0; i < FEUILLE_EXPLORATION.colonnes; i++) {
      ctx.save();
      ctx.translate(i * taille + (miroir ? taille : 0), j * taille);
      if (miroir) ctx.scale(-1, 1);
      ctx.drawImage(combat, (i % FEUILLE_COMBAT.colonnes) * taille, ligneAffaibli * taille, taille, taille, 0, 0, taille, taille);
      ctx.restore();
    }
  });
  return avecFinesse(toile, def);
}

/**
 * Feuille d'exploration fabriquée avec la garde de combat (ligne « attente », tournée vers la droite si `aDroite`) :
 * pour les ennemis qui n'ont qu'une feuille de combat (faux mages, bandits…).
 * Lignes : bas et gauche = la garde vers la gauche ; droite et haut = la garde vers la droite.
 */
function explorationDepuisCombat(combat, aDroite) {
  const taille = TAILLES_CASE.normal;
  const toile = document.createElement('canvas');
  toile.width = taille * FEUILLE_EXPLORATION.colonnes;
  toile.height = taille * FEUILLE_EXPLORATION.lignes.length;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  FEUILLE_EXPLORATION.lignes.forEach((ligne, j) => {
    const miroir = (ligne === 'droite' || ligne === 'haut') !== aDroite;
    for (let i = 0; i < FEUILLE_EXPLORATION.colonnes; i++) {
      ctx.save();
      ctx.translate(i * taille + (miroir ? taille : 0), j * taille);
      if (miroir) ctx.scale(-1, 1);
      ctx.drawImage(combat, (i % FEUILLE_COMBAT.colonnes) * taille, 0, taille, taille, 0, 0, taille, taille);
      ctx.restore();
    }
  });
  return toile;
}

/**
 * Ajoute la ligne « affaibli » (6e ligne) sous une feuille de combat :
 * la feuille <id>_affaibli.png si elle existe, sinon la 2e image de la ligne « ko » répétée.
 */
async function ajouterLigneAffaibli(def, image, taille) {
  const colonnes = FEUILLE_COMBAT.colonnes;
  const lignes = FEUILLE_COMBAT.lignes.length;
  const toile = document.createElement('canvas');
  toile.width = taille * colonnes;
  toile.height = taille * (lignes + 1);
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, toile.width, taille * lignes);
  // En tenue, jamais la pose dessinée avec les habits de tous les jours.
  const tenue = tenueDe(def.id);
  const url = tenue ? adresses[`${def.id}_${tenue}_affaibli`] : adresses[`${def.id}_affaibli`] ?? (def.sprite ? adresses[`${def.sprite}_affaibli`] : null);
  const affaibli = url ? await charger(url, def.teinte) : null;
  if (affaibli) {
    ctx.drawImage(affaibli, 0, taille * lignes, toile.width, taille);
  } else {
    const ko = FEUILLE_COMBAT.lignes.indexOf('ko');
    const boite = cadreOpaque(ctx, taille, ko * taille, taille);
    // Si la 2e image « ko » est déjà couchée (plus large que haute), on fabrique la pose accroupie :
    // couché, c'est seulement pour la mort.
    if (!boite || boite.l > boite.h * 1.2) accroupir(ctx, taille, lignes, regardeADroite(def));
    else for (let i = 0; i < colonnes; i++) ctx.drawImage(toile, taille, ko * taille, taille, taille, i * taille, lignes * taille, taille, taille);
  }
  return toile;
}

/** Cadre des pixels visibles d'une case : { x, y, l, h } (ou null si elle est vide). */
function cadreOpaque(ctx, x0, y0, taille) {
  const { data } = ctx.getImageData(x0, y0, taille, taille);
  let x1 = taille;
  let y1 = taille;
  let x2 = -1;
  let y2 = -1;
  for (let y = 0; y < taille; y++) {
    for (let x = 0; x < taille; x++) {
      if (data[(y * taille + x) * 4 + 3] < 20) continue;
      x1 = Math.min(x1, x);
      x2 = Math.max(x2, x);
      y1 = Math.min(y1, y);
      y2 = Math.max(y2, y);
    }
  }
  return x2 < 0 ? null : { x: x1, y: y1, l: x2 - x1 + 1, h: y2 - y1 + 1 };
}

/**
 * Pose « affaibli » fabriquée à partir de la garde (ligne « attente ») : les jambes pliées
 * (le bas du corps tassé de moitié), le haut du corps qui descend et penche en avant (là où il regarde).
 */
function accroupir(ctx, taille, ligne, aDroite) {
  const pencher = Math.round(taille / 16);
  for (let i = 0; i < FEUILLE_COMBAT.colonnes; i++) {
    const x0 = i * taille;
    const b = cadreOpaque(ctx, x0, 0, taille);
    if (!b) continue;
    const bas = b.y + b.h;
    const coupe = b.y + Math.round(b.h * 0.58);
    const jambes = bas - coupe;
    const plie = Math.max(2, Math.round(jambes * 0.5));
    const y0 = ligne * taille;
    // Les jambes, tassées, sous le corps.
    ctx.drawImage(ctx.canvas, x0, coupe, taille, jambes, x0, y0 + bas - plie, taille, plie);
    // Le haut du corps, tranche par tranche : plus on monte, plus il penche en avant.
    for (let y = b.y; y < coupe; y++) {
      const dec = Math.round((pencher * (coupe - y)) / (coupe - b.y));
      ctx.drawImage(ctx.canvas, x0 + (aDroite ? 0 : dec), y, taille - dec, 1, x0 + (aDroite ? dec : 0), y0 + y + jambes - plie, taille - dec, 1);
    }
  }
}

/**
 * Feuille de combat (vraie ou provisoire). Une vraie feuille n'est retournée que si elle ne regarde pas du côté de ce camp
 * (Bora dans l'équipe, par exemple) ; celles des ennemis sont déjà dans le bon sens.
 * Les vraies feuilles ont une 6e ligne « affaibli ».
 */
export async function feuilleCombat(def, camp) {
  const image = await feuille(def, 'combat');
  const taille = image ? caseDe(def) : TAILLES_CASE[def.taille ?? 'normal'];
  if (!image && def.bete) return camp === 'ennemis' ? miroirCases(feuilleCombatBete(def), taille) : feuilleCombatBete(def);
  if (!image) return feuilleCombatProvisoire(def, camp);
  const complete = await ajouterLigneAffaibli(def, image, taille);
  return avecFinesse(regardeADroite(def) === (camp === 'ennemis') ? complete : miroirCases(complete, taille), def);
}

/** Esprits invoqués (Aquarius, Plue…) : les ids viennent des actions (`invocation.id`). */
const ESPRITS = [...new Set(Object.values(actions).map((a) => a.invocation?.id).filter(Boolean))];

/** Charge toutes les feuilles de combat d'un combat : { [id]: image }, et celles des esprits (« esprit:<id> »). */
export async function feuillesCombat(heros, ennemis, renforts = {}) {
  const feuilles = {};
  // Les esprits regardent à gauche comme les héros ; pas de ligne « affaibli ».
  for (const id of ESPRITS) {
    const url = adresses[`${id}_combat`];
    const image = url ? await charger(url, null) : null;
    if (image) feuilles[`esprit:${id}`] = image;
  }
  // Les esprits que chaque camp peut appeler sur le terrain (effet « renfort »).
  const appelesPar = (camp) => camp.flatMap((h) => h.actions.map((a) => renforts[actions[a]?.effet.unite]).filter(Boolean));
  for (const [liste, camp] of [
    [[...heros, ...appelesPar(heros)], 'heros'],
    [[...ennemis, ...appelesPar(ennemis)], 'ennemis'],
  ]) {
    for (const def of liste) {
      const cle = `${camp}:${def.id}`;
      feuilles[cle] ??= await feuilleCombat(def, camp);
    }
  }
  return feuilles;
}

export { FEUILLE_COMBAT };

const fichiersTextures = import.meta.glob('../../../assets/textures/fairy/*.png', { eager: true, query: '?url', import: 'default' });
/** Adresses des textures de décor du monde : { sol_paves: url, … }. */
export const adressesTextures = Object.fromEntries(
  Object.entries(fichiersTextures).map(([chemin, url]) => [chemin.split('/').pop().replace('.png', ''), url]),
);
