import { describe, expect, it } from 'vitest';
import { couleursPeau, estCouleurPeau, recolorerDonnees, versRVB, versTSL } from '../../src/engine/feuilles.js';

describe('conversion de couleurs', () => {
  it('fait l’aller-retour RVB → TSL → RVB', () => {
    for (const c of [
      [255, 0, 0],
      [12, 200, 90],
      [240, 199, 94],
      [30, 30, 30],
      [255, 255, 255],
    ]) {
      expect(versRVB(...versTSL(...c))).toEqual(c);
    }
  });
});

describe('recoloration', () => {
  const peau = [241, 199, 154];
  const bleu = [40, 80, 200];

  it('reconnaît une couleur de peau', () => {
    expect(estCouleurPeau(...peau)).toBe(true);
    expect(estCouleurPeau(...bleu)).toBe(false);
  });

  it('change la teinte des vêtements mais pas la peau ni la transparence', () => {
    const donnees = new Uint8ClampedArray([...peau, 255, ...bleu, 255, 9, 9, 9, 0]);
    const protegees = new Set([(peau[0] << 16) | (peau[1] << 8) | peau[2]]);
    recolorerDonnees(donnees, { rotation: 120 }, protegees);
    expect([...donnees.slice(0, 4)]).toEqual([...peau, 255]);
    expect([...donnees.slice(4, 8)]).not.toEqual([...bleu, 255]);
    expect(versTSL(...donnees.slice(4, 7))[0]).toBeCloseTo((versTSL(...bleu)[0] + 120) % 360, 0);
    expect([...donnees.slice(8, 12)]).toEqual([9, 9, 9, 0]);
  });

  it('trouve la peau dans la zone du visage', () => {
    const largeur = 4;
    const donnees = new Uint8ClampedArray(largeur * 4 * 4);
    donnees.set([...peau, 255], (1 * largeur + 1) * 4);
    donnees.set([...bleu, 255], (2 * largeur + 2) * 4);
    const trouvees = couleursPeau(donnees, largeur, { x1: 0, x2: 4, y1: 0, y2: 4 });
    expect([...trouvees]).toEqual([(peau[0] << 16) | (peau[1] << 8) | peau[2]]);
  });
});
