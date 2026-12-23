/**
 * Décors de combat : une clairière avec des ruines (fin d'après-midi), et le port de Hargeon la nuit.
 * Le fond est un grand tableau en pixel art (assets/textures/fairy/fond_*.png, fait avec ChatGPT) posé
 * au loin ; le sol et les objets restent en 3D devant, pour garder la profondeur.
 * Sans le tableau, le décor garde ses arbres, sa mer et sa lune en volumes.
 */
import * as THREE from 'three';
import { lampadaire } from './volumesVille.js';
import { arbre, boite, eclairage, lanterne, particulesFlottantes, pilier, rocher, sol, tonneau } from '../../engine/decor.js';
import { creerBlizzard, tableauGrotte, tableauNeige, textureNeige, textureRocherNeige, textureSapinNeige, textureSolGrotte } from './neige.js';
import { solClairiere } from './solCombat.js';
import { solGrotte, solNeige } from './solHakobe.js';

const images = Object.fromEntries(
  Object.entries(import.meta.glob('../../../assets/textures/fairy/*.png', { eager: true, query: '?url', import: 'default' })).map(([chemin, url]) => [
    chemin.split('/').pop().replace('.png', ''),
    url,
  ]),
);

function chargerTexture(url, surChargee) {
  const texture = new THREE.TextureLoader().load(url, surChargee);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** Objet en image (caisse, tonneau, bitte d'amarrage…) debout face à la caméra ; null s'il n'existe pas. */
function objetImage(nom, largeur) {
  const url = images[nom];
  if (!url) return null;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
  m.scale.set(largeur, largeur, 1);
  // Les proportions de l'image ne sont connues qu'une fois chargée.
  m.material.map = chargerTexture(url, (t) => m.scale.set(largeur, (largeur * t.image.height) / t.image.width, 1));
  m.castShadow = true;
  return m;
}

/** Lampadaire tourné, bâti dès que son image est chargée ; null sans image. */
function lampadaireImage(nom, largeur) {
  const url = images[nom];
  if (!url) return null;
  const g = new THREE.Group();
  chargerTexture(url, (t) => g.add(lampadaire(nom, t, largeur)));
  return g;
}

/**
 * Le tableau du fond, debout face à la caméra (sans brouillard ni lumière : il garde ses couleurs).
 * `bas` : hauteur de son bord inférieur ; `z` : distance. Renvoie null s'il n'existe pas.
 * Il continue en miroir à gauche et à droite : sur un écran large, la caméra voit bien plus loin que l'image.
 */
function tableauDeFond(scene, nom, { largeur = 54, z = -16, bas = -6 } = {}) {
  const url = images[nom];
  if (!url) return null;
  const texture = chargerTexture(url);
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.repeat.x = 3;
  texture.offset.x = -1; // l'image à l'endroit au milieu
  const hauteur = (largeur * 2) / 3; // images en 3:2
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(largeur * 3, hauteur), new THREE.MeshBasicMaterial({ map: texture, fog: false }));
  plan.position.set(0, bas + hauteur / 2, z);
  scene.add(plan);
  return plan;
}

/**
 * Tableau dont le sol est peint aussi : le sol 3D reprend ce sol peint, aux mêmes couleurs exactes, pour qu'on
 * ne voie pas de raccord. `horizon` : ligne où le sol commence dans l'image (0 en haut, 1 en bas) ; le tableau
 * est calé pour qu'elle tombe pile au bord du sol 3D. Renvoie null si l'image n'existe pas.
 */
function tableauEtSol(scene, nom, { horizon, teinte = '#ffffff', largeur = 24, z = -6 }) {
  const hauteur = (largeur * 2) / 3;
  const fond = tableauDeFond(scene, nom, { largeur, z, bas: -(1 - horizon) * hauteur });
  if (!fond) return null;
  fond.material.color.set(teinte);
  const texture = chargerTexture(images[nom], (t) => {
    // On ne garde que le sol, répété en miroir pour que ses bords se rejoignent.
    const { width, height } = t.image;
    const haut = Math.ceil(height * horizon) + 4;
    const toile = document.createElement('canvas');
    toile.width = width;
    toile.height = height - haut;
    toile.getContext('2d').drawImage(t.image, 0, -haut);
    t.image = toile;
    t.needsUpdate = true;
  });
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  const [l, p] = [largeur * 3, 26];
  texture.repeat.set(3, p / 9);
  texture.offset.set(1, 1 - p / 9); // le haut du sol peint touche le tableau, à l'endroit au milieu
  const geo = new THREE.PlaneGeometry(l, p);
  const solPeint = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture, color: teinte, fog: false }));
  const ombres = new THREE.Mesh(geo, new THREE.ShadowMaterial({ color: 0x1a2850, opacity: 0.35 }));
  ombres.receiveShadow = true;
  for (const [m, y] of [[solPeint, 0], [ombres, 0.01]]) {
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, y, z + p / 2);
    scene.add(m);
  }
  return fond;
}

