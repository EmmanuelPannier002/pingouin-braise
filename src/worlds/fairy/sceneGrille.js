/**
 * À la grille de la résidence Ebar : Lucy sonne, la grosse servante ouvre, le comte la regarde sous toutes les coutures et la
 * renvoie, puis montre ses quatre « jolies filles ». Répliques : content/fairy/residence.json (scène « sonner »).
 */
import { animer, attendre } from './cleTombee.js';
import { HAUT, LIEUX_SHIROTSUME } from './planShirotsume.js';
import { nuage } from './troupe.js';

const Z = LIEUX_SHIROTSUME.grille.z;
const LARGE = { position: [0, HAUT + 5.4, Z + 13], cible: [0, HAUT + 0.8, Z + 2.2] };
const PRES = { position: [0, HAUT + 4, Z + 11.4], cible: [0, HAUT + 1, Z + 1.7] };

/** Où se tient chacun ; la grille s'ouvre sur `Z`. */
export const PLACES_GRILLE = {
  equipe: { lucy: [0, Z + 3.4, 'haut'], natsu: [-4.6, Z + 4.3, 'droite'], happy: [-6.1, Z + 4.6, 'droite'] },
  sonner: [0.45, Z + 2.2],
  grosse: [0, Z - 0.5],
  grosseACote: [1.75, Z - 1.2],
  comte: [-0.85, Z], // décalé : Lucy ne le cache pas
  recul: [0.55, Z + 3.3],
  servantes: { servante_balai: [-3.1, Z + 2.7], servante_plumeau: [-2.2, Z + 1], servante_plateau: [1.9, Z + 1], servante_seau: [3.2, Z + 2.7] },
  fin: { lucy: [0.2, Z + 3.6], natsu: [-1.5, Z + 4], happy: [-3, Z + 4.3] },
};

/** @param {{ T: ReturnType<import('./troupe.js').creerTroupe>, pivoter(t), garde: string }} o  pivoter : ouvre la grille (0 à 1) ; garde : l'habitant qui se tient devant, absent de la scène */
export function scenesGrille({ T, pivoter, garde }) {
  const P = PLACES_GRILLE;
  const allee = Z - 5.4; // d'où l'on arrive, dans le jardin
  let ouverte = 0;
  const grille = (but) => {
    const de = ouverte;
    ouverte = but;
    return animer(0.9, (t) => pivoter(de + (but - de) * t * t * (3 - 2 * t)));
  };
  return {
    miseEnPlace() {
      T.cacher(garde);
      T.entrer(P.equipe, LARGE);
    },
    async sonnette() {
      await T.marcher('lucy', ...P.sonner, { vitesse: 2.6, dir: 'haut' });
      T.filmer(PRES, 1);
      await attendre(0.7);
    },
    async grosseServante() {
      grille(1);
      await attendre(0.4);
      T.poser('grosse_servante', 0, allee, 'bas');
      await T.marcher('grosse_servante', ...P.grosse, { vitesse: 3.6, dir: 'bas' });
      T.trembler(0.1);
      await attendre(0.3);
    },
    async comte() {
      T.marcher('grosse_servante', ...P.grosseACote, { vitesse: 3, dir: 'gauche' });
      await attendre(0.4);
      T.poser('comte_ebar', 0, allee, 'bas');
      await T.marcher('comte_ebar', ...P.comte, { vitesse: 4.5, dir: 'bas' });
    },
    /** Il tourne autour d'elle, le nez en l'air. */
    async inspection() {
      const [x, z] = P.sonner;
      for (const [dx, dz, dir] of [[-1.5, 0.1, 'droite'], [0, 1.5, 'haut'], [1.5, 0.1, 'gauche']]) {
        await T.marcher('comte_ebar', x + dx, z + dz, { vitesse: 4.4, dir });
        await attendre(0.35);
      }
      await T.marcher('comte_ebar', ...P.comte, { vitesse: 4.4, dir: 'bas' });
      await attendre(0.3);
    },
    async choc() {
      T.trembler(0.16);
      await T.sauter('lucy', { haut: 0.6 });
      await T.vibrer('lucy', 0.8, 0.07);
    },
    async quatreServantes() {
      T.filmer(LARGE, 1);
      T.marcher('lucy', ...P.recul, { vitesse: 5, dir: 'haut' });
      await Promise.all(Object.entries(P.servantes).map(async ([id, [x, z]], k) => {
        await attendre(k * 0.3);
        T.poser(id, 0, allee, 'bas');
        await T.marcher(id, Math.sign(x) * 1.1, Z - 0.9, { vitesse: 6 });
        await T.marcher(id, x, z, { vitesse: 6, dir: 'bas' });
        T.trembler(0.06, 0.25);
      }));
    },
    async pose() {
      await Promise.all(Object.keys(P.servantes).map((id, k) => attendre(k * 0.08).then(() => T.sauter(id, { fois: 2, haut: 0.5 }))));
      for (const [x, z] of Object.values(P.servantes)) nuage(T.scene(), x, HAUT, z, { n: 8, taille: 0.25, rayon: 0.6 });
      T.trembler(0.2);
      await T.vibrer('lucy', 0.7, 0.05);
    },
    async rentrer() {
      const partir = async (id, k) => {
        await attendre(k * 0.18);
        const p = T.fiche(id);
        await T.marcher(id, Math.sign(p.x) * 0.9, Z - 0.3, { vitesse: 6 });
        await T.marcher(id, 0, allee, { vitesse: 6 });
        T.cacher(id);
      };
      await Promise.all(['comte_ebar', 'servante_plumeau', 'servante_plateau', 'servante_balai', 'servante_seau', 'grosse_servante'].map(partir));
      await grille(0);
      T.trembler(0.12);
    },
    async finGrille() {
      await Promise.all(Object.entries(P.fin).map(([id, [x, z]]) => T.marcher(id, x, z, { vitesse: 4 })));
    },
    finSonner() {
      pivoter(0);
      for (const id of ['comte_ebar', 'grosse_servante', ...Object.keys(P.servantes)]) T.cacher(id);
      T.montrer(garde);
      T.sortir();
    },
  };
}
