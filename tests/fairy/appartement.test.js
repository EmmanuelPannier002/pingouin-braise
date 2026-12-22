import { describe, expect, it } from 'vitest';
import equipements from '../../content/fairy/equipements.json';
import ville from '../../content/fairy/ville.json';
import monde from '../../content/fairy/monde.json';
import { bloque, chemin } from '../../src/engine/collisions.js';
import { PLAN_APPARTEMENT as P } from '../../src/worlds/fairy/appartementLucy.js';
import { normaliserRoles } from '../../src/progression/roles.js';
import { objectifActuel } from '../../src/worlds/fairy/objectifs.js';
import { changerEquipe, chargerDonnees, equipePrincipale, exporterDonnees, nouvellesDonnees, partie, quitterMage, rejoindreEquipe } from '../../src/worlds/fairy/partie.js';

const A = ville.appartement;
const PIN = 'pin_garde';

describe("L'appartement de Lucy", () => {
  const carte = { zones: P.zones, obstacles: P.obstacles };
  const [x, z] = P.entree;

  it('chacun a sa place dans la scène, et peut rejoindre la porte ensuite', () => {
    for (const id of A.habitants) {
      const [px, pz] = P.places[id];
      expect(bloque(px, pz, carte, 0.3), id).toBe(false);
      expect(chemin({ x: px, z: pz }, { x, z }, carte), id).toBeTruthy();
    }
  });

  it('on peut aller aux cartons, au bureau, à la cheminée et à la baignoire (par la porte)', () => {
    for (const [bx, bz] of [[4.1, 2.4], [-4, 3.9], [P.bureau.x, P.bureau.z + 0.95], [P.baignoire.x, P.baignoire.z + 1.2], [P.cheminee.x, P.cheminee.z + 1.2]]) {
      expect(chemin({ x, z }, { x: bx, z: bz }, carte), `${bx},${bz}`).toBeTruthy();
      expect(bloque(bx, bz, carte, 0.3), `${bx},${bz}`).toBe(false);
    }
  });

  it("Macao quitte l'équipe une seule fois : il garde son niveau et sa cigarette, le reste revient dans le sac", () => {
    const d = nouvellesDonnees();
    d.equipe = ['mauvefeu', 'natsu', 'happy', 'lucy'];
    d.heros.mauvefeu = { ...d.heros.mauvefeu, niveau: 5, equipement: ['cigarette_macao', PIN] };
    d.histoire = { ...d.histoire, colosse_vaincu: true };
    chargerDonnees(d);
    expect(partie.equipe).toContain('mauvefeu'); // la quête n'est pas finie : il est encore là
    const avant = partie.objets[PIN] ?? 0;
    quitterMage();
    expect(partie.equipe).toEqual(['natsu', 'happy', 'lucy']);
    expect(partie.heros.mauvefeu.niveau).toBe(5);
    expect(partie.heros.mauvefeu.equipement).toEqual(['cigarette_macao']);
    expect(partie.objets[PIN]).toBe(avant + 1);
    quitterMage();
    expect(partie.objets[PIN]).toBe(avant + 1);
    // S'il revient un jour dans l'histoire, recharger la partie ne le fait pas repartir.
    rejoindreEquipe('mauvefeu');
    chargerDonnees({ ...exporterDonnees(), histoire: { ...exporterDonnees().histoire, mage_rentre: true } });
    expect(partie.equipe).toContain('mauvefeu');
  });

  it("chargée pendant la mission de Shadow Gear : Macao quitte l'équipe qui attend, Shadow Gear reste entière", () => {
    const d = nouvellesDonnees();
    d.equipe = ['natsu', 'happy', 'lucy', 'mauvefeu'];
    d.histoire = { ...d.histoire, lucy_membre: true, colosse_vaincu: true };
    chargerDonnees(d);
    changerEquipe('shadow_gear');
    const membres = [...partie.equipe];
    const s = exporterDonnees();
    chargerDonnees({ ...s, histoire: { ...s.histoire, mage_rentre: true } });
    expect(partie.equipe).toEqual(membres);
    expect(equipePrincipale()).toEqual(['natsu', 'happy', 'lucy']);
    changerEquipe(null);
    expect(partie.equipe).toEqual(['natsu', 'happy', 'lucy']);
  });

  it('à 2, celui qui se promenait avec Macao prend un des trois amis, différent de celui de son ami', () => {
    const choix = { hote: 'mauvefeu', invite: 'natsu', combat: { mauvefeu: 'hote', natsu: 'invite', happy: 'invite', lucy: 'invite' } };
    const apres = normaliserRoles(choix, A.habitants);
    expect(A.habitants).toContain(apres.hote);
    expect(apres.invite).toBe('natsu');
    expect(apres.hote).not.toBe('natsu');
    // Au combat aussi, chacun garde au moins un des trois.
    expect(new Set(A.habitants.map((id) => apres.combat[id]))).toEqual(new Set(['hote', 'invite']));
  });

  it('seuls Natsu, Lucy et Happy parlent dans les scènes', () => {
    for (const l of Object.values(A.scenes).flat()) expect(['Natsu', 'Lucy', 'Happy']).toContain(l.qui);
  });

  it("une partie où la quête d'Hakobe est déjà finie reste entière, et l'objectif mène chez Lucy", () => {
    const d = nouvellesDonnees();
    const ancienne = {
      ...d,
      equipe: ['natsu', 'happy', 'lucy', 'mauvefeu'],
      guilde: { ...d.guilde, joyaux: 9000, accomplies: ['imposteur_hargeon', 'disparition_macao'] },
      histoire: { ...d.histoire, imposteur_hargeon: 'terminee', lucy_membre: true, disparition_macao: 'annoncee', colosse_vaincu: true, mage_rentre: true },
    };
    chargerDonnees(structuredClone(ancienne));
    expect(partie.equipe).toEqual(['natsu', 'happy', 'lucy']); // Macao est resté avec son fils
    expect(partie.histoire).toMatchObject(ancienne.histoire);
    expect(exporterDonnees().guilde).toEqual(ancienne.guilde);
    expect(objectifActuel(monde.objectifs, partie.histoire).texte).toContain('Lucy');
    expect(objectifActuel(monde.objectifs, { ...partie.histoire, appartement_lucy: true })?.texte ?? '').not.toContain('Lucy');
  });
});
