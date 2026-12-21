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
 * Remet le choix d'accord avec l'équipe du moment : chaque héros présent a un joueur (un nouveau va à
 * celui qui en a le moins, l'hôte à égalité), chaque joueur a au moins un héros (s'il y en a assez),
 * et chacun se promène avec un héros qu'il joue.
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
  if (equipe.length > 1) {
    for (const role of ROLES) {
      if (herosDe(combat, equipe, role).length) continue;
      const prenable = equipe.includes(choix[role]) && choix[role] !== choix[autreRole(role)];
      combat[prenable ? choix[role] : (equipe.find((id) => id !== choix[autreRole(role)]))] = role;
    }
  }
  const meneur = (role) => {
    const siens = herosDe(combat, equipe, role);
    return siens.includes(choix[role]) ? choix[role] : (siens[0] ?? choix[role]);
  };
  return { ...choix, hote: meneur('hote'), invite: meneur('invite'), combat };
}

/**
 * Donne un héros à un joueur. Si l'autre n'a plus personne, il reçoit en échange le héros
 * avec lequel ce joueur se promenait : personne ne se retrouve sans personnage.
 */
export function attribuerHeros(choix, equipe, id, role) {
  const c = normaliserRoles(choix, equipe);
  if (!equipe.includes(id) || !ROLES.includes(role) || c.combat[id] === role) return c;
  const perdant = autreRole(role);
  const combat = { ...c.combat, [id]: role };
  if (!herosDe(combat, equipe, perdant).length) combat[c[role]] = perdant;
  return normaliserRoles({ ...c, combat }, equipe);
}

/** Se promener avec un autre de ses héros. */
export function dirigerHeros(choix, equipe, id, role) {
  const c = normaliserRoles(choix, equipe);
  if (!equipe.includes(id) || c.combat[id] !== role) return c;
  return { ...c, [role]: id };
}

/** Qui joue ce héros en combat ? Sans choix, chacun joue le sien et l'hôte joue les autres. */
export function joueurDuHeros(choix, id) {
  return choix.combat?.[id] ?? (id && choix.invite === id ? 'invite' : 'hote');
}
