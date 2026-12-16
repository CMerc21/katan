/**
 * Resolve a BoardDefinition into a concrete Board with the seeded RNG
 * (docs/phase8.md §1–§2): fill terrains, tokens and harbours according to
 * the definition's generation modes, honouring the 6/8 rule (§2.2) and,
 * for `balanced`, the stricter constraints.
 */

import { TERRAIN_RESOURCE, producesOnToken, type Board, type HexTile, type Port, type PortKind, type Terrain } from "./board";
import { discoverHexes, fishingGroundDefs, harborKind, landHexes, oasisHexes, poolHexes, resolvedLandHexes, riverEdges, type BoardDefinition, type DiscoveryBag, type EdgeDef, type HarborDef, type HexDef } from "./definition";
import { RuleError } from "./errors";
import { edgeMidpoint, edgeVerticesOf, geometryFor, hexId, parseEdgeId, type EdgeId, type Geometry, type HexId, type VertexId } from "./geometry";
import { PIPS, fillDiscoveryBag as fillBag, harborCount, harborPool, terrainPool, tokenPool, trimPool, type ResolvedBag } from "./pools";
import type { Rng } from "./rng";
import { coastalEdges, hasErrors, landComponents, validateBoard, type ValidateOptions } from "./validation";

/** What `resolveBoard` needs beyond validation: the scenario's starting islands (for `harborPlacement.islands: "start"`). */
export interface ResolveOptions extends ValidateOptions {
  readonly startIslands?: readonly number[];
}

export const MAX_TOKEN_ATTEMPTS = 10_000;
export const BALANCED_ATTEMPTS = 400;
export const BALANCED_SWAPS = 4000;

/** Remove `have` from `pool` where possible; returns what is left of the pool. */
function subtract<T>(pool: readonly T[], have: readonly T[]): T[] {
  const left = pool.slice();
  for (const h of have) {
    const i = left.indexOf(h);
    if (i >= 0) left.splice(i, 1);
  }
  return left;
}

function resolveTerrains(def: BoardDefinition, rng: Rng): Map<HexId, Terrain> {
  const land = resolvedLandHexes(def);
  const out = new Map<HexId, Terrain>();
  if (def.generation.terrain === "fixed") {
    for (const h of land) out.set(hexId(h.at), h.terrain as Terrain);
    return out;
  }
  // Painted hexes keep their terrain (docs/phase8.md §2); the rest draw from the pool minus what is painted.
  const assigned = land.filter((h) => h.terrain !== undefined).map((h) => h.terrain as Terrain);
  const open = land.filter((h) => h.terrain === undefined);
  const pool = def.presets?.terrainPool ? [...def.presets.terrainPool] : terrainPool(land.length);
  const fill = trimPool(subtract(pool, assigned), open.length);
  while (fill.length < open.length) fill.push(pool[fill.length % pool.length] ?? "meadow");
  const shuffled = rng.shuffle(fill);
  for (const h of land) if (h.terrain !== undefined) out.set(hexId(h.at), h.terrain);
  open.forEach((h, i) => out.set(hexId(h.at), shuffled[i] as Terrain));
  return out;
}

function hot(t: number | undefined): boolean {
  return t === 6 || t === 8;
}

export function violations(tokens: ReadonlyMap<HexId, number>, geo: Geometry): { hot: number; same: number; heavy: number } {
  let hotN = 0;
  let same = 0;
  let heavy = 0;
  for (const [h, t] of tokens) {
    for (const n of geo.hexNeighbors[h] ?? []) {
      if (n < h) continue; // count each pair once
      const u = tokens.get(n);
      if (u === undefined) continue;
      if (hot(t) && hot(u)) hotN += 1;
      if (t === u) same += 1;
    }
  }
  for (const v of geo.vertices) {
    let pips = 0;
    for (const h of geo.vertexHexes[v] ?? []) pips += PIPS[tokens.get(h) ?? 0] ?? 0;
    if (pips > 12) heavy += 1;
  }
  return { hot: hotN, same, heavy };
}

