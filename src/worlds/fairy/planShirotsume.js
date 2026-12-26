/**
 * Le plan de Shirotsume : où est chaque chose, où l'on marche, et la hauteur du sol. Logique pure (testée dans Node).
 * x vers l'est, z vers la caméra (le sud). La terrasse du manoir est HAUT unités au-dessus de la ville.
 */

/** Hauteur de la terrasse du manoir. */
export const HAUT = 3;

const MUR = -17; // pied du mur qui retient la terrasse
const ESCALIER = { demi: 3, bas: -10.8, haut: MUR };

/**
 * La petite colline, à l'est de la terrasse : on y monte entre les arbres jusqu'à l'annexe de la résidence. `pied` : le z où elle
 * commence ; `nappe` : ce que couvre son herbe ; arbres : [image, x, z, largeur].
 */
export const COLLINE = {
  haut: 2.3,
  pied: -25.4,
  nappe: { x1: 13.6, z1: -46, x2: 32.4, z2: -23.4 },
  arbres: [
    ['arbre_porte_sud', 17.5, -27.2, 3], ['cerisier', 25.2, -26.6, 3.2], ['arbre_porte_sud', 26.8, -30.4, 3.6], ['cerisier', 17.2, -31.2, 3], ['arbre_porte_sud', 26.2, -34.4, 3.2],
    ['buisson_rond', 19, -25.5, 1.4], ['buisson_fleuri', 24, -29, 1.9], ['buisson_rond', 18.6, -29.4, 1.4], ['buisson_fleuri', 18.3, -34.2, 1.9], ['buisson_rond', 24.6, -32.4, 1.5], ['buisson_baies', 24.6, -35, 1.7],
  ],
};

