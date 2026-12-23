/**
 * La neige du mont Hakobe, dessinée en code : sols, sapins et rochers enneigés, montagnes au loin, blizzard.
 * Une image du même nom dans assets/textures/fairy (sol_neige, sapin_neige, rocher_neige) remplace le dessin ;
 * le tronc couché et le buisson à baies (tronc_neige, buisson_neige) n'existent qu'en images.
 */
import * as THREE from 'three';
import { creerHasard } from '../../combat/hasard.js';
import { filtrerDecor } from '../../engine/textures.js';

function toile(l, h, dessin) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const ctx = c.getContext('2d');
  dessin((x, y, couleur, w = 1, k = 1) => ((ctx.fillStyle = couleur), ctx.fillRect(Math.round(x), Math.round(y), w, k)), ctx);
  return c;
}

function texture(c, repeter = false) {
  const t = filtrerDecor(new THREE.CanvasTexture(c)) ?? null;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeter) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Neige poudreuse, répétable : petites vagues bleutées et quelques éclats. */
export function textureNeige() {
  const hasard = creerHasard(12);
  return texture(
    toile(128, 128, (p) => {
      p(0, 0, '#e6eef7', 128, 128);
      for (let k = 0; k < 90; k++) {
        const [x, y, l] = [hasard() * 128, hasard() * 128, 4 + hasard() * 10];
        const c = ['#d3e0ee', '#dbe6f2', '#f4f8fd'][Math.floor(hasard() * 3)];
        for (let i = 0; i < l; i++) p((x + i) % 128, (y + Math.sin((i / l) * Math.PI) * -2 + 128) % 128, c);
      }
      for (let k = 0; k < 40; k++) p(hasard() * 128, hasard() * 128, '#ffffff');
    }),
    true,
  );
}

const VERTS = ['#1b3a44', '#27545a', '#367069', '#4c8c78'];
const NEIGES = ['#9fb9d6', '#c6d8ea', '#e8f0f9', '#ffffff'];

/** Sapin chargé de neige : des étages de branches, la neige posée dessus. */
export function textureSapinNeige() {
  const hasard = creerHasard(41);
  return texture(
    toile(128, 208, (p) => {
      p(57, 180, '#2c1c1a', 15, 28);
      p(59, 180, '#5c4032', 8, 28);
      const etages = 7;
      for (let e = 0; e < etages; e++) {
        const bas = 192 - e * 25;
        const haut = Math.max(3, bas - 54);
        const large = 60 - e * 7.4;
        for (let x = -Math.ceil(large); x <= large; x++) {
          const dent = ((x + 200 + e * 5) % 13) - 6;
          const bord = bas - Math.abs(dent) * 1.7 - (Math.abs(x) / large) * 5;
          // Le manteau de neige couvre le haut de la branche, avec un bord en vagues.
          const manteau = haut + (bord - haut) * (0.72 + Math.sin(x * 0.55 + e * 2) * 0.1 + (x < 0 ? 0.06 : -0.06));
          for (let y = haut; y < bord; y++) {
            const demi = ((y - haut) / (bas - haut)) * large;
            if (Math.abs(x) > demi) continue;
            const contour = y > bord - 2 || Math.abs(x) > demi - 1.3;
            let c;
            if (contour) c = '#16303c';
            else if (y < manteau) {
              const l = 2.2 - (x / large) * 1.5 + (hasard() - 0.5) * 1.1 - (y > manteau - 3 ? 1.3 : 0);
              c = NEIGES[Math.max(0, Math.min(3, Math.round(l)))];
            } else c = VERTS[Math.max(0, Math.min(3, Math.round(1.6 - (x / large) * 1.2 + (dent < 0 ? 0.5 : -0.4) + (hasard() - 0.5))))];
            p(64 + x, y, c);
          }
        }
      }
    }),
  );
}

