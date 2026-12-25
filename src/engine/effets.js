/**
 * Effets visuels d'exploration : des flammes (gerbes de particules) qui montent puis s'éteignent.
 * Utilisé par l'histoire (le faux Salamandre et ses flammes violettes).
 *
 *   const flammes = creerFlammes(scene, { couleur: '#b05bff' });
 *   flammes.allumer(x, z, { taille: 1, duree: 2, hauteur: 0 });   // une gerbe
 *   flammes.mettreAJour(dt);                                      // à chaque image
 */
import * as THREE from 'three';

/** Petite texture ronde et douce (centre blanc, bord transparent), partagée par toutes les particules. */
let textureParticule = null;
function texture() {
  if (textureParticule) return textureParticule;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  textureParticule = new THREE.CanvasTexture(c);
  return textureParticule;
}

/**
 * @param {THREE.Scene} scene
 * @param {{ couleur?: string, coeur?: string, ordre?: number }} [options] couleur des flammes et de leur cœur (plus clair) ;
 *   ordre : ordre de dessin (au-delà de 20, les flammes passent devant les personnages)
 */
export function creerFlammes(scene, { couleur = '#b05bff', coeur = '#f0d8ff', ordre = 0 } = {}) {
  const groupe = new THREE.Group();
  scene.add(groupe);
  const gerbes = [];
  const teinteBord = new THREE.Color(couleur);
  const teinteCoeur = new THREE.Color(coeur);

  function particule(gerbe) {
    const materiau = new THREE.SpriteMaterial({ map: texture(), color: teinteBord.clone(), transparent: true, depthWrite: false });
    const s = new THREE.Sprite(materiau);
    s.renderOrder = ordre;
    const angle = Math.random() * Math.PI * 2;
    const rayon = Math.random() * 0.5 * gerbe.taille;
    s.position.set(gerbe.x + Math.cos(angle) * rayon, gerbe.hauteur, gerbe.z + Math.sin(angle) * rayon);
    s.userData = { vie: 0, duree: 0.6 + Math.random() * 0.5, vitesse: (1.4 + Math.random() * 1.6) * gerbe.taille, base: (0.6 + Math.random() * 0.5) * gerbe.taille };
    groupe.add(s);
    gerbe.particules.push(s);
  }

  return {
    /** Allume une gerbe de flammes en (x, z), au sol ou à `hauteur`. Renvoie une promesse résolue quand elle s'éteint. */
    allumer(x, z, { taille = 1, duree = 2, hauteur = 0 } = {}) {
      return new Promise((resoudre) => {
        gerbes.push({ x, z, taille, hauteur, duree, temps: 0, reserve: 0, particules: [], fin: resoudre });
      });
    },
    mettreAJour(dt) {
      for (let k = gerbes.length - 1; k >= 0; k--) {
        const g = gerbes[k];
        g.temps += dt;
        // De nouvelles particules tant que la gerbe brûle (moins vers la fin).
        if (g.temps < g.duree) {
          g.reserve += dt * 70 * g.taille * Math.min(1, (g.duree - g.temps) * 2 + 0.3);
          while (g.reserve >= 1) {
            g.reserve -= 1;
            particule(g);
          }
        }
        for (let i = g.particules.length - 1; i >= 0; i--) {
          const s = g.particules[i];
          const d = s.userData;
          d.vie += dt;
          const t = d.vie / d.duree;
          if (t >= 1) {
            groupe.remove(s);
            s.material.dispose();
            g.particules.splice(i, 1);
            continue;
          }
          s.position.y += d.vitesse * dt;
          s.position.x += Math.sin(d.vie * 12 + i) * dt * 0.3;
          const echelle = d.base * (1 - t * 0.6);
          s.scale.set(echelle, echelle * 1.4, 1);
          s.material.color.copy(teinteCoeur).lerp(teinteBord, Math.min(1, t * 2));
          s.material.opacity = Math.min(1, (1 - t) * 1.4);
        }
        if (g.temps >= g.duree && !g.particules.length) {
          gerbes.splice(k, 1);
          g.fin();
        }
      }
    },
    liberer() {
      scene.remove(groupe);
    },
  };
}
