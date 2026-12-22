/**
 * Flânerie : des PNJ qui se promènent dans toute une salle, chacun selon son caractère.
 * Logique pure (ni rendu ni DOM), testée dans Node.
 *
 * Dans les données, `"flane"` décrit le caractère d'un PNJ :
 *   - {}                            il va où il veut ;
 *   - { "seul": true }              il cherche les coins vides, et s'en va si quelqu'un s'approche ;
 *   - { "pres": { "genre": "f" } }  il reste près d'un PNJ de ce genre (et passe parfois de l'un à l'autre) ;
 *   - { "avec": "jet" }             il ne quitte pas ce PNJ : il marche avec lui et s'arrête à côté de lui ;
 *   - { "rayon": 2.5 }              il ne s'éloigne pas de sa place.
 *
 * Un flâneur : { def, x, z, maison: { x, z }, but: [{ x, z }…] | null, attente, dir, bouge, cache? }.
 * `carte.promenade` : { zones, interdits } limite les endroits où l'on s'arrête (pas devant une porte ni un tableau) ;
 * on peut quand même les traverser.
 */
import { bloque, chemin, glisser, ligneLibre } from './collisions.js';

export const REGLAGES_FLANERIE = {
  vitesse: 1.5,
  vitesseRattrapage: 2.2, // pour rejoindre celui qu'on accompagne
  rayon: 0.4, // place prise en marchant
  ecart: 1.3, // jamais plus près que ça d'un autre PNJ à l'arrêt
  solitude: 4, // en dessous, celui qui veut être seul s'en va
  proximite: 3.2, // distance maximale à celui dont on recherche la compagnie
  ensemble: 1.5, // au-delà, celui qui accompagne se remet en marche
  arret: 1.1, // il s'arrête quand un joueur est plus près que ça
  patience: 4, // secondes d'arrêt devant un joueur immobile, avant de le contourner
  separation: 2.4, // au-delà, celui qui est accompagné attend l'autre
};
const G = REGLAGES_FLANERIE;

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const versDirection = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? 'gauche' : 'droite') : dz < 0 ? 'haut' : 'bas');
/** Où il est, ou là où il va. */
const destination = (p) => p.but?.at(-1) ?? p;
const dansZone = (x, z, r) => x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;

/** Peut-on s'arrêter là ? */
export function placeLibre(x, z, carte, autres = []) {
  const { zones, interdits = [] } = carte.promenade ?? {};
  if (zones && !zones.some((r) => dansZone(x, z, r))) return false;
  if (interdits.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) return false;
  if (bloque(x, z, carte, G.rayon)) return false;
  return !autres.some((q) => Math.min(Math.hypot(x - q.x, z - q.z), distance({ x, z }, destination(q))) < G.ecart);
}

function pointAuHasard(carte, hasard) {
  const zones = carte.promenade?.zones ?? carte.zones;
  const aires = zones.map((r) => (r.x2 - r.x1) * (r.z2 - r.z1));
  let tirage = hasard() * aires.reduce((a, b) => a + b, 0);
  const r = zones.find((_, i) => (tirage -= aires[i]) <= 0) ?? zones.at(-1);
  return { x: r.x1 + hasard() * (r.x2 - r.x1), z: r.z1 + hasard() * (r.z2 - r.z1) };
}

function pointAutour(centre, min, max, hasard) {
  const angle = hasard() * Math.PI * 2;
  const rayon = min + hasard() * (max - min);
  return { x: centre.x + Math.cos(angle) * rayon, z: centre.z + Math.sin(angle) * rayon };
}

/** Distance au PNJ le plus proche (là où il est et là où il va). */
export const isolement = (point, autres) => Math.min(Infinity, ...autres.map((q) => Math.min(distance(point, q), distance(point, destination(q)))));

const recherche = (def, q) => Object.entries(def.flane.pres).every(([cle, valeur]) => q.def[cle] === valeur);

/** Choisit où aller, selon le caractère. Renvoie { x, z } ou null. */
export function choisirBut(p, autres, carte, hasard = Math.random) {
  const { seul, pres, rayon } = p.def.flane;
  const essayer = (tirer, essais = 30) => {
    for (let i = 0; i < essais; i++) {
      const point = tirer();
      if (placeLibre(point.x, point.z, carte, autres)) return point;
    }
    return null;
  };
  if (seul) {
    let meilleur = null;
    let note = -Infinity;
    for (let i = 0; i < 12; i++) {
      const point = essayer(() => pointAuHasard(carte, hasard), 10);
      const n = point ? isolement(point, autres) : -Infinity;
      if (n > note) [meilleur, note] = [point, n];
    }
    return meilleur;
  }
  if (pres) {
    const compagnie = autres.filter((q) => recherche(p.def, q)).sort((a, b) => distance(p, a) - distance(p, b));
    // Le plus souvent, il reste avec la même personne.
    const autre = compagnie.length > 1 && hasard() < 0.3 ? 1 + Math.floor(hasard() * (compagnie.length - 1)) : 0;
    for (const q of [compagnie[autre], ...compagnie].filter(Boolean)) {
      const point = essayer(() => pointAutour(destination(q), G.ecart, G.proximite - 0.3, hasard));
      if (point) return point;
    }
    return compagnie.length ? null : essayer(() => pointAuHasard(carte, hasard));
  }
  if (rayon) return essayer(() => pointAutour(p.maison, 0, rayon, hasard));
  return essayer(() => pointAuHasard(carte, hasard));
}

