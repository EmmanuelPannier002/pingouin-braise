import { describe, expect, it } from 'vitest';
import { attribuerHeros, joueurDuHeros, normaliserRoles } from '../../src/progression/roles.js';

const TROIS = ['natsu', 'happy', 'lucy'];
const depart = { hote: 'natsu', invite: 'happy' };

describe('Qui joue quel personnage', () => {
  it('chaque héros a un joueur, et un nouveau va à celui qui en a le moins', () => {
    const c = normaliserRoles(depart, TROIS);
    expect(c.combat).toEqual({ natsu: 'hote', happy: 'invite', lucy: 'hote' });
    expect(normaliserRoles(c, [...TROIS, 'macao']).combat.macao).toBe('invite');
  });

  it('un clic ne change que ce héros : jamais d\'échange', () => {
    let c = attribuerHeros(depart, TROIS, 'lucy', 'invite');
    c = attribuerHeros(c, TROIS, 'natsu', 'invite');
    c = attribuerHeros(c, TROIS, 'happy', 'hote');
    expect(c.combat).toEqual({ natsu: 'invite', lucy: 'invite', happy: 'hote' });
    expect(c).toMatchObject({ hote: 'happy', invite: 'natsu' });
  });

  it("un joueur peut tout prendre : l'autre se promène avec un héros différent, et ça tient d'un lieu à l'autre", () => {
    let c = attribuerHeros(depart, TROIS, 'happy', 'hote');
    expect(c.combat).toEqual({ natsu: 'hote', happy: 'hote', lucy: 'hote' });
    expect(c.hote).toBe('happy');
    expect(c.invite).not.toBe('happy');
    c = normaliserRoles(c, TROIS);
    expect(Object.values(c.combat)).toEqual(['hote', 'hote', 'hote']);
    // Même quand l'équipe change.
    expect(normaliserRoles(c, ['natsu', 'happy']).combat).toMatchObject({ natsu: 'hote', happy: 'hote' });
  });

  it("celui dont le seul héros quitte l'équipe en retrouve un", () => {
    let c = attribuerHeros(depart, TROIS, 'lucy', 'invite');
    c = attribuerHeros(c, TROIS, 'happy', 'hote');
    expect(new Set(Object.values(normaliserRoles(c, ['natsu', 'happy']).combat).slice(0, 2))).toEqual(new Set(['hote', 'invite']));
  });

  it("attribuer un héros qui n'est pas encore dans l'équipe ne change pas la promenade", () => {
    const c = attribuerHeros(depart, ['natsu', 'happy'], 'lucy', 'invite');
    expect(c).toMatchObject({ hote: 'natsu', invite: 'happy', combat: { lucy: 'invite' } });
  });

  it('un héros enlevé retrouve son joueur en revenant, et personne ne reste sans personnage', () => {
    let c = attribuerHeros(depart, TROIS, 'lucy', 'invite');
    c = attribuerHeros(c, TROIS, 'happy', 'hote');
    expect(c.invite).toBe('lucy');
    const sansLucy = normaliserRoles(c, ['natsu', 'happy']);
    expect(new Set([sansLucy.hote, sansLucy.invite])).toEqual(new Set(['natsu', 'happy']));
    expect(normaliserRoles(sansLucy, TROIS).combat.lucy).toBe('invite');
  });

  it('dans tous les cas, on se promène avec un héros à soi, et jamais les deux avec le même', () => {
    for (const equipe of [['natsu', 'happy'], TROIS, [...TROIS, 'macao']]) {
      let c = normaliserRoles(depart, equipe);
      for (let k = 0; k < 200; k++) {
        c = attribuerHeros(c, equipe, equipe[(k * 7) % equipe.length], k % 3 ? 'invite' : 'hote');
        for (const role of ['hote', 'invite']) if (equipe.some((id) => c.combat[id] === role)) expect(c.combat[c[role]]).toBe(role);
        expect(c.hote).not.toBe(c.invite);
      }
    }
  });

  it('un clic suffit : on dirige aussitôt le héros pris, et on peut le rendre', () => {
    let c = attribuerHeros(depart, TROIS, 'lucy', 'invite');
    expect(c).toMatchObject({ hote: 'natsu', invite: 'lucy' });
    c = attribuerHeros(c, TROIS, 'lucy', 'hote');
    expect(c).toMatchObject({ hote: 'lucy', invite: 'happy' });
    // Déjà à lui, mais il se promenait avec Lucy.
    expect(attribuerHeros(c, TROIS, 'natsu', 'hote').hote).toBe('natsu');
    c = attribuerHeros(c, TROIS, 'lucy', 'invite');
    expect(c).toMatchObject({ hote: 'natsu', invite: 'lucy' });
  });

  it('sans choix, chacun joue le sien et l\'hôte joue les autres', () => {
    expect(joueurDuHeros(depart, 'happy')).toBe('invite');
    expect(joueurDuHeros(depart, 'lucy')).toBe('hote');
  });
});
