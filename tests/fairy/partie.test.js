import { describe, expect, it } from 'vitest';
import ville from '../../content/fairy/ville.json';
import { appliquerAction, chargerDonnees, debutAJouer, derniereAuberge, donneesPartieCreee, etalage, exporterDonnees, nouvellesDonnees, partie, seReposer, subirGameOver } from '../../src/worlds/fairy/partie.js';

const textes = { repose: 'Reposés ({prix})', pasAssez: 'Pas assez ({prix})', enForme: 'En forme' };

describe('Partie : auberge et game over', () => {
  it("dormir à l'auberge retient le lieu (on y reprendra la partie)", () => {
    chargerDonnees(nouvellesDonnees());
    expect(derniereAuberge()).toBeNull();
    partie.heros.natsu = { ...partie.heros.natsu, pv: 1 };
    expect(seReposer(100, textes, 'hargeon').ok).toBe(true);
    expect(derniereAuberge()).toBe('hargeon');
  });

  it("parler à l'aubergiste suffit pour y revenir, même en pleine forme ou sans assez de joyaux", () => {
    chargerDonnees(nouvellesDonnees());
    expect(seReposer(100, textes, 'hargeon')).toEqual({ ok: false, texte: 'En forme' });
    expect(derniereAuberge()).toBe('hargeon');
    partie.heros.natsu = { ...partie.heros.natsu, pv: 1 };
    partie.guilde = { ...partie.guilde, joyaux: 0 };
    expect(seReposer(100, textes, 'magnolia').ok).toBe(false);
    expect(derniereAuberge()).toBe('magnolia');
    expect(partie.heros.natsu.pv).toBe(1);
  });

  it("l'auberge remplace le point de sauvegarde de la lacryma (le dernier touché compte)", () => {
    chargerDonnees(nouvellesDonnees());
    partie.histoire = { ...partie.histoire, point_controle: 'bateau' };
    seReposer(100, textes, 'hargeon');
    expect(partie.histoire.point_controle).toBeNull();
  });

  it('game over : -10 % des joyaux, équipe soignée', () => {
    chargerDonnees(nouvellesDonnees());
    partie.guilde = { ...partie.guilde, joyaux: 1234 };
    const pvMax = partie.heros.natsu.pv;
    partie.heros.natsu = { ...partie.heros.natsu, pv: 0 };
    expect(subirGameOver()).toBe(123);
    expect(partie.guilde.joyaux).toBe(1111);
    expect(partie.heros.natsu.pv).toBe(pvMax);
  });
});

describe('Partie : mana après un combat', () => {
  it('chaque héros récupère 35 % de ses PM max, pas plus que sa jauge', async () => {
    const { finDeCombat } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    const pmMax = partie.heros.natsu.pm;
    const etatCombat = { issue: 'victoire', unites: [{ camp: 'heros', modele: 'natsu', pv: 50, pm: 0, statuts: {} }] };
    finDeCombat(etatCombat, []);
    expect(partie.heros.natsu.pm).toBe(Math.round(pmMax * 0.35));
    finDeCombat({ ...etatCombat, unites: [{ ...etatCombat.unites[0], pm: 5 }] }, []);
    expect(partie.heros.natsu.pm).toBe(5 + Math.round(pmMax * 0.35));
    finDeCombat({ ...etatCombat, unites: [{ ...etatCombat.unites[0], pm: pmMax - 3 }] }, []);
    expect(partie.heros.natsu.pm).toBe(pmMax);
  });
});

