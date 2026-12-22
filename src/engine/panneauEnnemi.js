/**
 * Le panneau d'un ennemi en combat : on touche (ou clique) l'ennemi pour l'ouvrir. Tant qu'il n'a pas été analysé,
 * il ne montre que sa barre de vie ; ensuite, ses PV, ses PM, ses faiblesses et ses résistances.
 */
import { resistance } from '../combat/index.js';
import { creerIcone } from './icones.js';
import { ELEMENTS } from './libelles.js';

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Ce que l'ennemi craint et ce à quoi il résiste en ce moment : { faiblesses, resistances }, listes de { element, valeur }. */
export function affinites(u) {
  const liste = Object.keys(ELEMENTS).map((element) => ({ element, valeur: resistance(u, element) }));
  return { faiblesses: liste.filter((x) => x.valeur < 0), resistances: liste.filter((x) => x.valeur > 0) };
}

/** Ce que cette résistance change, en clair. */
export function texteAffinite({ valeur }) {
  if (valeur < 0) return `+${-valeur}\u00a0% de dégâts`;
  if (valeur > 100) return 'le soigne';
  return valeur === 100 ? 'aucun dégât' : `−${valeur}\u00a0% de dégâts`;
}

function jauge(libelle, classe, valeur, max, chiffres) {
  const ligne = el('div', `jauge ${classe}`);
  const barre = el('div', 'jauge-barre');
  const interieur = el('div', 'jauge-interieur');
  const rempli = el('div', 'jauge-rempli');
  rempli.style.width = `${max ? (valeur / max) * 100 : 0}%`;
  interieur.append(rempli);
  barre.append(interieur);
  ligne.append(el('span', 'jauge-lib', libelle), barre, el('span', 'jauge-val', chiffres));
  return ligne;
}

function section(titre, liste, genre) {
  const bloc = el('div', 'panneau-section');
  bloc.append(el('b', '', titre));
  if (!liste.length) bloc.append(el('div', 'panneau-rien', 'Aucune'));
  for (const x of liste) {
    const ligne = el('div', 'panneau-affinite');
    const nom = ELEMENTS[x.element];
    const icone = creerIcone({ icone: `${genre === 'malus' ? 'faible' : 'resiste'}_${x.element}`, genre, nom, aide: texteAffinite(x) });
    ligne.append(icone, el('span', '', nom), el('span', 'panneau-effet', texteAffinite(x)));
    bloc.append(ligne);
  }
  return bloc;
}

/** @returns {{ el: HTMLElement, id: string|null, ouvrir(u), rafraichir(u), fermer() }} */
export function creerPanneauEnnemi() {
  const boite = el('div', 'panneau-ennemi');
  boite.hidden = true;
  let cle = null;

  const panneau = {
    el: boite,
    id: null,
    ouvrir(u) {
      panneau.id = u.id;
      cle = null;
      panneau.rafraichir(u);
      boite.hidden = false;
    },
    /** Redessine le panneau seulement si quelque chose a changé (sinon la bulle d'une icône se fermerait). */
    rafraichir(u) {
      if (u.id !== panneau.id) return;
      if (u.pv <= 0) return panneau.fermer();
      const { faiblesses, resistances } = affinites(u);
      const nouvelle = JSON.stringify([u.analyse, u.pv, u.pm, faiblesses, resistances]);
      if (nouvelle === cle) return;
      cle = nouvelle;
      const tete = el('div', 'panneau-tete');
      const croix = el('button', 'menu-fermer', '✕');
      croix.setAttribute('aria-label', 'Fermer');
      croix.addEventListener('click', panneau.fermer);
      tete.append(el('b', 'panneau-nom', u.nom), croix);
      boite.replaceChildren(tete, jauge('PV', 'pv', u.pv, u.pvMax, u.analyse ? `${u.pv}/${u.pvMax}` : '???'));
      if (!u.analyse) {
        boite.append(jauge('PM', 'pm', 0, 1, '???'), el('p', 'panneau-inconnu', 'Pas encore analysé : faiblesses et résistances inconnues.'));
        return;
      }
      boite.append(jauge('PM', 'pm', u.pm, u.pmMax, u.pmMax ? `${u.pm}/${u.pmMax}` : 'aucun'), section('Faiblesses', faiblesses, 'malus'), section('Résistances', resistances, 'bonus'));
    },
    fermer() {
      panneau.id = null;
      boite.hidden = true;
    },
  };
  return panneau;
}
