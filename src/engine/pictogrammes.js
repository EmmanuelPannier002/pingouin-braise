/**
 * Pictogrammes : petites icônes en pixel art, dessinées en code : éléments (feu, glace…) et sortes d'équipement.
 * Chaque icône est une grille de 12 × 12 ; une lettre = une couleur de la PALETTE, un point = vide.
 */
const PALETTE = {
  k: '#241428', w: '#ffffff', r: '#d8321f', o: '#ff7a1f', y: '#ffd84a', b: '#2f7fe0', c: '#9fe6ff', n: '#1a4fa8',
  g: '#e0a52e', d: '#9a5f14', s: '#cfd6e4', t: '#7f889c', m: '#8a5a34', l: '#b98350', v: '#8a3fd0', p: '#c79bff', e: '#8fe0b0', f: '#3f9a6a',
};

const GRILLES = {
  feu: ['.....k......', '....krk.....', '....krrk....', '...krrrk.k..', '..krrorrkrk.', '..kroorrrrk.', '.krrooyorrk.', '.kroyyyoork.', '.kroyyyyork.', '.krroywyork.', '..krrooork..', '...kkkkkk...'],
  glace: ['.....kk.....', '..k.kcck.k..', '.kckkcckkck.', '..kcckcccck.', '..kkccccckk.', 'kkccccwccckk', 'kcccwwccccck', '..kkcccccck.', '..kcccckcck.', '.kckkcckkck.', '..k.kcck.k..', '.....kk.....'],
  eau: ['.....kk.....', '.....kbk....', '....kbbk....', '....kbbbk...', '...kbbbbk...', '..kbcbbbbk..', '..kbcbbbbk..', '.kbcbbbbbnk.', '.kbcbbbbbnk.', '.kbbbbbbnnk.', '..kbbbnnnk..', '...kkkkkk...'],
  foudre: ['.....kkkkk..', '....kyyyyk..', '....kyyyk...', '...kyyyk....', '...kyyykkk..', '..kyyyyyyk..', '..kkkkyyk...', '....kyyk....', '....kyk.....', '...kyyk.....', '...kyk......', '...kk.......'],
  terre: ['............', '.....kk.....', '....kllk....', '...kllmmk...', '...klmmmkk..', '..kllmmmllk.', '..klmmkllmk.', '.kllmkllmmmk', '.klmmklmmmmk', 'kllmmklmmmmk', 'klmmmkmmmmmk', 'kkkkkkkkkkkk'],
  vent: ['............', '.....kkkk...', '....keeeek..', '....kkkkeek.', '.kkkkkkkeek.', 'keeeeeeeek..', '.kkkkkkkk...', 'kfffffffkk..', '.kkkkkkkffk.', '.....kkkffk.', '.....kfffk..', '......kkk...'],
  ombre: ['....kkkkk...', '..kkpvvk....', '.kpvvvk.....', '.kpvvk......', 'kpvvk.....k.', 'kpvvk....kvk', 'kpvvvk..kvvk', 'kpvvvvkkvvvk', '.kvvvvvvvvk.', '.kvvvvvvvvk.', '..kkvvvvkk..', '....kkkk....'],
  pin: ['....kkkk....', '..kkggggkk..', '..kgyyyygk..', '.kgybbbbygk.', '.kgybcbbygk.', '.kgybbbnygk.', '.kgybbnnygk.', '..kgyyyygk..', '..kkggggkk..', '....kttk....', '.....tt.....', '.....k......'],
  bracelet: ['............', '....kkkk....', '..kkyyggkk..', '.kyykkkkggk.', 'kyyk....kggk', 'kyk......kgk', 'kgk......kdk', 'kggk.kk.kddk', '.kggkbbkddk.', '..kkbccbkk..', '....kbbk....', '.....kk.....'],
  fouet: ['.kkkkkk.....', 'kllllllkk...', 'klkkkkllmk..', '.k....kkmmk.', '..kkkk..kmk.', '.kllllk.kmk.', 'klkkkmkkmmk.', 'klk..kmmmk..', '.klk..kkk...', '..kgk.......', '...kddk.....', '....kkk.....'],
  cigarette: ['..t.........', '...t........', '..t.........', '..tt........', '...t........', '.kkk........', 'krokkk......', 'kkowwwkk....', '..kkwwwwkk..', '....kkwwggk.', '......kkggdk', '........kkk.'],
  baluchon: ['.........kk.', '..kkk...kmk.', '.kpvk..kmk..', '.kkpvkkmk...', '..kkvvkk....', '.kppvvnvk...', 'kppvvvvvvk..', 'kpvvwvvvnk..', 'kpvvvvwvnk..', 'kvvwvvvnnk..', '.kvvvvnnk...', '..kkkkkk....'],
  foulard: ['............', '..kkkkkkk...', '.krrrrrrrk..', 'krrooooorrk.', 'krokkkkkork.', '.krrrrrrrk..', '..kkkrrkk...', '...krrkrrk..', '...krokkrok.', '..krrk.krrk.', '..kyyk.kyyk.', '...kk...kk..'],
  cle_or: ['..kkkk......', '.kyyygk.....', 'kyykkggk....', 'kyk..kgk....', 'kggk.kgk....', '.kggggdk....', '..kkkgddk...', '.....kgddk..', '......kgddk.', '.....kgkgddk', '......k.kgdk', '.........kk.'],
};
GRILLES.cle_argent = GRILLES.cle_or.map((l) => l.replace(/[ygd]/g, (x) => ({ y: 'w', g: 's', d: 't' })[x]));

/** Dessine un pictogramme sur une toile, coin haut gauche en (x, y) ; `couleurs` remplace des couleurs de la palette ({ b: '#c8342c' }). */
export function dessinerPictogramme(ctx, nom, x = 0, y = 0, couleurs = {}) {
  GRILLES[nom].forEach((ligne, dy) => {
    [...ligne].forEach((c, dx) => {
      if (c === '.') return;
      ctx.fillStyle = couleurs[c] ?? PALETTE[c];
      ctx.fillRect(x + dx, y + dy, 1, 1);
    });
  });
}

const adresses = new Map();
function adresse(nom) {
  if (!adresses.has(nom)) {
    const toile = document.createElement('canvas');
    toile.width = toile.height = 12;
    dessinerPictogramme(toile.getContext('2d'), nom);
    adresses.set(nom, toile.toDataURL());
  }
  return adresses.get(nom);
}

/** Une icône (24 px par défaut dans le style), avec son nom au survol et pour les lecteurs d'écran ; null si elle n'existe pas. */
export function pictogramme(nom, titre = '') {
  if (!GRILLES[nom]) return null;
  const img = document.createElement('img');
  img.className = 'pictogramme';
  img.src = adresse(nom);
  img.alt = titre;
  img.title = titre;
  return img;
}

export const NOMS_PICTOGRAMMES = Object.keys(GRILLES);
export const grillePictogramme = (nom) => GRILLES[nom];