describe('Partie : soin après un combat', () => {
  const unite = (modele, pv, statuts = {}) => ({ camp: 'heros', modele, pv, pm: 0, statuts });

  it('après une victoire, chaque héros récupère 15 % de ses PV max, pas plus', async () => {
    const { finDeCombat } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    const natsuMax = partie.heros.natsu.pv;
    const happyMax = partie.heros.happy.pv;
    finDeCombat({ issue: 'victoire', unites: [unite('natsu', 10), unite('happy', 0)] }, []);
    expect(partie.heros.natsu.pv).toBe(10 + Math.round(natsuMax * 0.15));
    // Un héros K.O. se relève avec 1 PV, puis reçoit le soin.
    expect(partie.heros.happy.pv).toBe(1 + Math.round(happyMax * 0.15));
    finDeCombat({ issue: 'victoire', unites: [unite('natsu', natsuMax - 1), unite('happy', happyMax)] }, []);
    expect(partie.heros.natsu.pv).toBe(natsuMax);
    expect(partie.heros.happy.pv).toBe(happyMax);
  });

  // À la fuite, la scène de combat laisse l'état sans issue (`null`) : ni victoire, ni défaite.
  it.each([null, 'defaite'])('sans victoire (%s), ni PV ni PM rendus', async (issue) => {
    const { finDeCombat } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    const lucyAvant = { ...partie.heros.lucy, pv: 7, pm: 2 };
    partie.heros.lucy = lucyAvant;
    finDeCombat({ issue, unites: [{ ...unite('natsu', 10), pm: 4 }, unite('happy', 0)] }, []);
    expect(partie.heros.natsu).toMatchObject({ pv: 10, pm: 4 });
    // Un héros K.O. se relève avec 1 PV, sans rien de plus ; ceux qui n'y étaient pas ne changent pas.
    expect(partie.heros.happy).toMatchObject({ pv: 1, pm: 0 });
    expect(partie.heros.lucy).toEqual(lucyAvant);
  });

  it("soigne aussi un héros malade et Lucy avant qu'elle rejoigne l'équipe", async () => {
    const { finDeCombat } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    const natsuMax = partie.heros.natsu.pv;
    const lucyMax = partie.heros.lucy.pv;
    expect(partie.equipe).not.toContain('lucy');
    partie.heros.natsu = { ...partie.heros.natsu, pv: 5 };
    finDeCombat({ issue: 'victoire', unites: [unite('natsu', 5, { malade: 99 }), unite('lucy', 5)] }, []);
    expect(partie.heros.natsu.pv).toBe(5 + Math.round(natsuMax * 0.15));
    expect(partie.heros.lucy.pv).toBe(5 + Math.round(lucyMax * 0.15));
  });
});

describe('Partie : Lucy', () => {
  it('avant le bateau, Lucy est soignée mais reste à son niveau (niveau 1)', async () => {
    const { preparerLucy } = await import('../../src/worlds/fairy/partie.js');
    chargerDonnees(nouvellesDonnees());
    partie.heros.happy = { ...partie.heros.happy, xp: 5000, niveau: 4 };
    partie.heros.lucy = { ...partie.heros.lucy, pv: 1 };
    preparerLucy();
    expect(partie.heros.lucy.niveau).toBe(1);
    expect(partie.heros.lucy.pv).toBeGreaterThan(1);
  });

  it("anciennes sauvegardes : Lucy (pas encore dans l'équipe) repart du niveau 1, l'histoire ne recule pas", () => {
    const d = nouvellesDonnees();
    d.histoire = { version_hargeon: 2, imposteur_hargeon: 'enlevement' };
    d.heros.lucy = { ...d.heros.lucy, niveau: 3, xp: 900 };
    chargerDonnees(d);
    expect(partie.heros.lucy.niveau).toBe(1);
    expect(partie.heros.lucy.equipement).toEqual(d.heros.lucy.equipement);
    expect(partie.histoire.imposteur_hargeon).toBe('enlevement');
  });

  it('anciennes sauvegardes arrêtées dans les ruines : Lucy fait déjà équipe', () => {
    const d = nouvellesDonnees();
    d.histoire = { version_hargeon: 3, imposteur_hargeon: 'ruines' };
    d.equipe = ['natsu', 'happy'];
    chargerDonnees(d);
    expect(partie.equipe).toContain('lucy');
  });
});

