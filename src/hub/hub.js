/**
 * Le hub : une petite place où l'on se promène, avec des portails vers les mondes.
 */
import * as THREE from 'three';
import donnees from '../../content/hub/hub.json';
import { arbre, eclairage, lanterne, particulesFlottantes, rocher, sol, textureSol } from '../engine/decor.js';
import { FEUILLE_EXPLORATION, TAILLES_CASE } from '../engine/formatSprites.js';
import { SpriteAnime } from '../engine/spriteAnime.js';
import { feuilleExplorationProvisoire } from '../engine/spritesProvisoires.js';
import { creerPortail } from './portail.js';

const VITESSE = 4.5;
const RAYON_MONDE = 15.5;
const DECALAGE_CAMERA = new THREE.Vector3(0, 8, 13);

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
}

export function creerHub(jeu, { entrerMonde }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9cc4e8);
  scene.fog = new THREE.Fog(0x9cc4e8, 22, 50);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);

  eclairage(scene, { intensiteSoleil: 2.4, position: [8, 14, 6] });

  // Sol : herbe + place pavée au centre.
  scene.add(sol(60, 60, 'herbe'));
  const texPave = textureSol('pave');
  texPave.repeat.set(7, 7);
  const place = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshLambertMaterial({ map: texPave }));
  place.rotation.x = -Math.PI / 2;
  place.position.y = 0.01;
  place.receiveShadow = true;
  scene.add(place);

  const obstacles = []; // { x, z, r }

  // Arbres en couronne autour de la place.
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.08;
    const rayon = 12 + (i % 4) * 1.4;
    const x = Math.cos(angle) * rayon;
    const z = Math.sin(angle) * rayon;
    // On laisse le sud dégagé, côté caméra.
    if (z > 8 && Math.abs(x) < 7) continue;
    const a = arbre(0.9 + (i % 5) * 0.12, i % 2 ? '#2f6b3a' : '#3b7d45');
    a.position.set(x, 0, z);
    scene.add(a);
    obstacles.push({ x, z, r: 0.8 });
  }
  [
    [-8.5, 5, 0.8],
    [8, 4.5, 1.1],
    [-8, -3, 1.3],
    [9, -6, 0.9],
  ].forEach(([x, z, e]) => {
    const r = rocher(e);
    r.position.x = x;
    r.position.z = z;
    scene.add(r);
    obstacles.push({ x, z, r: 0.6 * e });
  });

  // Lanternes autour de la place.
  [
    [-5, -5],
    [5, -5],
    [-5.5, 3],
    [5.5, 3],
  ].forEach(([x, z]) => {
    const l = lanterne(0xffb36b, 5);
    l.position.set(x, 0, z);
    scene.add(l);
    obstacles.push({ x, z, r: 0.35 });
  });

  const lucioles = particulesFlottantes({ nombre: 80, boite: [28, 3, 28], centre: [0, 1.6, 0] });
  scene.add(lucioles.objet);

  // Portails vers les mondes.
  const portails = donnees.portails.map((def) => {
    const portail = creerPortail(def);
    portail.objet.position.set(def.position[0], 0, def.position[1]);
    scene.add(portail.objet);
    obstacles.push({ x: def.position[0] - 1.9, z: def.position[1], r: 0.5 });
    obstacles.push({ x: def.position[0] + 1.9, z: def.position[1], r: 0.5 });
    return { def, ...portail };
  });

  // Le personnage du joueur.
  const feuille = feuilleExplorationProvisoire(donnees.joueur);
  const joueur = new SpriteAnime(feuille, { taille: TAILLES_CASE.normal, ...FEUILLE_EXPLORATION });
  joueur.objet.position.set(0, 0, 3);
  scene.add(joueur.objet);
  camera.position.copy(joueur.objet.position).add(DECALAGE_CAMERA);

  let cible = null; // destination choisie au doigt / à la souris
  let entree = false;
  let interface_ = null;
  const marqueur = new THREE.Mesh(
    new THREE.RingGeometry(0.25, 0.35, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
  );
  marqueur.rotation.x = -Math.PI / 2;
  marqueur.position.y = 0.03;
  marqueur.visible = false;
  scene.add(marqueur);

  function collision(x, z) {
    if (Math.hypot(x, z) > RAYON_MONDE) return true;
    return obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.35);
  }

  function surPointeur(e) {
    if (entree) return;
    const rayon = jeu.rendu.rayon(e);
    for (const p of portails) {
      if (rayon.intersectObject(p.objet, true).length) {
        cible = new THREE.Vector3(p.def.position[0], 0, p.def.position[1]);
        marqueur.visible = false;
        return;
      }
    }
    const point = rayon.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (point) {
      cible = new THREE.Vector3(point.x, 0, point.z);
      marqueur.position.set(point.x, 0.03, point.z);
      marqueur.visible = true;
    }
  }

  function entrer(p) {
    if (entree) return;
    entree = true;
    entrerMonde(p.def.monde);
  }

  return {
    scene,
    camera,
    demarrer() {
      jeu.rendu.reglerFlou(0.42, 4);
      interface_ = el('div', 'hub');
      const titre = el('div', 'hub-titre', 'Pingouin Braisé');
      const aide = el('div', 'hub-aide', donnees.textes.aide);
      const invite = el('div', 'hub-invite');
      invite.hidden = true;
      interface_.append(titre, aide, invite);
      for (const p of portails) {
        p.etiquette = el('div', 'etiquette-portail');
        p.etiquette.append(el('strong', '', p.def.nom), el('span', '', p.def.description));
        interface_.append(p.etiquette);
      }
      joueur.etiquette = el('div', 'etiquette-joueur', donnees.joueur.nom);
      interface_.append(joueur.etiquette);
      interface_.invite = invite;
      jeu.ui.append(interface_);
      jeu.rendu.renderer.domElement.addEventListener('pointerdown', surPointeur);
      jeu.entrees.surTouche = (e) => {
        if (!jeu.entrees.est(e, 'valider')) return;
        const proche = portails.find((p) => p.proche);
        if (proche) entrer(proche);
      };
    },
    mettreAJour(dt) {
      const pos = joueur.objet.position;
      let dir = new THREE.Vector3();
      if (!entree) {
        const e = jeu.entrees;
        if (e.actif('haut')) dir.z -= 1;
        if (e.actif('bas')) dir.z += 1;
        if (e.actif('gauche')) dir.x -= 1;
        if (e.actif('droite')) dir.x += 1;
        if (dir.lengthSq() > 0) {
          cible = null;
          marqueur.visible = false;
        } else if (cible) {
          dir.subVectors(cible, pos);
          dir.y = 0;
          if (dir.length() < 0.1) {
            cible = null;
            marqueur.visible = false;
            dir.set(0, 0, 0);
          }
        }
      }
      const bouge = dir.lengthSq() > 0;
      if (bouge) {
        dir.normalize().multiplyScalar(VITESSE * dt);
        // Glisse le long des obstacles : on essaie chaque axe séparément.
        if (!collision(pos.x + dir.x, pos.z)) pos.x += dir.x;
        if (!collision(pos.x, pos.z + dir.z)) pos.z += dir.z;
        const anim = Math.abs(dir.x) > Math.abs(dir.z) ? (dir.x < 0 ? 'gauche' : 'droite') : dir.z < 0 ? 'haut' : 'bas';
        joueur.jouer(anim);
      }
      joueur.mettreAJour(dt, bouge);

      // Caméra qui suit en douceur.
      const viseCam = pos.clone().add(DECALAGE_CAMERA);
      camera.position.lerp(viseCam, 1 - Math.exp(-dt * 5));
      camera.lookAt(camera.position.x, 1.0, camera.position.z - DECALAGE_CAMERA.z - 2);

      lucioles.mettreAJour(dt);
      marqueur.material.opacity = 0.5 + Math.sin(performance.now() / 150) * 0.2;

      // Portails : animation, proximité, entrée.
      let invite = null;
      for (const p of portails) {
        p.mettreAJour(dt);
        const d = Math.hypot(pos.x - p.def.position[0], pos.z - p.def.position[1]);
        p.proche = d < 3.2;
        if (p.proche) invite = p;
        if (d < 1.0) entrer(p);
        if (p.etiquette) {
          const ecran = jeu.rendu.versEcran(p.objet.position.clone().add(new THREE.Vector3(0, 4.3, 0)));
          p.etiquette.style.transform = `translate(${ecran.x}px, ${ecran.y}px) translate(-50%, -100%)`;
        }
      }
      if (interface_) {
        interface_.invite.hidden = !invite;
        if (invite) interface_.invite.textContent = donnees.textes.entrer.replace('{nom}', invite.def.nom);
        const e = jeu.rendu.versEcran(pos.clone().add(new THREE.Vector3(0, 2.05, 0)));
        joueur.etiquette.style.transform = `translate(${e.x}px, ${e.y}px) translate(-50%, -100%)`;
      }
    },
    quitter() {
      jeu.rendu.renderer.domElement.removeEventListener('pointerdown', surPointeur);
      joueur.liberer();
      scene.traverse((o) => {
        o.geometry?.dispose();
      });
    },
  };
}
