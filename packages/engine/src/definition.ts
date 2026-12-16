/**
 * Board definitions (docs/phase8.md §1): the editable, storable description
 * of a board of any shape. `createGame` resolves a definition into a
 * concrete `Board` with the seeded RNG (see `generation.ts`).
 */

import type { PortKind, Resource, Terrain } from "./board";
import type { EdgeId, HexCoord } from "./geometry";

export type Axial = HexCoord;

/** `frame` is the wooden edge of the table: drawn, never playable. Sea is playable with the Tides module (Phase 9). */
export type HexKind = "land" | "sea" | "frame";

/**
 * docs/rules.md §17.1: a face-down tile. `tile` hides this hex's own terrain
 * and token (resolved as usual); `pool` draws them from the board's
 * discovery pool and the hex carries no terrain or token of its own.
 */
export type DiscoverKind = "tile" | "pool";

export interface HexExtras {
  /** docs/phase10.md §6: an oasis produces spice under the Caravans variant (and nothing otherwise). */
  readonly oasis?: boolean;
  /** docs/rules.md §17: starts face down until a build touches one of its corners. */
  readonly discover?: DiscoverKind;
}

/**
 * docs/rules.md §17.1: what pool tiles are drawn from; missing parts scale to
 * the number of pool tiles. `require` and `requireTokens` (§17.4) are drawn
 * first, so a bag bigger than the tiles can still promise "two gold fields"
 * or "at least one 6"; leaving a terrain or number out of the bag keeps it
 * off the face-down tiles altogether.
 */
export interface DiscoveryBag {
  readonly terrains?: readonly Terrain[];
  /** Tokens for the producing terrains drawn; shuffled with them. */
  readonly tokens?: readonly number[];
  /** Terrains that are always drawn (each must be in `terrains`). */
  readonly require?: readonly Terrain[];
  /** Numbers that are always dealt to the producing tiles drawn (each must be in `tokens`). */
  readonly requireTokens?: readonly number[];
}

/** §17.4: an island's own bag; its pool tiles draw from it instead of the shared one. */
export interface IslandDiscoveryBag extends DiscoveryBag {
  /** The island's index (`landComponents` order, largest first). */
  readonly island: number;
}

export interface DiscoveryPool extends DiscoveryBag {
  readonly islands?: readonly IslandDiscoveryBag[];
}

/**
 * docs/rules.md §13.3: where drawn harbours go. `count` is how many harbours a
 * game has under Shuffle (auto-placed spots, or a random choice among the
 * spots placed by hand); `islands` keeps auto-placed spots on those islands,
 * `"start"` on a scenario's starting islands.
 */
export interface HarborPlacement {
  readonly count?: number;
  readonly islands?: readonly number[] | "start";
}

export interface HexDef {
  readonly at: Axial;
  readonly kind: HexKind;
  /** Land only; missing means "fill at game start" when terrain generation is `shuffle`. */
  readonly terrain?: Terrain;
  /** 2–12 (never 7), land only, never on a wasteland or a lake. */
  readonly token?: number;
  /** Module markers (docs/phase10.md §8). */
  readonly extras?: HexExtras;
}

/** docs/phase10.md §8: edge attributes for the Rivers and Fishing variants. */
export type EdgeDef =
  | { readonly edge: EdgeId; readonly kind: "river" }
  | { readonly edge: EdgeId; readonly kind: "fishingGround"; readonly token: number };

export type EdgeKind = EdgeDef["kind"];

export interface HarborDef {
  /** Must be a coastal edge: between a land hex and a sea/frame/missing hex. */
  readonly edge: EdgeId;
  readonly ratio: 3 | 2;
  /** Present iff ratio === 2. */
  readonly resource?: Resource;
}

export type TerrainGeneration = "fixed" | "shuffle";
export type TokenGeneration = "fixed" | "shuffle" | "balanced";
export type HarborGeneration = "fixed" | "shuffle";

export interface BoardDefinition {
  readonly id?: string;
  readonly name: string;
  readonly hexes: readonly HexDef[];
  readonly harbors: readonly HarborDef[];
  /** River segments and fishing grounds (docs/phase10.md §8); absent means none. */
  readonly edges?: readonly EdgeDef[];
  readonly seats: { readonly min: 3; readonly max: 4 | 5 | 6 };
  /** How unresolved parts are filled at game start. */
  readonly generation: {
    readonly terrain: TerrainGeneration;
    readonly tokens: TokenGeneration;
    readonly harbors: HarborGeneration;
  };
  /** docs/rules.md §17.1: the pool `discover: "pool"` tiles are drawn from. */
  readonly discovery?: DiscoveryPool;
  /** docs/rules.md §13.3: how many harbours a game draws and on which islands; absent means the automatic count anywhere. */
  readonly harborPlacement?: HarborPlacement;
  readonly presets?: {
    readonly terrainPool?: readonly Terrain[];
    readonly tokenPool?: readonly number[];
    readonly harborPool?: readonly PortKind[];
  };
}

