/**
 * Scène de la ville : on s'y promène entre la guilde, la place, le marché, le canal et la gare.
 * Les habitants sont des sprites existants recolorés (voir content/fairy/ville.json).
 */
import * as THREE from 'three';
import { creerSceneExploration } from '../../engine/exploration.js';
import { BORNES_VILLE, construireVille, POINTS_VILLE } from './decorVille.js';
import { VARIANTE } from './quartiersAlentour.js';
import { boiteAuxLettres } from './appartementLucy.js';
import { chargerTextures } from '../../engine/textures.js';
import { creerAnimationEtreinte, feuilleEtreinte } from './etreinte.js';
import { adressesTextures, feuilleExploration } from './sprites.js';

const decaler = ([x, z], [dx, dz]) => [x + dx, z + dz];

/**
 * @param {import('../../engine/jeu.js').Jeu} jeu
 * `pnj` : personnages en plus selon l'histoire (Roméo devant la guilde) ; `etreinte: true` : l'image de Macao et Roméo enlacés.
 * @param {{ ville, guilde, pnj?: object[], joueurs, arrivee: 'porte'|'debut'|'guilde'|'auberge'|'equipement'|'appartement', entrerGuilde(), entrerEquipement(),
 *   occupe?() → bool, entrerAppartement?(), quitterVille(), surDemarrer?(api) }} options  `entrerAppartement` : absent tant que Lucy n'a pas emménagé ;
 *   `chezLucyFerme` : texte de la porte fermée, si Lucy n'est pas avec nous
 */
export async function creerSceneVille(jeu, options) {
  const { ville, guilde, arrivee, entrerGuilde, quitterVille } = options;
  const T = ville.textes;
  const scene = new THREE.Scene();
  const textures = await chargerTextures(adressesTextures);
  const decor = construireVille(scene, { banniere: guilde.banniere, textures, textes: T });

  if (options.entrerAppartement) {
    const boite = boiteAuxLettres(T.boiteAuxLettres);
    const { x, z } = POINTS_VILLE.appartement;
    boite.position.set(x + 1.7, 0, z - 0.3);
    scene.add(boite);
    decor.carte.obstacles.push({ x: x + 1.7, z: z - 0.3, r: 0.35 });
  }

  // Qui on dirige, qui nous suit, et (à 2) le personnage de l'autre joueur.
  const pnj = [...ville.pnj, ...(options.pnj ?? [])];
  for (const def of pnj) if (def.etreinte) def.animer = await creerAnimationEtreinte();
  const { meneur, suite, distants = [], synchro = {}, decalage = [0, 0] } = options.joueurs;
  const [feuilleJoueur, feuillesCompagnons, feuillesDistants, ...feuillesPnj] = await Promise.all([
    feuilleExploration(meneur),
    Promise.all(suite.map((def) => feuilleExploration(def))),
    Promise.all(distants.map((def) => feuilleExploration(def))),
    ...pnj.map((def) => (def.etreinte ? feuilleEtreinte() : feuilleExploration(def))),
  ]);

  // Avec une autre équipe, Lucy n'est pas là pour ouvrir.
  const visiterLucy = (api) => (options.chezLucyFerme ? api.ouvrirDialogue([{ qui: '', texte: options.chezLucyFerme }]) : api.partir(options.entrerAppartement));
  const P = POINTS_VILLE;
  const [depart, directionDepart] = {
    guilde: [P.devantGuilde, 'bas'],
    debut: [P.debut, 'haut'],
    auberge: [P.devantAuberge, 'gauche'],
    equipement: [[P.equipement.x, P.equipement.z + 0.7], 'bas'],
    appartement: [[P.appartement.x, P.appartement.z + 0.7], 'bas'],
  }[arrivee] ?? [P.arriveePorte, 'haut'];
  return creerSceneExploration(jeu, {
    scene,
    menu: options.menu,
    surPnj: options.surPnj,
    plan: options.plan,
    occupe: options.occupe,
    carte: decor.carte,
    mettreAJourDecor: (dt, pos) => decor.mettreAJour(dt, pos),
    bornes: BORNES_VILLE,
    limiteChemin: 30000,
    decalageCamera: new THREE.Vector3(0, 9.5, 12.5),
    cadrer: (pos) => ({ x: THREE.MathUtils.clamp(pos.x, VARIANTE ? -30 : -24, VARIANTE ? 30 : 24), z: Math.min(pos.z, 33.5) }),
    flou: [0.45, 3],
    joueur: {
      id: meneur.id,
      feuille: feuilleJoueur,
      nom: meneur.nom,
      position: decaler(depart, decalage),
      direction: directionDepart,
    },
    compagnons: suite.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesCompagnons[i] })),
    distants: distants.map((def, i) => ({ id: def.id, nom: def.nom, feuille: feuillesDistants[i] })),
    chaqueImage: synchro.chaqueImage,
    surQuitter: synchro.surQuitter,
    pnj: pnj.map((def, i) => ({ def, feuille: feuillesPnj[i] })),
    interactifs: [
      {
        x: P.fontaine.x,
        z: P.fontaine.z + 3.2,
        portee: 1.6,
        invite: T.fontaine,
        objet: decor.fontaine,
        regard: 'haut',
        action: (api) => api.ouvrirDialogue([{ qui: ville.lieux.fontaine, texte: T.fontaineTexte }]),
      },
      {
        x: P.chapelle.x,
        z: P.chapelle.z,
        portee: 2.2,
        invite: T.chapelle,
        objet: decor.chapelle,
        regard: 'haut',
        action: (api) => api.ouvrirDialogue([{ qui: ville.lieux.chapelle, texte: T.chapelleTexte }]),
      },
      {
        x: P.equipement.x,
        z: P.equipement.z,
        portee: 1.5,
        invite: T.entrerEquipement,
        regard: 'haut',
        action: (api) => api.partir(options.entrerEquipement),
      },
      ...(options.entrerAppartement
        ? [{ x: P.appartement.x, z: P.appartement.z, portee: 1.5, invite: T.entrerAppartement, regard: 'haut', action: visiterLucy }]
        : []),
      {
        x: P.gare.x + 2.5,
        z: P.gare.z,
        portee: 2.0,
        invite: T.gare,
        objet: decor.gare,
        regard: 'bas',
        action: (api) => api.ouvrirDialogue([{ qui: ville.lieux.gare, texte: T.gareTexte }]),
      },
    ],
    sorties: [
      {
        invite: T.entrerGuilde,
        proche: (pos) => pos.z < P.porteGuilde.z + 2.2 && Math.abs(pos.x) < 2.2,
        // Marge plus grande qu'un pas (0,225 au plus) : sur un ordinateur lent, on butait contre la porte sans entrer.
        franchie: (pos) => pos.z < P.porteGuilde.z + 0.4 && Math.abs(pos.x) < 1.8,
        action: entrerGuilde,
      },
      {
        invite: T.sortirVille,
        proche: (pos) => pos.z > P.porteVille - 2.2,
        franchie: (pos) => pos.z > P.porteVille,
        action: quitterVille,
      },
    ],
    surDemarrer: (api) => {
      synchro.surDemarrer?.(api);
      options.surDemarrer?.(api);
    },
    textes: { titre: ville.nom, aide: T.aide, parler: T.parler, suivant: T.suivant },
  });
}
