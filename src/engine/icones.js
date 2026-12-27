/**
 * Icônes des états en combat (bonus, malus, protections…), et la bulle qui les explique au survol.
 *
 * L'image assets/interface/icones_etats.png (faite avec ChatGPT, voir docs/SPRITES.md) est un carré de 8 × 8 cases,
 * dans l'ordre de ORDRE_ICONES. Tant qu'elle n'existe pas, les états déjà dans le jeu ont une icône dessinée ici.
 * Un nouvel état choisit simplement son icône dans la liste.
 */
import { chargerImage } from './feuilles.js';

export const COTE_PLANCHE = 8;
export const ORDRE_ICONES = [
  // 1. Statistiques en hausse
  'force_plus', 'defense_plus', 'magie_plus', 'esprit_plus', 'precision_plus', 'chance_plus', 'hate', 'resistance_plus',
  // 2. Les mêmes en baisse
  'force_moins', 'defense_moins', 'magie_moins', 'esprit_moins', 'precision_moins', 'chance_moins', 'lenteur', 'resistance_moins',
  // 3 et 4. Altérations
  'poison', 'brulure', 'gel', 'paralysie', 'sommeil', 'confusion', 'silence', 'aveuglement',
  'malade', 'saignement', 'etourdi', 'malediction', 'peur', 'charme', 'entrave', 'petrifie',
  // 5. Protections et soins
  'garde_haute', 'protege', 'protecteur', 'bouclier_elements', 'horloge', 'renvoi', 'invincible', 'regeneration_pv',
  // 6. Situations de combat
  'regeneration_pm', 'charge', 'vise', 'envol', 'esprit_invoque', 'provocation', 'contre_attaque', 'rage',
  // 7. Résistances, puis 8. faiblesses, par élément
  ...['resiste', 'faible'].flatMap((x) => ['feu', 'glace', 'foudre', 'terre', 'eau', 'vent', 'lumiere', 'ombre'].map((e) => `${x}_${e}`)),
];

/** Dessins provisoires, 12 × 12 : # couleur, o clair, . vide. */
const PROVISOIRES = {
  hate: ['#7dff9a', '............', '.#....#.....', '.##...##....', '.###..###...', '.####.####..', '.#o###.o###.', '.#o###.o###.', '.####.####..', '.###..###...', '.##...##....', '.#....#.....', '............'],
  lenteur: ['#c08cff', '............', '............', '....####....', '...#oooo#...', '..#o####o#..', '..#o#oo#o#..', '..#o#o##o#.#', '..#o#ooo#.##', '..##o####.#.', '.##########.', '.#########..', '............'],
  garde_haute: ['#7db7ff', '............', '.##########.', '.#oooo#####.', '.#oooo#####.', '.#oooo#####.', '.#oooo#####.', '.#####oooo#.', '..####oooo..', '..####ooo#..', '...###oo#...', '....####....', '.....##.....'],
  protege: ['#7dd8ff', '............', '..#######...', '..#ooooo#...', '..#o###o#...', '..#o###o#...', '..#oo#oo#...', '..#o###o#...', '...#o#o#....', '...#ooo#....', '....#o#.....', '.....#......', '............'],
  protecteur: ['#ff9fc8', '............', '..##...##...', '.####.####..', '.#oo#####o#.', '.#o#######..', '.#########..', '..#######...', '...#####....', '....###.....', '.....#......', '............', '............'],
  bouclier_elements: ['#fff3c0', '.....##.....', '.....##.....', '..#..##..#..', '...#....#...', '.....oo.....', '###.oooo.###', '###.oooo.###', '.....oo.....', '...#....#...', '..#..##..#..', '.....##.....', '.....##.....'],
  horloge: ['#ffd34a', '....####....', '..########..', '.###oooo###.', '.##oo##oo##.', '##ooo##ooo##', '##ooo##ooo##', '##ooo###oo##', '##oooo###o##', '.##oooooo##.', '.###oooo###.', '..########..', '....####....'],
  malade: ['#9be37d', '............', '...######...', '..########..', '.##o####o##.', '.###o##o###.', '.##o####o##.', '.##########.', '.###oooo###.', '.##o####o##.', '..########..', '...######...', '............'],
  silence: ['#b9c6e8', '............', '.#########..', '.#ooooooo#..', '.#o#ooo#o#..', '.#oo#o#oo#..', '.#ooo#ooo#..', '.#oo#o#oo#..', '.#o#ooo#o#..', '.#ooooooo#..', '.####.###...', '....##......', '....#.......'],
  poison: ['#7ed957', '............', '.##......##.', '.#o#....#o#.', '.#oo#..#oo#.', '..#oo##oo#..', '...##oo##...', '.....##.....', '.....##.....', '.....##.....', '...######...', '..########..', '............'],
  charge: ['#d58cff', '.....#......', '.....#...#..', '.#..##..#...', '..#.###.....', '...#oo##....', '..##ooo#####', '#####ooo##..', '....##oo#...', '.....###.#..', '...#..##..#.', '..#...#.....', '......#.....'],
  vise: ['#ff7a6a', '.....##.....', '.....##.....', '...######...', '..#..##..#..', '..#......#..', '####.oo.####', '####.oo.####', '..#......#..', '..#..##..#..', '...######...', '.....##.....', '.....##.....'],
  envol: ['#e8f4ff', '............', '.........##.', '.......####.', '.....#####..', '...######...', '..#o####....', '.#oo#####...', '.#o####.....', '.#o#####....', '.####.......', '.##.........', '............'],
  esprit_invoque: ['#ffe48a', '............', '...####.....', '..##..##....', '..#....#....', '..##..##....', '...####.....', '....#o......', '....#o......', '....#o##....', '....#o......', '....#o###...', '....##......'],
  lecture: ['#ffd27a', '............', '.###....###.', '.#oo#..#oo#.', '.#ooo##ooo#.', '.#o#o##o#o#.', '.#ooo##ooo#.', '.#o#o##o#o#.', '.#ooo##ooo#.', '.##oo##oo##.', '...##oo##...', '.....##.....', '............'],
};

