import { describe, expect, it } from "vitest";
import { builtInScenario, createGame, legalActions, redact, type Action, type HexId } from "@katan/engine";
import { boardBounds, hexWorld } from "@/board3d/layout3d";
import type { RedactedState } from "@/driver/types";
import { TRACK_TILES, bankLayout, barbarianTrackLayout, cardLayout, pileLayout, pileSlot, seatFrom } from "@/board/props/layout";
import { HUD_COPY } from "@/hud/hudCopy";
import { bannerStats, costRows, endTurnUrgency, handSize, improvementPages, pushRoll, rollHistogram, waitingText } from "@/hud/model";
import { nothingToBuild } from "@/hud/story";

const PLAYERS = [
  { id: "a", name: "Ada" },
  { id: "b", name: "Bo" },
  { id: "c", name: "Cy" },
];

describe("docs/phase12.md §1 banner statistics", () => {
  it("base game: five columns ending with the hand, army and longest road pills, hand size for others is the hidden count", () => {
    const state = createGame({ seed: "hud-1", players: PLAYERS, board: "beginner" });
    const view = redact(state, "a");
    const mine = bannerStats(view, view.players[0]!);
    expect(mine.columns.map((c) => c.key)).toEqual(["roads", "army", "knights", "dev", "hand"]);
    expect(mine.pills[0].icon).toBe("army");
    expect(mine.vp).toBe(0);
    const other = view.players[1]!;
    expect(handSize(other)).toBe(0);
    expect(bannerStats(view, other).columns.every((c) => c.value === 0)).toBe(true);
  });

  it("Crown & Castle: five columns with defence, knights, progress and the hand (the tracks ride the ribbon)", () => {
    const state = createGame({ seed: "hud-2", players: PLAYERS, scenario: builtInScenario("crownStandard") });
    const view = redact(state, "a");
    const stats = bannerStats(view, view.players[0]!);
    expect(stats.columns.map((c) => c.key)).toEqual(["roads", "defense", "knights", "progress", "hand"]);
    expect(stats.pills.map((p) => p.icon)).toEqual(["knight", "shield"]);
    expect(stats.columns.every((c) => c.title === false)).toBe(true);
  });
});

describe("docs/phase12.md §4 build cost card rows", () => {
  it("base game rows in order, all off before the roll with a reason, no Crown rows", () => {
    const state = createGame({ seed: "hud-3", players: PLAYERS, board: "beginner" });
    const view = redact(state, "a");
    const rows = costRows(view, "a", { wood: 1, clay: 1, wool: 1, grain: 1, ore: 0 }, []);
    expect(rows.map((r) => r.key)).toEqual(["road", "settlement", "city", "devCard"]);
    expect(rows.every((r) => !r.affordable)).toBe(true);
    // A fresh game is in setup: the starting pieces go on the board, not through the card.
    expect(rows[0]!.reason).toBe("Place your starting pieces on the board");
    expect(rows[0]!.cost).toEqual(["wood", "clay"]);
    const rolling = costRows({ ...view, phase: { kind: "roll" } } as RedactedState, "a", { wood: 1, clay: 1, wool: 1, grain: 1, ore: 0 }, []);
    expect(rolling[0]!.reason).toBe("Only after rolling");
  });

  it("Crown rows replace the development card and explain themselves", () => {
    const state = createGame({ seed: "hud-4", players: PLAYERS, scenario: builtInScenario("crownStandard") });
    const view = redact(state, "a");
    const rows = costRows(view, "a", { wood: 0, clay: 0, wool: 0, grain: 0, ore: 0 }, []);
    expect(rows.map((r) => r.key)).toEqual(["road", "settlement", "city", "wall", "knight", "promote", "improvement"]);
    expect(rows.find((r) => r.key === "wall")!.reason).toBe("Only on your turn, after rolling");
    expect(rows.find((r) => r.key === "improvement")!.opens).toBe("improve");
    expect(rows.find((r) => r.key === "devCard")).toBeUndefined();
  });

  it("a legal build is affordable and carries its mode; a legal buy carries its action", () => {
    const state = createGame({ seed: "hud-5", players: PLAYERS, board: "beginner" });
    const view = { ...redact(state, "a"), phase: { kind: "action" } } as RedactedState;
    const legal: Action[] = [
      { type: "BUILD_ROAD", playerId: "a", edge: "x" },
      { type: "BUY_DEV_CARD", playerId: "a" },
    ];
    const rows = costRows(view, "a", { wood: 1, clay: 1, wool: 1, grain: 1, ore: 1 }, legal);
    expect(rows.find((r) => r.key === "road")).toMatchObject({ affordable: true, reason: null, mode: "road" });
    expect(rows.find((r) => r.key === "devCard")).toMatchObject({ affordable: true, action: { type: "BUY_DEV_CARD" } });
  });

  it("every row has copy", () => {
    for (const key of ["road", "ship", "settlement", "city", "devCard", "wall", "knight", "promote", "improvement"] as const) {
      expect(HUD_COPY.costs[key].name.length).toBeGreaterThan(0);
      expect(HUD_COPY.costs[key].help.length).toBeGreaterThan(0);
    }
  });
});