export const LIEUX_SHIROTSUME = {
  arrivee: [0, 25.6], // en venant de la carte
  sortieCarte: 28.2, // au-delà de ce z, on retourne sur la carte
  murZ: MUR,
  escalier: ESCALIER,
  auberge: { x: -9, z: -8.6 },
  porteAuberge: { x: -9, z: -5 },
  vetements: { x: 9, z: -8.6 },
  porteVetements: { x: 9, z: -5 },
  fontaine: { x: 0, z: 1.4 },
  vigne: { x1: -22.4, x2: -13, z1: 12.4, z2: 21.2 },
  indicateur: { x: 5.3, z: 9.3 },
  grille: { z: -26.4 },
  manoir: { z: -37 },
  annexe: { x: 21.7, z: -39.4, l: 7.6, p: 5 }, // au bout de l'aile de l'est
  fenetre: { x: 21.7, z: -36 }, // entrouverte : on entre par là
  // Le petit manoir de Kaby Melon, au bout de la rue de l'est : `z` est le pied de sa façade, `cloture` le bord de sa cour.
  melon: { x: 36, z: -5.6, porte: { x: 36, z: -2.2 }, perron: { demi: 1.9, dessus: 2.1, bas: 3.2, haut: 0.51 }, cloture: { z: 4.2, x1: 26.6, x2: 45.4, ouverture: 1.9 } },
  // Maisons basses : une ou deux rangées de fenêtres, jamais plus.
  maisons: [
    { x: -8.4, z: 13, l: 6.4, p: 5, etages: 2, face: 'est', couleur: 0 },
    { x: 8.4, z: 13.6, l: 6.2, p: 5, etages: 1, face: 'ouest', couleur: 1 },
    { x: -8.4, z: 20.6, l: 6, p: 5, etages: 1, face: 'est', couleur: 3 },
    { x: 8.4, z: 21, l: 6.4, p: 5, etages: 2, face: 'ouest', couleur: 2 },
    { x: -19, z: 0.8, l: 6.4, p: 5, etages: 1, face: 'est', couleur: 2 },
    { x: 19, z: 0.8, l: 6.4, p: 5, etages: 2, face: 'ouest', couleur: 0 },
    { x: -20, z: -10.4, l: 7, p: 5.4, etages: 2, face: 'sud', couleur: 1 },
    { x: 20, z: -10.4, l: 7, p: 5.4, etages: 1, face: 'sud', couleur: 3 },
    // Le quartier de l'est, au sud de sa rue.
    { x: 29.2, z: 14.2, l: 6.2, p: 5, etages: 1, face: 'ouest', couleur: 0 },
  ],
  // Pavés de la ville, puis de la terrasse : [x1, z1, x2, z2].
  rues: [[-4.4, -11.4, 4.4, 34], [-14.6, -5.6, 14.6, 8], [-16.4, -1.6, -14, 3.4], [14, -1.6, 16.4, 3.4], [13.6, 5.4, 45.6, 8.6], [34.4, -5.4, 37.6, 6], [23.2, 8, 25.8, 16.6]],
  paves: [[-13.4, -26.2, 13.4, -18.6], [-3.4, -20, 3.4, -17], [-2.3, -34.4, 2.3, -26]],
  // Peu de réverbères (demande d'Emmanuel) : deux au milieu de la rue, deux au fond de la place.
  reverberes: [[-4.9, -4.2], [4.9, -4.2], [-4.8, 17.2], [4.8, 17.2], [31.6, 9.2], [40.4, 9.2]],
  bancs: [[-3.6, -2.4], [3.6, -2.4], [16, 13.2], [40.6, 1]],
  etals: [['etal_marche', -10.6, 4.6], ['etal_legumes', 10.8, 4.4]],
  caisses: [[-13.4, 4.9, 0.85], [13.4, 4.4, 0.8], [37.4, 11.4, 0.8], [38.3, 11.8, 0.65]],
  pots: [[-5.6, 10.6], [-5.6, 15.4], [5.5, 11.2], [5.5, 15.9], [5.6, 18.6], [5.6, 23.4], [-16, -1.7], [16, -1.8], [25.6, 11.4], [25.6, 16.9]],
  // [image, x, z, largeur] : tous dans l'herbe.
  arbres: [
    ['cerisier', 20.4, 11.6, 4.4], ['arbre_porte_sud', 14.6, 18.8, 4.6], ['saule_pleureur', 20.6, 20.4, 4.8], ['cerisier', -15.6, 26.4, 4.2],
    ['arbre_porte_sud', -14.6, -13.8, 4], ['arbre_porte_sud', 14.8, -13.8, 4],
    ['buisson_fleuri', 13.4, 11, 2.2], ['buisson_rond', 18, 16.4, 1.6], ['buisson_baies', 17.4, 22.6, 2.2], ['buisson_fleuri', 13.4, 24.8, 2.2],
    ['buisson_rond', -5.7, 24.8, 1.5], ['buisson_fleuri', 17.2, 10, 2.2], ['buisson_rond', -12.6, 8.9, 1.6], ['buisson_fleuri', -16.4, 6.4, 2.2],
    ['buisson_rond', 22.8, 3.6, 1.6], ['buisson_fleuri', -5.6, -15.2, 2], ['buisson_fleuri', 5.6, -15.2, 2], ['buisson_rond', -10.4, -15.4, 1.5], ['buisson_rond', 10.4, -15.4, 1.5],
    // La cour de Kaby Melon : buissons taillés le long de l'allée, massifs, un arbre à chaque bout.
    ...[-1, 1].flatMap((s) => [['buisson_rond', 36 + s * 2.7, 2.4, 1.3], ['buisson_rond', 36 + s * 2.7, 0.2, 1.3], ['buisson_fleuri', 36 + s * 5.2, -2.8, 2]]),
    ['arbre_porte_sud', 28.4, -0.4, 3.8], ['cerisier', 43.8, -0.2, 3.8], ['arbre_porte_sud', 25.2, -11.6, 4], ['buisson_fleuri', 24.4, -4, 2.2],
    // Le verger, de l'autre côté de la rue.
    ...[[36.4, 14.4], [40.6, 13.8], [44.6, 14.6], [35.4, 18.4], [39.4, 18.2], [43.4, 18.8]].map(([x, z]) => ['cerisier', x, z, 3.6]),
    ['saule_pleureur', 24.4, 20.6, 4.4], ['buisson_baies', 33.4, 11.2, 1.8], ['buisson_fleuri', 46.4, 10.6, 2.2], ['buisson_rond', 46.6, 4, 1.6],
  ],
  zones: [
    { x1: -23.5, z1: MUR + 0.6, x2: 23.5, z2: 29.6 }, // la ville, herbe comprise
    { x1: 22, z1: MUR + 0.6, x2: 47, z2: 21.4 }, // le quartier de l'est
    { x1: -ESCALIER.demi, z1: MUR - 2, x2: ESCALIER.demi, z2: ESCALIER.bas + 1 },
    { x1: -23.5, z1: -25.9, x2: 23.5, z2: MUR - 1 }, // la terrasse, jusqu'à la grille
    { x1: 16.6, z1: -36.5, x2: 26.6, z2: -24.5 }, // la petite colline
  ],
  murs: [
    ...[-1, 1].flatMap((s) => {
      const cote = (a, b) => ({ x1: Math.min(s * a, s * b), x2: Math.max(s * a, s * b) });
      return [
        { ...cote(ESCALIER.demi + 0.02, 74), z1: MUR - 1.1, z2: MUR + 0.35 },
        { ...cote(ESCALIER.demi + 0.02, ESCALIER.demi + 0.85), z1: MUR - 1.1, z2: ESCALIER.bas + 0.85 },
      ];
    }),
  ],
};

