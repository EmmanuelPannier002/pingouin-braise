/**
 * Chez Kaby Melon, à la fin de la quête : les lettres du titre de Daybreak changent de place (« Daybreak » → « Dear Kaby »), puis
 * toutes les lettres s'envolent des pages, tournent dans la pièce et retombent dans le vrai livre.
 * Répliques : content/fairy/shirotsume.json (scène « vraiLivre »).
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { animer, attendre } from './cleTombee.js';
import { livreDaybreak } from './mobilierEbar.js';
import { PLAN_SALON_MELON } from './salonMelon.js';

const EQUIPE = { natsu: [-1.7, 0.7, 'haut'], lucy: [-0.1, 0.1, 'haut'], happy: [1.5, 0.7, 'haut'] };
export const PLACES_VRAI_LIVRE = { ...EQUIPE, lucyDonne: [0.15, -0.3], kaby_melon: PLAN_SALON_MELON.client, madame_melon: PLAN_SALON_MELON.epouse };
const LARGE = { position: [0, 5.2, 7.6], cible: [0, 0.1, -0.5] };
const LIVRE = { position: [0, 3.1, 5], cible: [0, 2.05, -2] };
const PIECE = { position: [0, 4.4, 7.4], cible: [0, 1.7, -1.4] };

/** « DAYBREAK », et la place de chacune de ses lettres dans « DEAR KABY » (l'espace compte pour une demi-lettre). */
const TITRE = 'DAYBREAK';
const DEVIENT = [0, 2, 8.5, 7.5, 3, 1, 6.5, 5.5];

const textures = new Map();
/** Une lettre de lumière, en gros pixels. */
function textureLettre(c) {
  if (textures.has(c)) return textures.get(c);
  const petit = document.createElement('canvas');
  petit.width = petit.height = 20;
  const ctx = petit.getContext('2d', { willReadFrequently: true });
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(c, 10, 11);
  // Un trait net, son contour brun : lisible sur le papier peint clair.
  const image = ctx.getImageData(0, 0, 20, 20);
  const plein = Array.from({ length: 400 }, (_, i) => image.data[i * 4 + 3] > 110);
  for (let i = 0; i < 400; i++) {
    const bord = !plein[i] && [1, -1, 20, -20].some((d) => plein[i + d]);
    const couleur = plein[i] ? (Math.floor(i / 20) < 9 ? [255, 246, 190] : [255, 208, 90]) : [92, 46, 14];
    image.data.set([...couleur, plein[i] || bord ? 255 : 0], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(petit);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(c, t);
  return t;
}
function lettre(c, taille) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textureLettre(c), transparent: true, depthWrite: false }));
  s.scale.setScalar(taille);
  s.renderOrder = 28;
  return s;
}

