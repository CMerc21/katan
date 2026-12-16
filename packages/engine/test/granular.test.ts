import { describe, expect, it } from "vitest";
import { boardGeometry, type Terrain } from "../src/board";
import type { BoardDefinition, HexDef } from "../src/definition";
import { beginnerDefinition } from "../src/frames";
import { createGame } from "../src/game";
import { autoHarborEdges, discoveryPoolFor, poolGroups, resolveBoard } from "../src/generation";
import { hexId, type HexCoord, type HexId } from "../src/geometry";
import { legalSetupSettlementVertices } from "../src/legal";
import { createRng } from "../src/rng";
import { isScenario, scenarioRules, validateScenario, type Scenario } from "../src/scenario";
import { finishSetup } from "./helpers";
import { FOUR } from "./helpers";
import { coastalEdges, landComponents, validateBoard } from "../src/validation";

/** Three islands of seven hexes each (a centre and its ring), far apart, with sea between. */
function threeIslands(): BoardDefinition {
  const centres: HexCoord[] = [
    { q: 0, r: 0 },
    { q: 5, r: -1 },
    { q: -3, r: 5 },
  ];
  const ring: HexCoord[] = [
    { q: 0, r: 0 },
    { q: 1, r: 0 },
    { q: -1, r: 0 },
    { q: 0, r: 1 },
    { q: 0, r: -1 },
    { q: 1, r: -1 },
    { q: -1, r: 1 },
  ];
  const terrains: Terrain[] = ["forest", "claypit", "meadow", "farmland", "mountain", "forest", "meadow"];
  const tokens = [5, 6, 9, 4, 10, 3, 11];
  const hexes: HexDef[] = [];
  for (const c of centres) ring.forEach((d, i) => hexes.push({ at: { q: c.q + d.q, r: c.r + d.r }, kind: "land", terrain: terrains[i] as Terrain, token: tokens[i] as number }));
  return { name: "Three islands", hexes, harbors: [], seats: { min: 3, max: 4 }, generation: { terrain: "fixed", tokens: "fixed", harbors: "shuffle" } };
}

function scenario(board: BoardDefinition, extra: Partial<Scenario> = {}): Scenario {
  return { id: "granular", name: "Granular", board, modules: { tides: true }, victoryPoints: 10, ...extra };
}

/** The island index of every hex. */
function islandIndex(def: BoardDefinition): Map<HexId, number> {
  const out = new Map<HexId, number>();
  landComponents(def).forEach((c, i) => c.forEach((h) => out.set(h, i)));
  return out;
}

/** Make every hex of `islands` (or all land) a pool tile. */
function poolOn(def: BoardDefinition, islands: readonly number[] | null, discovery?: BoardDefinition["discovery"]): BoardDefinition {
  const idx = islandIndex(def);
  return {
    ...def,
    hexes: def.hexes.map((h): HexDef => (h.kind === "land" && (islands === null || islands.includes(idx.get(hexId(h.at)) ?? -1)) ? { at: h.at, kind: "land", extras: { discover: "pool" } } : h)),
    ...(discovery ? { discovery } : {}),
  };
}

describe("docs/rules.md §14.6 several starting islands", () => {
  it("§14.6 setup settlements may go on any of the starting islands and nowhere else", () => {
    const s = scenario(threeIslands(), { setup: "mainIslandOnly", mainIslands: [0, 2] });
    expect(validateScenario(s).filter((i) => i.severity === "error")).toEqual([]);
    expect(isScenario(s)).toBe(true);
    const rules = scenarioRules(s);
    expect(rules.mainIslands).toEqual([0, 2]);
    expect(rules.mainIsland).toBe(0);
    const state = createGame({ seed: "start-islands", players: FOUR, scenario: s });
    const geo = boardGeometry(state.board);
    const touched = new Set<number>();
    for (const v of legalSetupSettlementVertices(state)) {
      const ids = (geo.vertexHexes[v] ?? []).map((h) => state.board.islands.find((i) => i.hexes.includes(h))?.id).filter((x): x is number => x !== undefined);
      expect(ids.some((i) => i === 0 || i === 2)).toBe(true);
      ids.forEach((i) => touched.add(i));
    }
    expect(touched.has(0) && touched.has(2)).toBe(true);
    expect(touched.has(1)).toBe(false);
    const done = finishSetup(state);
    for (const p of done.players) for (const i of p.startIslands) expect([0, 2]).toContain(i);
  });

  it("§14.6 one starting island keeps the old state shape; an unknown island is an error", () => {
    const one = scenarioRules(scenario(threeIslands(), { setup: "mainIslandOnly", mainIslands: [1] }));
    expect(one.mainIsland).toBe(1);
    expect("mainIslands" in one).toBe(false);
    const legacy = scenarioRules(scenario(threeIslands(), { setup: "mainIslandOnly", mainIsland: 2 }));
    expect(legacy.mainIsland).toBe(2);
    const bad = validateScenario(scenario(threeIslands(), { setup: "mainIslandOnly", mainIslands: [0, 5] }));
    expect(bad.some((i) => i.code === "SCENARIO_MAIN_ISLAND")).toBe(true);
    const none = validateScenario(scenario(threeIslands(), { setup: "mainIslandOnly", mainIslands: [] }));
    expect(none.some((i) => i.code === "SCENARIO_MAIN_ISLAND")).toBe(true);
  });
});

