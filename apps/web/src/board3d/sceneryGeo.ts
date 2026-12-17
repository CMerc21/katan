/**
 * Geometry for the outdoor scenes (docs/phase15.md §5): the open ocean, the
 * bay's shore and mountains with the trees on their foothills, and the rafts
 * the table's props stand on when there is no table. Pure: everything is
 * derived from the board's bounds and a fixed seed, so the scenery is the
 * same on every reload and the shapes can be unit tested.
 */

import * as THREE from "three";
import { bankLayout, pileLayout } from "@/board/props/layout";
import type { Bounds } from "./layout3d";
import { SEA_TOP } from "./palette";
import { BAY_DEPTH, BAY_WATER, OCEAN_LEVEL, OCEAN_REACH, RAFT_DECK } from "./scene";
import { SEA_SLAB_HEIGHT } from "./slab";

/* ------------------------------------------------------------------ noise */

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

/** Ridged fractal noise in 0–1: sharp crests, the way a mountain range folds. */
function ridged(x: number, y: number): number {
  let sum = 0;
  let amp = 0.55;
  let total = 0;
  let fx = x;
  let fy = y;
  for (let o = 0; o < 3; o++) {
    const n = 1 - Math.abs(noise(fx, fy) * 2 - 1);
    sum += n * n * amp;
    total += amp;
    amp *= 0.5;
    fx = fx * 2.1 + 17.3;
    fy = fy * 2.1 + 9.1;
  }
  return sum / total;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------ ocean */

/**
 * The ocean: a disc of facets round the board's centre, fine where the camera
 * looks (about a tile's facet size, so it matches the sea tiles) and coarser
 * with distance, out to `OCEAN_REACH` board radii. It is built with its
 * surface at the sea slabs' local top so the same swell shader moves it, and
 * the mesh is set down so that surface lies at `OCEAN_LEVEL`. Vertex colours
 * run from the tiles' own teal near the board to a lighter blue far out.
 */
export function oceanRings(radius: number): number[] {
  const rings: number[] = [0];
  const fine = radius * 3.2;
  let r = 0;
  let step = 0.8;
  while (r < radius * OCEAN_REACH) {
    r += step;
    if (r > fine) step *= 1.45;
    rings.push(r);
  }
  return rings;
}

export const OCEAN_SEGMENTS = 96;
/** Far out the water turns bluer and lighter, as it does at a grazing angle under an open sky. */
const OCEAN_FAR = "#3F8FC9";

export function buildOceanGeometry(bounds: Bounds): THREE.BufferGeometry {
  const rings = oceanRings(bounds.radius);
  const n = OCEAN_SEGMENTS;
  const positions: number[] = [];
  const colors: number[] = [];
  const near = new THREE.Color(SEA_TOP);
  const deep = new THREE.Color(OCEAN_FAR);
  const tmp = new THREE.Color();
  const point = (ring: number, seg: number): [number, number] => {
    const r = rings[ring]!;
    if (ring === 0) return [bounds.cx, bounds.cz];
    const s = ((seg % n) + n) % n;
    const span = rings[ring]! - rings[ring - 1]!;
    // Jitter each vertex inside its cell, the same for every triangle that shares it.
    const a = ((s + (hash(ring, s) - 0.5) * 0.6) / n) * Math.PI * 2;
    const rr = ring === rings.length - 1 ? r : r + (hash(s, ring + 50) - 0.5) * span * 0.5;
    return [bounds.cx + Math.sin(a) * rr, bounds.cz + Math.cos(a) * rr];
  };
  const push = (p: [number, number]) => {
    positions.push(p[0], SEA_SLAB_HEIGHT, p[1]);
    const d = Math.hypot(p[0] - bounds.cx, p[1] - bounds.cz);
    tmp.copy(near).lerp(deep, smooth(bounds.radius * 1.1, bounds.radius * 4.5, d));
    colors.push(tmp.r, tmp.g, tmp.b);
  };
  for (let ring = 1; ring < rings.length; ring++) {
    for (let seg = 0; seg < n; seg++) {
      const a = point(ring - 1, seg);
      const b = point(ring - 1, seg + 1);
      const c = point(ring, seg);
      const d = point(ring, seg + 1);
      // Counter-clockwise seen from above, so the faces look up.
      push(c);
      push(d);
      push(a);
      if (ring > 1) {
        push(a);
        push(d);
        push(b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Where to put the ocean mesh so its surface lies at `OCEAN_LEVEL`. */
export const OCEAN_MESH_Y = OCEAN_LEVEL - SEA_SLAB_HEIGHT;

/* -------------------------------------------------------------------- bay */

/** The waterline's distance from the board's centre. */
export function bayInner(bounds: Bounds): number {
  return bounds.radius + BAY_WATER;
}

export const BAY_PEAK = 6.8;
/** Shares of the shore's depth: where the sand ends, and where the foothills give way to the range. */
export const BAY_BEACH = 0.12;
export const BAY_FOOTHILLS = 0.28;

/**
 * The shore's height at a world point: sea bed, then a beach that comes out
 * of the water at the bay's inner radius, rolling green foothills, a folded
 * range rising to `BAY_PEAK`, and a fall at the back (which the haze hides).
 */
export function bayHeight(x: number, z: number, bounds: Bounds): number {
  const r = Math.hypot(x - bounds.cx, z - bounds.cz);
  const t = (r - bayInner(bounds)) / BAY_DEPTH;
  if (t <= 0) return -0.4;
  // The waterline wanders a little, so the beach is not a perfect circle.
  const wander = (noise(x * 0.18 + 31, z * 0.18 + 7) - 0.5) * 0.05;
  const s = t + wander;
  let base: number;
  if (s < 0.06) base = lerp(-0.4, OCEAN_LEVEL + 0.03, clamp01(s / 0.06));
  else if (s < BAY_BEACH) base = lerp(OCEAN_LEVEL + 0.03, 0.36, (s - 0.06) / (BAY_BEACH - 0.06));
  else base = lerp(0.36, 1.15, smooth(BAY_BEACH, BAY_FOOTHILLS + 0.06, s));
  const lumps = (noise(x * 0.7, z * 0.7) - 0.4) * 0.5 * smooth(BAY_BEACH, BAY_FOOTHILLS, s);
  const envelope = smooth(BAY_FOOTHILLS - 0.06, 0.58, s) * (1 - 0.5 * smooth(0.78, 1, s));
  const range = envelope * BAY_PEAK * (0.3 + 0.7 * ridged(x * 0.16 + 3.1, z * 0.16 + 11.7));
  return base + Math.max(0, lumps) + range;
}

const SAND = new THREE.Color("#EBDCA9");
const GRASS = new THREE.Color("#8CBF63");
const GRASS_DARK = new THREE.Color("#5C9A50");
const ROCK = new THREE.Color("#8C8F99");
const ROCK_DARK = new THREE.Color("#6C7280");
const SNOW = new THREE.Color("#F7F7F3");

/** A face's colour from its height and how level it is (`up` is the normal's Y). */
export function bayColour(height: number, up: number, vary: number, out = new THREE.Color()): THREE.Color {
  if (height < 0.4) out.copy(SAND);
  else if (height > 4.1 + vary * 0.8 && up > 0.42) out.copy(SNOW);
  else if (up < 0.72 && height > 1.3) out.copy(ROCK).lerp(ROCK_DARK, vary);
  else if (height > 3) out.copy(ROCK).lerp(SNOW, 0.25);
  else out.copy(GRASS).lerp(GRASS_DARK, clamp01((height - 0.5) / 1.8) * 0.7 + vary * 0.3);
  return out.multiplyScalar(0.94 + vary * 0.12);
}

export const BAY_SEGMENTS = 144;
export const BAY_RINGS = 18;

export function buildBayGeometry(bounds: Bounds): THREE.BufferGeometry {
  const r0 = bayInner(bounds) - 0.4;
  const depth = BAY_DEPTH + 0.4;
  const n = BAY_SEGMENTS;
  const m = BAY_RINGS;
  const grid: THREE.Vector3[][] = [];
  for (let j = 0; j <= m; j++) {
    const row: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const edge = j === 0 || j === m;
      const a = ((i + (edge ? 0 : (hash(i + 3, j) - 0.5) * 0.55)) / n) * Math.PI * 2;
      // Rings bunch toward the water, where the beach and foothills need the detail.
      const k = Math.pow((j + (edge ? 0 : (hash(j + 9, i) - 0.5) * 0.5)) / m, 1.25);
      const r = r0 + depth * k;
      const x = bounds.cx + Math.sin(a) * r;
      const z = bounds.cz + Math.cos(a) * r;
      row.push(new THREE.Vector3(x, bayHeight(x, z, bounds), z));
    }
    grid.push(row);
  }
  const positions: number[] = [];
  const colors: number[] = [];
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const colour = new THREE.Color();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, seed: number) => {
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    const up = ab.cross(ac).normalize().y;
    bayColour((a.y + b.y + c.y) / 3, Math.abs(up), hash(seed, seed * 0.37 + 1), colour);
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(colour.r, colour.g, colour.b);
    }
  };
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) {
      const a = grid[j]![i]!;
      const b = grid[j]![(i + 1) % n]!;
      const c = grid[j + 1]![i]!;
      const d = grid[j + 1]![(i + 1) % n]!;
      const seed = j * n + i;
      tri(c, d, a, seed);
      tri(a, d, b, seed + 0.5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export interface BayTree {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly shade: number;
}

/** Pines on the foothills: seeded spots between the beach and the range, skipping anything too steep or too high. */
export function bayTrees(bounds: Bounds, count = 420): BayTree[] {
  const out: BayTree[] = [];
  const r0 = bayInner(bounds);
  for (let i = 0; i < count * 3 && out.length < count; i++) {
    const a = hash(i, 1.5) * Math.PI * 2;
    const t = lerp(BAY_BEACH + 0.02, BAY_FOOTHILLS + 0.16, hash(i, 2.5));
    const r = r0 + BAY_DEPTH * t;
    const x = bounds.cx + Math.sin(a) * r;
    const z = bounds.cz + Math.cos(a) * r;
    const y = bayHeight(x, z, bounds);
    if (y < 0.42 || y > 2.8) continue;
    // Stand in clumps: keep a spot only where a slow noise says "wood".
    if (noise(x * 0.35 + 5, z * 0.35 + 2) < 0.42) continue;
    out.push({ x, y: y - 0.05, z, scale: 0.75 + hash(i, 3.5) * 0.9, shade: hash(i, 4.5) });
  }
  return out;
}

/* ------------------------------------------------------------------ rafts */

export interface RaftRect {
  readonly cx: number;
  readonly cz: number;
  /** Size along X and along Z. */
  readonly w: number;
  readonly d: number;
}

function rectFrom(x0: number, z0: number, x1: number, z1: number): RaftRect {
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: Math.abs(x1 - x0), d: Math.abs(z1 - z0) };
}

/**
 * The decks under the table's props when the board stands on water: one under
 * the bank, one under each seat's pile (longer under Crown & Castle, where
 * the improvement card lies before the pile) and one under the dice tray.
 * Each is the prop's own layout rectangle with a margin. The bank and the
 * piles are laid out from `props` (the bounds `GameScreen` gives them), the
 * dice tray from `board` (the diorama's own bounds).
 */
export function raftRects(props: Bounds, board: Bounds, seats: number, crown: boolean, tides = false): RaftRect[] {
  const out: RaftRect[] = [];
  const bank = bankLayout(props, crown ? 8 : 5, crown);
  out.push(rectFrom(bank.rect.x0 - 0.6, bank.rect.z0 - 0.7, bank.rect.x1 + 0.6, bank.rect.z1 + 0.65));
  for (let s = 0; s < seats; s++) {
    const p = pileLayout(props, s);
    const a0 = crown ? -1.75 : -0.3;
    const a1 = 2.3;
    const c0 = -0.4;
    // Tides: the ships stand in a second line beyond the first.
    const c1 = tides ? 2.1 : 1.65;
    const corner = (a: number, c: number) => ({ x: p.origin.x + p.along.x * a + p.across.x * c, z: p.origin.z + p.along.z * a + p.across.z * c });
    const p0 = corner(a0, c0);
    const p1 = corner(a1, c1);
    out.push(rectFrom(p0.x, p0.z, p1.x, p1.z));
  }
  const dx = board.cx - (crown ? 1.1 : 0.9);
  const dz = board.maxZ + 1.3;
  const half = crown ? 1.05 : 0.85;
  out.push(rectFrom(dx - half, dz - 0.6, dx + half, dz + 0.6));
  return out;
}

const PLANK = 0.24;
const PLANK_GAP = 0.02;
const DECK_THICKNESS = 0.045;
const PLANK_LIGHT = new THREE.Color("#D9B88C");
const PLANK_DARK = new THREE.Color("#B48E62");
const LOG = new THREE.Color("#7A5335");

/** Appends an axis-aligned box to the buffers, one colour on every face. */
function pushBox(positions: number[], colors: number[], cx: number, cy: number, cz: number, w: number, h: number, d: number, colour: THREE.Color): void {
  const box = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const pos = box.attributes.position!.array;
  for (let i = 0; i < pos.length; i += 3) {
    positions.push(pos[i]! + cx, pos[i + 1]! + cy, pos[i + 2]! + cz);
    colors.push(colour.r, colour.g, colour.b);
  }
  box.dispose();
}

/**
 * Every raft as one geometry: planks laid along each deck's longer side, in
 * slightly different shades with a gap between them, on two or three logs
 * that sit in the water. The deck's top is at `RAFT_DECK`.
 */
export function buildRaftGeometry(rects: readonly RaftRect[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const colour = new THREE.Color();
  const logSize = RAFT_DECK - DECK_THICKNESS - OCEAN_LEVEL + 0.08;
  rects.forEach((r, ri) => {
    const alongX = r.w >= r.d;
    const span = alongX ? r.d : r.w;
    const length = alongX ? r.w : r.d;
    const count = Math.max(1, Math.round(span / PLANK));
    const width = span / count;
    for (let k = 0; k < count; k++) {
      const off = -span / 2 + width * (k + 0.5);
      // Ragged ends: each plank is a touch longer or shorter than its neighbours.
      const len = length + (hash(ri + 1, k) - 0.5) * 0.12;
      colour.copy(PLANK_LIGHT).lerp(PLANK_DARK, hash(k, ri + 7));
      if (alongX) pushBox(positions, colors, r.cx, RAFT_DECK - DECK_THICKNESS / 2, r.cz + off, len, DECK_THICKNESS, width - PLANK_GAP, colour);
      else pushBox(positions, colors, r.cx + off, RAFT_DECK - DECK_THICKNESS / 2, r.cz, width - PLANK_GAP, DECK_THICKNESS, len, colour);
    }
    // Logs across the planks, under the deck.
    const logs = Math.max(2, Math.round(length / 1.3));
    for (let k = 0; k < logs; k++) {
      const off = -length / 2 + (length * (k + 0.5)) / logs;
      const y = RAFT_DECK - DECK_THICKNESS - logSize / 2;
      if (alongX) pushBox(positions, colors, r.cx + off, y, r.cz, 0.16, logSize, span + 0.14, LOG);
      else pushBox(positions, colors, r.cx, y, r.cz + off, span + 0.14, logSize, 0.16, LOG);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
