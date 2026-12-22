/**
 * Écran de victoire : une carte par héros (tête, niveau, PV, PM, statistiques, barre d'expérience qui se
 * remplit), la bourse qui augmente, puis une annonce pour chaque personnage qui a gagné un niveau.
 * L'habillage en images est dans habillageInterface.js, les calculs de la barre dans src/progression/bilan.js.
 */
import { etapesXp, etatXp, gainsApres } from '../progression/bilan.js';
import { lineaire } from './animateur.js';
import { pictogramme } from './pictogrammes.js';
import { ELEMENTS, LIBELLES_STATS, ORDRE_STATS } from './libelles.js';

const SEUILS_PV = { moyen: 0.5, critique: 0.25 };

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function tete(b, classe) {
  const cadre = el('div', classe);
  cadre.style.setProperty('--couleur', b.couleur ?? '#8a7a5a');
  if (b.portrait) {
    const img = el('img');
    img.src = b.portrait;
    img.alt = '';
    cadre.append(img);
  } else cadre.append(el('span', '', b.nom.slice(0, 2)));
  return cadre;
}

function jauge(libelle, classe) {
  const conteneur = el('div', `jauge ${classe}`);
  const barre = el('div', 'jauge-barre');
  const interieur = el('div', 'jauge-interieur');
  const rempli = el('div', 'jauge-rempli');
  const valeur = el('span', 'jauge-val');
  interieur.append(rempli);
  barre.append(interieur);
  conteneur.append(el('span', 'jauge-lib', libelle), barre, valeur);
  return {
    el: conteneur,
    regler(n, max) {
      const part = max ? Math.min(1, n / max) : 0;
      rempli.style.width = `${part * 100}%`;
      valeur.textContent = `${n}/${max}`;
      if (classe !== 'pv') return;
      conteneur.classList.toggle('moyen', part < SEUILS_PV.moyen && part >= SEUILS_PV.critique);
      conteneur.classList.toggle('critique', part < SEUILS_PV.critique);
    },
  };
}

/** Une carte. Renvoie { el, dessiner(p) } : p de 0 (avant le combat) à 1 (après). */
function creerCarte(b) {
  const carte = el('div', `victoire-carte${b.esprit ? ' esprit' : ''}`);
  const corps = el('div', 'carte-corps');
  const entete = el('div', 'carte-entete');
  const niveau = el('span', 'carte-niveau');
  entete.append(el('span', 'carte-nom', b.nom), niveau);
  corps.append(entete);

  const pv = b.esprit ? null : jauge('PV', 'pv');
  const pm = b.esprit ? null : jauge('PM', 'pm');
  const cases = {};
  if (!b.esprit) {
    const vie = el('div', 'carte-vie');
    vie.append(pv.el, pm.el);
    const stats = el('div', 'carte-stats');
    for (const cle of ORDRE_STATS) {
      const c = el('div', 'carte-stat');
      const valeur = el('b');
      const gain = el('i');
      c.title = LIBELLES_STATS[cle].nom;
      c.append(el('span', '', LIBELLES_STATS[cle].court), valeur, gain);
      cases[cle] = { valeur, gain };
      stats.append(c);
    }
    corps.append(vie, stats);
  }

  const xp = el('div', 'carte-xp');
  const barre = el('div', 'xp-barre');
  const rempli = el('div', 'xp-rempli');
  const interieur = el('div', 'xp-interieur');
  interieur.append(rempli);
  barre.append(interieur);
  const lignes = el('div', 'xp-lignes');
  const gagne = el('span', 'xp-gagne');
  lignes.append(gagne, el('span', 'xp-reste', b.note ?? (b.restant ? `Encore ${b.restant} XP` : 'Niveau maximum')));
  xp.append(barre, lignes);
  corps.append(xp);

  const ruban = el('div', 'carte-ruban', 'Niveau supérieur !');
  ruban.hidden = true;
  carte.append(tete(b, 'carte-tete'), corps, ruban);

  const etapes = etapesXp(b.avant, b);
  let niveauVu = null;
  return {
    el: carte,
    dessiner(p) {
      const etat = etatXp(etapes, p);
      rempli.style.width = `${etat.part * 100}%`;
      gagne.textContent = `+${Math.round(b.xp * p)} XP`;
      const aVenir = gainsApres(b.montees, etat.niveau);
      if (!b.esprit) {
        const montrer = (j, cle) => {
          const max = b.stats[cle] - (aVenir[cle] ?? 0);
          j.regler(Math.min(max, Math.round(b.avant[cle] + (b[cle] - b.avant[cle]) * p)), max);
        };
        montrer(pv, 'pv');
        montrer(pm, 'pm');
      }
      if (etat.niveau === niveauVu) return;
      niveauVu = etat.niveau;
      niveau.textContent = `Nv ${etat.niveau}`;
      const gagnes = gainsApres(b.montees, b.avant.niveau);
      for (const [cle, c] of Object.entries(cases)) {
        c.valeur.textContent = (b.stats[cle] ?? 0) - (aVenir[cle] ?? 0);
        const plus = (gagnes[cle] ?? 0) - (aVenir[cle] ?? 0);
        c.gain.textContent = plus ? `+${plus}` : '';
      }
      if (etat.niveau > b.avant.niveau) {
        ruban.hidden = false;
        // Relance l'éclat à chaque niveau franchi.
        carte.classList.remove('monte');
        void carte.offsetWidth;
        carte.classList.add('monte');
      }
    },
  };
}

