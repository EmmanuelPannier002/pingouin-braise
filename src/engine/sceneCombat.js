/**
 * Scène de combat HD-2D : affiche et anime un combat de src/combat/ (logique pure).
 * Caméra fixe, héros à droite (regard à gauche), ennemis à gauche (regard à droite).
 * L'interface (frise, commandes, équipe) est en HTML par-dessus le canvas.
 *
 * Elle ne connaît aucun univers : les combattants, actions et textes viennent du monde qui l'appelle.
 */
import * as THREE from 'three';
import {
  actionsDisponibles,
  choisirActionIA,
  ciblesPossibles,
  creerCombat,
  creerHasard,
  debuterTour,
  executerAction,
  frise,
  unite,
} from '../combat/index.js';
import { Animateur, lineaire } from './animateur.js';
import { gerbe } from './decor.js';
import { FEUILLE_COMBAT, LIGNE_AFFAIBLI, TAILLES_CASE } from './formatSprites.js';
import { habillerJauges } from './jauges.js';
import { SpriteAnime } from './spriteAnime.js';
import { feuilleCombatProvisoire } from './spritesProvisoires.js';

const COULEURS_ELEMENTS = { feu: 0xff6a2a, glace: 0x9fe3ff, ombre: 0xa45bff };
const STATUTS = {
  hate: { texte: 'Hâte !', couleur: 0x7dff9a, classe: 'hate', court: 'Hâte' },
  lenteur: { texte: 'Lenteur…', couleur: 0xc08cff, classe: 'lenteur', court: 'Lent' },
  defense: { texte: 'Défense', couleur: 0x7db7ff, classe: 'defense', court: 'Déf.' },
};
const NB_FRISE = 10;

/** En dessous de cette part de PV, un combattant est affaibli (jauge rouge, pose à moitié à terre). */
export const SEUIL_AFFAIBLI = 0.25;

const POSITIONS_HEROS = [
  [2.7, -1.5],
  [3.3, 0.1],
  [3.9, 1.7],
  [2.1, -3.1],
];

function positionsEnnemis(defs) {
  // Les grands au fond au centre, les autres devant, répartis.
  const normaux = defs.map((d, i) => ({ d, i })).filter(({ d }) => d.taille !== 'grand');
  const grands = defs.map((d, i) => ({ d, i })).filter(({ d }) => d.taille === 'grand');
  const pos = [];
  const zNormaux = normaux.length === 1 ? [1.2] : normaux.length === 2 ? [-1.6, 2.2] : [-1.8, 0.1, 2.0];
  normaux.forEach(({ i }, k) => (pos[i] = [-2.7 - (k % 2) * 0.5, zNormaux[k] ?? k]));
  grands.forEach(({ i }, k) => (pos[i] = [-4.6 + k * 0.6, -0.4 + k * 1.5]));
  return pos;
}

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/**
 * @param {import('./jeu.js').Jeu} jeu
 * @param {{ heros, ennemis, actions, textes, intro, construireDecor, retourHub, surFin?, graine?, feuilles? }} options
 *   `feuilles` : images des feuilles de combat déjà chargées, par « camp:id » (sinon sprites provisoires)
 *   surFin(issue) : appelée à la fin du combat ('victoire' | 'defaite') ; peut renvoyer un texte à afficher (récompense…).
 */
