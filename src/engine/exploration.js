/**
 * Scène d'exploration générique : on se promène dans un décor, on parle aux PNJ,
 * on utilise des objets et on passe par des sorties. Sert à la guilde, à la ville…
 *
 * Commandes : clavier (ZQSD, WASD, flèches, Entrée) ou pointeur (toucher le sol pour y aller,
 * toucher un PNJ ou un objet pour s'en approcher et interagir).
 *
 * Le décor fournit sa carte de collisions ; le monde fournit les personnages, les textes
 * et ce qui se passe quand on interagit.
 */
import * as THREE from 'three';
import { bloque, chemin, glisser, ligneLibre, placeLibre } from './collisions.js';
import { flaner } from './flanerie.js';
import { FEUILLE_EXPLORATION, PIXELS_PAR_UNITE, TAILLES_CASE } from './formatSprites.js';
import { remonteeDialogue } from './cadrageDialogue.js';
import { courirVers } from './rejoindre.js';
import { regards, repondAuNom, versDirection } from './regards.js';
import { SpriteAnime } from './spriteAnime.js';
import { placeEcartee } from './espacement.js';
import { hauteurDessin } from './hauteurDessin.js';

const VITESSE = 4.5;
const VITESSE_PASSANT = 1.5;
const DISTANCE_PARLER = 1.9;
const HAUTEUR_NORMALE = TAILLES_CASE.normal / PIXELS_PAR_UNITE;

export function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Se déplace-t-il ? `balade` : petits tours autour de sa place ; `flane` : dans toute la salle (voir flanerie.js). */
const mobile = (def) => Boolean(def.balade || def.flane);

/**
 * @param {import('./jeu.js').Jeu} jeu
 * @param {object} o
 * @param {THREE.Scene} o.scene             scène déjà décorée
 * @param {{ zones, obstacles, hauteurSol?(x, z), hauteurMax? }} o.carte  collisions, et relief du sol s'il n'est pas
 *        plat (pont bombé…) : les personnages montent et descendent avec lui
 * @param {(dt: number, pos: THREE.Vector3) => void} [o.mettreAJourDecor]  (3e argument : position de la caméra)
 * @param {{ x1, x2, z1, z2 }} o.bornes     où l'on peut cliquer pour se déplacer
 * @param {THREE.Vector3} o.decalageCamera  position de la caméra par rapport au joueur
 * @param {() => { position, cible } | null} [o.plan]  cadrage fixe (Vector3) tant qu'une scène de l'histoire le demande ;
 *        ensuite, la caméra revient en douceur sur le joueur
 * @param {(pos) => { decalage: THREE.Vector3, hauteur: number }} [o.vue]  caméra qui change selon l'endroit : sa position par
 *        rapport au joueur (à la place de decalageCamera) et la hauteur du point visé (pour montrer un bâtiment tout en haut d'une colline)
 * @param {(pos) => {x, z}} [o.cadrer]      point que la caméra suit (pour ne pas montrer l'envers du décor)
 * @param {[number, number]} [o.flou]       réglage du flou de profondeur
 * @param {number} [o.limiteChemin]         taille maximale de la recherche de chemin
 * @param {number} [o.pasChemin]            finesse de la grille de recherche de chemin (0,5 par défaut)
 * @param {number} [o.avanceCamera]         distance entre le joueur et le point visé par la caméra (4 par défaut)
 * @param {number | (cadre: {x, z}, pos) => number} [o.recentrage]  recul maximal de la caméra vers le sud quand le
 *        joueur descend, pour voir ce qui arrive devant lui (4 par défaut ; `cadre` : le point rendu par cadrer)
 * @param {boolean} [o.cameraCentree]      la caméra suit le joueur de près, relief compris : il reste au milieu de l'écran
 * @param {number} [o.vitesse]              vitesse de marche (plus rapide sur la carte du monde)
 * @param {{ id, feuille, nom, position: [x, z], direction }} o.joueur  le personnage qu'on dirige
 * @param {{ id, feuille, nom }[]} [o.compagnons]  ceux qui le suivent (Happy…)
 * @param {{ def, feuille }[]} o.pnj        def : { nom, position, dialogue[], hauteur?, echelle?, portee?, balade?, flane?,
 *        assis? (feuille « assise » de assis.js), voix? (autres noms dans les dialogues, voir regards.js),
 *        regarde? (id d'un PNJ : il ne le quitte pas des yeux tant qu'il est là) }
 * @param {object[]} [o.interactifs]        { x, z, portee, invite (texte, ou fonction qui le donne), objet?, action(api) }
 * @param {object[]} [o.sorties]            { invite, proche(pos), franchie(pos), action() }
 * @param {{ titre, aide, parler, suivant }} o.textes
 * @param {(api) => void} [o.surDemarrer]
 * @param {() => boolean} [o.occupe]        une fenêtre du monde est ouverte (tableau…)
 * @param {(e: KeyboardEvent) => boolean} [o.surTouche]  touche gérée par le monde
 * @param {{ texte, ouvrir(fermer) => HTMLElement }} [o.menu]  bouton « Menu » (et touche Échap / M) :
 *        ouvrir() construit la fenêtre, fermer() la referme
 * @param {{ id, feuille, nom }[]} [o.distants]  personnages dirigés par un autre joueur (jeu à 2) : on les place
 *        avec api.deplacerDistant({ id, x, z, dir, bouge }), ils glissent en douceur vers ce point
 * @param {{ feuille, nom }[]} [o.rodeurs]  ennemis visibles (le monde les fait bouger) : on les place avec
 *        api.placerRodeur(i, { x, z, dir, bouge, vivant }) ; vivant: false les cache
 * @param {(rodeur: {x, z}, pos) => boolean} [o.rodeurVisible]  un ennemi peut être caché (dans une autre pièce)
 * @param {(api, dt) => void} [o.chaqueImage]  appelé à chaque image (envoyer sa position au réseau…)
 * @param {() => void} [o.surQuitter]
 * @param {() => void} [o.surRafraichir]    la partie a changé (achat de l'ami…) : mettre à jour ce qu'on affiche
 * @param {(def, api) => boolean} [o.surPnj]  parler à un PNJ « de service » (boutique, auberge…) :
 *        renvoyer vrai pour remplacer son dialogue habituel
 */
