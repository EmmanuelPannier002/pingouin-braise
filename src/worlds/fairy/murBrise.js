/**
 * Après le combat de Lucy et de son esprit : Natsu fait voler le mur de glace en éclats, Lucy les rejoint, et Balkan se
 * relève. Places et cadrages : `grotte.sceneMur` dans content/fairy/hakobe.json. Des doublures jouent la scène : à 2,
 * chacun la voit ainsi chez lui, quel que soit le personnage qu'il dirige.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { animer, attendre } from './cleTombee.js';

const PAR_BLOC = 7;

/** Chaque bloc du mur éclate en morceaux, du point d'impact vers les parois. */
function volerEnEclats(mur, impact) {
  const hasard = creerHasard(41);
  const scene = mur.parent;
  const blocs = mur.children.filter((b) => b.isMesh);
  const matiere = new THREE.MeshPhongMaterial({ color: 0xa9dcf6, emissive: 0x123a5c, specular: 0xffffff, shininess: 60, flatShading: true, transparent: true, opacity: 0.88 });
  const eclats = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), matiere, blocs.length * PAR_BLOC);
  eclats.frustumCulled = false;
  const grains = blocs.flatMap((b) => {
    b.geometry.computeBoundingBox();
    const { min, max } = b.geometry.boundingBox;
    const [haut, rayon] = [max.y, max.x - min.x];
    return Array.from({ length: PAR_BLOC }, () => {
      const [x, z] = [b.position.x + (hasard() - 0.5) * rayon, b.position.z];
      const cote = Math.sign(x) * (1.2 + hasard() * 3.2);
      return {
        bloc: b,
        depart: Math.abs(x) * 0.035,
        x: x + impact.x, y: hasard() * haut, z: z + mur.position.z,
        vx: cote, vy: 1.5 + hasard() * 5, vz: (hasard() - 0.6) * 7,
        taille: Math.min(0.34, 0.1 + rayon * 0.14) * (0.5 + hasard()),
        forme: [0.6 + hasard() * 0.6, 0.9 + hasard(), 0.5 + hasard() * 0.5],
        tour: [hasard() * 12, hasard() * 12],
      };
    });
  });
  scene.add(eclats);
  const pivot = new THREE.Object3D();
  const DUREE = 2.2;
  return animer(DUREE, (t) => {
    grains.forEach((g, k) => {
      const s = t * DUREE - g.depart;
      pivot.scale.setScalar(0);
      if (s > 0) {
        g.bloc.visible = false;
        const sol = g.taille * 0.5;
        // Le morceau vole, touche le sol, puis glisse un peu et fond.
        const chute = (g.vy + Math.sqrt(g.vy ** 2 + 22 * Math.max(0, g.y - sol))) / 11;
        const vol = Math.min(s, chute);
        const glisse = vol + Math.min(0.35, Math.max(0, s - chute)) * 0.4;
        pivot.position.set(g.x + g.vx * glisse, Math.max(sol, g.y + g.vy * vol - 5.5 * vol * vol), g.z + g.vz * glisse);
        pivot.rotation.set(g.tour[0] * vol, g.tour[1] * vol, 0);
        const reste = 1 - Math.max(0, (t - 0.72) / 0.28) ** 2;
        pivot.scale.set(...g.forme.map((f) => f * g.taille * Math.max(0, reste)));
      }
      pivot.updateMatrix();
      eclats.setMatrixAt(k, pivot.matrix);
    });
    eclats.instanceMatrix.needsUpdate = true;
  }).then(() => {
    scene.remove(eclats, mur);
    eclats.geometry.dispose();
    matiere.dispose();
  });
}

/** Une boule de feu qui gonfle et s'éteint là où Natsu a frappé. */
function explosion(scene, [x, z]) {
  const hasard = creerHasard(9);
  const boules = [0xfff0b0, 0xffb040, 0xff6a20, 0xff8a30, 0xffd070, 0xff5a18, 0xffa040].map((color, k) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.userData = { a: k * 0.9, r: k ? 0.5 + hasard() * 0.7 : 0, e: 0.5 + hasard() * 0.5 };
    m.renderOrder = 25;
    scene.add(m);
    return m;
  });
  const lueur = new THREE.PointLight(0xff8a30, 0, 16, 1.4);
  lueur.position.set(x, 1.6, z + 0.6);
  scene.add(lueur);
  animer(0.6, (t) => {
    const u = 1 - (1 - t) ** 3;
    for (const m of boules) {
      const { a, r, e } = m.userData;
      m.position.set(x + Math.cos(a) * r * u * 1.6, 1.3 + Math.sin(a) * r * u * 1.3 + 0.4 * t, z);
      m.scale.setScalar(e * (0.2 + 1.1 * u));
      m.material.opacity = 0.75 * (1 - t) ** 1.5;
    }
    lueur.intensity = 60 * (1 - t) ** 2;
  }).then(() => {
    for (const m of boules) {
      m.geometry.dispose();
      m.material.dispose();
    }
    scene.remove(lueur, ...boules);
  });
}

