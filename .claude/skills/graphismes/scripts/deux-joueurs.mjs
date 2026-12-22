/**
 * Joue un combat à deux de bout en bout, dans deux pages reliées en local, et vérifie que les deux joueurs voient
 * exactement le même combat à chaque tour, la même fin et la même partie après.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node .claude/skills/graphismes/scripts/deux-joueurs.mjs --combat colosse_3 --niveau 5
 *   node .claude/skills/graphismes/scripts/deux-joueurs.mjs --ennemis mini_yeti,ours_blanc --lieu hakobe --sortie /tmp/duo
 *
 *   mêmes options que combat.mjs ; --sortie (facultatif) : une capture de chaque joueur à la fin
 *   --commandes "Magie>Poing de feu,Invocation>Clé d'or>Tauros"  essayées avant « Attaque » dès qu'elles sont possibles
 *
 * Il passe par le vrai salon (lien d'invitation), pas par la fenêtre « Qui joue qui ? » des combats de l'histoire :
 * si elle a changé, l'essayer à la main.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { accelerateur, ADRESSE, lancerNavigateur, lireOptions, ouvrirPage, preparerEquipe } from './commun.mjs';

const o = lireOptions(['sortie', 'combat', 'ennemis', 'lieu', 'equipe', 'niveau', 'cles', 'commandes']);
if (!o.combat && !o.ennemis) {
  console.error('Usage : deux-joueurs.mjs --combat <id> | --ennemis a,b [--lieu hakobe] [--equipe …] [--niveau n] [--cles …] [--commandes …]');
  process.exit(1);
}
const chemins = (o.commandes ?? '').split(',').filter(Boolean).map((c) => c.split('>').map((x) => x.trim()));

/** Dans la page : garde l'état de fin de chaque tour (pendant les animations, il ne bouge plus). */
function enregistrer() {
  window.__tours = {};
  window.__test.chaqueImage = () => {
    const etat = window.pingouinDebug?.etat;
    if (!etat) return;
    window.__tours[etat.tour] = JSON.stringify(etat.unites.map((u) => [u.id, u.pv, u.pm, u.statuts, Math.round(u.attente * 1000)]));
    window.__tour = etat.tour;
  };
}

/** Dans la page : joue le tour si c'est à ce joueur. Renvoie ce qu'il a choisi, ou null. */
function jouerTour(chemins) {
  const menu = document.querySelector('.combat-commandes');
  if (!menu || menu.hidden) return null;
  const nom = (b) => b.querySelector('.commande-nom')?.textContent;
  const boutons = () => [...menu.querySelectorAll('.commandes-liste button')];
  const titre = () => menu.querySelector('.commandes-titre')?.textContent;
  const acteur = titre();
  const cliquer = (texte) => {
    const b = boutons().find((x) => nom(x) === texte && !x.disabled);
    b?.click();
    return Boolean(b);
  };
  const viser = () => {
    if (!menu.hidden) boutons().find((b) => !b.disabled)?.click();
  };
  for (const chemin of chemins) {
    const complet = chemin.every((etape) => cliquer(etape));
    if (complet) {
      viser();
      return `${acteur} : ${chemin.join(' > ')}`;
    }
    // Chemin impossible ce tour-ci : retour au menu principal.
    for (let k = 0; k < 4 && titre() !== acteur; k++) menu.querySelector('.retour')?.click();
  }
  // Personne à frapper (Bora s'est envolé) et plus de PM : la défense, sinon il tourne en rond dans les menus.
  if (!cliquer('Attaque') && !cliquer('Défense')) boutons().find((b) => !b.disabled)?.click();
  viser();
  return `${acteur} : Attaque`;
}

