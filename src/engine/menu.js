/**
 * Fenêtres d'interface communes à tous les mondes : le menu (équipe, objets) et la boutique.
 * Elles ne connaissent aucun univers : le monde leur passe ses données et ses règles.
 * Tout se fait à la souris ou au doigt (pensé aussi pour le téléphone) ; Échap ferme.
 */
import { el } from './exploration.js';
import { decrireResistance, LIBELLES_STATS, ORDRE_STATS } from './libelles.js';

function formater(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}

function jauge(libelle, classe, valeur, max) {
  const j = el('div', `jauge ${classe}`);
  const barre = el('div', 'jauge-barre');
  const rempli = el('div', 'jauge-rempli');
  rempli.style.width = `${max ? (100 * valeur) / max : 0}%`;
  const interieur = el('div', 'jauge-interieur');
  interieur.append(rempli);
  barre.append(interieur);
  j.append(el('span', 'jauge-lib', libelle), barre, el('span', 'jauge-val', `${valeur}/${max}`));
  if (classe === 'pv') {
    j.classList.toggle('moyen', valeur / max < 0.5 && valeur / max >= 0.25);
    j.classList.toggle('critique', valeur / max < 0.25);
  }
  return j;
}

/** Barre d'expérience, remplie de 0 à 1. */
function barreXp(part) {
  const barre = el('div', 'xp-barre');
  const interieur = el('div', 'xp-interieur');
  const rempli = el('div', 'xp-rempli');
  rempli.style.width = `${Math.round(part * 100)}%`;
  interieur.append(rempli);
  barre.append(interieur);
  return barre;
}

function portraitHeros(h) {
  const portrait = el('div', 'fiche-portrait');
  if (h.couleur) portrait.style.setProperty('--couleur', h.couleur);
  if (h.portrait) portrait.style.backgroundImage = `url(${h.portrait})`;
  else portrait.textContent = h.nom.slice(0, 1);
  return portrait;
}

/**
 * Fenêtre habillée : le titre sur la bannière et une rangée (onglets, bourse, fermer) qui restent en place,
 * le contenu qui défile, et une note en bas.
 */
function creerFenetre(fermer, classe = '') {
  const fond = el('div', 'menu-fond');
  const boite = el('div', `menu fenetre ${classe}`);
  const corps = el('div', 'fenetre-corps');
  fond.append(boite);
  fond.addEventListener('pointerdown', (e) => e.target === fond && fermer());
  return {
    fond,
    /** Remplace tout le contenu ; `garder` : rester à la même hauteur de défilement. */
    remplir({ titre, onglets = [], joyaux, page, note, garder = true }) {
      const hauteur = garder ? corps.scrollTop : 0;
      const haut = el('div', 'menu-haut');
      const croix = el('button', 'menu-fermer', '✕');
      croix.title = 'Fermer (Échap)';
      croix.addEventListener('click', fermer);
      haut.append(...onglets, el('span', 'menu-joyaux', joyaux), croix);
      corps.replaceChildren(page);
      boite.replaceChildren(el('h2', 'fenetre-titre', titre), haut, corps, el('div', 'menu-note', note));
      corps.scrollTop = hauteur;
    },
  };
}

/**
 * Menu du joueur.
 * @param {object} o
 * @param {() => object[]} o.equipe  [{ id, nom, couleur, portrait?, niveau, niveauMax, xp, xpRestant, part,
 *                                      pv, pvMax, pm, pmMax, stats, techniques: [{ nom, description, niveau, acquise }] }]
 * @param {() => object[]} o.objets  [{ id, nom, description, quantite, effet }]
 * @param {() => number} o.joyaux
 * @param {(idObjet, idHeros) => { ok, texte }} o.utiliserObjet
 * @param {() => object[]} [o.equipement]  onglet « Équipement » : [{ id, nom, emplacements: [{ type, nom, max, libre,
 *                                      portes: [{ id, nom, description }], disponibles: [{ id, nom, description, quantite }] }] }]
 * @param {(idObjet, idHeros) => { ok, texte }} [o.equiper]
 * @param {(idObjet, idHeros) => { ok, texte }} [o.desequiper]
 * @param {object} [o.attribution]  onglet « Attribuer personnages » : { duo, heros() → [{ id, nom, couleur, portrait?,
 *                                      joueur: 'moi'|'ami', dirige: 'moi'|'ami'|null }], attribuer(id, 'moi'|'ami'), diriger(id), info?() }
 * @param {string} [o.monnaie]  nom de la monnaie (« J »…)
 * @param {() => void} fermer
 */