export function construireDecorClairiere(scene) {
  scene.background = new THREE.Color(0xf0b890);
  scene.fog = new THREE.Fog(0xf0b890, 14, 34);
  eclairage(scene, {
    soleil: 0xffc890,
    ciel: 0x9fb8ff,
    intensiteSoleil: 2.6,
    position: [-7, 9, 6],
  });

  // Le tableau juste derrière les combattants : son herbe peinte prolonge le sol 3D.
  const fond = tableauDeFond(scene, 'fond_clairiere', {
    largeur: 24,
    z: -6,
    bas: -5.3,
  });
  const herbe = sol(50, fond ? 26 : 40, 'herbe');
  if (fond) herbe.position.z = 7;
  scene.add(herbe);
  scene.add(solClairiere());

  // Fond : arbres et ruines (le tableau les a déjà).
  for (let i = 0; i < (fond ? 0 : 16); i++) {
    const a = arbre(1.1 + (i % 4) * 0.25, i % 2 ? '#2d6237' : '#3a7444');
    a.position.set(-15 + i * 2 + ((i * 7) % 3) * 0.3, 0, -6 - (i % 3) * 1.6);
    scene.add(a);
  }
  [
    [-6.5, -3.2, 3.6, false],
    [-2.2, -4.2, 2.1, true],
    [2.5, -4.0, 3.0, false],
    [6.8, -3.0, 1.6, true],
  ]
    .filter(() => !fond) // le tableau a déjà ses colonnes en ruine
    .forEach(([x, z, h, casse]) => {
      const p = pilier(h, '#b4aa98', casse);
      p.position.set(x, 0, z);
      scene.add(p);
    });
  // Sans tableau peint : rochers et lanternes en volumes. Avec lui, rien en 3D qui jure :
  // seulement deux lueurs chaudes (lumières sans objet) pour l'ambiance.
  if (!fond) {
    [
      [-7.5, 3.5, 1.2],
      [7.8, 3.8, 1.0],
      [-1.0, -2.6, 0.6],
    ].forEach(([x, z, e]) => {
      const r = rocher(e);
      r.position.x = x;
      r.position.z = z;
      scene.add(r);
    });
    const l1 = lanterne(0xffa060, 5);
    l1.position.set(6.2, 0, -1.8);
    const l2 = lanterne(0x9a6bff, 5);
    l2.position.set(-6.6, 0, -1.2);
    scene.add(l1, l2);
  } else {
    for (const [x, z, c] of [
      [6.2, -1.8, 0xffa060],
      [-6.6, -1.2, 0x9a6bff],
    ]) {
      const lueur = new THREE.PointLight(c, 4, 7, 1.6);
      lueur.position.set(x, 2, z);
      scene.add(lueur);
    }
  }

  const poussiere = particulesFlottantes({
    nombre: 90,
    boite: [18, 4, 10],
    centre: [0, 2, 0],
    couleur: 0xffe0b0,
    taille: 0.07,
  });
  scene.add(poussiere.objet);

  return {
    mettreAJour(dt) {
      poussiere.mettreAJour(dt);
    },
  };
}

