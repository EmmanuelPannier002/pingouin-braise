import { describe, expect, it } from 'vitest';
import { attribuerHeros, dirigerHeros, joueurDuHeros, normaliserRoles } from '../../src/progression/roles.js';

const TROIS = ['natsu', 'happy', 'lucy'];
const depart = { hote: 'natsu', invite: 'happy' };

describe('Qui joue quel personnage', () => {
  it('chaque héros a un joueur, et un nouveau va à celui qui en a le moins', () => {
    const c = normaliserRoles(depart, TROIS);
    expect(c.combat).toEqual({ natsu: 'hote', happy: 'invite', lucy: 'hote' });
    expect(normaliserRoles(c, [...TROIS, 'macao']).combat.macao).toBe('invite');
  });

  it("donner son seul héros à l'autre : on échange", () => {
    const c = attribuerHeros(depart, ['natsu', 'happy'], 'natsu', 'invite');
    expect(c).toEqual({ hote: 'happy', invite: 'natsu', combat: { natsu: 'invite', happy: 'hote' } });
  });

  it("prendre le seul héros de l'autre : il reçoit celui avec lequel on se promenait", () => {
    const c = attribuerHeros(depart, TROIS, 'happy', 'hote');
    expect(c.combat).toEqual({ natsu: 'invite', happy: 'hote', lucy: 'hote' });
    expect(c.invite).toBe('natsu');
    expect(c.combat[c.hote]).toBe('hote');
  });

  it('un héros enlevé retrouve son joueur en revenant, et personne ne reste sans personnage', () => {
    let c = attribuerHeros(depart, TROIS, 'lucy', 'invite');
    c = attribuerHeros(c, TROIS, 'happy', 'hote');
    expect(c.invite).toBe('lucy');
    const sansLucy = normaliserRoles(c, ['natsu', 'happy']);
    expect(new Set([sansLucy.hote, sansLucy.invite])).toEqual(new Set(['natsu', 'happy']));
    expect(normaliserRoles(sansLucy, TROIS).combat.lucy).toBe('invite');
  });

  it('dans tous les cas, chacun se promène avec un héros à lui', () => {
    for (const equipe of [['natsu', 'happy'], TROIS, [...TROIS, 'macao']]) {
      let c = normaliserRoles(depart, equipe);
      for (let k = 0; k < 200; k++) {
        c = attribuerHeros(c, equipe, equipe[(k * 7) % equipe.length], k % 3 ? 'invite' : 'hote');
        expect(c.combat[c.hote]).toBe('hote');
        expect(c.combat[c.invite]).toBe('invite');
      }
    }
  });

  it("on ne dirige que ses propres héros", () => {
    expect(dirigerHeros(depart, TROIS, 'lucy', 'hote').hote).toBe('lucy');
    expect(dirigerHeros(depart, TROIS, 'happy', 'hote').hote).toBe('natsu');
  });

  it('sans choix, chacun joue le sien et l\'hôte joue les autres', () => {
    expect(joueurDuHeros(depart, 'happy')).toBe('invite');
    expect(joueurDuHeros(depart, 'lucy')).toBe('hote');
  });
});
