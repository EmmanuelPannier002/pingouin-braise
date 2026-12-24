/**
 * Dessins bombés (`volumeImage`) serrés les uns contre les autres : un gros rocher bombé avance de plus de deux unités,
 * et traversait donc le sapin planté juste devant lui. `trierParPied()` garde tout le relief à l'écran, mais range
 * l'objet en profondeur comme son dessin plat : celui dont le pied est devant passe entièrement devant.
 *
 * Chaque sommet reste à sa place à l'écran ; seule sa profondeur est lue là où le regard croise le plan du dessin.
 * Le bas d'un objet bombé passe ainsi sous le sol : celui-ci doit être dessiné en premier, avec `solAuFond()`.
 * Tous les objets triés ensemble doivent avoir la même `penche` : leurs plans sont parallèles et ne se croisent jamais.
 */
export function trierParPied(materiau, penche) {
  const avant = materiau.onBeforeCompile;
  const cle = materiau.customProgramCacheKey();
  materiau.onBeforeCompile = (shader, rendu) => {
    avant.call(materiau, shader, rendu);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      {
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = modelMatrix * instanceMatrix;
        #endif
        vec3 pied = place[3].xyz;
        vec3 regard = (place * vec4(transformed, 1.0)).xyz - cameraPosition;
        vec3 face = vec3(0.0, ${Math.sin(penche).toFixed(5)}, ${Math.cos(penche).toFixed(5)});
        float versPlan = dot(pied - cameraPosition, face) / min(dot(regard, face), -0.0001);
        vec4 range = projectionMatrix * viewMatrix * vec4(cameraPosition + regard * versPlan, 1.0);
        if (versPlan > 0.0 && range.w > 0.0) gl_Position.z = range.z / range.w * gl_Position.w;
      }`,
    );
  };
  materiau.customProgramCacheKey = () => `${cle}|pied-${penche}`;
  return materiau;
}

/** Sol plat, dessiné avant tout le reste et sans profondeur : il ne coupe jamais le pied d'un objet trié. */
export function solAuFond(sol) {
  sol.material.depthWrite = false;
  sol.renderOrder = -1;
  return sol;
}