function resolveTokens(def: BoardDefinition, terrains: ReadonlyMap<HexId, Terrain>, rng: Rng): Map<HexId, number> {
  const land = resolvedLandHexes(def);
  const producing = land.filter((h) => producesOnToken(terrains.get(hexId(h.at)) as Terrain));
  const out = new Map<HexId, number>();
  if (def.generation.tokens === "fixed") {
    for (const h of producing) if (h.token !== undefined) out.set(hexId(h.at), h.token);
    return out;
  }
  // Placed tokens stay on their hexes (as painted terrain does); only the open producing hexes are dealt.
  const pinned = new Map<HexId, number>();
  for (const h of producing) if (h.token !== undefined) pinned.set(hexId(h.at), h.token);
  const given = [...pinned.values()];
  const pool = def.presets?.tokenPool ? [...def.presets.tokenPool] : tokenPool(producing.length);
  const openCount = producing.length - pinned.size;
  const all = trimPool(subtract(pool, given), Math.max(0, openCount)).slice(0, openCount);
  while (all.length < openCount) all.push(pool[all.length % pool.length] ?? 8);
  const geo = geometryFor(land.map((h) => hexId(h.at)));
  const ids = producing.map((h) => hexId(h.at)).filter((id) => !pinned.has(id));
  const assign = (order: number[]): Map<HexId, number> => {
    const m = new Map<HexId, number>(pinned);
    ids.forEach((id, i) => m.set(id, order[i] as number));
    return m;
  };
  if (def.generation.tokens === "shuffle") {
    for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt++) {
      const m = assign(rng.shuffle(all));
      if (violations(m, geo).hot === 0) return m;
    }
    // Extremely dense boards (or pins that touch) may have no 6/8-free layout; fall through to best effort.
  }
  // Balanced (docs/phase8.md §2): random restarts, then seeded pair swaps that never worsen the score.
  const score = (m: ReadonlyMap<HexId, number>): number => {
    const v = violations(m, geo);
    return v.hot * 10 + v.same * 3 + v.heavy;
  };
  let best: Map<HexId, number> = assign(all);
  let bestScore = score(best);
  for (let attempt = 0; attempt < BALANCED_ATTEMPTS && bestScore > 0; attempt++) {
    const m = assign(rng.shuffle(all));
    const sc = score(m);
    if (sc < bestScore) {
      bestScore = sc;
      best = m;
    }
  }
  for (let swap = 0; swap < BALANCED_SWAPS && bestScore > 0 && ids.length > 1; swap++) {
    const i = ids[rng.int(ids.length)] as HexId;
    const j = ids[rng.int(ids.length)] as HexId;
    if (i === j || best.get(i) === best.get(j)) continue;
    const m = new Map(best);
    const ti = m.get(i) as number;
    m.set(i, m.get(j) as number);
    m.set(j, ti);
    const sc = score(m);
    if (sc <= bestScore) {
      best = m;
      bestScore = sc;
    }
  }
  return best;
}

/**
 * docs/rules.md §13.3: the islands harbours may be auto-placed on, or null for
 * anywhere. `"start"` means the scenario's starting islands (anywhere when the
 * game has none).
 */
export function harborIslands(def: BoardDefinition, startIslands?: readonly number[]): number[] | null {
  const p = def.harborPlacement?.islands;
  if (p === undefined) return null;
  if (p === "start") return startIslands && startIslands.length > 0 ? [...startIslands] : null;
  return [...p];
}

/** docs/rules.md §13.3: how many harbours the board's games draw (the designer's count, else scaled to the land). */
export function harborTarget(def: BoardDefinition): number {
  const count = def.harborPlacement?.count;
  return count !== undefined ? Math.max(0, count) : harborCount(landHexes(def).length);
}

/**
 * Evenly spaced coastal edges that share no vertex, walking the coast by angle
 * around the centre. With `islands`, only coast of those islands is used
 * (docs/rules.md §13.3).
 */