describe("docs/rules.md §13.3 harbour count and placement", () => {
  it("§13.3 a harbour count sets how many auto-placed harbours a game has", () => {
    const def: BoardDefinition = { ...beginnerDefinition(), harbors: [], generation: { terrain: "fixed", tokens: "fixed", harbors: "shuffle" }, harborPlacement: { count: 4 } };
    expect(validateBoard(def).filter((i) => i.severity === "error")).toEqual([]);
    for (const seed of ["a", "b", "c"]) expect(resolveBoard(def, createRng(seed, "board")).ports).toHaveLength(4);
    const none = resolveBoard({ ...def, harborPlacement: { count: 0 } }, createRng("x", "board"));
    expect(none.ports).toHaveLength(0);
  });

  it("§13.3 with spots placed by hand, the count picks that many of them at random", () => {
    const base = beginnerDefinition();
    const def: BoardDefinition = { ...base, generation: { ...base.generation, harbors: "shuffle" }, harborPlacement: { count: 3 } };
    const placed = new Set(base.harbors.map((h) => h.edge));
    const seen = new Set<string>();
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const ports = resolveBoard(def, createRng(seed, "board")).ports;
      expect(ports).toHaveLength(3);
      for (const p of ports) {
        expect(placed.has(p.edge)).toBe(true);
        seen.add(p.edge);
      }
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it("§13.3 harbours can be kept to chosen islands or to the starting islands", () => {
    const board: BoardDefinition = { ...threeIslands(), harborPlacement: { count: 3, islands: [1] } };
    const idx = islandIndex(board);
    const coastOf = (edges: readonly string[], island: number) => {
      const geo = boardGeometry({ hexes: Object.fromEntries(board.hexes.map((h) => [hexId(h.at), { terrain: "forest", token: null }])) } as never);
      return edges.every((e) => (geo.edgeHexes[e] ?? []).some((h) => idx.get(h) === island));
    };
    expect(coastOf(autoHarborEdges(board, 3, [1]), 1)).toBe(true);
    const game = createGame({ seed: "h", players: FOUR, scenario: scenario(board) });
    expect(game.board.ports).toHaveLength(3);
    expect(coastOf(game.board.ports.map((p) => p.edge), 1)).toBe(true);
    const start = createGame({ seed: "h", players: FOUR, scenario: scenario({ ...board, harborPlacement: { count: 2, islands: "start" } }, { setup: "mainIslandOnly", mainIslands: [2] }) });
    expect(start.board.ports).toHaveLength(2);
    expect(coastOf(start.board.ports.map((p) => p.edge), 2)).toBe(true);
    expect(validateScenario(scenario({ ...board, harborPlacement: { islands: [7] } })).some((i) => i.code === "HARBOR_ISLAND")).toBe(true);
  });

  it("§13.3 fixed harbours ignore the count (with a warning); boards without the setting resolve as before", () => {
    const base = beginnerDefinition();
    const fixed = { ...base, harborPlacement: { count: 2 } };
    expect(validateBoard(fixed).some((i) => i.code === "HARBOR_PLACEMENT_UNUSED")).toBe(true);
    expect(resolveBoard(fixed, createRng("s", "board")).ports).toHaveLength(base.harbors.length);
    expect(resolveBoard(base, createRng("s", "board"))).toEqual(resolveBoard({ ...base }, createRng("s", "board")));
    expect(coastalEdges(base).length).toBeGreaterThan(0);
  });
});

describe("docs/rules.md §17.4 shaping the pool", () => {
  const countOf = (state: ReturnType<typeof createGame>, hexes: readonly HexId[], terrain: Terrain) => hexes.filter((h) => state.board.hexes[h]?.terrain === terrain).length;

  it("§17.4 required terrains are always drawn and left-out terrains never are", () => {
    // 19 pool tiles from a bag of 25: exactly two gold fields, no mountain.
    const bag: Terrain[] = [...Array(7).fill("forest"), ...Array(6).fill("meadow"), ...Array(5).fill("farmland"), ...Array(5).fill("claypit"), "gold", "gold"];
    const def = poolOn(beginnerDefinition(), null, { terrains: bag, require: ["gold", "gold"] });
    expect(validateBoard(def).filter((i) => i.severity === "error")).toEqual([]);
    const tiles = def.hexes.map((h) => hexId(h.at));
    for (const seed of ["one", "two", "three", "four"]) {
      const g = createGame({ seed, players: FOUR, board: def });
      expect(countOf(g, tiles, "gold")).toBe(2);
      expect(countOf(g, tiles, "mountain")).toBe(0);
    }
  });

  it("§17.4 required numbers are always dealt and left-out numbers never are", () => {
    const tokens = [2, 3, 3, 4, 4, 5, 5, 9, 9, 10, 10, 11, 11, 12, 3, 4, 5, 9, 10, 11, 6];
    const def = poolOn(beginnerDefinition(), null, { terrains: Array(19).fill("forest") as Terrain[], tokens, requireTokens: [6] });
    expect(validateBoard(def).filter((i) => i.severity === "error")).toEqual([]);
    for (const seed of ["one", "two", "three"]) {
      const g = createGame({ seed, players: FOUR, board: def });
      const dealt = Object.values(g.board.hexes).map((h) => h.token);
      expect(dealt.filter((t) => t === 6)).toHaveLength(1);
      expect(dealt).not.toContain(8);
    }
  });

  it("§17.4 an island with its own bag draws only from it", () => {
    const board = poolOn(threeIslands(), [0, 1], { terrains: Array(7).fill("forest") as Terrain[], islands: [{ island: 1, terrains: Array(7).fill("gold") as Terrain[] }] });
    const idx = islandIndex(board);
    const groups = poolGroups(board);
    expect(groups.get(1)).toHaveLength(7);
    expect(groups.get(null)).toHaveLength(7);
    expect(discoveryPoolFor(board, 1).terrains.every((t) => t === "gold")).toBe(true);
    const g = createGame({ seed: "islands", players: FOUR, scenario: scenario(board) });
    for (const [h, tile] of Object.entries(g.board.hexes)) {
      const island = idx.get(h);
      if (island === 0) expect(tile.terrain).toBe("forest");
      if (island === 1) expect(tile.terrain).toBe("gold");
    }
  });

  it("§17.4 validation: too many required, required not in the bag, numbers that may not fit, unknown islands", () => {
    const base = poolOn(beginnerDefinition(), null);
    const codes = (d: BoardDefinition) => validateBoard(d).map((i) => i.code);
    expect(codes({ ...base, discovery: { require: Array(20).fill("forest") as Terrain[] } })).toContain("DISCOVER_REQUIRE_TOO_MANY");
    expect(codes({ ...base, discovery: { terrains: Array(19).fill("forest") as Terrain[], require: ["gold"] } })).toContain("DISCOVER_REQUIRE_MISSING");
    expect(codes({ ...base, discovery: { terrains: [...Array(18).fill("wasteland"), "forest", "forest"] as Terrain[], requireTokens: [6, 8] } })).toContain("DISCOVER_REQUIRE_TOKENS");
    expect(codes({ ...base, discovery: { islands: [{ island: 4 }] } })).toContain("DISCOVER_ISLAND");
  });

  it("§17.4 a pool without requirements or islands draws exactly as before", () => {
    const def = poolOn(beginnerDefinition(), null, { terrains: Array(19).fill("meadow") as Terrain[] });
    const a = createGame({ seed: "same", players: FOUR, board: def });
    const b = createGame({ seed: "same", players: FOUR, board: { ...def, discovery: { terrains: def.discovery!.terrains!, require: [] } } });
    expect(a.board.hexes).toEqual(b.board.hexes);
  });
});