/** Le port de Hargeon, la nuit : quai de pierre, mer sous la lune, caisses et réverbères. */
export function construireDecorPortNuit(scene) {
  const ciel = 0x1c2448;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 16, 42);
  const { hemi } = eclairage(scene, {
    soleil: 0xb8c8ff,
    ciel: 0x9aa8e0,
    solCouleur: 0x2a2a40,
    intensiteSoleil: 1.3,
    position: [-6, 12, 7],
  });
  hemi.intensity = 1.25;

  // Le quai (pavés), son rebord, et la mer derrière.
  const quai = sol(50, 16, 'pave');
  quai.material.color.set('#b8bccc');
  quai.position.set(0, 0, 3);
  scene.add(quai);
  const rebord = boite(50, 0.5, 0.6, '#6f6c78');
  rebord.position.set(0, 0.25, -5.2);
  scene.add(rebord);
  // Le tableau au-delà du quai : on y voit la mer, le phare et les bateaux.
  const fond = tableauDeFond(scene, 'fond_port_nuit', {
    largeur: 26,
    z: -8,
    bas: -7.3,
  });
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(120, fond ? 3 : 60), new THREE.MeshLambertMaterial({ color: '#141a52' }));
  eau.rotation.x = -Math.PI / 2;
  eau.position.set(0, -0.35, fond ? -6.6 : -35);
  scene.add(eau);
  // Reflets de lune sur l'eau (le tableau a les siens).
  const reflets = [];
  for (let i = 0; i < (fond ? 0 : 26); i++) {
    const r = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6 + (i % 4) * 0.3, 0.08),
      new THREE.MeshBasicMaterial({
        color: '#cfe0ff',
        transparent: true,
        opacity: 0.7,
      }),
    );
    r.rotation.x = -Math.PI / 2;
    r.position.set(4 + Math.sin(i * 7.3) * 3, -0.33, -8 - i * 0.9);
    scene.add(r);
    reflets.push(r);
  }
  // La lune (le tableau a déjà la sienne).
  if (!fond) {
    const lune = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: '#f4f0d8', fog: false }));
    lune.position.set(6, 9, -30);
    scene.add(lune);
  }

  // Un bateau amarré au loin, des bittes d'amarrage, caisses et tonneaux.
  const coque = boite(9, 1.6, 2.6, '#3a2a22');
  coque.position.set(-7, 0.2, -10);
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 6), new THREE.MeshLambertMaterial({ color: '#2a1e18' }));
  mat.position.set(-7, 4, -10);
  const voile = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshLambertMaterial({ color: '#8a8478', side: THREE.DoubleSide }));
  voile.position.set(-7, 4.6, -9.8);
  if (!fond) scene.add(coque, mat, voile);
  for (const [x, z] of [
    [-9, -4.4],
    [-2, -4.4],
    [5, -4.4],
  ]) {
    const image = objetImage('bitte_amarrage', 0.9);
    const bitte = image ?? new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 8), new THREE.MeshLambertMaterial({ color: '#2a2a30' }));
    bitte.position.set(x, image ? 0 : 0.35, z);
    scene.add(bitte);
  }
  for (const [x, z, t] of [
    [-8, -2.6, 1.1],
    [-6.9, -3, 0.8],
    [8.2, -2.4, 1],
    [9.1, -3.2, 0.7],
  ]) {
    const image = objetImage(t > 1 ? 'caisses_pile' : 'caisse', t * 1.25);
    const c = image ?? boite(t, t, t, '#8a6a42');
    c.position.set(x, image ? 0 : t / 2, z);
    scene.add(c);
  }
  for (const [x, z] of [
    [-9.6, 3.6],
    [9.4, 3.2],
    [7.2, -3.4],
  ]) {
    const t = objetImage('tonneau', 0.85) ?? tonneau();
    t.position.set(x, 0, z);
    scene.add(t);
  }
  // Quelques objets du port en plus, sur les côtés.
  for (const [nom, largeur, x, z] of [
    ['filet', 2.2, -10.5, -4],
    ['casier', 1.2, 10.6, -1.2],
    ['cordage', 1, -2.9, -4.3],
    ['caisse_poissons', 1.1, 3.4, -4.2],
  ]) {
    const o = objetImage(nom, largeur);
    if (!o) continue;
    o.position.set(x, 0, z);
    scene.add(o);
  }
  // Lampadaires du port en image (planche d'objets), avec leur lumière ; en volumes sans l'image.
  for (const [x, z] of [
    [-5.2, -3.6],
    [6, -3.4],
  ]) {
    const image = lampadaireImage('lampadaire_port', 1.1);
    const lampe = image ?? lanterne(0xffd8a0, 9);
    lampe.position.set(x, 0, z);
    scene.add(lampe);
    if (image) {
      const lumiere = new THREE.PointLight(0xffd8a0, 9, 7, 1.6);
      lumiere.position.set(x, 3.1, z + 0.3);
      scene.add(lumiere);
    }
  }

  const embruns = particulesFlottantes({
    nombre: 70,
    boite: [20, 4, 10],
    centre: [0, 2, -2],
    couleur: 0xcfe0ff,
    taille: 0.05,
  });
  scene.add(embruns.objet);

  let temps = 0;
  return {
    mettreAJour(dt) {
      temps += dt;
      embruns.mettreAJour(dt);
      reflets.forEach((r, i) => (r.material.opacity = 0.35 + 0.35 * Math.sin(temps * 1.5 + i)));
    },
  };
}

