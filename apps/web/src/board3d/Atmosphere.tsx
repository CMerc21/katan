"use client";

/**
 * Life above the board (docs/phase15.md §2): chimney smoke from every
 * settlement and city, a flock of birds crossing now and then with their
 * shadows sweeping the land, butterflies over the meadows and fields, a fish
 * leaping from the sea with a ring spreading where it went back in, and warm
 * motes drifting in the light. Everything here only runs on presets with
 * idle motion, rides the same wind as `ambient.ts`, and is seeded from the
 * clock rather than `Math.random`, so it is the same on every reload.
 */

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { HexId } from "@katan/engine";
import { AMBIENT, WIND_DIR, gustAt } from "./ambient";
import { AIRBORNE_LAYER, SLAB_HEIGHT, hexWorld, type Bounds, type World } from "./layout3d";
import { SEA_SLAB_HEIGHT } from "./slab";
import { SMOKE } from "./palette";

/** A deterministic 0–1 hash of two numbers, for picking paths and spots per cycle. */
export function hash01(a: number, b: number): number {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export interface Chimney {
  readonly at: World;
  /** A city smokes harder than a settlement. */
  readonly city: boolean;
}

/* ------------------------------------------------------------------ smoke */

/** Puffs in the air above one chimney at a time (it was five). */
export const PUFFS = 3;
/** The share of settlements and cities with a fire lit. Every one of them smoked, which was a column per corner on a full board. */
export const SMOKE_SHARE = 0.34;
/** Chimney tops above the slab: a settlement's ridge and a city's tower (the models stand about 0.5 and 0.76 tall). */
const SETTLEMENT_TOP = 0.42;
const CITY_TOP = 0.6;

/** Whether the building on this corner has its fire lit: seeded by where it stands, so it is the same for everyone and never flickers. */
export function smokes(at: World): boolean {
  return hash01(at.x * 3.1 + 7, at.z * 5.3 - 2) < SMOKE_SHARE;
}

/** One puff's offset and size at `phase` (0 leaving the chimney, 1 gone). Pure, for the tests. */
export function puffAt(phase: number, gust: number, city: boolean): { up: number; drift: number; size: number } {
  const grow = Math.min(1, phase / 0.12);
  const fade = 1 - Math.max(0, (phase - 0.65) / 0.35);
  const big = city ? 1.35 : 1;
  return {
    up: phase * (city ? 0.6 : 0.5),
    drift: Math.pow(phase, 1.4) * (0.18 + gust * 0.35),
    size: (0.022 + phase * 0.06) * big * grow * Math.max(0, fade),
  };
}

function ChimneySmoke({ chimneys }: { chimneys: readonly Chimney[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: SMOKE, roughness: 1, flatShading: true, transparent: true, opacity: 0.62, depthWrite: false }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const count = Math.max(1, chimneys.length * PUFFS);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    const on = AMBIENT.on.value;
    chimneys.forEach((c, ci) => {
      const seed = hash01(c.at.x, c.at.z);
      const g = gustAt(c.at.x, c.at.z, t);
      const top = SLAB_HEIGHT + (c.city ? CITY_TOP : SETTLEMENT_TOP);
      for (let i = 0; i < PUFFS; i++) {
        const phase = (t * (c.city ? 0.22 : 0.18) + seed + i / PUFFS) % 1;
        const p = puffAt(phase, g, c.city);
        const wobble = Math.sin(t * 1.3 + seed * 9 + i) * 0.015 * phase;
        dummy.position.set(c.at.x + 0.05 + WIND_DIR[0] * p.drift + wobble, top + p.up, c.at.z - 0.03 + WIND_DIR[1] * p.drift - wobble);
        dummy.scale.setScalar(Math.max(1e-4, p.size * on));
        dummy.rotation.set(seed * 6 + phase, i, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(ci * PUFFS + i, dummy.matrix);
      }
    });
    mesh.count = chimneys.length * PUFFS;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={count} ref={ref} args={[geometry, material, count]} frustumCulled={false} layers={AIRBORNE_LAYER} name="chimney-smoke" />;
}

/* ------------------------------------------------------------------ birds */

const FLOCK = 7;
/** A crossing every this many seconds; a crossing takes `CROSS_SECONDS` of it. */
const FLOCK_PERIOD = 26;
const CROSS_SECONDS = 11;
const FLOCK_HEIGHT = 1.5;

/** Where the flock is at time `t`: null between crossings. Pure, for the tests. */
export function flockAt(t: number, bounds: Bounds): { pos: World; heading: number; along: number } | null {
  const cycle = Math.floor(t / FLOCK_PERIOD);
  const local = t - cycle * FLOCK_PERIOD;
  if (local > CROSS_SECONDS) return null;
  // Roughly downwind, swung up to ±50° per crossing, offset sideways so it does not always pass the centre.
  const swing = (hash01(cycle, 1) - 0.5) * 1.75;
  const base = Math.atan2(WIND_DIR[1], WIND_DIR[0]);
  const heading = base + swing;
  const side = (hash01(cycle, 2) - 0.5) * bounds.radius;
  const reach = bounds.radius * 2.6;
  const along = local / CROSS_SECONDS;
  const s = (along - 0.5) * reach;
  const dx = Math.cos(heading);
  const dz = Math.sin(heading);
  return { pos: { x: bounds.cx + dx * s - dz * side, z: bounds.cz + dz * s + dx * side }, heading, along };
}

function wingGeometry(): THREE.BufferGeometry {
  // One wing as a flat triangle from the body out to the tip, along +X.
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.035, 0, 0, -0.03, 0.13, 0, -0.04], 3));
  g.computeVertexNormals();
  return g;
}

