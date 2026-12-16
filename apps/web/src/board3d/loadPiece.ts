/**
 * GLB figurines. Meshy exports (apps/web/public/models/<name>.glb) are a
 * single mesh pivoted at its centre with no normals and no material.
 * `loadPiece(name, options)` fetches one through GLTFLoader, caches the
 * prepared geometry by name (one download, one normal pass and one zone
 * split per piece for the whole session), and returns a fresh Group per
 * call: the mesh is lifted by the model's actual minimum Y so its foot sits
 * at the group's origin (never an assumed -0.5), and the group is scaled to
 * `PIECES[name].fit` in world units (hex edge = 1): uniformly to a height,
 * or per axis to explicit width (x), height (y) and length (z).
 *
 * A model whose length runs along its local X (`axis: "x"`) is turned a
 * quarter turn about Y inside the group so X maps to Z; every piece then
 * presents its length on Z and the road orientation logic applies.
 *
 * Colour comes from the caller so one helper serves every piece. A piece
 * with `zones` is split by vertex Y in the raw model space (before scale):
 * the base (y ≤ baseMaxY) and the top (y ≥ topMinY) take the caller's
 * `color`, the middle takes `neutral` (plaster, stone, wood, hull). Either
 * threshold may be omitted (a ship colours only its sail). A piece without
 * zones is one material in `color`.
 *
 * A zone set with `detail` splits the middle band again by which way each
 * triangle faces: level faces (|ny| > 0.85) are the cap (wall tops,
 * battlements, terraces), sloped faces (0.3 < |ny| ≤ 0.85) are the roof, and
 * the rest stay the wall. The city models are one grey mass otherwise; with
 * the roofs in the player's colour and the caps a lighter stone they read as
 * buildings, and whose they are, from the default camera.
 *
 * A piece with `parts` (the Blender-built set in `tools/models/`) carries
 * its own named materials instead: every part whose material name starts
 * with `player` takes the caller's `color`, `glow*` parts are lit windows
 * drawn unlit past 1.0 so the bloom catches them, and every other part keeps
 * the colour baked into the GLB (plaster, timber, stone). The pieces come out
 * multi-coloured by construction rather than by guessing at heights. The set
 * is built faceted (flat colours on crisp facets, the detail modelled): the
 * GLBs carry no normals and each triangle gets a flat one here, though a
 * smooth build's exported normals would be kept. Each carries one baked
 * detail map as well (tools/models/surface.py): soft ambient occlusion and a
 * slight shift of shade from part to part, all around white, that multiplies
 * over whichever colour the part takes. A painted build adds procedural
 * surface patterns and a normal map. `userData.textures` holds them.
 *
 * Settlements, cities (in all four forms), knights, roads, ships and the
 * barbarians' ship each come in three designs (`pieceDesigns.ts`): the file is
 * `<name>_<design>.glb` and `pieceConfig` gives the scale they share. Those
 * models stand on their own base in the owner's colour, and `player_dark*`
 * parts take that colour a shade down.
 *
 * A failed fetch or parse rejects; `usePiece` turns that into `null` so the
 * caller can keep the procedural figure as a fallback.
 */

import { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EDGE_LENGTH } from "./layout3d";
import { withAmbient } from "./ambient";
import { usePieceDesigns } from "@/game/settings";
import type { PieceDesign, PieceKind } from "./pieceDesigns";

export type PieceName = "robber" | "settlement" | "city" | "road" | "metropolis" | "metropolis_walled" | "city_walled" | "ship" | "barbarian_ship" | "pirate" | "merchant" | "knight_1" | "knight_2" | "knight_3" | "knight_4" | "palisade" | "port_sign" | "track_tile_1" | "track_tile_2" | "track_tile_3" | "track_marker" | "track_tower";

/** Y thresholds in the raw model's local space (before scaling). */
export interface PieceZones {
  /** Triangles at or below this are the base; omit for no base zone. */
  baseMaxY?: number;
  /** Triangles at or above this are the top; omit for no top zone. */
  topMinY?: number;
  /** Split the middle band by facing into wall, roof and cap (see the header). */
  detail?: boolean;
}