export const BORNES_SHIROTSUME = { x1: -24, x2: 48, z1: -37, z2: 30 };

/** Les marches du petit manoir : 0 devant, `haut` sur le perron. */
function hauteurPerron(x, z) {
  const { x: xm, z: zm, perron: p } = LIEUX_SHIROTSUME.melon;
  const d = z - zm; // distance à la façade
  if (Math.abs(x - xm) > p.demi || d < 0 || d >= p.bas) return 0;
  return p.haut * Math.min(1, (p.bas - d) / (p.bas - p.dessus));
}

const adoucir = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** La petite colline, au-dessus de la terrasse : une bosse ronde, plate en haut, qui s'adosse à l'annexe. */
export function hauteurColline(x, z) {
  const { haut, pied } = COLLINE;
  return haut * adoucir(pied, pied - 7.4, z) * adoucir(14, 18.6, x) * adoucir(32, 27, x) * adoucir(-45.5, -41, z);
}
/** Le milieu de son sentier. */
export const sentierColline = (z) => 21.4 + Math.sin((z + 25) * 0.45) * 0.9;

/** Hauteur du sol : 0 en ville, HAUT sur la terrasse (et la petite colline dessus), la pente de l'escalier entre les deux, et le perron de Kaby Melon. */
export function hauteurShirotsume(x, z) {
  if (z <= MUR) return HAUT + hauteurColline(x, z);
  if (Math.abs(x) > ESCALIER.demi + 0.05 || z >= ESCALIER.bas) return hauteurPerron(x, z);
  return (HAUT * (ESCALIER.bas - z)) / (ESCALIER.bas - ESCALIER.haut);
}

/**
 * La caméra : la même que dans les autres villes, mais en montant vers le manoir elle descend derrière l'équipe et lève
 * les yeux, pour le découvrir tout entier. Renvoie { y, z } (place de la caméra) et `vise` (hauteur du point regardé).
 */
export function cameraShirotsume({ x, z }) {
  const enHaut = z <= MUR;
  // Sur la petite colline, on ne regarde plus le manoir mais ses pieds : la caméra revient sur l'équipe.
  const part = adoucir(-5.5, -13.5, z) * (enHaut ? 1 - 0.85 * adoucir(14, 19, x) * adoucir(-22, -29, z) : 1 - adoucir(3.6, 7, Math.abs(x)));
  const sol = hauteurShirotsume(x, z);
  // À l'entrée de la ville aussi, on lève un peu les yeux : le manoir se voit au bout de la rue.
  const sud = adoucir(15, 24, z);
  // Dans la cour du petit manoir : un peu de recul, pour voir la façade jusqu'aux toits ; à la porte, on revient sur ceux qui parlent.
  const cour = adoucir(26, 31, x) * adoucir(9, 3, z) * (1 - adoucir(1, -2.4, z));
  return {
    y: 9.5 - 2.7 * part - 2.2 * sud - 1.2 * cour + sol,
    z: 12.5 + 2.2 * part + 2.5 * sud + 2.4 * cour,
    vise: 1.5 + 3.2 * part + 2.2 * sud + 1.7 * cour + sol,
  };
}
