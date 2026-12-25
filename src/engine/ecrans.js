/**
 * Écrans d'avant-partie, communs à tous les mondes :
 *  - le choix de la partie (reprendre une sauvegarde, nouvelle partie solo ou à 2) ;
 *  - le salon du jeu à 2 (lien d'invitation, choix des personnages).
 * Fond 3D léger (ciel étoilé) et interface en HTML.
 */
import * as THREE from 'three';
import { el } from './exploration.js';
import { panneauJoueurs } from './panneauJoueurs.js';

function fondEtoile() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141028);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 0, 10);
  const n = 500;
  const positions = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 60;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 40;
    positions[i * 3 + 2] = -Math.random() * 40;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const etoiles = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff2c0, size: 0.12 }));
  scene.add(etoiles);
  return { scene, camera, mettreAJour: (dt) => (etoiles.rotation.z += dt * 0.01) };
}

function date(ms) {
  return new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/**
 * Choix de la partie.
 * @param {object} o
 * @param {string} o.titre
 * @param {() => object[]} o.parties   sauvegardes : [{ id, nom, mode, modifiee, resume? }]
 * @param {(partie) => void} o.reprendre
 * @param {(mode: 'solo'|'duo', nom: string) => void} o.nouvelle
 * @param {(id) => void} o.supprimer
 * @param {(id) => void} [o.copier]   dupliquer une sauvegarde
 * @param {() => void} o.retour
 */
export function creerEcranParties(jeu, o) {
  const fond = fondEtoile();
  let ui = null;

  function dessiner() {
    ui.replaceChildren();
    const boite = el('div', 'menu ecran-parties');
    const haut = el('div', 'menu-haut');
    haut.append(el('h2', '', o.titre));
    const retour = el('button', 'menu-fermer', '← Hub');
    retour.addEventListener('click', o.retour);
    haut.append(retour);
    boite.append(haut);

    const nouvelles = el('div', 'parties-nouvelles');
    const nom = el('input', 'parties-nom');
    nom.placeholder = 'Nom de la partie (facultatif)';
    nom.maxLength = 40;
    const solo = el('button', 'menu-action gros', '▶ Nouvelle partie solo');
    const duo = el('button', 'menu-action gros', '👥 Nouvelle partie à 2');
    solo.addEventListener('click', () => o.nouvelle('solo', nom.value.trim()));
    duo.addEventListener('click', () => o.nouvelle('duo', nom.value.trim()));
    nouvelles.append(nom, solo, duo);
    boite.append(nouvelles);

    const parties = o.parties();
    boite.append(el('h3', 'parties-titre', parties.length ? 'Reprendre une partie' : 'Aucune partie sauvegardée pour l\'instant'));
    const liste = el('div', 'liste-objets');
    for (const p of parties) {
      const ligne = el('div', 'ligne-objet');
      const info = el('div', '', `${p.mode === 'duo' ? '👥 ' : ''}${p.nom}`);
      info.append(el('small', '', `${p.invite ? 'Partie de ton ami · ' : p.mode === 'duo' ? 'À 2, créée par toi · ' : 'Solo · '}${p.resume ?? ''} · ${date(p.modifiee)}`));
      const jouer = el('button', 'menu-action', p.invite ? 'Rejoindre' : 'Reprendre');
      jouer.addEventListener('click', () => o.reprendre(p));
      const suppr = el('button', 'menu-action', '🗑');
      suppr.title = 'Supprimer cette sauvegarde';
      suppr.addEventListener('click', () => {
        if (confirm(`Supprimer la partie « ${p.nom} » ? C'est définitif.`)) {
          o.supprimer(p.id);
          dessiner();
        }
      });
      const boutons = [info, jouer];
      if (o.copier) {
        const copier = el('button', 'menu-action', '⧉ Copier');
        copier.title = 'Dupliquer cette sauvegarde (la copie apparaît dans la liste)';
        copier.addEventListener('click', () => {
          o.copier(p.id);
          dessiner();
        });
        boutons.push(copier);
      }
      ligne.append(...boutons, suppr);
      liste.append(ligne);
    }
    boite.append(liste);
    ui.append(boite);
  }

  return {
    scene: fond.scene,
    camera: fond.camera,
    demarrer() {
      ui = el('div', 'menu-fond ecran');
      jeu.ui.append(ui);
      dessiner();
    },
    mettreAJour: fond.mettreAJour,
    quitter() {},
  };
}

/**
 * Fenêtre de choix de personnages en cours de partie (jeu à 2), par-dessus le jeu.
 * @param {{ titre, texte?, joueurs: () => object, role, commencer?, attente }} o  joueurs : voir panneauJoueurs
 * @returns {{ element, rafraichir(), fermer() }}
 */
export function creerChoixHeros(o) {
  const element = el('div', 'vote-lucy');
  function rafraichir() {
    const boite = el('div', 'fin-boite');
    boite.append(el('h2', '', o.titre));
    if (o.texte) boite.append(el('p', 'fin-detail', o.texte));
    boite.append(panneauJoueurs(o.joueurs()));
    if (o.role === 'hote') {
      const go = el('button', 'commande', o.commencer.texte);
      go.addEventListener('click', o.commencer.action);
      boite.append(go);
    } else boite.append(el('p', 'menu-note', o.attente));
    element.replaceChildren(boite);
  }
  rafraichir();
  return { element, rafraichir, fermer: () => element.remove() };
}

/**
 * Salon du jeu à 2 : l'hôte voit le lien à envoyer ; chacun choisit son personnage.
 * @param {object} o
 * @param {'hote'|'invite'} o.role
 * @param {string} o.titre
 * @param {string} [o.lien]                 lien d'invitation (hôte)
 * @param {() => object} o.joueurs         voir panneauJoueurs ; relu à chaque affichage
 * @param {() => { connecte, message? }} o.etat
 * @param {() => void} [o.commencer]       hôte : lancer la partie
 * @param {() => void} o.retour
 * @returns scène, avec rafraichir() à appeler quand l'état change
 */
export function creerSalon(jeu, o) {
  const fond = fondEtoile();
  let ui = null;

  function dessiner() {
    if (!ui) return;
    const e = o.etat();
    ui.replaceChildren();
    const boite = el('div', 'menu ecran-salon');
    const haut = el('div', 'menu-haut');
    haut.append(el('h2', '', o.titre));
    const retour = el('button', 'menu-fermer', '← Retour');
    retour.addEventListener('click', o.retour);
    haut.append(retour);
    boite.append(haut);

    if (o.role === 'hote') {
      const bloc = el('div', 'salon-lien');
      bloc.append(el('div', '', 'Envoie ce lien à ton ami : en l\'ouvrant, il rejoint cette partie. Ensuite, il la retrouve aussi dans sa liste de parties (« Rejoindre »).'));
      const champ = el('input', 'parties-nom');
      champ.value = o.lien;
      champ.readOnly = true;
      champ.addEventListener('focus', () => champ.select());
      const copier = el('button', 'menu-action', '📋 Copier le lien');
      copier.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(o.lien);
          copier.textContent = '✓ Copié !';
        } catch {
          champ.select();
        }
      });
      bloc.append(champ, copier);
      boite.append(bloc);
    }
    boite.append(
      el(
        'div',
        `salon-etat ${e.connecte ? 'ok' : ''}`,
        e.message ?? (e.connecte ? '● Vous êtes connectés !' : o.role === 'hote' ? '○ En attente de ton ami…' : '○ Connexion à la partie…'),
      ),
    );

    const joueurs = o.joueurs();
    // L'invité n'a pas encore reçu la partie : pas de personnages à montrer.
    if (joueurs.heros.length) boite.append(panneauJoueurs({ ...joueurs, actif: e.connecte }));

    if (o.role === 'hote') {
      const pret = e.connecte;
      const go = el('button', 'menu-action gros', pret ? '▶ Commencer la partie' : 'En attente de ton ami…');
      go.disabled = !pret;
      go.addEventListener('click', () => o.commencer());
      boite.append(go);
    } else {
      boite.append(el('p', 'menu-note', joueurs.heros.length ? 'Ton ami va lancer la partie.' : ''));
    }
    ui.append(boite);
  }

  return {
    scene: fond.scene,
    camera: fond.camera,
    rafraichir: dessiner,
    demarrer() {
      ui = el('div', 'menu-fond ecran');
      jeu.ui.append(ui);
      dessiner();
    },
    mettreAJour: fond.mettreAJour,
    quitter() {
      ui = null;
    },
  };
}
