/**
 * Rendu HD-2D : Three.js + post-traitement.
 *  - flou de profondeur façon « maquette » (tilt-shift) : net au centre, flou en haut et en bas ;
 *  - halo lumineux (bloom) léger sur les lumières et la magie ;
 *  - vignettage sur les bords.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/examples/jsm/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/examples/jsm/shaders/VerticalTiltShiftShader.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';

/** Part du flou de profondeur gardée (1 = flou d'origine). */
const ATTENUATION_FLOU = 0.5;

export class Rendu {
  constructor(conteneur) {
    this.conteneur = conteneur;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    conteneur.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);

    // Anticrénelage : le post-traitement passe par une image intermédiaire, où l'option `antialias` du
    // renderer ne sert à rien.
    this.composer = new EffectComposer(
      this.renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
    );
    // La scène est toujours dessinée dans la 2e image (nombre pair de passes qui échangent les deux) : la 1re ne
    // reçoit que des effets plein écran, l'anticrénelage y coûterait sans rien apporter.
    this.composer.renderTarget1.samples = 0;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.passeRendu = new RenderPass(this.scene, this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.6, 0.82);
    this.flouH = new ShaderPass(HorizontalTiltShiftShader);
    this.flouV = new ShaderPass(VerticalTiltShiftShader);
    // Le vignettage descend sous zéro sur les fonds déjà sombres, ce que la mise en couleurs finale rend en ocre :
    // on s'arrête au noir.
    this.vignette = new ShaderPass({
      ...VignetteShader,
      fragmentShader: VignetteShader.fragmentShader.replace(/}\s*$/, 'gl_FragColor.rgb = max( gl_FragColor.rgb, 0.0 );\n}'),
    });
    this.vignette.uniforms.offset.value = 0.95;
    this.vignette.uniforms.darkness.value = 1.15;
    this.composer.addPass(this.passeRendu);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.flouH);
    this.composer.addPass(this.flouV);
    this.composer.addPass(this.vignette);
    this.composer.addPass(new OutputPass());

    this.reglerFlou(0.5, 5);
    this.redimensionner = this.redimensionner.bind(this);
    window.addEventListener('resize', this.redimensionner);
    this.redimensionner();
  }

  /** Ligne nette (0 = bas de l'écran, 1 = haut) et force du flou (atténuée partout : l'image doit rester nette). */
  reglerFlou(ligneNette = 0.5, force = 5) {
    this.ligneNette = ligneNette;
    this.forceFlou = force * ATTENUATION_FLOU;
    this.flouH.uniforms.r.value = ligneNette;
    this.flouV.uniforms.r.value = ligneNette;
    this.appliquerTailleFlou();
  }

  appliquerTailleFlou() {
    const { clientWidth: l, clientHeight: h } = this.conteneur;
    this.flouH.uniforms.h.value = this.forceFlou / Math.max(l, 1);
    this.flouV.uniforms.v.value = this.forceFlou / Math.max(h, 1);
  }

  /** Met en place une nouvelle scène et sa caméra. */
  utiliser(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.passeRendu.scene = scene;
    this.passeRendu.camera = camera;
    this.redimensionner();
  }

  redimensionner() {
    const { clientWidth: l, clientHeight: h } = this.conteneur;
    this.renderer.setSize(l, h, false);
    this.composer.setSize(l, h);
    this.camera.aspect = l / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
    this.appliquerTailleFlou();
  }

  dessiner() {
    this.composer.render();
  }

  /** Position à l'écran (pixels CSS) d'un point 3D, pour placer les textes HTML. */
  versEcran(point) {
    const v = point.clone().project(this.camera);
    const { clientWidth: l, clientHeight: h } = this.conteneur;
    return { x: ((v.x + 1) / 2) * l, y: ((1 - v.y) / 2) * h, devant: v.z < 1 };
  }

  /** Rayon depuis un point de l'écran (événement pointeur) pour savoir ce qui est touché. */
  rayon(evenement) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((evenement.clientX - rect.left) / rect.width) * 2 - 1,
      -((evenement.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const r = new THREE.Raycaster();
    r.setFromCamera(ndc, this.camera);
    return r;
  }
}