/**
 * Le pont du bateau de Bora, la nuit (premier combat contre Bora) : le tableau du pont peint
 * (fond_pont_bateau), et devant, un plancher fait de ses propres planches (plancher_pont).
 */
export function construireDecorPontBateau(scene) {
  const fond = tableauDeFond(scene, 'fond_pont_bateau', { largeur: 24, z: -6, bas: -5.3 });
  if (!fond) return construireDecorPortNuit(scene);
  scene.background = new THREE.Color(0x0c1230);
  scene.fog = new THREE.Fog(0x0c1230, 16, 36);
  eclairage(scene, { soleil: 0xb8c4ff, ciel: 0x6a78c8, intensiteSoleil: 1.2, position: [5, 9, 6] });
  const url = images.plancher_pont;
  const plancher = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 26),
    new THREE.MeshLambertMaterial({ color: url ? '#ffffff' : '#8a5a34' }),
  );
  if (url) {
    plancher.material.map = chargerTexture(url);
    plancher.material.map.wrapS = plancher.material.map.wrapT = THREE.RepeatWrapping;
    // Une bande de planches peintes couvre la largeur du tableau ; on la répète vers la caméra.
    plancher.material.map.repeat.set(50 / 24, 26 / 2);
  }
  plancher.rotation.x = -Math.PI / 2;
  plancher.position.z = 7;
  plancher.receiveShadow = true;
  scene.add(plancher);
  // Les guirlandes de lanternes éclairent le pont : lumières chaudes qui vacillent un peu.
  const lumieres = [
    [-5, 4, -2],
    [0, 4.5, -2.5],
    [5, 4, -2],
  ].map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffb060, 9, 14, 1.4);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });
  const lueurs = particulesFlottantes({ nombre: 50, boite: [18, 4, 8], centre: [0, 2.5, -1], couleur: 0xd0a0ff, taille: 0.06 });
  scene.add(lueurs.objet);
  let t = 0;
  return {
    mettreAJour(dt) {
      t += dt;
      lumieres.forEach((l, k) => (l.intensity = 9 + Math.sin(t * 6 + k * 2) * 0.8));
      lueurs.mettreAJour(dt);
    },
  };
}

/** Assombrit le tableau enneigé et son sol : une neige presque blanche éblouit. */
const TEINTE_NEIGE = '#aebad0';