export function creerMenu(o, fermer) {
  const { fond, remplir } = creerFenetre(fermer, 'principal');
  let onglet = 'equipe';
  let affiche = null; // dernier onglet dessiné
  let note = '';
  let choix = null; // emplacement ouvert dans l'onglet Équipement : { heros, type }

  function dessiner() {
    const onglets = [
      ['equipe', 'Équipe'],
      ['objets', 'Objets'],
    ];
    if (o.equipement) onglets.push(['equipement', 'Équipement']);
    if (o.attribution) onglets.push(['attribution', 'Attribuer personnages']);
    const boutons = onglets.map(([cle, nom]) => {
      const b = el('button', `menu-onglet${onglet === cle ? ' actif' : ''}`, nom);
      b.addEventListener('click', () => {
        onglet = cle;
        note = '';
        choix = null;
        dessiner();
      });
      return b;
    });
    const pages = { equipe: pageEquipe, objets: pageObjets, equipement: pageEquipement, attribution: pageAttribution };
    remplir({ titre: 'Menu', onglets: boutons, joyaux: `${formater(o.joyaux())} ${o.monnaie ?? 'J'}`, page: pages[onglet](), note, garder: affiche === onglet });
    affiche = onglet;
  }

  function pageEquipe() {
    const page = el('div');
    for (const h of o.equipe()) {
      const fiche = el('div', 'fiche');
      const infos = el('div');
      const nom = el('div', 'fiche-nom', h.nom);
      nom.append(el('span', '', `Niveau ${h.niveau}${h.niveau >= h.niveauMax ? ' (max)' : ''}`));
      const xp = el(
        'div',
        'fiche-xp',
        h.niveau >= h.niveauMax ? `${formater(h.xp)} XP` : `${formater(h.xp)} XP · encore ${formater(h.xpRestant)} XP pour le niveau ${h.niveau + 1}`,
      );
      const stats = el('div', 'fiche-stats');
      for (const cle of ORDRE_STATS) {
        const ligne = el('div');
        ligne.title = LIBELLES_STATS[cle].aide;
        ligne.append(el('span', '', LIBELLES_STATS[cle].nom), el('b', '', String(h.stats[cle] ?? 0)));
        stats.append(ligne);
      }
      const resistances = Object.entries(h.resistances ?? {});
      if (resistances.length) {
        const r = el('div', 'fiche-xp', `Résistances : ${resistances.map(([e, v]) => decrireResistance(e, v)).join(' · ')}`);
        r.title = 'Négative : faiblesse. 100 : immunisé. Au-delà de 100 : l\'élément le soigne.';
        stats.append(r);
        r.style.gridColumn = '1 / -1';
      }
      const techniques = el('ul', 'fiche-techniques');
      for (const t of h.techniques) {
        const li = el('li', t.acquise ? '' : 'bientot', t.acquise ? t.nom : `${t.nom} (niveau ${t.niveau})`);
        li.title = t.description ?? '';
        techniques.append(li);
      }
      infos.append(nom, xp, barreXp(h.part), jauge('PV', 'pv', h.pv, h.pvMax), jauge('PM', 'pm', h.pm, h.pmMax), stats, techniques);
      for (const s of h.esprits ?? []) infos.append(ficheEsprit(s));
      fiche.append(portraitHeros(h), infos);
      page.append(fiche);
    }
    return page;
  }

  /** Un esprit invoqué par ce héros : niveau, expérience, statistiques, techniques à venir. */
  function ficheEsprit(s) {
    const bloc = el('div', 'fiche-esprit');
    const nom = el('div', 'fiche-nom', s.nom);
    nom.append(el('span', '', `Niveau ${s.niveau}${s.niveau >= s.niveauMax ? ' (max)' : ''}`));
    const suite = s.bloque ? `Attend le niveau ${s.niveau + 1} de ${s.attend}` : `Encore ${formater(s.restant)} XP pour le niveau ${s.niveau + 1}`;
    const stats = ['pv', 'pm', ...ORDRE_STATS].map((cle) => `${LIBELLES_STATS[cle].court} ${s.stats[cle]}`).join(' · ');
    bloc.append(nom, ...(s.niveau >= s.niveauMax ? [] : [el('div', 'fiche-xp', suite)]), barreXp(s.part), el('div', 'fiche-xp', stats));
    if (s.techniques.length) {
      const liste = el('ul', 'fiche-techniques');
      for (const t of s.techniques) {
        const li = el('li', t.acquise ? '' : 'bientot', t.acquise ? t.nom : `${t.nom} (niveau ${t.niveau})`);
        li.title = t.description ?? '';
        liste.append(li);
      }
      bloc.append(liste);
    }
    return bloc;
  }

  function pageObjets() {
    const page = el('div', 'liste-objets');
    const objets = o.objets().filter((x) => x.quantite > 0);
    if (!objets.length) page.append(el('p', '', 'Le sac est vide.'));
    const equipe = o.equipe();
    for (const objet of objets) {
      const ligne = el('div', 'ligne-objet');
      const nom = el('div', '', objet.nom);
      nom.append(el('small', '', objet.description));
      const cibles = el('div', 'menu-cibles');
      for (const h of equipe) {
        const b = el('button', 'menu-action', h.nom);
        const plein = (!objet.effet.pv || h.pv >= h.pvMax) && (!objet.effet.pm || h.pm >= h.pmMax);
        b.disabled = plein;
        b.title = plein ? `${h.nom} n'en a pas besoin` : `Utiliser sur ${h.nom}`;
        b.addEventListener('click', () => {
          note = o.utiliserObjet(objet.id, h.id).texte;
          dessiner();
        });
        cibles.append(b);
      }
      ligne.append(nom, el('span', 'qte', `× ${objet.quantite}`), cibles);
      page.append(ligne);
    }
    return page;
  }

  /** Qui joue qui ? Chaque clic est appliqué tout de suite, chez les deux joueurs. */
  function pageAttribution() {
    const a = o.attribution;
    const page = el('div', 'liste-objets');
    page.append(
      el(
        'p',
        'attribution-aide',
        a.duo
          ? "Choisis qui joue chaque personnage en combat, et avec lequel tu te promènes. Chacun garde toujours au moins un personnage : si besoin, vous échangez."
          : 'Choisis le personnage avec lequel tu te promènes. En combat, tu joues toute l\'équipe.',
      ),
    );
    for (const h of a.heros()) {
      const ligne = el('div', 'ligne-objet attribution-ligne');
      const nom = el('div', 'fiche-nom', h.nom);
      if (h.dirige === 'ami') nom.append(el('small', '', 'Ton ami se promène avec'));
      const boutons = el('div', 'menu-cibles');
      if (a.duo) {
        for (const [qui, texte] of [['moi', 'Moi'], ['ami', 'Mon ami']]) {
          const b = el('button', `menu-action attribution-choix${h.joueur === qui ? ' choisi' : ''}`, texte);
          b.setAttribute('aria-pressed', String(h.joueur === qui));
          b.addEventListener('click', () => h.joueur !== qui && a.attribuer(h.id, qui));
          boutons.append(b);
        }
      }
      const marcher = el('button', `menu-action attribution-choix${h.dirige === 'moi' ? ' choisi' : ''}`, h.dirige === 'moi' ? '🚶 Avec toi' : '🚶 Diriger');
      marcher.disabled = h.joueur !== 'moi';
      marcher.title = `Se promener avec ${h.nom}`;
      marcher.addEventListener('click', () => h.dirige !== 'moi' && a.diriger(h.id));
      boutons.append(marcher);
      ligne.append(portraitHeros(h), nom, boutons);
      page.append(ligne);
    }
    const info = a.info?.();
    if (info) page.append(el('p', 'attribution-aide', info));
    return page;
  }

  function pageEquipement() {
    const page = el('div', 'liste-objets');
    for (const h of o.equipement()) {
      page.append(el('h3', 'equip-heros', h.nom));
      for (const place of h.emplacements) {
        const ligne = el('div', 'ligne-objet equip-ligne');
        ligne.append(el('div', 'equip-type', `${place.nom} (${place.portes.length}/${place.max})`));
        const portes = el('div', 'menu-cibles');
        for (const objet of place.portes) {
          const b = el('button', 'menu-action equip-porte', `${objet.nom} ✕`);
          b.title = `${objet.description}\nCliquer pour retirer.`;
          b.addEventListener('click', () => {
            note = o.desequiper(objet.id, h.id).texte;
            dessiner();
          });
          portes.append(b);
        }
        const ouvert = choix?.heros === h.id && choix?.type === place.type;
        if (place.libre) {
          const plus = el('button', 'menu-action', ouvert ? 'Annuler' : '+ Équiper');
          plus.disabled = place.disponibles.length === 0;
          plus.title = plus.disabled ? 'Rien à équiper dans le sac' : 'Choisir dans le sac';
          plus.addEventListener('click', () => {
            choix = ouvert ? null : { heros: h.id, type: place.type };
            dessiner();
          });
          portes.append(plus);
        }
        ligne.append(portes);
        page.append(ligne);
        if (ouvert) {
          for (const objet of place.disponibles) {
            const l = el('div', 'ligne-objet equip-choix');
            const nom = el('div', '', objet.nom);
            nom.append(el('small', '', objet.description));
            const b = el('button', 'menu-action', 'Équiper');
            b.addEventListener('click', () => {
              note = o.equiper(objet.id, h.id).texte;
              choix = null;
              dessiner();
            });
            l.append(nom, el('span', 'qte', `× ${objet.quantite}`), b);
            page.append(l);
          }
        }
      }
    }
    return page;
  }

  dessiner();
  // Jeu à 2 : l'autre joueur a changé la partie (joyaux, sac…) pendant que la fenêtre est ouverte.
  fond.rafraichir = dessiner;
  return fond;
}

