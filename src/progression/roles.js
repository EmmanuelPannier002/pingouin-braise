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
 * Quand l'équipe a changé (Lucy enlevée, un nouveau venu), chaque joueur retrouve au moins un héros. Le reste du
 * temps, on respecte ce que les joueurs ont choisi, même si l'un des deux n'a plus personne : il se promène alors
 * avec un héros de l'autre.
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
  const memeEquipe = choix.equipe?.length === equipe.length && equipe.every((id) => choix.equipe.includes(id));
  if (equipe.length > 1 && !memeEquipe) {
    for (const role of ROLES) {
      if (herosDe(combat, equipe, role).length) continue;
      const prenable = equipe.includes(choix[role]) && choix[role] !== choix[autreRole(role)];
      combat[prenable ? choix[role] : (equipe.find((id) => id !== choix[autreRole(role)]))] = role;
    }
  }
  const sien = (role) => {
    const siens = herosDe(combat, equipe, role);
    return siens.includes(choix[role]) ? choix[role] : siens[0];
  };
  const meneur = (role) => sien(role) ?? equipe.find((id) => id !== sien(autreRole(role))) ?? choix[role];
  return { ...choix, hote: meneur('hote'), invite: meneur('invite'), combat, equipe: [...equipe] };
}

/** Donne un héros à un joueur, qui le dirige aussitôt (en combat comme en promenade). Aucun autre héros ne change de joueur. */
export function attribuerHeros(choix, equipe, id, role) {
  const c = normaliserRoles(choix, equipe);
  if (!id || !ROLES.includes(role)) return c;
  const combat = { ...c.combat, [id]: role };
  // Pas dans l'équipe (Lucy, juste avant qu'elle la rejoigne) : il ne se promène avec personne.
  return normaliserRoles({ ...c, ...(equipe.includes(id) && { [role]: id }), combat }, equipe);
}

/** Qui joue ce héros en combat ? Sans choix, chacun joue le sien et l'hôte joue les autres. */
export function joueurDuHeros(choix, id) {
  return choix.combat?.[id] ?? (id && choix.invite === id ? 'invite' : 'hote');
}
