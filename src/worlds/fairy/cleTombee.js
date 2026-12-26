/**
 * La scène des retrouvailles, au fond de la grotte : Balkan s'ébroue, une clé d'or tombe de ses poils, il repart d'un
 * bond, et sa prisonnière la ramasse. Places et cadrages : `grotte.sceneCle` dans content/fairy/hakobe.json.
 */
import * as THREE from 'three';
import { filtrerDecor } from '../../engine/textures.js';
import { enRelief } from './relief.js';

export const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));

/** Appelle `fn(t)`, t de 0 à 1, à chaque image pendant `duree` secondes. */
export const animer = (duree, fn) =>
  new Promise((fini) => {
    const debut = performance.now();
    const pas = () => {
      const t = Math.min(1, (performance.now() - debut) / (duree * 1000));
      fn(t);
      if (t < 1) requestAnimationFrame(pas);
      else fini();
    };
    pas();
  });

const OR = { k: '#3a1c0c', s: '#8a4a12', d: '#c47a1c', g: '#eeb02e', y: '#ffd95a', w: '#fff3b8', r: '#c8281e', p: '#ff8a70' };
const PIERRE_VIERGE = { r: '#d83a86', p: '#ffa8d0' };

/**
 * Une clé d'or du zodiaque, en pixels : un anneau avec une pierre, une tige à bague, un panneton à deux dents.
 * `signe` : 'taureau' (des cornes, une pierre rouge) ou 'vierge' (un voile et une croix au sommet, une pierre rose).
 */