export interface PieceConfig {
  zones: PieceZones | null;
  /** The GLB carries named materials (`player*`, `glow*`, the rest baked); see the header. */
  parts?: boolean;
  /** The whole model in the caller's colour (roads). */
  fullPlayerColor?: boolean;
  /** The model's length runs along its local X; turn it so the length is on Z. */
  axis?: "x";
  /** World units: scale uniformly so the Y extent is `height`, or per axis so X, Y and Z extents are `width`, `height`, `length`. */
  fit: { height: number } | { width: number; height: number; length: number };
  /**
   * World units per model unit, one number or one per axis. Set by `pieceConfig` for a piece that comes in designs, and
   * it wins over `fit`: the three designs of a kind are built to one scale, so a tower stands taller than a keep on the
   * same base instead of every model being squeezed into one box.
   */
  unit?: number | readonly [number, number, number];
}

/**
 * The 2× the procedural figures are drawn at (docs/props.md §4), already
 * folded into the world sizes below. It was 1.5×, at which a settlement
 * (0.27 tall) stood lower than the cabin on the forest tile beside it and a
 * level-1 knight (0.26) vanished among the sheep; the terrain props are now
 * drawn at `PROP_SCALE` (0.72) as well, so the pieces are the biggest things
 * on the land.
 */
const FIGURE_SCALE = 2;
/**
 * The plain city's world height. Both upgrades stand taller than it, and the
 * walled models share one footprint so the wall ring reads the same size on a
 * walled city and a walled metropolis.
 */
export const CITY_HEIGHT = 0.76;
export const WALL_FOOTPRINT = 0.72;
const GREY = "#8a8f99";
const WOOD = "#8b6a45";
const NEAR_BLACK = "#1a1a1a";
const DARK_RED = "#7a2a2a";

/** Neutral colours the figures pass as `neutral` / `color`, kept next to the zones they colour. */
export const PIECE_COLORS = { grey: GREY, wood: WOOD, nearBlack: NEAR_BLACK, darkRed: DARK_RED, merchant: "#c9b58a" } as const;

/** The track's sea tiles are modelled one unit to each corner and drawn a hair inside the hex grid so they read as separate tiles. */
export const TRACK_TILE_UNIT = 0.985;
/** How far the water's surface stands above a track tile's foot, in world units (the model's slab is 0.2 deep). */
export const TRACK_TILE_DEPTH = 0.2 * TRACK_TILE_UNIT;

/** World height of each knight level's model, tip of the spear or banner included. */
const KNIGHT_HEIGHTS = [0.49, 0.45, 0.49, 0.71] as const;

