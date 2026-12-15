/**
 * Ambient life on the diorama: cloud shadows drifting across the table and
 * trees swaying in the wind. Both are a few lines of GLSL injected into the
 * board's standard materials (`withAmbient`), so they cost no draw calls and
 * no CPU work per prop: one shared clock uniform drives every material, and
 * `AmbientClock` in `Board3D` advances it on presets with idle motion. With
 * the clock stopped (`AMBIENT.on` = 0) both effects vanish, so Low and the
 * screenshot fixtures render the still board.
 */

import * as THREE from "three";

/** Shared uniforms: elapsed seconds, and 1 when ambient motion is on. */
export const AMBIENT = {
  time: { value: 0 },
  on: { value: 0 },
};

/** How far the cloud field drifts per second, in world units (hex radius 1). */
export const CLOUD_DRIFT: readonly [number, number] = [0.16, 0.06];
/** World-space frequency of the cloud field: a cloud is about four hexes across. */
export const CLOUD_SCALE = 0.11;
/** How much a cloud darkens what it passes over, at its densest. */
export const CLOUD_SHADE = 0.2;

export interface AmbientOptions {
  /** Wind sway at the top of a prop, in world units per unit of model height; 0 for none. */
  sway?: number;
  /** Cloud shadows (default on). */
  clouds?: boolean;
}

const NOISE = /* glsl */ `
uniform float uAmbTime;
uniform float uAmbOn;
varying vec3 vAmbWorld;
float ambHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ambNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(ambHash(i), ambHash(i + vec2(1.0, 0.0)), u.x), mix(ambHash(i + vec2(0.0, 1.0)), ambHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float ambCloud(vec2 xz) {
  vec2 p = (xz - vec2(${CLOUD_DRIFT[0].toFixed(3)}, ${CLOUD_DRIFT[1].toFixed(3)}) * uAmbTime) * ${CLOUD_SCALE.toFixed(3)};
  float n = ambNoise(p) * 0.65 + ambNoise(p * 2.3 + 4.1) * 0.35;
  return 1.0 - smoothstep(0.52, 0.78, n) * ${CLOUD_SHADE.toFixed(3)} * uAmbOn;
}
`;

/**
 * Injects the ambient effects into a standard material. Safe to call once per
 * material; the program cache key keeps swaying and still variants apart.
 */
export function withAmbient<M extends THREE.MeshStandardMaterial>(material: M, options: AmbientOptions = {}): M {
  const sway = options.sway ?? 0;
  const clouds = options.clouds ?? true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAmbTime = AMBIENT.time;
    shader.uniforms.uAmbOn = AMBIENT.on;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uAmbTime;\nuniform float uAmbOn;\nvarying vec3 vAmbWorld;`)
      .replace(
        "#include <begin_vertex>",
        sway > 0
          ? /* glsl */ `#include <begin_vertex>
  {
    vec3 ambBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    #ifdef USE_INSTANCING
      ambBase = (modelMatrix * instanceMatrix[3]).xyz;
    #endif
    float ambLean = max(transformed.y, 0.0) * ${sway.toFixed(4)} * uAmbOn;
    float ambGust = 0.6 + 0.4 * sin(uAmbTime * 0.35 + ambBase.x * 0.2);
    transformed.x += sin(uAmbTime * 1.6 + ambBase.x * 1.3 + ambBase.z * 0.7) * ambLean * ambGust;
    transformed.z += cos(uAmbTime * 1.3 + ambBase.z * 1.1) * ambLean * 0.6 * ambGust;
  }`
          : "#include <begin_vertex>",
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `#include <project_vertex>
  {
    vec4 ambW = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      ambW = instanceMatrix * ambW;
    #endif
    vAmbWorld = (modelMatrix * ambW).xyz;
  }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace("#include <tonemapping_fragment>", clouds ? `gl_FragColor.rgb *= ambCloud(vAmbWorld.xz);\n#include <tonemapping_fragment>` : "#include <tonemapping_fragment>");
  };
  material.customProgramCacheKey = () => `ambient:${sway}:${clouds ? 1 : 0}`;
  return material;
}

/** Advances the shared clock; `on` fades in and out over about a second so switching presets never pops. */
export function tickAmbient(elapsed: number, delta: number, enabled: boolean): void {
  AMBIENT.time.value = elapsed;
  const target = enabled ? 1 : 0;
  const k = Math.min(1, delta * 1.5);
  AMBIENT.on.value += (target - AMBIENT.on.value) * k;
  if (Math.abs(AMBIENT.on.value - target) < 1e-3) AMBIENT.on.value = target;
}