export function harborKind(h: HarborDef): PortKind {
  return h.ratio === 2 && h.resource ? h.resource : "any";
}

export function landHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "land");
}

export function seaHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "sea");
}

export function frameHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "frame");
}

export function riverEdges(def: BoardDefinition): EdgeId[] {
  return (def.edges ?? []).filter((e) => e.kind === "river").map((e) => e.edge);
}

export function fishingGroundDefs(def: BoardDefinition): { edge: EdgeId; token: number }[] {
  return (def.edges ?? []).flatMap((e) => (e.kind === "fishingGround" ? [{ edge: e.edge, token: e.token }] : []));
}

/** docs/rules.md §17: every face-down land tile, either kind. */
export function discoverHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "land" && h.extras?.discover !== undefined);
}

/** docs/rules.md §17.1: the tiles drawn from the discovery pool. */
export function poolHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "land" && h.extras?.discover === "pool");
}

/** Land whose terrain and token come from the board itself (everything but pool tiles). */
export function resolvedLandHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "land" && h.extras?.discover !== "pool");
}

export function oasisHexes(def: BoardDefinition): HexDef[] {
  return def.hexes.filter((h) => h.kind === "land" && h.extras?.oasis === true);
}

function isBag(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  const strings = (x: unknown) => x === undefined || (Array.isArray(x) && x.every((t) => typeof t === "string"));
  const ints = (x: unknown) => x === undefined || (Array.isArray(x) && x.every((t) => Number.isInteger(t)));
  return strings(p.terrains) && ints(p.tokens) && strings(p.require) && ints(p.requireTokens);
}

/** Structural check of untrusted JSON (shape only; rules live in `validateBoard`). */
export function isBoardDefinition(value: unknown): value is BoardDefinition {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Record<string, unknown>;
  if (typeof d.name !== "string" || !Array.isArray(d.hexes) || !Array.isArray(d.harbors)) return false;
  const seats = d.seats as Record<string, unknown> | undefined;
  if (!seats || seats.min !== 3 || ![4, 5, 6].includes(seats.max as number)) return false;
  const g = d.generation as Record<string, unknown> | undefined;
  if (!g || !["fixed", "shuffle"].includes(String(g.terrain)) || !["fixed", "shuffle", "balanced"].includes(String(g.tokens)) || !["fixed", "shuffle"].includes(String(g.harbors))) return false;
  if (d.discovery !== undefined) {
    const p = d.discovery as Record<string, unknown> | null;
    if (!isBag(p)) return false;
    if (p.islands !== undefined && !(Array.isArray(p.islands) && p.islands.every((b: unknown) => isBag(b) && Number.isInteger((b as Record<string, unknown>).island)))) return false;
  }
  if (d.harborPlacement !== undefined) {
    const p = d.harborPlacement as Record<string, unknown> | null;
    if (typeof p !== "object" || p === null) return false;
    if (p.count !== undefined && !Number.isInteger(p.count)) return false;
    if (p.islands !== undefined && p.islands !== "start" && !(Array.isArray(p.islands) && p.islands.every((i) => Number.isInteger(i)))) return false;
  }
  if (d.edges !== undefined) {
    if (!Array.isArray(d.edges)) return false;
    const ok = d.edges.every((e: unknown) => {
      if (typeof e !== "object" || e === null) return false;
      const x = e as Record<string, unknown>;
      if (typeof x.edge !== "string") return false;
      if (x.kind === "river") return true;
      return x.kind === "fishingGround" && Number.isInteger(x.token);
    });
    if (!ok) return false;
  }
  return d.hexes.every((h: unknown) => {
    if (typeof h !== "object" || h === null) return false;
    const x = h as Record<string, unknown>;
    const at = x.at as Record<string, unknown> | undefined;
    return !!at && Number.isInteger(at.q) && Number.isInteger(at.r) && ["land", "sea", "frame"].includes(String(x.kind));
  }) && d.harbors.every((h: unknown) => typeof h === "object" && h !== null && typeof (h as Record<string, unknown>).edge === "string");
}