const navigateur = await lancerNavigateur();
const erreurs = [];
const echec = (texte) => {
  erreurs.push(texte);
  console.error(`✗ ${texte}`);
};
try {
  const contexte = await navigateur.newContext({ viewport: { width: 960, height: 540 } });
  await contexte.addInitScript(accelerateur);
  const hote = await ouvrirPage(contexte, 'hôte', erreurs);
  await hote.goto(`${ADRESSE}?monde=fairy&reseau=local&debug`);
  await hote.getByRole('button', { name: /Nouvelle partie à 2/ }).click({ timeout: 90000 });
  const lien = await hote.locator('.salon-lien input').inputValue({ timeout: 60000 });
  const invite = await ouvrirPage(contexte, 'invité', erreurs);
  await invite.goto(`${lien}&debug`);
  await hote.getByRole('button', { name: /Commencer la partie/ }).click({ timeout: 90000 });
  const deux = [hote, invite];
  await Promise.all(deux.map((p) => p.waitForFunction(() => window.__exploration, null, { timeout: 90000 })));
  console.log('✓ salon, puis arrivée des deux joueurs');
  await Promise.all(deux.map((p) => p.evaluate(() => (window.__test.rapide = true))));
  await hote.waitForTimeout(1500);

  await hote.evaluate(preparerEquipe, {
    equipe: (o.equipe ?? 'natsu,happy,lucy').split(','),
    niveau: Number(o.niveau ?? 5),
    cles: o.cles?.split(',') ?? (o.combat === 'colosse_2' ? ['cle_tonnecorne', 'cle_plue'] : undefined),
  });
  await Promise.all(deux.map((p) => p.evaluate(enregistrer)));
  const [nom, params] = o.combat
    ? ['histoire', { combat: o.combat, graine: 1 }]
    : ['rencontre', { ennemis: o.ennemis.split(','), graine: 1, position: { x: 0, z: 0 }, retour: o.lieu && { nom: o.lieu, params: {} } }];
  await hote.evaluate(([n, p]) => void window.__aller(n, p), [nom, params]);
  await Promise.all(deux.map((p) => p.waitForSelector('.combat', { state: 'attached', timeout: 45000 })));

  // Chacun joue ses personnages, jusqu'à l'écran de fin des deux côtés.
  const joues = [{}, {}];
  let bouge = Date.now();
  let repere = '';
  for (;;) {
    for (const [k, page] of deux.entries()) {
      const choix = await page.evaluate(jouerTour, chemins);
      if (choix) joues[k][choix] = (joues[k][choix] ?? 0) + 1;
    }
    const etats = await Promise.all(deux.map((p) => p.evaluate(() => [window.__tour ?? 0, Boolean(document.querySelector('.combat-fin'))])));
    if (etats.every(([, fini]) => fini)) break;
    if (JSON.stringify(etats) !== repere) {
      repere = JSON.stringify(etats);
      bouge = Date.now();
    } else if (Date.now() - bouge > 45000) {
      echec(`combat bloqué : hôte au tour ${etats[0][0]}, invité au tour ${etats[1][0]}`);
      break;
    }
    await hote.waitForTimeout(60);
  }
  console.log('Hôte   :', joues[0], '\nInvité :', joues[1]);
  if (!Object.keys(joues[1]).length) echec("l'invité n'a jamais joué : le test ne prouve rien (essayer une autre équipe)");

  const [a, b] = await Promise.all(deux.map((p) => p.evaluate(() => window.__tours)));
  const communs = Object.keys(a).filter((t) => b[t] && t !== '0');
  const ecart = communs.find((t) => a[t] !== b[t]);
  if (ecart) echec(`les deux combats diffèrent dès le tour ${ecart}\n  hôte   ${a[ecart]}\n  invité ${b[ecart]}`);
  else console.log(`✓ ${communs.length} tours identiques des deux côtés`);

  if (o.sortie) {
    mkdirSync(o.sortie, { recursive: true });
    for (const [k, page] of deux.entries()) {
      await page.evaluate(() => (window.__test.rapide = false));
      await page.waitForTimeout(1200);
      await page.screenshot({ path: join(o.sortie, `${['hote', 'invite'][k]}.png`) });
      await page.evaluate(() => (window.__test.rapide = true));
    }
  }

  if (!erreurs.length) {
    const titres = await Promise.all(deux.map((p) => p.locator('.combat-fin h2').textContent()));
    if (titres[0] !== titres[1]) echec(`fins différentes : ${titres.join(' / ')}`);
    else console.log(`✓ même fin : ${titres[0]}`);
    // Le premier clic peut seulement passer l'animation de l'expérience : on insiste jusqu'à quitter l'écran de fin.
    for (let k = 0; k < 20 && (await hote.evaluate(() => (document.querySelector('.combat-fin button')?.click(), Boolean(document.querySelector('.combat-fin'))))); k++) await hote.waitForTimeout(300);
    await Promise.all(deux.map((p) => p.waitForFunction(() => !document.querySelector('.combat'), null, { timeout: 60000 })));
    await hote.waitForTimeout(2500);
    const parties = await Promise.all(deux.map((p) => p.evaluate(() => JSON.stringify([window.__partie.equipe, window.__partie.heros, window.__partie.guilde, window.__partie.histoire]))));
    if (parties[0] !== parties[1]) echec(`après le combat, les deux parties diffèrent\n  hôte   ${parties[0]}\n  invité ${parties[1]}`);
    else console.log('✓ même partie après le combat (équipe, niveaux, PV, joyaux, histoire)');
  }
} finally {
  await navigateur.close();
}
console.log(erreurs.length ? `\n✗ ${erreurs.length} problème(s)` : '\n✓ Tout est identique pour les deux joueurs');
process.exitCode = erreurs.length ? 1 : 0;