/**
 * Boutique.
 * @param {object} o
 * @param {string} o.titre
 * @param {string} [o.accueil]
 * @param {() => object[]} o.articles  [{ id, nom, description, prix, possede, unique? }] (unique : ne s'achète qu'une fois)
 * @param {() => number} o.joyaux
 * @param {(id) => { ok, texte }} o.acheter
 * @param {string} [o.monnaie]
 * @param {() => void} fermer
 */
export function creerBoutique(o, fermer) {
  const { fond, remplir } = creerFenetre(fermer);
  let note = o.accueil ?? '';

  function dessiner() {
    const liste = el('div', 'liste-objets');
    for (const a of o.articles()) {
      const ligne = el('div', 'ligne-objet');
      const nom = el('div', '', a.nom);
      nom.append(el('small', '', a.unique ? a.description : `${a.description} (dans le sac : ${a.possede})`));
      const deja = a.unique && a.possede > 0;
      const b = el('button', 'menu-action', deja ? 'Déjà à toi' : 'Acheter');
      b.disabled = deja || a.prix > o.joyaux();
      b.addEventListener('click', () => {
        note = o.acheter(a.id).texte;
        dessiner();
      });
      ligne.append(nom, el('span', 'qte', `${formater(a.prix)} ${o.monnaie ?? 'J'}`), b);
      liste.append(ligne);
    }
    remplir({ titre: o.titre, joyaux: `${formater(o.joyaux())} ${o.monnaie ?? 'J'}`, page: liste, note });
  }

  dessiner();
  // Jeu à 2 : l'autre joueur a changé la partie (joyaux, sac…) pendant que la fenêtre est ouverte.
  fond.rafraichir = dessiner;
  return fond;
}