export const PIECES: Record<PieceName, PieceConfig> = {
  // Every piece is Blender-built from a script in tools/models/ and carries named parts (see the header).
  // Hooded and cloaked, pale eyes in the shadow of the hood (tools/models/robber.py).
  robber: { zones: null, parts: true, fit: { height: 0.5 } },
  // A tall timber-framed house under a steep shingled roof: roof and plinth in the player's colour. Taller than it was
  // (0.40) with the model's new proportions, so its pale walls show under the roof from the playing camera (docs/phase17.md §7).
  settlement: { zones: null, parts: true, fit: { height: 0.24 * FIGURE_SCALE } },
  // A small stone castle, so it cannot be mistaken for the cottage: a keep under a steep roof, two round towers with
  // pointed roofs, a gatehouse and a banner. Roofs, banner and plinth in the player's colour; wider than a settlement.
  city: { zones: null, parts: true, fit: { width: 0.56, height: CITY_HEIGHT, length: 0.56 } },
  // A plank causeway: boards in the player's colour on timber runners. 0.78 long, 0.15 wide, 0.075 thick, stopping short of the vertices.
  road: { zones: null, parts: true, fit: { width: 0.15 * EDGE_LENGTH, height: 0.075 * EDGE_LENGTH, length: 0.78 * EDGE_LENGTH } },
  // Replaces the city at a metropolis vertex: taller than the plain city (CITY_HEIGHT), with a gilt crown round its spire.
  metropolis: { zones: null, parts: true, fit: { width: 0.66, height: 0.82, length: 0.66 } },
  // Replaces the city when the vertex has a wall: the wall ring makes it wider (WALL_FOOTPRINT) and it stands taller than the plain city.
  city_walled: { zones: null, parts: true, fit: { width: WALL_FOOTPRINT, height: 0.81, length: WALL_FOOTPRINT } },
  // A metropolis that also has a wall: the same wall footprint as `city_walled`, the tallest piece on the board.
  metropolis_walled: { zones: null, parts: true, fit: { width: WALL_FOOTPRINT, height: 0.89, length: WALL_FOOTPRINT } },
  // A cog on a sea edge, length on Z: the sail and pennant take the player's colour, the hull is `neutral` (wood, or black for a pirate ship).
  ship: { zones: null, parts: true, fit: { width: 0.26, height: 0.6, length: 0.76 } },
  // The fleet's longship on the table track, length on Z: striped dark red sail, shields along the rails.
  barbarian_ship: { zones: null, parts: true, fit: { width: 0.3, height: 0.5, length: 0.65 } },
  // A black-hulled ship with a dark red sail at the sea hex centre, length on Z along the hex's flat sides.
  pirate: { zones: null, parts: true, fit: { width: 0.3, height: 0.6, length: 0.62 } },
  // Hex centre like the robber: a stout trader with a lantern on a staff; hat, bedroll and plinth (the `player` parts) take the caller's colour.
  merchant: { zones: null, parts: true, fit: { height: 0.46 } },
  // Vertex pieces; the level is which model loads. Surcoat, shield and plinth in the player's colour, steel armour:
  // 1 a footman with a spear and a round shield, 2 a closed helm with a plume and a sword, 3 a crowned helm and a cape,
  // 4 the Champion (Banner & Blade), gilded and winged with a banner on his back. The heights are the models' own
  // (spear and banner included) at KNIGHT_SCALE, so the bodies grow a little with each level.
  knight_1: { zones: null, parts: true, fit: { height: KNIGHT_HEIGHTS[0] } },
  knight_2: { zones: null, parts: true, fit: { height: KNIGHT_HEIGHTS[1] } },
  knight_3: { zones: null, parts: true, fit: { height: KNIGHT_HEIGHTS[2] } },
  knight_4: { zones: null, parts: true, fit: { height: KNIGHT_HEIGHTS[3] } },
  // Banner & Blade: a wall of stakes across a road. Its width is X, and Z runs along the edge like a road's length.
  palisade: { zones: null, parts: true, fit: { height: 0.36 } },
  // At each port's edge midpoint on the sea side, its board (the model's +Z) facing the land hex.
  port_sign: { zones: null, parts: true, fit: { height: 0.4 } },
  // The barbarian track (tools/models/track.py): three hexes of dark water with crests, rocks, a wreck and a totem, drawn at the
  // track tile's radius with the water's surface `TRACK_TILE_DEPTH` above the model's foot; a buoy on each step of the course
  // (its pennant is the `player` part: bone, then gold once the fleet has passed); and the watchtower on the landing.
  track_tile_1: { zones: null, parts: true, fit: { height: 0.32 }, unit: TRACK_TILE_UNIT },
  track_tile_2: { zones: null, parts: true, fit: { height: 0.53 }, unit: TRACK_TILE_UNIT },
  track_tile_3: { zones: null, parts: true, fit: { height: 0.76 }, unit: TRACK_TILE_UNIT },
  track_marker: { zones: null, parts: true, fit: { height: 0.26 } },
  track_tower: { zones: null, parts: true, fit: { height: 0.66 } },
};

/** The kind a piece belongs to when it comes in designs (docs/phase15.md §8); the rest have one model. */
export const PIECE_KIND: Partial<Record<PieceName, PieceKind>> = {
  settlement: "settlement",
  city: "city",
  city_walled: "city",
  metropolis: "city",
  metropolis_walled: "city",
  road: "road",
  ship: "ship",
  barbarian_ship: "fleet",
  knight_1: "knight",
  knight_2: "knight",
  knight_3: "knight",
  knight_4: "knight",
};

/** The GLB a piece loads: `<name>_<design>` for a piece that comes in designs, `<name>` for the rest. */
export function pieceFile(name: PieceName, design: PieceDesign = "a"): string {
  return PIECE_KIND[name] ? `${name}_${design}` : name;
}

/**
 * How many model units each knight's listed world height (`KNIGHT_HEIGHTS`) stands for, per design. The models are not
 * one height (a rider's lance, the Champion's banner), so the height alone would shrink the tall ones: these keep the
 * bodies in step from level to level, a little larger with each.
 */
const KNIGHT_SPAN: Record<PieceDesign, readonly [number, number, number, number]> = {
  a: [1.114, 0.9, 1.065, 1.315],
  b: [1.065, 0.9, 0.907, 1.315],
  c: [1.167, 1.0, 1.02, 1.48],
};