/** L'annonce d'un gain de niveau : statistiques avant et après, et tout ce que ce niveau débloque. */
function creerAnnonce(b) {
  const fond = el('div', 'annonce-niveau');
  const boite = el('div', 'annonce-boite');
  const gains = gainsApres(b.montees, b.avant.niveau);
  const liste = el('div', 'annonce-gains');
  for (const cle of ['pv', 'pm', ...ORDRE_STATS]) {
    if (!gains[cle]) continue;
    const ligne = el('div', 'annonce-gain');
    ligne.append(el('span', '', LIBELLES_STATS[cle].nom), el('span', 'annonce-avant', `${b.stats[cle] - gains[cle]} →`), el('b', '', String(b.stats[cle])), el('i', '', `+${gains[cle]}`));
    liste.append(ligne);
  }
  boite.append(tete(b, 'annonce-tete'), el('div', 'annonce-ruban', `Niveau ${b.niveau} !`), el('p', 'annonce-phrase', `${b.nom} passe au niveau ${b.niveau}`), liste);
  if (b.debloque?.length) {
    const bloc = el('div', 'annonce-debloque');
    for (const d of b.debloque) {
      const ligne = el('div');
      ligne.append(el('b', '', d.titre));
      const element = d.element && pictogramme(d.element, ELEMENTS[d.element]);
      if (element) ligne.append(element);
      if (d.detail) ligne.append(el('span', '', d.detail));
      bloc.append(ligne);
    }
    boite.append(bloc);
  }
  fond.append(boite);
  return fond;
}

/**
 * @param {{ titre, texte?, bilan, monnaie?: { nom, avant, gain, formater }, retour, continuer(), animateur }} o
 *   bilan : [{ id, nom, couleur, portrait, esprit?, xp, niveau, part, restant, note?, stats, pv, pm,
 *     avant: { niveau, part, pv, pm }, montees: [{ niveau, gains }], debloque: [{ titre, element?, detail? }] }]
 *   Un seul bouton : « Passer » pendant l'animation, « Suite » tant qu'il reste une annonce, puis `retour`.
 * @returns {{ el: HTMLElement, demarrer() }} demarrer : une fois l'écran affiché
 */
export function creerEcranVictoire({ titre, texte, bilan, monnaie, retour, continuer, animateur }) {
  const fond = el('div', 'combat-fin victoire');
  const ecran = el('div', 'victoire-ecran');
  const banniere = el('div', 'victoire-banniere');
  banniere.append(el('h2', '', titre));

  const cartes = bilan.map(creerCarte);
  const cartesDe = (esprit) => cartes.filter((_, i) => Boolean(bilan[i].esprit) === esprit).map((c) => c.el);
  const grille = el('div', 'victoire-cartes');
  grille.append(...cartesDe(false));
  const pied = el('div', 'victoire-pied');
  pied.append(...cartesDe(true));
  const compteur = el('b', 'recompense-total');
  if (monnaie) {
    const panneau = el('div', 'victoire-recompense');
    const lignes = el('div', 'recompense-lignes');
    lignes.append(el('span', 'recompense-nom', monnaie.nom), compteur);
    if (monnaie.gain > 0) lignes.append(el('span', 'recompense-gain', `+${monnaie.formater(monnaie.gain)}`));
    panneau.append(el('span', 'recompense-joyau'), lignes);
    pied.append(panneau);
  }
  const bouton = el('button', 'commande victoire-bouton', 'Passer');
  pied.append(bouton);
  ecran.append(banniere, ...(texte ? [el('p', 'victoire-texte', texte)] : []), grille, pied);
  fond.append(ecran);

  const annonces = bilan.filter((b) => b.montees.length);
  let fini = false;
  let ouverte = null;

  function dessiner(p) {
    for (const c of cartes) c.dessiner(p);
    if (monnaie) {
      compteur.textContent = monnaie.formater(Math.round(monnaie.avant + monnaie.gain * p));
      compteur.classList.toggle('monte', monnaie.gain > 0 && p > 0 && p < 1);
    }
  }
  function terminer() {
    if (fini) return;
    fini = true;
    dessiner(1);
    bouton.textContent = annonces.length ? 'Suite' : retour;
  }
  function suite() {
    if (!fini) return terminer();
    const b = annonces.shift();
    if (!b) return continuer();
    ouverte?.remove();
    ouverte = creerAnnonce(b);
    fond.append(ouverte);
    // Le bouton passe dans l'annonce : le même geste (Entrée ou toucher) mène jusqu'au bout.
    if (bouton.parentElement === pied) bouton.before(el('span', 'victoire-place')); // la bourse ne bouge pas
    ouverte.firstChild.append(bouton);
    bouton.textContent = annonces.length ? 'Suite' : retour;
    bouton.focus({ preventScroll: true });
  }
  bouton.addEventListener('click', suite);
  dessiner(0);

  return {
    el: fond,
    async demarrer() {
      bouton.focus({ preventScroll: true });
      await animateur.attendre(0.6);
      const niveaux = Math.max(0, ...bilan.map((b) => b.montees.length));
      await animateur.interpoler(2.2 + niveaux * 0.8, (p) => !fini && dessiner(p), lineaire);
      terminer();
    },
  };
}