function partirVers(p, point, carte) {
  const depart = { x: p.x, z: p.z };
  p.but = ligneLibre(depart, point, carte, G.rayon) ? [point] : chemin(depart, point, carte, { rayon: G.rayon });
  if (!p.but?.length) p.but = null;
  return p.but;
}

/** Un pas vers le prochain point de son trajet. */
function marcher(p, dt, carte, vitesse) {
  const vers = p.but[0];
  const reste = distance(p, vers);
  const pas = Math.min(vitesse * dt, reste);
  if (reste > 1e-6) {
    const dx = ((vers.x - p.x) / reste) * pas;
    const dz = ((vers.z - p.z) / reste) * pas;
    const apres = glisser(p.x, p.z, dx, dz, carte, 0.3);
    p.bouge = Math.hypot(apres.x - p.x, apres.z - p.z) > 1e-4;
    p.x = apres.x;
    p.z = apres.z;
    if (p.bouge) p.dir = versDirection(dx, dz);
  }
  if (reste - pas < 0.05) p.but.shift();
  else if (!p.bouge) p.but = null; // coincé : il choisira autre chose
  if (p.but && !p.but.length) p.but = null;
}

/**
 * Fait vivre un flâneur pendant dt secondes.
 * @param {object[]} tous  tous les PNJ de la salle (flâneurs ou non)
 * @param {{ x, z }[]} joueurs  les joueurs : il s'arrête devant eux, puis les contourne
 * @param {(p) => boolean} parle  vrai si un joueur est en train de lui parler
 */
export function flaner(p, dt, { tous, carte: salle, joueurs = [], parle = () => false, hasard = Math.random }) {
  p.bouge = false;
  p.attente -= dt;
  if (parle(p)) return;
  // Les trajets évitent les joueurs, mais on ne se cogne pas contre eux (ils bougent).
  const carte = { ...salle, obstacles: [...salle.obstacles, ...joueurs.map((j) => ({ x: j.x, z: j.z, r: 0.35 }))] };
  if (joueurs.some((j) => distance(p, j) < G.arret)) {
    const avant = p.patience ?? G.patience;
    p.patience = avant - dt;
    if (p.patience > 0) return;
    // Le joueur ne bouge pas : on fait le tour.
    if (avant > 0 && p.but) partirVers(p, p.but.at(-1), carte);
  } else p.patience = G.patience;
  const autres = tous.filter((q) => q !== p && !q.cache);
  const { avec, seul, pres } = p.def.flane;

  const ami = avec && autres.find((q) => q.def.id === avec);
  if (ami) return accompagner(p, ami, dt, autres, carte, salle, hasard);

  if (!p.but) {
    // Trop de monde, ou sa compagnie est partie : il n'attend pas la fin de sa pause.
    const gene = seul && isolement(p, autres) < G.solitude;
    const esseule = pres && !autres.some((q) => recherche(p.def, q) && distance(p, q) <= G.proximite + 0.3);
    if ((gene || esseule) && p.attente > 1 && !p.enConversation) p.attente = 1;
    if (p.attente > 0) return;
    p.enConversation = false;
    const point = choisirBut(p, autres, carte, hasard);
    if (!point || !partirVers(p, point, carte)) p.attente = 1 + hasard() * 2;
    return;
  }

  // Il attend ceux qui l'accompagnent.
  const suite = autres.filter((q) => q.def.flane?.avec === p.def.id);
  if (suite.some((q) => distance(p, q) > G.separation)) return;
  marcher(p, dt, salle, G.vitesse);
  if (!p.but) {
    p.attente = (seul ? 8 : 4) + hasard() * 7;
    // Arrivé : il se tourne vers sa compagnie, sinon vers la salle.
    const voisin = pres && autres.filter((q) => recherche(p.def, q)).sort((a, b) => distance(p, a) - distance(p, b))[0];
    p.dir = voisin ? versDirection(voisin.x - p.x, voisin.z - p.z) : 'bas';
  }
}

function accompagner(p, ami, dt, autres, carte, salle, hasard) {
  if (p.enConversation && p.attente > 0) return;
  p.enConversation = false;
  if (ami.but) {
    // En route : il marche derrière lui, et ne coupe pas à travers les tables.
    p.pose = false;
    if (distance(p, ami) <= G.ensemble) {
      p.but = null;
      return;
    }
    if (ligneLibre(p, ami, carte, G.rayon)) p.but = [{ x: ami.x, z: ami.z }];
    else if (!p.but || distance(destination(p), ami) > 1) partirVers(p, { x: ami.x, z: ami.z }, carte);
  } else if (!p.but && (!p.pose || distance(p, ami) > G.ensemble)) {
    // À l'arrêt : il se met à côté de lui, à gauche ou à droite si possible.
    const reste = autres.filter((q) => q !== ami);
    const cotes = [1, -1].map((s) => ({ x: ami.x + s * G.ecart, z: ami.z })).sort((a, b) => distance(p, a) - distance(p, b));
    for (let i = 0; i < 12; i++) cotes.push(pointAutour(ami, G.ecart - 0.1, G.ensemble - 0.1, hasard));
    const place = cotes.find((c) => placeLibre(c.x, c.z, carte, reste));
    p.pose = true;
    if (place && distance(p, place) > 0.1) partirVers(p, place, carte);
  }
  if (!p.but) return;
  marcher(p, dt, salle, distance(p, ami) > G.ensemble ? G.vitesseRattrapage : G.vitesse);
  if (!p.but && !ami.but) p.dir = versDirection(ami.x - p.x, ami.z - p.z);
}
