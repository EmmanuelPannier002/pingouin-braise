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

async function feuille(def, type) {
  const id = def.sprite ?? def.id;
  const url = adresses[`${id}_${type}`];
  if (!url) return null;
  try {
    const image = await chargerImage(url);
    return def.teinte ? recolorer(image, def.teinte) : image;
  } catch (erreur) {
    console.warn(erreur);
    return null;
  }
}

/** Feuille d'exploration : habitant dessiné en code (`apparence`), vraie feuille, ou provisoire. */
export async function feuilleExploration(def) {
  if (def.apparence) return feuilleHabitant(def.apparence);
  return (await feuille(def, 'exploration')) ?? feuilleExplorationProvisoire(def);
}

/** Feuille de combat (vraie ou provisoire). Les vraies feuilles regardent à gauche : miroir pour les ennemis. */
export async function feuilleCombat(def, camp) {
  const image = await feuille(def, 'combat');
  if (!image) return feuilleCombatProvisoire(def, camp);
  if (camp === 'ennemis') return miroirCases(image, TAILLES_CASE[def.taille ?? 'normal']);
  return image;
}

/** Charge toutes les feuilles de combat d'un combat : { [id]: image }. */
export async function feuillesCombat(heros, ennemis) {
  const feuilles = {};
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
