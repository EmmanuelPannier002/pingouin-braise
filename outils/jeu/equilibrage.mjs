/**
 * Simule un combat des centaines de fois avec les vraies données du jeu, et donne les taux de victoire par niveau.
 *
 *   node outils/jeu/equilibrage.mjs --combat colosse_3 --objets super_potion:3,ether:2
 *   node outils/jeu/equilibrage.mjs --ennemis bandit,bandit_costaud --niveaux 1,2 --equipe natsu,happy
 *   node outils/jeu/equilibrage.mjs --groupe hakobe:betes
 *
 *   --combat <id>     combat de l'histoire (foret, hakobe, hargeon.json) : ennemis et météo repris de là
 *   --ennemis a,b     ou une liste d'ennemis ; --groupe <lieu>:<nom> : un groupe tiré au hasard à chaque combat
 *   --meteo <lieu>    météo de ce lieu (avec --ennemis)
 *   --equipe a,b      natsu,happy,lucy par défaut, sauf combats de l'histoire à équipe imposée
 *   --equipement lucy:cle_tonnecorne+cle_plue,natsu:…    remplace l'équipement de départ
 *   --objets id:n,…   objets utilisables pendant le combat
 *   --niveaux 1,2,3   --essais 400
 *   --niveaux-fixes lucy:1    ces héros gardent ce niveau, --niveaux ne vaut que pour les autres
 *
 *   --attaques oui     part de chaque attaque choisie par les ennemis
 *
 *   --lecture lucy     ce héros lit pendant le combat : il ne joue qu'un tour sur deux (d'office contre les frères Vanish)
 *
 *   --parade oui      le héros visé par une attaque chargée se défend (bon joueur)
 *   --levitation annonce  Happy (niveau 4) fait flotter celui que vise une attaque de terre annoncée (envol, charge)
 *   --levitation toujours   pareil, et le plus blessé le reste du temps
 *
 * « Tours par héros » : combien de fois chaque héros joue avant la victoire. Un boss dur ne doit pas être un sac à PV.
 * Les héros sont joués par un joueur automatique simple : il vaut un joueur moyen, pas un expert. S'en servir pour
 * comparer deux réglages, pas comme une vérité au pour cent près. Mêmes graines à chaque lancement : deux réglages
 * sont comparés sur les mêmes combats.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({
  options: Object.fromEntries(['combat', 'ennemis', 'groupe', 'meteo', 'equipe', 'equipement', 'objets', 'niveaux', 'niveaux-fixes', 'essais', 'attaques', 'parade', 'levitation', 'lecture'].map((n) => [n, { type: 'string' }])),
});
if (!o.combat && !o.ennemis && !o.groupe) {
  console.error('Usage : equilibrage.mjs --combat <id> | --ennemis a,b | --groupe <lieu>:<nom>   (détails en haut du script)');
  process.exit(1);
}

const importer = (chemin) => import(pathToFileURL(resolve(chemin)));
const CONTENU = 'content/fairy';
const lire = (nom) => JSON.parse(readFileSync(join(CONTENU, `${nom}.json`), 'utf8'));
const parId = (liste) => Object.fromEntries(liste.map((d) => [d.id, d]));
const C = await importer('src/combat/index.js');
const P = await importer('src/progression/progression.js');
const { tirerGroupe } = await importer('src/progression/rodeurs.js');
// Niveaux des esprits (clés d'or) : seulement si cette version du jeu les a.
const ESPRITS = existsSync('src/progression/esprits.js') ? await importer('src/progression/esprits.js') : null;

const H = parId(lire('heros'));
const E = parId(lire('ennemis'));
const EQ = parId(lire('equipements'));
const OBJETS = parId(lire('objets'));
const actions = lire('actions');
const esprits = lire('esprits');

function trouver(table, id, quoi) {
  if (!table[id]) throw new Error(`${quoi} inconnu : ${id}. Connus : ${Object.keys(table).join(', ')}`);
  return table[id];
}
const paires = (texte) => (texte ? texte.split(',').map((p) => p.split(':')) : []);

// ---------- Le combat demandé ----------

/** Équipes imposées par l'histoire (HEROS_COMBAT_HISTOIRE dans src/worlds/fairy/index.js). */
const EQUIPES = { colosse_2: ['lucy'], bateau: ['happy', 'lucy'] };
let meteo = o.meteo ? lire(o.meteo).meteo : null;
let groupe;
let duCombat; // héros imposés par les données du combat (`heros`), et celui qui arrive en route (`arrivee`)
let arrivee = null;
if (o.combat) {
  const combats = {};
  for (const f of readdirSync(CONTENU)) {
    const lieu = lire(f.replace('.json', ''));
    for (const [id, c] of Object.entries(lieu.combats ?? {})) combats[id] = { ...c, meteo: (c.meteoDe ? lieu[c.meteoDe] : lieu).meteo ?? null };
  }
  const c = trouver(combats, o.combat, 'Combat');
  meteo = c.meteo;
  duCombat = c.heros;
  arrivee = c.arrivee ?? null;
  groupe = { ennemis: c.ennemis };
} else if (o.groupe) {
  const [lieu, nom] = o.groupe.split(':');
  meteo ??= lire(lieu).meteo ?? null;
  groupe = { groupe: trouver(lire(lieu).groupes ?? {}, nom, 'Groupe') };
} else groupe = { ennemis: o.ennemis.split(',') };

