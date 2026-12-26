/**
 * La troupe d'une scène de l'histoire : pendant qu'elle joue, l'équipe est montrée par des PNJ (mêmes ids, mêmes images), qu'on
 * place, fait marcher, sauter ou tomber ; à la fin, chacun reprend son personnage là où la scène l'a laissé.
 * À 2, chaque joueur joue la scène chez lui (effetPartage dans index.js) : rien ne passe par le réseau.
 */
import * as THREE from 'three';
import { animer, attendre } from './cleTombee.js';
import { ombreDouce } from './volumesVille.js';

/** Un acteur : un PNJ caché, qui ne parle qu'en scène. */
export const acteur = (def, plus = {}) => ({ ...def, position: [0, 0], direction: 'bas', dialogue: ['…'], ...plus, cache: true, fixe: true, portee: 0 });

/** De la poussière (ou de la fumée) qui gonfle puis s'efface. */
export function nuage(scene, x, y, z, { n = 14, couleur = '#d8c8b0', rayon = 1, taille = 0.5, duree = 0.9 } = {}) {
  const matiere = new THREE.MeshLambertMaterial({ color: couleur, transparent: true, opacity: 0.9, flatShading: true });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const boules = Array.from({ length: n }, (_, k) => {
    const m = new THREE.Mesh(geo, matiere);
    m.userData = { a: (k / n) * Math.PI * 2 + (k % 3) * 0.4, r: rayon * (0.6 + ((k * 7) % 5) * 0.12), h: 0.2 + ((k * 3) % 4) * 0.22 * rayon, t: taille * (0.6 + ((k * 5) % 4) * 0.18) };
    m.renderOrder = 25;
    scene.add(m);
    return m;
  });
  return animer(duree, (t) => {
    const u = 1 - (1 - t) ** 2;
    matiere.opacity = 0.9 * (1 - t * t);
    for (const m of boules) {
      const { a, r, h, t: s } = m.userData;
      m.position.set(x + Math.cos(a) * r * u, y + h * (0.4 + u), z + Math.sin(a) * r * 0.6 * u);
      m.scale.setScalar(s * (0.35 + 0.65 * u));
    }
  }).then(() => {
    boules.forEach((m) => m.removeFromParent());
    geo.dispose();
    matiere.dispose();
  });
}

/** Des morceaux (lattes, mottes, éclats) qui sautent et retombent au sol. */
export function debris(scene, x, y, z, { n = 16, couleurs = ['#a87458', '#7a4a34'], force = 1, forme = [0.34, 0.07, 0.12] } = {}) {
  const geo = new THREE.BoxGeometry(...forme);
  const matieres = couleurs.map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const morceaux = Array.from({ length: n }, (_, k) => {
    const m = new THREE.Mesh(geo, matieres[k % matieres.length]);
    m.userData = { a: (k / n) * Math.PI * 2, v: (1 + ((k * 7) % 5) * 0.35) * force, h: (3 + ((k * 3) % 5) * 0.7) * force };
    m.castShadow = true;
    scene.add(m);
    return m;
  });
  return animer(1.1, (t) => {
    const s = t * 1.1;
    for (const [k, m] of morceaux.entries()) {
      const { a, v, h } = m.userData;
      m.position.set(x + Math.cos(a) * (0.4 + v * s), y + Math.max(0.05, h * s - 6 * s * s), z + Math.sin(a) * (0.3 + v * s * 0.6));
      m.rotation.set(s * (5 + (k % 4)), s * (3 + (k % 3)), s * 4);
      m.scale.setScalar(t < 0.75 ? 1 : (1 - t) * 4);
    }
  }).then(() => {
    morceaux.forEach((m) => m.removeFromParent());
    geo.dispose();
    matieres.forEach((m) => m.dispose());
  });
}

/**
 * @param {{ api: () => object|null, joueurs: () => { meneur, suite, distants? }, heros?: string[], hauteurSol?(x, z) }} o
 *   heros : ceux que la scène remplace par des acteurs.
 */