export function autoHarborEdges(def: BoardDefinition, count: number, islands: readonly number[] | null = null): EdgeId[] {
  let coast = coastalEdges(def);
  let land = landHexes(def);
  if (islands !== null) {
    const comps = landComponents(def);
    const keep = new Set(islands.flatMap((i) => comps[i] ?? []));
    const geo = geometryFor(land.map((h) => hexId(h.at)));
    coast = coast.filter((e) => (geo.edgeHexes[e] ?? []).some((h) => keep.has(h)));
    land = land.filter((h) => keep.has(hexId(h.at)));
  }
  if (coast.length === 0 || land.length === 0) return [];
  const cx = land.reduce((n, h) => n + h.at.q + h.at.r / 2, 0) / land.length;
  const cz = land.reduce((n, h) => n + h.at.r, 0) / land.length;
  const ordered = coast
    .map((e) => {
      const m = edgeMidpoint(e);
      return { e, angle: Math.atan2(m.y / 1.5 - cz, m.x / Math.sqrt(3) - cx) };
    })
    .sort((a, b) => a.angle - b.angle || (a.e < b.e ? -1 : 1))
    .map((x) => x.e);
  const out: EdgeId[] = [];
  const used = new Set<VertexId>();
  const step = ordered.length / Math.max(1, count);
  let i = 0;
  let cursor = 0;
  while (out.length < count && i < ordered.length * 2) {
    const idx = Math.round(cursor) % ordered.length;
    // Take the first edge at or after the cursor whose vertices are free.
    let picked: EdgeId | null = null;
    for (let k = 0; k < ordered.length; k++) {
      const e = ordered[(idx + k) % ordered.length] as EdgeId;
      const [a, b] = edgeVerticesOf(e);
      if (!used.has(a) && !used.has(b) && !out.includes(e)) {
        picked = e;
        break;
      }
    }
    if (!picked) break;
    out.push(picked);
    for (const v of edgeVerticesOf(picked)) used.add(v);
    cursor += step;
    i += 1;
  }
  return out;
}

function resolveHarbors(def: BoardDefinition, rng: Rng, options: ResolveOptions): Port[] {
  const land = landHexes(def).length;
  let edges: EdgeId[];
  let kinds: PortKind[];
  if (def.generation.harbors === "fixed") {
    edges = def.harbors.map((h) => h.edge);
    kinds = def.harbors.map(harborKind);
  } else if (def.harborPlacement) {
    // docs/rules.md §13.3: a chosen count (and islands). Placed spots are kept, or a random `count` of them chosen.
    const count = harborTarget(def);
    if (def.harbors.length > 0) {
      const order = rng.shuffle(def.harbors.map((_, i) => i)).slice(0, Math.min(count, def.harbors.length)).sort((a, b) => a - b);
      edges = order.map((i) => (def.harbors[i] as HarborDef).edge);
    } else {
      edges = autoHarborEdges(def, count, harborIslands(def, options.startIslands));
    }
    const pool = def.presets?.harborPool ? [...def.presets.harborPool] : def.harbors.length > 0 ? def.harbors.map(harborKind) : harborPool(edges.length);
    while (pool.length < edges.length) pool.push("any");
    kinds = rng.shuffle(pool).slice(0, edges.length);
  } else {
    edges = def.harbors.length > 0 ? def.harbors.map((h) => h.edge) : autoHarborEdges(def, harborCount(land));
    const pool = def.presets?.harborPool ? [...def.presets.harborPool] : def.harbors.length > 0 ? def.harbors.map(harborKind) : harborPool(edges.length);
    while (pool.length < edges.length) pool.push("any");
    kinds = rng.shuffle(pool).slice(0, edges.length);
  }
  return edges.map((edge, i) => ({ edge, kind: kinds[i] as PortKind, vertices: edgeVerticesOf(edge) }));
}

/** docs/rules.md §17.4: island index → its pool tiles, in definition order. */
function islandOfHexes(def: BoardDefinition): Map<HexId, number> {
  const out = new Map<HexId, number>();
  landComponents(def).forEach((comp, i) => {
    for (const h of comp) out.set(h, i);
  });
  return out;
}

