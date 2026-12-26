/**
 * Joue toute la quête du comte Ebar, seul ou à deux : on va d'un point à l'autre, on lit, on gagne chaque combat (les ennemis n'ont
 * plus qu'un PV), et l'on vérifie que chaque étape de l'histoire est atteinte, dans l'ordre, sans erreur.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node outils/jeu/quete-comte.mjs                                    toute la quête (2 min ; en deux moitiés : --jusqua et --deja)
 *   node outils/jeu/quete-comte.mjs --jusqua passage_gagne
 *   node outils/jeu/quete-comte.mjs --deja passage_gagne --duo oui     reprend après cette étape
 */
import { accelerateur, ADRESSE, jouerTour, lancerNavigateur, lireOptions, ouvrirPage, preparerEquipe } from './commun.mjs';

const o = lireOptions(['jusqua', 'deja', 'duo']);
/** [drapeau attendu, lieu où l'on va le chercher, points [x, z] où l'on se tient tour à tour]. */
const ETAPES = [
  ['melon_rencontre', 'melon', [[-0.6, -1.4]]],
  ['tenue_servante', 'vetements', null],
  ['comte_refus', 'shirotsume', [[0, -24.8]]],
  ['servantes_vaincues', 'shirotsume', [[21.7, -35]]],
  ['daybreak_trouve', 'bibliotheque', [[-5.6, -0.6], [5.6, -0.6], [6.6, 4.2]]],
  ['passage_gagne', 'bibliotheque', null],
  ['cle_souterrain_ebar', 'residence', [[-24, -13.7]]],
  ['lucy_lit_daybreak', 'bibliotheque', [[-3.2, 1.1]]],
  ['freres_vanish_vaincus', 'souterrain', null],
  ['comte_ebar_vaincu', 'bibliotheque', null],
  ['vrai_livre', 'melon', [[-0.6, -1.4]]],
  ['comte_ebar_rendue', 'guilde', null],
];
/** Seul ce coup brise la garde du frère à la poêle. */
const POUR_LA_POELE = [['Magie de chasseur de dragon', "Poing d'acier du dragon"]];
const DEJA = { shirotsume_vue: true, comte_ebar: 'acceptee' };

const navigateur = await lancerNavigateur();
const erreurs = [];
const debut = Date.now();
const dire = (bon, texte) => {
  if (!bon) erreurs.push(texte);
  console.log(`${Math.round((Date.now() - debut) / 1000)} s ${bon ? '✓' : '✗'} ${texte}`);
};