const equipe = o.equipe?.split(',') ?? EQUIPES[o.combat] ?? duCombat ?? ['natsu', 'happy', 'lucy'];
const equipement = Object.fromEntries(paires(o.equipement).map(([id, liste]) => [id, liste ? liste.split('+') : []]));
// Le jeu donne toujours cette clé avant ce combat (garantirCle).
if (['colosse_2', 'colosse_3', 'freres_vanish', 'comte_ebar'].includes(o.combat) && !equipement.lucy) equipement.lucy = ['cle_tonnecorne', 'cle_plue'];
for (const id of Object.values(equipement).flat()) trouver(EQ, id, 'Équipement');
const niveauxFixes = Object.fromEntries(paires(o['niveaux-fixes']).map(([id, n]) => [trouver(H, id, 'Héros').id, Number(n)]));
const objetsDepart = Object.fromEntries(paires(o.objets).map(([id, n]) => [trouver(OBJETS, id, 'Objet').id, Number(n ?? 1)]));

// ---------- Le joueur automatique ----------

const milieu = () => 0.5; // dégâts moyens, sans critique ni esquive
const valeurEffet = (effet, u, cibles, etat) =>
  cibles.reduce((s, c) => {
    if (c.statuts.horloge > 0 || C.resistance(c, effet.element) >= 100) return s;
    // Une garde qui arrête tout (la poêle de Vanish) : seule une attaque qui la brise porte.
    const r = C.calculerDegats(u, effet.brise ? { ...c, protection: 0 } : c, effet, milieu, etat.meteo);
    if (c.protection >= 1 && !effet.brise) return s;
    const d = Math.min(c.pv, r.montant) * (effet.coups ? effet.coups / cibles.length : 1);
    // Achever quelqu'un vaut plus que le blesser ; toucher un allié (Aquarius) coûte cher.
    return s + (c.camp === u.camp ? -1.5 * d : d + (d >= c.pv ? 15 : 0));
  }, 0);

