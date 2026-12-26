/** Outils communs aux scripts de ce dossier : navigateur sans écran, et jeu accéléré. */
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

export const ADRESSE = process.env.JEU ?? 'http://localhost:5173/';

/** Playwright n'est pas une dépendance du jeu : il est cherché dans le projet, puis dans les paquets globaux. */
export function chargerPlaywright() {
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

export function lancerNavigateur() {
  return chargerPlaywright().chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'],
  });
}

/**
 * À donner à contexte.addInitScript : ajoute window.__test = { rapide, chaqueImage }.
 * rapide : le jeu avance de 50 ms par image, sans rien dessiner et sans attendre l'écran (beaucoup plus vite que
 * la vraie vitesse). À remettre à false avant une capture.
 */
export function accelerateur() {
  const T = (window.__test = { rapide: false, chaqueImage: null });
  const vraie = window.requestAnimationFrame.bind(window);
  let temps = 0;
  let dernier = performance.now();
  window.requestAnimationFrame = (fn) => {
    const image = (pas) => {
      temps = Math.max(temps + pas, performance.now());
      dernier = performance.now();
      fn(temps);
      T.chaqueImage?.();
    };
    return T.rapide ? setTimeout(() => image(50), 0) : vraie(() => image(Math.min(50, performance.now() - dernier)));
  };
  const gl = WebGL2RenderingContext.prototype;
  for (const nom of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear', 'blitFramebuffer']) {
    const dessiner = gl[nom];
    gl[nom] = function (...args) {
      if (!T.rapide) dessiner.apply(this, args);
    };
  }
}

/** Pages d'un même navigateur (même mémoire, même réseau local), avec leurs erreurs affichées et comptées. */
export async function ouvrirPage(contexte, nom, erreurs = []) {
  const page = await contexte.newPage();
  page.on('pageerror', (e) => {
    erreurs.push(e.message);
    console.error(`Erreur dans le jeu (${nom}) :`, e.message);
  });
  page.on('console', (m) => {
    // Une erreur de shader n'arrive pas dans « pageerror ».
    if (m.type() !== 'error' || /Failed to load resource/.test(m.text())) return;
    erreurs.push(m.text());
    console.error(`Console (${nom}) :`, m.text().slice(0, 300));
  });
  return page;
}

/** Dans la page : règle l'équipe, son niveau (PV et PM pleins), les clés de Lucy et des drapeaux de l'histoire. À passer à page.evaluate. */
export async function preparerEquipe({ equipe, niveau, cles, drapeaux }) {
  const { XP_NIVEAUX } = await import('/src/progression/progression.js');
  const { chargerDonnees, exporterDonnees } = await import('/src/worlds/fairy/partie.js');
  const p = window.__partie;
  if (equipe) p.equipe = equipe;
  for (const d of drapeaux?.split(',') ?? []) p.histoire[d] = true;
  if (niveau) {
    // Les PV sont ramenés à leur maximum au début du combat.
    for (const id of Object.keys(p.heros)) p.heros[id] = { ...p.heros[id], niveau, xp: XP_NIVEAUX[niveau - 1], pv: 9999, pm: 9999 };
  }
  if (cles) p.heros.lucy = { ...p.heros.lucy, equipement: cles };
  // Recharger la partie met les esprits des clés portées au niveau de Lucy, comme dans le jeu.
  chargerDonnees({ ...exporterDonnees(), esprits: undefined });
}

/** « Magie>Poing de feu,Invocation>Clé d'or>Tauros » : la liste des chemins à essayer dans les menus. */
export const lireCommandes = (texte) => (texte ?? '').split(',').filter(Boolean).map((c) => c.split('>').map((x) => x.trim()));

/** Dans la page : joue le tour si c'est à ce joueur. Renvoie ce qu'il a choisi, ou null. À passer à page.evaluate. */
export function jouerTour(chemins) {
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

/** Lecture simple des options : --nom valeur. */
export function lireOptions(noms) {
  const args = process.argv.slice(2);
  const o = {};
  for (let i = 0; i < args.length; i += 2) {
    const nom = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !noms.includes(nom) || args[i + 1] === undefined) throw new Error(`Option inconnue ou sans valeur : ${args[i]} (options : --${noms.join(', --')})`);
    o[nom] = args[i + 1];
  }
  return o;
}
