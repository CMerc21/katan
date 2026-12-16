/**
 * Ambient life on the diorama (docs/phase15.md §2): cloud shadows drifting
 * across the table, wind gusts that roll across the land as visible waves
 * through trees and fields, a rolling sea with sun glints, and the pool of
 * lamplight the board sits in. All of it is a few lines of GLSL injected into
 * the board's standard materials (`withAmbient`), so it costs no draw calls
 * and no CPU work per prop: one shared clock uniform drives every material,
 * and `AmbientClock` in `Board3D` advances it on presets with idle motion.
 * With the clock stopped (`AMBIENT.on` = 0) every moving effect vanishes, so
 * Low and the screenshot fixtures render the still board. The light pool is
 * lighting, not motion, so it stays on at every preset.
 */

import * as THREE from "three";

/** Shared uniforms: elapsed seconds, 1 when ambient motion is on, and the light pool's centre and radius. */
export const AMBIENT = {
  time: { value: 0 },
  on: { value: 0 },
  pool: { value: new THREE.Vector3(0, 0, 8) },
  /** The board's centre (x, z) and the camera's azimuth round it, for scenery that stands back from the camera (`sink`). */
  cam: { value: new THREE.Vector3(0, 0, 0) },
  /** A tint on every sea surface; the scene's (brighter and bluer under an open sky). */
  sea: { value: new THREE.Vector3(1, 1, 1) },
};

/** How far the cloud field drifts per second, in world units (hex radius 1). */
export const CLOUD_DRIFT: readonly [number, number] = [0.16, 0.06];
/** World-space frequency of the cloud field: a cloud is about four hexes across. */
export const CLOUD_SCALE = 0.11;
/** How much a cloud darkens what it passes over, at its densest. */
export const CLOUD_SHADE = 0.2;

/**
 * The wind: one direction for everything that moves with it (gusts, smoke,
 * birds riding it), and a gust field that travels along it. A gust is about
 * three hexes across and crosses the board in roughly ten seconds, so a wave
 * of motion is seen rolling through a forest and on across the next field.
 */
export const WIND_DIR: readonly [number, number] = [0.86, 0.51];
export const GUST_SPEED = 0.9;
export const GUST_SCALE = 0.32;

/** The sea's swell: height in world units and the glints' share of the light. */
export const WAVE_HEIGHT = 0.014;
/** Half what it was: the open water glittered across the whole screen (docs/phase15.md §7). */
export const GLINT = 0.5;
/** Sea geometry is built with its top face at this local Y (slab.ts `SEA_SLAB_HEIGHT`); only the top moves. */
const SEA_TOP = 0.15;

/**
 * Lamplight: everything farther than `pool.z × POOL_INNER` from the pool's
 * centre darkens toward `POOL_FLOOR` by `pool.z × POOL_OUTER`, so the board
 * sits in light and the table runs off into a warm dark instead of ending.
 */
export const POOL_INNER = 0.8;
export const POOL_OUTER = 1.7;
export const POOL_FLOOR = 0.16;

export interface AmbientOptions {
  /** Wind sway at the top of a prop, in world units per unit of model height; 0 for none. */
  sway?: number;
  /** Cloud shadows (default on). */
  clouds?: boolean;
  /** The sea: swell on the top face and sun glints. */
  sea?: boolean;
  /** Wind sheen: upward faces brighten a touch as a gust passes over them (grass and crops catching the light). */
  sheen?: number;
  /** The light pool's falloff (the table). */
  pool?: boolean;
  /**
   * Scenery that gets out of the camera's way (the bay's mountains): within
   * `open` radians of the camera's side of the board it is lowered by `drop`
   * world units, easing back up to its place by `closed`.
   */
  sink?: { open: number; closed: number; drop: number };
}

/** GLSL shared by both stages: hash, value noise and the gust field. */
const COMMON = /* glsl */ `
uniform float uAmbTime;
uniform float uAmbOn;
uniform vec3 uAmbPool;
uniform vec3 uAmbCam;
uniform vec3 uAmbSea;
varying vec3 vAmbWorld;
varying float vAmbUp;
float ambHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ambNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(ambHash(i), ambHash(i + vec2(1.0, 0.0)), u.x), mix(ambHash(i + vec2(0.0, 1.0)), ambHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float ambGust(vec2 xz) {
  vec2 p = (xz - vec2(${WIND_DIR[0].toFixed(3)}, ${WIND_DIR[1].toFixed(3)}) * uAmbTime * ${GUST_SPEED.toFixed(3)}) * ${GUST_SCALE.toFixed(3)};
  float n = ambNoise(p) * 0.7 + ambNoise(p * 2.1 + 7.3) * 0.3;
  return smoothstep(0.35, 0.8, n);
}
`;

