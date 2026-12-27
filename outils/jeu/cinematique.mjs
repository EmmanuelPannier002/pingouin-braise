/**
 * Photographie une cinématique ou une scène de l'histoire du début à la fin, puis range tout sur des planches datées.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node outils/jeu/cinematique.mjs --lieu defaiteBora --sortie /tmp/film
 *   node outils/jeu/cinematique.mjs --lieu "hakobe&recit=enlevement&place=0,-43" --sortie /tmp/film --pas 0.25
 *
 *   --lieu     naufrage, defaiteBora, ou un lieu avec sa scène : "<lieu>&recit=<scène>&place=x,z" (&etape=…, &drapeaux=…, &equipe=…)
 *   --pas      une photo toutes les … secondes de jeu (0.5)
 *   --duree    arrêt au bout de … secondes de jeu (90) ; sinon, à la fin de la scène
 *   --agir     appuie sur Entrée au début, pour les scènes qu'on lance soi-même (sonner à une grille) : --agir oui
 *   --ecran    taille de la fenêtre (1280x720)
 *
 * Le temps du jeu est arrêté entre deux photos : même sur une machine lente, aucun mouvement n'est sauté.
 * Une réplique est validée dès qu'elle a été photographiée. Le temps affiché est donc celui des actions, pas de la lecture.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADRESSE, lancerNavigateur, lireOptions, ouvrirPage } from './commun.mjs';

const o = lireOptions(['lieu', 'sortie', 'pas', 'duree', 'ecran', 'agir']);
if (!o.lieu || !o.sortie) {
  console.error('Usage : cinematique.mjs --lieu <lieu[&recit=…&place=x,z]> --sortie <dossier> [--pas 0.5] [--duree 90] [--ecran 1280x720]');
  process.exit(1);
}
const pas = Number(o.pas ?? 0.5);
const duree = Number(o.duree ?? 90);
const [width, height] = (o.ecran ?? '1280x720').split('x').map(Number);
/** Sans réplique ni bandes de cinéma depuis ce temps, une scène jouée dans un lieu est finie (secondes de jeu). */
const SILENCE = 9;

mkdirSync(o.sortie, { recursive: true });
const erreurs = [];
const navigateur = await lancerNavigateur();
try {
  const page = await ouvrirPage(await navigateur.newContext({ viewport: { width, height } }), 'scène', erreurs);
  await page.clock.install();
  // Rien n'est dessiné entre deux photos.
  await page.addInitScript(() => {
    window.__muet = false;
    const gl = WebGL2RenderingContext.prototype;
    for (const nom of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear', 'blitFramebuffer']) {
      const dessiner = gl[nom];
      gl[nom] = function (...args) {
        if (!window.__muet) dessiner.apply(this, args);
      };
    }
  });
  await page.goto(`${ADRESSE}?monde=fairy&lieu=${o.lieu}`);
  await page.waitForFunction(() => window.__exploration || document.querySelector('.cinematique'), null, { timeout: 90000 });
  // Le saut ne compte que pour une image du jeu : le début de la scène n'est pas perdu.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 9000));
  const film = await page.evaluate(() => Boolean(document.querySelector('.cinematique')));

  const etat = () =>
    page.evaluate(() => {
      const d = [...document.querySelectorAll('.dialogue')].find((x) => !x.hidden && x.textContent);
      return {
        film: Boolean(document.querySelector('.cinematique')),
        plan: Boolean(document.querySelector('.en-plan')),
        fini: Boolean(document.querySelector('.cinematique-attente')),
        replique: d ? `${d.querySelector('.dialogue-qui')?.textContent || '(message)'} : ${d.querySelector('.dialogue-texte')?.textContent ?? d.textContent}` : '',
      };
    });
  if (o.agir) {
    await page.clock.runFor(400);
    await page.keyboard.press('Enter');
  }
  const photos = [];
  let parle = 0; // dernière fois que quelqu'un a parlé
  let entendu = false;
  let vue = '';
  // Les planches : 12 images par page, avec le temps et la réplique. Écrites au fur et à mesure : un long film se regarde pendant qu'il tourne.
  const vues = await navigateur.newPage({ viewport: { width: 1500, height: 1000 } });
  const echapper = (s) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
  let rangees = 0;
  const planche = async () => {
    const page12 = photos.slice(rangees, rangees + 12);
    if (!page12.length) return;
    const cases = page12.map((p) => `<figure><img src="data:image/jpeg;base64,${readFileSync(p.fichier).toString('base64')}"><figcaption><b>${p.temps.toFixed(2)} s</b> ${echapper(p.replique)}</figcaption></figure>`);
    await vues.setContent(`<style>body{margin:8px;background:#111;color:#eee;font:13px sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px 0}</style>${cases.join('')}`);
    const fichier = join(o.sortie, `planche_${rangees / 12 + 1}.png`);
    writeFileSync(fichier, await vues.screenshot({ fullPage: true }));
    console.log(fichier);
    rangees += 12;
  };
  for (let t = 0; t <= duree; t += pas) {
    // Le jeu avance d'une image à la fois, sans dessiner, sauf la dernière.
    await page.evaluate(() => (window.__muet = true));
    await page.clock.runFor(Math.max(0, pas * 1000 - 40));
    await page.evaluate(() => (window.__muet = false));
    await page.clock.runFor(40);
    const e = await etat();
    if (film && !e.film) break;
    const fichier = join(o.sortie, `${String(photos.length).padStart(3, '0')}.jpg`);
    await page.screenshot({ path: fichier, type: 'jpeg', quality: 80 });
    photos.push({ fichier, temps: t + pas, replique: e.replique });
    if (photos.length % 12 === 0) await planche();
    if (e.replique) {
      if (e.replique !== vue) console.log(`${(t + pas).toFixed(2).padStart(6)} s  ${e.replique}`);
      parle = t;
      entendu = true;
      vue = e.replique;
      await page.keyboard.press('Enter');
    } else if (e.plan) parle = t; // un long mouvement de caméra n'est pas la fin de la scène
    else if (!film && entendu && t - parle > SILENCE) break;
  }
  if (!entendu) console.log('⚠ aucune réplique : vérifier --lieu, la scène (recit) et ses drapeaux');

  await planche();
} finally {
  await navigateur.close();
}
if (erreurs.length) process.exitCode = 1;
