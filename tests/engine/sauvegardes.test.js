import { describe, expect, it } from 'vitest';
import { chargerPartie, copierPartie, creerPartie, enregistrerPartie, listerParties, nouvelIdentifiant, supprimerPartie } from '../../src/engine/sauvegardes.js';

function faux() {
  const d = {};
  return { getItem: (k) => d[k] ?? null, setItem: (k, v) => (d[k] = v) };
}

describe('sauvegardes des parties', () => {
  it('chaque partie a sa propre sauvegarde', () => {
    const s = faux();
    const a = creerPartie({ monde: 'fairy', nom: 'Solo', mode: 'solo', donnees: { joyaux: 1 } }, s);
    const b = creerPartie({ monde: 'fairy', nom: 'Avec mon frère', mode: 'duo', donnees: { joyaux: 2 } }, s);
    creerPartie({ monde: 'ile', nom: 'Autre monde', mode: 'solo', donnees: {} }, s);
    expect(listerParties('fairy', s).map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
    enregistrerPartie(b.id, { donnees: { joyaux: 50 } }, s);
    expect(chargerPartie(a.id, s).donnees.joyaux).toBe(1);
    expect(chargerPartie(b.id, s).donnees.joyaux).toBe(50);
    supprimerPartie(a.id, s);
    expect(listerParties('fairy', s).map((p) => p.id)).toEqual([b.id]);
  });

  it('les identifiants tiennent dans une adresse', () => {
    expect(nouvelIdentifiant()).toMatch(/^[a-z0-9]{10}$/);
  });

  it('copier une partie : une 2e sauvegarde indépendante, « (copie) »', () => {
    const s = faux();
    const a = creerPartie({ monde: 'fairy', nom: 'Ma partie', mode: 'solo', donnees: { joyaux: 10 } }, s);
    const c = copierPartie(a.id, undefined, s);
    expect(c.id).not.toBe(a.id);
    expect(c.nom).toBe('Ma partie (copie)');
    expect(listerParties('fairy', s)).toHaveLength(2);
    enregistrerPartie(c.id, { donnees: { joyaux: 99 } }, s);
    expect(chargerPartie(a.id, s).donnees.joyaux).toBe(10);
    expect(copierPartie('inconnue', undefined, s)).toBeNull();
  });
});