/** Rocher anguleux coiffé de neige. `congere` : son pied s'enfonce dans la neige du sol. */
export function textureRocherNeige({ congere = true } = {}) {
  const hasard = creerHasard(23);
  const haut = (x) => 14 + Math.abs(x - 44) * 0.32 + Math.sin(x * 0.16) * 6 + (x > 74 ? (x - 74) * 1.1 : 0) + (x < 16 ? (16 - x) * 1.6 : 0);
  return texture(
    toile(96, 80, (p, ctx) => {
      for (let x = 3; x < 93; x++) {
        const h = Math.round(haut(x));
        for (let y = h; y < 78; y++) {
          const contour = y < h + 2 || y > 75 || x < 5 || x > 90;
          const neige = y < h + 13 + Math.sin(x * 0.4) * 4 + Math.sin(x * 0.17) * 4;
          // Facettes de la pierre : des bandes obliques, la lumière à gauche.
          const facette = Math.floor((x * 0.9 + y * 0.45) / 15);
          const pierre = ['#47506a', '#5b6680', '#717d97', '#8a97ae'][Math.max(0, Math.min(3, 3 - facette + (facette % 2) + (hasard() > 0.85 ? 1 : 0)))];
          const n = Math.max(0, Math.min(3, Math.round(3 - x / 46 - (y - h) / 14 + hasard() * 0.8)));
          p(x, y, contour ? '#28304a' : neige ? NEIGES[n] : pierre);
        }
      }
      // Le pied disparaît dans une congère au bord irrégulier : pas de base coupée droit, posée sur la neige.
      for (let x = 0; x < 96 && congere; x++) {
        const u = (x - 47.5) / 48;
        const bas = Math.round(79 - (1 - Math.sqrt(1 - u * u)) * 9 + Math.sin(x * 0.5) * 0.8);
        const crete = Math.round(bas - 5 - (1 - u * u) * 3 - Math.sin(x * 0.23 + 1) * 2.5 - Math.sin(x * 0.61) * 1.2);
        ctx.clearRect(x, bas, 1, 80);
        if (x < 3 || x > 92) ctx.clearRect(x, 0, 1, crete);
        for (let y = crete; y < bas; y++) p(x, y, y === crete ? '#ffffff' : y < crete + 3 ? '#e8f0f9' : y < bas - 2 ? '#d3e0f0' : '#bccde4');
      }
    }),
  );
}

/** Tableau du fond des combats : montagnes sous le blizzard, sapins au pied. Même rôle que fond_clairiere. */
export function tableauNeige() {
  const [L, H] = [768, 512];
  const hasard = creerHasard(9);
  const crete = (graine, base, ampleur) => {
    const pts = [];
    const h = creerHasard(graine);
    for (let x = -60; x < L + 120; x += 50 + h() * 60) pts.push([x, base - h() * ampleur * (pts.length % 2 ? 1 : 0.25)]);
    return (x) => {
      const k = pts.findIndex((q) => q[0] > x);
      const [[x1, y1], [x2, y2]] = [pts[Math.max(0, k - 1)], pts[Math.max(1, k)]];
      const y = y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
      return { y: y + Math.sin(x * 0.21) * 3 + Math.sin(x * 0.07 + graine) * 5, ombre: y2 > y1 };
    };
  };
  return texture(
    toile(L, H, (p) => {
      const ciel = ['#7f93b4', '#8ea2c0', '#9fb2cc', '#b2c3d8', '#c5d3e3'];
      for (let y = 0; y < H; y += 2)
        for (let x = 0; x < L; x += 2) {
          const t = (y / 330) * 4 + Math.sin(x * 0.013 + y * 0.03) * 0.35 + ((x + y) % 4 ? 0.2 : -0.2);
          p(x, y, ciel[Math.max(0, Math.min(4, Math.round(t)))], 2, 2);
        }
      // Trois chaînes, de la plus lointaine (pâle) à la plus proche.
      for (const [graine, base, ampleur, roche, rocheOmbre, neige, neigeOmbre] of [
        [3, 300, 190, '#93a5c0', '#8698b6', '#c9d6e6', '#aebfd6'],
        [14, 330, 150, '#7587a6', '#66789a', '#dfe8f3', '#a9bcd6'],
        [31, 352, 90, '#566888', '#4a5b7b', '#f1f6fb', '#b5c8df'],
      ]) {
        const c = crete(graine, base, ampleur);
        for (let x = 0; x < L; x += 2) {
          const { y: h, ombre } = c(x);
          for (let y = Math.round(h / 2) * 2; y < 400; y += 2) {
            const limite = h + 34 + Math.sin(x * 0.09) * 12 + Math.sin(x * 0.31) * 8;
            const couloir = Math.sin(x * 0.12 + y * 0.06) > 0.72;
            p(x, y, y < limite || couloir ? (ombre ? neigeOmbre : neige) : ombre ? rocheOmbre : roche, 2, 2);
          }
        }
      }
      // La neige du premier plan, puis une lisière de sapins blanchis.
      for (let y = 372; y < H; y += 2) for (let x = 0; x < L; x += 2) p(x, y, hasard() < 0.12 ? '#d3e0ee' : '#e6eef7', 2, 2);
      for (let k = 0; k < 74; k++) {
        const x0 = (k / 74) * L + (hasard() - 0.5) * 16;
        const pied = 376 + hasard() * 16;
        const t = 34 + hasard() * 46;
        for (let y = 0; y < t; y += 2) {
          const demi = ((y % 14) / 14) * 5 + (y / t) * t * 0.24;
          for (let x = -demi; x <= demi; x += 2) {
            const n = y % 14 < 7;
            p(Math.round((x0 + x) / 2) * 2, Math.round((pied - t + y) / 2) * 2, n ? (x < 1 ? '#eef4fa' : '#b5c8df') : x < 0 ? '#3f6672' : '#2c4b5a', 2, 2);
          }
        }
      }
    }),
  );
}

