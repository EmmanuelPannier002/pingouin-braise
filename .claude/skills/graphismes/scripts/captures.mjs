/**
 * Photographie un lieu du jeu depuis la vraie caméra du joueur, à plusieurs endroits.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node .claude/skills/graphismes/scripts/captures.mjs <lieu> <dossier> "x,z" ["x,z" …]
 *
 *   node .claude/skills/graphismes/scripts/captures.mjs tour <dossier>     tous les lieux, aux points de TOUR
 *
 * lieu : ville, guilde, hargeon, port, restaurant, magie, bateau, foret, hakobe, carte. On peut y ajouter des paramètres : "port&etape=fin".
 * Playwright n'est pas une dépendance du jeu : il est cherché dans le projet, puis dans les paquets globaux.
 */
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** Points de la visite complète : à compléter quand un lieu change ou quand un bug a échappé à la visite. */
const TOUR = {
  ville: ['0,33', '0,16.5', '-14,21', '-22,24', '22,24', '22,5', '-24,-3', '0,8', '0,-10', '0,-30'],
  hargeon: ['0,20', '-20,2', '14,5', '-5,-8', '20,-6', '-13,-20', '0,-20', '18,-24'],
  port: ['0,24', '-15,8', '18,5', '-18,-10', '0,-35', '-20,-48', '0,-68'],
  carte: ['0,14', '-5,18', '12,12', '30,12', '-10,-46', '14,-8', '-85,8', '-60,-70', '-60,56'],
  guilde: ['0,12', '-9,3', '0,3', '4,-9'],
  restaurant: ['-6,0', '6,0'],
  magie: ['0,4', '-4,0', '4,0'],
  bateau: ['0,2'],
  hakobe: ['0,31', '-7,5', '7,-12', '17,-18', '0,-45', '0,-50'],
  foret: ['0,27', '-6,16', '-17,12', '8,-4', '18,-9', '-7,-27', '0,-38', '4,-45'],
};

const [lieu, dossier, ...points] = process.argv.slice(2);
const visites = lieu === 'tour' ? Object.entries(TOUR) : [[lieu, points]];
if (!lieu || !dossier || !visites[0][1].length) {
  console.error('Usage : captures.mjs <lieu> <dossier> "x,z" ["x,z" …]   ou   captures.mjs tour <dossier>');
  process.exit(1);
}

function chargerPlaywright() {
  const racines = [join(process.cwd(), 'x.js'), join(execSync('npm root -g').toString().trim(), 'x.js')];
  for (const racine of racines) {
    try {
      return createRequire(racine)('playwright');
    } catch {
      // On essaie la racine suivante.
    }
  }
  throw new Error('Playwright introuvable : npm install -g playwright');
}

const { chromium } = chargerPlaywright();
async function visiter(lieu, points) {
  // Un navigateur par lieu : chacun dessine sur son propre cœur.
  const navigateur = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.error('Erreur dans le jeu :', e.message));
    await page.goto(`${process.env.JEU ?? 'http://localhost:5173/'}?monde=fairy&lieu=${lieu}`);
    await page.waitForFunction(() => window.__exploration, null, { timeout: 90000 });
    await page.addStyleTag({ content: '.dialogue { visibility: hidden !important; }' }); // la bulle cacherait le bas de l'image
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
