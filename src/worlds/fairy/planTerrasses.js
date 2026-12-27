/**
 * Plan des terrasses de Magnolia : la ville monte en gradins à l'ouest, à l'est et derrière la guilde.
 * Logique pure (se teste dans Node) : le décor, la place des maisons et le relief du sol partent des mêmes nombres.
 *
 * Tout est décrit pour l'ouest (x négatif) ; `COTES` donne aussi le côté est, en miroir.
 * Les escaliers sont fermés par un portail pour l'instant : pour ouvrir un quartier, retirer son portail, puis ajouter
 * sa zone de marche dans ZONES_VILLE et les obstacles de ses maisons. Le relief est déjà dans hauteurTerrasses().
 */

/** Hauteurs des trois niveaux. */
export const NIVEAUX = [2.8, 5.6, 8];
/** Bord des terrasses : le long du marché et des quais, et le long du parvis de la guilde. */
export const BORD = { ville: -33, parvis: -15 };

const [H1, H2, H3] = NIVEAUX;

/** Les dessus : { x1, z1, x2, z2, y }. Ils se touchent sans se recouvrir. */
export const TERRASSES = [
  { x1: -45.5, z1: -29, x2: BORD.ville, z2: 9, y: H1 },
  { x1: -45.5, z1: -42, x2: BORD.parvis, z2: -29, y: H1 },
  { x1: -45.5, z1: 23.8, x2: BORD.ville, z2: 60, y: H1 },
  { x1: -80, z1: -42, x2: -45.5, z2: 9, y: H2 },
  { x1: -80, z1: 23.8, x2: -45.5, z2: 60, y: H2 },
  { x1: -80, z1: -55, x2: BORD.parvis, z2: -42, y: H2 },
];
/** Le dernier niveau traverse toute la largeur, derrière la guilde. */
export const FOND = { x1: -80, z1: -90, x2: 80, z2: -55, y: H3 };

/** Murs de soutènement, de `de` à `a` ; le mur regarde vers la droite de ce trajet vu de dessus (sud ou est). */
export const MURS = [
  { de: [-33, 9], a: [-33, -29], bas: 0, y: H1 },
  { de: [-33, -29], a: [-15, -29], bas: 0, y: H1 },
  { de: [-15, -29], a: [-15, -42], bas: 0, y: H1 },
  { de: [-80, 9], a: [-33, 9], bas: 0, y: H1 },
  { de: [-33, 60], a: [-33, 23.8], bas: 0, y: H1 },
  { de: [-45.5, 9], a: [-45.5, -42], bas: H1, y: H2 },
  { de: [-45.5, 60], a: [-45.5, 23.8], bas: H1, y: H2 },
  { de: [-80, 9], a: [-45.5, 9], bas: H1, y: H2 },
  { de: [-45.5, -42], a: [-15, -42], bas: H1, y: H2 },
  { de: [-15, -42], a: [-15, -55], bas: 0, y: H2 },
  { de: [-80, -55], a: [-15, -55], bas: H2, y: H3 },
];

/** Escaliers creusés dans les terrasses : pied au milieu de la première marche, `sens` où l'on monte. `ferme` : portail en bas. */
export const PAS = 0.42;
export const ESCALIERS = [
  { x: -33, z: 0, largeur: 4, sens: 'o', bas: 0, y: H1, ferme: true },
  { x: -15, z: -36, largeur: 4, sens: 'o', bas: 0, y: H1, ferme: true },
  { x: -18, z: -42, largeur: 3.2, sens: 'n', bas: H1, y: H2 },
  { x: -18, z: -55, largeur: 3.2, sens: 'n', bas: H2, y: H3 },
];
export const nombreDeMarches = (e) => Math.round((e.y - e.bas) / 0.25);

/** Le creux qu'un escalier fait dans sa terrasse. */
export function creux(e) {
  const long = nombreDeMarches(e) * PAS;
  const d = e.largeur / 2 + 0.42;
  if (e.sens === 'n') return { x1: e.x - d, x2: e.x + d, z1: e.z - long, z2: e.z };
  return { x1: e.x - long, x2: e.x, z1: e.z - d, z2: e.z + d };
}

const dedans = (x, z, r) => x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;

/** Hauteur des terrasses en (x, z), escaliers compris ; 0 dans la ville basse. Les deux côtés de la ville. */
export function hauteurTerrasses(x, z) {
  const o = -Math.abs(x);
  for (const e of ESCALIERS) {
    const r = creux(e);
    if (!dedans(o, z, r)) continue;
    const avance = e.sens === 'n' ? r.z2 - z : r.x2 - o;
    return e.bas + ((e.y - e.bas) * avance) / (nombreDeMarches(e) * PAS);
  }
  if (dedans(o, z, FOND)) return FOND.y;
  return Math.max(0, ...TERRASSES.filter((t) => dedans(o, z, t)).map((t) => t.y));
}

/** Rues où les maisons des terrasses se rangent : { x, z, face } à l'ouest, `fond` derrière la guilde (déjà des deux côtés). */
export function placesMaisons() {
  const places = [];
  // Le long du bord, face à la ville, puis une rangée plus haut.
  for (const z of [-25, -16.8, -8.6, 5.2, 28.5, 36.9]) places.push({ x: -41.2, z, face: 'est' });
  for (const z of [-25, -16.8, -8.6, 5.2, 28.5]) places.push({ x: -51.5, z, face: 'sud' });
  // Les gradins au nord-ouest, à côté de la guilde.
  for (let k = 0; k < 5; k++) places.push({ x: -24.6 - k * 8.3, z: -36.8, face: 'sud' }, { x: -25.6 - k * 8.3, z: -48.4, face: 'sud' }, { x: -24.4 - k * 8.3, z: -61, face: 'sud' });
  // (l'angle entre les deux rangées est déjà pris)
  const libres = places.filter((p, i) => !places.slice(0, i).some((q) => Math.abs(p.x - q.x) < 7.6 && Math.abs(p.z - q.z) < 7.6));
  return [...libres, ...libres.map((p) => ({ ...p, x: -p.x, face: p.face === 'est' ? 'ouest' : p.face })), ...[-12.2, -4.1, 4.1, 12.2].map((x) => ({ x, z: -62, face: 'sud' }))];
}
