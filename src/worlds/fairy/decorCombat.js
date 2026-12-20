/**
 * Décors de combat : une clairière avec des ruines (fin d'après-midi), et le port de Hargeon la nuit.
 * (Décors provisoires faits en code, en attendant les vrais graphismes.)
 */
import * as THREE from 'three';
import { arbre, boite, eclairage, lanterne, particulesFlottantes, pilier, rocher, sol, tonneau } from '../../engine/decor.js';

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

/** Le port de Hargeon, la nuit : quai de pierre, mer sous la lune, caisses et réverbères. */
export function construireDecorPortNuit(scene) {
  const ciel = 0x1c2448;
  scene.background = new THREE.Color(ciel);
  scene.fog = new THREE.Fog(ciel, 16, 42);
  const { hemi } = eclairage(scene, { soleil: 0xb8c8ff, ciel: 0x9aa8e0, solCouleur: 0x2a2a40, intensiteSoleil: 1.3, position: [-6, 12, 7] });
  hemi.intensity = 1.25;

  // Le quai (pavés), son rebord, et la mer derrière.
  const quai = sol(50, 16, 'pave');
  quai.material.color.set('#b8bccc');
  quai.position.set(0, 0, 3);
  scene.add(quai);
  const rebord = boite(50, 0.5, 0.6, '#6f6c78');
  rebord.position.set(0, 0.25, -5.2);
  scene.add(rebord);
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshLambertMaterial({ color: '#1f3f6a' }));
  eau.rotation.x = -Math.PI / 2;
  eau.position.set(0, -0.35, -35);
  scene.add(eau);
  // Reflets de lune sur l'eau.
  const reflets = [];
  for (let i = 0; i < 26; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.6 + (i % 4) * 0.3, 0.08), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.7 }));
    r.rotation.x = -Math.PI / 2;
    r.position.set(4 + Math.sin(i * 7.3) * 3, -0.33, -8 - i * 0.9);
    scene.add(r);
    reflets.push(r);
  }
  // La lune.
  const lune = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: '#f4f0d8', fog: false }));
  lune.position.set(6, 9, -30);
  scene.add(lune);

  // Un bateau amarré au loin, des bittes d'amarrage, caisses et tonneaux.
  const coque = boite(9, 1.6, 2.6, '#3a2a22');
  coque.position.set(-7, 0.2, -10);
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 6), new THREE.MeshLambertMaterial({ color: '#2a1e18' }));
  mat.position.set(-7, 4, -10);
  const voile = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshLambertMaterial({ color: '#8a8478', side: THREE.DoubleSide }));
  voile.position.set(-7, 4.6, -9.8);
  scene.add(coque, mat, voile);
  for (const [x, z] of [
    [-9, -4.4],
    [-2, -4.4],
    [5, -4.4],
  ]) {
    const bitte = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 8), new THREE.MeshLambertMaterial({ color: '#2a2a30' }));
    bitte.position.set(x, 0.35, z);
    scene.add(bitte);
  }
  for (const [x, z, t] of [
    [-8, -2.6, 1.1],
    [-6.9, -3, 0.8],
    [8.2, -2.4, 1],
    [9.1, -3.2, 0.7],
  ]) {
    const c = boite(t, t, t, '#8a6a42');
    c.position.set(x, t / 2, z);
    scene.add(c);
  }
  for (const [x, z] of [
    [-9.6, 3.6],
    [9.4, 3.2],
    [7.2, -3.4],
  ]) {
    const t = tonneau();
    t.position.set(x, 0, z);
    scene.add(t);
  }
  const l1 = lanterne(0xffd8a0, 9);
  l1.position.set(-5.2, 0, -3.6);
  const l2 = lanterne(0xffd8a0, 9);
  l2.position.set(6, 0, -3.4);
  scene.add(l1, l2);

  const embruns = particulesFlottantes({ nombre: 70, boite: [20, 4, 10], centre: [0, 2, -2], couleur: 0xcfe0ff, taille: 0.05 });
  scene.add(embruns.objet);

  let temps = 0;
  return {
    mettreAJour(dt) {
      temps += dt;
      embruns.mettreAJour(dt);
      reflets.forEach((r, i) => (r.material.opacity = 0.35 + 0.35 * Math.sin(temps * 1.5 + i)));
    },
  };
}