/**
 * A piece's config for one of its designs. Each kind's three models share a scale, taken from the sizes in `PIECES` so
 * a change there carries to all three: a settlement's base disc is one model unit across and the piece's listed height
 * one unit tall; every city form is at the plain city's scale (the keep is 1.37 units tall); roads and ships are fitted
 * by their length.
 */
export function pieceConfig(name: PieceName, design: PieceDesign = "a"): PieceConfig {
  const base = PIECES[name];
  const kind = PIECE_KIND[name];
  if (!kind) return base;
  const fit = base.fit;
  switch (kind) {
    case "settlement":
      return { ...base, unit: fit.height };
    case "city":
      return { ...base, unit: CITY_HEIGHT / 1.37 };
    case "knight":
      return { ...base, unit: fit.height / KNIGHT_SPAN[design][Number(name.slice(-1)) - 1]! };
    case "road":
      return "width" in fit ? { ...base, unit: [fit.width / 0.215, fit.height / 0.11, fit.length] } : base;
    case "ship":
      return "width" in fit ? { ...base, unit: fit.length / 1.31 } : base;
    case "fleet":
      return "width" in fit ? { ...base, unit: fit.length / 1.4 } : base;
    default: {
      const never: never = kind;
      return never;
    }
  }
}

/** Material slot order for a zoned piece; a `detail` piece adds the roof and cap slots. */
export const ZONE_BASE = 0;
export const ZONE_MIDDLE = 1;
export const ZONE_TOP = 2;
export const ZONE_ROOF = 3;
export const ZONE_CAP = 4;
/** Facing thresholds for the `detail` split: |ny| above the first is a cap, above the second a roof. */
export const CAP_NY = 0.85;
export const ROOF_NY = 0.3;

export function zoneCount(zones: PieceZones): number {
  return zones.detail ? 5 : 3;
}

export const MODEL_PATH = "/models";

export interface PieceMaterialOptions {
  /** The piece's colour: the player's for pieces, the sail's for ships, near-black for the robber. */
  color: string;
  /** The middle zone's colour on a zoned piece (walls, stone, wood, hull); defaults to `color`. */
  neutral?: string;
  /** `detail` pieces: the sloped faces; defaults to `neutral`. */
  roof?: string;
  /** `detail` pieces: the level faces of the middle band; defaults to `neutral`. */
  cap?: string;
  roughness?: number;
  metalness?: number;
  /** Translucent placement preview, as `Mat`'s `ghost`. */
  ghost?: boolean;
  /** Shade with the geometry's own normals instead of flat faces; `parts` pieces set it themselves. */
  smooth?: boolean;
  /** `parts` pieces: darken the baked parts too (an inactive knight); the caller dims `color` itself. */
  dim?: boolean;
}

export interface PieceOptions extends PieceMaterialOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/** `color` darkened for an inactive piece (inactive knights: zone colours × 0.55). */
/** How far `dim` darkens a colour (an inactive knight). */
export const DIM_FACTOR = 0.55;

export function dimColor(color: string, factor = DIM_FACTOR): string {
  return `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`;
}

const loader = new GLTFLoader();
/** Prepared geometries by file (`pieceFile`), so each design of a piece is fetched and prepared once. */
const geometries = new Map<string, Promise<THREE.BufferGeometry>>();

/** The first mesh in a parsed scene; Meshy files hold exactly one. */
function firstMesh(gltf: GLTF): THREE.Mesh {
  let found: THREE.Mesh | null = null;
  gltf.scene.traverse((o) => {
    if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
  });
  if (!found) throw new Error("GLB has no mesh");
  return found;
}

