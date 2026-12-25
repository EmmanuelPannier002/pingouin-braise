import { describe, expect, it } from 'vitest';
import { remonteeDialogue } from '../../src/engine/cadrageDialogue.js';

const fenetre = { gauche: 295, droite: 985, haut: 580 };
const natsu = { x: 640, tete: 540, pieds: 650 };

describe('remonteeDialogue', () => {
  it('ne bouge pas quand tout le monde est au-dessus de la fenêtre', () => {
    expect(remonteeDialogue([{ x: 640, tete: 400, pieds: 510 }], fenetre, 720)).toBe(0);
    expect(remonteeDialogue([], fenetre, 720)).toBe(0);
  });
  it('remonte juste assez pour voir les pieds de celui qui est le plus bas', () => {
    expect(remonteeDialogue([natsu], fenetre, 720)).toBe(84);
    expect(remonteeDialogue([natsu, { x: 700, tete: 610, pieds: 680 }], fenetre, 720)).toBe(114);
  });
  it('ignore celui que la fenêtre ne cache pas : à côté, ou hors de l\'écran', () => {
    expect(remonteeDialogue([{ ...natsu, x: 100 }], fenetre, 720)).toBe(0);
    expect(remonteeDialogue([natsu, { x: 640, tete: 800, pieds: 900 }], fenetre, 720)).toBe(84);
  });
  it('ne coupe pas la tête de celui du fond, et ne dépasse pas 40 % de l\'écran', () => {
    expect(remonteeDialogue([natsu, { x: 600, tete: 60, pieds: 170 }], fenetre, 720)).toBe(46);
    expect(remonteeDialogue([{ x: 600, tete: 5, pieds: 100 }, natsu], fenetre, 720)).toBe(0);
    expect(remonteeDialogue([{ x: 640, tete: 400, pieds: 700 }], { ...fenetre, haut: 200 }, 720)).toBe(288);
  });
});
