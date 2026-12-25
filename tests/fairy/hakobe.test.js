import { describe, expect, it } from 'vitest';
import hakobe from '../../content/fairy/hakobe.json';
import guilde from '../../content/fairy/guilde.json';
import ennemis from '../../content/fairy/ennemis.json';
import actions from '../../content/fairy/actions.json';
import equipements from '../../content/fairy/equipements.json';
import heros from '../../content/fairy/heros.json';
import { creerEtatHeros, definitionCombat } from '../../src/progression/progression.js';
import objets from '../../content/fairy/objets.json';
import { calculerDegats, creerCombat, creerHasard } from '../../src/combat/index.js';
import { retirerGroupe } from '../../src/progression/rodeurs.js';
import { bloque, chemin } from '../../src/engine/collisions.js';
import { POINTS_VILLE, ZONES_VILLE } from '../../src/worlds/fairy/decorVille.js';
import { COFFRES_GROTTE, horsGrotte, POINTS_GROTTE } from '../../src/worlds/fairy/decorGrotte.js';
import { PLANS_HAKOBE } from '../../src/worlds/fairy/decorHakobe.js';
import { appliquerAction, chargerDonnees, exporterDonnees, nouvellesDonnees, partie } from '../../src/worlds/fairy/partie.js';

const E = Object.fromEntries(ennemis.map((e) => [e.id, e]));