describe("docs/phase12.md §5 end turn pulse and the status line", () => {
  it("docs/phase17.md §5: pulses when the turn can end and nothing can be built, bought, played or moved; a trade does not count", () => {
    const hand = { wood: 0, clay: 0, wool: 0, grain: 0, ore: 0 };
    expect(nothingToBuild([{ type: "END_TURN", playerId: "a" }])).toBe(true);
    expect(nothingToBuild([{ type: "END_TURN", playerId: "a" }, { type: "OFFER_TRADE", playerId: "a", give: { ...hand, wood: 1 }, receive: { ...hand, ore: 1 } }, { type: "MARITIME_TRADE", playerId: "a", give: "wood", giveCount: 4, receive: "ore" }])).toBe(true);
    expect(nothingToBuild([{ type: "END_TURN", playerId: "a" }, { type: "BUILD_ROAD", playerId: "a", edge: "e" }])).toBe(false);
    expect(nothingToBuild([{ type: "END_TURN", playerId: "a" }, { type: "PLAY_KNIGHT", playerId: "a" }])).toBe(false);
    expect(nothingToBuild([])).toBe(false);
  });

  it("names who the game waits for", () => {
    const state = createGame({ seed: "hud-6", players: PLAYERS, board: "beginner" });
    const view = redact(state, "b");
    expect(waitingText(view, "b", "a", [{ playerId: "a", kind: "bot" }])).toBe("Waiting for Ada (bot) to place a settlement");
    expect(waitingText(view, "a", "a", undefined)).toBeNull();
  });

  it("the setup legal list drives the cost rows off during setup", () => {
    const state = createGame({ seed: "hud-7", players: PLAYERS, board: "beginner" });
    const view = redact(state, "a");
    const rows = costRows(view, "a", { wood: 0, clay: 0, wool: 0, grain: 0, ore: 0 }, legalActions(state, "a"));
    expect(rows.every((r) => !r.affordable)).toBe(true);
  });
});

describe("docs/phase12.md §3 dice history", () => {
  it("keeps the last six, ignores repeats, and counts a histogram", () => {
    let h = pushRoll([], { seq: 1, dice: [3, 4], event: null });
    h = pushRoll(h, { seq: 1, dice: [3, 4], event: null });
    expect(h).toHaveLength(1);
    for (let i = 2; i <= 8; i++) h = pushRoll(h, { seq: i, dice: [1, i % 6 || 6], event: "fleet" });
    expect(h).toHaveLength(6);
    expect(h[0]!.seq).toBe(3);
    const all = pushRoll(h, { seq: 9, dice: [6, 6], event: null }, Infinity);
    expect(all).toHaveLength(7);
    expect(rollHistogram(all)[12]).toBe(1);
  });
});

