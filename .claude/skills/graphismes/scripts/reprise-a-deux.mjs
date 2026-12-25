/**
 * Vérifie que deux joueurs se retrouvent toujours, avec la vraie connexion (WebRTC) et deux navigateurs séparés.
 *
 *   npm install --prefix /tmp/pairs peer && node /tmp/pairs/node_modules/.bin/peerjs --port 9000 --host 127.0.0.1
 *   VITE_PAIRS=9000 npm run dev -- --port 5173
 *   node .claude/skills/graphismes/scripts/reprise-a-deux.mjs --suite reprise     (ou : combat, choix, chenille)
 *
 * reprise : quitter et reprendre, liste de l'ami, plusieurs onglets, lien ouvert avant l'hôte.
 * combat  : ami qui recharge pendant « Qui joue qui ? », puis en plein combat ; l'hôte finit seul et l'ami revient.
 * choix   : « Qui joue qui ? » au salon, dans le menu et avant un combat ; --sortie <dossier> : une capture de chaque écran.
 * chenille : en promenade, chaque personnage suit le joueur qui l'a pris, et court vers l'autre quand on le lui donne.
 */
import { join } from 'node:path';
import { accelerateur, ADRESSE, jouerTour, lancerNavigateur, lireOptions, ouvrirPage } from './commun.mjs';

const { suite = 'reprise', sortie } = lireOptions(['suite', 'sortie']);
const navigateur = await lancerNavigateur();
const erreurs = [];
const debut = Date.now();
const verifier = (bon, texte) => {
  if (!bon) erreurs.push(texte);
  console.log(`${Math.round((Date.now() - debut) / 1000)} s ${bon ? '✓' : '✗'} ${texte}`);
};
const vrai = (page, fn, delai = 30000) => page.waitForFunction(fn, null, { timeout: delai }).then(() => true, () => false);
const connecte = () => /connectés/.test(document.querySelector('.salon-etat')?.textContent ?? '');
const enJeu = () => /À 2/.test(document.querySelector('.bandeau-duo')?.textContent ?? '');
const remplacee = () => /autre page/.test(document.querySelector('.bandeau-duo')?.textContent ?? '');
const enCombat = () => Boolean(document.querySelector('.combat'));
const patiente = () => /plein combat/.test(document.querySelector('.salon-etat')?.textContent ?? '');
const choix = () => Boolean(document.querySelector('.vote-lucy'));
const personnages = (page) => page.evaluate(() => [...document.querySelectorAll('.panneau-joueurs .fiche-nom')].map((n) => n.firstChild.textContent));

async function navigateurSepare() {
  const contexte = await navigateur.newContext({ viewport: { width: 800, height: 450 } });
  await contexte.addInitScript(accelerateur);
  await contexte.addInitScript(() => (window.__test.rapide = true));
  return contexte;
}
/** Une page neuve sur la liste des parties, puis « Reprendre » (hôte) ou « Rejoindre » (ami). */
async function ouvrirPartie(contexte, nom, bouton) {
  const page = await ouvrirPage(contexte, nom, erreurs);
  await page.goto(`${ADRESSE}?monde=fairy&debug`);
  await page.getByRole('button', { name: bouton }).click({ timeout: 60000 });
  return page;
}
/** « Natsu1 Happy2 » : qui joue qui, tel que cette page le montre. */
const attribue = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.joueurs-ligne')].map((l) => l.querySelector('.fiche-nom').firstChild.textContent + l.querySelector('.choisi').textContent.slice(-1)).join(' '));
const donner = async (page, heros, joueur) => {
  await page.evaluate(([h, j]) => {
    const ligne = [...document.querySelectorAll('.joueurs-ligne')].find((l) => l.querySelector('.fiche-nom').firstChild.textContent === h);
    ligne.querySelector(`.joueur-bouton.joueur-${j}`).click();
  }, [heros, joueur]);
  await page.waitForTimeout(500);
};
const pareil = async (deux, attendu, texte) => {
  const vus = await Promise.all(deux.map(attribue));
  verifier(vus.every((v) => v === attendu), `${texte} : ${vus.join(' | ')}`);
};
const photo = async (page, nom) => {
  if (!sortie) return;
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => (window.__test.rapide = false));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(sortie, `${nom}.png`) });
  await page.evaluate(() => (window.__test.rapide = true));
};
const promene = (page) => page.evaluate(() => [...document.querySelectorAll('.etiquette-joueur')].slice(0, 1).map((e) => e.textContent).join());
const commencer = async (hote, ami) => {
  await hote.getByRole('button', { name: /Commencer la partie/ }).click({ timeout: 30000 });
  return (await vrai(hote, enJeu)) && vrai(ami, enJeu);
};