describe("Partie : niveaux des esprits", () => {
  const charger = async () => (await import('../../src/worlds/fairy/partie.js'));
  const combat = (apparus, issue = 'victoire') => ({ issue, apparus, unites: [{ camp: 'heros', modele: 'lucy', pv: 50, pm: 0, statuts: {} }] });

  it("l'esprit apparu gagne la même expérience que Lucy, sans la dépasser, et c'est sauvegardé", async () => {
    const { exporterDonnees, finDeCombat } = await charger();
    chargerDonnees(nouvellesDonnees());
    expect(partie.esprits).toEqual({ aquarius: { niveau: 1, xp: 0 } });
    finDeCombat(combat([]), [{ xp: 100 }]);
    finDeCombat(combat(['aquarius'], 'defaite'), [{ xp: 100 }]);
    expect(partie.esprits.aquarius.xp).toBe(0);
    const bilan = finDeCombat(combat(['aquarius']), [{ xp: 250 }]);
    expect(partie.heros.lucy.niveau).toBe(1);
    expect(bilan.map((b) => b.id)).toEqual(['lucy', 'aquarius']);
    finDeCombat(combat(['aquarius']), [{ xp: 49 }]);
    expect(partie.esprits.aquarius).toEqual({ niveau: 1, xp: 299 });
    finDeCombat(combat(['aquarius']), [{ xp: 1 }]);
    expect(partie.heros.lucy.niveau).toBe(2);
    expect(partie.esprits.aquarius).toEqual({ niveau: 2, xp: 300 });
    const copie = exporterDonnees();
    chargerDonnees(nouvellesDonnees());
    chargerDonnees(copie);
    expect(partie.esprits.aquarius).toEqual({ niveau: 2, xp: 300 });
  });

  it("une clé trouvée, ou déjà possédée dans une ancienne sauvegarde, donne un esprit au niveau de Lucy", async () => {
    const { appliquerAction } = await charger();
    const { esprits: _, ...ancienne } = nouvellesDonnees();
    ancienne.heros.lucy = { ...ancienne.heros.lucy, niveau: 3, xp: 1300 };
    chargerDonnees(ancienne);
    expect(partie.esprits).toEqual({ aquarius: { niveau: 3, xp: 900 } });
    appliquerAction({ type: 'garantirCle', heros: 'lucy', cle: 'cle_tonnecorne' });
    expect(partie.esprits.tonnecorne).toEqual({ niveau: 3, xp: 900 });
    expect(partie.heros.lucy.equipement).not.toContain('cle_aquarius');
  });

  it("le bilan annonce ce que chaque niveau débloque, avec l'état d'avant le combat", async () => {
    const { finDeCombat } = await charger();
    const d = nouvellesDonnees();
    d.heros.lucy = { ...d.heros.lucy, niveau: 4, xp: 5500 };
    chargerDonnees(d);
    const [lucy] = finDeCombat(combat([]), [{ xp: 200 }]);
    expect(lucy).toMatchObject({ niveau: 5, restant: 4300, avant: { niveau: 4, pv: 50 } });
    expect(lucy.avant.part).toBeCloseTo(2700 / 2800);
    expect(lucy.debloque).toHaveLength(1);
    expect(lucy.debloque[0].detail).toContain("Lucy peut maintenant porter 2 clés d'or et 2 clés d'argent");
    // Le niveau suivant n'existe pas : rien à annoncer au combat d'après.
    expect(finDeCombat(combat([]), [{ xp: 200 }])[0]).toMatchObject({ montees: [], debloque: [] });
  });

  it("anciennes sauvegardes : les bracelets de Happy retournent dans le sac", () => {
    const d = nouvellesDonnees();
    d.heros.happy = { ...d.heros.happy, pv: 130, equipement: ['bracelet_vitalite', 'pin_force'] };
    chargerDonnees(d);
    expect(partie.heros.happy).toMatchObject({ pv: 70, equipement: ['pin_force'] });
    expect(partie.objets.bracelet_vitalite).toBe(1);
  });

  it("anciennes sauvegardes : Lucy reçoit son fouet et Macao sa cigarette, une seule fois", () => {
    const d = nouvellesDonnees();
    d.heros.lucy = { ...d.heros.lucy, equipement: ['cle_plue'] };
    d.objets = { ...d.objets, cle_aquarius: 1 };
    d.heros.mauvefeu = { ...d.heros.mauvefeu, equipement: [] };
    chargerDonnees(d);
    expect(partie.heros.lucy.equipement).toEqual(['cle_plue', 'fouet_use']);
    expect(partie.heros.mauvefeu.equipement).toEqual(['cigarette_macao']);
    // Rangé dans le sac puis rechargé : il y reste, sans doublon.
    appliquerAction({ type: 'desequiper', heros: 'lucy', objet: 'fouet_use' });
    chargerDonnees(JSON.parse(JSON.stringify(partie)));
    expect(partie.heros.lucy.equipement).toEqual(['cle_plue']);
    expect(partie.objets.fouet_use).toBe(1);
  });

  it("anciennes sauvegardes : Lucy reçoit la clé de Plue si elle ne l'a jamais eue, même si la partie porte la dernière version", () => {
    const avec = (equipement, histoire, objets = {}) => {
      const d = nouvellesDonnees();
      d.heros.lucy = { ...d.heros.lucy, equipement };
      Object.assign(d, { histoire, objets });
      chargerDonnees(d);
      return partie.heros.lucy.equipement;
    };
    expect(avec(['cle_aquarius'], {})).toContain('cle_plue'); // d'avant les versions
    expect(avec(['cle_aquarius'], nouvellesDonnees().histoire)).toContain('cle_plue');
    // La place d'argent est prise : dans le sac.
    expect(avec(['cle_aquarius', 'cle_horologium'], nouvellesDonnees().histoire)).not.toContain('cle_plue');
    expect(partie.objets.cle_plue).toBe(1);
    // Retirée exprès : elle reste dans le sac, sans doublon.
    expect(avec(['cle_aquarius'], nouvellesDonnees().histoire, { cle_plue: 1 })).not.toContain('cle_plue');
    expect(partie.objets.cle_plue).toBe(1);
  });

  it('une sauvegarde sans version profite des mises à jour de Hargeon', () => {
    const d = nouvellesDonnees();
    d.histoire = { imposteur_hargeon: 'enlevement' };
    chargerDonnees(d);
    expect(partie.histoire.imposteur_hargeon).toBe('acceptee');
  });

  it("à deux, l'invité ne compte pas deux fois un combat que l'hôte a déjà enregistré", async () => {
    const { exporterDonnees, finDeCombat, revenirAvantCombat } = await charger();
    chargerDonnees(nouvellesDonnees());
    const avant = exporterDonnees();
    finDeCombat(combat([]), [{ xp: 100 }]);
    revenirAvantCombat(avant);
    finDeCombat(combat([]), [{ xp: 100 }]);
    expect(partie.heros.lucy.xp).toBe(100);
  });

  it("au niveau 5, Lucy porte deux clés d'or : la nouvelle ne remplace pas l'autre", async () => {
    const { appliquerAction } = await charger();
    const d = nouvellesDonnees();
    d.heros.lucy = { ...d.heros.lucy, niveau: 5, xp: 5600 };
    chargerDonnees(d);
    appliquerAction({ type: 'garantirCle', heros: 'lucy', cle: 'cle_tonnecorne' });
    expect(partie.heros.lucy.equipement).toEqual(expect.arrayContaining(['cle_aquarius', 'cle_tonnecorne']));
  });
});