/** Which zone a triangle belongs to, by the Y of its centroid in raw model space and, on a `detail` piece, its normal's Y. */
export function zoneOf(y: number, zones: PieceZones, ny = 0): number {
  if (zones.baseMaxY !== undefined && y <= zones.baseMaxY) return ZONE_BASE;
  if (zones.topMinY !== undefined && y >= zones.topMinY) return ZONE_TOP;
  if (zones.detail) {
    const k = Math.abs(ny);
    if (k > CAP_NY) return ZONE_CAP;
    if (k > ROOF_NY) return ZONE_ROOF;
  }
  return ZONE_MIDDLE;
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

/** The Y component of triangle `t`'s unit normal (0 for a degenerate triangle). */
function triangleNormalY(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, t: number): number {
  _a.fromBufferAttribute(pos, t * 3);
  _b.fromBufferAttribute(pos, t * 3 + 1);
  _c.fromBufferAttribute(pos, t * 3 + 2);
  _b.sub(_a);
  _c.sub(_a);
  _b.cross(_c);
  const len = _b.length();
  return len === 0 ? 0 : _b.y / len;
}

/**
 * Reorder a non-indexed geometry's triangles into base / middle / top (and,
 * with `detail`, roof / cap) runs and register one draw group per zone, so a
 * material array colours them apart.
 */
export function splitZones(geometry: THREE.BufferGeometry, zones: PieceZones): THREE.BufferGeometry {
  const pos = geometry.getAttribute("position");
  const tris = pos.count / 3;
  const zonesTotal = zoneCount(zones);
  const buckets: number[][] = Array.from({ length: zonesTotal }, () => []);
  for (let t = 0; t < tris; t++) {
    const y = (pos.getY(t * 3) + pos.getY(t * 3 + 1) + pos.getY(t * 3 + 2)) / 3;
    buckets[zoneOf(y, zones, zones.detail ? triangleNormalY(pos, t) : 0)]!.push(t);
  }
  const out = new Float32Array(pos.count * 3);
  const src = pos.array as ArrayLike<number>;
  let cursor = 0;
  const result = new THREE.BufferGeometry();
  for (let zone = 0; zone < zonesTotal; zone++) {
    const start = cursor;
    for (const t of buckets[zone]!) {
      for (let k = 0; k < 9; k++) out[cursor * 3 + k] = src[t * 9 + k]!;
      cursor += 3;
    }
    result.addGroup(start, cursor - start, zone);
  }
  result.setAttribute("position", new THREE.BufferAttribute(out, 3));
  return result;
}

/** Bake the node transform in, keep positions only, split zones, and add the flat normals the export lacks. */
export function prepareGeometry(raw: THREE.BufferGeometry, config: PieceConfig, matrix?: THREE.Matrix4): THREE.BufferGeometry {
  let geometry = raw.clone();
  if (matrix) geometry.applyMatrix4(matrix);
  for (const name of Object.keys(geometry.attributes)) if (name !== "position") geometry.deleteAttribute(name);
  // Non-indexed: one vertex per corner, so normals are per face (flat) and triangles can be regrouped.
  if (geometry.index) geometry = geometry.toNonIndexed();
  if (config.zones) geometry = splitZones(geometry, config.zones);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

/** One named part of a `parts` piece: its material name and baked colour (sRGB hex). */
export interface PiecePart {
  readonly name: string;
  readonly color: string;
}

/** The baked atlas pair of a `parts` piece (either may be missing on an untextured build). */
export interface PieceTextures {
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
}

/**
 * The detail map is stored a little under white so it can brighten as well as darken (tools/models/surface.py,
 * `HEADROOM`, in display values); a textured part's colour is multiplied back up by this, in linear light.
 */
export const DETAIL_GAIN = 1.15 ** 2.2;

/** Whether a part takes the owner's colour / is a lit window. */
export const isPlayerPart = (name: string) => name.startsWith("player");
/**
 * `player_dark*` parts take the owner's colour a shade down (linear), so a piece can carry two tones of it: the lower
 * tier of a roof, every other log of a road, a sail's stripes. It rides on the player group's vertex colours.
 */
export const PLAYER_DARK_SHADE = 0.5;
export const playerShade = (name: string) => (name.startsWith("player_dark") ? PLAYER_DARK_SHADE : 1);
export const isGlowPart = (name: string) => name.startsWith("glow");
/** A part the caller may recolour through `neutral` (the ship's hull: wood, or black for a pirate). */
export const isNeutralPart = (name: string) => name.startsWith("neutral");

/**
 * The draw groups a `parts` piece is merged into. The GLB carries a material
 * per part (up to twenty), but every part is one of four kinds, and within a
 * kind the materials differ only in colour: so each kind is one draw group,
 * and the baked and lit colours ride on a vertex colour attribute instead of
 * a material each. A settlement went from 21 draw calls to 3, which is what a
 * board of figurines and four players' piles of them cost per frame.
 */
export const PART_SLOTS = ["player", "neutral", "baked", "glow"] as const;
export type PartSlot = (typeof PART_SLOTS)[number];

export function partSlot(name: string): PartSlot {
  if (isPlayerPart(name)) return "player";
  if (isGlowPart(name)) return "glow";
  if (isNeutralPart(name)) return "neutral";
  return "baked";
}

/**
 * Merge every primitive of a `parts` GLB into one non-indexed geometry with
 * one draw group per part slot present (`PART_SLOTS` order), each vertex
 * coloured with its part's baked colour (linear, as the material held it),
 * and record the slots on `userData.parts` for `pieceMaterials`.
 */
export function preparePartsGeometry(gltf: GLTF): THREE.BufferGeometry {
  gltf.scene.updateMatrixWorld(true);
  type Chunk = { positions: Float32Array[]; normals: Float32Array[]; uvs: Float32Array[]; colors: Float32Array[]; color: string | null };
  const chunks = new Map<PartSlot, Chunk>();
  const textures: PieceTextures = { map: null, normalMap: null };
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
    const name = material?.name || "part";
    let g = mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    // The faceted build (tools/models, KATAN_STYLE=facet, the default) exports no normals, so each triangle gets its own flat one here; a smooth build's exported normals are kept.
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    const slot = partSlot(name);
    const chunk = chunks.get(slot) ?? { positions: [], normals: [], uvs: [], colors: [], color: null };
    const count = g.getAttribute("position").count;
    chunk.positions.push(Float32Array.from(g.getAttribute("position").array as ArrayLike<number>));
    chunk.normals.push(Float32Array.from(g.getAttribute("normal").array as ArrayLike<number>));
    const uv = g.getAttribute("uv");
    chunk.uvs.push(uv ? Float32Array.from(uv.array as ArrayLike<number>) : new Float32Array(count * 2));
    const c = material?.color ?? new THREE.Color(0x808080);
    const colors = new Float32Array(count * 3);
    // A player part's vertex colour is its shade of the owner's colour, not the red it was modelled in.
    const shade = playerShade(name);
    const rgb = slot === "player" ? [shade, shade, shade] : [c.r, c.g, c.b];
    for (let i = 0; i < count; i++) colors.set(rgb, i * 3);
    chunk.colors.push(colors);
    chunk.color ??= `#${c.getHexString()}`;
    // Every textured part shares the piece's one atlas pair.
    textures.map ??= material?.map ?? null;
    textures.normalMap ??= material?.normalMap ?? null;
    chunks.set(slot, chunk);
    g.dispose();
  });
  if (chunks.size === 0) throw new Error("GLB has no mesh");
  const total = [...chunks.values()].reduce((n, c) => n + c.positions.reduce((m, a) => m + a.length, 0), 0);
  const position = new Float32Array(total);
  const normal = new Float32Array(total);
  const color = new Float32Array(total);
  const uv = new Float32Array((total / 3) * 2);
  const result = new THREE.BufferGeometry();
  const parts: PiecePart[] = [];
  let cursor = 0;
  for (const slot of PART_SLOTS) {
    const chunk = chunks.get(slot);
    if (!chunk) continue;
    const start = cursor / 3;
    chunk.positions.forEach((a, i) => {
      position.set(a, cursor);
      normal.set(chunk.normals[i]!, cursor);
      color.set(chunk.colors[i]!, cursor);
      uv.set(chunk.uvs[i]!, (cursor / 3) * 2);
      cursor += a.length;
    });
    result.addGroup(start, cursor / 3 - start, parts.length);
    parts.push({ name: slot, color: chunk.color ?? "#808080" });
  }
  result.setAttribute("position", new THREE.BufferAttribute(position, 3));
  result.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  result.setAttribute("color", new THREE.BufferAttribute(color, 3));
  result.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  result.normalizeNormals();
  result.computeBoundingBox();
  result.computeBoundingSphere();
  result.userData.parts = parts;
  result.userData.textures = textures;
  return result;
}