/** The islands that have a bag of their own (§17.4), ignoring repeats. */
function islandBags(def: BoardDefinition): Map<number, DiscoveryBag> {
  const out = new Map<number, DiscoveryBag>();
  for (const b of def.discovery?.islands ?? []) if (!out.has(b.island)) out.set(b.island, b);
  return out;
}

/**
 * docs/rules.md §17.4: the pool tiles grouped by the bag they draw from —
 * `null` for the shared bag, else the island's index.
 */
export function poolGroups(def: BoardDefinition): Map<number | null, HexDef[]> {
  const tiles = poolHexes(def);
  const own = islandBags(def);
  const islandOf = own.size > 0 ? islandOfHexes(def) : new Map<HexId, number>();
  const out = new Map<number | null, HexDef[]>();
  for (const h of tiles) {
    const island = islandOf.get(hexId(h.at));
    const key = island !== undefined && own.has(island) ? island : null;
    const list = out.get(key) ?? [];
    list.push(h);
    out.set(key, list);
  }
  return out;
}

/**
 * docs/rules.md §17.1 / §17.4: the bag that `island`'s pool tiles draw from
 * (the shared one when `island` is null or has no bag of its own). An explicit
 * bag is used as given (tokens topped up if short); a missing part scales to
 * the number of tiles drawing from it, like the main pools, without the
 * wasteland the main pool always carries.
 */
export function discoveryPoolFor(def: BoardDefinition, island: number | null = null): ResolvedBag {
  const own = island === null ? undefined : islandBags(def).get(island);
  const key = own ? island : null;
  const n = poolGroups(def).get(key)?.length ?? 0;
  if (own) return fillBag(own, n);
  return fillBag(def.discovery, n);
}

/** Take each of `want` out of `bag` (where present); returns [taken, rest]. */
function takeOut<T>(bag: readonly T[], want: readonly T[]): [T[], T[]] {
  const rest = bag.slice();
  const taken: T[] = [];
  for (const w of want) {
    const i = rest.indexOf(w);
    if (i < 0) continue;
    rest.splice(i, 1);
    taken.push(w);
  }
  return [taken, rest];
}

/** §17.4: draw `n` terrains with the required ones first, then deal tokens with the required ones first. */
function drawBag(bag: ResolvedBag, tiles: readonly HexDef[], rng: Rng, out: Map<HexId, HexTile>): void {
  const n = tiles.length;
  const [must, rest] = takeOut(bag.terrains, bag.require.slice(0, n));
  const drawn = rng.shuffle([...must, ...rng.shuffle(rest).slice(0, n - must.length)]);
  const producing = drawn.filter(producesOnToken).length;
  const [mustTokens, restTokens] = takeOut(bag.tokens, bag.requireTokens.slice(0, producing));
  const tokens = rng.shuffle([...mustTokens, ...rng.shuffle(restTokens).slice(0, producing - mustTokens.length)]);
  let t = 0;
  tiles.forEach((h, i) => {
    const terrain = drawn[i] ?? "meadow";
    out.set(hexId(h.at), { terrain, token: producesOnToken(terrain) ? (tokens[t++] ?? null) : null });
  });
}

/** Deal the shuffled pool onto the pool tiles (drawn after everything else, so boards without pool tiles resolve exactly as before). */
function resolvePool(def: BoardDefinition, rng: Rng): Map<HexId, HexTile> {
  const tiles = poolHexes(def);
  const out = new Map<HexId, HexTile>();
  if (tiles.length === 0) return out;
  const d = def.discovery;
  const simple = !d?.require?.length && !d?.requireTokens?.length && !d?.islands?.length;
  if (simple) {
    // The original draw, kept step for step so existing boards resolve exactly as before.
    const pool = discoveryPoolFor(def);
    const drawn = rng.shuffle(pool.terrains).slice(0, tiles.length);
    const tokens = rng.shuffle(pool.tokens);
    let t = 0;
    tiles.forEach((h, i) => {
      const terrain = drawn[i] ?? "meadow";
      out.set(hexId(h.at), { terrain, token: producesOnToken(terrain) ? (tokens[t++] ?? null) : null });
    });
    return out;
  }
  const groups = [...poolGroups(def).entries()].sort((a, b) => (a[0] ?? -1) - (b[0] ?? -1));
  for (const [island, group] of groups) drawBag(discoveryPoolFor(def, island), group, rng, out);
  return out;
}

