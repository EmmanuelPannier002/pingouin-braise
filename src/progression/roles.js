/**
 * Qui joue quel personnage (jeu à 2). Logique pure : aucune règle d'univers, ni écran, ni réseau.
 *
 * Un choix : { hote, invite, combat } où
 * - hote / invite : le héros avec lequel chacun se promène ;
 * - combat : { [héros]: 'hote' | 'invite' }, celui qui joue chaque héros. Les héros absents
 *   (enlevés, partis…) y restent : ils retrouvent leur joueur en revenant.
 */
export const ROLES = ['hote', 'invite'];
export const autreRole = (role) => (role === 'hote' ? 'invite' : 'hote');

const herosDe = (combat, equipe, role) => equipe.filter((id) => combat[id] === role);

/**
 * Remet le choix d'accord avec l'équipe du moment : chaque héros présent a un joueur (un nouveau va à celui qui en
 * a le moins, l'hôte à égalité), et chacun se promène avec un héros à lui.
 * Celui qui perd tous ses héros parce que l'équipe a changé (Lucy enlevée) en retrouve un. Sinon, on respecte ce que
 * les joueurs ont choisi, même si l'un des deux joue tout le monde : l'autre se promène alors avec un de ses héros.
 */
export function normaliserRoles(choix, equipe) {
  const combat = { ...choix.combat };
  for (const role of ROLES) {
    const id = choix[role];
    if (equipe.includes(id) && !combat[id]) combat[id] = role;
  }
  for (const id of equipe) {
    if (combat[id]) continue;
    combat[id] = herosDe(combat, equipe, 'invite').length < herosDe(combat, equipe, 'hote').length ? 'invite' : 'hote';
  }
  const avaitUnHeros = (role) => !choix.equipe || choix.equipe.some((id) => choix.combat?.[id] === role);
  if (equipe.length > 1) {
    for (const role of ROLES) {
      if (herosDe(combat, equipe, role).length || !avaitUnHeros(role)) continue;
      const prenable = equipe.includes(choix[role]) && choix[role] !== choix[autreRole(role)];
      combat[prenable ? choix[role] : (equipe.find((id) => id !== choix[autreRole(role)]))] = role;
    }
  }
  const sien = (role) => {
    const siens = herosDe(combat, equipe, role);
    return siens.includes(choix[role]) ? choix[role] : siens[0];
  };
  // Sans héros à lui, il garde celui avec lequel il se promène déjà, si l'autre ne le prend pas.
  const meneur = (role) => {
    const libres = equipe.filter((id) => id !== sien(autreRole(role)));
    return sien(role) ?? (libres.includes(choix[role]) ? choix[role] : libres[0]) ?? choix[role];
  };
  return { ...choix, hote: meneur('hote'), invite: meneur('invite'), combat, equipe: [...equipe] };
}

/**
 * Donne un héros à un joueur : il le joue en combat, et le héros le suit en promenade. Aucun autre héros ne change de joueur.
 * Le joueur ne se promène avec lui que s'il n'en avait pas d'autre à lui, ou si ce héros était déjà le sien (2e clic).
 */
export function attribuerHeros(choix, equipe, id, role) {
  const c = normaliserRoles(choix, equipe);
  if (!id || !ROLES.includes(role)) return c;
  const combat = { ...c.combat, [id]: role };
  const prend = c.combat[id] === role || c.combat[c[role]] !== role;
  // Pas dans l'équipe (Lucy, juste avant qu'elle la rejoigne) : il ne se promène avec personne.
  return normaliserRoles({ ...c, ...(prend && equipe.includes(id) && { [role]: id }), combat }, equipe);
}

/** Qui joue ce héros en combat ? Sans choix, chacun joue le sien et l'hôte joue les autres. */
export function joueurDuHeros(choix, id) {
  return choix.combat?.[id] ?? (id && choix.invite === id ? 'invite' : 'hote');
}
