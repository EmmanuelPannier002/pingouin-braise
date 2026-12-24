/**
 * Ennemis visibles en exploration (« rôdeurs ») : ils se baladent autour de leur point de départ,
 * foncent sur un joueur qui passe près d'eux, et le combat se lance s'ils le touchent.
 * On peut les esquiver : ils sont moins rapides que les héros et abandonnent s'ils s'éloignent trop.
 * Un rôdeur vaincu disparaît, puis revient après `reapparition` secondes d'exploration
 * (le temps des combats ne compte pas : l'horloge d'exploration est arrêtée pendant les combats).
 *
 * Logique pure (ni rendu ni DOM), testée dans Node.
 *
 * Définition d'un rôdeur (content/…) : { id, x, z, rayon? (balade), et
 *   - soit ennemis: [ids] (groupe fixe),
 *   - soit groupe: { parmi: [ids], min, max } (groupe tiré au hasard à chaque apparition),
 *     ou groupe: { parmi: [ids], tailles: { "3": 3, "4": 2, "2": 1 } } (taille tirée selon ces poids) ;
 *   chef?: id (toujours en tête du groupe tiré : Bora et ses faux mages), boss?: id d'un combat de l'histoire,
 *   unique?: true (ne revient jamais une fois vaincu), nom? (nom du groupe affiché),
 *   apparence?: nom du personnage montré en exploration (la composition reste une surprise jusqu'au combat) }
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

/** Tire la composition d'un groupe (fixe, ou au hasard parmi `groupe.parmi`). */
export function tirerGroupe(def, hasard = Math.random) {
  if (def.ennemis) return [...def.ennemis];
  const { parmi, min = 1, max = min, tailles } = def.groupe;
  const n = tailles ? tirerTaille(tailles, hasard) : min + Math.floor(hasard() * (max - min + 1));
  const tires = Array.from({ length: n }, () => parmi[Math.floor(hasard() * parmi.length)]);
  return def.chef ? [def.chef, ...tires] : tires;
}

/**
 * Tire un nouveau groupe, différent du précédent (à l'ordre près) dès que c'est possible. La taille n'est tirée
 * qu'une fois : ses chances (`tailles`) restent exactement celles demandées.
 */
export function retirerGroupe(def, precedent, hasard = Math.random) {
  const cle = (ids) => [...ids].sort().join();
  let groupe = tirerGroupe(def, hasard);
  if (!def.groupe) return groupe;
  const taille = groupe.length - (def.chef ? 1 : 0);
  const memeTaille = { ...def, groupe: { parmi: def.groupe.parmi, min: taille } };
  for (let essai = 0; essai < 20 && cle(groupe) === cle(precedent); essai++) groupe = tirerGroupe(memeTaille, hasard);
  return groupe;
}

/** Taille d'un groupe tirée selon des poids : { "3": 3, "4": 2, "2": 1 } → 3 le plus souvent. */
function tirerTaille(tailles, hasard) {
  const entrees = Object.entries(tailles);
  const total = entrees.reduce((s, [, p]) => s + p, 0);
  let r = hasard() * total;
  for (const [n, p] of entrees) {
    r -= p;
    if (r < 0) return Number(n);
  }
  return Number(entrees[entrees.length - 1][0]);
}

/**
 * Nom affiché au-dessus d'un groupe en exploration : celui du groupe, sinon celui de l'ennemi qu'on voit.
 * Jamais leur nombre (ni « ×2 », ni « +2 ») : la taille du groupe est une surprise jusqu'au combat.
 */
export function nomRodeur(def, ennemis, ennemisParId) {
  return def?.nom ?? ennemisParId[ennemis[0]].nom;
}