function jouer(etat, u, objets) {
  const allies = C.camp(etat, u.camp).filter((a) => a.pv > 0 && C.estCiblable(a) && !(a.statuts.horloge > 0));
  const blesse = [...allies].sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax)[0];
  const danger = blesse && blesse.pv / blesse.pvMax < 0.4;
  const dispo = C.actionsDisponibles(etat, u.id).filter((a) => a.utilisable && C.ciblesPossibles(etat, u.id, a.id).length);
  // L'objet qui rend le plus près de ce qui manque (les éthers rendent une part des PM max).
  const objet = (stat, manque, max) => {
    const rend = (id) => (stat === 'pm' ? Math.round(max * (OBJETS[id].effet.partPm ?? 0)) : (OBJETS[id].effet[stat] ?? 0));
    return Object.keys(objets).filter((id) => objets[id] > 0 && rend(id)).sort((a, b) => Math.abs(rend(a) - manque) - Math.abs(rend(b) - manque))[0];
  };

  if (danger) {
    const soin = dispo.find((a) => (a.effet.puis ?? a.effet).type === 'soin');
    const potion = objet('pv', blesse.pvMax - blesse.pv);
    if (potion) return { objet: OBJETS[potion], cibleId: blesse.id };
    if (soin && C.ciblesPossibles(etat, u.id, soin.id).includes(blesse.id)) return { actionId: soin.id, cibleId: blesse.id };
  }
  const couteux = Math.max(0, ...u.actions.map((a) => C.coutAction(actions[a], etat.renforts)));
  if (u.pmMax && u.pm < couteux && u.pm < u.pmMax * 0.35) {
    const ether = objet('pm', u.pmMax - u.pm, u.pmMax);
    if (ether) return { objet: OBJETS[ether], cibleId: u.id };
  }
  const parade = o.parade && !u.invocateur && dispo.find((a) => a.effet.statut === 'defense');
  if (parade && etat.unites.some((x) => x.pv > 0 && x.charge?.cibleId === u.id)) return { actionId: parade.id, cibleId: u.id };
  // Lévitation : d'abord pour celui qu'une attaque de terre va frapper, et avec « toujours » pour le plus blessé ; un seul allié à la fois alors.
  const levitation = o.levitation && dispo.find((a) => a.effet.statut === 'levitation');
  const effetDe = (id) => actions[id].effet.puis ?? actions[id].effet;
  if (levitation) {
    const adversaires = etat.unites.filter((x) => x.camp !== u.camp && x.pv > 0);
    const possibles = C.ciblesPossibles(etat, u.id, levitation.id).filter((id) => !(C.unite(etat, id).statuts.levitation > 0));
    const annonce = adversaires.map((x) => x.envol ?? x.charge).find((d) => d && effetDe(d.actionId).element === 'terre' && possibles.includes(d.cibleId));
    if (annonce) return { actionId: levitation.id, cibleId: annonce.cibleId };
    const menace = o.levitation === 'toujours' && adversaires.some((x) => x.actions.some((id) => effetDe(id).element === 'terre'));
    if (menace && blesse && possibles.includes(blesse.id) && !allies.some((a) => a.statuts.levitation > 0)) return { actionId: levitation.id, cibleId: blesse.id };
  }
  const renfort = dispo.find((a) => a.effet.type === 'renfort');
  if (renfort) return { actionId: renfort.id, cibleId: u.id };

  // Une musique au hasard pour l'équipe (Lyra), quand la précédente est finie.
  const musique = dispo.find((a) => a.effet.type === 'hasard');
  if (musique && !Object.entries(u.statuts).some(([s, n]) => s.startsWith('chant_') && n > 0)) return { actionId: musique.id, cibleId: u.id };

  let meilleur = null;
  const garder = (choix) => {
    if (!meilleur || choix.valeur > meilleur.valeur) meilleur = choix;
  };
  const basique = dispo.find((a) => a.id === C.attaqueDeBase(u));
  for (const a of dispo) {
    const effet = a.effet.puis ?? a.effet;
    const adversaires = () => C.ciblesPossibles(etat, u.id, a.id).map((id) => C.unite(etat, id));
    // Une graine : ce qu'elle prendra et rendra pendant quatre tours. Sur celui qui a le plus de PV.
    if (effet.type === 'graine') {
      for (const c of adversaires()) garder({ actionId: a.id, cibleId: c.id, valeur: Math.min(c.pv * 0.6, u.stats.magie * effet.multiplicateur * 4) * 1.6 - a.cout * 0.15 + c.pv * 0.001 });
    }
    // Le silence : utile contre celui dont les sorts font bien plus mal que les coups.
    if (effet.statut === 'silence') {
      for (const c of adversaires().filter((x) => !(x.statuts.silence > 0) && x.pv > 40)) {
        const force = (id) => (actions[id].effet.base === 'magie' ? c.stats.magie : c.stats.force) * (actions[id].effet.puissance ?? 0);
        const ecart = Math.max(...c.actions.map(force)) - force(C.attaqueDeBase(c));
        garder({ actionId: a.id, cibleId: c.id, valeur: ecart * effet.duree * 0.7 - a.cout * 0.15 });
      }
    }
    if (effet.statut === 'celerite' && !(u.statuts.celerite > 0) && adversaires().length) garder({ actionId: a.id, cibleId: u.id, valeur: u.stats.force * 1.5 - a.cout * 0.15 });
    if (effet.type !== 'degats') continue;
    const cibles = C.ciblesPossibles(etat, u.id, a.id);
    const visees = a.cible.startsWith('tous') ? [cibles] : cibles.map((id) => [id]);
    for (const ids of visees) {
      // Un envol ou une charge prend deux tours. À dégâts presque égaux, garder ses PM.
      const valeur = valeurEffet(effet, u, ids.map((id) => C.unite(etat, id)), etat) / (a.effet.puis ? 1.6 : 1) - (a.cout ?? 0) * 0.15;
      // Une action qui fait rejouer vaut aussi l'attaque de base qui suit.
      garder({ actionId: a.id, cibleId: ids[0], valeur: a.rejoue && basique ? valeur * 2 : valeur });
    }
  }
  if (meilleur && meilleur.valeur > 0) return meilleur;
  const defense = dispo.find((a) => a.effet.statut === 'defense');
  return defense ? { actionId: defense.id, cibleId: u.id } : meilleur;
}

/** Attaques choisies par chaque ennemi : { ennemi: { attaque: nombre } }. */
const attaques = {};
function noter(u, actionId) {
  const compte = (attaques[u.modele] ??= {});
  compte[actionId] = (compte[actionId] ?? 0) + 1;
}

