/** Noms des statistiques affichés dans l'interface (menu, gains de niveau). */
export const LIBELLES_STATS = {
  pv: { court: 'PV', nom: 'Points de vie', aide: 'Quand ils tombent à 0, le personnage est K.O.' },
  pm: { court: 'PM', nom: 'Points de magie', aide: 'Dépensés pour les techniques.' },
  force: { court: 'For', nom: 'Force', aide: 'Puissance des attaques physiques.' },
  defense: { court: 'Déf', nom: 'Défense', aide: 'Réduit les dégâts physiques reçus.' },
  magie: { court: 'Mag', nom: 'Magie', aide: 'Puissance des attaques magiques et des soins.' },
  esprit: { court: 'Esp', nom: 'Esprit', aide: 'Réduit les dégâts magiques reçus.' },
  resistance: { court: 'Rés', nom: 'Résistance', aide: 'Aide à résister aux altérations (lenteur…).' },
  precision: { court: 'Pré', nom: 'Précision', aide: 'Aide à réussir les altérations sur l\'ennemi.' },
  chance: { court: 'Cha', nom: 'Chance', aide: 'Augmente les coups critiques et l\'esquive.' },
  vitesse: { court: 'Vit', nom: 'Vitesse', aide: 'Fait jouer plus souvent (frise des tours) et aide à esquiver.' },
};

export const ORDRE_STATS = ['force', 'defense', 'magie', 'esprit', 'resistance', 'precision', 'chance', 'vitesse'];

/** Noms des éléments. */
export const ELEMENTS = { feu: 'Feu', glace: 'Glace', vent: 'Vent', ombre: 'Ombre', foudre: 'Foudre', eau: 'Eau', terre: 'Terre' };

/** « Feu 150 (absorbe) », « Glace -50 (faiblesse) »… */
export function decrireResistance(element, valeur) {
  const nom = ELEMENTS[element] ?? element;
  const effet = valeur > 100 ? 'le soigne' : valeur >= 100 ? 'immunisé' : valeur < 0 ? 'faiblesse' : 'résiste';
  return `${nom} ${valeur} (${effet})`;
}
