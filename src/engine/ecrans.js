/**
 * Écrans d'avant-partie, communs à tous les mondes :
 *  - le choix de la partie (reprendre une sauvegarde, nouvelle partie solo ou à 2) ;
 *  - le salon du jeu à 2 (lien d'invitation, choix des personnages).
 * Fond 3D léger (ciel étoilé) et interface en HTML.
 */
import * as THREE from 'three';
import { el } from './exploration.js';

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
      info.append(el('small', '', `${p.mode === 'duo' ? 'À 2 · ' : 'Solo · '}${p.resume ?? ''} · ${date(p.modifiee)}`));
      const jouer = el('button', 'menu-action', 'Reprendre');
      jouer.addEventListener('click', () => o.reprendre(p));
      const suppr = el('button', 'menu-action', '🗑');
      suppr.title = 'Supprimer cette sauvegarde';
      suppr.addEventListener('click', () => {
        if (confirm(`Supprimer la partie « ${p.nom} » ? C'est définitif.`)) {
          o.supprimer(p.id);
          dessiner();
        }
      });
      ligne.append(info, jouer, suppr);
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
 * Salon du jeu à 2 : l'hôte voit le lien à envoyer ; chacun choisit son personnage.
 * @param {object} o
 * @param {'hote'|'invite'} o.role
 * @param {string} o.titre
 * @param {string} [o.lien]                 lien d'invitation (hôte)
 * @param {{ id, nom, couleur, portrait? }[]} o.heros
 * @param {() => { connecte, choix: { hote, invite }, message? }} o.etat
 * @param {(idHeros) => void} o.choisir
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
      bloc.append(el('div', '', 'Envoie ce lien à ton ami : en l\'ouvrant, il rejoint cette partie.'));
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

    boite.append(el('h3', 'parties-titre', 'Choisis ton personnage'));
    const cartes = el('div', 'salon-heros');
    const moi = e.choix[o.role];
    const autre = e.choix[o.role === 'hote' ? 'invite' : 'hote'];
    for (const h of o.heros) {
      const carte = el('button', `salon-carte${moi === h.id ? ' choisi' : ''}${autre === h.id ? ' pris' : ''}`);
      const portrait = el('div', 'fiche-portrait');
      if (h.portrait) portrait.style.backgroundImage = `url(${h.portrait})`;
      carte.append(portrait, el('div', 'fiche-nom', h.nom));
      carte.append(el('small', '', moi === h.id ? 'Toi' : autre === h.id ? 'Ton ami' : 'Libre'));
      carte.disabled = autre === h.id || !e.connecte;
      carte.addEventListener('click', () => o.choisir(h.id));
      cartes.append(carte);
    }
    boite.append(cartes);

    if (o.role === 'hote') {
      const pret = e.connecte && e.choix.hote && e.choix.invite;
      const go = el('button', 'menu-action gros', pret ? '▶ Commencer la partie' : 'En attente des deux choix…');
      go.disabled = !pret;
      go.addEventListener('click', () => o.commencer());
      boite.append(go);
    } else {
      boite.append(el('p', 'menu-note', e.choix.hote && e.choix.invite ? 'Prêt ! Ton ami va lancer la partie.' : ''));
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