const FRAGMENT = /* glsl */ `
float ambCloud(vec2 xz) {
  vec2 p = (xz - vec2(${CLOUD_DRIFT[0].toFixed(3)}, ${CLOUD_DRIFT[1].toFixed(3)}) * uAmbTime) * ${CLOUD_SCALE.toFixed(3)};
  float n = ambNoise(p) * 0.65 + ambNoise(p * 2.3 + 4.1) * 0.35;
  return 1.0 - smoothstep(0.52, 0.78, n) * ${CLOUD_SHADE.toFixed(3)} * uAmbOn;
}
float ambPool(vec2 xz) {
  float d = length(xz - uAmbPool.xy);
  return mix(1.0, ${POOL_FLOOR.toFixed(3)}, smoothstep(uAmbPool.z * ${POOL_INNER.toFixed(3)}, uAmbPool.z * ${POOL_OUTER.toFixed(3)}, d));
}
float ambGlint(vec2 xz) {
  // One fine noise field drifting with the swell, and only its highest peaks show; a slow wave of brightness crossing it makes
  // them come and go. It was two fields multiplied (twice the lookups on every fragment of the ocean) with about twice the glints.
  float a = ambNoise(xz * 13.0 + vec2(uAmbTime * 0.45, uAmbTime * 0.2));
  float wink = 0.85 + 0.15 * sin(uAmbTime * 1.3 + xz.x * 2.1 - xz.y * 1.7);
  return smoothstep(0.9, 0.97, a * wink) * uAmbOn;
}
`;

