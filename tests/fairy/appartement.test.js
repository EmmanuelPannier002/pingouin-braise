import { describe, expect, it } from 'vitest';
import ville from '../../content/fairy/ville.json';
import monde from '../../content/fairy/monde.json';
import { bloque, chemin } from '../../src/engine/collisions.js';
import { PLAN_APPARTEMENT as P } from '../../src/worlds/fairy/appartementLucy.js';
import { normaliserRoles } from '../../src/progression/roles.js';
import { objectifActuel } from '../../src/worlds/fairy/objectifs.js';
import { chargerDonnees, exporterDonnees, nouvellesDonnees, partie } from '../../src/worlds/fairy/partie.js';

const A = ville.appartement;

describe("L'appartement de Lucy", () => {
  const S = P.salle;
  const carte = { zones: [{ x1: S.x1 + 0.5, z1: S.z1 + 0.6, x2: S.x2 - 0.5, z2: S.z2 + 1.2 }], obstacles: P.obstacles };
  const [x, z] = P.entree;

  it('chacun a sa place dans la scène, et peut rejoindre la porte ensuite', () => {
    for (const id of A.habitants) {
      const [px, pz] = P.places[id];
      expect(bloque(px, pz, carte, 0.3), id).toBe(false);
      expect(chemin({ x: px, z: pz }, { x, z }, carte), id).toBeTruthy();
    }
  });

  it('on peut aller aux cartons, au roman et à la cheminée', () => {
    for (const [bx, bz] of [[4.1, 2.4], [-4, 3.9], [P.tableBasse.x, P.tableBasse.z + 1.1], [P.cheminee.x, P.cheminee.z + 1.2]]) {
      expect(chemin({ x, z }, { x: bx, z: bz }, carte), `${bx},${bz}`).toBeTruthy();
      expect(bloque(bx, bz, carte, 0.3), `${bx},${bz}`).toBe(false);
    }
  });

  it('à 2, celui qui se promenait avec Macao prend un des trois amis, différent de celui de son ami', () => {
    const choix = { hote: 'mauvefeu', invite: 'natsu', combat: { mauvefeu: 'hote', natsu: 'invite', happy: 'invite', lucy: 'invite' } };
    const chezLucy = normaliserRoles(choix, A.habitants);
    expect(A.habitants).toContain(chezLucy.hote);
    expect(A.habitants).toContain(chezLucy.invite);
    expect(chezLucy.hote).not.toBe(chezLucy.invite);
    expect(choix.hote).toBe('mauvefeu');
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
    expect(partie.equipe).toEqual(ancienne.equipe);
    expect(exporterDonnees().guilde).toEqual(ancienne.guilde);
    expect(objectifActuel(monde.objectifs, partie.histoire).texte).toContain('Lucy');
    expect(objectifActuel(monde.objectifs, { ...partie.histoire, appartement_lucy: true })?.texte ?? '').not.toContain('Lucy');
  });
});
