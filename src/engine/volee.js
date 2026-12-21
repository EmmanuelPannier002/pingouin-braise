/**
 * Volée d'oiseaux : ce que fait chaque pigeon (picorer, regarder, marcher, s'envoler), sans rendu.
 *
 * Jeu à 2 : un seul navigateur décide (l'autorité, l'hôte) ; il envoie les changements d'état
 * (`exporter`) et l'autre les rejoue (`appliquer`). Les oiseaux sont donc aux mêmes endroits chez
 * les deux joueurs, et s'envolent quand l'un OU l'autre approche.
 */

const DISTANCE_ENVOL = 2.4;
const DUREE_ENVOL = 3; // ensuite, l'oiseau est hors de vue

const arrondi = (v) => Math.round(v * 100) / 100;

/** @param {{ nombre: number, centre: [number, number], rayon: number, hasard?: () => number }} o */
export function creerVolee({ nombre, centre, rayon, hasard = Math.random }) {
  const entre = (a, b) => a + hasard() * (b - a);
  const pointAuHasard = () => {
    const angle = hasard() * Math.PI * 2;
    const r = Math.sqrt(hasard()) * rayon;
    return { x: centre[0] + Math.cos(angle) * r, z: centre[1] + Math.sin(angle) * r };
  };
  const oiseaux = Array.from({ length: nombre }, () => ({
    ...pointAuHasard(),
    etat: 'picore', // 'picore' | 'regarde' | 'marche' | 'vole'
    but: { x: 0, z: 0 },
    dir: { x: 0, z: 0 }, // direction de l'envol
    temps: 0, // depuis l'envol
    duree: entre(1, 4),
    horloge: hasard() * 10,
    gauche: hasard() < 0.5,
    change: true,
  }));

  function passerA(p, etat, duree) {
    p.etat = etat;
    p.duree = duree;
    p.change = true;
  }

  function decider(p, joueurs) {
    if (p.etat === 'vole') {
      // Il revient se poser ailleurs quand tous les joueurs se sont éloignés.
      if (p.temps > DUREE_ENVOL && !joueurs.some((j) => Math.hypot(j.x - centre[0], j.z - centre[1]) < rayon + 3)) {
        Object.assign(p, pointAuHasard());
        passerA(p, 'picore', entre(2, 5));
      }
      return;
    }
    const proche = joueurs.find((j) => Math.hypot(j.x - p.x, j.z - p.z) < DISTANCE_ENVOL);
    if (proche) {
      // Envol : on file à l'opposé du joueur, vers le haut.
      const d = Math.hypot(p.x - proche.x, p.z - proche.z);
      p.dir = d ? { x: (p.x - proche.x) / d, z: (p.z - proche.z) / d } : { x: 1, z: 0 };
      p.gauche = p.dir.x < 0;
      p.temps = 0;
      passerA(p, 'vole', 0);
      return;
    }
    if (p.duree > 0) return;
    // Nouvelle envie : picorer, regarder autour, ou faire quelques pas.
    const choix = hasard();
    if (choix < 0.45) passerA(p, 'picore', entre(1.5, 4));
    else if (choix < 0.65) passerA(p, 'regarde', entre(1, 2.5));
    else {
      p.but = pointAuHasard();
      passerA(p, 'marche', 6);
    }
  }

  return {
    oiseaux,
    /** @param {{x, z}[]} joueurs  @param {boolean} autorite  faux : on ne fait que rejouer ce que l'hôte a décidé */
    mettreAJour(dt, joueurs, autorite = true) {
      for (const p of oiseaux) {
        p.horloge += dt;
        p.duree -= dt;
        if (autorite) decider(p, joueurs);
        if (p.etat === 'vole') p.temps += dt;
        if (p.etat === 'marche') {
          const dx = p.but.x - p.x;
          const dz = p.but.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d >= 0.05) {
            const pas = Math.min(d, dt * 0.7);
            p.x += (dx / d) * pas;
            p.z += (dz / d) * pas;
            if (Math.abs(dx) > Math.abs(dz) * 0.6) p.gauche = dx < 0;
          } else if (autorite) passerA(p, 'picore', entre(1.5, 3));
        }
      }
    },
    /** Où dessiner l'oiseau ; null s'il est hors de vue. */
    position(p) {
      if (p.etat !== 'vole') return { x: p.x, y: 0, z: p.z };
      const t = p.temps;
      if (t > DUREE_ENVOL) return null;
      return { x: p.x + p.dir.x * t * 3.5, y: Math.min(7, t * t * 2.2 + t * 1.5), z: p.z + p.dir.z * t * 3.5 };
    },
    /** Les oiseaux qui ont changé d'état depuis le dernier envoi (`tout` : tous). */
    exporter(tout = false) {
      const liste = [];
      oiseaux.forEach((p, i) => {
        if (!tout && !p.change) return;
        p.change = false;
        liste.push([i, p.etat, arrondi(p.x), arrondi(p.z), arrondi(p.but.x), arrondi(p.but.z), arrondi(p.dir.x), arrondi(p.dir.z), arrondi(p.temps), p.gauche]);
      });
      return liste;
    },
    appliquer(liste) {
      for (const [i, etat, x, z, bx, bz, dx, dz, temps, gauche] of liste) {
        const p = oiseaux[i];
        if (!p) continue;
        // Déjà dans cet état, presque au même endroit : on ne corrige pas, il sursauterait.
        const pareil = p.etat === etat && Math.hypot(p.x - x, p.z - z) < 0.3;
        if (!pareil) Object.assign(p, { x, z, temps });
        Object.assign(p, { etat, gauche, but: { x: bx, z: bz }, dir: { x: dx, z: dz } });
      }
    },
  };
}
