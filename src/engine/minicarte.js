/**
 * Mini-carte : un coin de carte autour du joueur, qui s'ouvre en grand (clic, toucher ou touche C).
 * Elle ne connaît que des points : c'est le monde qui donne le fond, les lieux, l'objectif et les quêtes à découvrir.
 */
import { el } from './exploration.js';

const LARGEUR = 210;
const HAUTEUR = 150;
const VUE = 130; // largeur de monde visible dans la petite carte (unités de jeu)
const COULEURS = { ville: '#e23b34', port: '#e23b34', foret: '#2f8f3f', montagne: '#8f9fc8' };
const COULEUR_JOUEUR = '#ffffff';
const COULEUR_AMI = '#7fe0ff';
const COULEUR_DEFAUT = '#f0b040';
const GRAND = 1000; // largeur du dessin de la grande carte (affichée à la taille de l'écran)

/** Ramène un point dans le cadre (à `marge` pixels du bord). Renvoie { x, y, dehors }. */
export function ramenerDansCadre(x, y, largeur, hauteur, marge) {
  const cx = Math.min(largeur - marge, Math.max(marge, x));
  const cy = Math.min(hauteur - marge, Math.max(marge, y));
  return { x: cx, y: cy, dehors: cx !== x || cy !== y };
}

function etoile(ctx, x, y, r) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const d = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd83a';
  ctx.strokeStyle = '#3a2200';
  ctx.lineWidth = Math.max(2, r * 0.25);
  ctx.stroke();
  ctx.fill();
}