export function creerSceneExploration(jeu, o) {
  const { scene, carte, textes: T } = o;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 260);
  let decalage = o.decalageCamera;
  let hauteurVisee = 1.5;
  /** Le cadrage de l'endroit où l'on est (o.vue). */
  const reglerVue = (pos) => {
    if (o.vue) ({ decalage, hauteur: hauteurVisee } = o.vue(pos));
  };
  const hauteurSol = carte.hauteurSol ?? (() => 0);
  const cadrer = o.cadrer ?? ((p) => p);
  const solCamera = (c) => (o.cameraCentree ? hauteurSol(c.x, c.z) : 0);
  let dernierPlan = null;
  let partPlan = 0; // 1 : cadrage du plan, 0 : caméra qui suit le joueur
  /** Où regarde la caméra : devant le joueur, ou vers le sujet du plan. */
  function regarder() {
    const sol = o.cameraCentree ? camera.position.y - decalage.y : 0;
    const cible = new THREE.Vector3(camera.position.x, sol + hauteurVisee, camera.position.z - decalage.z - avanceCamera);
    camera.lookAt(dernierPlan ? cible.lerp(dernierPlan.cible, partPlan) : cible);
  }
  // Pendant un dialogue, l'image remonte pour que la fenêtre ne cache ni le joueur, ni ses compagnons, ni ceux qui parlent.
  let remontee = 0; // en part de la hauteur de l'écran
  let remonteeVisee = 0;
  let resteRemontee = 0; // elle attend un peu avant de redescendre : deux dialogues qui s'enchaînent ne font pas de va-et-vient
  function remonterImage(dt) {
    const { clientWidth: l, clientHeight: h } = jeu.rendu.conteneur;
    if (!l || !h) return;
    const f = dialogue?.element;
    if (o.plan?.()) remonteeVisee = 0; // un plan de l'histoire a déjà son cadrage
    else if (f?.offsetHeight) {
      dialogue.hauteur = Math.max(dialogue.hauteur ?? 0, f.offsetHeight); // une réplique plus courte ne fait pas redescendre l'image
      const parle = (def) => dialogue.lignes.some(({ qui }) => qui && repondAuNom(def, qui));
      const sprites = [joueur, ...compagnons.map((c) => c.sprite), ...pnj.filter((p) => !p.cache && parle(p.def)).map((p) => p.sprite)];
      const personnages = sprites.filter((s) => s.objet.visible).map((s) => {
        const pieds = jeu.rendu.versEcran(s.objet.position);
        const tete = jeu.rendu.versEcran(s.objet.position.clone().add(new THREE.Vector3(0, s.hauteur, 0)));
        return { x: pieds.x, pieds: pieds.y + remontee * h, tete: tete.y + remontee * h };
      });
      const gauche = (l - f.offsetWidth) / 2;
      const haut = f.offsetTop + f.offsetHeight - dialogue.hauteur;
      remonteeVisee = remonteeDialogue(personnages, { gauche, droite: l - gauche, haut }, h) / h;
      resteRemontee = 0.4;
    } else if ((resteRemontee -= dt) <= 0) remonteeVisee = 0;
    remontee += (remonteeVisee - remontee) * (1 - Math.exp(-dt * 6));
    if (!remonteeVisee && remontee < 0.0005) remontee = 0;
    if (remontee) camera.setViewOffset(l, h, 0, remontee * h, l, h);
    else if (camera.view?.enabled) camera.clearViewOffset();
  }
  const vitesseMarche = o.vitesse ?? VITESSE;
  const avanceCamera = o.avanceCamera ?? 4; // la caméra regarde un peu devant le joueur (vers le nord)
  const reculMax = typeof o.recentrage === 'function' ? o.recentrage : () => o.recentrage ?? 4;
  let descend = false; // dernier sens de marche vertical : vers le bas de l'écran ?
  let recul = 0; // recul actuel de la caméra, qui glisse vers sa valeur visée

  // ---------- Personnages ----------
  // Une feuille plus large (cases de 128) donne un personnage plus grand : le boss Balkan.
  const nouveauSprite = (feuille) => new SpriteAnime(feuille, { taille: Math.max(TAILLES_CASE.normal, feuille.width / FEUILLE_EXPLORATION.colonnes / (feuille.finesse ?? 1)), ...FEUILLE_EXPLORATION });
  const joueur = nouveauSprite(o.joueur.feuille);
  // Les héros (et les ennemis visibles) restent visibles en silhouette derrière les maisons.
  joueur.activerSilhouette(0x9fc4ff);
  joueur.objet.position.set(o.joueur.position[0], 0, o.joueur.position[1]);
  joueur.jouer(o.joueur.direction ?? 'bas');
  scene.add(joueur.objet);

  // Les compagnons suivent le meneur, l'un derrière l'autre, à distance.
  const creerCompagnon = (c, i) => {
    const sprite = nouveauSprite(c.feuille);
    sprite.activerSilhouette(0x9fc4ff);
    const p = joueur.objet.position;
    sprite.objet.position.set(p.x + 0.9 * (i + 1), 0, p.z + 0.6 * (i + 1));
    sprite.jouer(o.joueur.direction ?? 'bas');
    scene.add(sprite.objet);
    return { ...c, sprite, distance: 1.1 * (i + 1), dir: o.joueur.direction ?? 'bas', bouge: false };
  };
  const compagnons = (o.compagnons ?? []).map(creerCompagnon);

  // Les personnages des autres joueurs.
  const creerDistant = (d, i) => {
    const sprite = nouveauSprite(d.feuille);
    sprite.activerSilhouette(0xffd27f);
    sprite.objet.position.set(joueur.objet.position.x - 1.2 * (i + 1), 0, joueur.objet.position.z + 0.4);
    sprite.jouer(o.joueur.direction ?? 'bas');
    scene.add(sprite.objet);
    return { ...d, sprite, cible: null, bouge: false };
  };
  const distants = (o.distants ?? []).map(creerDistant);
  // Les ennemis visibles.
  const rodeurs = (o.rodeurs ?? []).map((d) => {
    const sprite = nouveauSprite(d.feuille);
    sprite.activerSilhouette(0xff7a6a);
    sprite.objet.visible = false;
    scene.add(sprite.objet);
    return { ...d, sprite, cible: null };
  });
  let rodeursCaches = false;
  let directionJoueur = o.joueur.direction ?? 'bas';
  let idJoueur = o.joueur.id;
  function pointLibre(x, z) {
    if (!bloque(x, z, carte, 0.4)) return [x, z];
    for (let r = 0.5; r <= 8; r += 0.5) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (!bloque(nx, nz, carte, 0.4)) return [nx, nz];
      }
    }
    return [x, z];
  }
  let joueurBouge = false;
  // Pendant un dialogue : le pas que fait le joueur pour ne pas se confondre avec celui à qui il parle.
  const ecartJoueur = { but: null, essais: 0 };

  const pnj = o.pnj.map(({ def, feuille }) => {
    const sprite = nouveauSprite(feuille);
    // Un passant placé dans un mur (ou un objet) est ramené à l'endroit libre le plus proche.
    const [px, pz] = mobile(def) ? pointLibre(def.position[0], def.position[1]) : def.position;
    sprite.objet.position.set(px, def.hauteur ?? 0, pz);
    sprite.objet.scale.setScalar(def.echelle ?? 1);
    sprite.objet.visible = !def.cache;
    sprite.jouer(def.direction ?? 'bas');
    sprite.image = Math.floor(Math.random() * 4);
    scene.add(sprite.objet);
    // Les PNJ immobiles sont des obstacles ronds ; les passants, non (ils s'arrêtent devant nous).
    const fiche = {
      def,
      sprite,
      cache: Boolean(def.cache), // apparaîtra pendant une scène
      get x() {
        return sprite.objet.position.x;
      },
      set x(x) {
        sprite.objet.position.x = x;
      },
      get z() {
        return sprite.objet.position.z;
      },
      set z(z) {
        sprite.objet.position.z = z;
      },
      dir: def.direction ?? 'bas',
      bouge: false,
      replique: 0,
      attente: 1 + Math.random() * 4,
      maison: new THREE.Vector3(px, 0, pz),
      but: null,
    };
    if (!mobile(def) && !def.cache) carte.obstacles.push({ x: def.position[0], z: def.position[1], r: 0.35, pnj: fiche });
    return fiche;
  });

  // Ce avec quoi on peut interagir, avec sa position au sol et sa portée.
  const interactifs = [
    ...pnj.map((p) => ({
      type: 'pnj',
      pnj: p,
      get x() {
        return p.sprite.objet.position.x;
      },
      get z() {
        return p.sprite.objet.position.z;
      },
      portee: p.def.portee ?? DISTANCE_PARLER + (p.def.hauteur ? 0.8 : 0),
      invite: T.parler.replace('{nom}', p.def.nom),
      objet: p.sprite.objet,
    })),
    ...(o.interactifs ?? []).map((i) => ({ type: 'objet', ...i })),
  ];
  const sorties = o.sorties ?? [];

  // ---------- État de la scène ----------
  let ui = null;
  let trajet = [];
  const optionsChemin = { ...(o.limiteChemin && { limite: o.limiteChemin }), ...(o.pasChemin && { pas: o.pasChemin }) };
  let aFaireEnArrivant = null;
  let dialogue = null; // { lignes, index, element, surFin }
  let proche = null;
  let parti = false;
  let fenetre = null; // fenêtre ouverte par-dessus l'exploration (menu, boutique…)

  const marqueur = new THREE.Mesh(
    new THREE.RingGeometry(0.25, 0.35, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
  );
  marqueur.rotation.x = -Math.PI / 2;
  marqueur.position.y = 0.04;
  marqueur.visible = false;
  scene.add(marqueur);

  // enScene : une scène de l'histoire (fondus, dialogues enchaînés) est en cours ; on ne la relance pas.
  let enScene = false;
  const occupe = () => Boolean(dialogue || parti || fenetre || enScene || o.occupe?.());

  // ---------- Fenêtres (menu, boutique…) ----------
  /** Ouvre une fenêtre : construire(fermer) renvoie son élément HTML. */
  function ouvrirFenetre(construire) {
    if (fenetre || parti) return;
    api.arreter();
    const fermer = () => {
      element.remove();
      if (fenetre?.element === element) fenetre = null;
    };
    const element = construire(fermer);
    fenetre = { element, fermer };
    ui.append(element);
  }

  // ---------- Dialogues ----------
  /**
   * À 2, l'autre joueur voit aussi le dialogue (sans être bloqué).
   * chacun : les deux joueurs ouvrent eux-mêmes ce dialogue (histoire) : on ne l'envoie pas.
   */
  function ouvrirDialogue(lignes, surFin, { chacun = false } = {}) {
    fermerDialogue();
    for (const p of [ecartJoueur, ...compagnons]) p.essais = 0;
    const indice = pnj.indexOf(pnjQuiParle);
    dialogue = { lignes, index: 0, element: el('div', 'dialogue'), surFin, chacun, pnj: indice };
    dialogue.element.addEventListener('click', avancerDialogue);
    ui.append(dialogue.element);
    afficherLigne();
  }
  /** Le nom de celui qui parle et sa réplique ; sans nom, c'est un message neutre du jeu. */
  const bulle = ({ qui, texte }) => [...(qui ? [el('div', 'dialogue-qui', qui)] : []), el('div', 'dialogue-texte', texte)];
  function afficherLigne() {
    const { lignes, index, element } = dialogue;
    const ligne = lignes[index];
    envoyerDialogue();
    element.classList.toggle('neutre', !ligne.qui);
    element.replaceChildren(
      ...bulle(ligne),
      el('div', 'dialogue-suite', index < lignes.length - 1 ? `${T.suivant} ▸` : '▪'),
    );
  }
  function avancerDialogue() {
    if (!dialogue) return;
    dialogue.index += 1;
    if (dialogue.index >= dialogue.lignes.length) {
      const fin = dialogue.surFin;
      fermerDialogue();
      fin?.();
    } else afficherLigne();
  }
  function fermerDialogue() {
    if (!dialogue) return;
    dialogue.element.remove();
    if (!dialogue.chacun) lien?.envoyer('dialogue', null);
    dialogue = null;
  }

  // ---------- Jeu à 2 : ce que l'autre joueur voit ----------
  // lien : { autorite, envoyer(quoi, d), sur(fn(quoi, d)) → arreter }. L'autorité (l'hôte) fait vivre les
  // passants et les animaux ; l'autre les affiche. Dialogues et gestes partent dans les deux sens.
  let lien = null;
  let arreterLien = null;
  let pnjQuiParle = null; // celui à qui on vient de parler
  let suivi = null; // dialogue de l'autre joueur : { lignes, index, pnj, element }
  let animaux = []; // objets du décor à partager (userData.partage : pigeons…)
  let attenteEnvoi = 0;
  let attenteTout = 0;

  function envoyerDialogue() {
    if (dialogue && !dialogue.chacun) lien?.envoyer('dialogue', { lignes: dialogue.lignes, index: dialogue.index, pnj: dialogue.pnj });
  }

  /** Le dialogue de l'autre joueur, en haut de l'écran : il avance avec lui et ne bloque pas la marche. */
  function suivreDialogue(d) {
    suivi?.element.remove();
    suivi = null;
    if (!d) return;
    const ligne = d.lignes[d.index];
    const element = el('div', 'dialogue suivi');
    element.classList.toggle('neutre', !ligne.qui);
    element.append(...bulle(ligne));
    if (distants[0]) element.append(el('div', 'dialogue-suite', `💬 ${distants[0].nom}`));
    suivi = { ...d, element };
    ui.append(element);
  }

  function orienter(p, dir) {
    p.dir = dir;
    p.sprite.jouer(dir);
  }

  /** Pendant un dialogue, celui qui parle et celui à qui il s'adresse se regardent (voir regards.js). */
  function seRegarder() {
    for (const p of pnj) {
      const vu = p.def.regarde && !p.cache && api.pnjParId(p.def.regarde);
      p.captif = Boolean(vu && !vu.cache);
      if (p.captif && !p.marche) orienter(p, versDirection(vu.x - p.x, vu.z - p.z));
    }
    if (!dialogue) return;
    const place = (sprite, nom, tourner, voix) => ({ nom, voix, x: sprite.objet.position.x, z: sprite.objet.position.z, visible: sprite.objet.visible, tourner });
    const presents = [
      place(joueur, joueur.etiquette.textContent, (dir) => {
        directionJoueur = dir;
        joueur.jouer(dir);
      }),
      ...compagnons.map((c) => place(c.sprite, c.nom, (dir) => !c.bouge && orienter(c, dir))),
      // Les personnages de l'autre joueur se tournent chez lui : leur direction arrive par le réseau.
      ...distants.map((d) => place(d.sprite, d.nom)),
      ...rodeurs.map((r) => place(r.sprite, r.nom, (dir) => r.sprite.jouer(dir))),
      ...pnj.map((p) =>
        place(
          p.sprite,
          p.def.nom,
          (dir) => {
            // Attablé, en marche, porté (`tenu`) ou captivé par un autre : il ne se tourne pas.
            if (p.def.assis || p.def.tenu || p.marche || p.captif || (lien && p.bouge)) return;
            p.attente = Math.max(p.attente, 3);
            orienter(p, dir);
          },
          p.def.voix,
        ),
      ),
    ].filter((p) => p.visible);
    for (const { personnage, direction } of regards(dialogue.lignes, dialogue.index, presents)) personnage.tourner?.(direction);
  }

  function recevoir(quoi, d) {
    if (quoi === 'bonjour') {
      // L'autre joueur vient d'arriver : on lui envoie tout ce qui est en cours.
      attenteTout = 0;
      envoyerDialogue();
    } else if (quoi === 'dialogue') suivreDialogue(d);
    else if (quoi === 'parler') {
      const p = pnj[d.i];
      if (!p) return;
      p.replique = d.replique;
      p.attente = 6;
      p.but = null;
      p.enConversation = true;
      if (d.dir) orienter(p, d.dir);
    } else if (quoi === 'vie' && !lien.autorite) {
      for (const [i, x, z, dir, bouge] of d.pnj) {
        const p = pnj[i];
        if (!p) continue;
        // Seuls les passants changent de place : les autres peuvent être déplacés par une scène de l'histoire.
        if (mobile(p.def)) p.cible = { x, z };
        p.bouge = bouge;
        if (!p.def.fixe) orienter(p, dir);
      }
      d.animaux.forEach((liste, k) => animaux[k]?.appliquer(liste));
    }
  }

  function brancherPartage(l) {
    lien = l;
    animaux = [];
    scene.traverse((objet) => objet.userData.partage && animaux.push(objet.userData.partage));
    for (const a of animaux) a.autorite = l.autorite;
    arreterLien = l.sur(recevoir);
    l.envoyer('bonjour', null);
  }

  function partagerVie(dt) {
    if (!lien) return;
    const autres = distants.filter((d) => d.cible).map((d) => ({ x: d.sprite.objet.position.x, z: d.sprite.objet.position.z }));
    for (const a of animaux) a.autres = autres;
    attenteEnvoi -= dt;
    attenteTout -= dt;
    if (!lien.autorite || attenteEnvoi > 0) return;
    attenteEnvoi = 0.1;
    const tout = attenteTout <= 0;
    if (tout) attenteTout = 3;
    const liste = [];
    pnj.forEach((p, i) => {
      const { x, z } = p.sprite.objet.position;
      const etat = [i, Math.round(x * 100) / 100, Math.round(z * 100) / 100, p.dir, p.bouge];
      const cle = etat.join();
      if (!tout && cle === p.envoye) return;
      p.envoye = cle;
      liste.push(etat);
    });
    const vieAnimaux = animaux.map((a) => a.exporter(tout));
    if (liste.length || vieAnimaux.some((v) => v.length)) lien.envoyer('vie', { pnj: liste, animaux: vieAnimaux });
  }

  /** Quitte la scène une seule fois (sortie, mission…). */
  function partir(action) {
    if (parti) return;
    parti = true;
    action();
  }

  /** Remplace les personnages d'un groupe sur place ; en ajoute ou en retire si l'équipe a changé de taille. */
  function recomposerGroupe(groupe, nouveaux, creer, classe) {
    nouveaux.forEach((n, i) => {
      if (!groupe[i]) {
        groupe[i] = creer(n, i);
        groupe[i].etiquette = el('div', classe, n.nom);
        ui.append(groupe[i].etiquette);
        return;
      }
      groupe[i].sprite.changerFeuille(n.feuille);
      groupe[i].id = n.id;
      groupe[i].nom = n.nom;
      groupe[i].etiquette.textContent = n.nom;
    });
    for (const c of groupe.splice(nouveaux.length)) {
      scene.remove(c.sprite.objet);
      c.sprite.liberer();
      c.etiquette.remove();
    }
  }

  const api = {
    get ui() {
      return ui;
    },
    joueur,
    ouvrirDialogue,
    ouvrirFenetre,
    partir,
    /** Joue une scène de l'histoire (fonction qui rend une promesse) : on ne peut ni marcher ni interagir jusqu'à sa fin. */
    jouerScene: (action) => lancer(action),
    brancherPartage,
    /**
     * On change de personnages en pleine promenade. Aucun ne saute d'un endroit à l'autre : on prend la main là où se
     * tient le personnage, et ceux qui changent de joueur courent le rejoindre.
     * @param {{ joueur: { id, feuille, nom }, compagnons: { id, feuille, nom }[], distants: { id, feuille, nom }[] }} n
     */
    recomposer(n) {
      if (!ui) return;
      const pos = joueur.objet.position;
      const places = new Map([{ id: idJoueur, sprite: joueur, dir: directionJoueur }, ...compagnons, ...distants].map((c) => [
        c.id,
        { x: c.sprite.objet.position.x, z: c.sprite.objet.position.z, dir: c.dir ?? c.cible?.dir ?? 'bas', fige: c.fige },
      ]));
      const pris = places.get(n.joueur.id);
      if (pris && n.joueur.id !== idJoueur) {
        // Il suivait peut-être de trop près un mur, ou se tenait sur le pas d'une sortie : on ne s'y retrouve pas bloqué, ni dehors.
        const libre = placeLibre(pris.x, pris.z, carte, { portee: 3 });
        const ici = libre && !sorties.some((s) => s.franchie(new THREE.Vector3(libre.x, 0, libre.z)));
        if (ici) pos.set(libre.x, 0, libre.z);
        directionJoueur = pris.dir;
        api.arreter();
      }
      idJoueur = n.joueur.id;
      joueur.changerFeuille(n.joueur.feuille);
      joueur.jouer(directionJoueur);
      joueur.etiquette.textContent = n.joueur.nom;
      recomposerGroupe(compagnons, n.compagnons, creerCompagnon, 'etiquette-joueur');
      recomposerGroupe(distants, n.distants, creerDistant, 'etiquette-joueur distant');
      for (const c of compagnons) {
        const place = places.get(c.id);
        if (!place) continue;
        c.sprite.objet.position.set(place.x, 0, place.z);
        c.dir = place.dir;
        c.fige = place.fige;
        c.sprite.jouer(c.dir);
        c.course = !c.fige && Math.hypot(place.x - pos.x, place.z - pos.z) > 3 ? {} : null;
      }
      for (const d of distants) {
        const place = places.get(d.id);
        // Il attend là où on le voyait, jusqu'à la prochaine nouvelle de l'autre joueur.
        if (place) d.sprite.objet.position.set(place.x, 0, place.z);
        d.cible = place ? { x: place.x, z: place.z, dir: place.dir, bouge: false } : null;
      }
    },
    /** Position au sol d'un personnage : le joueur, ses compagnons, puis ceux de l'autre joueur (même ordre qu'à la création). */
    positionPersonnage(i) {
      return [joueur, ...compagnons.map((c) => c.sprite), ...distants.map((d) => d.sprite)][i]?.objet.position ?? null;
    },
    /** L'autre joueur s'est déconnecté : son dialogue se ferme. */
    oublierAmi: () => suivreDialogue(null),
    /** Petit message qui s'efface tout seul (« Happy a acheté : Potion »). */
    avis(texte) {
      let pile = ui.querySelector('.avis-duo');
      if (!pile) ui.append((pile = el('div', 'avis-duo')));
      const ligne = el('div', '', texte);
      pile.append(ligne);
      setTimeout(() => ligne.remove(), 4000);
    },
    /** La partie a changé (joyaux, sac…) : on redessine la fenêtre ouverte. */
    rafraichir() {
      fenetre?.element.rafraichir?.();
      o.surRafraichir?.();
    },
    /** Un dialogue, une fenêtre (menu, boutique…) ou une scène est en cours. */
    occupe,
    /** Position et direction du joueur (pour l'envoyer à l'autre joueur). */
    etatJoueur() {
      const p = joueur.objet.position;
      return {
        x: p.x,
        z: p.z,
        id: idJoueur,
        dir: directionJoueur,
        bouge: joueurBouge || Boolean(ecartJoueur.but),
        fenetre: Boolean(fenetre || o.occupe?.()),
        // Ceux qui le suivent, pour que l'autre joueur les voie aussi.
        suite: compagnons.map((c) => ({ id: c.id, x: c.sprite.objet.position.x, z: c.sprite.objet.position.z, dir: c.dir, bouge: c.bouge })),
      };
    },
    /** `etat.id` : son personnage. Juste après un changement, l'autre joueur peut encore parler d'un personnage passé chez nous : on l'ignore. */
    deplacerDistant(etat) {
      const d = distants.find((c) => c.id === etat.id);
      if (!d) return;
      // Trop loin (téléportation, changement de lieu) : on le pose directement.
      if (!d.cible || Math.hypot(etat.x - d.sprite.objet.position.x, etat.z - d.sprite.objet.position.z) > 6) {
        d.sprite.objet.position.set(etat.x, 0, etat.z);
      }
      d.cible = etat;
      // Il regarde un menu, une boutique, le tableau… : on le voit à côté de son nom.
      if (d.etiquette) d.etiquette.textContent = etat.fenetre ? `${d.nom} 📖` : d.nom;
    },
    placerRodeur(i, etat) {
      const r = rodeurs[i];
      if (!r) return;
      // Un autre groupe (tiré au hasard) : son chef a peut-être un autre sprite, et le nom change.
      if (etat.chef && etat.chef !== r.chef && r.feuilles?.[etat.chef]) {
        const ancien = r.sprite;
        r.sprite = nouveauSprite(r.feuilles[etat.chef]);
        r.sprite.activerSilhouette(0xff7a6a);
        r.sprite.objet.position.copy(ancien.objet.position);
        r.sprite.objet.visible = ancien.objet.visible;
        scene.remove(ancien.objet);
        ancien.liberer();
        scene.add(r.sprite.objet);
        r.chef = etat.chef;
      }
      if (etat.nom && etat.nom !== r.nom) {
        r.nom = etat.nom;
        if (r.etiquette) r.etiquette.textContent = etat.nom;
      }
      r.etiquette?.classList.toggle('etourdi', Boolean(etat.etourdi));
      const p = r.sprite.objet.position;
      if (!r.cible || !r.sprite.objet.visible || Math.hypot(etat.x - p.x, etat.z - p.z) > 4) p.set(etat.x, 0, etat.z);
      r.vivant = etat.vivant !== false;
      r.sprite.objet.visible = r.vivant && !rodeursCaches;
      r.cible = etat;
    },
    /** Cache (ou remontre) les ennemis visibles, le temps d'une scène de l'histoire. */
    cacherRodeurs(cache = true) {
      rodeursCaches = cache;
      for (const r of rodeurs) r.sprite.objet.visible = Boolean(r.vivant) && !cache;
    },
    /** Pose un compagnon (scènes de l'histoire : Happy assis à table…). `fige` : il y reste au lieu de nous suivre ('depart' : jusqu'à ce qu'on se mette en marche). */
    placerCompagnon(i, x, z, direction, fige = false) {
      const c = compagnons[i];
      if (!c) return;
      c.fige = fige;
      c.course = null;
      c.sprite.objet.position.set(x, 0, z);
      c.but = null;
      c.pause = false;
      if (direction) {
        c.dir = direction;
        c.sprite.jouer(direction);
      }
    },
    /** Pose le joueur. */
    placerJoueur(x, z, direction) {
      joueur.objet.position.set(x, 0, z);
      for (const c of compagnons) c.course = null;
      trajet = [];
      ecartJoueur.but = null;
      if (direction) {
        directionJoueur = direction;
        joueur.jouer(direction);
      }
    },
    /** Un PNJ par son id (pour les scènes de l'histoire) : sa position, le cacher, le faire marcher. */
    pnjParId(id) {
      return pnj.find((p) => p.def.id === id) ?? null;
    },
    /** Fait marcher un PNJ tout droit jusqu'à ce point (scènes de l'histoire) ; la promesse se tient à l'arrivée. */
    marcherPnj(id, x, z, vitesse = 3.4) {
      const p = pnj.find((q) => q.def.id === id);
      if (!p) return Promise.resolve();
      return new Promise((arrive) => {
        p.marche = { x, z, vitesse, arrive };
      });
    },
    /** Cache (ou montre) un personnage de l'équipe, même ordre que positionPersonnage : une scène le montre en PNJ. */
    cacherPersonnage(i, cache = true) {
      const s = [joueur, ...compagnons.map((c) => c.sprite), ...distants.map((d) => d.sprite)][i];
      if (s) s.objet.visible = !cache;
    },
    /** Fait disparaître (ou réapparaître) un PNJ : on ne le voit plus et on ne peut plus lui parler. */
    cacherPnj(id, cache = true) {
      const p = pnj.find((q) => q.def.id === id);
      if (!p) return;
      p.cache = cache;
      p.sprite.objet.visible = !cache;
      if (!cache) return;
      // Un PNJ immobile est un obstacle : on le retire.
      const k = carte.obstacles.findIndex((ob) => ob.pnj === p);
      if (k >= 0) carte.obstacles.splice(k, 1);
    },
    arreter() {
      trajet = [];
      aFaireEnArrivant = null;
      marqueur.visible = false;
    },
  };

  // ---------- Interactions ----------
  function interagir(i) {
    api.arreter();
    pnjQuiParle = i.pnj ?? null;
    if (i.type === 'pnj') {
      const p = i.pnj;
      const lignes = p.def.dialogue ?? [''];
      const texte = lignes[p.replique % lignes.length];
      p.replique += 1;
      const pos = p.sprite.objet.position;
      if (!p.def.fixe) orienter(p, versDirection(joueur.objet.position.x - pos.x, joueur.objet.position.z - pos.z));
      directionJoueur = versDirection(pos.x - joueur.objet.position.x, pos.z - joueur.objet.position.z);
      joueur.jouer(directionJoueur);
      lien?.envoyer('parler', { i: pnj.indexOf(p), replique: p.replique, dir: p.def.fixe ? null : p.dir });
      p.attente = 6;
      p.but = null;
      p.enConversation = true;
      // Un PNJ de l'histoire peut lancer une scène au lieu d'une simple réplique.
      if (p.def.action) return lancer(p.def.action);
      if (o.surPnj?.(p.def, api)) return;
      ouvrirDialogue([{ qui: p.def.nom, texte }]);
    } else {
      if (i.regard) {
        directionJoueur = i.regard;
        joueur.jouer(i.regard);
      }
      lancer(i.action);
    }
  }

  /** Lance une action ; si elle dure (promesse), on bloque les autres interactions jusqu'à sa fin. */
  function lancer(action) {
    const resultat = action(api);
    if (resultat && typeof resultat.then === 'function') {
      enScene = true;
      resultat.finally(() => {
        enScene = false;
      });
    }
    return resultat;
  }

  function surPointeur(e) {
    if (occupe()) return;
    const rayon = jeu.rendu.rayon(e);
    for (const i of interactifs) {
      if (i.objet && rayon.intersectObject(i.objet, true).length) {
        if (i === proche) interagir(i);
        else {
          allerVers(i.x, i.z);
          aFaireEnArrivant = i;
          marqueur.visible = false;
        }
        return;
      }
    }
    const point = pointAuSol(rayon.ray);
    if (point) {
      allerVers(point.x, point.z);
      aFaireEnArrivant = null;
      marqueur.position.set(point.x, hauteurSol(point.x, point.z) + 0.04, point.z);
      marqueur.rotation.x = -Math.PI / 2 - Math.atan(pente(point.x, point.z));
      marqueur.visible = true;
    }
  }

  function allerVers(x, z) {
    const pos = joueur.objet.position;
    const b = o.bornes;
    x = THREE.MathUtils.clamp(x, b.x1, b.x2);
    z = THREE.MathUtils.clamp(z, b.z1, b.z2);
    trajet = (chemin({ x: pos.x, z: pos.z }, { x, z }, carte, optionsChemin) ?? []).map((p) => new THREE.Vector3(p.x, 0, p.z));
  }

  function surTouche(e) {
    if (fenetre) {
      if (e.key === 'Escape') fenetre.fermer();
      return;
    }
    if (o.menu && !occupe() && (e.key === 'Escape' || e.key === 'm' || e.key === 'M')) {
      e.preventDefault();
      ouvrirFenetre(o.menu.ouvrir);
      return;
    }
    if (dialogue) {
      if (jeu.entrees.est(e, 'valider')) {
        e.preventDefault();
        avancerDialogue();
      }
      return;
    }
    if (o.surTouche?.(e)) return;
    if (occupe()) return;
    if (jeu.entrees.est(e, 'valider') && proche) {
      e.preventDefault();
      interagir(proche);
      return;
    }
    // Devant une sortie, Entrée la prend aussi (pas besoin de marcher jusqu'au bout).
    const sortie = jeu.entrees.est(e, 'valider') && sorties.find((s) => s.proche(joueur.objet.position));
    if (sortie) {
      e.preventDefault();
      partir(sortie.action);
    }
  }

  function placer(element, point) {
    const p = jeu.rendu.versEcran(point);
    element.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    element.style.visibility = p.devant ? '' : 'hidden';
  }

  // ---------- Relief du sol ----------
  /** Pente du sol vers le sud en (x, z). */
  const pente = (x, z) => (hauteurSol(x, z + 0.1) - hauteurSol(x, z - 0.1)) / 0.2;

  /** Pose un personnage sur le sol (pont bombé…), son ombre à plat dans la pente. */
  function poserAuSol(sprite) {
    const p = sprite.objet.position;
    p.y = hauteurSol(p.x, p.z);
    sprite.pencherOmbre(pente(p.x, p.z));
  }

  /** Point du sol sous le pointeur, relief compris : on descend le long du rayon jusqu'à toucher le sol. */
  function pointAuSol(ray) {
    const plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (let y = carte.hauteurMax ?? 0; y > 0; y -= 0.05) {
      plan.constant = -y;
      const point = ray.intersectPlane(plan, new THREE.Vector3());
      if (point && hauteurSol(point.x, point.z) >= y) return point;
    }
    plan.constant = 0;
    return ray.intersectPlane(plan, new THREE.Vector3());
  }

  // ---------- Pendant un dialogue, chacun s'écarte des autres (voir espacement.js) ----------
  const FOND_FACE_A_FACE = 1.6; // on parle à quelqu'un de plus près, sinon il faudrait le contourner
  const ESSAIS_MAX = 3; // un personnage qui ne trouve pas mieux ne piétine pas
  const auSol = (sprite, but) => ({ ...(but ?? { x: sprite.objet.position.x, z: sprite.objet.position.z }), l: (sprite.hauteur * sprite.objet.scale.y) / HAUTEUR_NORMALE });
  const horsSorties = (p) => !sorties.some((s) => s.franchie(new THREE.Vector3(p.x, 0, p.z)));

  function chercherPlace(qui, sprite, autres, options = { permis: horsSorties }) {
    if (qui.but || qui.essais >= ESSAIS_MAX) return;
    qui.but = placeEcartee(auSol(sprite), autres, carte, options);
    if (qui.but) qui.essais += 1;
  }

  function sEcarter() {
    // Dès qu'on repart, les compagnons nous suivent comme d'habitude.
    if (joueurBouge) {
      ecartJoueur.but = null;
      for (const c of compagnons) {
        c.but = null;
        c.pause = false;
      }
      return;
    }
    const pos = joueur.objet.position;
    compagnons.forEach((c, i) => {
      const loin = c.sprite.objet.position.distanceTo(pos);
      // Encore en route vers nous : il arrive d'abord. Ensuite il garde sa place, même entre deux dialogues.
      c.pause = !c.fige && loin < 4 + i && (c.pause || Boolean(dialogue && loin < 2.5 + i));
      if (!c.pause) c.but = null;
    });
    if (!dialogue) return;
    const parle = (p) => dialogue.lignes.some(({ qui }) => qui && repondAuNom(p.def, qui));
    const visibles = pnj.filter((p) => p.sprite.objet.visible);
    const amis = distants.filter((d) => d.sprite.objet.visible).map((d) => auSol(d.sprite));
    // Le joueur ne bouge que pour celui à qui il parle (à 2, l'invité laisse aussi la place à l'hôte), sans s'éloigner au point
    // de ne plus pouvoir lui parler. Un plan de l'histoire l'a déjà bien placé.
    if (vitesseMarche && joueur.objet.visible && !o.plan?.()) {
      const debout = visibles.filter((p) => parle(p) && !p.def.assis && !p.def.hauteur);
      const aPortee = interactifs.filter((i) => debout.includes(i.pnj) && Math.hypot(pos.x - i.x, pos.z - i.z) < i.portee);
      const permis = (p) => horsSorties(p) && aPortee.every((i) => Math.hypot(p.x - i.x, p.z - i.z) < i.portee * 0.95);
      chercherPlace(ecartJoueur, joueur, [...debout.map((p) => auSol(p.sprite)), ...(lien && !lien.autorite ? amis : [])], { permis, fond: FOND_FACE_A_FACE });
    }
    const presents = [
      ...(joueur.objet.visible ? [auSol(joueur, ecartJoueur.but)] : []),
      ...amis,
      ...rodeurs.filter((r) => r.sprite.objet.visible).map((r) => auSol(r.sprite)),
      ...visibles.filter((p) => !mobile(p.def) || parle(p)).map((p) => auSol(p.sprite)),
    ];
    for (const c of compagnons) {
      if (!c.sprite.objet.visible) continue;
      const autres = compagnons.filter((a) => a !== c && a.sprite.objet.visible).map((a) => auSol(a.sprite, a.but));
      if (c.pause) chercherPlace(c, c.sprite, [...presents, ...autres]);
    }
  }

  /** Un pas tranquille vers sa place ; il s'arrête une fois arrivé. */
  function rejoindrePlace(qui, pos, dt) {
    const [dx, dz] = [qui.but.x - pos.x, qui.but.z - pos.z];
    const reste = Math.hypot(dx, dz);
    const part = Math.min(1, (vitesseMarche * 0.6 * dt) / (reste || 1));
    pos.x += dx * part;
    pos.z += dz * part;
    if (part === 1) qui.but = null;
    return versDirection(dx, dz);
  }

  // ---------- Compagnons ----------
  function suivre(dt) {
    let devant = joueur.objet.position;
    for (const c of compagnons) {
      if (c.fige === 'depart' && joueurBouge) c.fige = false;
      const pos = c.sprite.objet.position;
      // Il vient de changer de joueur : il court le rejoindre. Personne ne le suit tant qu'il n'est pas arrivé.
      if (c.course) {
        const but = joueur.objet.position;
        const loin = Math.hypot(but.x - pos.x, but.z - pos.z);
        const vitesse = vitesseMarche * Math.min(4, Math.max(1.9, loin / 8));
        const { dx, dz, arrive } = courirVers(pos, but, carte, c.course, { dt, vitesse, options: optionsChemin });
        c.bouge = Math.hypot(dx, dz) > 1e-4;
        if (c.bouge) c.sprite.jouer((c.dir = versDirection(dx, dz)));
        if (arrive) c.course = null;
        c.sprite.mettreAJour(dt, c.bouge);
        continue;
      }
      const dir = new THREE.Vector3(devant.x - pos.x, 0, devant.z - pos.z);
      const ecart = dir.length();
      let bouge = false;
      if (c.but) {
        bouge = true;
        c.dir = rejoindrePlace(c, pos, dt);
        c.sprite.jouer(c.dir);
      } else if (ecart > 1.1 && !c.fige && !c.pause) {
        // Plus il est loin, plus il se dépêche.
        const vitesse = vitesseMarche * Math.min(1.6, 0.6 + (ecart - 1.1));
        dir.normalize().multiplyScalar(Math.min(vitesse * dt, ecart - 1.1));
        pos.x += dir.x;
        pos.z += dir.z;
        bouge = true;
        c.dir = versDirection(dir.x, dir.z);
        c.sprite.jouer(c.dir);
      }
      c.bouge = bouge;
      // Trop loin (téléporté, coincé) : il rejoint d'un coup.
      if (ecart > 8 && !c.fige && !c.pause) pos.set(devant.x + 0.8, 0, devant.z + 0.6);
      c.sprite.mettreAJour(dt, bouge);
      devant = pos;
    }
  }

  // ---------- Passants ----------
  /** Un des deux joueurs est en train de lui parler. */
  const onLuiParle = (p) => Boolean((dialogue && proche?.pnj === p) || (suivi && pnj[suivi.pnj] === p));

  function promener(p, dt) {
    if (p.def.flane) {
      const avant = p.dir;
      flaner(p, dt, { tous: pnj, carte, joueurs: [joueur, ...distants.map((d) => d.sprite)].map((s) => s.objet.position), parle: onLuiParle });
      if (p.dir !== avant) p.sprite.jouer(p.dir);
      p.sprite.mettreAJour(dt, p.bouge);
      return;
    }
    const pos = p.sprite.objet.position;
    const prochesDuJoueur = onLuiParle(p) || [joueur, ...distants.map((d) => d.sprite)].some((s) => pos.distanceTo(s.objet.position) < 1.1);
    p.bouge = false;
    if (!p.but || prochesDuJoueur) {
      p.attente -= dt;
      if (!prochesDuJoueur && p.attente <= 0) {
        // Nouveau but au hasard autour de sa « maison » : un endroit libre, qu'on voit d'ici
        // (en ligne droite, sans mur ni objet entre les deux), pour ne pas marcher contre les murs.
        p.but = null;
        for (let essai = 0; essai < 10 && !p.but; essai++) {
          const angle = Math.random() * Math.PI * 2;
          const rayon = 1 + Math.random() * Math.max(p.def.balade - 1, 0.5);
          const x = p.maison.x + Math.cos(angle) * rayon;
          const z = p.maison.z + Math.sin(angle) * rayon;
          if (!bloque(x, z, carte, 0.4) && ligneLibre({ x: pos.x, z: pos.z }, { x, z }, carte, 0.4)) p.but = new THREE.Vector3(x, 0, z);
        }
        if (!p.but) p.attente = 1 + Math.random() * 2;
      }
      p.sprite.mettreAJour(dt, false);
      return;
    }
    const dir = new THREE.Vector3().subVectors(p.but, pos);
    dir.y = 0;
    if (dir.length() < 0.15) {
      p.but = null;
      p.attente = 1.5 + Math.random() * 4;
      p.sprite.mettreAJour(dt, false);
      return;
    }
    dir.normalize().multiplyScalar(VITESSE_PASSANT * dt);
    const apres = glisser(pos.x, pos.z, dir.x, dir.z, carte, 0.3);
    const bouge = Math.hypot(apres.x - pos.x, apres.z - pos.z) > 1e-4;
    pos.x = apres.x;
    pos.z = apres.z;
    if (!bouge) {
      p.but = null;
      p.attente = 0.5 + Math.random() * 2;
    } else orienter(p, versDirection(dir.x, dir.z));
    p.bouge = bouge;
    p.sprite.mettreAJour(dt, bouge);
  }

  /** PNJ d'une scène de l'histoire : il marche vers un point, ou s'anime à sa façon (`animer(sprite, dt)`). */
  function animerPourScene(p, dt) {
    if (p.marche) {
      const { x, z, vitesse, arrive } = p.marche;
      const pos = p.sprite.objet.position;
      const [dx, dz] = [x - pos.x, z - pos.z];
      const reste = Math.hypot(dx, dz);
      const part = Math.min(1, (vitesse * dt) / (reste || 1));
      pos.x += dx * part;
      pos.z += dz * part;
      if (reste > 0.01) orienter(p, versDirection(dx, dz));
      p.sprite.mettreAJour(dt, true);
      if (part === 1 || reste < 0.01) {
        p.marche = null;
        arrive();
      }
      return true;
    }
    if (!p.def.animer) return false;
    if (!p.cache) p.def.animer(p.sprite, dt);
    return true;
  }

  return {
    scene,
    camera,
    api,
    demarrer() {
      jeu.rendu.reglerFlou(...(o.flou ?? [0.42, 3.5]));
      ui = el('div', 'hub');
      ui.append(el('div', 'hub-titre', T.titre));
      ui.aide = el('div', 'hub-aide', T.aide);
      ui.invite = el('div', 'hub-invite');
      ui.invite.hidden = true;
      ui.append(ui.aide, ui.invite);
      if (o.menu) {
        const bouton = el('button', 'bouton-menu', o.menu.texte);
        bouton.addEventListener('click', () => !occupe() && ouvrirFenetre(o.menu.ouvrir));
        ui.append(bouton);
      }
      for (const p of pnj) {
        p.etiquette = el('div', 'etiquette-pnj', p.def.nom);
        ui.append(p.etiquette);
      }
      joueur.etiquette = el('div', 'etiquette-joueur', o.joueur.nom);
      ui.append(joueur.etiquette);
      for (const c of compagnons) {
        c.etiquette = el('div', 'etiquette-joueur', c.nom);
        ui.append(c.etiquette);
      }
      for (const d of distants) {
        d.etiquette = el('div', 'etiquette-joueur distant', d.nom);
        ui.append(d.etiquette);
      }
      for (const r of rodeurs) {
        r.etiquette = el('div', 'etiquette-joueur rodeur', r.nom);
        ui.append(r.etiquette);
      }
      jeu.ui.append(ui);

      const c = cadrer(joueur.objet.position);
      reglerVue(joueur.objet.position);
      camera.position.set(c.x, solCamera(c), c.z).add(decalage);
      dernierPlan = o.plan?.() ?? null;
      if (dernierPlan) {
        partPlan = 1;
        camera.position.copy(dernierPlan.position);
      }
      regarder();
      jeu.rendu.renderer.domElement.addEventListener('pointerdown', surPointeur);
      jeu.entrees.surTouche = surTouche;
      o.surDemarrer?.(api);
      // En développement seulement : accès depuis la console pour tester (téléporter le joueur…).
      if (import.meta.env?.DEV) {
        /** Où est chacun à l'écran, et comment on l'y fait marcher. */
        const personnages = () =>
          [[{ id: idJoueur, sprite: joueur }], compagnons, distants].flatMap((liste, k) =>
            liste.map((c) => ({ id: c.id, sorte: ['joueur', 'compagnon', 'distant'][k], x: c.sprite.objet.position.x, z: c.sprite.objet.position.z })),
          );
        window.__exploration = { api, carte, scene, camera, personnages, avancer: (dt) => this.mettreAJour(dt) };
      }
    },

    mettreAJour(dt) {
      const pos = joueur.objet.position;
      const dir = new THREE.Vector3();
      let coef = 1;
      if (!occupe()) {
        const e = jeu.entrees;
        if (e.actif('haut')) dir.z -= 1;
        if (e.actif('bas')) dir.z += 1;
        if (e.actif('gauche')) dir.x -= 1;
        if (e.actif('droite')) dir.x += 1;
        if (dir.lengthSq() > 0) api.arreter();
        else if (aFaireEnArrivant && Math.hypot(pos.x - aFaireEnArrivant.x, pos.z - aFaireEnArrivant.z) < aFaireEnArrivant.portee * 0.8) {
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
          } else if (reste < vitesseMarche * dt) {
            coef = reste / (vitesseMarche * dt);
          }
        }
      }
      let bouge = false;
      if (dir.lengthSq() > 0) {
        dir.normalize().multiplyScalar(vitesseMarche * dt * coef);
        const avant = { x: pos.x, z: pos.z };
        const apres = glisser(pos.x, pos.z, dir.x, dir.z, carte);
        pos.x = apres.x;
        pos.z = apres.z;
        bouge = Math.hypot(apres.x - avant.x, apres.z - avant.z) > 1e-4;
        if (!bouge && trajet.length) api.arreter();
        directionJoueur = versDirection(dir.x, dir.z);
        joueur.jouer(directionJoueur);
        // Marcher de côté ne change rien : la caméra garde son cadrage.
        const versLeSud = dir.z / dir.length();
        if (bouge && Math.abs(versLeSud) > 0.5) descend = versLeSud > 0;
      }
      joueurBouge = bouge;
      sEcarter();
      const recule = Boolean(ecartJoueur.but); // il garde les yeux sur celui à qui il parle
      if (recule) rejoindrePlace(ecartJoueur, pos, dt);
      joueur.mettreAJour(dt, bouge || recule);
      suivre(dt);
      for (const d of distants) {
        if (d.cible) {
          const p = d.sprite.objet.position;
          p.x += (d.cible.x - p.x) * (1 - Math.exp(-dt * 12));
          p.z += (d.cible.z - p.z) * (1 - Math.exp(-dt * 12));
          d.sprite.jouer(d.cible.dir);
        }
        d.sprite.mettreAJour(dt, Boolean(d.cible?.bouge));
      }
      for (const r of rodeurs) {
        if (r.cible) {
          const p = r.sprite.objet.position;
          p.x += (r.cible.x - p.x) * (1 - Math.exp(-dt * 15));
          p.z += (r.cible.z - p.z) * (1 - Math.exp(-dt * 15));
          r.sprite.jouer(r.cible.dir ?? 'bas');
          // Dans une maison, on ne voit pas à travers les murs.
          if (o.rodeurVisible) r.sprite.objet.visible = Boolean(r.vivant) && !rodeursCaches && o.rodeurVisible(p, pos);
        }
        r.sprite.mettreAJour(dt, Boolean(r.cible?.bouge));
      }
      o.chaqueImage?.(api, dt);
      partagerVie(dt);

      // Sorties franchies.
      if (!parti) {
        for (const s of sorties) {
          if (s.franchie(pos)) {
            partir(s.action);
            break;
          }
        }
      }

      // PNJ : les immobiles regardent autour d'eux, les passants se promènent.
      for (const p of pnj) {
        // `assis` : il respire, et boit un coup de temps en temps (voir assis.js) ;
        // chaque joueur l'anime de son côté, rien à synchroniser.
        if (p.def.assis) {
          p.attente -= dt;
          if (p.attente <= 0) {
            const { image } = p.sprite;
            // Il lève sa chope (2), boit (3), la redescend (2 encore), puis la repose.
            const suivante = image === 2 ? (p.aBu ? 0 : 3) : image === 3 ? 2 : Math.random() < 0.2 ? 2 : 1 - image;
            p.aBu = image === 3;
            p.sprite.figer(p.def.direction, suivante);
            p.attente = suivante === 2 ? 0.35 : suivante === 3 ? 1.2 : 0.8 + Math.random() * 0.8;
          }
          continue;
        }
        // Chaque joueur anime de son côté les personnages d'une scène.
        if (animerPourScene(p, dt)) continue;
        if (lien && !lien.autorite) {
          // C'est l'autre joueur (l'hôte) qui fait vivre les habitants : on le suit.
          if (p.cible) {
            const sp = p.sprite.objet.position;
            const pas = Math.hypot(p.cible.x - sp.x, p.cible.z - sp.z) > 3 ? 1 : 1 - Math.exp(-dt * 12);
            sp.x += (p.cible.x - sp.x) * pas;
            sp.z += (p.cible.z - sp.z) * pas;
          }
          p.sprite.mettreAJour(dt, p.bouge);
          continue;
        }
        // À 2, les passants continuent même si l'hôte lit un dialogue ou regarde son menu.
        if (mobile(p.def) && (lien || !occupe())) {
          promener(p, dt);
          continue;
        }
        p.attente -= dt;
        // `fixe` : il garde la direction donnée (seul un dialogue de l'histoire le fait se tourner).
        if (p.attente <= 0 && !mobile(p.def) && !p.def.fixe && !p.def.regarde) {
          p.attente = 3 + Math.random() * 5;
          orienter(p, ['bas', 'bas', 'gauche', 'droite'][Math.floor(Math.random() * 4)]);
        }
        p.sprite.mettreAJour(dt, false);
      }

      seRegarder();

      if (carte.hauteurSol) {
        for (const p of [{ sprite: joueur }, ...compagnons, ...distants, ...rodeurs, ...pnj.filter((q) => mobile(q.def))]) poserAuSol(p.sprite);
      }

      // Caméra qui suit en douceur.
      const c = cadrer(pos);
      reglerVue(pos);
      recul += ((descend ? reculMax(c, pos) : 0) - recul) * (1 - Math.exp(-dt * 2));
      const vise = new THREE.Vector3(c.x, solCamera(c), c.z + recul).add(decalage);
      const plan = o.plan?.();
      ui.classList.toggle('en-plan', Boolean(plan)); // pendant un plan, ni noms, ni titre, ni bouton (style.css)
      dernierPlan = plan ?? dernierPlan;
      if (dernierPlan) {
        partPlan += ((plan ? 1 : 0) - partPlan) * (1 - Math.exp(-dt * 3));
        vise.lerp(dernierPlan.position, partPlan);
      }
      camera.position.lerp(vise, 1 - Math.exp(-dt * (o.cameraCentree ? 16 : 5)));
      regarder();
      camera.updateMatrixWorld();
      remonterImage(dt);

      o.mettreAJourDecor?.(dt, pos, camera.position);
      marqueur.material.opacity = 0.5 + Math.sin(performance.now() / 150) * 0.2;

      // L'interaction la plus proche à portée.
      proche = null;
      let meilleure = Infinity;
      for (const i of interactifs) {
        if (i.pnj?.cache) continue;
        const d = Math.hypot(pos.x - i.x, pos.z - i.z);
        if (d < i.portee && d < meilleure) {
          meilleure = d;
          proche = i;
        }
      }

      if (ui) {
        const sortieProche = sorties.find((s) => s.proche(pos));
        const texte = occupe() ? null : proche ? proche.invite : sortieProche ? sortieProche.invite : null;
        ui.invite.hidden = !texte;
        if (texte) ui.invite.textContent = typeof texte === 'function' ? texte() : texte;
        ui.aide.hidden = Boolean(dialogue);
        for (const p of pnj) {
          const sp = p.sprite.objet.position;
          // Les noms ne s'affichent que de près (les passants encore plus ; attablés : seulement
          // celui à qui on peut parler), pour ne pas encombrer l'écran.
          const visible = !p.cache && (p.def.assis ? proche?.pnj === p : sp.distanceTo(pos) < (p.def.balade ? 6 : 13));
          p.etiquette.hidden = !visible;
          if (visible) {
            const haut = (p.def.hauteur ?? 0) + (p.sprite.hauteur + 0.1) * (p.def.echelle ?? 1);
            placer(p.etiquette, sp.clone().add(new THREE.Vector3(0, haut - (p.def.hauteur ?? 0), 0)));
          }
          p.etiquette.classList.toggle('proche', proche?.pnj === p);
        }
        // Un personnage caché par une scène n'a pas de nom à l'écran.
        for (const c of [{ sprite: joueur, etiquette: joueur.etiquette }, ...compagnons, ...distants]) c.etiquette.hidden = !c.sprite.objet.visible;
        placer(joueur.etiquette, pos.clone().add(new THREE.Vector3(0, 2.05, 0)));
        for (const c of compagnons) placer(c.etiquette, c.sprite.objet.position.clone().add(new THREE.Vector3(0, Math.max(1.4, hauteurDessin(c.sprite.texture.image) + 0.15), 0)));
        for (const d of distants) placer(d.etiquette, d.sprite.objet.position.clone().add(new THREE.Vector3(0, 2.05, 0)));
        for (const r of rodeurs) {
          r.etiquette.hidden = !r.sprite.objet.visible;
          if (r.sprite.objet.visible) placer(r.etiquette, r.sprite.objet.position.clone().add(new THREE.Vector3(0, r.sprite.hauteur + 0.05, 0)));
        }
      }
    },

    quitter() {
      parti = true;
      arreterLien?.();
      jeu.rendu.renderer.domElement.removeEventListener('pointerdown', surPointeur);
      joueur.liberer();
      compagnons.forEach((c) => c.sprite.liberer());
      distants.forEach((d) => d.sprite.liberer());
      rodeurs.forEach((r) => r.sprite.liberer());
      o.surQuitter?.();
      pnj.forEach((p) => p.sprite.liberer());
      scene.traverse((objet) => objet.geometry?.dispose());
    },
  };
}
