/**
 * Un portail du hub : une arche de pierre et un tourbillon lumineux de la couleur du monde.
 */
import * as THREE from 'three';
import { particulesFlottantes, pilier } from '../engine/decor.js';

const shaderTourbillon = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float temps;
    uniform vec3 couleur;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p) * 2.0;
      float a = atan(p.y, p.x);
      float spirale = sin(a * 4.0 + r * 10.0 - temps * 3.0) * 0.5 + 0.5;
      float centre = smoothstep(1.0, 0.0, r);
      // Effet pixel : on quantifie la luminosité.
      float lum = floor((spirale * 0.6 + centre * 0.8) * 5.0) / 5.0;
      vec3 c = mix(couleur * 0.5, vec3(1.0, 0.9, 0.75), lum * centre * 0.6);
      float alpha = smoothstep(1.0, 0.92, r);
      gl_FragColor = vec4(c * (0.6 + lum * 0.5), alpha);
    }
  `,
};

export function creerPortail(def) {
  const objet = new THREE.Group();
  const couleur = new THREE.Color(def.couleur);

  const gauche = pilier(3.2, '#b8ae9c');
  gauche.position.x = -1.9;
  const droite = pilier(3.2, '#b8ae9c');
  droite.position.x = 1.9;
  const linteau = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.6, 1),
    new THREE.MeshLambertMaterial({ color: '#a39885', flatShading: true }),
  );
  linteau.position.y = 3.95;
  linteau.castShadow = true;
  objet.add(gauche, droite, linteau);

  const materiau = new THREE.ShaderMaterial({
    ...shaderTourbillon,
    uniforms: { temps: { value: 0 }, couleur: { value: couleur } },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disque = new THREE.Mesh(new THREE.CircleGeometry(1.45, 40), materiau);
  disque.position.y = 1.9;
  objet.add(disque);

  const lumiere = new THREE.PointLight(couleur, 10, 9, 1.4);
  lumiere.position.set(0, 1.9, 0.8);
  objet.add(lumiere);

  const etincelles = particulesFlottantes({ nombre: 40, boite: [3, 3.5, 1.2], centre: [0, 1.9, 0.2], couleur, taille: 0.1 });
  objet.add(etincelles.objet);

  let temps = 0;
  return {
    objet,
    mettreAJour(dt) {
      temps += dt;
      materiau.uniforms.temps.value = temps;
      lumiere.intensity = 9 + Math.sin(temps * 3) * 2;
      etincelles.mettreAJour(dt);
    },
  };
}
