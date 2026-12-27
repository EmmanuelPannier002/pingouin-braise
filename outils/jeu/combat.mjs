/**
 * Photographie un combat : le menu ouvert, puis chaque pose de tous les combattants.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node outils/jeu/combat.mjs --sortie /tmp/combat --ennemis ours_blanc,tigre_sabre,mini_yeti --lieu hakobe
 *   node outils/jeu/combat.mjs --sortie /tmp/combat --combat colosse_3 --equipe natsu,happy,lucy --niveau 4
 *
 *   --combat <id>   combat de l'histoire, ou --ennemis a,b avec --lieu (port, hakobe, hauteurs, grotte ; sinon la clairière)
 *   --ecran 1920x540  taille de la fenêtre (1280x720) ; à essayer en large pour tout fond de combat
 *   --equipe a,b    (natsu,happy,lucy)   --niveau n (5)   --cles cle_tonnecorne,cle_plue (clés de Lucy)
 *   --commandes "Invocation>Clé d'or>Tauros"  joue d'abord ces commandes (les autres attaquent), puis photographie au menu suivant
 *   --drapeaux a,b   drapeaux de l'histoire (passage_gagne : Lucy lit pendant le combat)
 *   --poses menu,ko   seulement ces images
 *
 * Images : menu, attaque, magie, degats, affaibli, ko.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { accelerateur, ADRESSE, jouerTour, lancerNavigateur, lireCommandes, lireOptions, ouvrirPage, preparerEquipe } from './commun.mjs';

const o = lireOptions(['sortie', 'combat', 'ennemis', 'lieu', 'equipe', 'niveau', 'cles', 'drapeaux', 'ecran', 'commandes', 'poses']);
if (!o.sortie || (!o.combat && !o.ennemis)) {
  console.error('Usage : combat.mjs --sortie <dossier> --combat <id> | --ennemis a,b [--lieu hakobe] [--equipe …] [--niveau n] [--cles …]');
  process.exit(1);
}
mkdirSync(o.sortie, { recursive: true });
const navigateur = await lancerNavigateur();
const [width, height] = (o.ecran ?? '1280x720').split('x').map(Number);
const erreurs = [];
try {
  const contexte = await navigateur.newContext({ viewport: { width, height } });
  await contexte.addInitScript(accelerateur);
  const page = await ouvrirPage(contexte, 'combat', erreurs);
  await page.goto(`${ADRESSE}?monde=fairy&lieu=guilde&debug`);
  await page.waitForFunction(() => window.__exploration && window.__aller, null, { timeout: 90000 });
  await page.evaluate(() => (window.__test.rapide = true));
  await page.waitForTimeout(1200); // fin du fondu d'arrivée
  await page.evaluate(preparerEquipe, { equipe: (o.equipe ?? 'natsu,happy,lucy').split(','), niveau: Number(o.niveau ?? 5), cles: o.cles?.split(','), drapeaux: o.drapeaux });
  const [nom, params] = o.combat
    ? ['histoire', { combat: o.combat, graine: 1 }]
    : ['rencontre', { ennemis: o.ennemis.split(','), graine: 1, position: { x: 0, z: 0 }, retour: o.lieu && { nom: o.lieu, params: {} } }];
  await page.evaluate(([n, p]) => void window.__aller(n, p), [nom, params]);
  await page.waitForSelector('.combat-commandes:not([hidden]) button', { timeout: 90000 });
  let restent = lireCommandes(o.commandes);
  for (let k = 0; restent.length && k < 1200; k++) {
    const choix = await page.evaluate(jouerTour, restent);
    if (choix) restent = restent.filter((c) => !choix.endsWith(` : ${c.join(' > ')}`));
    await page.waitForTimeout(50);
  }
  if (restent.length) throw new Error(`Commandes jamais possibles : ${restent.map((c) => c.join('>')).join(', ')}`);
  await page.waitForSelector('.combat-commandes:not([hidden]) button', { timeout: 60000 });
  await page.evaluate(() => (window.__test.rapide = false));
  const poses = o.poses?.split(',');
  const photo = async (vue) => {
    if (poses && !poses.includes(vue)) return;
    await page.waitForTimeout(1500); // quelques vraies images, sans l'accélérateur
    const fichier = join(o.sortie, `${o.combat ?? o.ennemis.replaceAll(',', '+')}_${vue}.png`);
    await page.screenshot({ path: fichier });
    console.log(fichier);
  };
  await photo('menu');
  for (const [pose, image] of [['attaque', 1], ['magie', 2], ['degats', 0], ['affaibli', 0], ['ko', 3]]) {
    const sans = await page.evaluate(
      ([p, i]) =>
        Object.entries(window.pingouinDebug.visuels)
          .filter(([, v]) => (v.sprite.lignes.includes(p) ? (v.sprite.figer(p, i), false) : true))
          .map(([id]) => id),
      [pose, image],
    );
    if (sans.length) console.log(`(pas de ligne « ${pose} » : ${sans.join(', ')})`);
    await photo(pose);
  }
} finally {
  await navigateur.close();
}
if (erreurs.length) process.exitCode = 1;
