/**
 * Les quartiers hauts de Magnolia : la ville monte en gradins à l'ouest, à l'est et derrière la guilde, au-dessus de murs
 * de pierre et de balustrades. Les escaliers sont fermés par un portail (voir planTerrasses.js pour les ouvrir un jour).
 */
import { couper, creerAlentours, decouper, TOUR } from './alentours.js';
import { creux, ESCALIERS, FOND, hauteurTerrasses, MURS, nombreDeMarches, PAS, placesMaisons, TERRASSES } from './planTerrasses.js';

const miroir = (r) => ({ ...r, x1: -r.x2, x2: -r.x1 });

/** Fermetures au niveau de la ville basse : portails des quais, balustrades entre deux maisons. */
const PORTAILS = [
  [[-33, 9.5], [-33, 13.6]],
  [[-33, 19.5], [-33, 23.5]],
];
const BALUSTRADES = [
  [[-15, -28.9], [-5.8, -28.9]], // au sud du parvis
  [[-15, -43.4], [-11.9, -43.4]], // à côté de la guilde
];

/**
 * @param o  { modeles, reverbere(), vegetal(nom, largeur, options?), pierre(), quai(), sol(rect, y) }
 */
export function construireTerrasses(scene, o) {
  const A = creerAlentours(scene, o);
  const trous = ESCALIERS.map(creux);

  for (const t of TERRASSES) for (const r of decouper(t, trous)) [r, miroir(r)].forEach((c) => o.sol(c, t.y));
  for (const r of decouper(FOND, [...trous, ...trous.map(miroir)])) o.sol(r, FOND.y);

  for (const s of [1, -1]) {
    const c = ([x, z]) => [s * x, z];
    // En miroir, un mur se parcourt dans l'autre sens pour regarder du bon côté.
    const mur = (de, a, ...suite) => (s > 0 ? A.mur(de, a, ...suite) : A.mur(c(a), c(de), ...suite));
    for (const m of MURS) {
      for (const [de, a] of couper(m.de, m.a, trous.filter((_, i) => ESCALIERS[i].y === m.y))) {
        mur(de, a, m.bas, m.y);
        A.ligne('balustrade', c(de), c(a), m.y);
      }
    }
    for (const e of ESCALIERS) {
      const sens = s < 0 && e.sens === 'o' ? 'e' : e.sens;
      A.escalier({ ...e, x: s * e.x, sens }, nombreDeMarches(e), PAS);
      // Le creux de l'escalier : ses deux joues en pierre, et la balustrade qui en fait le tour en haut.
      const r = creux(e);
      const joues = e.sens === 'n' ? [[[r.x1, r.z2], [r.x1, r.z1]], [[r.x2, r.z1], [r.x2, r.z2]]] : [[[r.x1, r.z1], [r.x2, r.z1]], [[r.x2, r.z2], [r.x1, r.z2]]];
      for (const [de, a] of joues) {
        mur(de, a, e.bas, e.y, { contreforts: false });
        A.ligne('balustrade', c(de), c(a), e.y);
      }
      if (e.ferme) A.ligne('portail', c([e.x + 0.2, e.z + e.largeur / 2 + 0.2]), c([e.x + 0.2, e.z - e.largeur / 2 - 0.2]));
    }
    for (const [de, a] of PORTAILS) A.ligne('portail', c(de), c(a));
    for (const [de, a] of BALUSTRADES) A.ligne('balustrade', c(de), c(a));
  }
  // Entre le magasin d'équipement et la cathédrale, et entre les maisons de la place et du marché.
  A.ligne('balustrade', [14.4, -9.5], [22.2, -9.5]);
  A.ligne('balustrade', [-17.7, -9.4], [-14.3, -9.4]);
  // Derrière la guilde.
  A.mur([-15, -55], [15, -55], 0, FOND.y);
  A.ligne('balustrade', [-15, -55], [15, -55], FOND.y);

  A.lotir(o.modeles, placesMaisons().map((p) => ({ x: p.x, z: p.z, y: hauteurTerrasses(p.x, p.z), tour: TOUR[p.face] })));

  const poses = (points) => points.flatMap(([x, z]) => [x, -x].map((px) => ({ x: px, z, y: hauteurTerrasses(px, z) })));
  A.copier(o.reverbere(), poses([[-35, -12.7], [-35, -21], [-35, 4.6], [-35, 25.6], [-35, 33], [-16.4, -40.4], [-21, -43.6], [-29.4, -43.6], [-29, -56.4]]));
  A.copier(o.vegetal('cerisier', 3.6, { loin: true }), poses([[-46.8, -1.6], [-28.9, -34.4], [-30.3, -46.6], [-20, -57.4]]));
  A.copier(o.vegetal('arbre_porte_sud', 3.6, { loin: true }), poses([[-37.2, -29.4], [-37.4, -39.4], [-46.8, -12.6]]));
  // Des buissons au pied des murs, pour qu'ils ne sortent pas tout nus de l'herbe.
  A.copier(o.vegetal('buisson_rond', 1.6), poses([[-31.9, -13.5], [-31.8, -24.8], [-26.2, -27.9], [-20.4, -28], [-24.6, -41], [-31.4, -40.9], [-13.9, -47.6]]));
  A.copier(o.vegetal('buisson_fleuri', 1.9), poses([[-31.8, -15.4], [-29.6, -27.8], [-22.2, -27.9], [-26.6, -40.9], [-13.8, -50]]));
  A.finir();
}