describe('Mont Hakobe', () => {
  it('toutes les bêtes existent, avec des attaques connues', () => {
    const ids = [...hakobe.rodeurs.flatMap((r) => r.ennemis ?? hakobe.groupes[r.groupe].parmi), ...Object.values(hakobe.combats).flatMap((c) => c.ennemis)];
    for (const id of ids) for (const a of E[id].actions) expect(actions[a], a).toBeTruthy();
    for (const r of hakobe.rodeurs.filter((d) => d.boss)) expect(hakobe.combats[r.boss] && hakobe.scenes[r.boss]).toBeTruthy();
  });

  it('combats ordinaires au hasard : 2 bêtes (15 %), 3 (65 %) ou 4 (20 %), dès la première fois et à chaque retour', () => {
    const groupe = hakobe.groupes.betes;
    expect(groupe.tailles).toEqual({ 2: 15, 3: 65, 4: 20 });
    // L'ours, plus puissant, sort un tout petit peu moins souvent que les deux autres.
    const part = (id) => groupe.parmi.filter((x) => x === id).length / groupe.parmi.length;
    expect(part('mini_yeti')).toBe(part('tigre_sabre'));
    expect(part('ours_blanc')).toBeGreaterThan(0.25);
    expect(part('ours_blanc')).toBeLessThan(part('tigre_sabre'));
    const ordinaires = [hakobe, hakobe.hauteurs, hakobe.grotte].flatMap((l) => l.rodeurs).filter((r) => !r.boss);
    expect(ordinaires.every((r) => r.groupe === 'betes' && !r.ennemis)).toBe(true);

    const hasard = creerHasard(5);
    const tours = 20000;
    const compte = { 2: 0, 3: 0, 4: 0 };
    const chefs = {};
    let g = retirerGroupe({ groupe }, [], hasard);
    for (let i = 0; i < tours; i++) {
      const avant = g;
      g = retirerGroupe({ groupe }, avant, hasard);
      expect([...g].sort()).not.toEqual([...avant].sort());
      compte[g.length] += 1;
      chefs[g[0]] = (chefs[g[0]] ?? 0) + 1;
    }
    expect(compte[2] / tours).toBeCloseTo(0.15, 1.5);
    expect(compte[3] / tours).toBeCloseTo(0.65, 1.5);
    expect(compte[4] / tours).toBeCloseTo(0.2, 1.5);
    // La bête visible sur la carte (la première du groupe) change aussi, selon les mêmes chances.
    for (const id of new Set(groupe.parmi)) expect(chefs[id] / tours).toBeCloseTo(part(id), 1.5);
  });

  it('hauteurs et grotte, Natsu et Happy seuls : 2 bêtes (60 %) ou 3 (40 %), jamais 4', () => {
    expect(hakobe.grotte.groupeSansLucy).toBe(hakobe.hauteurs.groupeSansLucy);
    const groupe = hakobe.groupes[hakobe.hauteurs.groupeSansLucy];
    expect(groupe.parmi).toEqual(hakobe.groupes.betes.parmi);
    const hasard = creerHasard(5);
    const tours = 20000;
    const compte = {};
    let g = [];
    for (let i = 0; i < tours; i++) {
      g = retirerGroupe({ groupe }, g, hasard);
      compte[g.length] = (compte[g.length] ?? 0) + 1;
    }
    expect(Object.keys(compte)).toEqual(['2', '3']);
    expect(compte[2] / tours).toBeCloseTo(0.6, 1.5);
  });

  const LIEUX = {
    hakobe: { ...PLANS_HAKOBE.hakobe, donnees: hakobe },
    hauteurs: { ...PLANS_HAKOBE.hauteurs, donnees: hakobe.hauteurs },
    grotte: { hors: horsGrotte, points: POINTS_GROTTE, coffres: COFFRES_GROTTE, donnees: { ...hakobe.grotte, rodeurs: [...hakobe.grotte.rodeurs, hakobe.grotte.boss] } },
  };
  it.each(Object.keys(LIEUX))("%s : on peut aller à pied à chaque bête, chaque coffre, la lacryma, la corniche et la grotte", (nom) => {
    const { hors, points, coffres, donnees } = LIEUX[nom];
    const { lacryma, mur } = points;
    const grotte = points.grotte ?? points.corniche;
    const carte = { zones: [], obstacles: lacryma ? [{ ...lacryma, r: 0.6 }] : [], libre: (x, z) => hors(x, z) < 0 };
    const [x, z] = points.arrivee;
    const buts = [
      ...donnees.rodeurs,
      ...Object.values(coffres).map((c) => ({ x: c.x, z: c.z + 1.1 })),
      ...(lacryma ? [{ x: lacryma.x + 1.1 * (lacryma.cote ?? 1), z: lacryma.z + 0.2 }] : []),
      ...(grotte ? [{ x: grotte.x, z: grotte.z + 1.6 }] : []),
      ...(mur ? [{ x: 0, z: mur + 1.2 }] : []),
    ];
    for (const b of buts) expect(chemin({ x, z }, { x: b.x, z: b.z }, carte, { limite: 40000 }), JSON.stringify(b)).toBeTruthy();
    // Au bord : hors du passage, dos au décor.
    for (const [id, c] of Object.entries(coffres)) expect(hors(c.x, c.z), id).toBeGreaterThan(-0.75);
    expect(Object.keys(donnees.coffres).sort()).toEqual(Object.keys(coffres).sort());
    const connus = new Set([...objets, ...equipements].map((o) => o.id));
    for (const c of Object.values(donnees.coffres)) for (const id of Object.keys(c)) expect(connus.has(id)).toBe(true);
  });

  it("sans avoir équipé la clé, Lucy l'a quand même pour son combat, et garde Aquarius dans le sac", () => {
    chargerDonnees({ ...nouvellesDonnees(), equipe: ['natsu', 'happy'] });
    for (let k = 0; k < 2; k++) appliquerAction({ type: 'garantirCle', heros: 'lucy', cle: 'cle_tonnecorne' });
    expect(partie.heros.lucy.equipement).toContain('cle_tonnecorne');
    expect(partie.heros.lucy.equipement).not.toContain('cle_aquarius');
    expect(partie.objets.cle_aquarius).toBe(1);
    expect(partie.objets.cle_tonnecorne ?? 0).toBe(0);
  });

  describe("la clé de Tauros tombe devant Lucy : elle n'est plus dans un coffre", () => {
    const CLE = 'cle_tonnecorne';
    const combien = () => (partie.objets[CLE] ?? 0) + Object.values(partie.heros).filter((e) => e.equipement.includes(CLE)).length;
    const partieAvec = (histoire, { sac = {}, portee = false } = {}) => {
      const d = nouvellesDonnees();
      d.objets = { potion: 7, pin_givre: 1, ...sac };
      d.heros.lucy = { ...d.heros.lucy, niveau: 3, xp: 900, equipement: portee ? [CLE, 'cle_plue', 'fouet_cuir'] : d.heros.lucy.equipement };
      chargerDonnees({ ...d, equipe: ['natsu', 'happy'], histoire: { ...d.histoire, lucy_enlevee: true, ...histoire } });
    };

    it('aucun coffre ne la contient', () => {
      for (const l of [hakobe, hakobe.hauteurs, hakobe.grotte]) expect(JSON.stringify(l.coffres)).not.toContain(CLE);
    });

    it('coffre ouvert, Lucy pas encore retrouvée : la clé quitte le sac, et rien d’autre ne bouge', () => {
      partieAvec({ 'coffre:hauteurs_cle': true, 'coffre:hauteurs_est': true, point_controle: 'grotte' }, { sac: { [CLE]: 1 } });
      expect(combien()).toBe(0);
      expect(partie.esprits.tonnecorne).toBeUndefined();
      expect(partie.objets).toMatchObject({ potion: 7, pin_givre: 1 });
      expect(partie.histoire).toMatchObject({ 'coffre:hauteurs_est': true, point_controle: 'grotte', lucy_enlevee: true });
      // La scène la donne, une seule fois, avec un esprit au niveau de Lucy ; elle reste au prochain chargement.
      for (let k = 0; k < 2; k++) appliquerAction({ type: 'trouverCle', cle: CLE, drapeau: 'lucy_retrouvee' });
      expect(combien()).toBe(1);
      expect(partie.esprits.tonnecorne.niveau).toBe(3);
      chargerDonnees(exporterDonnees());
      expect(combien()).toBe(1);
      expect(partie.histoire.lucy_retrouvee).toBe(true);
    });

    it('coffre jamais ouvert : pas de clé avant la scène', () => {
      partieAvec({});
      expect(combien()).toBe(0);
    });

    it.each([['lucy_retrouvee'], ['colosse_2_vaincu'], ['colosse_vaincu'], ['mage_rentre']])('scène déjà passée (%s) : la clé est gardée, ou reçue si elle manque, jamais en double', (drapeau) => {
      const h = { [drapeau]: true, 'coffre:hauteurs_cle': true };
      partieAvec(h, { sac: { [CLE]: 1 } });
      expect(combien()).toBe(1);
      partieAvec(h, { portee: true });
      expect(combien()).toBe(1);
      expect(partie.heros.lucy.equipement).toContain(CLE);
      partieAvec({ [drapeau]: true });
      expect(combien()).toBe(1);
      expect(partie.esprits.tonnecorne.niveau).toBe(3);
    });
  });

  it('une partie sauvegardée à la lacryma du fond de la grotte repart de celle de l’entrée', () => {
    const d = nouvellesDonnees();
    chargerDonnees({ ...d, histoire: { ...d.histoire, point_controle: 'grotte_fond' } });
    expect(partie.histoire.point_controle).toBe('grotte');
    chargerDonnees({ ...d, histoire: { ...d.histoire, equipe_active: 'x', point_controle: null, equipe_attente: { equipe: ['natsu', 'happy'], point_controle: 'grotte_fond' } } });
    expect(JSON.stringify(partie.histoire)).not.toContain('grotte_fond');
  });

  it('le blizzard retire 25 % aux dégâts de feu, et seulement au feu', () => {
    const def = { id: 'a', nom: 'A', stats: { pv: 100, force: 100, defense: 0, chance: 0 }, actions: [] };
    const { unites, meteo } = creerCombat({ heros: [def], ennemis: [{ ...def, id: 'b' }], actions, hasard: creerHasard(1), meteo: hakobe.meteo });
    const degats = (element, m) => calculerDegats(unites[0], unites[1], { base: 'force', puissance: 1, element }, () => 0.5, m).montant;
    expect(degats('feu', meteo)).toBe(75);
    expect(degats('feu')).toBe(100);
    expect(degats('glace', meteo)).toBe(100);
    expect(degats(undefined, meteo)).toBe(100);
  });

  it('dans la grotte, le froid retire aussi 25 % aux dégâts de feu, dans les combats de l\'histoire compris', () => {
    expect(hakobe.grotte.meteo.elements).toEqual(hakobe.meteo.elements);
    for (const c of Object.values(hakobe.combats)) expect((c.meteoDe ? hakobe[c.meteoDe] : hakobe).meteo.elements.feu).toBe(0.75);
  });

  it('parmi toutes les attaques de Natsu, le Bracelet de feu ne renforce que le Souffle de feu', () => {
    const natsu = heros.find((h) => h.id === 'natsu');
    const EQ = Object.fromEntries(equipements.map((e) => [e.id, e]));
    const degats = (equipement, effet) => {
      const def = definitionCombat(natsu, { ...creerEtatHeros(natsu), niveau: 8, equipement }, EQ);
      const { unites } = creerCombat({ heros: [def], ennemis: [ennemis.find((e) => e.id === 'bandit')], actions, hasard: creerHasard(1) });
      return calculerDegats(unites[0], unites[1], effet, () => 0.5).montant;
    };
    const attaques = definitionCombat(natsu, { ...creerEtatHeros(natsu), niveau: 8 }, EQ).actions.filter((id) => actions[id].effet.type === 'degats');
    expect(attaques).toEqual(expect.arrayContaining(['coup_de_poing', 'poing_de_feu', 'poing_acier_dragon', 'souffle_de_feu']));
    const renforcees = attaques.filter((id) => degats(['bracelet_feu'], actions[id].effet) !== degats([], actions[id].effet));
    expect(renforcees).toEqual(['souffle_de_feu']);
  });

  it("les sorts de glace font toujours au moins la moitié de leur puissance, même contre l'esprit de Lucy", () => {
    const lucy = heros.find((h) => h.id === 'lucy');
    for (const [id, sort] of [['colosse_blesse', 'souffle_givre'], ['mini_yeti_frele', 'boule_de_neige']]) {
      const ennemi = ennemis.find((e) => e.id === id);
      for (const niveau of [4, 8]) {
        const { unites } = creerCombat({ heros: [definitionCombat(lucy, { ...creerEtatHeros(lucy), niveau }, {})], ennemis: [ennemi], actions, hasard: creerHasard(1) });
        const { effet } = actions[sort];
        expect(calculerDegats(unites[1], unites[0], effet, () => 0.5).montant).toBeGreaterThanOrEqual(Math.floor(ennemi.stats.magie * effet.puissance * 0.5));
      }
    }
  });

  it('le combat de Lucy et Tauros garde des mini-yétis plus doux que ceux de la montagne', () => {
    const [fort, frele] = ['mini_yeti', 'mini_yeti_frele'].map((id) => ennemis.find((e) => e.id === id));
    expect(hakobe.combats.colosse_2.ennemis).toEqual(['mini_yeti_frele', 'colosse_blesse', 'mini_yeti_frele']);
    expect(frele).toMatchObject({ nom: fort.nom, sprite: 'mini_yeti', xp: fort.xp });
    expect(frele.stats.force).toBeLessThan(fort.stats.force);
  });

  it('le Bracelet de feu ajoute 30 % aux dégâts magiques de feu de Natsu, pas à Poing de feu (physique)', () => {
    const natsu = heros.find((h) => h.id === 'natsu');
    const EQ = Object.fromEntries(equipements.map((e) => [e.id, e]));
    const def = definitionCombat(natsu, { ...creerEtatHeros(natsu), equipement: ['bracelet_feu'] }, EQ);
    const cible = { id: 'b', nom: 'B', stats: { pv: 100, defense: 0, esprit: 0 }, actions: [] };
    const { unites } = creerCombat({ heros: [{ ...def, stats: { ...def.stats, force: 100, magie: 100, chance: 0 } }], ennemis: [cible], actions, hasard: creerHasard(1) });
    const degats = (base, element) => calculerDegats(unites[0], unites[1], { base, puissance: 1, element }, () => 0.5).montant;
    expect([degats('force', 'feu'), degats('magie', 'feu'), degats('force'), degats('magie', 'glace')]).toEqual([100, 130, 100, 100]);
  });

  it("Lucy enlevée quitte l'équipe, garde son niveau et son équipement, et peut revenir", () => {
    chargerDonnees({ ...nouvellesDonnees(), equipe: ['natsu', 'happy', 'lucy'] });
    const avant = structuredClone(partie.heros.lucy);
    appliquerAction({ type: 'quitter', heros: 'lucy' });
    expect(partie.equipe).toEqual(['natsu', 'happy']);
    expect(partie.heros.lucy).toEqual(avant);
    appliquerAction({ type: 'rejoindre', heros: 'lucy' });
    expect(partie.equipe).toContain('lucy');
  });

  it('devant la guilde, Roméo, le cercle des héros et l’étreinte sont à des endroits libres, sans boucher la porte', () => {
    const D = hakobe.devantGuilde;
    const carte = { zones: ZONES_VILLE, obstacles: [] };
    for (const [x, z] of [D.romeo.position, D.etreinte, D.departMacao, D.departRomeo, ...D.places]) expect(bloque(x, z, carte, 0.3), `${x},${z}`).toBe(false);
    // On peut encore entrer dans la guilde sans parler à Roméo.
    const avecRomeo = { ...carte, obstacles: [{ x: D.romeo.position[0], z: D.romeo.position[1], r: 0.35 }] };
    expect(chemin({ x: 0, z: -35 }, { x: 0.4, z: POINTS_VILLE.porteGuilde.z + 0.1 }, avecRomeo, { limite: 30000 })).toBeTruthy();
    // Une place par héros de l'histoire (Macao est joué à part ; les autres équipes ne jouent pas cette scène).
    const autres = Object.values(guilde.equipes).flatMap((e) => e.membres ?? []);
    expect(D.places.length).toBeGreaterThanOrEqual(heros.filter((h) => !autres.includes(h.id)).length - 1);
  });

  it('entre le 3e combat et les retrouvailles, toute la guilde envoie vers Roméo au lieu de demander Macao', () => {
    const parlent = guilde.pnj.filter((p) => p.id !== 'romeo' && p.dialogueSi?.some((d) => d.si === 'disparition_macao'));
    expect(parlent.length).toBeGreaterThan(0);
    for (const p of parlent) {
      const ordre = p.dialogueSi.map((d) => d.si);
      expect(ordre.indexOf('mage_rentre'), p.id).toBeLessThan(ordre.indexOf('colosse_vaincu'));
      expect(ordre.indexOf('colosse_vaincu'), p.id).toBeGreaterThan(-1);
      expect(ordre.indexOf('colosse_vaincu'), p.id).toBeLessThan(ordre.indexOf('disparition_macao'));
    }
  });
});
