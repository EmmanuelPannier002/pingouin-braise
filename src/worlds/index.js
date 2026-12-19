/**
 * Liste des mondes. Chaque monde est un module chargé à la demande, qui exporte :
 *   creerScene(jeu, { retourHub }) → une scène (voir src/engine/jeu.js)
 * Ajouter un monde = ajouter une ligne ici et un portail dans content/hub/hub.json.
 */
export const mondes = {
  fairy: () => import('./fairy/index.js'),
};