try {
  const [chezHote, chezAmi] = [await navigateurSepare(), await navigateurSepare()];
  let hote = await ouvrirPartie(chezHote, 'hôte', /Nouvelle partie à 2/);
  const lien = await hote.locator('.salon-lien input').inputValue({ timeout: 30000 });
  let ami = await ouvrirPage(chezAmi, 'ami', erreurs);
  await ami.goto(lien);
  verifier(await vrai(ami, connecte), 'premier lien');
  verifier(await commencer(hote, ami), 'en jeu tous les deux');
  await hote.evaluate(() => {
    window.__partie.equipe = ['natsu', 'happy', 'lucy'];
    window.__aller('ville', { arrivee: 'auberge' });
  });
  await hote.waitForTimeout(3000);

  if (suite === 'chenille') {
    const deux = [hote, ami];
    const places = (page) => page.evaluate(() => Object.fromEntries(window.__exploration.personnages().map((p) => [p.id, p])));
    const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    /** Suit Lucy jusqu'à ce qu'elle soit près de `vers`, chez les deux ; note son plus grand saut d'une image à l'autre. */
    const releverSauts = (page) =>
      page.evaluate(async () => {
        const { bloque } = await import('/src/engine/collisions.js');
        const s = (window.__sauts = { max: 0, murs: 0 });
        let avant = null;
        const { avancer } = window.__exploration;
        const voir = () => {
          if (window.__sauts !== s || window.__exploration.avancer !== avancer) return;
          const p = window.__exploration.personnages().find((q) => q.id === 'lucy');
          if (avant) s.max = Math.max(s.max, Math.hypot(p.x - avant.x, p.z - avant.z));
          avant = p;
          if (bloque(p.x, p.z, window.__exploration.carte, 0.2)) s.murs++;
          requestAnimationFrame(voir);
        };
        voir();
      });
    const rejoint = async (vers, texte) => {
      const t = Date.now();
      let vus;
      for (let k = 0; k < 100; k++) {
        vus = await Promise.all(deux.map(places));
        if (vus.every((v) => ecart(v.lucy, v[vers]) < 2)) break;
        await hote.waitForTimeout(100);
      }
      const sauts = await Promise.all(deux.map((p) => p.evaluate(() => window.__sauts.max)));
      verifier(vus.every((v) => ecart(v.lucy, v[vers]) < 2), `${texte} (${((Date.now() - t) / 1000).toFixed(1)} s ; plus grand pas ${sauts.map((s) => s.toFixed(1)).join(' et ')})`);
      verifier(ecart(vus[0].lucy, vus[1].lucy) < 1.5, 'elle est au même endroit chez les deux');
      return Math.max(...sauts);
    };
    for (const p of deux) await p.evaluate(() => (window.__test.rapide = false));
    // Natsu (joueur 1) et Happy (joueur 2) s'éloignent ; Lucy suit le joueur 1.
    await ami.evaluate(async () => {
      const { bloque, chemin, ligneLibre } = await import('/src/engine/collisions.js');
      const { carte, api } = window.__exploration;
      const p = api.joueur.objet.position;
      // Une place où l'on peut aller à pied, mais pas en ligne droite : il faut contourner des maisons.
      const places = [];
      for (let x = -24; x <= 24; x += 2) for (let z = -24; z <= 24; z += 2) places.push({ x: p.x + x, z: p.z + z });
      const but = places.find((q) => Math.hypot(q.x - p.x, q.z - p.z) > 14 && !bloque(q.x, q.z, carte, 0.6) && !ligneLibre(p, q, carte) && chemin(p, q, carte));
      api.placerJoueur(but.x, but.z);
    });
    let v;
    const ecartes = () => v.every((q) => ecart(q.natsu, q.happy) > 8 && ecart(q.lucy, q.natsu) < 2) && ecart(v[0].happy, v[1].happy) < 0.1;
    for (let k = 0; k < 60 && !(v && ecartes()); k++) {
      await hote.waitForTimeout(150);
      v = await Promise.all(deux.map(places));
    }
    verifier(ecartes(), 'les joueurs sont loin, Lucy est avec le joueur 1');
    const avant = v[0];
    for (const p of deux) await releverSauts(p);
    for (const p of deux) await p.locator('button.bandeau-duo').dispatchEvent('click');
    await donner(hote, 'Lucy', 2);
    if (sortie) {
      for (const p of deux) await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Fermer|✕|×/.test(b.textContent))?.click());
      await hote.screenshot({ path: join(sortie, 'chenille-course.png') });
    }
    for (const p of deux) await p.evaluate(() => (window.__test.rapide = true));
    await rejoint('happy', 'Lucy donnée au joueur 2 : elle court le rejoindre');
    const murs = await Promise.all(deux.map((p) => p.evaluate(() => window.__sauts.murs)));
    verifier(murs[1] === 0, `elle contourne les maisons (images dans un mur : ${murs.join(' et ')})`);
    v = await Promise.all(deux.map(places));
    verifier(v.every((q) => ecart(q.natsu, avant.natsu) < 0.5 && ecart(q.happy, avant.happy) < 0.5), "les deux joueurs n'ont pas bougé");
    verifier(v[0].lucy.sorte === 'distant' && v[1].lucy.sorte === 'compagnon', 'c\'est le joueur 2 qui la fait marcher');
    if (sortie) await ami.screenshot({ path: join(sortie, 'chenille-arrivee.png') });
    // Le joueur 2 marche : elle suit.
    await ami.evaluate(() => window.__exploration.api.joueur.objet.position.x -= 3);
    await rejoint('happy', 'elle le suit quand il bouge');
    for (const p of deux) if (!(await p.locator('.joueurs-ligne').count())) await p.locator('button.bandeau-duo').dispatchEvent('click');
    for (let k = 0; k < 7; k++) await donner(k % 2 ? hote : ami, 'Lucy', k % 2 ? 2 : 1);
    const pas = await rejoint('natsu', 'sept clics de suite, d\'un joueur à l\'autre : elle finit chez le bon');
    verifier(pas < 4, 'elle court, sans jamais sauter d\'un endroit à l\'autre');
    // Le cas des captures : Natsu et Lucy au joueur 2, Happy au joueur 1.
    await donner(hote, 'Lucy', 2);
    await donner(hote, 'Natsu', 2);
    await donner(ami, 'Happy', 1);
    await pareil(deux, 'Natsu2 Happy1 Lucy2', 'Natsu et Lucy au joueur 2, Happy au joueur 1');
    await rejoint('natsu', 'Lucy suit Natsu, pas Happy');
    v = await Promise.all(deux.map(places));
    verifier(v[0].happy.sorte === 'joueur' && v[1].natsu.sorte === 'joueur' && v[1].lucy.sorte === 'compagnon', 'chacun dirige le sien');
    await hote.evaluate(() => window.__aller('guilde', {}));
    await hote.waitForTimeout(3000);
    for (const p of deux) await releverSauts(p);
    await rejoint('natsu', 'dans un autre lieu, elle suit toujours le joueur 2');
  } else if (suite === 'reprise') {
    await hote.close();
    hote = await ouvrirPartie(chezHote, 'hôte revenu', 'Reprendre');
    verifier((await vrai(hote, connecte)) && (await vrai(ami, connecte)), "l'hôte quitte puis reprend : l'ami, resté sur sa page, revient au salon tout seul");
    const onglet = await ouvrirPage(chezAmi, 'ami, 2e onglet', erreurs);
    await onglet.goto(lien);
    verifier((await vrai(onglet, connecte)) && (await vrai(ami, remplacee)), "l'ami rouvre le lien : l'ancien onglet laisse la place");
    await hote.waitForTimeout(5000);
    verifier(await hote.evaluate(connecte), 'la connexion reste stable');
    await ami.close();
    await hote.close();
    await onglet.close();
    ami = await ouvrirPartie(chezAmi, 'ami, par sa liste', 'Rejoindre');
    await ami.waitForTimeout(3000);
    verifier((await personnages(ami)).length === 0, "l'ami arrive le premier : pas de personnages tant qu'il n'a pas la partie");
    hote = await ouvrirPartie(chezHote, 'hôte revenu', 'Reprendre');
    verifier(await vrai(ami, connecte), "puis l'hôte reprend : connectés sans renvoyer de lien");
    verifier((await personnages(ami)).join() === 'Natsu,Happy,Lucy', "l'ami a les mêmes personnages que l'hôte");
    verifier(await commencer(hote, ami), 'en jeu tous les deux');
    const hote2 = await ouvrirPartie(chezHote, 'hôte, 2e onglet', 'Reprendre');
    verifier((await vrai(hote2, connecte)) && (await vrai(hote, remplacee)) && (await vrai(ami, connecte)), "l'hôte rouvre la partie dans un 2e onglet");
    await hote2.getByRole('button', { name: /Retour/ }).dispatchEvent('click');
    await hote2.getByRole('button', { name: 'Reprendre' }).click({ timeout: 30000 });
    verifier(await vrai(hote2, connecte), 'Retour puis Reprendre aussitôt');
  } else {
    if (suite === 'choix') {
      const deux = [hote, ami];
      for (const p of deux) await p.locator('button.bandeau-duo').dispatchEvent('click');
      await pareil(deux, 'Natsu1 Happy2 Lucy1', 'menu ouvert par « À 2 »');
      await donner(hote, 'Lucy', 2);
      await donner(hote, 'Natsu', 2);
      await donner(ami, 'Happy', 1);
      await pareil(deux, 'Natsu2 Happy1 Lucy2', "Lucy et Natsu au joueur 2, Happy au joueur 1");
      verifier((await promene(hote)) === 'Happy' && (await promene(ami)) === 'Natsu', 'chacun se promène avec le sien');
      await donner(ami, 'Lucy', 2);
      verifier((await promene(ami)) === 'Lucy', "un 2e clic change de promeneur");
      await photo(hote, 'menu');
      await donner(hote, 'Happy', 2);
      await pareil(deux, 'Natsu2 Happy2 Lucy2', 'tout au joueur 2, sans échange');
      await donner(ami, 'Happy', 1);
      await Promise.all([donner(hote, 'Lucy', 1), donner(ami, 'Natsu', 1)]);
      await pareil(deux, 'Natsu1 Happy1 Lucy1', 'clics en même temps');
      await donner(hote, 'Lucy', 2);
      await donner(hote, 'Natsu', 2);
    }
    await hote.evaluate(async () => {
      const { mission } = (await import('/content/fairy/hargeon.json')).default;
      window.__partie.histoire[mission] = 'ruines';
      window.__aller('port', { arrivee: 'ville' });
    });
    await vrai(hote, () => Object.values(window.__rodeurs ?? {}).flat().some((r) => r.def?.boss));
    await hote.waitForTimeout(3000);
    await hote.evaluate(() => {
      const bora = Object.values(window.__rodeurs).flat().find((r) => r.def?.boss);
      Object.assign(window.__exploration.api.joueur.objet.position, { x: bora.x, z: bora.z });
    });
    const passer = () => (document.querySelector('.dialogue:not([hidden])')?.click(), Boolean(document.querySelector('.vote-lucy')));
    for (let k = 0; k < 150 && !(await hote.evaluate(passer)); k++) await hote.waitForTimeout(100);
    verifier((await vrai(hote, choix)) && (await vrai(ami, choix)), '« Qui joue qui ? » chez les deux');
    if (suite === 'choix') {
      await pareil([hote, ami], 'Natsu2 Happy1 Lucy2', 'avant le combat : le même choix');
      await donner(ami, 'Happy', 2);
      await donner(hote, 'Lucy', 1);
      await pareil([hote, ami], 'Natsu2 Happy2 Lucy1', 'changé avant le combat');
      await photo(ami, 'avant-combat');
      await hote.getByText('Commencer le combat').dispatchEvent('click');
      await Promise.all([hote, ami].map((p) => vrai(p, enCombat)));
      const joues = [new Set(), new Set()];
      for (let k = 0; k < 900 && !(joues[0].size >= 1 && joues[1].size >= 2); k++) {
        for (const [n, p] of [hote, ami].entries()) {
          const c = await p.evaluate(jouerTour, []);
          if (c) joues[n].add(c.split(' : ')[0].replace('Tour de ', ''));
        }
        await hote.waitForTimeout(40);
      }
      verifier([...joues[0]].join() === 'Lucy' && [...joues[1]].sort().join() === 'Happy,Natsu', `en combat, joueur 1 : ${[...joues[0]]} ; joueur 2 : ${[...joues[1]]}`);
      await hote.close();
      hote = await ouvrirPartie(chezHote, 'hôte revenu', 'Reprendre');
      await vrai(hote, connecte);
      await vrai(ami, connecte);
      await pareil([hote, ami], 'Natsu2 Happy2 Lucy1', 'quitter et reprendre : le choix est gardé, au salon');
      await donner(ami, 'Natsu', 1);
      await pareil([hote, ami], 'Natsu1 Happy2 Lucy1', "l'ami change au salon");
      await photo(hote, 'salon');
      for (const h of ['Natsu', 'Happy', 'Lucy']) await donner(hote, h, 2);
      verifier(await commencer(hote, ami), 'en jeu tous les deux');
      await hote.waitForTimeout(2500);
      await hote.evaluate(() => window.__aller('rencontre', { ennemis: ['faux_mage_glace'], graine: 1, position: { x: 0, z: 0 } }));
      await Promise.all([hote, ami].map((p) => vrai(p, enCombat)));
      const fini = () => Boolean(document.querySelector('.combat-fin'));
      const seul = new Set();
      let hoteJoue = false;
      for (let k = 0; k < 900 && !((await hote.evaluate(fini)) && (await ami.evaluate(fini))); k++) {
        hoteJoue ||= Boolean(await hote.evaluate(jouerTour, []));
        const c = await ami.evaluate(jouerTour, []);
        if (c) seul.add(c.split(' : ')[0].replace('Tour de ', ''));
        await hote.waitForTimeout(40);
      }
      verifier(!hoteJoue && seul.size >= 2 && (await hote.evaluate(fini)), `le joueur 2 joue tout le monde (${[...seul]}), le joueur 1 regarde jusqu'à la fin`);
    } else {
    await ami.close();
    ami = await ouvrirPartie(chezAmi, 'ami revenu', 'Rejoindre');
    verifier(await vrai(ami, choix), "l'ami recharge : la fenêtre se rouvre chez lui");
    await hote.getByText('Commencer le combat').dispatchEvent('click');
    verifier((await vrai(hote, enCombat)) && (await vrai(ami, enCombat)), 'combat chez les deux');
    await ami.close();
    ami = await ouvrirPartie(chezAmi, 'ami revenu', 'Rejoindre');
    verifier(await vrai(ami, patiente), "l'ami recharge en plein combat : il patiente");
    for (let k = 0; k < 900 && !(await hote.evaluate(() => Boolean(document.querySelector('.combat-fin')))); k++) {
      await hote.evaluate(jouerTour, []);
      await hote.waitForTimeout(40);
    }
    verifier(await hote.evaluate(() => Boolean(document.querySelector('.combat-fin'))), "l'hôte finit le combat seul");
    for (let k = 0; k < 20 && (await hote.evaluate(() => (document.querySelector('.combat-fin button')?.click(), Boolean(document.querySelector('.combat-fin'))))); k++) await hote.waitForTimeout(300);
    verifier(await vrai(ami, enJeu), "l'ami le rejoint tout seul après le combat");
    }
  }
} catch (e) {
  erreurs.push(e.message);
  console.error('✗', e.message.slice(0, 500));
} finally {
  await navigateur.close();
}
console.log(erreurs.length ? `\n✗ ${erreurs.length} problème(s)\n${erreurs.join('\n').slice(0, 1500)}` : '\n✓ Tout marche');
process.exitCode = erreurs.length ? 1 : 0;