function simuler(niveau, graine) {
  const hasard = C.creerHasard(graine);
  const preparer = (id) => {
    const etat = { ...P.creerEtatHeros(trouver(H, id, 'Héros')), niveau: niveauxFixes[id] ?? niveau, pv: 9999, pm: 9999 };
    if (equipement[id]) etat.equipement = equipement[id];
    return { ...P.definitionCombat(H[id], etat, EQ), lecture: id === (o.lecture ?? (o.combat === 'freres_vanish' ? 'lucy' : null)) };
  };
  const heros = equipe.map(preparer);
  const etat = C.creerCombat({
    heros,
    ennemis: tirerGroupe(groupe, hasard).map((id) => trouver(E, id, 'Ennemi')),
    actions,
    hasard,
    meteo,
    // Un esprit dont on trouve la clé arrive au niveau de Lucy.
    arrivee: arrivee && { ...arrivee, heros: preparer(arrivee.heros) },
    // Et ceux que les ennemis peuvent appeler (Virgo).
    renforts: { ...E, ...(ESPRITS ? ESPRITS.espritsAuCombat(esprits, Object.fromEntries(esprits.map((e) => [e.id, { niveau: niveauxFixes.lucy ?? niveau, xp: 0 }])), H) : parId(esprits)) },
  });
  const objets = { ...objetsDepart };
  let toursHeros = 0;
  while (!etat.issue && etat.tour < 600) {
    const u = C.debuterTour(etat);
    if (u.camp === 'heros' && !u.invocateur) toursHeros += 1;
    if (C.tourImpose(etat, u.id)) continue;
    if (C.aUneActionEnAttente(u)) {
      C.atterrir(etat, u.id);
      continue;
    }
    const choix = u.camp === 'heros' ? jouer(etat, u, objets) : C.choisirActionIA(etat, u.id);
    if (o.attaques && u.camp !== 'heros' && choix?.actionId) noter(u, choix.actionId);
    if (choix?.objet) {
      C.utiliserObjet(etat, { acteurId: u.id, ...choix });
      objets[choix.objet.id] -= 1;
    } else if (!choix?.actionId) C.passerTour(etat, u.id);
    else C.executerAction(etat, { acteurId: u.id, actionId: choix.actionId, cibleId: choix.cibleId });
  }
  const equipiers = C.camp(etat, 'heros').filter((u) => !u.invocateur);
  return {
    issue: etat.issue ?? 'sans fin',
    tours: toursHeros / heros.length,
    pv: equipiers.reduce((s, u) => s + Math.max(0, u.pv), 0) / equipiers.reduce((s, u) => s + u.pvMax, 0),
    ko: equipiers.filter((u) => u.pv <= 0).length,
  };
}

// ---------- Résultats ----------

const essais = Number(o.essais ?? 400);
const niveaux = (o.niveaux ?? Array.from({ length: P.NIVEAU_MAX }, (_, i) => i + 1).join()).split(',').map(Number);
console.log(`${o.combat ?? o.groupe ?? o.ennemis} contre ${equipe.join(', ')} · objets : ${o.objets ?? 'aucun'} · météo : ${meteo?.nom ?? 'aucune'} · ${essais} combats par niveau\n`);
console.log('| Niveau | Victoires | PV restants si victoire | K.O. si victoire | Tours par héros |');
console.log('| --- | --- | --- | --- | --- |');
let sansFin = 0;
for (const niveau of niveaux) {
  const r = Array.from({ length: essais }, (_, i) => simuler(niveau, 1000 + i));
  const gagnes = r.filter((x) => x.issue === 'victoire');
  sansFin += r.filter((x) => x.issue === 'sans fin').length;
  const moyenne = (liste, f) => (liste.length ? liste.reduce((s, x) => s + f(x), 0) / liste.length : null);
  const pc = (x) => (x === null ? '–' : `${Math.round(x * 100)} %`);
  console.log(`| ${niveau} | ${pc(gagnes.length / essais)} | ${pc(moyenne(gagnes, (x) => x.pv))} | ${moyenne(gagnes, (x) => x.ko)?.toFixed(1) ?? '–'} | ${moyenne(gagnes, (x) => x.tours)?.toFixed(1) ?? '–'} |`);
}
if (sansFin) console.log(`\n⚠ ${sansFin} combats jamais finis (600 tours) : personne ne peut gagner, ou le joueur automatique tourne en rond.`);
for (const [ennemi, compte] of Object.entries(attaques)) {
  const total = Object.values(compte).reduce((a, b) => a + b, 0);
  const parts = Object.entries(compte).sort(([, a], [, b]) => b - a).map(([id, n]) => `${actions[id].nom} ${Math.round((n / total) * 100)} %`);
  console.log(`\n${E[ennemi]?.nom ?? ennemi} : ${parts.join(', ')}`);
}