/**
 * @param {{ D, heros: Record<string, object>, aTerre, debout, equipe: () => { meneur, suite } }} o  `D` : grotte.sceneMur ; `heros` :
 *        les fiches des héros par id ; `aTerre`, `debout` : les deux fiches de Balkan ; `equipe` : les personnages qu'on dirige ici
 * @returns {{ pnj, plan(), effets }}  à donner à creerSceneSentier
 */
export function creerSceneMur({ D, heros, aTerre, debout, equipe }) {
  const cadre = (nom) => ({ position: new THREE.Vector3(...D.plans[nom].position), cible: new THREE.Vector3(...D.plans[nom].cible) });
  let plan = cadre('large');
  const ids = Object.keys(D.heros);
  const immobile = { fixe: true, portee: 0, dialogue: ['…'] };
  const pnj = [
    ...ids.map((id) => ({ ...heros[id], ...immobile, position: D.heros[id].debut, direction: 'haut' })),
    { ...aTerre, ...immobile, position: D.balkan, direction: 'bas', pose: 'affaibli', tenu: true },
    { ...debout, ...immobile, position: D.balkan, direction: 'bas', cache: true },
  ];

  const trembler = (force) => {
    const ici = plan;
    const y = ici.cible.y;
    return animer(0.6, (t) => (ici.cible.y = y + Math.sin(t * 55) * force * (1 - t)));
  };
  const tourner = (api, id, direction) => {
    const p = api.pnjParId(id);
    p.dir = direction;
    p.sprite.jouer(direction);
  };
  /** Les vrais personnages (à 2, ceux de l'ami aussi) laissent la place à leurs doublures, puis reviennent. */
  const cacherEquipe = (api, cache) => {
    for (let i = 0; api.positionPersonnage(i); i++) api.cacherPersonnage(i, cache);
  };

  return {
    pnj,
    plan: () => plan,
    effets: {
      murPlaces(api) {
        api.cacherRodeurs();
        cacherEquipe(api, true);
        // Chacun pose les siens là où finiront leurs doublures ; ceux de l'ami suivent par le réseau.
        const { meneur, suite } = equipe();
        [meneur, ...suite].forEach((d, i) => {
          const place = D.heros[d.id]?.fin;
          if (!place) return;
          if (i === 0) api.placerJoueur(...place, 'haut');
          else api.placerCompagnon(i - 1, ...place, 'haut', true);
        });
        return attendre(0.9);
      },

      async briserMur(api, decor) {
        const { objet, ouvrir } = decor.mur;
        await api.marcherPnj('natsu', ...D.impact, 6.5);
        // Un premier coup : la glace tremble. Au deuxième, elle éclate.
        const x0 = objet.position.x;
        explosion(objet.parent, D.impact);
        trembler(0.1);
        await animer(0.55, (t) => (objet.position.x = x0 + Math.sin(t * 70) * 0.07 * (1 - t)));
        objet.position.x = x0;
        await attendre(0.25);
        explosion(objet.parent, D.impact);
        trembler(0.3);
        ouvrir();
        const eclats = volerEnEclats(objet, { x: x0 });
        await attendre(1.1);
        // Lucy les rejoint : les voilà côte à côte.
        await Promise.all(ids.map((id) => api.marcherPnj(id, ...D.heros[id].fin, id === 'lucy' ? 4.2 : 3.4)));
        await eclats;
        for (const id of ids) tourner(api, id, 'haut');
        await attendre(0.3);
      },

      async balkanSeReleve(api) {
        plan = cadre('releve');
        for (const id of ids) tourner(api, id, 'haut');
        const avant = api.pnjParId(aTerre.id).sprite;
        const apres = api.pnjParId(debout.id).sprite;
        await attendre(0.7);
        const x0 = D.balkan[0];
        await animer(0.7, (t) => (avant.objet.position.x = x0 + Math.sin(t * 60) * 0.06));
        api.cacherPnj(aTerre.id);
        api.cacherPnj(debout.id, false);
        trembler(0.14);
        await animer(0.45, (t) => apres.objet.scale.set(1.08 - 0.08 * t, 0.72 + 0.28 * (1 - (1 - t) ** 3), 1));
        await attendre(0.35);
      },

      /** On reprend la main : les vrais personnages sont à la place des doublures. */
      finMur(api) {
        for (const p of pnj) api.cacherPnj(p.id);
        cacherEquipe(api, false);
        equipe().suite.forEach((_, i) => {
          const p = api.positionPersonnage(i + 1);
          if (p) api.placerCompagnon(i, p.x, p.z, 'haut', 'depart');
        });
        api.cacherRodeurs(false);
        plan = null;
      },
    },
  };
}
