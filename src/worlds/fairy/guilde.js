/**
 * Scène de la guilde : on se promène dans la grande salle, on parle aux mages,
 * et on choisit une mission sur le mur de quêtes. L'étage est fermé (rang S).
 *
 * Tout le texte vient de content/fairy/guilde.json et missions.json.
 */
import * as THREE from 'three';
import { chemin, glisser } from '../../engine/collisions.js';
import { FEUILLE_EXPLORATION, TAILLES_CASE } from '../../engine/formatSprites.js';
import { SpriteAnime } from '../../engine/spriteAnime.js';
import { feuilleExplorationProvisoire } from '../../engine/spritesProvisoires.js';
import { construireGuilde, HALL, POINTS } from './decorGuilde.js';
import { estAccomplie, formaterJoyaux, missionsDuTableau, peutAccepter } from './missions.js';

const VITESSE = 4.5;
const DECALAGE_CAMERA = new THREE.Vector3(0, 8.5, 11.5);
const DISTANCE_PARLER = 1.9;

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ guilde, missions, ennemisParId, etat: () => object, arrivee: 'porte'|'tableau', accueil: boolean,
 *           lancerMission(mission), retourHub() }} options
 */
export function creerSceneGuilde(jeu, options) {
  const { guilde, missions, arrivee, lancerMission, retourHub } = options;
  const T = guilde.textes;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);

  const missionsRez = missionsDuTableau(missions, 'rez');
  const missionsEtage = missionsDuTableau(missions, 'etage');
  const decor = construireGuilde(scene, {
    banniere: guilde.banniere,
    missionsRez,
    missionsEtage,
    texteEtage: T.panneauEtage,
  });
  const carte = decor.carte;

  // ---------- Personnages ----------
  const joueur = new SpriteAnime(feuilleExplorationProvisoire(guilde.joueur), { taille: TAILLES_CASE.normal, ...FEUILLE_EXPLORATION });
  const depart = arrivee === 'tableau' ? POINTS.devantTableau : POINTS.entree;
  joueur.objet.position.set(depart[0], 0, depart[1]);
  joueur.jouer(arrivee === 'tableau' ? 'bas' : 'haut');
  scene.add(joueur.objet);

  const pnj = guilde.pnj.map((def) => {
    const sprite = new SpriteAnime(feuilleExplorationProvisoire(def), { taille: TAILLES_CASE.normal, ...FEUILLE_EXPLORATION });
    sprite.objet.position.set(def.position[0], def.hauteur ?? 0, def.position[1]);
    sprite.objet.scale.setScalar(def.echelle ?? 1);
    sprite.jouer('bas');
    scene.add(sprite.objet);
    // Les PNJ sont des obstacles ronds.
    carte.obstacles.push({ x: def.position[0], z: def.position[1], r: 0.35 });
    return { def, sprite, replique: 0, attente: 2 + Math.random() * 4 };
  });

  // Ce avec quoi on peut interagir, avec sa position au sol et sa portée.
  const interactifs = [
    ...pnj.map((p) => ({
      type: 'pnj',
      pnj: p,
      x: p.def.position[0],
      z: p.def.position[1],
      portee: p.def.portee ?? DISTANCE_PARLER + (p.def.hauteur ? 0.8 : 0),
      invite: T.parler.replace('{nom}', p.def.nom),
      objet: p.sprite.objet,
    })),
    {
      type: 'tableau',
      x: POINTS.tableau.x,
      z: POINTS.tableau.z + 0.6,
      portee: 2.4,
      invite: T.tableau,
      objet: decor.tableau,
    },
    {
      type: 'etage',
      x: (POINTS.escalier.x1 + POINTS.escalier.x2) / 2,
      z: POINTS.escalier.bas + 0.4,
      portee: 1.9,
      invite: T.etage,
    },
  ];

  // ---------- État de la scène ----------
  let ui = null;
  let trajet = []; // points à suivre (destination au doigt / à la souris)
  let aFaireEnArrivant = null; // interaction à lancer une fois arrivé
  let dialogue = null; // { lignes, index, element }
  let panneau = null; // tableau des quêtes ouvert
  let proche = null;
  let parti = false;

  const marqueur = new THREE.Mesh(
    new THREE.RingGeometry(0.25, 0.35, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
  );
  marqueur.rotation.x = -Math.PI / 2;
  marqueur.position.y = 0.03;
  marqueur.visible = false;
  scene.add(marqueur);

  const occupe = () => dialogue || panneau || parti;

  // ---------- Dialogues ----------
  function ouvrirDialogue(lignes) {
    fermerDialogue();
    dialogue = { lignes, index: 0, element: el('div', 'dialogue') };
    dialogue.element.addEventListener('click', avancerDialogue);
    ui.append(dialogue.element);
    afficherLigne();
  }
  function afficherLigne() {
    const { lignes, index, element } = dialogue;
    const ligne = lignes[index];
    element.replaceChildren(
      el('div', 'dialogue-qui', ligne.qui),
      el('div', 'dialogue-texte', ligne.texte),
      el('div', 'dialogue-suite', index < lignes.length - 1 ? `${T.suivant} ▸` : '▪'),
    );
  }
  function avancerDialogue() {
    if (!dialogue) return;
    dialogue.index += 1;
    if (dialogue.index >= dialogue.lignes.length) fermerDialogue();
    else afficherLigne();
  }
  function fermerDialogue() {
    dialogue?.element.remove();
    dialogue = null;
  }

  // ---------- Tableau des quêtes ----------
  function ouvrirTableau() {
    const etat = options.etat();
    panneau = el('div', 'tableau-quetes');
    const cadre = el('div', 'tableau-cadre');
    const entete = el('div', 'tableau-entete');
    entete.append(el('h2', '', T.tableauTitre), el('span', 'aide', T.tableauAide));
    const affiches = el('div', 'affiches');
    let premier = null;
    for (const m of missionsRez) {
      const a = el('div', 'affiche');
      a.append(el('span', `affiche-rang ${m.rang}`, `Rang ${m.rang}`));
      if (estAccomplie(m, etat)) a.append(el('span', 'affiche-tampon', T.accomplie));
      a.append(el('h3', '', m.titre), el('div', 'affiche-lieu', `${m.lieu} · ${m.client}`), el('div', 'affiche-desc', m.description));
      const noms = m.combat.ennemis.map((id) => options.ennemisParId[id]?.nom ?? id);
      const compte = {};
      noms.forEach((n) => (compte[n] = (compte[n] ?? 0) + 1));
      const listeEnnemis = Object.entries(compte)
        .map(([n, k]) => (k > 1 ? `${n} ×${k}` : n))
        .join(', ');
      a.append(el('div', 'affiche-ligne', `${T.ennemis} : ${listeEnnemis}`));
      a.append(el('div', 'affiche-prix', `${T.recompense} : ${formaterJoyaux(m.recompense)} ${T.joyaux}`));
      const bouton = el('button', 'commande', T.accepter);
      bouton.disabled = !peutAccepter(m, etat).ok;
      bouton.addEventListener('click', () => accepter(m));
      premier ??= bouton;
      a.append(bouton);
      affiches.append(a);
    }
    const pied = el('div', 'tableau-pied');
    const fermer = el('button', 'commande', T.fermer);
    fermer.addEventListener('click', fermerTableau);
    pied.append(fermer);
    cadre.append(entete, affiches, pied);
    panneau.append(cadre);
    panneau.addEventListener('pointerdown', (e) => {
      if (e.target === panneau) fermerTableau();
    });
    ui.append(panneau);
    premier?.focus({ preventScroll: true });
  }
  function fermerTableau() {
    panneau?.remove();
    panneau = null;
  }
  function accepter(mission) {
    if (parti || !peutAccepter(mission, options.etat()).ok) return;
    parti = true;
    lancerMission(mission);
  }

  // ---------- Interactions ----------
  function interagir(i) {
    trajet = [];
    aFaireEnArrivant = null;
    marqueur.visible = false;
    if (i.type === 'pnj') {
      const p = i.pnj;
      const texte = p.def.dialogue[p.replique % p.def.dialogue.length];
      p.replique += 1;
      // Le PNJ se tourne vers le joueur.
      const dx = joueur.objet.position.x - i.x;
      const dz = joueur.objet.position.z - i.z;
      p.sprite.jouer(Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? 'gauche' : 'droite') : dz < 0 ? 'haut' : 'bas');
      p.attente = 6;
      ouvrirDialogue([{ qui: p.def.nom, texte }]);
    } else if (i.type === 'tableau') {
      joueur.jouer('haut');
      ouvrirTableau();
    } else if (i.type === 'etage') {
      joueur.jouer('haut');
      ouvrirDialogue([{ qui: '', texte: T.etageInterdit }]);
    }
  }

  function surPointeur(e) {
    if (occupe()) return;
    const rayon = jeu.rendu.rayon(e);
    for (const i of interactifs) {
      if (i.objet && rayon.intersectObject(i.objet, true).length) {
        if (i === proche) interagir(i);
        else {
          // On marche jusqu'à lui en contournant les tables, puis on interagit.
          allerVers(i.x, i.z);
          aFaireEnArrivant = i;
          marqueur.visible = false;
        }
        return;
      }
    }
    const point = rayon.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (point) {
      allerVers(point.x, point.z);
      aFaireEnArrivant = null;
      marqueur.position.set(point.x, 0.03, point.z);
      marqueur.visible = true;
    }
  }

  function allerVers(x, z) {
    const pos = joueur.objet.position;
    // Un clic sur un mur ou au-delà : on vise le point le plus proche dans la salle.
    x = THREE.MathUtils.clamp(x, HALL.x1 + 0.5, HALL.x2 - 0.5);
    z = THREE.MathUtils.clamp(z, HALL.z1 + 0.5, POINTS.sortie + 1);
    trajet = (chemin({ x: pos.x, z: pos.z }, { x, z }, carte) ?? []).map((p) => new THREE.Vector3(p.x, 0, p.z));
  }

  function surTouche(e) {
    if (dialogue) {
      if (jeu.entrees.est(e, 'valider')) {
        e.preventDefault();
        avancerDialogue();
      }
      return;
    }
    if (panneau) {
      if (e.code === 'Escape') fermerTableau();
      return;
    }
    if (jeu.entrees.est(e, 'valider') && proche) {
      e.preventDefault();
      interagir(proche);
    }
  }

  // ---------- Placement des textes HTML au-dessus des objets ----------
  function placer(element, point) {
    const p = jeu.rendu.versEcran(point);
    element.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
  }

  function sortir() {
    if (parti) return;
    parti = true;
    retourHub();
  }

  return {
    scene,
    camera,
    demarrer() {
      jeu.rendu.reglerFlou(0.42, 3.5);
      ui = el('div', 'hub');
      ui.append(el('div', 'hub-titre', guilde.nom));
      ui.aide = el('div', 'hub-aide', T.aide);
      ui.invite = el('div', 'hub-invite');
      ui.invite.hidden = true;
      ui.bourse = el('div', 'guilde-bourse', T.bourse.replace('{joyaux}', formaterJoyaux(options.etat().joyaux)));
      ui.append(ui.aide, ui.invite, ui.bourse);
      for (const p of pnj) {
        p.etiquette = el('div', 'etiquette-pnj', p.def.nom);
        ui.append(p.etiquette);
      }
      joueur.etiquette = el('div', 'etiquette-joueur', guilde.joueur.nom);
      ui.append(joueur.etiquette);
      jeu.ui.append(ui);

      if (options.accueil) {
        const a = el('div', 'guilde-accueil');
        a.append(el('h1', '', guilde.accueil.titre), el('p', '', guilde.accueil.sousTitre));
        ui.append(a);
        setTimeout(() => a.remove(), 4300);
        setTimeout(() => {
          if (!parti && !panneau) ouvrirDialogue(guilde.accueil.dialogue);
        }, 1600);
      }

      const pos = joueur.objet.position;
      camera.position.set(pos.x, 0, pos.z).add(DECALAGE_CAMERA);
      jeu.rendu.renderer.domElement.addEventListener('pointerdown', surPointeur);
      jeu.entrees.surTouche = surTouche;
    },

    mettreAJour(dt) {
      const pos = joueur.objet.position;
      const dir = new THREE.Vector3();
      let coef = 1; // pour ne pas dépasser le dernier point du trajet
      if (!occupe()) {
        const e = jeu.entrees;
        if (e.actif('haut')) dir.z -= 1;
        if (e.actif('bas')) dir.z += 1;
        if (e.actif('gauche')) dir.x -= 1;
        if (e.actif('droite')) dir.x += 1;
        if (dir.lengthSq() > 0) {
          trajet = [];
          aFaireEnArrivant = null;
          marqueur.visible = false;
        } else if (aFaireEnArrivant && Math.hypot(pos.x - aFaireEnArrivant.x, pos.z - aFaireEnArrivant.z) < aFaireEnArrivant.portee * 0.8) {
          interagir(aFaireEnArrivant);
        } else if (trajet.length) {
          dir.subVectors(trajet[0], pos);
          dir.y = 0;
          const reste = dir.length();
          if (reste < 0.12) {
            trajet.shift();
            if (!trajet.length) {
              marqueur.visible = false;
              if (aFaireEnArrivant) interagir(aFaireEnArrivant);
            }
            dir.set(0, 0, 0);
          } else if (reste < VITESSE * dt) {
            coef = reste / (VITESSE * dt);
          }
        }
      }
      let bouge = false;
      if (dir.lengthSq() > 0) {
        dir.normalize().multiplyScalar(VITESSE * dt * coef);
        const avant = { x: pos.x, z: pos.z };
        const apres = glisser(pos.x, pos.z, dir.x, dir.z, carte);
        pos.x = apres.x;
        pos.z = apres.z;
        bouge = Math.hypot(apres.x - avant.x, apres.z - avant.z) > 1e-4;
        if (!bouge && trajet.length) {
          // Bloqué (un PNJ s'est mis en travers ?) : on abandonne.
          trajet = [];
          aFaireEnArrivant = null;
          marqueur.visible = false;
        }
        const anim = Math.abs(dir.x) > Math.abs(dir.z) ? (dir.x < 0 ? 'gauche' : 'droite') : dir.z < 0 ? 'haut' : 'bas';
        joueur.jouer(anim);
      }
      joueur.mettreAJour(dt, bouge);

      // Sortie par la porte.
      if (pos.z > POINTS.sortie) sortir();

      // Les PNJ regardent un peu autour d'eux.
      for (const p of pnj) {
        p.attente -= dt;
        if (p.attente <= 0) {
          p.attente = 3 + Math.random() * 5;
          p.sprite.jouer(['bas', 'bas', 'gauche', 'droite'][Math.floor(Math.random() * 4)]);
        }
        p.sprite.mettreAJour(dt, false);
      }

      // Caméra qui suit en douceur, sans trop s'approcher des murs.
      const vise = new THREE.Vector3(THREE.MathUtils.clamp(pos.x, -7.5, 7.5), 0, Math.min(pos.z, 11)).add(DECALAGE_CAMERA);
      camera.position.lerp(vise, 1 - Math.exp(-dt * 5));
      camera.lookAt(camera.position.x, 1.5, camera.position.z - DECALAGE_CAMERA.z - 4);

      decor.mettreAJour(dt);
      marqueur.material.opacity = 0.5 + Math.sin(performance.now() / 150) * 0.2;

      // L'interaction la plus proche à portée.
      proche = null;
      let meilleure = Infinity;
      for (const i of interactifs) {
        const d = Math.hypot(pos.x - i.x, pos.z - i.z);
        if (d < i.portee && d < meilleure) {
          meilleure = d;
          proche = i;
        }
      }

      if (ui) {
        const versSortie = pos.z > POINTS.sortie - 2.2;
        const texte = occupe() ? null : proche ? proche.invite : versSortie ? T.sortir : null;
        ui.invite.hidden = !texte;
        if (texte) ui.invite.textContent = texte;
        ui.aide.hidden = Boolean(dialogue);
        for (const p of pnj) {
          const haut = (p.def.hauteur ?? 0) + 2.1 * (p.def.echelle ?? 1);
          placer(p.etiquette, p.sprite.objet.position.clone().add(new THREE.Vector3(0, haut, 0)));
          p.etiquette.classList.toggle('proche', proche?.pnj === p);
        }
        placer(joueur.etiquette, pos.clone().add(new THREE.Vector3(0, 2.05, 0)));
      }
    },

    quitter() {
      parti = true;
      jeu.rendu.renderer.domElement.removeEventListener('pointerdown', surPointeur);
      joueur.liberer();
      pnj.forEach((p) => p.sprite.liberer());
      scene.traverse((o) => {
        o.geometry?.dispose();
      });
    },
  };
}
