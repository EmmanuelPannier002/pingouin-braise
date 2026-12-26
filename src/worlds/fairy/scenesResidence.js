/**
 * La mise en scène de la quête du comte, chez lui : la bibliothèque (l'alerte, Daybreak, le comte vaincu et sa clé d'or) et la
 * cachette dessous (Lucy lit, les frères Vanish, puis Natsu qui reste les finir). Répliques : content/fairy/residence.json ; places : bibliothequeEbar.js et souterrainEbar.js.
 * Chaque effet est joué par chacun chez soi à 2.
 */
import * as THREE from 'three';
import { PLAN_BIBLIOTHEQUE } from './bibliothequeEbar.js';
import { animer, attendre, construireCle, scintiller } from './cleTombee.js';
import { livreDaybreak } from './mobilierEbar.js';
import { PLAN_SOUTERRAIN } from './souterrainEbar.js';
import { debris, nuage } from './troupe.js';

const HEROS = ['natsu', 'lucy', 'happy'];
const LARGE = { position: [0, 6.6, 10], cible: [0, 0.2, 0.2] };
const ETAGERES = { position: [0, 3.6, 3.4], cible: [0, 1.9, -7] };

/** Un objet qu'un acteur lève au-dessus de sa tête, puis range. */
function porter(T, objet, id, { haut = 2.2 } = {}) {
  const p = T.fiche(id);
  objet.position.set(p.x, 0.9, p.z + 0.3);
  T.scene().add(objet);
  return {
    lever: () => animer(0.6, (t) => {
      const u = 1 - (1 - t) ** 3;
      objet.position.y = 0.9 + (haut - 0.9) * u;
      objet.rotation.y = (1 - u) * -Math.PI * 2;
    }),
    async ranger() {
      const y = objet.position.y;
      await animer(0.3, (t) => {
        objet.position.y = y - 1.1 * t;
        objet.scale.setScalar(Math.max(0.01, 1 - t));
      });
      objet.removeFromParent();
    },
  };
}

/**
 * La bibliothèque.
 * @param {{ T: ReturnType<import('./troupe.js').creerTroupe>, decor }} o
 */
