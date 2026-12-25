/**
 * Fenêtres d'interface communes à tous les mondes : le menu (équipe, objets) et la boutique.
 * Elles ne connaissent aucun univers : le monde leur passe ses données et ses règles.
 * Tout se fait à la souris ou au doigt (pensé aussi pour le téléphone) ; Échap ferme.
 */
import { el } from './exploration.js';
import { pictogramme } from './pictogrammes.js';
import { ELEMENTS, LIBELLES_STATS, ORDRE_STATS } from './libelles.js';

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

const DUREE_SOIN = 1100; // la jauge monte (ms)
const PAUSE_SOIN = 450; // un double clic ne doit pas consommer deux objets (ms)

/**
 * La jauge d'un héros qu'on peut soigner. `apport` : ce que l'objet rendra (partie claire au bout de la jauge).
 * `soin` : { avant, ecoule } juste après l'usage, la jauge monte depuis `avant`. Si la fenêtre est redessinée
 * pendant ce temps (jeu à 2), l'animation reprend où elle en était.
 */
function jaugeSoin(libelle, classe, valeur, max, apport, soin) {
  const j = jauge(libelle, classe, valeur, max);
  const rempli = j.querySelector('.jauge-rempli');
  const part = (n) => `${max ? (100 * n) / max : 0}%`;
  if (apport > 0) {
    const promis = el('div', 'jauge-promis');
    promis.style.width = part(valeur + apport);
    rempli.before(promis);
  }
  if (soin && valeur > soin.avant) {
    rempli.animate([{ width: part(soin.avant) }, { width: part(valeur) }], { duration: DUREE_SOIN, delay: -soin.ecoule, easing: 'ease-out', fill: 'backwards' });
    const gain = el('b', `soin-gain ${classe}`, `+${valeur - soin.avant} ${libelle}`);
    gain.style.animationDelay = `${-soin.ecoule}ms`;
    j.append(gain);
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

/** Résistances : l'icône de chaque élément et son pourcentage (en rouge : une faiblesse). Null s'il n'y en a pas. */
function ligneResistances(resistances = {}) {
  const liste = Object.entries(resistances);
  if (!liste.length) return null;
  const ligne = el('div', 'resistances');
  for (const [element, valeur] of liste) {
    const nom = ELEMENTS[element] ?? element;
    const r = el('span', valeur < 0 ? 'resistance faible' : 'resistance');
    r.title = `${nom} : ${valeur < 0 ? 'faiblesse' : 'résistance'}`;
    r.append(pictogramme(element, nom) ?? nom, `${valeur} %`);
    ligne.append(r);
  }
  return ligne;
}

/** « Niveau 3 : Souffle de feu » : ce qui sera appris au prochain palier. */
function ligneProchaines(prochaines = []) {
  const ligne = el('div', 'prochaine');
  if (!prochaines.length) ligne.append('Toutes les compétences sont apprises');
  else {
    ligne.append(el('span', '', 'Prochaine compétence'));
    for (const p of prochaines) ligne.append(el('b', '', `Niveau ${p.niveau} : ${p.nom}`));
  }
  return ligne;
}

/** Une compétence : nom, élément, coût, description ; grisée tant qu'elle n'est pas apprise. */
function carteTechnique(t) {
  const carte = el('div', `technique${t.acquise ? '' : ' bientot'}`);
  const tete = el('div', 'technique-tete');
  const element = t.element && pictogramme(t.element, ELEMENTS[t.element]);
  tete.append(...(element ? [element] : []), el('b', '', t.nom), el('span', '', t.acquise ? (t.coutTotal ? 'Tous ses PM' : t.cout ? `${t.cout} PM` : 'Gratuit') : `Niveau ${t.niveau}`));
  carte.append(tete, el('p', '', t.description ?? ''));
  return carte;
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
 *                                      resistances: { feu: 150 }, prochaines: [{ niveau, nom }], esprits?,
 *                                      pv, pvMax, pm, pmMax, stats, techniques: [{ nom, description, cout, element?, niveau, acquise }] }]
 * @param {() => object[]} o.objets  [{ id, nom, description, quantite, effet }]
 * @param {() => number} o.joyaux
 * @param {(idObjet, idHeros) => { ok, texte }} o.utiliserObjet
 * @param {() => object[]} [o.equipement]  onglet « Équipement » : [{ id, nom, couleur, portrait?, silhouette?: { url, largeur, hauteur }, niveau, stats, bonus, resistances, degatsMagiques?: { feu: 30 }, emplacements: [{ type, nom, max,
 *                                      portes: [{ id, nom, description }], disponibles: [{ id, nom, description, quantite }] }] }]
 * @param {(idObjet, idHeros) => { ok, texte }} [o.equiper]
 * @param {(idObjet, idHeros) => { ok, texte }} [o.desequiper]
 * @param {object} [o.attribution]  onglet « Attribuer personnages » : { duo, heros() → [{ id, nom, couleur, portrait?,
 *                                      joueur: 'moi'|'ami', dirige: 'moi'|'ami'|null }], attribuer(id, 'moi'|'ami'), info?() }
 * @param {string} [o.monnaie]  nom de la monnaie (« J »…)
 * @param {() => void} fermer
 */
export function creerMenu(o, fermer) {
  const { fond, remplir } = creerFenetre(fermer, 'principal');
  let onglet = 'equipe';
  let affiche = null; // dernier onglet dessiné
  let note = '';
  let choix = null; // emplacement ouvert dans l'onglet Équipement : { heros, type, i }
  let objetChoisi = null; // onglet Objets : celui qu'on va donner (on choisit alors le personnage)
  let soin = null; // dernier objet donné : { heros, pv, pm (avant), debut }
  let heros = null; // personnage montré dans les onglets Compétences et Équipement

  function dessiner() {
    const onglets = [
      ['equipe', 'Équipe'],
      ['competences', 'Compétences'],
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
        objetChoisi = null;
        dessiner();
      });
      return b;
    });
    const pages = { equipe: pageEquipe, competences: pageCompetences, objets: pageObjets, equipement: pageEquipement, attribution: pageAttribution };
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
      const resistances = ligneResistances(h.resistances);
      infos.append(nom, xp, barreXp(h.part), jauge('PV', 'pv', h.pv, h.pvMax), jauge('PM', 'pm', h.pm, h.pmMax), stats, ...(resistances ? [resistances] : []), ligneProchaines(h.prochaines));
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
    if (s.prochaines.length) bloc.append(ligneProchaines(s.prochaines));
    return bloc;
  }

  /** Les têtes de l'équipe, pour choisir le personnage montré. Renvoie { barre, choisi }. */
  function choisirHeros(liste) {
    const choisi = liste.find((h) => h.id === heros) ?? liste[0];
    const barre = el('div', 'choix-heros');
    for (const h of liste) {
      const b = el('button', `choix-tete${h === choisi ? ' actif' : ''}`);
      b.setAttribute('aria-pressed', String(h === choisi));
      b.append(portraitHeros(h), el('span', '', h.nom));
      b.addEventListener('click', () => {
        heros = h.id;
        choix = null;
        note = '';
        dessiner();
      });
      barre.append(b);
    }
    return { barre, choisi };
  }

  /** Les compétences du personnage choisi (et de ses esprits), apprises et à venir. */
  function pageCompetences() {
    const page = el('div');
    const { barre, choisi: h } = choisirHeros(o.equipe());
    page.append(barre);
    const groupe = (titre, niveau, techniques) => {
      const t = el('h3', 'groupe-titre', titre);
      t.append(el('span', '', `Niveau ${niveau}`));
      const grille = el('div', 'techniques');
      grille.append(...techniques.map(carteTechnique));
      page.append(t, grille);
    };
    groupe(h.nom, h.niveau, h.techniques);
    for (const s of h.esprits ?? []) if (s.techniques.length) groupe(s.nom, s.niveau, s.techniques);
    return page;
  }

  /** Le sac ; toucher un objet ouvre le choix du personnage. */
  function pageObjets() {
    if (objetChoisi) return pageDonner();
    const page = el('div', 'liste-objets');
    const objets = o.objets().filter((x) => x.quantite > 0);
    if (!objets.length) page.append(el('p', '', 'Le sac est vide.'));
    for (const objet of objets) {
      const ligne = el('button', 'ligne-objet objet-choix');
      const nom = el('span', '', objet.nom);
      nom.append(el('small', '', objet.description));
      ligne.append(nom, el('span', 'qte', `× ${objet.quantite}`), el('span', 'objet-utiliser', 'Utiliser'));
      ligne.addEventListener('click', () => {
        objetChoisi = objet.id;
        soin = null;
        note = '';
        dessiner();
      });
      page.append(ligne);
    }
    return page;
  }

  /** À qui donner l'objet choisi ? Un cadre par personnage, avec ses PV et ses PM ; on reste ici pour en donner d'autres. */
  function pageDonner() {
    const objet = o.objets().find((x) => x.id === objetChoisi);
    const page = el('div', 'donner');
    const tete = el('div', 'donner-tete');
    const retour = el('button', 'menu-action', '← Retour au sac');
    retour.addEventListener('click', () => {
      objetChoisi = null;
      note = '';
      dessiner();
    });
    const nom = el('div', 'donner-objet', objet.nom);
    nom.append(el('span', 'qte', `× ${objet.quantite}`), el('small', '', objet.description));
    tete.append(retour, nom);
    page.append(tete, el('p', 'donner-question', objet.quantite ? 'À qui donner cet objet ?' : "Il n'y en a plus dans le sac."));

    const grille = el('div', 'donner-heros');
    const ecoule = soin ? performance.now() - soin.debut : Infinity;
    for (const h of o.equipe()) {
      const apport = (cle) => (objet.quantite ? Math.max(0, Math.min(objet.effet[cle] ?? 0, h[`${cle}Max`] - h[cle])) : 0);
      const pv = apport('pv');
      const pm = apport('pm');
      const utile = pv > 0 || pm > 0;
      const recu = soin?.heros === h.id && ecoule < DUREE_SOIN;
      const avant = (cle) => (recu ? { avant: soin[cle], ecoule } : null);
      const carte = el('button', `donner-carte${recu ? ' soigne' : ''}`);
      carte.dataset.heros = h.id;
      if (recu) carte.style.setProperty('--ecoule', `${-ecoule}ms`);
      carte.disabled = !utile;
      const titre = el('div', 'fiche-nom', h.nom);
      titre.append(el('span', '', `Niveau ${h.niveau}`));
      const infos = el('div', 'donner-infos');
      const rendu = [pv && `${pv} PV`, pm && `${pm} PM`].filter(Boolean).join(' et ');
      infos.append(
        titre,
        jaugeSoin('PV', 'pv', h.pv, h.pvMax, pv, avant('pv')),
        jaugeSoin('PM', 'pm', h.pm, h.pmMax, pm, avant('pm')),
        el('small', 'donner-effet', utile ? `Lui rendra ${rendu}` : objet.quantite ? "N'en a pas besoin" : ''),
      );
      carte.append(portraitHeros(h), infos);
      carte.addEventListener('click', () => {
        if (soin && performance.now() - soin.debut < PAUSE_SOIN) return;
        const r = o.utiliserObjet(objet.id, h.id);
        note = r.texte;
        soin = r.ok ? { heros: h.id, pv: h.pv, pm: h.pm, debut: performance.now() } : null;
        dessiner();
        document.querySelector(`.donner-carte[data-heros="${h.id}"]`)?.focus({ preventScroll: true });
      });
      grille.append(carte);
    }
    page.append(grille);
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
          ? "Clique sur « Moi » pour jouer un personnage tout de suite, sur « Mon ami » pour le lui donner. Chacun garde toujours au moins un personnage : si besoin, vous échangez."
          : 'Choisis le personnage avec lequel tu te promènes. En combat, tu joues toute l\'équipe.',
      ),
    );
    for (const h of a.heros()) {
      const ligne = el('div', 'ligne-objet attribution-ligne');
      const nom = el('div', 'fiche-nom', h.nom);
      if (a.duo && h.dirige) nom.append(el('small', '', h.dirige === 'moi' ? '🚶 Tu te promènes avec' : '🚶 Ton ami se promène avec'));
      const boutons = el('div', 'menu-cibles');
      if (a.duo) {
        for (const [qui, texte] of [['moi', 'Moi'], ['ami', 'Mon ami']]) {
          const b = el('button', `menu-action attribution-choix${h.joueur === qui ? ' choisi' : ''}`, texte);
          b.setAttribute('aria-pressed', String(h.joueur === qui));
          // Déjà à lui mais il se promène avec un autre : le clic le lui fait diriger.
          b.addEventListener('click', () => h.dirige !== qui && a.attribuer(h.id, qui));
          boutons.append(b);
        }
        ligne.append(portraitHeros(h), nom, boutons);
        page.append(ligne);
        continue;
      }
      const marcher = el('button', `menu-action attribution-choix${h.dirige === 'moi' ? ' choisi' : ''}`, h.dirige === 'moi' ? '🚶 Avec toi' : '🚶 Diriger');
      marcher.title = `Se promener avec ${h.nom}`;
      marcher.addEventListener('click', () => h.dirige !== 'moi' && a.attribuer(h.id, 'moi'));
      boutons.append(marcher);
      ligne.append(portraitHeros(h), nom, boutons);
      page.append(ligne);
    }
    const info = a.info?.();
    if (info) page.append(el('p', 'attribution-aide', info));
    return page;
  }

  /**
   * La page d'équipement du personnage choisi : lui au centre, un carré par emplacement autour (vide, ou avec
   * ce qu'il porte), ses statistiques à côté. Toucher un carré ouvre une petite fenêtre à côté : ce qu'on peut y mettre.
   */
  function pageEquipement() {
    const page = el('div');
    const { barre, choisi: h } = choisirHeros(o.equipement());
    const cases = h.emplacements.flatMap((place) => Array.from({ length: place.max }, (_, i) => ({ place, i, objet: place.portes[i] })));
    // Trois pins à gauche ; tout le reste à droite.
    const gauche = cases.filter((c) => c.place.type === 'pin').slice(0, 3);
    const colonne = (liste) => {
      const c = el('div', `equip-colonne${liste.length > 3 ? ' double' : ''}`);
      c.append(...liste.map((x) => carre(h, x)));
      return c;
    };
    const scene = el('div', 'equip-scene');
    const corps = el('div', 'equip-corps');
    if (h.silhouette) {
      const img = el('img');
      Object.assign(img, { src: h.silhouette.url, alt: h.nom, width: h.silhouette.largeur * 4, height: h.silhouette.hauteur * 4 });
      corps.append(img);
    }
    const nom = el('div', 'fiche-nom', h.nom);
    nom.append(el('span', '', `Niveau ${h.niveau}`));
    corps.append(nom);
    scene.append(colonne(gauche), corps, colonne(cases.filter((c) => !gauche.includes(c))));

    const bilan = el('div', 'equip-bilan');
    const stats = el('div', 'equip-stats');
    for (const cle of ['pv', 'pm', ...ORDRE_STATS]) {
      const n = h.bonus[cle] ?? 0;
      const ligne = el('div');
      ligne.title = LIBELLES_STATS[cle].aide;
      ligne.append(el('span', '', LIBELLES_STATS[cle].nom), el('i', n < 0 ? 'moins' : '', n ? `${n > 0 ? '+' : ''}${n}` : ''), el('b', '', String(h.stats[cle] ?? 0)));
      stats.append(ligne);
    }
    const resistances = ligneResistances(h.resistances);
    bilan.append(stats, ...(resistances ? [resistances] : []));
    for (const [element, n] of Object.entries(h.degatsMagiques ?? {})) {
      const ligne = el('div', 'resistances');
      ligne.append(pictogramme(element, ELEMENTS[element]) ?? '', `Dégâts magiques +${n} %`);
      bilan.append(ligne);
    }

    const colonnes = el('div', 'equip-page');
    const ouverte = cases.find((c) => choix?.heros === h.id && choix.type === c.place.type && choix.i === c.i);
    colonnes.append(scene, ...(ouverte ? [fenetreCarre(h, ouverte)] : []), bilan);
    page.append(barre, colonnes, el('p', 'equip-aide', 'Touche un carré pour choisir son équipement.'));
    return page;
  }

  /** Un carré d'emplacement, avec le nom de ce qu'il contient en dessous. */
  function carre(h, { place, i, objet }) {
    const ouvert = choix?.heros === h.id && choix.type === place.type && choix.i === i;
    const b = el('button', `equip-carre${objet ? ' plein' : ''}${ouvert ? ' ouvert' : ''}`);
    b.title = objet ? `${objet.nom} : ${objet.description}` : `${place.nom} : emplacement libre`;
    const cadre = el('span', 'equip-cadre');
    const image = pictogramme(place.type);
    if (image) cadre.append(image);
    b.append(cadre, el('span', 'equip-nom', objet?.nom ?? place.nom));
    b.addEventListener('click', () => {
      choix = ouvert ? null : { heros: h.id, type: place.type, i };
      note = '';
      dessiner();
      // Sur téléphone, la petite fenêtre est sous le personnage : on la fait venir à l'écran.
      document.querySelector('.equip-fenetre')?.scrollIntoView({ block: 'nearest' });
    });
    return b;
  }

  /** La petite fenêtre du carré touché : ce qu'il contient (à retirer), et ce que le sac propose pour lui. */
  function fenetreCarre(h, { place, objet }) {
    const fenetreChoix = el('div', 'equip-fenetre');
    const fermerChoix = () => {
      choix = null;
      dessiner();
    };
    const tete = el('div', 'equip-fenetre-tete');
    const image = pictogramme(place.type);
    const croix = el('button', 'menu-action', '✕');
    croix.title = 'Fermer';
    croix.addEventListener('click', fermerChoix);
    tete.append(...(image ? [image] : []), el('b', '', place.nom), croix);
    const liste = el('div', 'equip-liste');
    const ligne = (x, quantite, bouton, faire) => {
      const b = el('button', 'equip-choix');
      const nom = el('span', 'equip-choix-nom', x.nom);
      if (quantite) nom.append(el('i', '', quantite));
      b.append(nom, el('small', '', x.description), el('span', 'equip-choix-action', bouton));
      b.addEventListener('click', () => {
        note = faire().texte;
        fermerChoix();
      });
      liste.append(b);
      return b;
    };
    if (objet) ligne(objet, '', 'Retirer', () => o.desequiper(objet.id, h.id)).classList.add('porte');
    for (const x of place.disponibles) {
      ligne(x, x.quantite > 1 ? `× ${x.quantite}` : '', objet ? 'Remplacer' : 'Équiper', () => {
        if (objet) o.desequiper(objet.id, h.id);
        return o.equiper(x.id, h.id);
      });
    }
    if (!place.disponibles.length) liste.append(el('p', 'equip-aide', objet ? 'Rien d\'autre dans le sac.' : 'Rien dans le sac pour cet emplacement.'));
    fenetreChoix.append(tete, liste);
    return fenetreChoix;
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

/**
 * Choix de l'équipe qui part en mission.
 * @param {object} o
 * @param {{ titre, note, ici, partir, discuter }} o.textes
 * @param {string} o.joyaux
 * @param {() => { id, nom, active, membres: { nom, niveau, couleur, portrait? }[] }[]} o.equipes
 * @param {(id) => void} o.choisir
 * @param {() => void} o.discuter   parler au personnage au lieu de changer d'équipe
 * @param {() => void} fermer
 */
export function creerChoixEquipe(o, fermer) {
  const { fond, remplir } = creerFenetre(fermer);
  function dessiner() {
    const page = el('div', 'choix-equipe');
    page.append(el('p', 'choix-equipe-accueil', o.textes.accueil));
    for (const e of o.equipes()) {
      const ligne = el('div', 'ligne-objet');
      const membres = el('div', 'choix-equipe-membres');
      for (const m of e.membres) {
        const tete = el('div', 'fiche-portrait');
        tete.style.setProperty('--couleur', m.couleur);
        if (m.portrait) tete.style.backgroundImage = `url(${m.portrait})`;
        const fiche = el('div', 'choix-equipe-membre');
        fiche.append(tete, el('small', '', `${m.nom} · Nv ${m.niveau}`));
        membres.append(fiche);
      }
      const bouton = el('button', 'menu-action', e.active ? o.textes.ici : o.textes.partir);
      bouton.disabled = e.active;
      bouton.addEventListener('click', () => {
        fermer();
        o.choisir(e.id);
      });
      const qui = el('div', '', e.nom);
      qui.append(membres);
      ligne.append(qui, bouton);
      page.append(ligne);
    }
    const discuter = el('button', 'menu-action', o.textes.discuter);
    discuter.addEventListener('click', () => {
      fermer();
      o.discuter();
    });
    page.append(discuter);
    remplir({ titre: o.textes.titre, joyaux: o.joyaux(), page, note: o.textes.note });
  }
  dessiner();
  fond.rafraichir = dessiner;
  return fond;
}

/**
 * Composer l'équipe qui part, héros par héros.
 * @param {object} o
 * @param {{ titre, accueil, raccourcis, partir, ici, compte, complet, minimum, vide, note, discuter }} o.textes
 * @param {() => string} o.joyaux
 * @param {() => { id, nom, niveau, couleur, portrait? }[]} o.heros  tous ceux qui peuvent partir
 * @param {() => string[]} o.actuelle   l'équipe en route (ids)
 * @param {number} o.min
 * @param {number} o.max
 * @param {{ nom, membres: string[] }[]} o.raccourcis  équipes toutes prêtes
 * @param {{ titre, texte }[]} o.exigences             quêtes en cours qui demandent une équipe précise
 * @param {(ids: string[]) => void} o.choisir
 * @param {() => void} o.discuter   parler au personnage au lieu de changer d'équipe
 * @param {() => void} fermer
 */
export function creerCompositionEquipe(o, fermer) {
  const { fond, remplir } = creerFenetre(fermer);
  const T = o.textes;
  let choisis = [...o.actuelle()];
  let note = T.note;
  const pareils = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

  function basculer(id) {
    note = T.note;
    if (choisis.includes(id)) choisis = choisis.filter((x) => x !== id);
    else if (choisis.length < o.max) choisis = [...choisis, id];
    else note = T.complet;
    dessiner(`heros-${id}`);
  }

  /** `cible` : le bouton qui garde la sélection du clavier une fois la page redessinée. */
  function dessiner(cible) {
    const page = el('div', 'composition');
    const compte = el('b', 'composition-compte', T.compte.replace('{n}', choisis.length).replace('{max}', o.max));
    const accueil = el('p', 'choix-equipe-accueil', T.accueil);
    accueil.append(compte);
    page.append(accueil);

    const grille = el('div', 'composition-heros');
    for (const h of o.heros()) {
      const pris = choisis.includes(h.id);
      const carte = el('button', `composition-carte${pris ? ' pris' : ''}`);
      carte.dataset.cible = `heros-${h.id}`;
      carte.setAttribute('aria-pressed', String(pris));
      carte.append(portraitHeros(h), el('b', '', h.nom), el('small', '', `Nv ${h.niveau}`));
      carte.addEventListener('click', () => basculer(h.id));
      grille.append(carte);
    }
    page.append(grille);

    const rapides = el('div', 'composition-raccourcis');
    rapides.append(el('span', '', T.raccourcis));
    o.raccourcis.forEach((r, i) => {
      const b = el('button', 'menu-action', r.nom);
      b.dataset.cible = `raccourci-${i}`;
      b.addEventListener('click', () => {
        choisis = [...r.membres];
        note = T.note;
        dessiner(b.dataset.cible);
      });
      rapides.append(b);
    });
    page.append(rapides);

    for (const e of o.exigences) {
      const ligne = el('p', 'composition-exigence', `${e.titre} : `);
      ligne.append(el('b', '', e.texte));
      page.append(ligne);
    }

    const bas = el('div', 'composition-bas');
    const discuter = el('button', 'menu-action', T.discuter);
    discuter.addEventListener('click', () => {
      fermer();
      o.discuter();
    });
    const enRoute = pareils(choisis, o.actuelle());
    const partir = el('button', 'menu-action composition-partir', enRoute ? T.ici : T.partir);
    partir.disabled = enRoute || choisis.length < o.min;
    partir.addEventListener('click', () => {
      fermer();
      o.choisir(choisis);
    });
    bas.append(discuter, partir);
    page.append(bas);

    const manque = !choisis.length ? T.vide : choisis.length < o.min ? T.minimum.replace('{min}', o.min) : null;
    remplir({ titre: T.titre, joyaux: o.joyaux(), page, note: manque ?? note });
    if (cible) page.querySelector(`[data-cible="${cible}"]`)?.focus({ preventScroll: true });
  }
  dessiner();
  // Jeu à 2 : l'autre joueur a changé la partie pendant que la fenêtre est ouverte ; le choix en cours reste.
  fond.rafraichir = () => dessiner();
  return fond;
}