describe("docs/phase12.md §7 on-table prop layout", () => {
  const state = createGame({ seed: "hud-8", players: PLAYERS, board: "beginner" });
  const bounds = boardBounds([...Object.keys(state.board.hexes), ...state.board.sea]);

  it("bank stacks sit past the right edge, the deck after the last stack, the centre between them", () => {
    const b = bankLayout(bounds, 5);
    expect(b.origin.x).toBeGreaterThan(bounds.maxX);
    expect(b.deck.z).toBeGreaterThan(b.origin.z + 4 * b.step);
    expect(b.centre.z).toBeCloseTo(b.origin.z + 2 * b.step);
  });

  it("docs/phase17.md §9 Crown & Castle's bank stands in two columns: resources inside, commodities then the three decks outside", () => {
    const one = bankLayout(bounds, 8);
    const b = bankLayout(bounds, 8, true);
    expect(b.stacks).toHaveLength(8);
    expect(b.decks).toHaveLength(3);
    const inner = b.stacks.slice(0, 5);
    const outer = [...b.stacks.slice(5), ...b.decks];
    expect(new Set(inner.map((w) => w.x)).size).toBe(1);
    expect(new Set(outer.map((w) => w.x)).size).toBe(1);
    expect(outer[0]!.x).toBeGreaterThan(inner[0]!.x);
    expect(inner[0]!.x).toBeGreaterThan(bounds.maxX);
    // Six rows each way: shorter than the old single file of eight piles and a deck, with larger cards.
    expect(outer.map((w) => w.z)).toEqual([...outer.map((w) => w.z)].sort((p, q) => p - q));
    expect(b.rect.z1 - b.rect.z0).toBeLessThan(one.rect.z1 - one.rect.z0);
    expect(b.step).toBeGreaterThan(one.step);
    expect(b.deck).toEqual(b.decks[1]);
  });

  it("the barbarian track is a chain of sea hexes hooked onto the board's top-left corner, the fleet sailing in toward the board", () => {
    const hexes = [...Object.keys(state.board.hexes), ...state.board.sea, ...state.board.frame] as HexId[];
    const t = barbarianTrackLayout(hexes);
    expect(t.tiles).toHaveLength(TRACK_TILES);
    expect(t.dots).toHaveLength(7);
    // Every track hex lies beyond the board's top-left-most hex (the smallest x + z), so none overlaps the board.
    const edge = Math.min(...hexes.map((h) => hexWorld(h).x + hexWorld(h).z));
    for (const tile of t.tiles) expect(tile.x + tile.z).toBeLessThan(edge - 1e-9);
    // The chain is contiguous: consecutive hexes are grid neighbours (√3 apart).
    for (let i = 1; i < t.tiles.length; i++) expect(Math.hypot(t.tiles[i]!.x - t.tiles[i - 1]!.x, t.tiles[i]!.z - t.tiles[i - 1]!.z)).toBeCloseTo(Math.sqrt(3));
    // The near hex touches the corner hex; the far end is the open sea.
    const corner = hexes.reduce((best, h) => (hexWorld(h).x + hexWorld(h).z < hexWorld(best).x + hexWorld(best).z ? h : best));
    const near = t.tiles[t.tiles.length - 1]!;
    expect(Math.hypot(near.x - hexWorld(corner).x, near.z - hexWorld(corner).z)).toBeCloseTo(Math.sqrt(3));
    expect(t.start).toEqual(t.tiles[0]);
    // The landing is the near hex's centre and the markers close in on it in order.
    expect(t.end).toEqual(t.dots[6]);
    expect(t.end.x).toBeCloseTo(near.x);
    expect(t.end.z).toBeCloseTo(near.z);
    const toEnd = (p: { x: number; z: number }) => Math.hypot(p.x - t.end.x, p.z - t.end.z);
    for (let i = 1; i < t.dots.length; i++) expect(toEnd(t.dots[i]!)).toBeLessThan(toEnd(t.dots[i - 1]!));
    // Every marker stands on a track hex.
    for (const d of t.dots) expect(t.tiles.some((tile) => Math.hypot(d.x - tile.x, d.z - tile.z) < 1)).toBe(true);
  });

  it("seats are counted from the viewer, so every player's own props take the near edge", () => {
    expect(seatFrom(["a", "b", "c"], "a", "a")).toBe(0);
    expect(seatFrom(["a", "b", "c"], "b", "b")).toBe(0);
    expect(seatFrom(["a", "b", "c"], "b", "c")).toBe(1);
    expect(seatFrom(["a", "b", "c"], "b", "a")).toBe(2);
    // An unknown viewer (a spectator) sees the table from seat a.
    expect(seatFrom(["a", "b", "c"], "zz", "c")).toBe(2);
  });

  it("each seat's improvement card lies just before its pile and beside it, outside the board, every seat distinct", () => {
    const spots = new Set<string>();
    for (const seat of [0, 1, 2, 3]) {
      const pile = pileLayout(bounds, seat);
      const card = cardLayout(bounds, seat);
      // Behind the pile's origin along its row direction.
      expect((card.x - pile.origin.x) * pile.along.x + (card.z - pile.origin.z) * pile.along.z).toBeLessThan(0);
      expect(card.x < bounds.minX || card.x > bounds.maxX || card.z < bounds.minZ || card.z > bounds.maxZ).toBe(true);
      spots.add(`${card.x.toFixed(2)},${card.z.toFixed(2)}`);
    }
    expect(spots.size).toBe(4);
  });

  it("piles are outside the board and every seat gets a distinct spot", () => {
    const spots = [0, 1, 2, 3, 4, 5].map((seat) => pileLayout(bounds, seat));
    const keys = new Set(spots.map((s) => `${s.origin.x.toFixed(2)},${s.origin.z.toFixed(2)}`));
    expect(keys.size).toBe(6);
    for (const s of spots) expect(s.origin.x < bounds.minX || s.origin.x > bounds.maxX || s.origin.z < bounds.minZ || s.origin.z > bounds.maxZ).toBe(true);
    const first = pileSlot(spots[0]!, 0, 8, 0.2, 0.3);
    const ninth = pileSlot(spots[0]!, 8, 8, 0.2, 0.3);
    expect(first.x).toBe(spots[0]!.origin.x);
    expect(ninth.z).toBeCloseTo(spots[0]!.origin.z + 0.3);
  });
});

