/**
 * Le décor de combat de la Cascade des poissons volants : on se bat sur la berge, devant la falaise et sa chute.
 * Tout est en volume (pas de tableau peint) ; le sol a son relief, comme les autres sols de combat (solHakobe.js).
 */
import * as THREE from 'three';
import { eclairage, particulesFlottantes } from '../../engine/decor.js';
import { creerHasard } from '../../combat/hasard.js';
import { placesDeCombat } from '../../engine/sceneCombat.js';
import { chute, falaise } from './falaise.js';
import { formeSapin, textureBranches } from './objetsForet.js';
import { creerBruit, dessinerPlantes, planterObjets } from './solCombat.js';
import { autourDuCombat, cailloutis, modeler, semerAutour } from './solHakobe.js';
import { adressesTextures } from './sprites.js';

const HERBE = ['#2f4a2a', '#3c5c30', '#4b7037', '#5d8540', '#739a4a', '#8bb058', '#a5c56a'];
const GREVE = ['#5e5a4a', '#75705c', '#8d8770', '#a49d84', '#bab399', '#cec8ae'];

/** Les deux poissons du premier rang frôlent le sol : rien ne doit les cacher. */
const DEVANT_DU_BANC = [[-5, -0.9], [-2.3, -0.8]];

const doux = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Relief de la berge : une grève de galets qui descend à l'eau, puis l'herbe, bosselée hors de la zone de combat. */
export function reliefBerge(graine = 47) {
  const hasard = creerHasard(graine);
  const bruit = creerBruit(hasard);
  const butte = (x, z) => autourDuCombat(x, z) * (0.08 + bruit(x * 0.5 + 13, z * 0.6) * 0.5) * doux(-5.4, -3.4, z);
  const lire = (x, z) => {
    const rive = z + 3.5 + (bruit(x * 0.5 + 3, 8) - 0.5) * 2.4; // négatif : la grève
    const ilot = bruit(x * 0.55 + 40, z * 0.8 + 2) > 0.72;
    if (rive < 0 || ilot) {
      const galet = bruit(x * 3.1, z * 4.6);
      return { h: butte(x, z) + galet * 0.16, ton: 0.5 + (bruit(x * 1.2 + 9, z * 2) - 0.5) * 0.3 - (rive < -1.2 ? 0.14 : 0), tons: GREVE, force: 0.9 };
    }
    const touffe = bruit(x * 2.2 + 5, z * 3.4);
    return { h: butte(x, z) + touffe * 0.14 + doux(0, 0.35, rive) * 0.07, ton: 0.5 + (bruit(x * 0.8 + 60, z * 1.5) - 0.5) * 0.44, tons: HERBE, force: 0.75 };
  };
  lire.hauteurSol = butte;
  return { hasard, bruit, lire };
}

function solBerge() {
  const { hasard, bruit, lire } = reliefBerge();
  const { champignons, branche, ...plantes } = dessinerPlantes(hasard);
  const dessins = { ...plantes, galets: cailloutis(hasard) };
  const objets = semerAutour(hasard, dessins, 70, [...placesDeCombat(), ...DEVANT_DU_BANC]);
  objets.forEach((o) => (o.y = lire.hauteurSol(o.x, o.z)));
  const groupe = modeler({ hasard, bruit, lire, teinte: '#ffffff', objets, ombre: 'rgba(24, 34, 20, 0.45)' });
  groupe.add(planterObjets(dessins, objets, THREE.MeshBasicMaterial));
  return groupe;
}

const charger = (nom) =>
  new Promise((resoudre) => {
    if (!adressesTextures[nom]) return resoudre(null);
    return new THREE.TextureLoader().load(
      adressesTextures[nom],
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.magFilter = THREE.NearestFilter;
        resoudre(t);
      },
      undefined,
      () => resoudre(null),
    );
  });

export function construireDecorCascade(scene) {
  const ciel = 0x9fd4dc;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 24, 52);
  eclairage(scene, { soleil: 0xfff0cc, ciel: 0xd4f0f4, solCouleur: 0x5a6a4a, intensiteSoleil: 2.1, position: [-6, 11, 8] }).hemi.intensity = 1.5;
  scene.add(solBerge());

  const EAU = -0.02;
  const animes = [];
  // La falaise attend ses images ; le combat peut commencer sans elle.
  Promise.all(['sol_roche_grotte', 'sol_herbe', 'eau_canal'].map(charger)).then(([sol_roche_grotte, sol_herbe, eau_canal]) => {
    const paroi = falaise({ sol_roche_grotte, sol_herbe }, { trace: (u) => [u * 34, -11.5 + 4 * Math.abs(u) ** 2], hauteur: 8.6, longueur: 70, creux: 3.2, graine: 12 });
    scene.add(paroi.objet);
    for (const [u, largeur, avance, graine] of [[0, 5.2, 1.6, 3], [-0.27, 1, 2.4, 8], [0.31, 1.2, 2.4, 21], [-0.62, 1.1, 2.4, 5], [0.66, 0.9, 2.4, 14]]) {
      const { x, y, z } = paroi.sommet(u);
      const c = chute({ largeur, hauteur: y - EAU, avance, graine, brume: largeur > 2 ? 50 : 8 });
      c.objet.position.set(x, EAU, z);
      scene.add(c.objet);
      animes.push(c.animer);
    }
    const branches = textureBranches();
    const sapins = new THREE.InstancedMesh(formeSapin(3), new THREE.MeshLambertMaterial({ map: branches, side: THREE.DoubleSide }), 44);
    const m4 = new THREE.Matrix4();
    const h = creerHasard(61);
    for (let k = 0; k < 44; k++) {
      let u = -0.97 + (k / 43) * 1.94;
      if (Math.abs(u) < 0.1) u = 0.1 * Math.sign(u || 1);
      const s = paroi.sommet(u);
      const t = 0.7 + h() * 0.5;
      sapins.setMatrixAt(k, m4.makeScale(t, t, t).setPosition(s.x, s.y - 0.1, s.z - 1.8 - h() * 3));
    }
    sapins.frustumCulled = false;
    scene.add(sapins);
    if (!eau_canal) return;
    eau_canal.wrapS = eau_canal.wrapT = THREE.RepeatWrapping;
    eau_canal.repeat.set(14, 1.8);
    const eau = new THREE.Mesh(new THREE.PlaneGeometry(72, 9).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: eau_canal, color: '#b8e4e0' }));
    eau.position.set(0, EAU, -8.2);
    eau.receiveShadow = true;
    scene.add(eau);
    let t = 0;
    animes.push((dt) => {
      t += dt;
      eau_canal.offset.set(Math.sin(t * 0.4) * 0.03, t * -0.05);
    });
  });
  const embruns = particulesFlottantes({ nombre: 70, boite: [20, 5, 8], centre: [0, 2.4, -3], couleur: 0xe8fbff, taille: 0.06 });
  scene.add(embruns.objet);
  return {
    mettreAJour(dt) {
      embruns.mettreAJour(dt);
      for (const animer of animes) animer(dt);
    },
  };
}