/** Un flocon rond et doux (un point sans image serait un carré). */
function textureFlocon() {
  return texture(
    toile(32, 32, (_, ctx) => {
      const d = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      d.addColorStop(0, '#ffffff');
      d.addColorStop(0.4, 'rgba(255, 255, 255, 0.9)');
      d.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = d;
      ctx.fillRect(0, 0, 32, 32);
    }),
  );
}

/**
 * Blizzard : la neige file en biais, par rafales, dans une boîte centrée sur `centre` (elle suit le joueur).
 * @returns {{ objet, mettreAJour(dt, centre?) }}
 */
export function creerBlizzard({ nombre = 900, boite = [34, 13, 26], taille = 0.15, vent = [-9, -5, 2.4] } = {}) {
  const positions = new Float32Array(nombre * 3);
  const allure = new Float32Array(nombre);
  for (let i = 0; i < nombre; i++) {
    for (let a = 0; a < 3; a++) positions[i * 3 + a] = Math.random() * boite[a];
    allure[i] = 0.6 + Math.random() * 0.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ map: textureFlocon(), color: 0xffffff, size: taille, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
  const objet = new THREE.Points(geo, mat);
  objet.frustumCulled = false;
  let temps = 0;
  const dernier = { x: 0, z: 0 };
  const boucler = (v, m) => ((v % m) + m) % m;
  return {
    objet,
    mettreAJour(dt, centre = dernier) {
      temps += dt;
      const rafale = 1 + Math.sin(temps * 0.7) * 0.35 + Math.sin(temps * 1.9) * 0.15;
      // Quand la boîte suit le joueur, les flocons restent à leur place dans le monde.
      const [mx, mz] = [centre.x - dernier.x, centre.z - dernier.z];
      Object.assign(dernier, { x: centre.x, z: centre.z });
      for (let i = 0; i < nombre; i++) {
        const v = allure[i] * dt;
        positions[i * 3] = boucler(positions[i * 3] + vent[0] * v * rafale - mx, boite[0]);
        positions[i * 3 + 1] = boucler(positions[i * 3 + 1] + (vent[1] + Math.sin(temps * 2 + i) * 1.2) * v, boite[1]);
        positions[i * 3 + 2] = boucler(positions[i * 3 + 2] + vent[2] * v - mz, boite[2]);
      }
      geo.attributes.position.needsUpdate = true;
      objet.position.set(dernier.x - boite[0] / 2, 0, dernier.z - boite[2] / 2);
    },
  };
}

// ---------- La grotte ----------

const GLACES = ['#2b4a78', '#4474a6', '#74aad2', '#b4dcf0', '#f0fbff'];

/** Sol de la grotte, répétable : roche sombre, fissures et plaques de givre. */
export function textureSolGrotte() {
  const hasard = creerHasard(77);
  return texture(
    toile(128, 128, (p) => {
      p(0, 0, '#565d6c', 128, 128);
      for (let k = 0; k < 900; k++) p(hasard() * 128, hasard() * 128, ['#4a505f', '#626a7a', '#707888'][Math.floor(hasard() * 3)], 2, 1);
      for (let k = 0; k < 9; k++) {
        let [x, y] = [hasard() * 128, hasard() * 128];
        for (let i = 0; i < 22; i++) {
          p((x + 128) % 128, (y + 128) % 128, '#383d4a');
          x += hasard() < 0.6 ? 1 : 0;
          y += hasard() < 0.5 ? 1 : -1;
        }
      }
      for (let k = 0; k < 26; k++) p(hasard() * 124, hasard() * 126, '#93a5bb', 3, 1);
    }),
    true,
  );
}

/** Aiguilles taillées en facettes : `pics` [x, demi-largeur, hauteur], du fond vers l'avant. */
function aiguilles(l, h, pics, tons, graine) {
  const hasard = creerHasard(graine);
  return texture(
    toile(l, h, (p) => {
      for (const [cx, demi, haut] of pics) {
        const sommet = h - haut;
        for (let y = sommet; y < h - 1; y++) {
          const w = demi * Math.min(1, ((y - sommet) / haut) * 1.15 + 0.04) + Math.sin(y * 0.35 + cx) * 0.8;
          for (let x = Math.ceil(-w); x <= w; x++) {
            const contour = Math.abs(x) > w - 1.4 || y > h - 3;
            const arete = x < w * -0.25 ? 3 : x < w * 0.3 ? 2 : 1;
            const eclat = hasard() > 0.93 ? 1 : 0;
            const givre = y < sommet + haut * 0.22 + Math.sin(x * 0.9) * 3 ? 1 : 0;
            p(cx + x, y, contour ? '#141c34' : tons[Math.min(4, arete - 1 + eclat + givre)]);
          }
        }
      }
    }),
  );
}

/** Paroi : un bouquet d'aiguilles de roche bleue, givrées au sommet. */
export const textureParoi = () =>
  aiguilles(96, 144, [[30, 20, 104], [70, 18, 88], [48, 26, 138], [18, 14, 62], [80, 14, 54]], ['#3d4454', '#566072', '#727e92', '#a4b4c6', '#e2eef8'], 5);

/** Cristaux de glace lumineux. */
export const textureCristaux = () => aiguilles(64, 72, [[20, 8, 48], [46, 8, 42], [32, 10, 68], [12, 6, 26], [54, 6, 24]], GLACES, 8);

/** Mur de glace translucide : grandes plaques et reflets obliques. */
export function textureMurGlace() {
  const hasard = creerHasard(51);
  return texture(
    toile(288, 56, (p) => {
      for (let x = 0; x < 288; x++) {
        const haut = 5 + Math.abs(((x * 0.9) % 34) - 17) * 0.35 + Math.sin(x * 0.05) * 3;
        for (let y = Math.round(haut); y < 56; y++) {
          const plaque = (x + Math.floor(y * 0.4)) % 34;
          const reflet = (x + y * 1.2) % 47 < 5;
          p(x, y, y < haut + 2 ? '#f0fbff' : plaque < 1.2 ? '#4474a6' : reflet ? '#d8f2ff' : hasard() > 0.9 ? '#a8d4ee' : '#8cc0e2');
        }
      }
    }),
  );
}

/** Tableau du fond des combats dans la grotte : rangées d'aiguilles dans le noir, cristaux qui luisent. */
export function tableauGrotte() {
  const [L, H] = [768, 512];
  const hasard = creerHasard(19);
  return texture(
    toile(L, H, (p) => {
      for (let y = 0; y < H; y += 2) for (let x = 0; x < L; x += 2) p(x, y, ['#12161f', '#171c28', '#1d2433'][Math.min(2, Math.floor((y / 400) * 2 + ((x + y) % 4 ? 0.3 : 0)))], 2, 2);
      const aiguille = (cx, base, demi, haut, tons, sens = -1) => {
        for (let k = 0; k < haut; k += 2) {
          const w = demi * (1 - k / haut);
          for (let x = -w; x <= w; x += 2) p(Math.round((cx + x) / 2) * 2, Math.round((base + sens * k) / 2) * 2, tons[x < -w * 0.3 ? 2 : x < w * 0.35 ? 1 : 0], 2, 2);
        }
      };
      for (const [base, n, demi, haut, tons] of [
        [390, 26, 26, 190, ['#1f2635', '#272f41', '#323c50']],
        [394, 22, 24, 130, ['#2f394c', '#3c485d', '#4c5a72']],
        [398, 20, 20, 74, ['#465368', '#59687f', '#7a8ca4']],
      ]) {
        for (let k = 0; k < n; k++) {
          const cx = ((k + 0.5) / n) * L + (hasard() - 0.5) * 24;
          aiguille(cx, base, demi * (0.6 + hasard() * 0.7), haut * (0.5 + hasard() * 0.6), tons);
          // Et celles qui pendent du plafond.
          if (hasard() < 0.7) aiguille(cx + 14, 100, demi * 0.7, haut * (0.4 + hasard() * 0.6), tons, 1);
        }
      }
      for (let y = 0; y < 102; y += 2) for (let x = 0; x < L; x += 2) p(x, y, '#12161f', 2, 2);
      for (let k = 0; k < 9; k++) {
        const cx = 40 + (k / 9) * L + hasard() * 30;
        for (const [dx, l, h] of [[-9, 6, 20], [8, 6, 17], [0, 8, 32]]) aiguille(cx + dx, 400, l, h, ['#4474a6', '#8cc8ea', '#e6f8ff']);
      }
      for (let y = 396; y < H; y += 2) for (let x = 0; x < L; x += 2) p(x, y, hasard() < 0.14 ? '#707888' : '#565d6c', 2, 2);
    }),
  );
}