/** The same gust field as the shader, for motion driven from the CPU (wheat rows, smoke). */
export function gustAt(x: number, z: number, time: number): number {
  const px = (x - WIND_DIR[0] * time * GUST_SPEED) * GUST_SCALE;
  const pz = (z - WIND_DIR[1] * time * GUST_SPEED) * GUST_SCALE;
  const n = noise2(px, pz) * 0.7 + noise2(px * 2.1 + 7.3, pz * 2.1 + 7.3) * 0.3;
  return smoothstep(0.35, 0.8, n);
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function swayChunk(sway: number): string {
  return /* glsl */ `#include <begin_vertex>
  {
    vec3 ambBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    #ifdef USE_INSTANCING
      ambBase = (modelMatrix * instanceMatrix[3]).xyz;
    #endif
    float ambLean = max(transformed.y, 0.0) * ${sway.toFixed(4)} * uAmbOn;
    float ambG = ambGust(ambBase.xz);
    // A steady lean down-wind that grows with the gust, and a flutter on top of it.
    float ambFlutter = sin(uAmbTime * 2.2 + ambBase.x * 1.3 + ambBase.z * 0.7) * (0.35 + ambG * 0.65);
    float ambPush = 0.25 + ambG * 1.6 + ambFlutter * 0.5;
    transformed.x += ${WIND_DIR[0].toFixed(3)} * ambLean * ambPush;
    transformed.z += ${WIND_DIR[1].toFixed(3)} * ambLean * ambPush;
  }`;
}

const SEA_VERTEX = /* glsl */ `#include <begin_vertex>
  if (position.y > ${(SEA_TOP - 0.04).toFixed(3)}) {
    vec4 ambW0 = modelMatrix * vec4(position, 1.0);
    float ambS = sin(uAmbTime * 1.1 + ambW0.x * 1.7 + ambW0.z * 0.9) * 0.6
               + sin(uAmbTime * 1.7 - ambW0.x * 0.8 + ambW0.z * 2.3) * 0.4;
    transformed.y += ambS * ${WAVE_HEIGHT.toFixed(4)} * uAmbOn;
  }`;

/** How much of a piece of scenery at azimuth `at` stands, with the camera at azimuth `camera` (both round the board's centre): 0 gone, 1 up. The shader's own rule, for the tests. */
export function sinkKeep(at: number, camera: number, open: number, closed: number): number {
  const twoPi = Math.PI * 2;
  const d = Math.abs(((((at - camera + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI);
  return smoothstep(open, closed, d);
}

function sinkChunk(sink: { open: number; closed: number; drop: number }): string {
  return /* glsl */ `
  {
    vec3 ambAt = (modelMatrix * vec4(position, 1.0)).xyz;
    #ifdef USE_INSTANCING
      ambAt = (modelMatrix * instanceMatrix[3]).xyz;
    #endif
    float ambAz = atan(ambAt.x - uAmbCam.x, ambAt.z - uAmbCam.y);
    float ambD = abs(mod(ambAz - uAmbCam.z + PI, PI2) - PI);
    transformed.y -= (1.0 - smoothstep(${sink.open.toFixed(4)}, ${sink.closed.toFixed(4)}, ambD)) * ${sink.drop.toFixed(3)};
  }`;
}

/**
 * Injects the ambient effects into a standard material. Safe to call once per
 * material; the program cache key keeps the variants apart.
 */
export function withAmbient<M extends THREE.MeshStandardMaterial>(material: M, options: AmbientOptions = {}): M {
  const sway = options.sway ?? 0;
  const clouds = options.clouds ?? true;
  const sea = options.sea ?? false;
  const sheen = options.sheen ?? 0;
  const pool = options.pool ?? false;
  const sink = options.sink ?? null;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAmbTime = AMBIENT.time;
    shader.uniforms.uAmbOn = AMBIENT.on;
    shader.uniforms.uAmbPool = AMBIENT.pool;
    shader.uniforms.uAmbCam = AMBIENT.cam;
    shader.uniforms.uAmbSea = AMBIENT.sea;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${COMMON}`)
      .replace("#include <begin_vertex>", (sway > 0 ? swayChunk(sway) : sea ? SEA_VERTEX : "#include <begin_vertex>") + (sink ? sinkChunk(sink) : ""))
      .replace(
        "#include <project_vertex>",
        /* glsl */ `#include <project_vertex>
  {
    vec4 ambW = vec4(transformed, 1.0);
    vec3 ambN = objectNormal;
    #ifdef USE_INSTANCING
      ambW = instanceMatrix * ambW;
      ambN = mat3(instanceMatrix) * ambN;
    #endif
    vAmbWorld = (modelMatrix * ambW).xyz;
    vAmbUp = normalize(mat3(modelMatrix) * ambN).y;
  }`,
      );
    let finish = "";
    if (clouds) finish += "gl_FragColor.rgb *= ambCloud(vAmbWorld.xz);\n";
    if (sheen > 0) finish += `gl_FragColor.rgb *= 1.0 + (ambGust(vAmbWorld.xz) - 0.4) * ${sheen.toFixed(3)} * uAmbOn * smoothstep(0.6, 0.95, vAmbUp);\n`;
    if (sea) {
      // Faces of the swell turned toward the sun catch glints; the flat-shaded facets already shift with the waves.
      finish += "gl_FragColor.rgb *= uAmbSea;\n";
      // Slow lighter and darker patches drifting over the open water, as a swell catches the sky.
      finish += "gl_FragColor.rgb *= mix(1.0, 0.9 + 0.2 * ambNoise(vAmbWorld.xz * 0.45 + vec2(uAmbTime * 0.05, uAmbTime * 0.02)), uAmbOn * smoothstep(0.7, 0.95, vAmbUp));\n";
      finish += `gl_FragColor.rgb += vec3(1.0, 0.93, 0.78) * ambGlint(vAmbWorld.xz) * ${GLINT.toFixed(3)} * smoothstep(0.7, 0.95, vAmbUp);\n`;
    }
    if (pool) finish += "gl_FragColor.rgb *= ambPool(vAmbWorld.xz);\n";
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COMMON}\n${FRAGMENT}`)
      .replace("#include <tonemapping_fragment>", `${finish}#include <tonemapping_fragment>`);
  };
  material.customProgramCacheKey = () => `ambient:${sway}:${clouds ? 1 : 0}:${sea ? 1 : 0}:${sheen}:${pool ? 1 : 0}:${sink ? `${sink.open}:${sink.closed}:${sink.drop}` : 0}`;
  return material;
}

/** Tells sinking scenery where the board's centre is and which side the camera is on. */
export function setCameraSide(cx: number, cz: number, azimuth: number): void {
  AMBIENT.cam.value.set(cx, cz, azimuth);
}

/** Tints every sea surface (1, 1, 1 leaves the palette's own colour). */
export function setSeaTint(r: number, g: number, b: number): void {
  AMBIENT.sea.value.set(r, g, b);
}

/** Centres the light pool on the board; `radius` is the board's radius in world units. */
export function setLightPool(cx: number, cz: number, radius: number): void {
  AMBIENT.pool.value.set(cx, cz, radius);
}

/** Advances the shared clock; `on` fades in and out over about a second so switching presets never pops. */
export function tickAmbient(elapsed: number, delta: number, enabled: boolean): void {
  AMBIENT.time.value = elapsed;
  const target = enabled ? 1 : 0;
  const k = Math.min(1, delta * 1.5);
  AMBIENT.on.value += (target - AMBIENT.on.value) * k;
  if (Math.abs(AMBIENT.on.value - target) < 1e-3) AMBIENT.on.value = target;
}