/** Le mont Hakobe : la neige sous le blizzard, les montagnes au fond (image fond_hakobe_neige, sinon dessin). */
export function construireDecorNeige(scene) {
  const ciel = 0xb8c9de;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 18, 40);
  eclairage(scene, { soleil: 0xf4f6ff, ciel: 0xdce9ff, solCouleur: 0x8fa3c4, intensiteSoleil: 1.5, position: [-6, 11, 7] }).hemi.intensity = 1.5;
  // Le tableau a déjà ses sapins, ses rochers et sa neige au sol. Il est assombri : une neige presque blanche
  // déclenche le halo lumineux du rendu, qui efface les personnages.
  if (!tableauEtSol(scene, 'fond_hakobe_neige', { horizon: 676 / 1024, teinte: TEINTE_NEIGE })) {
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), new THREE.MeshBasicMaterial({ map: tableauNeige(), color: '#d4dbe6', fog: false }));
    plan.position.set(0, 2.7, -6);
    scene.add(plan);
    const url = images.sol_neige;
    const tex = url ? chargerTexture(url) : textureNeige();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(50 / 5, 26 / 5);
    const neige = new THREE.Mesh(new THREE.PlaneGeometry(50, 26), new THREE.MeshLambertMaterial({ map: tex }));
    neige.rotation.x = -Math.PI / 2;
    neige.position.z = 7;
    neige.receiveShadow = true;
    scene.add(neige);
    // Quelques rochers et sapins sur les côtés, hors des places des combattants.
    const rocherNeige = images.rocher_neige ? null : textureRocherNeige();
    const sapinNeige = images.sapin_neige ? null : textureSapinNeige();
    for (const [nom, dessin, l, x, z] of [
      ['rocher_neige', rocherNeige, 2.2, -7.4, -3],
      ['rocher_neige', rocherNeige, 1.5, 6.6, -3.4],
      ['sapin_neige', sapinNeige, 2.6, 8.4, -3.8],
      ['sapin_neige', sapinNeige, 2.9, -9.4, -3.6],
    ]) {
      let objet = objetImage(nom, l);
      if (!objet) {
        const geo = new THREE.PlaneGeometry(l, (l * dessin.image.height) / dessin.image.width);
        geo.translate(0, geo.parameters.height / 2, 0);
        objet = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: dessin, alphaTest: 0.5, side: THREE.DoubleSide }));
        objet.castShadow = true;
      }
      objet.position.x = x;
      objet.position.z = z;
      scene.add(objet);
    }
  }
  scene.add(solNeige({ teinte: TEINTE_NEIGE }));
  const blizzard = creerBlizzard({ nombre: 420, boite: [26, 9, 14], taille: 0.12, vent: [-7, -3.6, 1] });
  scene.add(blizzard.objet);
  return { mettreAJour: (dt) => blizzard.mettreAJour(dt, { x: 0, z: 1 }) };
}

/** La grotte du mont Hakobe : pas de vent, des cristaux qui luisent (image fond_hakobe_grotte, sinon dessin). */
export function construireDecorGrotte(scene) {
  scene.background = new THREE.Color(0x18202f);
  scene.fog = new THREE.Fog(0x18202f, 18, 38);
  eclairage(scene, { soleil: 0xf4f4ff, ciel: 0xe4ecfa, solCouleur: 0x59627a, intensiteSoleil: 2.2, position: [-5, 10, 8] }).hemi.intensity = 1.4;
  if (!tableauEtSol(scene, 'fond_hakobe_grotte', { horizon: 656 / 1024 })) {
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), new THREE.MeshBasicMaterial({ map: tableauGrotte(), fog: false }));
    plan.position.set(0, 2.7, -6);
    scene.add(plan);
    const url = images.sol_roche_grotte;
    const tex = url ? chargerTexture(url) : textureSolGrotte();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(50 / 5, 26 / 5);
    const roche = new THREE.Mesh(new THREE.PlaneGeometry(50, 26), new THREE.MeshLambertMaterial({ map: tex }));
    roche.rotation.x = -Math.PI / 2;
    roche.position.z = 7;
    roche.receiveShadow = true;
    scene.add(roche);
  }
  scene.add(solGrotte());
  // Plus en retrait des places du fond : trop près, elles brûlent le pelage des ours.
  const lueurs = [[-8.5, -5], [0, -5], [8.5, -5]].map(([x, z]) => {
    const l = new THREE.PointLight(0x8fd0ff, 5, 11, 1.5);
    l.position.set(x, 2.2, z);
    scene.add(l);
    return l;
  });
  const givre = particulesFlottantes({ nombre: 60, boite: [18, 5, 9], centre: [0, 2.4, 0], couleur: 0xbfe4ff, taille: 0.06 });
  scene.add(givre.objet);
  let temps = 0;
  return {
    mettreAJour(dt) {
      temps += dt;
      givre.mettreAJour(dt);
      lueurs.forEach((l, k) => (l.intensity = 5 + Math.sin(temps * 1.4 + k * 2) * 1.4));
    },
  };
}