describe("the improvement flip book in the HUD (docs/phase17.md §7)", () => {
  const state = createGame({ seed: "hud-book", players: PLAYERS, scenario: builtInScenario("crownStandard") });
  const base = redact(state, "a");
  const withMe = (patch: Partial<NonNullable<RedactedState["crown"]>["players"][string]>, legal: Action[] = []) => {
    const crown = base.crown!;
    const players = base.players.map((p) => (p.id === "a" ? { ...p, cities: ["0,0|0,1|1,0"] } : p));
    const view = { ...base, players, phase: { kind: "action" }, crown: { ...crown, players: { ...crown.players, a: { ...crown.players.a!, ...patch } } } } as RedactedState;
    return improvementPages(view, "a", legal);
  };

  it("is absent outside Crown & Castle", () => {
    const plain = redact(createGame({ seed: "hud-book-2", players: PLAYERS, board: "beginner" }), "a");
    expect(improvementPages(plain, "a", [])).toEqual([]);
  });

  it("lists the three tracks with what the next level costs and what is held", () => {
    const pages = withMe({ tracks: { trade: 0, politics: 2, science: 4 }, commodities: { cloth: 1, coin: 1, paper: 0 } });
    expect(pages.map((p) => [p.track, p.level, p.cost, p.held, p.commodity])).toEqual([
      ["trade", 0, 1, 1, "cloth"],
      ["politics", 2, 3, 1, "coin"],
      ["science", 4, 5, 0, "paper"],
    ]);
  });

  it("is ready exactly where the engine lists the improvement as legal", () => {
    const pages = withMe({ tracks: { trade: 0, politics: 0, science: 0 }, commodities: { cloth: 1, coin: 0, paper: 0 } }, [{ type: "BUILD_IMPROVEMENT", playerId: "a", track: "trade" }]);
    expect(pages.map((p) => p.ready)).toEqual([true, false, false]);
    expect(pages[0]!.reason).toBeNull();
    expect(pages[1]!.reason).toBe("Needs 1 coin");
  });

  it("a crane takes one off the cost, never below one", () => {
    const pages = withMe({ crane: true, tracks: { trade: 0, politics: 2, science: 4 } });
    expect(pages.map((p) => p.cost)).toEqual([1, 2, 4]);
  });

  it("says a city is needed when the barbarians took the last one", () => {
    const crown = base.crown!;
    const view = { ...base, phase: { kind: "action" }, crown } as RedactedState;
    expect(improvementPages(view, "a", [])[0]!.reason).toBe("You need a city first");
  });

  it("a finished track is complete and costs nothing more", () => {
    const [trade] = withMe({ tracks: { trade: 5, politics: 0, science: 0 } });
    expect(trade!.complete).toBe(true);
    expect(trade!.reason).toBe("This track is complete");
  });
});

describe("docs/phase17.md §9 End turn urgency", () => {
  it("ramps with the turn timer: still for the first half, then slow, quicker, fast in the last tenth", () => {
    const at = (left: number) => endTurnUrgency({ elapsedS: 0, clock: { left, total: 100 }, nothingLeft: false });
    expect([at(80), at(50), at(25), at(10), at(-2)]).toEqual([0, 1, 2, 3, 3]);
  });
  it("without a timer it ramps with the time spent in the turn", () => {
    const at = (s: number) => endTurnUrgency({ elapsedS: s, clock: null, nothingLeft: false });
    expect([at(5), at(20), at(60), at(120)]).toEqual([0, 1, 2, 3]);
  });
  it("blinks at least slowly from the start when nothing is left to build", () => {
    expect(endTurnUrgency({ elapsedS: 0, clock: null, nothingLeft: true })).toBe(1);
    expect(endTurnUrgency({ elapsedS: 0, clock: { left: 5, total: 100 }, nothingLeft: true })).toBe(3);
  });
});