export function preparePieceGeometry(gltf: GLTF, config: PieceConfig): THREE.BufferGeometry {
  if (config.parts) return preparePartsGeometry(gltf);
  const mesh = firstMesh(gltf);
  mesh.updateWorldMatrix(true, false);
  return prepareGeometry(mesh.geometry, config, mesh.matrixWorld);
}

/** Parse a GLB already in memory (tests, or preloaded bytes) into a piece geometry. */
export function parsePiece(name: PieceName, buffer: ArrayBuffer): Promise<THREE.BufferGeometry> {
  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      "",
      (gltf) => {
        try {
          resolve(preparePieceGeometry(gltf, PIECES[name]));
        } catch (err) {
          reject(err);
        }
      },
      reject,
    );
  });
}

/** The cached geometry for `name` in `design`, fetched from `/models/<file>.glb` on first use. */
export function loadPieceGeometry(name: PieceName, design: PieceDesign = "a"): Promise<THREE.BufferGeometry> {
  const file = pieceFile(name, design);
  let pending = geometries.get(file);
  if (!pending) {
    pending = new Promise<THREE.BufferGeometry>((resolve, reject) => {
      loader.load(
        `${MODEL_PATH}/${file}.glb`,
        (gltf) => {
          try {
            resolve(preparePieceGeometry(gltf, PIECES[name]));
          } catch (err) {
            reject(err);
          }
        },
        undefined,
        reject,
      );
    });
    // Forget a failed load so a later mount can retry instead of caching the error.
    pending.catch(() => geometries.delete(file));
    geometries.set(file, pending);
  }
  return pending;
}

