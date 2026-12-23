/**
 * Habillage de l'interface avec assets/interface/interface_victoire.png (1536 × 1024, fait avec ChatGPT) :
 * parchemin, bordures dorées et gemmes bleues. Sert à l'écran de victoire, au menu et aux fenêtres (boutique, parties, carte).
 *
 * L'image est dessinée en blocs de 4 × 4 px : on la ramène à 1 px par bloc, et le style l'agrandit d'un
 * nombre entier de fois (× 2, × 3), pour garder des pixels nets. Les éléments sont retrouvés d'après leurs
 * pixels visibles (voir planche.js) et deviennent des variables CSS :
 *   --ui-banniere, --ui-carte, --ui-ruban        images entières (250 × 40, 160 × 65, 175 × 30)
 *   --ui-barre-pv, --ui-barre-pm, --ui-barre-xp  barres (120 × 10), à étirer entre leurs bouts (border-image, 7 px)
 *   --ui-cadre, --ui-cadre-joyau                 cadres à étirer dans les deux sens (border-image, coins de 18 px)
 *   --ui-portrait                                cadre carré du portrait, vide au milieu (45 × 45)
 *   --ui-bouton                                  plaque dorée à deux gemmes, à étirer en largeur (border-image, bouts de 17 px)
 *   --ui-gemme                                   gemme bleue, sur le bord droit d'un cadre (12 × 12)
 * L'écran de victoire et l'annonce de niveau utilisent les mêmes éléments sans escaliers (assets/interface/net/, faits
 * par outils/lisser_interface.py) : variables --net-*, et classe interface-nette quand toutes les images sont là.
 * Sans l'image, le style garde des cadres simples (voir « Écran de victoire » dans style.css).
 */
import { chargerImage } from './feuilles.js';
import { reperesVictoire, zonesVisibles } from './planche.js';

const BLOC = 4;
/** Coins des cadres à étirer (px, à 1 px par bloc). */
const COIN = 18;
/** Bouts d'un bouton, qui ne s'étirent pas. */
const BOUT = 17;
/** Où prélever le bord entre deux coins : loin des gemmes, posées au milieu des côtés. */
const BORD = 24;

const fichier = Object.values(import.meta.glob('../../assets/interface/interface_victoire.png', { eager: true, query: '?url', import: 'default' }))[0];
/** Éléments lissés : { banniere: adresse, carte: adresse… }. */
const nets = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/interface/net/*.png', { eager: true, query: '?url', import: 'default' })).map(([chemin, url]) => [chemin.match(/([^/]+)\.png$/)[1], url]),
);
let prete = null;

function toileVide(l, h) {
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  return { toile, ctx };
}

/**
 * Cadre à étirer, tiré du panneau de récompenses : ses quatre coins, et 1 px de bord et de parchemin entre eux.
 * Sans le joyau, le côté gauche est le côté droit en miroir.
 */
function cadre(panneau, avecJoyau) {
  const cote = COIN * 2 + 1;
  const { toile, ctx } = toileVide(cote, cote);
  const { width: l, height: h } = panneau;
  const rangees = [[0, COIN, 0], [BORD, 1, COIN], [h - COIN, COIN, COIN + 1]]; // [y source, hauteur, y du cadre]
  for (const [sy, sh, dy] of rangees) {
    ctx.drawImage(panneau, BORD, sy, 1, sh, COIN, dy, 1, sh);
    ctx.drawImage(panneau, l - COIN, sy, COIN, sh, COIN + 1, dy, COIN, sh);
    if (avecJoyau) ctx.drawImage(panneau, 0, sy, COIN, sh, 0, dy, COIN, sh);
    else {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(panneau, l - COIN, sy, COIN, sh, -COIN, dy, COIN, sh);
      ctx.restore();
    }
  }
  return toile;
}