export function scenesBibliotheque({ T, decor }) {
  const P = PLAN_BIBLIOTHEQUE;
  let livre = null;
  let cle = null;
  const servantes = Object.keys(P.servantes);

  /** Des servantes accourent, l'une derrière l'autre, jusqu'à leur place. */
  const accourir = (places, [x, z], pas = 0.22) => Promise.all(Object.entries(places).map(async ([id, [px, pz]], k) => {
    await attendre(k * pas);
    T.poser(id, x, z);
    await T.marcher(id, px, pz, { vitesse: 7, dir: 'bas' });
  }));

  const effets = {
    /** Chacun à sa place, dans le cadre. */
    miseEnPlace: () => T.entrer(P.equipe, LARGE),
    async panorama() {
      await T.filmer(ETAGERES, 1.3);
      await T.filmer({ position: [4.6, 3.8, 3], cible: [6, 1.9, -7] }, 1.5);
      await T.filmer(LARGE, 1);
    },
    async alarme() {
      decor.porte.ouvrir();
      T.trembler(0.08);
      await attendre(0.35);
      T.poser('comte_ebar', ...P.porte);
      await T.marcher('comte_ebar', ...P.comte, { vitesse: 6.5, dir: 'bas' });
      await T.sauter('comte_ebar', { fois: 2, haut: 0.35, duree: 0.24 });
    },
    async entreeServantes() {
      decor.porte.ouvrir();
      const comte = T.fiche('comte_ebar');
      if (!comte.cache) T.marcher('comte_ebar', 1.9, -1, { vitesse: 5, dir: 'gauche' });
      await accourir(P.servantes, P.porte);
      T.trembler(0.1);
    },
    async comteFile() {
      await T.marcher('comte_ebar', 5, -3.4, { vitesse: 7 });
      await T.marcher('comte_ebar', -3.9, -5.2, { vitesse: 9 });
      await T.marcher('comte_ebar', ...P.porte, { vitesse: 9 });
      T.cacher('comte_ebar');
      decor.porte.ouvrir(false);
    },
    servantesATerre() {
      for (const id of servantes) T.poser(id, ...P.servantes[id], 'bas');
    },
    async servantesFilent() {
      decor.porte.ouvrir();
      await attendre(0.3);
      await Promise.all(servantes.map(async (id, k) => {
        await attendre(k * 0.12);
        nuage(T.scene(), ...[P.servantes[id][0], 0, P.servantes[id][1]], { taille: 0.3, rayon: 0.5 });
        await T.marcher(id, -4.6, -4, { vitesse: 8 });
        await T.marcher(id, ...P.porte, { vitesse: 8 });
        T.cacher(id);
      }));
      decor.porte.ouvrir(false);
      await attendre(0.4);
    },
    async livre() {
      livre = porter(T, livreDaybreak(), 'lucy');
      T.tourner('lucy', 'bas');
      T.filmer({ position: [0.1, 3.2, 6.6], cible: [0.1, 1.4, 1] }, 0.7);
      await livre.lever();
      await T.sauter('lucy', { fois: 2 });
      await T.filmer(LARGE, 0.7);
    },
    async surgir() {
      livre?.ranger();
      livre = null;
      T.tourner('lucy', 'haut');
      await T.surgir('comte_ebar', ...P.comte, 'bas');
      await attendre(0.3);
    },
    async colere() {
      T.vibrer('comte_ebar', 0.9, 0.06);
      await T.sauter('comte_ebar', { fois: 3, haut: 0.4, duree: 0.22 });
      T.trembler(0.22);
    },
    async passage() {
      T.marcher('comte_ebar', 4.2, -1.2, { vitesse: 6, dir: 'gauche' });
      await attendre(0.4);
      T.filmer(ETAGERES, 0.8);
      await attendre(0.5);
      T.trembler(0.12, 1.6);
      decor.passage.ouvrir();
      await attendre(1.5);
      T.filmer(LARGE, 0.9);
      await accourir(P.renforts, [P.passage.x, P.passage.z - 0.9], 0.3);
    },
    passageOuvert() {
      decor.passage.ouvrir();
      T.poser('comte_ebar', 4.2, -1.2, 'gauche');
    },
    servantesPassage: () => accourir(P.renforts, [P.passage.x, P.passage.z - 0.9], 0.3),
    /** Happy secoue un tapis : on n'y voit plus rien. */
    async fumee() {
      T.sauter('happy', { fois: 2 });
      for (const [x, z] of [[0, -1.6], [2.8, -1.4], [-2.4, -2], [4.2, -0.8]]) nuage(T.scene(), x, 0, z, { n: 20, couleur: '#cfc6c0', rayon: 1.9, taille: 0.95, duree: 2.6 });
      await attendre(0.9);
    },
    async fuite() {
      const { x, z } = P.passage;
      await Promise.all(HEROS.map(async (id, k) => {
        await attendre(k * 0.25);
        await T.marcher(id, k === 0 ? -2.6 : -2.2, -1, { vitesse: 7 });
        await T.marcher(id, x, z + 0.6, { vitesse: 7 });
        await T.marcher(id, x, z - 0.8, { vitesse: 7 });
        T.cacher(id);
      }));
    },
    /** Après le combat : le comte à genoux, sa clé d'or encore à la ceinture. */
    comteBattu() {
      T.cacher('comte_ebar');
      T.poser('comte_battu', ...P.comte, 'bas');
      nuage(T.scene(), P.comte[0], 0, P.comte[1], { rayon: 1.2 });
    },
    async cle() {
      cle = construireCle('vierge');
      const [x, z] = P.comte;
      const depart = new THREE.Vector3(x + 0.35, 0.9, z + 0.35);
      const arrivee = new THREE.Vector3(x + 0.75, 0.1, z + 1.35);
      T.scene().add(cle.objet);
      T.filmer({ position: [0.6, 3, 5], cible: [0.5, 0.5, 0] }, 0.7);
      await animer(0.8, (t) => {
        cle.objet.position.lerpVectors(depart, arrivee, t);
        cle.objet.position.y = t < 0.6 ? 0.9 * (1 - (t / 0.6) ** 2) + 0.1 : 0.1 + 0.3 * 4 * ((t - 0.6) / 0.4) * (1 - (t - 0.6) / 0.4);
        cle.cle.rotation.set((-Math.PI / 2) * Math.min(1, t / 0.6), 0, 0.6 + (1 - t) * 4);
      });
      scintiller(cle, () => Boolean(cle));
      await attendre(0.8);
    },
    async clePrise() {
      const c = cle;
      await T.marcher('lucy', c.objet.position.x - 0.1, c.objet.position.z + 0.25, { vitesse: 2.6, dir: 'bas' });
      const { x, y, z } = c.objet.position;
      const but = T.fiche('lucy');
      await animer(0.7, (t) => {
        const u = 1 - (1 - t) ** 3;
        c.objet.position.set(x + (but.x - x) * u, y + (2.5 - y) * u, z + (but.z + 0.1 - z) * u);
        c.cle.rotation.set((-Math.PI / 2) * (1 - u), Math.PI * 2 * u, 0.6 * (1 - u));
      });
      c.cle.rotation.set(0, 0, 0);
      c.debout = true;
      await Promise.all([T.sauter('lucy', { fois: 3 }), animer(0.96, (t) => (c.objet.position.y = 2.5 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.45))]);
      await attendre(0.5);
      await animer(0.35, (t) => c.objet.scale.setScalar(Math.max(0.01, 1 - t)));
      cle = null;
      c.objet.removeFromParent();
      T.filmer(LARGE, 0.8);
    },
    /** La scène est finie : chacun reprend son personnage. */
    fin() {
      for (const id of ['comte_ebar', 'comte_battu', ...servantes]) T.cacher(id);
      T.sortir();
    },
  };
  return effets;
}