function Birds({ bounds, shadows }: { bounds: Bounds; shadows: boolean }) {
  const group = useRef<THREE.Group>(null);
  const birds = useRef<{ g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh }[]>([]);
  const wing = useMemo(wingGeometry, []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3a3430", roughness: 0.9, side: THREE.DoubleSide }), []);
  useEffect(
    () => () => {
      wing.dispose();
      material.dispose();
    },
    [wing, material],
  );
  // V formation: the leader in front, the rest trailing back on alternate sides.
  const slots = useMemo(
    () =>
      Array.from({ length: FLOCK }, (_, i) => {
        const rank = Math.ceil(i / 2);
        const side = i === 0 ? 0 : i % 2 === 0 ? 1 : -1;
        return { back: rank * 0.22, side: side * rank * 0.2, phase: i * 0.7, lift: (hash01(i, 3) - 0.5) * 0.08 };
      }),
    [],
  );
  useFrame(({ clock }) => {
    const root = group.current;
    if (!root) return;
    const t = clock.getElapsedTime();
    const f = flockAt(t, bounds);
    root.visible = f !== null && AMBIENT.on.value > 0.5;
    if (!f) return;
    const dx = Math.cos(f.heading);
    const dz = Math.sin(f.heading);
    // A gentle climb and dip across the crossing, and a slow bank.
    const y = SLAB_HEIGHT + FLOCK_HEIGHT + Math.sin(f.along * Math.PI) * 0.25;
    birds.current.forEach((b, i) => {
      const slot = slots[i]!;
      const wob = Math.sin(t * 0.9 + slot.phase) * 0.03;
      b.g.position.set(f.pos.x - dx * slot.back - dz * slot.side + wob, y + slot.lift + Math.sin(t * 1.4 + slot.phase) * 0.02, f.pos.z - dz * slot.back + dx * slot.side);
      b.g.rotation.set(0, -f.heading, Math.sin(t * 0.6 + slot.phase) * 0.12);
      // Flap in bursts, then glide with the wings held up.
      const burst = Math.sin(t * 0.8 + slot.phase) > -0.2;
      const flap = burst ? Math.sin(t * 11 + slot.phase * 3) * 0.55 : 0.12;
      b.l.rotation.x = flap;
      b.r.rotation.x = -flap;
    });
  });
  return (
    <group ref={group} name="birds" visible={false}>
      {slots.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            if (!g) return;
            const l = g.children[0] as THREE.Mesh;
            const r = g.children[1] as THREE.Mesh;
            birds.current[i] = { g, l, r };
          }}
        >
          {/* Wings along the bird's local Z (left / right of a heading on +X). */}
          <mesh geometry={wing} material={material} rotation={[0, -Math.PI / 2, 0]} castShadow={shadows} layers={AIRBORNE_LAYER} />
          <mesh geometry={wing} material={material} rotation={[0, Math.PI / 2, 0]} castShadow={shadows} layers={AIRBORNE_LAYER} />
          <mesh material={material} position={[0.01, 0, 0]} castShadow={shadows} layers={AIRBORNE_LAYER}>
            <boxGeometry args={[0.09, 0.018, 0.022]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ butterflies */

const BUTTERFLY_COLOURS = ["#fff6d8", "#ffd24a", "#ff9b4a", "#bfe3ff"];
/** One butterfly over each of the first few fields. There were two over each of eight, every one two meshes and a frame callback. */
export const BUTTERFLIES = 3;

function Butterflies({ hexes }: { hexes: readonly HexId[] }) {
  const items = useMemo(
    () =>
      // Spread over the board rather than the first fields in id order.
      [...hexes]
        .sort((a, b) => hash01(hexWorld(a).x + 1, hexWorld(a).z + 2) - hash01(hexWorld(b).x + 1, hexWorld(b).z + 2))
        .slice(0, BUTTERFLIES)
        .map((h, hi) => ({ c: hexWorld(h), seed: hash01(hi + 1, 1), colour: BUTTERFLY_COLOURS[hi % BUTTERFLY_COLOURS.length]! })),
    [hexes],
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  const wing = useMemo(() => {
    const g = new THREE.CircleGeometry(0.03, 5);
    g.translate(0.03, 0, 0);
    return g;
  }, []);
  useEffect(() => () => wing.dispose(), [wing]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    items.forEach((b, i) => {
      const g = refs.current[i];
      if (!g) return;
      // A lazy wander: two slow loops of different sizes, with a hop in height.
      const a = t * (0.35 + b.seed * 0.25) + b.seed * 20;
      const x = b.c.x + Math.cos(a) * 0.45 + Math.sin(a * 2.3) * 0.15;
      const z = b.c.z + Math.sin(a * 1.2) * 0.4;
      g.position.set(x, SLAB_HEIGHT + 0.28 + Math.abs(Math.sin(t * 3 + b.seed * 9)) * 0.08, z);
      g.rotation.y = -a * 1.1;
      const flap = Math.sin(t * 22 + b.seed * 40) * 1.1;
      (g.children[0] as THREE.Object3D).rotation.z = flap;
      (g.children[1] as THREE.Object3D).rotation.z = Math.PI - flap;
      g.visible = AMBIENT.on.value > 0.5;
    });
  });
  return (
    <group name="butterflies">
      {items.map((b, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
        >
          {[0, 1].map((k) => (
            <group key={k}>
              <mesh geometry={wing} rotation={[-Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color={b.colour} side={THREE.DoubleSide} roughness={0.8} emissive={b.colour} emissiveIntensity={0.25} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------- leaping fish */

const FISH_PERIOD = 7;
const FISH_JUMP = 0.9;
const RING_SECONDS = 1.6;

function LeapingFish({ sea }: { sea: readonly HexId[] }) {
  const fish = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const f = fish.current;
    const r = ring.current;
    if (!f || !r || sea.length === 0) return;
    const t = clock.getElapsedTime();
    const cycle = Math.floor(t / FISH_PERIOD);
    const local = t - cycle * FISH_PERIOD;
    const hex = sea[Math.floor(hash01(cycle, 5) * sea.length)]!;
    const c = hexWorld(hex);
    const heading = hash01(cycle, 6) * Math.PI * 2;
    const ox = c.x + (hash01(cycle, 7) - 0.5) * 0.6;
    const oz = c.z + (hash01(cycle, 8) - 0.5) * 0.6;
    const water = SEA_SLAB_HEIGHT - 0.005;
    const on = AMBIENT.on.value > 0.5;
    const k = local / FISH_JUMP;
    f.visible = on && k < 1;
    if (f.visible) {
      const d = (k - 0.5) * 0.4;
      f.position.set(ox + Math.cos(heading) * d, water + Math.sin(k * Math.PI) * 0.22, oz + Math.sin(heading) * d);
      f.rotation.set(0, -heading, -(k - 0.5) * 2.4);
    }
    // The ring spreads from where the fish went back in.
    const rk = (local - FISH_JUMP) / RING_SECONDS;
    r.visible = on && rk > 0 && rk < 1;
    if (r.visible) {
      r.position.set(ox + Math.cos(heading) * 0.2, water + 0.012, oz + Math.sin(heading) * 0.2);
      r.scale.setScalar(0.4 + rk * 1.6);
      if (ringMat.current) ringMat.current.opacity = 0.7 * (1 - rk);
    }
  });
  return (
    <group name="fish">
      <mesh ref={fish} visible={false}>
        <capsuleGeometry args={[0.018, 0.06, 3, 6]} />
        <meshStandardMaterial color="#b9c6cc" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh ref={ring} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.07, 0.09, 24]} />
        <meshBasicMaterial ref={ringMat} color="#e6f3f5" transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ motes */

const MOTES = 60;

const MOTE_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uOn;
uniform vec3 uCentre;
uniform float uRadius;
uniform vec2 uWind;
attribute vec4 seed;
varying float vAlpha;
void main() {
  // Each mote drifts downwind and wraps round inside a disc over the board, bobbing as it goes.
  vec2 span = vec2(uRadius * 2.0);
  vec2 start = (seed.xy - 0.5) * span;
  vec2 p = mod(start + uWind * uTime * (0.08 + seed.z * 0.06) + span * 0.5, span) - span * 0.5;
  float y = 0.35 + seed.w * 1.4 + sin(uTime * (0.4 + seed.z) + seed.x * 30.0) * 0.06;
  vec3 world = vec3(uCentre.x + p.x, y, uCentre.z + p.y);
  float edge = 1.0 - smoothstep(uRadius * 0.7, uRadius, length(p));
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + seed.w * 2.0) + seed.y * 40.0);
  vAlpha = edge * twinkle * uOn;
  vec4 mv = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (2.0 + seed.z * 3.0) * (12.0 / -mv.z);
}
`;

const MOTE_FRAGMENT = /* glsl */ `
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vAlpha;
  gl_FragColor = vec4(vec3(1.0, 0.9, 0.68) * 1.6, a * 0.55);
}
`;

function Motes({ bounds }: { bounds: Bounds }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const seeds = new Float32Array(MOTES * 4);
    for (let i = 0; i < MOTES * 4; i++) seeds[i] = hash01(i, 11);
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(MOTES * 3), 3));
    g.setAttribute("seed", new THREE.Float32BufferAttribute(seeds, 4));
    return g;
  }, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: AMBIENT.time, uOn: AMBIENT.on, uCentre: { value: new THREE.Vector3() }, uRadius: { value: 1 }, uWind: { value: new THREE.Vector2(WIND_DIR[0], WIND_DIR[1]) } },
        vertexShader: MOTE_VERTEX,
        fragmentShader: MOTE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  useLayoutEffect(() => {
    material.uniforms.uCentre!.value.set(bounds.cx, 0, bounds.cz);
    material.uniforms.uRadius!.value = bounds.radius;
  }, [material, bounds]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <points geometry={geometry} material={material} frustumCulled={false} name="motes" />;
}

/* ---------------------------------------------------------------- the lot */

export interface AtmosphereProps {
  bounds: Bounds;
  chimneys: readonly Chimney[];
  sea: readonly HexId[];
  /** Meadow and farmland hexes, where the butterflies are. */
  fields: readonly HexId[];
  shadows: boolean;
}

export function Atmosphere({ bounds, chimneys, sea, fields, shadows }: AtmosphereProps) {
  return (
    <group name="atmosphere">
      {/* The V of birds is the one thing kept as it was; the rest is thinned out (docs/phase15.md §7). */}
      {chimneys.length > 0 && <ChimneySmoke chimneys={chimneys} />}
      <Birds bounds={bounds} shadows={shadows} />
      <Butterflies hexes={fields} />
      <LeapingFish sea={sea} />
      <Motes bounds={bounds} />
    </group>
  );
}