/** Dans la page : fait avancer ce qui attend quelqu'un (combat, écran de fin, dialogue). Renvoie ce qu'elle a trouvé. */
function avancer(meneur) {
  const fin = document.querySelector('.combat-fin button');
  if (fin) return fin.click(), 'fin';
  if (document.querySelector('.combat')) {
    const etat = window.pingouinDebug?.etat;
    for (const u of etat?.unites ?? []) if (u.camp === 'ennemis' && u.pv > 1) u.pv = 1;
    return 'combat';
  }
  const vote = [...document.querySelectorAll('.vote-lucy button, .panneau-joueurs button')].find((b) => /combat|pr[êe]t|commencer|c'est parti|valider/i.test(b.textContent) && !b.disabled);
  if (vote) return vote.click(), 'vote';
  if ([...document.querySelectorAll('.dialogue')].some((d) => !d.hidden && d.textContent)) return 'dialogue';
  if (document.querySelector('.en-plan') || document.querySelector('.fondu-noir')) return 'scène';
  return meneur && window.__exploration ? 'libre' : 'attend';
}

try {
  const contexte = await navigateur.newContext({ viewport: { width: 640, height: 360 } });
  await contexte.addInitScript(accelerateur);
  const pages = [await ouvrirPage(contexte, 'hôte', erreurs)];
  const [hote] = pages;
  if (o.duo) {
    await hote.goto(`${ADRESSE}?monde=fairy&reseau=local&debug`);
    await hote.getByRole('button', { name: /Nouvelle partie à 2/ }).click({ timeout: 60000 });
    const lien = await hote.locator('.salon-lien input').inputValue({ timeout: 60000 });
    pages.push(await ouvrirPage(contexte, 'invité', erreurs));
    await pages[1].goto(`${lien}&debug`);
    await hote.getByRole('button', { name: /Commencer la partie/ }).click({ timeout: 60000 });
  } else await hote.goto(`${ADRESSE}?monde=fairy&lieu=guilde&debug`);
  await Promise.all(pages.map((p) => p.waitForFunction(() => window.__exploration && window.__aller, null, { timeout: 60000 })));
  await Promise.all(pages.map((p) => p.evaluate(() => (window.__test.rapide = true))));
  await hote.waitForTimeout(1200);
  await hote.evaluate(preparerEquipe, { equipe: ['natsu', 'lucy', 'happy'], niveau: 7 });

  const rang = (cle) => ETAPES.findIndex(([d]) => d === cle);
  const [premiere, derniere] = [o.deja ? rang(o.deja) + 1 : 0, o.jusqua ? rang(o.jusqua) : ETAPES.length - 1];
  const acquis = Object.fromEntries(ETAPES.slice(0, premiere).map(([d]) => [d, true]));
  if (acquis.tenue_servante) acquis.lucy_en_servante = true;
  await hote.evaluate((h) => Object.assign(window.__partie.histoire, h), { ...DEJA, mage_rentre: true, mage_parti: true, lucy_membre: true, appartement_lucy: true, ...acquis });
  const joyaux = await hote.evaluate(() => (window.__partie.guilde.joyaux = 5000));

  for (const [drapeau, lieu, points] of ETAPES.slice(premiere, derniere + 1)) {
    const atteint = () => hote.evaluate((c) => Boolean(window.__partie.histoire[c]), drapeau);
    const ici = await hote.evaluate(() => window.__partie.histoire && document.querySelector('.hub-titre')?.textContent);
    if (points) {
      const la = { bibliotheque: /Bibliothèque/, residence: /Résidence/, melon: /Kaby/, shirotsume: /Shirotsume/ }[lieu];
      if (!la.test(ici ?? '')) await hote.evaluate((l) => void window.__aller(l, {}), lieu);
    } else if (drapeau === 'tenue_servante') {
      await hote.evaluate(async () => {
        Object.assign(window.__partie.histoire, { tenue_servante: true, lucy_en_servante: true });
      });
    } else if (lieu === 'guilde' || drapeau === ETAPES[premiere][0]) await hote.evaluate((l) => void window.__aller(l, {}), lieu);
    const limite = Date.now() + 45000;
    let k = 0;
    let dernier = '';
    while (!(await atteint()) && Date.now() < limite) {
      const etats = await Promise.all(pages.map((p, i) => p.evaluate(avancer, i === 0)));
      if (etats.join() !== dernier && process.env.BAVARD) console.log('   ', drapeau, (dernier = etats.join()));
      for (const [i, e] of etats.entries()) {
        if (e === 'combat') await pages[i].evaluate(jouerTour, POUR_LA_POELE);
        if (e === 'dialogue') await pages[i].keyboard.press('Enter');
      }
      if (etats[0] === 'libre' && (points || lieu === 'guilde')) {
        const p = points ? points[Math.floor(k++ / 3) % points.length] : null;
        await hote.evaluate(async (q) => {
          const { api } = window.__exploration;
          const makarov = q ?? (() => { const f = api.pnjParId('makarov'); return [f.x, f.z + 1.4]; })();
          api.placerJoueur(...makarov, 'haut');
        }, p);
        await hote.waitForTimeout(120);
        await hote.keyboard.press('Enter');
      }
      await hote.waitForTimeout(80);
    }
    dire(await atteint(), drapeau);
    if (erreurs.length) break;
  }
  if (!erreurs.length && derniere === ETAPES.length - 1) dire(true, `joyaux : ${joyaux} → ${await hote.evaluate(() => window.__partie.guilde.joyaux)}`);
  if (pages[1]) {
    await hote.waitForTimeout(2500);
    const [a, b] = await Promise.all(pages.map((p) => p.evaluate(() => JSON.stringify([window.__partie.equipe, window.__partie.histoire, window.__partie.guilde]))));
    dire(a === b, 'même partie chez les deux joueurs');
    if (a !== b) console.log(`  hôte   ${a}\n  invité ${b}`);
  }
  if (erreurs.length) for (const [i, p] of pages.entries()) await p.evaluate(() => (window.__test.rapide = false)).then(() => p.waitForTimeout(1000)).then(() => p.screenshot({ path: `/tmp/quete-comte-${i}.png` }));
} finally {
  await navigateur.close();
}
console.log(erreurs.length ? `✗ ${erreurs.length} problème(s)` : '✓ La quête se joue jusqu\'au bout');
process.exitCode = erreurs.length ? 1 : 0;