export function creerSceneCombat(jeu, options) {
  const { actions, textes, construireDecor, retourHub } = options;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 4, 13);
  camera.lookAt(0, 1.2, 0);
  const decor = construireDecor(scene);
  const animateur = new Animateur();

  let etat;
  let visuels; // id → { sprite, def, base: Vector3, barre }
  let ui = null;
  let enCours = false;
  let quitte = false;
  let choixEnAttente = null; // résolveur de la promesse de choix du joueur
  let ciblesCliquables = [];

  function preparer() {
    for (const v of Object.values(visuels ?? {})) {
      scene.remove(v.sprite.objet);
      v.sprite.liberer();
    }
    etat = creerCombat({
      heros: options.heros,
      ennemis: options.ennemis,
      actions,
      hasard: creerHasard(options.graine ?? Date.now()),
    });
    visuels = {};
    const posE = positionsEnnemis(options.ennemis);
    const defs = [...options.heros, ...options.ennemis];
    etat.unites.forEach((u, i) => {
      const def = defs[i];
      const taille = TAILLES_CASE[def.taille ?? 'normal'];
      // Vraie feuille fournie par le monde (options.feuilles), sinon sprite provisoire.
      const image = options.feuilles?.[`${u.camp}:${def.id}`] ?? feuilleCombatProvisoire(def, u.camp);
      // Les vraies feuilles ont une 6e ligne « affaibli » (voir formatSprites.js).
      const lignes = image.height / taille > FEUILLE_COMBAT.lignes.length ? [...FEUILLE_COMBAT.lignes, LIGNE_AFFAIBLI] : FEUILLE_COMBAT.lignes;
      const sprite = new SpriteAnime(image, { taille, colonnes: FEUILLE_COMBAT.colonnes, lignes });
      const [x, z] = u.camp === 'heros' ? POSITIONS_HEROS[i] : posE[i - options.heros.length];
      sprite.objet.position.set(x, 0, z);
      sprite.image = Math.floor(Math.random() * 4); // pour qu'ils ne respirent pas tous en même temps
      sprite.maillage.userData.idUnite = u.id;
      scene.add(sprite.objet);
      visuels[u.id] = { sprite, def, base: sprite.objet.position.clone() };
    });
    // Pour déboguer depuis la console du navigateur : pingouinDebug.etat
    if (new URLSearchParams(location.search).has('debug')) window.pingouinDebug = { etat, visuels };
  }

  // ---------- Interface ----------

  function construireUI() {
    ui = {};
    ui.racine = el('div', 'combat');
    ui.frise = el('div', 'combat-frise');
    ui.message = el('div', 'combat-message');
    ui.commandes = el('div', 'combat-commandes');
    ui.commandes.hidden = true;
    ui.equipe = el('div', 'combat-equipe');
    ui.etiquettes = el('div', 'combat-etiquettes');
    ui.popups = el('div', 'combat-popups');
    ui.fleche = el('div', 'combat-fleche', '▼');
    ui.fleche.hidden = true;
    ui.racine.append(ui.etiquettes, ui.popups, ui.fleche, ui.frise, ui.message, ui.commandes, ui.equipe);
    jeu.ui.append(ui.racine);

    ui.lignesEquipe = {};
    ui.barresEnnemis = {};
    for (const u of etat.unites) {
      if (u.camp === 'heros') {
        const ligne = el('div', 'membre');
        const nom = el('div', 'membre-nom', u.nom);
        const niveau = options.heros.find((d) => d.id === u.id)?.niveau;
        if (niveau) nom.append(el('span', 'membre-niveau', `Nv ${niveau}`));
        const statuts = el('span', 'membre-statuts');
        nom.append(statuts);
        const pv = jauge('PV', 'pv');
        const pm = jauge('PM', 'pm');
        ligne.append(nom, pv.el, pm.el);
        ui.equipe.append(ligne);
        ui.lignesEquipe[u.id] = { ligne, pv, pm, statuts };
      } else {
        const bloc = el('div', 'etiquette-ennemi');
        const nom = el('div', '', u.nom);
        const statuts = el('span', 'membre-statuts');
        nom.append(statuts);
        const barre = el('div', 'mini-jauge');
        const rempli = el('div');
        barre.append(rempli);
        bloc.append(nom, barre);
        ui.etiquettes.append(bloc);
        ui.barresEnnemis[u.id] = { bloc, rempli, statuts };
      }
    }
  }

  function jauge(libelle, classe) {
    const conteneur = el('div', `jauge ${classe}`);
    const lib = el('span', 'jauge-lib', libelle);
    const barre = el('div', 'jauge-barre');
    const rempli = el('div', 'jauge-rempli');
    barre.append(rempli);
    const valeur = el('span', 'jauge-val');
    conteneur.append(lib, barre, valeur);
    return { el: conteneur, rempli, valeur };
  }

  function badgesStatuts(conteneur, u) {
    conteneur.replaceChildren();
    for (const [cle, info] of Object.entries(STATUTS)) {
      if (u.statuts[cle] > 0) {
        const b = el('span', `badge ${info.classe}`, info.court);
        if (cle !== 'defense') b.title = `${info.court} : encore ${u.statuts[cle]} tour(s)`;
        conteneur.append(b);
      }
    }
  }

  function majEquipe() {
    for (const u of etat.unites) {
      if (u.camp === 'heros') {
        const l = ui.lignesEquipe[u.id];
        l.pv.rempli.style.width = `${(100 * u.pv) / u.pvMax}%`;
        l.pv.valeur.textContent = `${u.pv}/${u.pvMax}`;
        // Jauge verte, puis jaune sous la moitié, rouge quand le héros est affaibli.
        l.pv.el.classList.toggle('moyen', u.pv / u.pvMax < 0.5 && u.pv / u.pvMax >= SEUIL_AFFAIBLI);
        l.pv.el.classList.toggle('critique', u.pv > 0 && u.pv / u.pvMax < SEUIL_AFFAIBLI);
        l.pm.rempli.style.width = `${u.pmMax ? (100 * u.pm) / u.pmMax : 0}%`;
        l.pm.valeur.textContent = `${u.pm}/${u.pmMax}`;
        l.ligne.classList.toggle('ko', u.pv <= 0);
        l.ligne.classList.toggle('actif', etat.actifId === u.id);
        badgesStatuts(l.statuts, u);
      } else {
        const b = ui.barresEnnemis[u.id];
        b.rempli.style.width = `${(100 * u.pv) / u.pvMax}%`;
        b.bloc.classList.toggle('ko', u.pv <= 0);
        badgesStatuts(b.statuts, u);
      }
    }
  }

  function majFrise() {
    ui.frise.replaceChildren(el('div', 'frise-titre', 'Ordre des tours'));
    const liste = el('div', 'frise-liste');
    frise(etat, NB_FRISE).forEach((id, i) => {
      const u = unite(etat, id);
      const jeton = el('div', `jeton ${u.camp}${i === 0 && etat.actifId ? ' actif' : ''}`);
      jeton.style.setProperty('--couleur', visuels[id].def.couleur);
      jeton.append(el('span', 'jeton-initiale', u.nom.slice(0, 2) + (u.nom.match(/ ([A-Z])$/)?.[1] ?? '')));
      jeton.title = u.nom;
      if (u.statuts.hate > 0) jeton.classList.add('hate');
      if (u.statuts.lenteur > 0) jeton.classList.add('lenteur');
      liste.append(jeton);
    });
    ui.frise.append(liste);
  }

  function message(texte) {
    ui.message.textContent = texte;
    ui.message.classList.toggle('visible', Boolean(texte));
  }

  function popup(idUnite, texte, classe) {
    const p = el('div', `popup ${classe}`, texte);
    const v = visuels[idUnite];
    p.monde = v.sprite.objet.position.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.75, 0));
    p.age = 0;
    ui.popups.append(p);
  }

  function placerHTML(dt) {
    if (!ui) return;
    for (const p of [...ui.popups.children]) {
      p.age += dt;
      const e = jeu.rendu.versEcran(p.monde);
      p.style.transform = `translate(${e.x}px, ${e.y - p.age * 40}px) translate(-50%, -50%)`;
      p.style.opacity = String(Math.max(0, 1 - Math.max(0, p.age - 0.8) / 0.4));
      if (p.age > 1.2) p.remove();
    }
    for (const [id, b] of Object.entries(ui.barresEnnemis)) {
      const v = visuels[id];
      const e = jeu.rendu.versEcran(v.base.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.84, 0)));
      b.bloc.style.transform = `translate(${e.x}px, ${e.y}px) translate(-50%, -100%)`;
    }
    if (ui.flecheCible) {
      const v = visuels[ui.flecheCible];
      const e = jeu.rendu.versEcran(v.sprite.objet.position.clone().add(new THREE.Vector3(0, v.sprite.hauteur * 0.95, 0)));
      ui.fleche.style.transform = `translate(${e.x}px, ${e.y + Math.sin(performance.now() / 120) * 4}px) translate(-50%, -100%)`;
    }
  }

  // ---------- Choix du joueur ----------

  function boutons(titre, options, retour) {
    ui.commandes.replaceChildren();
    ui.commandes.append(el('div', 'commandes-titre', titre));
    const aide = el('div', 'commandes-aide');
    const liste = el('div', 'commandes-liste');
    options.forEach((opt, i) => {
      const b = el('button', 'commande');
      b.append(el('span', 'commande-touche', String(i + 1)), el('span', 'commande-nom', opt.nom));
      if (opt.detail) b.append(el('span', 'commande-detail', opt.detail));
      b.disabled = opt.desactive ?? false;
      b.addEventListener('click', opt.choisir);
      const montrer = () => {
        aide.textContent = opt.aide ?? '';
        opt.survol?.();
      };
      b.addEventListener('pointerenter', montrer);
      b.addEventListener('focus', montrer);
      b.addEventListener('pointerleave', () => opt.quitter?.());
      liste.append(b);
    });
    ui.commandes.append(liste, aide);
    if (retour) {
      const r = el('button', 'commande retour', '← Retour');
      r.addEventListener('click', retour);
      ui.commandes.append(r);
    }
    ui.options = options;
    ui.retour = retour;
    ui.commandes.hidden = false;
    liste.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function viser(id) {
    ui.flecheCible = id;
    ui.fleche.hidden = !id;
  }

  function choixJoueur(acteur) {
    return new Promise((resoudre) => {
      choixEnAttente = (choix) => {
        choixEnAttente = null;
        ciblesCliquables = [];
        viser(null);
        ui.commandes.hidden = true;
        resoudre(choix);
      };
      menuActions(acteur);
    });
  }

  function menuActions(acteur) {
    ciblesCliquables = [];
    viser(null);
    const opts = actionsDisponibles(etat, acteur.id).map((a) => ({
      nom: a.nom,
      detail: a.cout ? `${a.cout} PM` : '',
      aide: a.description,
      desactive: !a.utilisable,
      choisir: () => menuCibles(acteur, a),
    }));
    boutons(`Tour de ${acteur.nom}`, opts, null);
  }

  function menuCibles(acteur, action) {
    if (action.cible === 'soi' || action.cible === 'tous_ennemis') {
      choixEnAttente({ acteurId: acteur.id, actionId: action.id });
      return;
    }
    const ids = ciblesPossibles(etat, acteur.id, action.id);
    ciblesCliquables = ids.map((id) => ({
      id,
      maillage: visuels[id].sprite.maillage,
      choisir: () => choixEnAttente({ acteurId: acteur.id, actionId: action.id, cibleId: id }),
    }));
    const opts = ids.map((id) => {
      const u = unite(etat, id);
      return {
        nom: u.nom,
        detail: `${u.pv}/${u.pvMax} PV`,
        survol: () => viser(id),
        choisir: () => choixEnAttente({ acteurId: acteur.id, actionId: action.id, cibleId: id }),
      };
    });
    boutons(`${action.nom} : sur qui ?`, opts, () => menuActions(acteur));
    viser(ids[0]);
  }

  function surPointeur(e) {
    if (!choixEnAttente || ciblesCliquables.length === 0) return;
    const rayon = jeu.rendu.rayon(e);
    const touches = rayon.intersectObjects(ciblesCliquables.map((c) => c.maillage), false);
    // alphaTest ne s'applique pas au lancer de rayon : on prend la cible la plus proche.
    const t = touches[0];
    if (t) ciblesCliquables.find((c) => c.maillage === t.object)?.choisir();
  }

  function surDeplacement(e) {
    if (!choixEnAttente || ciblesCliquables.length === 0) return;
    const t = jeu.rendu.rayon(e).intersectObjects(ciblesCliquables.map((c) => c.maillage), false)[0];
    if (t) viser(t.object.userData.idUnite);
  }

  function surTouche(e) {
    if (!ui?.options || ui.commandes.hidden) return;
    const n = Number.parseInt(e.key, 10);
    if (n >= 1 && n <= ui.options.length) {
      const opt = ui.options[n - 1];
      if (!opt.desactive) opt.choisir();
    } else if ((e.key === 'Escape' || e.key === 'Backspace') && ui.retour) {
      ui.retour();
    }
  }

  /**
   * Pose au repos : la garde normale, ou, quand les PV sont dans le rouge (moins de 25 %),
   * le personnage affaibli (ligne « affaibli » si la feuille en a une, sinon 2e image de la ligne « ko »).
   */
  function poseAuRepos(u) {
    const sprite = visuels[u.id].sprite;
    if (u.pv / u.pvMax >= SEUIL_AFFAIBLI) sprite.jouer('attente');
    else if (sprite.lignes.includes(LIGNE_AFFAIBLI)) sprite.jouer(LIGNE_AFFAIBLI);
    else sprite.figer('ko', 1);
  }

  // ---------- Animations des événements ----------

  async function avancerVers(idActeur, idCible, aller = true) {
    const v = visuels[idActeur];
    const cible = visuels[idCible].base;
    const depart = v.base;
    const arrivee = depart.clone().lerp(cible, 0.55);
    arrivee.x += v.base.x > 0 ? 1.0 : -1.0;
    const [de, vers] = aller ? [depart, arrivee] : [arrivee, depart];
    await animateur.interpoler(0.38, (t) => v.sprite.objet.position.lerpVectors(de, vers, t), lineaire);
  }

  async function encaisser(evt) {
    const v = visuels[evt.cible];
    v.sprite.jouer('degats', { redemarrer: true });
    popup(evt.cible, String(evt.montant), evt.faiblesse ? 'degats faiblesse' : 'degats');
    if (evt.faiblesse) popup(evt.cible, 'Faiblesse !', 'info');
    const base = v.sprite.objet.position.clone();
    await animateur.interpoler(0.5, (t) => {
      v.sprite.eclat = (1 - t) * 0.9;
      v.sprite.objet.position.x = base.x + Math.sin(t * 40) * 0.08 * (1 - t);
    });
    v.sprite.objet.position.copy(base);
  }

  async function jouerEvenements(evts) {
    const [act, ...suite] = evts;
    const acteur = unite(etat, act.acteur);
    const action = actions[act.action];
    const va = visuels[act.acteur];
    message(`${acteur.nom} : ${action.nom}`);

    const physique = action.effet.type === 'degats' && action.effet.base !== 'mag';
    const couleur =
      action.effet.type === 'degats'
        ? COULEURS_ELEMENTS[action.effet.element] ?? 0xffffff
        : STATUTS[action.effet.statut]?.couleur ?? 0xffffff;

    if (physique) {
      await avancerVers(act.acteur, act.cibles[0], true);
      va.sprite.jouer('attaque', { redemarrer: true });
      await animateur.attendre(0.35);
    } else if (action.cible !== 'soi') {
      va.sprite.jouer('magie', { redemarrer: true });
      gerbe(scene, animateur, va.base.clone().add(new THREE.Vector3(0, va.sprite.hauteur * 0.8, 0)), { couleur, nombre: 25, vitesse: 1.5, gravite: 1 });
      await animateur.attendre(0.8);
    } else {
      await animateur.attendre(0.3);
    }

    // Effets sur les cibles (tous en même temps).
    const coups = [];
    for (const evt of suite) {
      if (evt.type === 'degats') {
        const vc = visuels[evt.cible];
        if (!physique) {
          coups.push(
            gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, vc.sprite.hauteur * 0.5, 0.2)), {
              couleur,
              nombre: 45,
              vitesse: 3.5,
            }),
          );
        }
        coups.push(encaisser(evt));
      } else if (evt.type === 'statut') {
        const vc = visuels[evt.cible];
        const info = STATUTS[evt.statut];
        popup(evt.cible, info.texte, `statut ${info.classe}`);
        coups.push(
          gerbe(scene, animateur, vc.base.clone().add(new THREE.Vector3(0, 0.3, 0.1)), {
            couleur: info.couleur,
            nombre: 35,
            vitesse: 2,
            gravite: 2.5,
          }),
        );
      }
    }
    await Promise.all(coups);

    const kos = suite.filter((e) => e.type === 'ko');
    await Promise.all(
      kos.map(async (evt) => {
        const v = visuels[evt.cible];
        await v.sprite.jouer('ko', { redemarrer: true });
        if (unite(etat, evt.cible).camp === 'ennemis') {
          await animateur.interpoler(0.5, (t) => (v.sprite.opacite = 1 - t));
          v.sprite.objet.visible = false;
        }
      }),
    );

    if (physique) await avancerVers(act.acteur, act.cibles[0], false);
    for (const u of etat.unites) {
      if (u.pv > 0) poseAuRepos(u);
    }
    majEquipe();
    majFrise();
    await animateur.attendre(0.6);
    message('');
  }

  // ---------- Déroulement ----------

  async function derouler() {
    enCours = true;
    message(options.intro ?? '');
    await animateur.attendre(1.4);
    message('');
    while (!etat.issue && !quitte) {
      const acteur = debuterTour(etat);
      majFrise();
      majEquipe();
      let choix;
      if (acteur.camp === 'heros') {
        choix = await choixJoueur(acteur);
      } else {
        message(`Au tour de ${acteur.nom}…`);
        await animateur.attendre(0.55);
        choix = choisirActionIA(etat, acteur.id);
      }
      if (quitte) return;
      const evts = executerAction(etat, choix);
      await jouerEvenements(evts);
    }
    if (!quitte) afficherFin();
    enCours = false;
  }

  function afficherFin() {
    const victoire = etat.issue === 'victoire';
    if (victoire) {
      for (const u of etat.unites) if (u.camp === 'heros' && u.pv > 0) visuels[u.id].sprite.jouer('magie', { redemarrer: true });
    }
    const fin = el('div', `combat-fin ${etat.issue}`);
    const boite = el('div', 'fin-boite');
    boite.append(el('h2', '', victoire ? textes.victoire : textes.defaite));
    const detail = options.surFin?.(etat.issue);
    if (detail) boite.append(el('p', 'fin-detail', detail));
    const rejouer = el('button', 'commande', textes.recommencer);
    rejouer.addEventListener('click', () => {
      fin.remove();
      relancer();
    });
    const hub = el('button', 'commande', textes.retour);
    hub.addEventListener('click', () => retourHub());
    boite.append(rejouer, hub);
    fin.append(boite);
    ui.racine.append(fin);
    rejouer.focus({ preventScroll: true });
  }

  function relancer() {
    animateur.vider();
    preparer();
    ui.racine.remove();
    construireUI();
    majEquipe();
    majFrise();
    derouler();
  }

  preparer();

  return {
    scene,
    camera,
    demarrer() {
      habillerJauges();
      jeu.rendu.reglerFlou(0.4, 3);
      construireUI();
      majEquipe();
      majFrise();
      jeu.rendu.renderer.domElement.addEventListener('pointerdown', surPointeur);
      jeu.rendu.renderer.domElement.addEventListener('pointermove', surDeplacement);
      jeu.entrees.surTouche = surTouche;
      if (!enCours) derouler();
    },
    mettreAJour(dt) {
      animateur.mettreAJour(dt);
      for (const v of Object.values(visuels)) v.sprite.mettreAJour(dt);
      decor.mettreAJour?.(dt);
      placerHTML(dt);
    },
    quitter() {
      quitte = true;
      animateur.vider();
      jeu.rendu.renderer.domElement.removeEventListener('pointerdown', surPointeur);
      jeu.rendu.renderer.domElement.removeEventListener('pointermove', surDeplacement);
      for (const v of Object.values(visuels)) v.sprite.liberer();
    },
  };
}
