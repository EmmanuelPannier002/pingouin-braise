/**
 * Une cinématique : des plans filmés (caméra qui bouge, secousses, éclairs), des répliques en bas de l'écran et un
 * bouton « Passer ». Elle ne connaît aucun univers : le monde fournit les plans et les textes.
 *
 *   const film = creerCinematique(jeu, { premierPlan: { scene, camera }, jouer: async (c) => { … }, surFin, textes });
 *
 * Tout suit la boucle de jeu (pas de setTimeout) : si on passe ou si on quitte, rien ne continue derrière.
 */
import * as THREE from 'three';
import { Animateur, lineaire } from './animateur.js';
import { el } from './exploration.js';

/** Temps de lecture d'une réplique, en secondes, avant de passer seule à la suivante (un clic va plus vite). */
export const dureeReplique = (texte) => Math.min(8, 1.8 + texte.length * 0.06);

/** Accélère puis ralentit : pour les mouvements de caméra. */
export const adoucirDeuxBouts = (t) => t * t * (3 - 2 * t);

/**
 * @param {import('./jeu.js').Jeu} jeu
 * @param {{ premierPlan: { scene, camera, flou? }, jouer(c): Promise<void>, surFin(attendre: () => void): void,
 *           textes: { passer, suivant, attente }, mettreAJour?(dt), liberer?() }} o
 *   surFin est appelée une seule fois, à la fin ou quand on passe. Elle reçoit `attendre()`, qui affiche `textes.attente`
 *   (jeu à 2 : l'autre joueur n'a pas fini).
 */
export function creerCinematique(jeu, o) {
  const animateur = new Animateur();
  let ui = null;
  let finie = false;
  let replique = null; // { reste, suivante() }
  let secousse = { force: 0, duree: 1, reste: 0 };
  let temps = 0;
  let { camera } = o.premierPlan;
  const regard = { position: camera.position.clone(), cible: new THREE.Vector3() };

  function finir() {
    if (finie) return;
    finie = true;
    animateur.vider();
    replique = null;
    ui?.dialogue.replaceChildren();
    if (ui) ui.dialogue.hidden = ui.passer.hidden = true;
    o.surFin(() => ui?.racine.append(el('div', 'cinematique-attente', o.textes.attente)));
  }

  const c = {
    animateur,
    /** Pose la caméra : position et point regardé, [x, y, z]. */
    cadrer(position, cible) {
      regard.position.set(...position);
      regard.cible.set(...cible);
    },
    /** Déplace la caméra en douceur jusqu'à ce cadrage. */
    async filmer(position, cible, duree, adoucir = adoucirDeuxBouts) {
      const de = { position: regard.position.clone(), cible: regard.cible.clone() };
      const vers = { position: new THREE.Vector3(...position), cible: new THREE.Vector3(...cible) };
      await animateur.interpoler(duree, (t) => {
        regard.position.lerpVectors(de.position, vers.position, t);
        regard.cible.lerpVectors(de.cible, vers.cible, t);
      }, adoucir);
    },
    /** Passe à un autre décor, avec sa propre caméra. */
    couper(plan) {
      camera = plan.camera;
      jeu.rendu.utiliser(plan.scene, plan.camera);
      jeu.rendu.reglerFlou(...(plan.flou ?? [0.5, 1]));
    },
    /** La caméra tremble, de moins en moins fort. */
    secouer(force, duree) {
      secousse = { force, duree, reste: duree };
    },
    /** Voile de couleur sur l'image : opacité `de` → `vers`. */
    async voiler(couleur, de, vers, duree) {
      ui.voile.style.background = couleur;
      await animateur.interpoler(duree, (t) => (ui.voile.style.opacity = String(de + (vers - de) * t)), lineaire);
    },
    /** Affiche des répliques [{ qui, texte }] l'une après l'autre. */
    async dire(lignes) {
      for (const { qui, texte } of lignes) {
        ui.dialogue.replaceChildren(el('div', 'dialogue-qui', qui), el('div', 'dialogue-texte', texte), el('div', 'dialogue-suite', `${o.textes.suivant} ▸`));
        ui.dialogue.hidden = false;
        await new Promise((resoudre) => (replique = { reste: dureeReplique(texte), suivante: resoudre }));
      }
      ui.dialogue.hidden = true;
    },
  };

  function avancer() {
    const r = replique;
    replique = null;
    r?.suivante();
  }

  return {
    scene: o.premierPlan.scene,
    camera: o.premierPlan.camera,
    demarrer() {
      ui = { racine: el('div', 'cinematique'), voile: el('div', 'cinematique-voile'), dialogue: el('div', 'dialogue'), passer: el('button', 'commande cinematique-passer', o.textes.passer) };
      ui.dialogue.hidden = true;
      ui.racine.append(ui.voile, el('div', 'cinematique-bande haut'), el('div', 'cinematique-bande bas'), ui.dialogue, ui.passer);
      // On peut toucher n'importe où pour lire la suite.
      ui.racine.addEventListener('click', avancer);
      ui.passer.addEventListener('click', (e) => {
        e.stopPropagation();
        finir();
      });
      jeu.ui.append(ui.racine);
      jeu.rendu.reglerFlou(...(o.premierPlan.flou ?? [0.5, 1]));
      jeu.entrees.surTouche = (e) => {
        if (e.repeat) return;
        if (e.key === 'Escape') finir();
        else if (jeu.entrees.est(e, 'valider')) {
          e.preventDefault(); // sinon Entrée appuierait aussi sur le bouton « Passer »
          avancer();
        }
      };
      o.jouer(c).then(finir);
    },
    mettreAJour(dt) {
      temps += dt;
      animateur.mettreAJour(dt);
      o.mettreAJour?.(dt, camera);
      if (replique && (replique.reste -= dt) <= 0) avancer();
      camera.position.copy(regard.position);
      if (secousse.reste > 0) {
        const f = (secousse.force * secousse.reste) / secousse.duree;
        secousse.reste -= dt;
        camera.position.x += Math.sin(temps * 53) * f;
        camera.position.y += Math.sin(temps * 71 + 1) * f * 0.7;
      }
      camera.lookAt(regard.cible);
    },
    quitter() {
      finie = true;
      animateur.vider();
      o.liberer?.();
    },
  };
}