/** Crée l'état des rôdeurs d'un lieu. */
export function creerRodeurs(defs, hasard = Math.random) {
  return defs.map((d) => ({
    id: d.id,
    def: d,
    ennemis: tirerGroupe(d, hasard),
    unique: Boolean(d.unique),
    etourdi: 0,
    recul: null,
    coince: 0,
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
        // Un autre groupe revient (s'il est tiré au hasard).
        Object.assign(r, { vivant: true, mortA: null, x: r.origine.x, z: r.origine.z, but: null, poursuit: false, ennemis: retirerGroupe(r.def, r.ennemis, hasard) });
      }
      continue;
    }
    if (r.etourdi > 0) {
      // Repoussé après une fuite : il recule, puis reste sonné quelques secondes.
      r.etourdi -= dt;
      r.bouge = false;
      r.poursuit = false;
      if (r.recul) {
        const dx = r.recul.x - r.x;
        const dz = r.recul.z - r.z;
        const reste = Math.hypot(dx, dz);
        const pas = Math.min(reste, 8 * dt);
        const nx = r.x + (dx / (reste || 1)) * pas;
        const nz = r.z + (dz / (reste || 1)) * pas;
        // Il glisse le long des obstacles ; complètement bloqué, il s'arrête là.
        if (reste < 0.05) r.recul = null;
        else if (libre(nx, nz)) [r.x, r.z] = [nx, nz];
        else if (libre(nx, r.z)) r.x = nx;
        else if (libre(r.x, nz)) r.z = nz;
        else r.recul = null;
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
        const but = { x: r.origine.x + Math.cos(a) * d, z: r.origine.z + Math.sin(a) * d };
        // Pas de but dans un tonneau ou un mur.
        if (libre(but.x, but.z)) r.but = but;
        else r.pause = 0.3;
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
    const [ax, az] = [r.x, r.z];
    if (libre(nx, nz)) [r.x, r.z] = [nx, nz];
    else if (libre(nx, r.z)) r.x = nx;
    else if (libre(r.x, nz)) r.z = nz;
    // Il glisse contre un obstacle sans vraiment avancer (un tonneau entre lui et son but) :
    // au bout d'un moment, il renonce et choisit un autre but.
    const avance = ((r.x - ax) * dx + (r.z - az) * dz) / reste;
    r.coince = avance < pas * 0.3 ? r.coince + dt : 0;
    if (r.coince > 0.4) {
      r.coince = 0;
      r.but = null;
      r.pause = 0.6 + hasard();
      if (!r.poursuit) continue;
    }
    if (r.x === ax && r.z === az) continue;
    r.dir = direction(dx, dz);
    r.bouge = true;
  }
  return null;
}

/** Un rôdeur a été vaincu : il disparaît jusqu'à sa réapparition. */
export function vaincreRodeur(rodeurs, id, maintenant) {
  const r = rodeurs.find((x) => x.id === id);
  // Un rôdeur « unique » (les gardes du ponton) ne revient jamais.
  if (r) Object.assign(r, { vivant: false, mortA: r.unique ? Infinity : maintenant, bouge: false, poursuit: false });
}

/**
 * Après une fuite : le rôdeur est repoussé loin du joueur (de `distance`), puis reste sonné
 * `duree` secondes avant de reprendre la chasse (si le joueur est encore à portée). Son groupe est tiré à nouveau.
 */
export function repousserRodeur(rodeurs, id, depuis, { distance = 4, duree = 3, hasard = Math.random } = {}) {
  const r = rodeurs.find((x) => x.id === id);
  if (!r) return;
  let dx = r.x - depuis.x;
  let dz = r.z - depuis.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) [dx, dz] = [0, -1];
  else [dx, dz] = [dx / d, dz / d];
  Object.assign(r, { recul: { x: r.x + dx * distance, z: r.z + dz * distance }, etourdi: duree, but: null, poursuit: false, bouge: false, ennemis: retirerGroupe(r.def, r.ennemis, hasard) });
}

/** Après une défaite : le rôdeur retourne chez lui, et son groupe est tiré à nouveau (jamais deux fois le même combat). */
export function renvoyerRodeur(rodeurs, id, hasard = Math.random) {
  const r = rodeurs.find((x) => x.id === id);
  if (r) Object.assign(r, { x: r.origine.x, z: r.origine.z, but: null, pause: 3, poursuit: false, ennemis: retirerGroupe(r.def, r.ennemis, hasard) });
}

/**
 * L'histoire a changé les groupes d'un lieu déjà visité (mêmes rôdeurs, autre `groupe`) : ceux qui ont changé prennent
 * leur nouvelle définition et sont tirés à nouveau. Les autres, leur place et les vaincus ne bougent pas.
 */
export function actualiserGroupes(rodeurs, defs, hasard = Math.random) {
  rodeurs.forEach((r, i) => {
    if (r.def.groupe !== defs[i].groupe) Object.assign(r, { def: defs[i], ennemis: tirerGroupe(defs[i], hasard) });
  });
}

/** Ce qu'on envoie à l'autre joueur (l'hôte fait bouger les rôdeurs). */
export function etatRodeurs(rodeurs) {
  return rodeurs.map((r) => ({ id: r.id, x: r.x, z: r.z, dir: r.dir, bouge: r.bouge, vivant: r.vivant, ennemis: r.ennemis, etourdi: r.etourdi > 0 }));
}