/** Icônes hors de la planche (elle est pleine) : toujours dessinées ici. */
const HORS_PLANCHE = ['lecture'];

/** Le petit livre des jetons de l'ordre des tours. */
export const imageLecture = () => dessinProvisoire('lecture');

const fichier = Object.values(import.meta.glob('../../assets/interface/icones_etats.png', { eager: true, query: '?url', import: 'default' }))[0];
const provisoires = {};

function dessinProvisoire(id) {
  if (provisoires[id]) return provisoires[id];
  const [couleur, ...lignes] = PROVISOIRES[id] ?? PROVISOIRES.bouclier_elements;
  const toile = document.createElement('canvas');
  toile.width = toile.height = 12;
  const ctx = toile.getContext('2d');
  lignes.forEach((ligne, y) =>
    [...ligne].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = c === 'o' ? '#ffffff' : couleur;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  return (provisoires[id] = toile.toDataURL());
}

let planche = null;
/** À appeler au début d'un combat : charge la planche d'icônes, si elle existe. */
export function preparerIcones() {
  if (!fichier || planche) return planche;
  planche = chargerImage(fichier)
    .then(() => {
      document.documentElement.style.setProperty('--icones-etats', `url("${fichier}")`);
      document.documentElement.classList.add('icones-images');
    })
    .catch((erreur) => console.warn(erreur));
  return planche;
}

/**
 * L'icône d'un état.
 * @param {{ icone: string, genre: 'bonus'|'malus'|'neutre', nom: string, aide: string, tours?: number, duree?: string }} e
 *   tours : petit nombre affiché dans le coin (tours, ou passages du sablier) ; duree : la phrase qui l'explique dans la bulle
 */
export function creerIcone(e) {
  const b = document.createElement('span');
  b.className = `icone-etat ${e.genre}`;
  b.setAttribute('role', 'img');
  b.setAttribute('aria-label', [e.nom, e.aide, e.duree].filter(Boolean).join('. '));
  const image = document.createElement('span');
  image.className = 'icone-image';
  const n = ORDRE_ICONES.indexOf(e.icone);
  const place = (k) => `${(k / (COTE_PLANCHE - 1)) * 100}%`;
  image.style.setProperty('--place', `${place(n % COTE_PLANCHE)} ${place(Math.floor(n / COTE_PLANCHE))}`);
  if (HORS_PLANCHE.includes(e.icone)) image.classList.add('dessinee');
  image.style.setProperty('--provisoire', `url("${dessinProvisoire(e.icone)}")`);
  b.append(image);
  if (e.tours) {
    const t = document.createElement('span');
    t.className = 'icone-tours';
    t.textContent = String(e.tours);
    b.append(t);
  }
  b.etat = e;
  return b;
}

/**
 * La bulle qui explique une icône (ou le sablier de l'ordre des tours), au survol de la souris ou au toucher. Une seule pour tout l'écran.
 * @param {HTMLElement} racine  l'interface qui contient les icônes
 * @returns {{ verifier() }}  à appeler quand des icônes ont pu disparaître
 */
export function installerBulle(racine) {
  const bulle = document.createElement('div');
  bulle.className = 'bulle-etat';
  bulle.hidden = true;
  racine.append(bulle);
  let icone = null;
  const fermer = () => {
    icone = null;
    bulle.hidden = true;
  };
  const ouvrir = (cible) => {
    icone = cible;
    const { nom, aide, duree, genre } = cible.etat;
    const ligne = (classe, texte) => Object.assign(document.createElement('div'), { className: classe, textContent: texte });
    bulle.replaceChildren(ligne(`bulle-nom ${genre}`, nom), ligne('', aide), ...(duree ? [ligne('bulle-duree', duree)] : []));
    bulle.hidden = false;
    // Au-dessus de l'icône (en dessous s'il n'y a pas la place), sans sortir de l'écran.
    const r = cible.getBoundingClientRect();
    const p = racine.getBoundingClientRect();
    const x = Math.min(p.width - bulle.offsetWidth - 6, Math.max(6, r.left - p.left + r.width / 2 - bulle.offsetWidth / 2));
    const dessus = r.top - p.top - bulle.offsetHeight - 6;
    bulle.style.transform = `translate(${Math.round(x)}px, ${Math.round(dessus > 4 ? dessus : r.bottom - p.top + 6)}px)`;
  };
  const sous = (evt) => evt.target.closest?.('.icone-etat, .jeton-sablier');
  racine.addEventListener('pointerover', (evt) => {
    const cible = sous(evt);
    if (cible) ouvrir(cible);
    else if (evt.pointerType === 'mouse') fermer();
  });
  racine.addEventListener('pointerout', (evt) => {
    if (evt.pointerType === 'mouse' && icone && !icone.contains(evt.relatedTarget)) fermer();
  });
  // Au doigt : toucher l'icône ouvre la bulle, toucher ailleurs la ferme.
  racine.addEventListener('pointerdown', (evt) => !sous(evt) && fermer());
  return { verifier: () => icone && !icone.isConnected && fermer() };
}