describe('Partie commencée avant la mana fixe', () => {
  it('garde tout, reçoit les nouvelles techniques, et repart une seule fois avec sa mana pleine', async () => {
    const { equipeDeCombat } = await import('../../src/worlds/fairy/partie.js');
    const d = nouvellesDonnees();
    d.equipe = ['natsu', 'happy', 'lucy'];
    d.heros.natsu = { ...d.heros.natsu, niveau: 5, xp: 6000, pv: 150, pm: 54 };
    d.heros.happy = { ...d.heros.happy, niveau: 4, xp: 3000, pv: 90, pm: 10 };
    d.heros.lucy = { ...d.heros.lucy, niveau: 5, xp: 6000, pv: 100, pm: 128 };
    d.objets = { ether: 4, ether_plus: 2 };
    delete d.histoire.version_mana;
    const avant = structuredClone(d);
    chargerDonnees(d);
    expect(partie.heros.natsu).toMatchObject({ niveau: 5, xp: 6000, pv: 150, pm: 100 });
    expect(partie.heros.happy).toEqual({ ...avant.heros.happy, pm: 100 });
    expect(partie.objets).toMatchObject(avant.objets);
    expect(partie.heros.lucy).toMatchObject({ niveau: 5, xp: 6000, pv: 100, pm: 120, equipement: avant.heros.lucy.equipement });
    const [natsu, happy] = equipeDeCombat();
    expect(natsu.actions).toContain('poing_acier_dragon');
    expect(natsu.menus[1].actions).toEqual(['poing_acier_dragon']);
    expect(happy.actions).toContain('levitation');
    // Rechargée ensuite, la partie garde la mana qu'il lui reste.
    const suite = structuredClone(partie);
    suite.heros.natsu.pm = 7;
    chargerDonnees(suite);
    expect(partie.heros.natsu.pm).toBe(7);
  });
});

