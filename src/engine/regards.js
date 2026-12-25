/**
 * Qui regarde qui pendant un dialogue : celui qui parle et celui à qui il s'adresse se tournent l'un vers l'autre.
 * Logique pure (ni rendu ni DOM) : exploration.js l'applique à chaque réplique.
 *
 * Une réplique peut préciser à qui elle s'adresse avec `a` : un nom, une liste de noms, ou "" (il pense tout haut,
 * personne ne se tourne). Sans `a`, on répond à celui qui vient de parler ; la première réplique, à celui qui répondra.
 */

/** La direction (dominante) d'un déplacement ou d'un regard. */
export const versDirection = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? 'gauche' : 'droite') : dz < 0 ? 'haut' : 'bas');

/** Les noms de ceux à qui s'adresse la réplique `index`. */
export function destinataires(lignes, index) {
  const { qui, a } = lignes[index];
  if (!qui) return []; // message neutre du jeu
  if (a !== undefined) return [a].flat().filter(Boolean);
  const autre = lignes.slice(0, index).findLast((l) => l.qui && l.qui !== qui) ?? lignes.slice(index + 1).find((l) => l.qui && l.qui !== qui);
  return autre ? [autre.qui] : [];
}

/**
 * Ce personnage porte-t-il ce nom dans les dialogues ? Son nom, une autre `voix` (« Filles » pour chaque admiratrice),
 * ou le début de son nom (« Barbak » pour « Barbak, le chef des bandits »).
 */
export function repondAuNom({ nom = '', voix = [] }, qui) {
  return nom === qui || [voix].flat().includes(qui) || (nom.startsWith(qui) && /^[\s,]/.test(nom.slice(qui.length)));
}

const milieu = (groupe) => ({
  x: groupe.reduce((s, p) => s + p.x, 0) / groupe.length,
  z: groupe.reduce((s, p) => s + p.z, 0) / groupe.length,
});

/**
 * Les personnages à tourner pour cette réplique. Rien si l'un des deux camps n'est pas là.
 * @param {{ nom, voix?, x, z }[]} presents  les personnages visibles
 * @returns {{ personnage, direction }[]}
 */
export function regards(lignes, index, presents) {
  const parleurs = presents.filter((p) => repondAuNom(p, lignes[index].qui));
  const noms = destinataires(lignes, index);
  const ecoutent = presents.filter((p) => !parleurs.includes(p) && noms.some((nom) => repondAuNom(p, nom)));
  if (!parleurs.length || !ecoutent.length) return [];
  const tourner = (groupe, vers) =>
    groupe
      .filter((p) => Math.hypot(vers.x - p.x, vers.z - p.z) > 0.05)
      .map((personnage) => ({ personnage, direction: versDirection(vers.x - personnage.x, vers.z - personnage.z) }));
  return [...tourner(parleurs, milieu(ecoutent)), ...tourner(ecoutent, milieu(parleurs))];
}