/** Le « ? » doré d'une quête à découvrir. */
function interrogation(ctx, x, y, r) {
  ctx.font = `900 ${r * 2.3}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, r * 0.6);
  ctx.strokeStyle = '#3a2200';
  ctx.strokeText('?', x, y);
  ctx.fillStyle = '#ffd83a';
  ctx.fillText('?', x, y);
}

function rond(ctx, x, y, r, couleur) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = couleur;
  ctx.strokeStyle = '#1a1424';
  ctx.lineWidth = Math.max(1.5, r * 0.35);
  ctx.fill();
  ctx.stroke();
}

/**
 * @param {{
 *   fond: HTMLCanvasElement, emprise: { x1, x2, z1, z2 },   image du monde et ce qu'elle couvre
 *   zone: { x1, x2, z1, z2 },                               partie montrée par la grande carte
 *   lieux: { id, type, nom, x, z, nomCote?: 'droite'|'gauche'|'haut' }[],
 *   objectif: () => ({ lieu, texte } | null),               relu à chaque dessin
 *   quetes?: () => { lieu, texte }[],                       lieux marqués d'un « ? », relus à chaque dessin
 *   ami?: () => ({ x, z } | null),                          l'autre joueur (jeu à 2)
 *   textes: { titre, objectif, aucun, quete, ouvrir, fermer, legende: { joueur, ami, [type de lieu]: nom } } }} o
 */
export function creerMiniCarte(o) {
  const T = o.textes;
  const bouton = el('button', 'minicarte');
  bouton.title = T.ouvrir;
  bouton.setAttribute('aria-label', T.ouvrir);
  const densite = Math.min(2, window.devicePixelRatio || 1);
  const petite = el('canvas');
  petite.width = LARGEUR * densite;
  petite.height = HAUTEUR * densite;
  const legende = el('div', 'minicarte-objectif');
  bouton.append(petite, legende);
  let grande = null; // { toile, texte } quand la grande carte est ouverte
  let api = null;
  let temps = 0;
  let attente = 0;

  const quetes = () => o.quetes?.() ?? [];
  const texteObjectif = (but) => (but ? T.objectif.replace('{texte}', but.texte) : T.aucun);

  /** Dessine le rectangle `vue` du monde dans toute la toile ; `k` : taille des repères. */
  function dessiner(toile, vue, k, noms) {
    const ctx = toile.getContext('2d');
    const { width: l, height: h } = toile;
    const e = l / (vue.x2 - vue.x1);
    const versToile = (x, z) => [(x - vue.x1) * e, (z - vue.z1) * e];
    ctx.fillStyle = '#2f6fa8'; // la mer, autour de l'image
    ctx.fillRect(0, 0, l, h);
    const [fx, fy] = versToile(o.emprise.x1, o.emprise.z1);
    ctx.drawImage(o.fond, fx, fy, (o.emprise.x2 - o.emprise.x1) * e, (o.emprise.z2 - o.emprise.z1) * e);

    for (const lieu of o.lieux) {
      const [x, y] = versToile(lieu.x, lieu.z);
      rond(ctx, x, y, 5 * k, COULEURS[lieu.type] ?? COULEUR_DEFAUT);
    }
    // Un seul « ? » par lieu ; il se range à côté du point (du côté opposé au nom), donc aussi à côté de l'étoile.
    for (const id of new Set(quetes().map((q) => q.lieu))) {
      const lieu = o.lieux.find((l2) => l2.id === id);
      if (!lieu) continue;
      const cote = (lieu.nomCote ?? 'droite') === 'droite' ? -1 : 1;
      const p = ramenerDansCadre(...versToile(lieu.x, lieu.z), l, h, 13 * k);
      const x = p.x + cote * 18 * k;
      interrogation(ctx, x < 9 * k || x > l - 9 * k ? p.x - cote * 18 * k : x, p.y, (8 + Math.sin(temps * 4) * 0.8) * k);
    }
    const but = o.objectif();
    const cible = but && o.lieux.find((lieu) => lieu.id === but.lieu);
    if (cible) {
      // Hors du cadre, l'étoile reste au bord, du côté où il faut aller.
      const p = ramenerDansCadre(...versToile(cible.x, cible.z), l, h, 13 * k);
      etoile(ctx, p.x, p.y, (9 + Math.sin(temps * 4) * 1.2) * k);
    }
    const ami = o.ami?.();
    if (ami) {
      const p = ramenerDansCadre(...versToile(ami.x, ami.z), l, h, 6 * k);
      rond(ctx, p.x, p.y, 3.6 * k, COULEUR_AMI);
    }
    const moi = api.joueur.objet.position;
    rond(ctx, ...versToile(moi.x, moi.z), 4 * k, COULEUR_JOUEUR);

    if (noms) {
      ctx.font = `bold ${13 * k}px sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4 * k;
      ctx.strokeStyle = '#1a1424';
      ctx.fillStyle = '#ffffff';
      for (const lieu of o.lieux) {
        const [x, y] = versToile(lieu.x, lieu.z);
        // À droite du point ; à gauche ou au-dessus si le lieu le demande (voisins proches) ou s'il n'y a pas la place.
        const place = ctx.measureText(lieu.nom).width;
        const cote = lieu.nomCote ?? (x + 14 * k + place > l ? 'gauche' : 'droite');
        ctx.textAlign = 'left';
        const voulu = { droite: x + 13 * k, gauche: x - 13 * k - place, haut: x - place / 2 }[cote];
        const tx = Math.max(4 * k, Math.min(l - place - 4 * k, voulu));
        const ty = cote === 'haut' ? y - 18 * k : y;
        ctx.strokeText(lieu.nom, tx, ty);
        ctx.fillText(lieu.nom, tx, ty);
      }
    }
    return but;
  }

  /** La petite carte suit le joueur, sans sortir de la zone jouable. */
  function vuePetite() {
    const { x, z } = api.joueur.objet.position;
    const vh = (VUE * HAUTEUR) / LARGEUR;
    const borner = (v, a, b, taille) => Math.min(b - taille, Math.max(a, v - taille / 2));
    const x1 = borner(x, o.zone.x1, o.zone.x2, VUE);
    const z1 = borner(z, o.zone.z1, o.zone.z2, vh);
    return { x1, x2: x1 + VUE, z1, z2: z1 + vh };
  }

  function redessiner() {
    if (grande) {
      // Repères et noms gardent la même taille à l'écran, même sur un téléphone.
      const affichee = grande.toile.clientWidth || 700;
      const but = dessiner(grande.toile, o.zone, (GRAND / affichee) * (affichee < 500 ? 0.9 : 1.2), true);
      grande.texte.textContent = texteObjectif(but);
    }
    const but = dessiner(petite, vuePetite(), densite, false);
    const texte = texteObjectif(but);
    if (legende.textContent !== texte) legende.textContent = texte;
  }

  function construireGrande(fermer) {
    const fond = el('div', 'menu-fond');
    const boite = el('div', 'menu grande-carte');
    const haut = el('div', 'menu-haut');
    const croix = el('button', 'menu-fermer', '✕');
    croix.title = T.fermer;
    haut.append(el('h2', '', T.titre), croix);
    const toile = el('canvas');
    toile.width = GRAND;
    toile.height = Math.round((GRAND * (o.zone.z2 - o.zone.z1)) / (o.zone.x2 - o.zone.x1));
    const texte = el('div', 'grande-carte-objectif');
    const legendes = el('div', 'grande-carte-legende');
    const types = Object.keys(T.legende).filter((t) => o.lieux.some((l) => l.type === t));
    const reperes = types.map((t) => [COULEURS[t] ?? COULEUR_DEFAUT, T.legende[t]]);
    reperes.push([COULEUR_JOUEUR, T.legende.joueur]);
    if (o.ami?.()) reperes.push([COULEUR_AMI, T.legende.ami]);
    for (const [couleur, nom] of reperes) {
      const repere = el('span', '', nom);
      repere.style.setProperty('--repere', couleur);
      legendes.append(repere);
    }
    const attendent = el('div', 'grande-carte-quetes');
    attendent.append(...quetes().map((q) => el('div', '', T.quete.replace('{texte}', q.texte))));
    boite.style.setProperty('--quetes', attendent.childElementCount); // la carte laisse la place à ces lignes
    boite.append(haut, toile, texte, attendent, legendes);
    fond.append(boite);
    croix.addEventListener('click', fermer);
    fond.addEventListener('pointerdown', (e) => e.target === fond && fermer());
    grande = { fond, fermer, toile, texte };
    redessiner();
    return fond;
  }
  const ouvrir = () => !api.occupe() && api.ouvrirFenetre(construireGrande);

  return {
    surDemarrer(a) {
      api = a;
      bouton.addEventListener('click', () => {
        // Le bouton ne garde pas le focus : sinon Entrée rouvrirait la carte au lieu d'entrer dans une ville.
        bouton.blur();
        ouvrir();
      });
      api.ui.append(bouton);
      redessiner();
    },
    surTouche(e) {
      if (e.key !== 'c' && e.key !== 'C') return false;
      ouvrir();
      return true;
    },
    chaqueImage(dt) {
      temps += dt;
      attente -= dt;
      if (attente > 0) return;
      attente = 0.1;
      if (grande && !grande.fond.isConnected) grande = null;
      redessiner();
    },
  };
}
