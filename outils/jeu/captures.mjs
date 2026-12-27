/**
 * Photographie un lieu du jeu depuis la vraie caméra du joueur, à plusieurs endroits.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node outils/jeu/captures.mjs <lieu> <dossier> "x,z" ["x,z" …]
 *
 *   node outils/jeu/captures.mjs tour <dossier>     tous les lieux, aux points de TOUR
 *
 * lieu : ville, shirotsume, auberge, vetements, melon, bibliotheque, souterrain, residence, guilde, hargeon, port, restaurant, magie, equipement, bateau, foret, foret_fond, hakobe, hauteurs, grotte, cabane, cascade, carte. On peut y ajouter des paramètres : "port&etape=fin".
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { lancerNavigateur } from './commun.mjs';

/** Points de la visite complète : à compléter quand un lieu change ou quand un bug a échappé à la visite. */
const TOUR = {
  ville: ['0,33', '0,16.5', '-14,21', '-22,24', '22,24', '22,5', '10,-6', '-24,-3', '0,8', '0,-10', '0,-30', '0,-39.8', '-9,-38', '9,-38', '-31.5,-1', '-9,-33.5', '30,11.5'],
  hargeon: ['0,20', '-22,0', '22,-4', '-20,2', '14,5', '-5,-8', '20,-6', '-13,-20', '0,-20', '18,-24', '-14,-30', '14,-30'],
  port: ['0,24', '-8,6', '8,1', '-11,-8', '0,-20', '0,-36', '-15,-46', '0,-68'],
  'port&etape=ruines': ['0,-35', '-2,-46', '2,-58', '15,-49', '-9,-7', '-6,-21'],
  'port&etape=terminee&jour': ['0,-35', '-9,-7', '24,4', '31,-1.6', '37,5', '26,8'],
  carte: ['0,14', '0.9,20', '-9,24', '-5,18', '12,12', '30,12', '-10,-46', '10,-8', '-15,-46.5', '-85,8', '-60,-70', '-60,56', '-35,-40', '-16,-38', '-107.6,-6'],
  'shirotsume&drapeaux=shirotsume_vue': ['0,25', '0,8', '-9,-3', '9,-3', '14,9', '14,17', '0,-9', '0,-22', '-16,-22', '26,7', '36,6.6', '36,-1.6', '31.6,-1.4', '42,12', '28,11', '20,-24', '21.7,-30', '21.7,-34.8'],
  melon: ['0,3.5', '-4,2', '2.6,1.7'],
  'bibliotheque&comte=acceptee&drapeaux=melon_rencontre,comte_refus,bibliotheque_vue,servantes_vaincues,daybreak_trouve,passage_gagne': ['0,4', '-5,1', '6,3', '0,-4'],
  'souterrain&comte=acceptee&drapeaux=comte_refus,lucy_lit_daybreak,freres_vanish_vaincus': ['0,3', '3,-1'],
  'residence&comte=acceptee&drapeaux=passage_gagne': ['-20.5,18', '-5,16', '15,16', '-12,6', '10,6', '-18,-3', '0,-3', '18,-3', '-18,-17', '0,-17', '18,-17'],
  auberge: ['0,3', '-4,2', '4,-2'],
  vetements: ['0,3.5', '-3,1', '3.8,2.5'],
  guilde: ['0,12', '-9,3', '0,3', '4,-9'],
  restaurant: ['-6,0', '6,0'],
  magie: ['0,4', '-4,0', '4,0'],
  equipement: ['0,4', '-4,1.5', '4,1.5', '0,-3'],
  'appartement&drapeaux=mage_rentre,appartement_lucy&equipe=natsu,happy,lucy': ['0,4', '-3,1', '3,1.5', '1,-3'],
  cabane: ['0.3,-0.9', '3.8,-1.6', '-3.8,-2', '0,4.5'],
  cascade: ['0,20', '0,10', '0,-2.6', '-8,2', '8,2'],
  bateau: ['0,2'],
  hakobe: ['0,31', '-7,5', '7,-12', '17,-18', '3,-24', '-6,-31', '0,-45', '0,-50'],
  hauteurs: ['0,31', '-6,19', '8,1', '0,-18', '0,-28', '3,-33'],
  grotte: ['0,19', '0,-22'],
  foret: ['0,27', '-6,16', '-17,12', '8,-4', '18,-9', '-7,-27', '0,-39', '0,-45'],
  foret_fond: ['0,27', '8,16', '17,12', '-8,0', '-19,-15', '-2,-19', '7,-26', '0,-38', '4,-44'],
};

const [lieu, dossier, ...points] = process.argv.slice(2);
const visites = lieu === 'tour' ? Object.entries(TOUR) : [[lieu, points]];
if (!lieu || !dossier || !visites[0][1].length) {
  console.error('Usage : captures.mjs <lieu> <dossier> "x,z" ["x,z" …]   ou   captures.mjs tour <dossier>');
  process.exit(1);
}

async function visiter(lieu, points) {
  // Un navigateur par lieu : chacun dessine sur son propre cœur.
  const navigateur = await lancerNavigateur();
  try {
    const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(process.env.ZOOM ?? 1) });
    page.on('pageerror', (e) => console.error('Erreur dans le jeu :', e.message));
    await page.goto(`${process.env.JEU ?? 'http://localhost:5173/'}?monde=fairy&lieu=${lieu}`);
    await page.waitForFunction(() => window.__exploration, null, { timeout: 90000 });
    await page.addStyleTag({ content: '.dialogue { display: none !important; }' }); // la bulle cacherait le bas de l'image
    // Pas de combat ni de sortie pendant les photos : on reste dans ce lieu.
    await page.evaluate(() => (window.__exploration.api.partir = () => {}));
    for (const point of points) {
      const [x, z] = point.split(',').map(Number);
      await page.evaluate(([px, pz]) => window.__exploration.api.placerJoueur(px, pz, 'bas'), [x, z]);
      // Six secondes de jeu d'un coup, sans les dessiner : la caméra a rejoint le joueur, les maisons se sont effacées.
      await page.evaluate(async () => {
        for (let k = 0; k < 120; k++) window.__exploration.avancer(0.05);
        for (let k = 0; k < 3; k++) await new Promise((suite) => requestAnimationFrame(suite));
      });
      const bloque = await page.evaluate(
        async ([px, pz]) => (await import('/src/engine/collisions.js')).bloque(px, pz, window.__exploration.carte),
        [x, z],
      );
      const fichier = join(dossier, `${lieu.split('&')[0]}_${x}_${z}.png`);
      await page.screenshot({ path: fichier });
      console.log(fichier, bloque ? '⚠ endroit inaccessible au joueur : choisir un autre point' : '');
    }
  } finally {
    await navigateur.close();
  }
}

mkdirSync(dossier, { recursive: true });
// Trois lieux à la fois : plus vite, sans surcharger la machine.
const file = [...visites];
await Promise.all(
  [1, 2, 3].map(async () => {
    while (file.length) await visiter(...file.shift());
  }),
);