export function pieceMaterial({ color, roughness = 0.8, metalness = 0, ghost = false, smooth = false }: PieceMaterialOptions, textures?: PieceTextures | null): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: !smooth, transparent: ghost, opacity: ghost ? 0.5 : 1, depthWrite: !ghost });
  if (textures?.map) {
    material.map = textures.map;
    material.color.multiplyScalar(DETAIL_GAIN);
  }
  if (textures?.normalMap) material.normalMap = textures.normalMap;
  return withAmbient(material);
}

/** Pushes lit windows past 1.0 in linear space so the bloom catches them and nothing else (as the props' `GLOW_GAIN`). */
export const PIECE_GLOW_GAIN = 2.5;

/**
 * The materials for a `parts` piece, one per slot (`preparePartsGeometry`):
 * the owner's colour; the neutral parts in the caller's `neutral` (their
 * baked colours when it is unset); the baked parts and the lit windows in
 * their vertex colours.
 */
export function partMaterials(parts: readonly PiecePart[], base: PieceMaterialOptions, textures?: PieceTextures | null): THREE.Material[] {
  const options = { ...base, smooth: true };
  const dim = (m: THREE.Material) => {
    if (options.dim) (m as THREE.MeshStandardMaterial).color.multiplyScalar(DIM_FACTOR);
    return m;
  };
  return parts.map((part) => {
    if (isPlayerPart(part.name)) {
      // The vertex colours carry each player part's shade of the owner's colour (`playerShade`).
      const material = pieceMaterial(options, textures);
      material.vertexColors = true;
      return material;
    }
    if (isGlowPart(part.name)) {
      const ghost = options.ghost ?? false;
      return new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(PIECE_GLOW_GAIN), vertexColors: true, toneMapped: false, transparent: ghost, opacity: ghost ? 0.5 : 1, depthWrite: !ghost });
    }
    if (isNeutralPart(part.name) && options.neutral) return pieceMaterial({ ...options, color: options.dim ? dimColor(options.neutral) : options.neutral }, textures);
    const material = pieceMaterial({ ...options, color: "#ffffff" }, textures);
    material.vertexColors = true;
    return dim(material);
  });
}

/** One material for an unzoned piece; base / middle / top for a zoned one, plus roof / cap for a `detail` one; per part for a `parts` piece. */
export function pieceMaterials(config: PieceConfig, options: PieceMaterialOptions, geometry?: THREE.BufferGeometry): THREE.Material | THREE.Material[] {
  const parts = geometry?.userData.parts as PiecePart[] | undefined;
  if (config.parts && parts) return partMaterials(parts, options, geometry?.userData.textures as PieceTextures | undefined);
  if (!config.zones || config.fullPlayerColor) return pieceMaterial(options);
  const player = pieceMaterial(options);
  const neutral = options.neutral ?? options.color;
  const middle = pieceMaterial({ ...options, color: neutral });
  if (!config.zones.detail) return [player, middle, player.clone()];
  return [player, middle, player.clone(), pieceMaterial({ ...options, color: options.roof ?? neutral }), pieceMaterial({ ...options, color: options.cap ?? neutral })];
}

/** The mesh's quarter turn for an `axis: "x"` model: local X → Z. */
export function axisRotationY(config: PieceConfig): number {
  return config.axis === "x" ? -Math.PI / 2 : 0;
}

