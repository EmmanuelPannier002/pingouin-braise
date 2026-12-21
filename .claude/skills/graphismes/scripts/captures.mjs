/**
 * Photographie un lieu du jeu depuis la vraie caméra du joueur, à plusieurs endroits.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node .claude/skills/graphismes/scripts/captures.mjs <lieu> <dossier> "x,z" ["x,z" …]
 *
 * lieu : ville, guilde, hargeon, port, restaurant, magie, bateau, carte. On peut y ajouter des paramètres : "port&etape=fin".
 * Playwright n'est pas une dépendance du jeu : il est cherché dans le projet, puis dans les paquets globaux.
 */
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [lieu, dossier, ...points] = process.argv.slice(2);
if (!lieu || !dossier || !points.length) {
  console.error('Usage : captures.mjs <lieu> <dossier> "x,z" ["x,z" …]');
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
const navigateur = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error('Erreur dans le jeu :', e.message));
  await page.goto(`${process.env.JEU ?? 'http://localhost:5173/'}?monde=fairy&lieu=${lieu}`);
  await page.waitForFunction(() => window.__exploration, null, { timeout: 90000 });
  await page.addStyleTag({ content: '.dialogue { visibility: hidden !important; }' }); // la bulle cacherait le bas de l'image
  mkdirSync(dossier, { recursive: true });
  for (const point of points) {
    const [x, z] = point.split(',').map(Number);
    await page.evaluate(([px, pz]) => window.__exploration.api.placerJoueur(px, pz, 'bas'), [x, z]);
    await page.waitForTimeout(6000); // la caméra glisse jusqu'au joueur (rendu lent sans carte graphique)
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
