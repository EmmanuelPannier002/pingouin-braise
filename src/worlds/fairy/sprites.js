/**
 * Feuilles de sprites du monde Fairy Tail : les vraies (assets/sprites/fairy/<id>_<type>.png)
 * quand elles existent, sinon les sprites provisoires dessinés en code.
 *
 * Un personnage peut emprunter la feuille d'un autre (`"sprite": "lucy"`) et la recolorer
 * (`"teinte": { "rotation": 120, "saturation": 0.8, "luminosite": 1.1 }`) : c'est ainsi
 * qu'on peut faire des variantes.
 *
 * Les habitants de la ville ont leurs propres designs, dessinés en code à partir d'une
 * `"apparence"` (voir src/engine/habitants.js).
 */
import { FEUILLE_COMBAT, TAILLES_CASE } from '../../engine/formatSprites.js';
import { chargerImage, miroirCases, recolorer } from '../../engine/feuilles.js';
import actions from '../../../content/fairy/actions.json';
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

async function charger(url, teinte) {
  try {
    const image = await chargerImage(url);
    return teinte ? recolorer(image, teinte) : image;
  } catch (erreur) {
    console.warn(erreur);
    return null;
  }
}

async function feuille(def, type) {
  // Sa propre feuille d'abord (telle quelle), puis celle qu'il emprunte (`sprite`, recolorée par `teinte`).
  const propre = adresses[`${def.id}_${type}`];
  if (propre) return charger(propre, null);
  const url = def.sprite ? adresses[`${def.sprite}_${type}`] : null;
  return url ? charger(url, def.teinte) : null;
}

/**
 * Feuille d'exploration : vraie feuille (la sienne ou empruntée), sinon habitant dessiné en code
 * (`apparence`), sinon sprite provisoire.
 */
export async function feuilleExploration(def) {
  const vraie = await feuille(def, 'exploration');
  if (vraie) return vraie;
  if (def.apparence) return feuilleHabitant(def.apparence);
  return feuilleExplorationProvisoire(def);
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
  const url = adresses[`${def.id}_affaibli`] ?? (def.sprite ? adresses[`${def.sprite}_affaibli`] : null);
  const affaibli = url ? await charger(url, def.teinte) : null;
  if (affaibli) {
    ctx.drawImage(affaibli, 0, taille * lignes, toile.width, taille);
  } else {
    const ko = FEUILLE_COMBAT.lignes.indexOf('ko');
    for (let i = 0; i < colonnes; i++) ctx.drawImage(toile, taille, ko * taille, taille, taille, i * taille, lignes * taille, taille, taille);
  }
  return toile;
}

/**
 * Feuille de combat (vraie ou provisoire). Les vraies feuilles regardent à gauche : miroir pour les ennemis.
 * Les vraies feuilles ont une 6e ligne « affaibli ».
 */
export async function feuilleCombat(def, camp) {
  const image = await feuille(def, 'combat');
  if (!image) return feuilleCombatProvisoire(def, camp);
  const taille = TAILLES_CASE[def.taille ?? 'normal'];
  const complete = await ajouterLigneAffaibli(def, image, taille);
  return camp === 'ennemis' ? miroirCases(complete, taille) : complete;
}

/** Esprits invoqués (Aquarius, Plue…) : les ids viennent des actions (`invocation.id`). */
const ESPRITS = [...new Set(Object.values(actions).map((a) => a.invocation?.id).filter(Boolean))];

/** Charge toutes les feuilles de combat d'un combat : { [id]: image }, et celles des esprits (« esprit:<id> »). */
export async function feuillesCombat(heros, ennemis) {
  const feuilles = {};
  // Les esprits regardent à gauche comme les héros ; pas de ligne « affaibli ».
  for (const id of ESPRITS) {
    const url = adresses[`${id}_combat`];
    const image = url ? await charger(url, null) : null;
    if (image) feuilles[`esprit:${id}`] = image;
  }
  for (const [liste, camp] of [
    [heros, 'heros'],
    [ennemis, 'ennemis'],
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
