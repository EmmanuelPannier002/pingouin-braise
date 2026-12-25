/**
 * Scène de la guilde : on se promène dans la grande salle, on parle aux mages,
 * et on choisit une mission sur le mur de quêtes. L'étage est fermé (rang S).
 * La porte mène à la ville.
 *
 * Tout le texte vient de content/fairy/guilde.json et missions.json.
 */
import * as THREE from 'three';
import { creerSceneExploration, el } from '../../engine/exploration.js';
import { construireGuilde, HALL, POINTS } from './decorGuilde.js';
import { estAccomplie, FILTRES, filtrerMissions, formaterJoyaux, missionsDuTableau, peutAccepter, recompenseMission } from './missions.js';
import { adressesTextures, feuilleExploration } from './sprites.js';
import { chargerTextures } from '../../engine/textures.js';

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * @param {{ guilde, missions, ennemisParId, joueurs, etat: () => object, arrivee: 'porte'|'tableau'|'makarov', accueil: boolean,
 *           equipe: [ids] (l'équipe en route), texteEquipe(mission) → texte ou null, refusEquipe(mission) → texte ou null, partirEnEquipe(api, mission),
 *           lancerMission(mission), histoire(cle), drapeaux() → partie.histoire et qui est en route, surDemarrer?(api), raconter(api, lignes), sortir() }} options
 */
export async function creerSceneGuilde(jeu, options) {
  const { guilde, missions, arrivee, lancerMission } = options;
  const T = guilde.textes;
  const scene = new THREE.Scene();

  // Certains mages, missions et répliques n'apparaissent qu'à partir d'un moment de l'histoire (`si`).
  const vrai = (cle) => !cle || Boolean(options.drapeaux()[cle]);
  const missionsRez = missionsDuTableau(missions, 'rez', options.drapeaux());
  const pnj = [...guilde.pnj.filter((p) => !options.pnj?.some((q) => q.id === p.id)), ...(options.pnj ?? [])]
    // Un mage parti avec l'équipe n'est plus dans la salle.
    .filter((p) => !p.absent && !options.absents?.includes(p.id) && vrai(p.si) && !options.equipe.includes(p.id))
    .map((p) => ({
      ...p,
      // Relu à chaque conversation : l'histoire avance pendant qu'on est dans la salle.
      get dialogue() {
        return p.dialogueSi?.find((d) => vrai(d.si))?.dialogue ?? p.dialogue;
      },
    }));
  const missionsEtage = missionsDuTableau(missions, 'etage', options.drapeaux());
  const decor = construireGuilde(scene, {
    textures: await chargerTextures(adressesTextures),
    banniere: guilde.banniere,
    missionsRez,
    missionsEtage,
    texteEtage: T.panneauEtage,
  });

  // Qui on dirige, qui nous suit, et (à 2) le personnage de l'autre joueur.
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = options.joueurs;
  const [feuilleJoueur, feuillesCompagnons, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((def) => feuilleExploration(def))),
    Promise.all(distants.map((def) => feuilleExploration(def))),
    ...pnj.map((def) => feuilleExploration(def)),
  ]);

  let panneau = null; // tableau des quêtes ouvert
  let exploration = null;
  let bourse = null;
  const texteBourse = () => T.bourse.replace('{joyaux}', formaterJoyaux(options.etat().joyaux));

  // ---------- Tableau des quêtes ----------
  function ouvrirTableau(api) {
    const etat = options.etat();
    panneau = el('div', 'tableau-quetes');
    const cadre = el('div', 'tableau-cadre');
    const entete = el('div', 'tableau-entete');
    entete.append(el('h2', '', T.tableauTitre), el('span', 'aide', T.tableauAide));
    const affiches = el('div', 'affiches');
    const affiche = (m) => {
      const a = el('div', 'affiche');
      a.append(el('span', `affiche-rang ${m.rang}`, `Rang ${m.rang}`));
      if (estAccomplie(m, etat)) a.append(el('span', 'affiche-tampon', T.accomplie));
      a.append(el('h3', '', m.titre), el('div', 'affiche-lieu', `${m.lieu} · ${m.client}`), el('div', 'affiche-desc', m.description));
      // Qui on va affronter, mais pas combien ils sont : c'est une surprise.
      const listeEnnemis = [...new Set((m.combat?.ennemis ?? []).map((id) => options.ennemisParId[id]?.nom ?? id))].join(', ');
      if (listeEnnemis) a.append(el('div', 'affiche-ligne', `${T.ennemis} : ${listeEnnemis}`));
      const equipe = !(m.equipe && estAccomplie(m, etat)) && options.texteEquipe(m);
      if (equipe) a.append(el('div', 'affiche-ligne', equipe));
      a.append(el('div', 'affiche-prix', `${T.recompense} : ${formaterJoyaux(recompenseMission(m, options.drapeaux()))} ${T.joyaux}`));
      const enCours = m.histoire && options.histoire?.(m.id) && !estAccomplie(m, etat);
      const finie = m.histoire && estAccomplie(m, etat);
      const bouton = el('button', 'commande', enCours ? T.enCours : finie ? T.accomplie : T.accepter);
      bouton.disabled = !peutAccepter(m, etat).ok || enCours || finie;
      bouton.addEventListener('click', () => accepter(api, m));
      a.append(bouton);
      return a;
    };
    // Par défaut, seulement les quêtes à faire ou en cours ; les onglets montrent les terminées, ou toutes.
    const onglets = el('div', 'tableau-onglets');
    const boutons = FILTRES.map((filtre) => {
      const b = el('button', 'tableau-onglet', `${T.filtres[filtre]} (${filtrerMissions(missionsRez, filtre, etat).length})`);
      b.addEventListener('click', () => montrer(filtre));
      onglets.append(b);
      return b;
    });
    function montrer(filtre) {
      boutons.forEach((b, i) => {
        b.classList.toggle('actif', FILTRES[i] === filtre);
        b.setAttribute('aria-pressed', String(FILTRES[i] === filtre));
      });
      const liste = filtrerMissions(missionsRez, filtre, etat);
      affiches.replaceChildren(...(liste.length ? liste.map(affiche) : [el('p', 'affiches-vide', T.filtresVide[filtre])]));
    }
    montrer(FILTRES[0]);
    const pied = el('div', 'tableau-pied');
    const fermer = el('button', 'commande', T.fermer);
    fermer.addEventListener('click', fermerTableau);
    pied.append(fermer);
    cadre.append(entete, onglets, affiches, pied);
    panneau.append(cadre);
    panneau.addEventListener('pointerdown', (e) => {
      if (e.target === panneau) fermerTableau();
    });
    api.ui.append(panneau);
    (affiches.querySelector('button:not(:disabled)') ?? boutons[0]).focus({ preventScroll: true });
  }
  function fermerTableau() {
    panneau?.remove();
    panneau = null;
  }
  function accepter(api, mission) {
    if (!peutAccepter(mission, options.etat()).ok) return;
    const refus = options.refusEquipe(mission);
    if (refus) {
      fermerTableau();
      return api.ouvrirDialogue([{ qui: T.tableauTitre, texte: refus }]);
    }
    if (mission.equipe) {
      fermerTableau();
      return options.partirEnEquipe(api, mission);
    }
    if (mission.histoire) {
      // Mission de l'histoire : on note qu'elle est acceptée, puis il faut y aller.
      fermerTableau();
      options.accepterHistoire(mission);
      if (mission.histoire.scene) options.raconter(api, mission.histoire.scene);
      else api.ouvrirDialogue([{ qui: T.tableauTitre, texte: mission.histoire.depart }]);
      return;
    }
    api.partir(() => lancerMission(mission));
  }

  const depart = { tableau: POINTS.devantTableau, makarov: POINTS.devantMakarov }[arrivee] ?? POINTS.entree;
  exploration = creerSceneExploration(jeu, {
    scene,
    menu: options.menu,
    surPnj: options.surPnj,
    carte: decor.carte,
    mettreAJourDecor: (dt) => decor.mettreAJour(dt),
    bornes: { x1: HALL.x1 + 0.5, x2: HALL.x2 - 0.5, z1: HALL.z1 + 0.5, z2: POINTS.sortie + 1 },
    decalageCamera: new THREE.Vector3(0, 8.5, 11.5),
    // La caméra ne s'approche pas trop des murs.
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, -7.5, 7.5), z: Math.min(pos.z, 11) }),
    recentrage: (c) => THREE.MathUtils.clamp(11 - c.z, 0, 3.5),
    flou: [0.42, 3.5],
    joueur: { id: meneur.id, feuille: feuilleJoueur, nom: meneur.nom, position: [depart[0] + decalage[0], depart[1] + decalage[1]], direction: arrivee === 'porte' ? 'haut' : 'bas' },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesCompagnons[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: synchro.chaqueImage,
    surQuitter: synchro.surQuitter,
    pnj: pnj.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs: [
      {
        x: POINTS.tableau.x,
        z: POINTS.tableau.z + 0.6,
        portee: 2.4,
        invite: T.tableau,
        objet: decor.tableau,
        regard: 'haut',
        action: ouvrirTableau,
      },
      {
        x: (POINTS.escalier.x1 + POINTS.escalier.x2) / 2,
        z: POINTS.escalier.bas + 0.4,
        portee: 1.9,
        invite: T.etage,
        regard: 'haut',
        action: (api) => api.ouvrirDialogue([{ qui: '', texte: T.etageInterdit }]),
      },
    ],
    sorties: [
      {
        invite: T.sortir,
        proche: (pos) => pos.z > POINTS.sortie - 2.2,
        franchie: (pos) => pos.z > POINTS.sortie,
        action: options.sortir,
      },
    ],
    textes: { titre: guilde.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
    occupe: () => Boolean(panneau),
    surRafraichir: () => bourse && (bourse.textContent = texteBourse()),
    surTouche: (e) => {
      if (!panneau) return false;
      if (e.code === 'Escape') fermerTableau();
      return true;
    },
    surDemarrer(api) {
      synchro.surDemarrer?.(api);
      bourse = el('div', 'guilde-bourse', texteBourse());
      api.ui.append(bourse);
      if (options.accueil) {
        const a = el('div', 'guilde-accueil');
        a.append(el('h1', '', guilde.accueil.titre), el('p', '', guilde.accueil.sousTitre));
        api.ui.append(a);
        setTimeout(() => a.remove(), 4300);
        setTimeout(() => {
          if (!panneau) api.ouvrirDialogue(guilde.accueil.dialogue, undefined, { chacun: true });
        }, 1600);
      }
      options.surDemarrer?.(api);
    },
  });
  return exploration;
}
