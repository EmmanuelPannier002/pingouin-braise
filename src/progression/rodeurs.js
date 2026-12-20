/**
 * Ennemis visibles en exploration (« rôdeurs ») : ils se baladent autour de leur point de départ,
 * foncent sur un joueur qui passe près d'eux, et le combat se lance s'ils le touchent.
 * On peut les esquiver : ils sont moins rapides que les héros et abandonnent s'ils s'éloignent trop.
 * Un rôdeur vaincu disparaît, puis revient après `reapparition` secondes d'exploration
 * (le temps des combats ne compte pas : l'horloge d'exploration est arrêtée pendant les combats).
 *
 * Logique pure (ni rendu ni DOM), testée dans Node.
 *
 * Définition d'un rôdeur (content/…) : { id, x, z, ennemis: [ids], rayon? (balade) }
 */

export const REGLAGES = {
  vision: 7, // distance à laquelle il repère un joueur
  poursuite: 14, // il abandonne si le joueur l'entraîne plus loin que ça de son point de départ
  vitesse: 3.6, // en poursuite (les héros marchent à 6 sur la carte, 4 à pied en ville)
  vitesseBalade: 1.1,
  contact: 0.9, // distance de contact qui lance le combat
  reapparition: 120, // secondes d'exploration avant de revenir
  balade: 3, // rayon de balade par défaut
};

/** Crée l'état des rôdeurs d'un lieu. */
export function creerRodeurs(defs) {
  return defs.map((d) => ({
    id: d.id,
    ennemis: d.ennemis,
    origine: { x: d.x, z: d.z },
    rayon: d.rayon ?? REGLAGES.balade,
    x: d.x,
    z: d.z,
    dir: 'bas',
    bouge: false,
    vivant: true,
    mortA: null,
    but: null,
    pause: 0,
    poursuit: false,
  }));
}

function direction(dx, dz) {
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 'droite' : 'gauche';
  return dz > 0 ? 'bas' : 'haut';
}

/**
 * Fait vivre les rôdeurs pendant `dt` secondes.
 * @param {object[]} rodeurs  état (modifié sur place)
 * @param {{ dt, maintenant, joueurs: {x,z}[], libre?(x,z) => boolean, hasard: () => number, reglages? }} o
 *   maintenant : horloge d'exploration (secondes), pour les réapparitions
 * @returns le rôdeur qui touche un joueur (le combat doit se lancer), ou null
 */
export function mettreAJourRodeurs(rodeurs, { dt, maintenant, joueurs, libre = () => true, hasard, reglages = {} }) {
  const R = { ...REGLAGES, ...reglages };
  for (const r of rodeurs) {
    if (!r.vivant) {
      // Il revient (à son point de départ), mais pas sous le nez d'un joueur.
      const loin = joueurs.every((j) => Math.hypot(j.x - r.origine.x, j.z - r.origine.z) > R.vision);
      if (maintenant - r.mortA >= R.reapparition && loin) {
        Object.assign(r, { vivant: true, mortA: null, x: r.origine.x, z: r.origine.z, but: null, poursuit: false });
      }
      continue;
    }
    let proche = null;
    let distance = Infinity;
    for (const j of joueurs) {
      const d = Math.hypot(j.x - r.x, j.z - r.z);
      if (d < distance) [proche, distance] = [j, d];
    }
    if (proche && distance < R.contact) {
      r.bouge = false;
      return r;
    }
    const versOrigine = proche ? Math.hypot(proche.x - r.origine.x, proche.z - r.origine.z) : Infinity;
    let cible = null;
    let vitesse = R.vitesseBalade;
    r.poursuit = Boolean(proche && distance < R.vision && versOrigine < R.poursuite);
    if (r.poursuit) {
      cible = proche;
      vitesse = R.vitesse;
    } else {
      if (r.pause > 0) r.pause -= dt;
      else if (!r.but) {
        const a = hasard() * Math.PI * 2;
        const d = Math.sqrt(hasard()) * r.rayon;
        r.but = { x: r.origine.x + Math.cos(a) * d, z: r.origine.z + Math.sin(a) * d };
      }
      cible = r.pause > 0 ? null : r.but;
    }
    r.bouge = false;
    if (!cible) continue;
    const dx = cible.x - r.x;
    const dz = cible.z - r.z;
    const reste = Math.hypot(dx, dz);
    if (reste < 0.1) {
      r.but = null;
      r.pause = 1 + hasard() * 2.5;
      continue;
    }
    const pas = Math.min(reste, vitesse * dt);
    const nx = r.x + (dx / reste) * pas;
    const nz = r.z + (dz / reste) * pas;
    if (libre(nx, nz)) [r.x, r.z] = [nx, nz];
    else if (libre(nx, r.z)) r.x = nx;
    else if (libre(r.x, nz)) r.z = nz;
    else {
      // Bloqué : il renonce à ce but.
      r.but = null;
      r.pause = 0.5;
      continue;
    }
    r.dir = direction(dx, dz);
    r.bouge = true;
  }
  return null;
}

/** Un rôdeur a été vaincu : il disparaît jusqu'à sa réapparition. */
export function vaincreRodeur(rodeurs, id, maintenant) {
  const r = rodeurs.find((x) => x.id === id);
  if (r) Object.assign(r, { vivant: false, mortA: maintenant, bouge: false, poursuit: false });
}

/** Après une défaite ou une fuite : le rôdeur retourne chez lui (pour ne pas relancer le combat aussitôt). */
export function renvoyerRodeur(rodeurs, id) {
  const r = rodeurs.find((x) => x.id === id);
  if (r) Object.assign(r, { x: r.origine.x, z: r.origine.z, but: null, pause: 3, poursuit: false });
}

/** Ce qu'on envoie à l'autre joueur (l'hôte fait bouger les rôdeurs). */
export function etatRodeurs(rodeurs) {
  return rodeurs.map((r) => ({ id: r.id, x: r.x, z: r.z, dir: r.dir, bouge: r.bouge, vivant: r.vivant }));
}