/** Resolve `def` with `rng`; throws `RuleError("INVALID_BOARD")` when validation reports errors. */
export function resolveBoard(def: BoardDefinition, rng: Rng, options: ResolveOptions = {}): Board {
  const issues = validateBoard(def, options);
  if (hasErrors(issues)) {
    const first = issues.find((i) => i.severity === "error");
    throw new RuleError("INVALID_BOARD", first ? `${first.code}: ${first.message}` : "invalid board");
  }
  const terrains = resolveTerrains(def, rng);
  const tokens = resolveTokens(def, terrains, rng);
  const hexes: Record<HexId, HexTile> = {};
  for (const h of resolvedLandHexes(def)) {
    const id = hexId(h.at);
    const terrain = terrains.get(id) as Terrain;
    hexes[id] = { terrain, token: !producesOnToken(terrain) ? null : (tokens.get(id) ?? null) };
  }
  const ports = resolveHarbors(def, rng, options);
  for (const [id, tile] of resolvePool(def, rng)) hexes[id] = tile;
  const hidden = discoverHexes(def).map((h) => hexId(h.at));
  return {
    name: def.name,
    hexes,
    sea: def.hexes.filter((h) => h.kind === "sea").map((h) => hexId(h.at)),
    frame: def.hexes.filter((h) => h.kind === "frame").map((h) => hexId(h.at)),
    ports,
    seats: { min: def.seats.min, max: def.seats.max },
    seaPlayable: false,
    islands: landComponents(def).map((hexes, id) => ({ id, hexes })),
    rivers: riverEdges(def),
    fishingGrounds: fishingGroundDefs(def),
    oases: oasisHexes(def).map((h) => hexId(h.at)),
    ...(hidden.length > 0 ? { hidden } : {}),
  };
}

/** A definition that pins a resolved board exactly (fixed everything); used to snapshot into a game. */
export function definitionFromBoard(board: Board, name = board.name): BoardDefinition {
  return {
    name,
    hexes: [
      ...Object.entries(board.hexes).map(([id, t]): HexDef => {
        const [q, r] = id.split(",").map(Number) as [number, number];
        const base: HexDef = t.token === null ? { at: { q, r }, kind: "land" as const, terrain: t.terrain } : { at: { q, r }, kind: "land" as const, terrain: t.terrain, token: t.token };
        // A snapshot pins what was drawn, so every face-down tile becomes a "this tile" one (docs/rules.md §17.1).
        const extras = { ...(board.oases.includes(id) ? { oasis: true } : {}), ...(board.hidden?.includes(id) ? { discover: "tile" as const } : {}) };
        return Object.keys(extras).length > 0 ? { ...base, extras } : base;
      }),
      ...board.sea.map((id) => {
        const [q, r] = id.split(",").map(Number) as [number, number];
        return { at: { q, r }, kind: "sea" as const };
      }),
      ...board.frame.map((id) => {
        const [q, r] = id.split(",").map(Number) as [number, number];
        return { at: { q, r }, kind: "frame" as const };
      }),
    ],
    harbors: board.ports.map((p): HarborDef => (p.kind === "any" ? { edge: p.edge, ratio: 3 } : { edge: p.edge, ratio: 2, resource: p.kind })),
    edges: [...board.rivers.map((edge): EdgeDef => ({ edge, kind: "river" })), ...board.fishingGrounds.map((f): EdgeDef => ({ edge: f.edge, kind: "fishingGround", token: f.token }))],
    seats: { min: 3, max: board.seats.max as 4 | 5 | 6 },
    generation: { terrain: "fixed", tokens: "fixed", harbors: "fixed" },
  };
}

export { TERRAIN_RESOURCE, parseEdgeId };
