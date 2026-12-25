import { describe, expect, it } from 'vitest';
import foret from '../../content/fairy/foret.json';
import guilde from '../../content/fairy/guilde.json';
import hakobe from '../../content/fairy/hakobe.json';
import hargeon from '../../content/fairy/hargeon.json';
import missions from '../../content/fairy/missions.json';
import ville from '../../content/fairy/ville.json';
import { destinataires, regards, repondAuNom } from '../../src/engine/regards.js';

const directions = (lignes, index, presents) => Object.fromEntries(regards(lignes, index, presents).map((r) => [r.personnage.id ?? r.personnage.nom, r.direction]));

describe('regards pendant les dialogues', () => {
  const lignes = [
    { qui: 'Natsu', texte: '…' },
    { qui: 'Lucy', texte: '…' },
    { qui: 'Lucy', texte: '…' },
    { qui: 'Happy', a: 'Natsu', texte: '…' },
    { qui: 'Lucy', a: '', texte: '(…)' },
    { qui: 'Lucy', a: ['Natsu', 'Happy'], texte: '…' },
  ];
  const presents = [
    { nom: 'Natsu', x: 0, z: 0 },
    { nom: 'Happy', x: 0, z: 1 },
    { nom: 'Lucy', x: 3, z: 0.5 },
  ];

  it('on répond à celui qui vient de parler, sauf si la réplique dit à qui elle s’adresse', () => {
    expect(lignes.map((_, i) => destinataires(lignes, i))).toEqual([['Lucy'], ['Natsu'], ['Natsu'], ['Natsu'], [], ['Natsu', 'Happy']]);
    expect(destinataires([{ qui: 'Natsu', texte: '…' }], 0)).toEqual([]);
  });

  it('celui qui parle et ceux à qui il parle se font face ; une pensée ne tourne personne', () => {
    expect(directions(lignes, 0, presents)).toEqual({ Natsu: 'droite', Lucy: 'gauche' });
    expect(directions(lignes, 3, presents)).toEqual({ Happy: 'haut', Natsu: 'bas' });
    expect(directions(lignes, 4, presents)).toEqual({});
    expect(directions(lignes, 5, presents)).toEqual({ Lucy: 'gauche', Natsu: 'droite', Happy: 'droite' });
  });

  it('un absent ne fait tourner personne', () => {
    expect(directions(lignes, 0, presents.slice(0, 2))).toEqual({});
  });

  it('un groupe parle d’une seule voix, et un nom peut être abrégé', () => {
    const fans = [-2, 2].map((x) => ({ id: `fan${x}`, nom: 'Admiratrice', voix: 'Filles', x, z: 0 }));
    expect(directions([{ qui: 'Filles', a: 'Lucy' }], 0, [...fans, { nom: 'Lucy', x: 0, z: 0.5 }])).toEqual({ 'fan-2': 'droite', fan2: 'gauche', Lucy: 'haut' });
    expect(repondAuNom({ nom: 'Barbak, le chef des bandits' }, 'Barbak')).toBe(true);
    expect(repondAuNom({ nom: 'Borate' }, 'Bora')).toBe(false);
  });

  it('un message neutre du jeu ne fait tourner personne, et on ne lui répond pas', () => {
    const lignes = [{ qui: 'Lucy', texte: 'a' }, { qui: '', texte: 'Lucy a obtenu une clé.' }, { qui: 'Natsu', texte: 'b' }];
    expect(destinataires(lignes, 1)).toEqual([]);
    expect(destinataires(lignes, 2)).toEqual(['Lucy']);
  });

  it('dans l’histoire, une réplique s’adresse toujours à quelqu’un qui parle quelque part', () => {
    const repliques = [];
    const chercher = (o) => {
      if (!o || typeof o !== 'object') return;
      if (o.qui && o.texte) repliques.push(o);
      Object.values(o).forEach(chercher);
    };
    [foret, guilde, hakobe, hargeon, missions, ville].forEach(chercher);
    const voix = new Set(repliques.map((l) => l.qui));
    for (const l of repliques) for (const nom of [l.a ?? []].flat().filter(Boolean)) expect(voix.has(nom) && nom !== l.qui, `${l.qui} à ${nom}`).toBe(true);
  });
});
