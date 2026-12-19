/**
 * Décor du combat de test : une clairière avec des ruines, en fin d'après-midi.
 */
import * as THREE from 'three';
import { arbre, eclairage, lanterne, particulesFlottantes, pilier, rocher, sol } from '../../engine/decor.js';

export function construireDecorClairiere(scene) {
  scene.background = new THREE.Color(0xf0b890);
  scene.fog = new THREE.Fog(0xf0b890, 14, 34);
  eclairage(scene, { soleil: 0xffc890, ciel: 0x9fb8ff, intensiteSoleil: 2.6, position: [-7, 9, 6] });

  scene.add(sol(50, 40, 'herbe'));
  const chemin = sol(20, 9, 'terre');
  chemin.position.set(0, 0.01, 0.2);
  scene.add(chemin);

  // Fond : arbres et ruines.
  for (let i = 0; i < 16; i++) {
    const a = arbre(1.1 + (i % 4) * 0.25, i % 2 ? '#2d6237' : '#3a7444');
    a.position.set(-15 + i * 2 + ((i * 7) % 3) * 0.3, 0, -6 - (i % 3) * 1.6);
    scene.add(a);
  }
  [
    [-6.5, -3.2, 3.6, false],
    [-2.2, -4.2, 2.1, true],
    [2.5, -4.0, 3.0, false],
    [6.8, -3.0, 1.6, true],
  ].forEach(([x, z, h, casse]) => {
    const p = pilier(h, '#b4aa98', casse);
    p.position.set(x, 0, z);
    scene.add(p);
  });
  [
    [-7.5, 3.5, 1.2],
    [7.8, 3.8, 1.0],
    [-1.0, -2.6, 0.6],
  ].forEach(([x, z, e]) => {
    const r = rocher(e);
    r.position.x = x;
    r.position.z = z;
    scene.add(r);
  });
  const l1 = lanterne(0xffa060, 5);
  l1.position.set(6.2, 0, -1.8);
  const l2 = lanterne(0x9a6bff, 5);
  l2.position.set(-6.6, 0, -1.2);
  scene.add(l1, l2);

  const poussiere = particulesFlottantes({ nombre: 90, boite: [18, 4, 10], centre: [0, 2, 0], couleur: 0xffe0b0, taille: 0.07 });
  scene.add(poussiere.objet);

  return {
    mettreAJour(dt) {
      poussiere.mettreAJour(dt);
    },
  };
}