/** Bouton : la plaque dorée du ruban, sans ses pans ni ses étoiles, avec une gemme du panneau à chaque bout. */
function bouton(ruban, panneau) {
  const HAUT = 25;
  const { toile, ctx } = toileVide(BOUT * 2 + 1, HAUT);
  const plaque = 15; // où commence la plaque dans le ruban, après le pan de gauche
  const COIN_PLAQUE = 4;
  ctx.drawImage(ruban, 50, 0, 1, HAUT, COIN_PLAQUE, 0, BOUT + 1 - COIN_PLAQUE, HAUT);
  // Le côté : le coin du haut, son miroir en bas (le pan le cache), et entre eux une seule rangée (l'étoile mord sur les autres).
  ctx.drawImage(ruban, plaque, 0, COIN_PLAQUE, 5, 0, 0, COIN_PLAQUE, 5);
  ctx.drawImage(ruban, plaque, 5, COIN_PLAQUE, 1, 0, 5, COIN_PLAQUE, HAUT - 10);
  ctx.save();
  ctx.translate(0, HAUT);
  ctx.scale(1, -1);
  ctx.drawImage(ruban, plaque, 0, COIN_PLAQUE, 5, 0, 0, COIN_PLAQUE, 5);
  ctx.restore();
  // La gemme : un losange de 11 × 10 px, centré à (134 ; 32,5) dans le panneau.
  for (let y = 0; y < 10; y++) {
    const demi = Math.floor(5.5 - Math.abs(y - 4.5));
    ctx.drawImage(panneau, 134 - demi, 28 + y, demi * 2 + 1, 1, 10 - demi, 7 + y, demi * 2 + 1, 1);
  }
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(toile, 0, 0, BOUT, HAUT, -(BOUT * 2 + 1), 0, BOUT, HAUT);
  ctx.restore();
  return toile;
}

/** Un rectangle d'un élément déjà ramené à 1 px par bloc. */
function extrait(source, x, y, l, h) {
  const { toile, ctx } = toileVide(l, h);
  ctx.drawImage(source, x, y, l, h, 0, 0, l, h);
  return toile;
}

/** Les éléments lissés, une fois tous chargés : l'écran de victoire ne s'affiche jamais à moitié habillé. */
async function habillerNet(racine) {
  await Promise.all(Object.values(nets).map(chargerImage));
  for (const [nom, url] of Object.entries(nets)) racine.style.setProperty(`--net-${nom}`, `url("${new URL(url, document.baseURI).href}")`);
  racine.classList.add('interface-nette');
}

/** À appeler au démarrage du jeu : applique l'habillage une seule fois, si l'image existe. */
export function habillerInterface() {
  if (!fichier || prete) return prete;
  prete = chargerImage(fichier)
    .then((image) => {
      const { toile, ctx } = toileVide(image.width, image.height);
      ctx.drawImage(image, 0, 0);
      const reperes = reperesVictoire(zonesVisibles(ctx.getImageData(0, 0, toile.width, toile.height).data, toile.width, toile.height));
      if (!reperes) {
        console.warn('interface_victoire.png : les 7 éléments attendus ne sont pas bien séparés, cadres simples gardés.');
        return;
      }
      const morceaux = Object.fromEntries(
        Object.entries(reperes).map(([nom, { x, y, l, h }]) => {
          const m = toileVide(Math.round(l / BLOC), Math.round(h / BLOC));
          m.ctx.drawImage(toile, x, y, l, h, 0, 0, m.toile.width, m.toile.height);
          return [nom, m.toile];
        }),
      );
      const variables = {
        banniere: morceaux.banniere,
        carte: morceaux.carte,
        ruban: morceaux.ruban,
        'barre-pv': morceaux.barrePv,
        'barre-pm': morceaux.barrePm,
        'barre-xp': morceaux.barreXp,
        cadre: cadre(morceaux.recompense, false),
        portrait: extrait(morceaux.carte, 10, 10, 45, 45),
        bouton: bouton(morceaux.ruban, morceaux.recompense),
        gemme: extrait(morceaux.recompense, morceaux.recompense.width - 12, 27, 12, 12),
        'cadre-joyau': cadre(morceaux.recompense, true),
      };
      const racine = document.documentElement;
      for (const [nom, t] of Object.entries(variables)) racine.style.setProperty(`--ui-${nom}`, `url("${t.toDataURL()}")`);
      racine.classList.add('interface-images');
      return habillerNet(racine);
    })
    .catch((erreur) => console.warn(erreur));
  return prete;
}