/** La cachette sous la bibliothèque. */
export function scenesSouterrain({ T, decor }) {
  const P = PLAN_SOUTERRAIN;
  const cadre = { position: [0.2, 5.6, 7.8], cible: [0.2, 0.5, -1.4] };
  return {
    miseEnPlace: () => T.entrer(P.equipe, cadre),
    async lire() {
      await T.marcher('lucy', ...P.lectrice.slice(0, 2), { dir: 'haut' });
      decor.pupitre.userData.livre.visible = true;
      await attendre(0.5);
    },
    /** Lucy reprend son livre et vient se battre avec les autres. */
    async rejoindre() {
      decor.pupitre.userData.livre.visible = false;
      await T.marcher('lucy', ...P.equipe.lucy.slice(0, 2), { vitesse: 5, dir: 'haut' });
    },
    async freres() {
      T.tourner('natsu', 'haut');
      T.tourner('happy', 'haut');
      T.tomberDuCiel('frere_sauteur', ...P.freres.frere_sauteur, 'bas');
      await attendre(0.35);
      await T.tomberDuCiel('frere_poele', ...P.freres.frere_poele, 'bas');
      debris(T.scene(), P.freres.frere_poele[0], 0, P.freres.frere_poele[1], { couleurs: ['#8e8488', '#6e646a'], forme: [0.2, 0.16, 0.18] });
      await attendre(0.4);
    },
    freresVaincus() {
      T.poser('poele_battu', ...P.freres.frere_poele, 'bas');
      T.poser('sauteur_battu', ...P.freres.frere_sauteur, 'bas');
    },
    /** Lucy et Happy partent devant, avec le livre. */
    async remonter() {
      decor.pupitre.userData.livre.visible = false;
      T.tourner('natsu', 'bas');
      await Promise.all([
        T.marcher('lucy', 1, 4.4).then(() => T.cacher('lucy')),
        attendre(0.3).then(() => T.marcher('happy', -0.4, 4.6)).then(() => T.cacher('happy')),
      ]);
    },
    async faceAFace() {
      T.filmer({ position: [-1.6, 3.4, 4.6], cible: [-2, 0.8, -1.8] }, 0.9);
      await T.marcher('natsu', -2.3, -0.3, { vitesse: 2.4, dir: 'haut' });
    },
    /** Natsu s'enflamme et saute sur les deux frères : la lumière emporte la fin. */
    async finir() {
      const p = T.fiche('natsu');
      const feu = ['#ff7a1a', '#ffb830', '#ff4a1a', '#ffe48a'];
      for (let k = 0; k < 3; k++) {
        nuage(T.scene(), p.x, 0.2, p.z, { n: 16, couleur: feu[k], rayon: 0.7 + k * 0.25, taille: 0.45, duree: 0.8 });
        await attendre(0.22);
      }
      T.trembler(0.2, 0.9);
      T.marcher('natsu', -2.7, -1.7, { vitesse: 8, dir: 'haut' });
      await attendre(0.18);
      for (const [x, z] of Object.values(P.freres)) {
        nuage(T.scene(), x, 0.3, z + 0.2, { n: 22, couleur: feu[0], rayon: 1.3, taille: 0.7, duree: 1.1 });
        nuage(T.scene(), x, 0.7, z + 0.3, { n: 14, couleur: feu[3], rayon: 0.8, taille: 0.5, duree: 0.9 });
      }
      await attendre(0.5);
    },
    fin: () => T.sortir(),
  };
}
