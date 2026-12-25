/**
 * « Qui joue qui ? » à 2 : le même panneau partout (salon, menu, avant un combat) et chez les deux joueurs.
 * Une ligne par personnage, un bouton par joueur. Un clic ne change que ce personnage, jamais les autres.
 */
import { el } from './exploration.js';

export const nomJoueur = (n) => `Joueur ${n}`;

/**
 * @param {object} o
 * @param {{ id, nom, couleur, portrait?, joueur: 1|2, dirige: 1|2|null }[]} o.heros  dirige : le joueur qui se promène avec lui
 * @param {1|2} o.moi
 * @param {(id, joueur: 1|2) => void} o.attribuer
 * @param {boolean} [o.actif]
 */
export function panneauJoueurs({ heros, moi, attribuer, actif = true }) {
  const panneau = el('div', 'panneau-joueurs');
  const tetes = el('div', 'joueurs-tetes');
  tetes.append(el('b', `joueur-badge joueur-${moi}`, `Tu es le ${nomJoueur(moi)}`), el('span', `joueur-badge joueur-${3 - moi}`, `Ton ami est le ${nomJoueur(3 - moi)}`));
  panneau.append(tetes);
  for (const h of heros) {
    const ligne = el('div', 'ligne-objet joueurs-ligne');
    const portrait = el('div', 'fiche-portrait');
    if (h.couleur) portrait.style.setProperty('--couleur', h.couleur);
    if (h.portrait) portrait.style.backgroundImage = `url(${h.portrait})`;
    const nom = el('div', 'fiche-nom', h.nom);
    nom.append(el('small', '', h.dirige ? `🚶 ${nomJoueur(h.dirige)} se promène avec` : `Suit le ${nomJoueur(h.joueur)}`));
    ligne.append(portrait, nom);
    for (const n of [1, 2]) {
      const pris = h.joueur === n;
      const b = el('button', `joueur-bouton joueur-${n}${pris ? ' choisi' : ''}`, `${pris ? '✓ ' : ''}${nomJoueur(n)}`);
      b.setAttribute('aria-pressed', String(pris));
      b.disabled = !actif;
      // Déjà à lui : le clic lui fait diriger ce personnage en promenade.
      b.addEventListener('click', () => (h.joueur !== n || h.dirige !== n) && attribuer(h.id, n));
      ligne.append(b);
    }
    panneau.append(ligne);
  }
  const nombre = (n) => heros.filter((h) => h.joueur === n).length;
  const vide = [1, 2].find((n) => !nombre(n));
  let note = 'C\'est appliqué tout de suite, chez vous deux.';
  if (vide && heros.length > 1) note = `${nomJoueur(vide)} n'a aucun personnage : il regardera les combats.`;
  else if (nombre(moi) > 1) note = 'Tu en as plusieurs : reclique sur celui avec lequel tu veux te promener.';
  panneau.append(el('p', 'joueurs-note', note));
  return panneau;
}