/**
 * Per-axis scale that fits the geometry's extents (after the axis turn) to
 * the config's world size, and the raw-space lift that puts its foot at y = 0.
 */
export function pieceFit(config: PieceConfig, geometry: THREE.BufferGeometry): { scale: THREE.Vector3; lift: number } {
  const box = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox!);
  const raw = box.getSize(new THREE.Vector3());
  // Once turned, the model's X extent presents on Z and its Z extent on X.
  const size = config.axis === "x" ? new THREE.Vector3(raw.z, raw.y, raw.x) : raw;
  const lift = -box.min.y;
  if (config.unit !== undefined) {
    const [x, y, z] = typeof config.unit === "number" ? [config.unit, config.unit, config.unit] : config.unit;
    return { scale: new THREE.Vector3(x, y, z), lift };
  }
  if ("width" in config.fit) return { scale: new THREE.Vector3(config.fit.width / size.x, config.fit.height / size.y, config.fit.length / size.z), lift };
  const s = config.fit.height / size.y;
  return { scale: new THREE.Vector3(s, s, s), lift };
}

const logged = new Set<string>();

/** Report a piece's fitted world size once per session. */
function logFit(name: string, group: THREE.Group): void {
  if (logged.has(name)) return;
  logged.add(name);
  group.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
  const fmt = (n: number) => n.toFixed(3);
  console.info(`[board3d] ${name}.glb world size: x ${fmt(size.x)} × y ${fmt(size.y)} × z ${fmt(size.z)}`);
}

/** Wrap a prepared geometry: mesh turned for its length axis and lifted so the foot is at the origin, group scaled to the piece's fit. */
export function assemblePiece(name: PieceName, geometry: THREE.BufferGeometry, options: PieceOptions, design?: PieceDesign): THREE.Group {
  // Without a design the piece is fitted by `PIECES` alone (the tests' stand-in boxes); the game always passes one.
  const config = design ? pieceConfig(name, design) : PIECES[name];
  const mesh = new THREE.Mesh(geometry, pieceMaterials(config, options, geometry));
  const { scale, lift } = pieceFit(config, geometry);
  mesh.position.y = lift;
  mesh.rotation.y = axisRotationY(config);
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = options.receiveShadow ?? false;
  mesh.name = `${name}-mesh`;
  const group = new THREE.Group();
  group.name = `${name}-glb`;
  group.scale.copy(scale);
  group.add(mesh);
  logFit(design ? pieceFile(name, design) : name, group);
  return group;
}

/** A fresh Group holding a Mesh of the cached geometry in flat-shaded standard materials coloured per `options`. */
export async function loadPiece(name: PieceName, options: PieceOptions, design: PieceDesign = "a"): Promise<THREE.Group> {
  return assemblePiece(name, await loadPieceGeometry(name, design), options, design);
}

/** Dispose everything a `loadPiece` group owns except the shared geometry. */
export function disposePiece(group: THREE.Group): void {
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) mat.dispose();
    }
  });
}

/**
 * The loaded piece for React: `null` while loading and after a failure, so
 * the caller renders its procedural figure instead. Rebuilt (cheaply, the
 * geometry is cached) when the name or the material options change.
 */
export function usePiece(name: PieceName, options: PieceOptions): THREE.Group | null {
  const [group, setGroup] = useState<THREE.Group | null>(null);
  const designs = usePieceDesigns();
  const kind = PIECE_KIND[name];
  const design: PieceDesign = kind ? designs[kind] : "a";
  const { color, neutral = color, roof = neutral, cap = neutral, roughness = 0.8, metalness = 0, ghost = false, dim = false, castShadow = false, receiveShadow = false } = options;
  useEffect(() => {
    let live = true;
    let built: THREE.Group | null = null;
    loadPiece(name, { color, neutral, roof, cap, roughness, metalness, ghost, dim, castShadow, receiveShadow }, design)
      .then((g) => {
        if (!live) return disposePiece(g);
        built = g;
        setGroup(g);
      })
      .catch((err: unknown) => {
        if (live) console.warn(`[board3d] ${name}.glb failed to load, using the procedural piece`, err);
      });
    return () => {
      live = false;
      setGroup((cur) => (cur === built ? null : cur));
      if (built) disposePiece(built);
    };
  }, [name, design, color, neutral, roof, cap, roughness, metalness, ghost, dim, castShadow, receiveShadow]);
  return group;
}