export function creerTroupe({ api: apiDuLieu, joueurs, heros = ['natsu', 'lucy', 'happy'], hauteurSol = () => 0 }) {
  let plan = null;
  let glisse = 0; // le dernier mouvement de caméra demandé : les précédents s'arrêtent
  let enScene = false;
  const fiche = (id) => apiDuLieu()?.pnjParId(id) ?? null;
  const vecteur = (v) => new THREE.Vector3(...v);

  const T = {
    plan: () => plan,
    get enScene() {
      return enScene;
    },
    fiche,
    scene: () => apiDuLieu()?.joueur.objet.parent,
    /** Un cadrage fixe : { position: [x, y, z], cible: [x, y, z] }, ou null pour rendre la caméra au joueur. */
    cadrer(c) {
      glisse += 1;
      plan = c && { position: vecteur(c.position), cible: vecteur(c.cible) };
    },
    /** La caméra glisse d'un cadrage à l'autre. */
    async filmer(c, duree) {
      if (!plan) return T.cadrer(c);
      const numero = (glisse += 1);
      const de = { position: plan.position.clone(), cible: plan.cible.clone() };
      const vers = { position: vecteur(c.position), cible: vecteur(c.cible) };
      const ici = (plan = { position: de.position.clone(), cible: de.cible.clone() });
      await animer(duree, (t) => {
        if (numero !== glisse) return;
        const u = t * t * (3 - 2 * t);
        ici.position.lerpVectors(de.position, vers.position, u);
        ici.cible.lerpVectors(de.cible, vers.cible, u);
      });
    },
    trembler(force = 0.16, duree = 0.5) {
      const ici = plan;
      if (!ici) return Promise.resolve();
      const y = ici.cible.y;
      return animer(duree, (t) => (ici.cible.y = y + Math.sin(t * duree * 100) * force * (1 - t)));
    },
    /** Pose un acteur et le montre. */
    poser(id, x, z, dir, montrer = true) {
      const p = fiche(id);
      if (!p) return null;
      p.marche = null;
      p.sprite.objet.position.set(x, hauteurSol(x, z), z);
      T.lever(id, 0);
      if (dir) T.tourner(id, dir);
      apiDuLieu().cacherPnj(id, !montrer);
      return p;
    },
    cacher: (id) => apiDuLieu()?.cacherPnj(id),
    montrer: (id) => apiDuLieu()?.cacherPnj(id, false),
    tourner(id, dir) {
      const p = fiche(id);
      if (!p) return;
      p.dir = dir;
      p.sprite.jouer(dir);
    },
    /** Marche tout droit, en suivant la hauteur du sol ; `dir` : où il regarde en arrivant. */
    async marcher(id, x, z, { vitesse = 3.4, dir } = {}) {
      const p = fiche(id);
      if (!p) return;
      let arrive = false;
      const suivre = () => {
        if (arrive || !apiDuLieu()) return;
        p.sprite.objet.position.y = hauteurSol(p.x, p.z);
        requestAnimationFrame(suivre);
      };
      suivre();
      await apiDuLieu().marcherPnj(id, x, z, vitesse);
      arrive = true;
      p.sprite.objet.position.y = hauteurSol(x, z);
      if (dir) T.tourner(id, dir);
    },
    /** Décolle un acteur du sol, sans son ombre, qui rapetisse (y négatif : il s'enfonce). */
    lever(id, y) {
      const s = fiche(id)?.sprite;
      if (!s) return;
      s.maillage.position.y = y;
      s.ombre.scale.setScalar(Math.max(0, 1 - Math.abs(y) / 6));
    },
    async sauter(id, { haut = 0.45, duree = 0.32, fois = 1 } = {}) {
      for (let k = 0; k < fois; k++) await animer(duree, (t) => T.lever(id, haut * 4 * t * (1 - t)));
      T.lever(id, 0);
    },
    /** Il tremble sur place (colère, honte). */
    async vibrer(id, duree = 0.7, force = 0.05) {
      const p = fiche(id);
      if (!p) return;
      const x = p.x;
      await animer(duree, (t) => (p.x = x + Math.sin(t * duree * 70) * force * (1 - t)));
      p.x = x;
    },
    /** Il tombe du plafond et la terre tremble. */
    async tomberDuCiel(id, x, z, dir, { haut = 7, duree = 0.42, couleur } = {}) {
      T.poser(id, x, z, dir);
      T.lever(id, haut);
      await animer(duree, (t) => T.lever(id, haut * (1 - t * t)));
      T.lever(id, 0);
      T.trembler(0.2);
      nuage(T.scene(), x, hauteurSol(x, z), z, { couleur });
    },
    /** Il jaillit du plancher dans une gerbe d'éclats. */
    async surgir(id, x, z, dir, eclats) {
      const scene = T.scene();
      const y = hauteurSol(x, z);
      T.trembler(0.1, 0.7);
      nuage(scene, x, y, z, { taille: 0.3, rayon: 0.6, duree: 0.6 });
      await attendre(0.55);
      const trou = ombreDouce(1.9, 1.2, 0.85);
      trou.position.set(x, y + 0.015, z + 0.02);
      scene.add(trou);
      T.poser(id, x, z, dir);
      T.lever(id, -2);
      debris(scene, x, y, z, eclats);
      nuage(scene, x, y, z, { rayon: 1.3, taille: 0.55 });
      T.trembler(0.26, 0.6);
      await animer(0.5, (t) => T.lever(id, t < 0.55 ? -2 + 3 * (t / 0.55) : 1 - ((t - 0.55) / 0.45) ** 2));
      T.lever(id, 0);
    },

    /** Début : l'équipe laisse la place à ses acteurs. `places` : { natsu: [x, z, dir], … }. */
    entrer(places, cadre) {
      const api = apiDuLieu();
      if (!api) return;
      enScene = true;
      api.arreter();
      const { suite = [], distants = [] } = joueurs();
      for (let i = 0; i <= suite.length + distants.length; i++) api.cacherPersonnage(i);
      for (const id of heros) {
        if (places[id]) T.poser(id, ...places[id]);
        else T.cacher(id);
      }
      if (cadre) T.cadrer(cadre);
    },
    /** Fin : chacun reprend son personnage, là où est son acteur (`places` : ailleurs). */
    sortir(places = {}) {
      const api = apiDuLieu();
      enScene = false;
      T.cadrer(null);
      if (!api) return;
      const { meneur, suite = [], distants = [] } = joueurs();
      const ici = (id) => {
        const p = fiche(id);
        return places[id] ?? (p && [p.x, p.z, p.dir]);
      };
      const lui = ici(meneur.id);
      if (lui) api.placerJoueur(...lui);
      suite.forEach((d, i) => {
        const place = ici(d.id);
        if (place) api.placerCompagnon(i, ...place, 'depart');
      });
      for (let i = 0; i <= suite.length + distants.length; i++) api.cacherPersonnage(i, false);
      for (const id of heros) T.cacher(id);
    },
  };
  return T;
}