/** @param {{ T: ReturnType<import('./troupe.js').creerTroupe> }} o */
export function scenesVraiLivre({ T }) {
  const centre = new THREE.Vector3(0, 2.15, -1.7);
  let livre = null;
  let lueur = null;
  let titre = [];
  let volantes = [];
  let vole = false;
  let lampes = null;

  /** La pièce s'assombrit (0,35 : presque la nuit) pour qu'on ne voie plus que les lettres, puis se rallume (1). */
  const tamiser = (part, duree) => {
    if (!lampes) {
      lampes = [];
      T.scene().traverse((l) => l.isLight && l !== lueur && lampes.push({ l, force: l.intensity }));
      lampes.part = 1;
    }
    const de = lampes.part;
    lampes.part = part;
    return animer(duree, (t) => lampes.forEach(({ l, force }) => (l.intensity = force * (de + (part - de) * t))));
  };

  /** Glisse le livre jusqu'à (x, y, z). */
  const porterLivre = (x, y, z, duree, tour = 0) => {
    const de = livre.position.clone();
    const vers = new THREE.Vector3(x, y, z);
    const r = livre.rotation.y;
    return animer(duree, (t) => {
      const u = t * t * (3 - 2 * t);
      livre.position.lerpVectors(de, vers, u);
      livre.rotation.y = r + tour * u;
    });
  };
  const placeTitre = (k) => new THREE.Vector3(centre.x + (k - 4) * 0.4, centre.y + 0.95, centre.z + 0.5);

  return {
    miseEnPlace: () => T.entrer(EQUIPE, LARGE),
    async donner() {
      await T.marcher('lucy', ...PLACES_VRAI_LIVRE.lucyDonne, { vitesse: 2.4, dir: 'haut' });
      const lucy = T.fiche('lucy');
      livre = livreDaybreak();
      livre.position.set(lucy.x, 0.8, lucy.z + 0.2);
      T.scene().add(livre);
      await porterLivre(lucy.x, 1.5, lucy.z - 0.4, 0.5);
      const [kx, kz] = PLACES_VRAI_LIVRE.kaby_melon;
      await porterLivre(kx, 0.72, kz + 0.45, 0.7);
      T.vibrer('kaby_melon', 0.8);
      await attendre(0.5);
    },
    /** Le livre s'échappe de ses mains ; sur sa couverture, les lettres changent de place. */
    async titre() {
      T.filmer(LIVRE, 1.1);
      tamiser(0.3, 1);
      lueur = new THREE.PointLight(0xffd880, 0, 9, 1.4);
      lueur.position.copy(centre).setZ(centre.z + 0.8);
      T.scene().add(lueur);
      T.sauter('kaby_melon', { haut: 0.4 });
      await Promise.all([porterLivre(centre.x, centre.y - 0.1, centre.z, 1.2, Math.PI * 2), animer(1.2, (t) => (lueur.intensity = 3 * t))]);
      titre = [...TITRE].map((c) => lettre(c, 0.01));
      T.scene().add(...titre);
      const debut = titre.map((_, k) => placeTitre(k + 0.5));
      await animer(0.8, (t) => titre.forEach((s, k) => {
        s.position.lerpVectors(livre.position, debut[k], t * (2 - t));
        s.scale.setScalar(0.52 * t + 0.01);
      }));
      await attendre(1.3);
      const fin = DEVIENT.map((k) => placeTitre(k - 0.25));
      await animer(1.9, (t) => titre.forEach((s, k) => {
        const u = Math.min(1, Math.max(0, t * 1.5 - k * 0.07));
        const v = u * u * (3 - 2 * u);
        s.position.lerpVectors(debut[k], fin[k], v);
        s.position.y += Math.sin(v * Math.PI) * (k % 2 ? 0.55 : -0.42);
      }));
      await attendre(1.4);
    },
    /** Toutes les lettres du livre s'envolent et tournent dans la pièce. */
    async lettres() {
      T.filmer(PIECE, 1.4);
      const hasard = creerHasard(29);
      volantes = Array.from({ length: 150 }, (_, k) => {
        const s = lettre('abcdefghijklmnopqrstuvwxyzéèàç'[Math.floor(hasard() * 30)], 0.01);
        s.userData = { a: hasard() * Math.PI * 2, r: 1.6 + hasard() * 4.2, y: 0.9 + hasard() * 2.9, v: 0.5 + hasard() * 0.7, t: 0.24 + hasard() * 0.2, d: (k / 150) * 1.9 };
        T.scene().add(s);
        return s;
      });
      vole = true;
      const debut = performance.now();
      const tourner = () => {
        if (!vole) return;
        const t = (performance.now() - debut) / 1000;
        for (const s of volantes) {
          const { a, r, y, v, t: taille, d } = s.userData;
          const u = Math.min(1, Math.max(0, (t - d) / 1.5));
          const e = u * (2 - u);
          const angle = a + t * v;
          s.position.set(centre.x + Math.cos(angle) * r * e, centre.y + (y - centre.y) * e + Math.sin(t * 2 + a) * 0.12 * e, centre.z + 0.6 + Math.sin(angle) * r * 0.55 * e);
          s.scale.setScalar(taille * e + 0.001);
        }
        lueur.intensity = 4 + Math.sin(t * 6);
        requestAnimationFrame(tourner);
      };
      tourner();
      await attendre(3.6);
    },
    /** Elles retombent en ordre dans les pages ; le livre revient dans les mains de Kaby. */
    async retombent() {
      vole = false;
      const depuis = volantes.map((s) => s.position.clone());
      await animer(2.1, (t) => volantes.forEach((s, k) => {
        const u = Math.min(1, Math.max(0, t * 1.7 - (k / volantes.length) * 0.7));
        const v = u * u;
        s.position.lerpVectors(depuis[k], livre.position, v);
        s.position.x += Math.sin(v * Math.PI * 2 + k) * 0.35 * (1 - v);
        s.scale.setScalar(Math.max(0.001, s.userData.t * (1 - v * v)));
      }));
      volantes.forEach((s) => s.removeFromParent());
      const places = titre.map((s) => s.position.clone());
      T.filmer(LARGE, 1.6);
      tamiser(1, 2);
      await animer(0.8, (t) => titre.forEach((s, k) => {
        s.position.lerpVectors(places[k], livre.position, t * t);
        s.scale.setScalar(Math.max(0.001, 0.52 * (1 - t)));
      }));
      titre.forEach((s) => s.removeFromParent());
      const [kx, kz] = PLACES_VRAI_LIVRE.kaby_melon;
      await Promise.all([porterLivre(kx, 0.72, kz + 0.45, 1.2), animer(1.2, (t) => (lueur.intensity = 4 * (1 - t) + 0.6))]);
      await attendre(0.4);
    },
    finVraiLivre: () => attendre(0.2),
  };
}