function textureCle(signe) {
  const [L, H] = [27, 46];
  const cases = Array.from({ length: H }, () => Array(L).fill(null));
  const poser = (x, y, c) => {
    if (x >= 1 && y >= 1 && x < L - 1 && y < H - 1) cases[y][x] = c;
  };
  const teinte = (v) => (v > 0.75 ? 'w' : v > 0.35 ? 'y' : v > -0.25 ? 'g' : v > -0.7 ? 'd' : 's');
  const [cx, cy] = [13, 14];
  // La Vierge : une coiffe en éventail, et sa petite croix.
  if (signe === 'vierge') {
    for (let y = 3; y <= 8; y++) for (let x = cx - 9; x <= cx + 9; x++) {
      const d = Math.hypot(x - cx, (y - 9) * 1.5);
      if (d <= 9.4 && d >= 5.6 && Math.abs(x - cx) % 3 !== 2) poser(x, y, teinte(0.7 - Math.abs(x - cx) * 0.12));
    }
    for (let y = 1; y <= 6; y++) poser(cx, y, y < 3 ? 'w' : 'y');
    for (let x = cx - 2; x <= cx + 2; x++) poser(x, 3, 'w');
  }
  // Le Taureau : deux cornes qui s'affinent vers la pointe.
  for (const cote of signe === 'taureau' ? [-1, 1] : []) {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = cx + cote * (5 + 6 * Math.sin(t * 2.1));
      const y = cy - 3 - 9.5 * t;
      const e = 1.9 * (1 - t) + 0.4;
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (Math.hypot(dx, dy) <= e) poser(Math.round(x + dx), Math.round(y + dy), teinte(-dx * 0.45 - dy * 0.35 + 0.1));
    }
  }
  // L'anneau, percé, et la pierre au milieu.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < L; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= 7.4 && d >= 4.2) poser(x, y, teinte((-(x - cx) - (y - cy)) / 9 + (d < 5.6 ? -0.25 : 0.2)));
      else if (d <= 2.6) poser(x, y, d > 1.9 ? 's' : x - cx + y - cy < -1 ? 'p' : 'r');
      else if (d < 4.2) cases[y][x] = null;
    }
  }
  for (const k of [-3, 3]) for (const e of [0, 1]) poser(cx + k + Math.sign(k) * e, cy, 'd'); // la pierre tient à l'anneau
  const barre = (x1, x2, y1, y2) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) poser(x, y, y === y2 ? 's' : teinte(0.9 - (1.9 * (x - x1)) / Math.max(1, x2 - x1)));
  };
  barre(cx - 1, cx + 1, 21, 43);
  barre(cx - 3, cx + 3, 22, 24);
  barre(cx - 2, cx + 2, 27, 28);
  barre(cx + 2, cx + 7, 33, 36);
  barre(cx + 2, cx + 5, 39, 42);
  // Le contour sombre des sprites.
  const bord = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) if (!cases[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => cases[y + b]?.[x + a])) bord.push([x, y]);
  for (const [x, y] of bord) cases[y][x] = 'k';

  const PX = 6;
  const toile = document.createElement('canvas');
  toile.width = L * PX;
  toile.height = H * PX;
  const ctx = toile.getContext('2d');
  cases.forEach((ligne, y) => ligne.forEach((c, x) => {
    if (!c) return;
    ctx.fillStyle = (signe === 'vierge' && PIERRE_VIERGE[c]) || OR[c];
    ctx.fillRect(x * PX, y * PX, PX, PX);
  }));
  const tex = new THREE.CanvasTexture(toile);
  filtrerDecor(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Une étoile de pixels, pour les éclats de l'or. */
function textureEclat() {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 11;
  const ctx = toile.getContext('2d');
  for (let k = 0; k < 11; k++) {
    ctx.fillStyle = `rgba(255,236,150,${1 - Math.abs(k - 5) / 6})`;
    ctx.fillRect(k, 5, 1, 1);
    ctx.fillRect(5, k, 1, 1);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(4, 4, 3, 3);
  const tex = new THREE.CanvasTexture(toile);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const HAUTEUR_CLE = 1.05;

/** La clé, épaisse et arrondie, avec sa lueur et ses éclats. Son centre est à l'origine. */
export function construireCle(signe = 'taureau') {
  const largeur = (HAUTEUR_CLE * 27) / 46;
  const cle = new THREE.Group();
  const [dos, face] = [0, 1].map(() => enRelief(textureCle(signe), { largeur, profondeur: 0.045, bombe: 0.04, eclat: 0.06 }));
  for (const m of [dos, face]) m.position.y = -HAUTEUR_CLE / 2;
  const envers = new THREE.Group(); // deux moitiés dos à dos : elle peut tourner sur elle-même
  envers.rotation.y = Math.PI;
  envers.add(dos);
  cle.add(face, envers);
  // Dessinée après le mur de glace, comme les personnages : on la voit au travers.
  cle.traverse((m) => {
    if (!m.isMesh) return;
    m.material.transparent = true;
    m.renderOrder = 20;
  });
  const objet = new THREE.Group();
  const lueur = new THREE.PointLight(0xffc85a, 1.3, 4, 1.6);
  lueur.position.set(0, 0.5, 0.7);
  const eclats = [0, 1, 2, 3].map(() => {
    const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: textureEclat(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    e.renderOrder = 30;
    e.scale.setScalar(0); // `scintiller` les allume
    objet.add(e);
    return e;
  });
  objet.add(cle, lueur);
  return { objet, cle, eclats };
}

/** La clé tourne et des éclats courent dessus, tant que `vivante()` ; `cle.debout` : on la tient dressée. */
export function scintiller(cle, vivante) {
  const debut = performance.now();
  const pas = () => {
    if (!vivante() || !cle.objet.parent) return;
    const t = (performance.now() - debut) / 1000;
    cle.eclats.forEach((e, k) => {
      const phase = (t * 0.9 + k * 0.27) % 1;
      const angle = k * 2.4 + Math.floor(t * 0.9 + k * 0.27) * 1.7;
      e.position.set(Math.cos(angle) * 0.38, Math.sin(angle) * (cle.debout ? 0.5 : 0.2) + (cle.debout ? 0 : 0.15), 0.3);
      e.scale.setScalar(0.42 * Math.sin(phase * Math.PI));
    });
    if (cle.debout) cle.cle.rotation.y = Math.sin(t * 1.8) * 0.7;
    requestAnimationFrame(pas);
  };
  pas();
}

/** Des morceaux de glace qui sautent du sol (Balkan s'élance ou retombe). */
function eclatsDeGlace(scene, x, z) {
  const matiere = new THREE.MeshLambertMaterial({ color: 0xbfe4fa, flatShading: true });
  const morceaux = Array.from({ length: 16 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 + Math.random() * 0.1), matiere);
    m.renderOrder = 1;
    m.userData = { a: (k / 16) * Math.PI * 2, v: 1.2 + Math.random() * 1.4, h: 2.4 + Math.random() * 2 };
    scene.add(m);
    return m;
  });
  animer(0.9, (t) => {
    const s = t * 0.9;
    for (const m of morceaux) {
      const { a, v, h } = m.userData;
      m.position.set(x + Math.cos(a) * (0.7 + v * s), Math.max(0.05, h * s - 6 * s * s), z + Math.sin(a) * (0.4 + v * s * 0.6));
      m.rotation.set(s * 9, s * 7, 0);
      m.scale.setScalar(1 - t * t);
    }
  }).then(() => {
    for (const m of morceaux) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    matiere.dispose();
  });
}

/**
 * Les effets de la scène, joués par chacun chez soi à 2.
 * @param {{ D, api: () => object|null, placerEquipe(api), balkan: string, prisonniere: string }} o  `D` : grotte.sceneCle ;
 *        `balkan`, `prisonniere` : ids de leurs PNJ
 * @returns {{ plan(): object|null, effets: Record<string, () => Promise<void>|void> }}
 */
export function creerSceneCle({ D, api: apiDuLieu, placerEquipe, balkan, prisonniere }) {
  let plan = null; // le cadrage du moment
  let cle = null;
  let vivante = false; // la clé tourne et scintille

  const cadrer = (nom) => {
    const { position, cible } = D.plans[nom];
    plan = { position: new THREE.Vector3(...position), cible: new THREE.Vector3(...cible) };
  };
  /** L'écran tremble, de moins en moins. */
  const trembler = (force = 0.16) => {
    const ici = plan;
    if (!ici) return;
    const cible = ici.cible.clone();
    animer(0.5, (t) => (ici.cible.y = cible.y + Math.sin(t * 50) * force * (1 - t)));
  };
  const sceneDe = (api) => api.joueur.objet.parent;
  /** Décolle un personnage du sol sans son ombre, qui rapetisse. */
  const lever = (sprite, y) => {
    sprite.maillage.position.y = y;
    sprite.ombre.scale.setScalar(Math.max(0, 1 - y / 7));
  };

  const briller = () => {
    vivante = true;
    scintiller(cle, () => vivante);
  };

  /** Chacun à sa place, de part et d'autre de la glace (dans le noir d'un fondu). */
  const miseEnPlace = () => {
    const api = apiDuLieu();
    if (!api) return;
    placerEquipe(api);
    for (const [id, [x, z, direction]] of [[balkan, D.balkan], [prisonniere, D.prisonniere]]) {
      const p = api.pnjParId(id);
      if (!p) continue;
      [p.x, p.z] = [x, z];
      p.dir = direction;
      p.sprite.jouer(direction);
    }
    api.cacherPnj(balkan, false);
    cadrer('large');
  };

  const cleTombe = async () => {
    const api = apiDuLieu();
    const b = api?.pnjParId(balkan);
    if (!b) return;
    const { sprite } = b;
    const scene = sceneDe(api);
    cle = construireCle();
    cle.objet.visible = false;
    scene.add(cle.objet);
    // Il se détourne et s'ébroue comme un chien mouillé…
    b.dir = 'droite';
    sprite.jouer('droite');
    await attendre(0.35);
    const x0 = b.x;
    const secouer = animer(0.9, (t) => (b.x = x0 + Math.sin(t * 60) * 0.09 * Math.sin(t * Math.PI)));
    await attendre(0.45);
    // … et la clé glisse de ses poils : elle tombe, rebondit deux fois et se couche.
    const depart = new THREE.Vector3(x0 - 0.9, 2.3, b.z + 0.35);
    const arrivee = new THREE.Vector3(D.cle[0], 0.1, D.cle[1]);
    cadrer('cle');
    cle.objet.visible = true;
    const CHUTE = [[0, 0.42, depart.y, 0], [0.42, 0.74, 0, 0.75], [0.74, 1, 0, 0.26]]; // [début, fin, hauteur de départ, rebond]
    await animer(1.25, (t) => {
      const [t1, t2, h, rebond] = CHUTE.find((c) => t <= c[1]);
      const u = (t - t1) / (t2 - t1);
      cle.objet.position.lerpVectors(depart, arrivee, 1 - (1 - t) ** 1.6);
      cle.objet.position.y = arrivee.y + (rebond ? rebond * 4 * u * (1 - u) : (h - arrivee.y) * (1 - u * u));
      const couche = Math.min(1, t / 0.74);
      cle.cle.rotation.set((-Math.PI / 2) * couche - (1 - t) * 5 * t, 0, 0.6 + (1 - t) * 3);
    });
    await secouer;
    b.x = x0;
    briller();
    await attendre(1.1);
    // Il n'a rien vu : il repart d'un bond par le plafond.
    cadrer('large');
    await attendre(0.7);
    b.dir = 'haut';
    sprite.jouer('haut');
    await attendre(0.35);
    await animer(0.2, (t) => sprite.maillage.scale.set(1 + 0.08 * t, 1 - 0.14 * t, 1));
    eclatsDeGlace(scene, b.x, b.z + 0.3);
    trembler();
    sprite.maillage.scale.set(1, 1, 1);
    await animer(0.55, (t) => lever(sprite, 13 * t * (1.25 - 0.25 * t)));
    api.cacherPnj(balkan);
    lever(sprite, 0);
    await attendre(0.35);
  };

  const ramasserCle = async () => {
    const api = apiDuLieu();
    const elle = api?.pnjParId(prisonniere);
    if (!elle || !cle) return;
    cadrer('joie');
    const [x, z] = [D.cle[0] - 0.55, D.cle[1] - 0.15];
    await api.marcherPnj(prisonniere, x, z, 2.6);
    elle.dir = 'droite';
    elle.sprite.jouer('droite');
    await attendre(0.35);
    vivante = false;
    const depart = cle.objet.position.clone();
    const tour = cle.cle.rotation.clone();
    elle.dir = 'bas';
    elle.sprite.jouer('bas');
    // Elle la brandit au-dessus de sa tête…
    await animer(0.7, (t) => {
      const u = 1 - (1 - t) ** 3;
      cle.objet.position.set(depart.x + (x - depart.x) * u, depart.y + (D.hauteurCle - depart.y) * u, depart.z + (z + 0.1 - depart.z) * u);
      cle.cle.rotation.set(tour.x * (1 - u), Math.PI * 2 * u, tour.z * (1 - u));
    });
    cle.cle.rotation.set(0, 0, 0);
    cle.debout = true;
    briller();
    // … et saute de joie.
    await animer(1.3, (t) => {
      const saut = Math.abs(Math.sin(t * Math.PI * 3)) * 0.42;
      lever(elle.sprite, saut);
      cle.objet.position.y = D.hauteurCle + saut;
    });
    lever(elle.sprite, 0);
  };

  /** La clé est rangée ; on revoit tout le monde. */
  const rangerCle = async () => {
    vivante = false;
    if (cle) {
      const { objet } = cle;
      const y = objet.position.y;
      await animer(0.35, (t) => {
        objet.position.y = y - 1.1 * t;
        objet.scale.setScalar(Math.max(0.01, 1 - t));
      });
      objet.removeFromParent();
    }
    cle = null;
    cadrer('large');
  };

  /** Balkan retombe du plafond, tourné vers sa prisonnière (juste avant leur combat). */
  const retourBalkan = async () => {
    const api = apiDuLieu();
    const b = api?.pnjParId(balkan);
    if (!b) return;
    const elle = api.pnjParId(prisonniere);
    [b.x, b.z] = D.balkan;
    b.dir = elle && elle.x > b.x ? 'droite' : 'gauche';
    b.sprite.jouer(b.dir);
    lever(b.sprite, 13);
    api.cacherPnj(balkan, false);
    await animer(0.5, (t) => lever(b.sprite, 13 * (1 - t * t)));
    eclatsDeGlace(sceneDe(api), b.x, b.z + 0.3);
    trembler(0.22);
    await attendre(0.6);
  };

  return {
    plan: () => plan,
    effets: { miseEnPlace, cleTombe, ramasserCle, rangerCle, retourBalkan, finCle: () => void (plan = null) },
  };
}
