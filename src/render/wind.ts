import * as THREE from "three";

// Wind and waves, done on the graphics card so they cost almost nothing:
// trees sway (more at the top than the trunk), and the sea gets rolling bands of light and dark water.

/** Seconds of game time: set every frame by the game. */
export const windTime = { value: 0 };

/** Keep the see-through-trees patch (set on every material) and add ours after it. */
function chain(material: THREE.Material, extra: (shader: THREE.WebGLProgramParametersWithUniforms) => void, key: string) {
  const base = THREE.Material.prototype.onBeforeCompile;
  material.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    base.call(this, shader, renderer);
    shader.uniforms.windTime = windTime;
    extra(shader);
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}

/** Trees and bushes sway in the wind. Works for instanced meshes. */
export function addTreeSway(material: THREE.Material) {
  chain(material, (shader) => {
    shader.vertexShader = "uniform float windTime;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      {
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        float h = clamp(wp.y - 0.3, 0.0, 3.5);
        float bend = 0.022 * h * h;
        vec3 sway = vec3(
          sin(windTime * 1.7 + wp.x * 0.35 + wp.z * 0.21) + 0.4 * sin(windTime * 3.1 + wp.z * 0.9),
          0.0,
          0.6 * cos(windTime * 1.3 + wp.x * 0.23 + wp.z * 0.37)
        ) * bend;
        mvPosition.xyz += (viewMatrix * vec4(sway, 0.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
      }`,
    );
  }, "treeSway");
}

/** Rolling waves of color and bright crests moving across the water. */
export function addWaterWaves(material: THREE.Material) {
  chain(material, (shader) => {
    shader.vertexShader = "varying vec3 vWaveWorld;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvWaveWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
    shader.fragmentShader = "uniform float windTime;\nvarying vec3 vWaveWorld;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        vec2 p = vWaveWorld.xz;
        float t = windTime;
        float w = sin(p.x * 0.55 + t * 1.1) * sin(p.y * 0.48 - t * 0.9)
                + 0.6 * sin((p.x + p.y) * 0.32 + t * 0.7)
                + 0.35 * sin(p.x * 1.7 - p.y * 1.3 + t * 2.0);
        // Deeper blue in the troughs, light turquoise on the swells, and a few white crests.
        diffuseColor.rgb *= 0.82 + 0.16 * w;
        diffuseColor.rgb += vec3(0.05, 0.12, 0.12) * smoothstep(0.4, 1.4, w);
        diffuseColor.rgb += vec3(0.55, 0.6, 0.6) * smoothstep(1.45, 1.75, w);
      }`,
    );
  }, "waterWaves");
}

/** The season's grass color, and how much of it to blend in (0 in summer). Set by the game. */
export const seasonGround = { color: { value: new THREE.Color(0x5a8f3c) }, mix: { value: 0 } };

/** Grass takes on the season's color: blossom green in spring, golden in fall, snowy white in winter. */
export function addSeasonGround(material: THREE.Material) {
  chain(material, (shader) => {
    shader.uniforms.seasonColor = seasonGround.color;
    shader.uniforms.seasonMix = seasonGround.mix;
    shader.fragmentShader = "uniform vec3 seasonColor;\nuniform float seasonMix;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      #ifdef USE_COLOR
      {
        // Only green ground changes (not paths, sand, fields or cliffs).
        float green = clamp((vColor.g - max(vColor.r, vColor.b)) * 9.0, 0.0, 1.0);
        float shade = clamp(vColor.g / 0.26, 0.75, 1.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, seasonColor * shade, green * seasonMix);
      }
      #endif`,
    );
  }, "seasonGround");
}