describe('arrivage de clés après le mont Hakobe', () => {
  const marchand = ville.magasinEquipement.personnages.find((p) => p.id === 'marchand_equipement');
  const cles = ['cle_kross', 'cle_lyra', 'cle_cancer'];

  it("n'arrive qu'une fois la mission accomplie, y compris dans une partie qui l'avait déjà finie", () => {
    const d = nouvellesDonnees();
    chargerDonnees(d);
    expect(etalage(marchand).articles).not.toEqual(expect.arrayContaining(cles));
    chargerDonnees({ ...d, guilde: { ...d.guilde, accomplies: ['disparition_macao'] } });
    expect(etalage(marchand).articles).toEqual([...marchand.articles, ...cles]);
  });

  it('acheter la clé de Cancer le fait arriver au niveau de Lucy', () => {
    const d = nouvellesDonnees();
    chargerDonnees({ ...d, guilde: { ...d.guilde, joyaux: 20000 }, heros: { ...d.heros, lucy: { ...d.heros.lucy, niveau: 5 } } });
    expect(partie.esprits.cancer).toBeUndefined();
    expect(appliquerAction({ type: 'acheter', objet: 'cle_cancer' }).ok).toBe(true);
    expect(partie.esprits.cancer.niveau).toBe(5);
  });
});

describe('Partie : scène du début, devant la guilde', () => {
  it('se joue dans une partie qui vient d’être créée, une seule fois', () => {
    chargerDonnees(donneesPartieCreee());
    expect(debutAJouer()).toBe(true);
    // Page rechargée avant la fin de la scène : elle se rejoue.
    chargerDonnees(exporterDonnees());
    expect(debutAJouer()).toBe(true);
    appliquerAction({ type: 'histoire', cle: 'debut', valeur: 'vu' });
    chargerDonnees(exporterDonnees());
    expect(debutAJouer()).toBe(false);
  });

  it('ne se joue jamais dans une partie déjà commencée, même juste après sa création', () => {
    chargerDonnees(nouvellesDonnees());
    expect(debutAJouer()).toBe(false);
    const { histoire: _, ...sansHistoire } = nouvellesDonnees();
    chargerDonnees(sansHistoire);
    expect(debutAJouer()).toBe(false);
  });
});

describe('Partie commencée avant la règle « un seul exemplaire du même pin »', () => {
  it('rien ne se perd : les pins en trop vont dans le sac, une seule fois, et les PV suivent le nouveau maximum', () => {
    const d = nouvellesDonnees();
    d.objets = { pin_force: 1 };
    d.heros.happy = { ...d.heros.happy, pv: 170, equipement: Array(5).fill('pin_endurance') };
    d.heros.natsu = { ...d.heros.natsu, equipement: ['pin_force', 'pin_force', 'pin_garde', 'bracelet_pierre', 'bracelet_pierre'] };
    chargerDonnees(d);
    const verifier = () => {
      expect(partie.heros.happy.equipement).toEqual(['pin_endurance']);
      expect(partie.heros.happy.pv).toBe(90);
      expect(partie.heros.natsu.equipement).toEqual(['pin_force', 'pin_garde', 'bracelet_pierre', 'bracelet_pierre']);
      expect(partie.objets).toMatchObject({ pin_endurance: 4, pin_force: 2 });
    };
    verifier();
    chargerDonnees(exporterDonnees());
    verifier();
  });
});
