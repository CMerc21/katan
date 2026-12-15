import { describe, expect, it } from "vitest";
import { WAR_CARDS, builtInScenario, createGame, redact, type Action } from "@katan/engine";
import { computeTargets, targetLabel, targetName } from "@/board3d/Interaction";
import { bannerPieceList } from "@/board3d/Banner3d";
import { PROGRESS_CARD_HELP, PROGRESS_CARD_LABEL, KNIGHT_LEVEL_LABEL, actionLabel } from "@/game/labels";
import { costRows } from "@/hud/model";
import { progressReason } from "@/components/crown/ProgressSheet";
import { buildingOf } from "@/components/banner/WarSheet";
import type { RedactedState } from "@/driver/types";

const PLAYERS = [
  { id: "a", name: "Ada" },
  { id: "b", name: "Bo" },
  { id: "c", name: "Cy" },
];

function bannerView(): RedactedState {
  const state = createGame({ seed: "banner-web", players: PLAYERS, scenario: builtInScenario("bannerStandard") });
  return { ...redact(state, "a"), phase: { kind: "action" }, currentPlayer: 0 } as RedactedState;
}

describe("docs/phase16.md §7 Banner & Blade targeting modes", () => {
  const legal: Action[] = [
    { type: "SIEGE", playerId: "a", target: "t1", knights: ["k1"] },
    { type: "SIEGE", playerId: "a", target: "t1", knights: ["k1", "k2"] },
    { type: "SIEGE", playerId: "a", target: "t2", knights: ["k3"], card: "mercenaries" },
    { type: "BUILD_PALISADE", playerId: "a", edge: "e1" },
    { type: "BREAK_PALISADE", playerId: "a", edge: "e9", knights: ["k1", "k2", "k3"] },
    { type: "BREAK_PALISADE", playerId: "a", edge: "e9", knights: ["k1"] },
    { type: "PLAY_PROGRESS", playerId: "a", card: "sappers", payload: { edge: "e8" } },
    { type: "PLAY_PROGRESS", playerId: "a", card: "ransom", payload: { vertex: "r1" } },
    { type: "BUILD_ROAD", playerId: "a", edge: "e2" },
  ];

  it("nothing of war is a target at rest", () => {
    const idle = computeTargets(legal, "action", null);
    expect([...idle.edges.keys()]).toEqual(["e2"]);
    expect(idle.picks.vertices.size).toBe(0);
  });

  it("siege mode offers each building once, as a pick (the war sheet confirms)", () => {
    const t = computeTargets(legal, "action", "siege");
    expect([...t.picks.vertices].sort()).toEqual(["t1", "t2"]);
    expect(t.vertices.size).toBe(0);
    expect(t.edges.size).toBe(0);
  });

  it("palisade mode lists your roads; break mode the opposing palisade with the fewest knights", () => {
    expect([...computeTargets(legal, "action", "palisade").edges.keys()]).toEqual(["e1"]);
    const broken = computeTargets(legal, "action", "breakPalisade").edges;
    expect([...broken.keys()]).toEqual(["e9"]);
    const action = broken.get("e9");
    expect(action?.type === "BREAK_PALISADE" && action.knights).toEqual(["k1"]);
  });

  it("the Sappers and the Ransom pick their spot on the board", () => {
    expect([...computeTargets(legal, "action", "progress:sappers").edges.keys()]).toEqual(["e8"]);
    expect([...computeTargets(legal, "action", "progress:ransom").vertices.keys()]).toEqual(["r1"]);
  });

  it("targets have names and labels for the overlay buttons", () => {
    expect(targetName(legal[3]!)).toBe("palisade");
    expect(targetName(legal[4]!)).toBe("breakPalisade");
    expect(targetLabel(legal[3]!, "e1")).toBe("Raise a palisade on e1");
    expect(targetLabel(legal[5]!, "e9")).toBe("Knock down the palisade on e9");
    expect(targetLabel(legal[6]!, "e8")).toMatch(/Sappers/);
    expect(targetLabel(legal[7]!, "r1")).toMatch(/Ransom/);
  });
});

describe("docs/phase16.md §7 Banner & Blade copy and HUD rows", () => {
  it("every war card has a label and a help line, and the Champion a name", () => {
    for (const card of WAR_CARDS) {
      expect(PROGRESS_CARD_LABEL[card]).toBeTruthy();
      expect(PROGRESS_CARD_HELP[card].length).toBeGreaterThan(10);
    }
    expect(KNIGHT_LEVEL_LABEL[4]).toBe("Champion");
  });

  it("the six war actions have labels", () => {
    const actions: Action[] = [
      { type: "BUILD_PALISADE", playerId: "a", edge: "e1" },
      { type: "BREAK_PALISADE", playerId: "a", edge: "e1", knights: ["k1"] },
      { type: "SIEGE", playerId: "a", target: "t1", knights: ["k1"] },
      { type: "SIEGE_PRESS", playerId: "a" },
      { type: "SIEGE_RETREAT", playerId: "a" },
      { type: "SIEGE_SPOILS", playerId: "a", choice: "raze" },
    ];
    for (const a of actions) expect(actionLabel(a)).not.toBe(a.type);
  });

  it("the cost card gains a palisade row only under Banner & Blade", () => {
    const view = bannerView();
    const rows = costRows(view, "a", { wood: 1, clay: 1, wool: 0, grain: 0, ore: 0 }, [{ type: "BUILD_PALISADE", playerId: "a", edge: "e1" }]);
    const row = rows.find((r) => r.key === "palisade");
    expect(row).toMatchObject({ affordable: true, mode: "palisade", cost: ["wood", "clay"] });
    const poor = costRows(view, "a", { wood: 0, clay: 1, wool: 0, grain: 0, ore: 0 }, []).find((r) => r.key === "palisade");
    expect(poor?.reason).toBe("Needs 1 wood + 1 clay");
    const crown = { ...redact(createGame({ seed: "x", players: PLAYERS, scenario: builtInScenario("crownStandard") }), "a"), phase: { kind: "action" }, currentPlayer: 0 } as RedactedState;
    expect(costRows(crown, "a", { wood: 1, clay: 1, wool: 0, grain: 0, ore: 0 }, []).some((r) => r.key === "palisade")).toBe(false);
  });

  it("held war cards explain why they cannot be played from the sheet", () => {
    const view = bannerView();
    expect(progressReason(view, "a", "mercenaries", false, [])).toMatch(/siege/);
    expect(progressReason(view, "a", "sappers", false, [])).toMatch(/palisade/);
    expect(progressReason(view, "a", "ransom", false, [])).toMatch(/razed/);
    expect(progressReason(view, "a", "ceasefire", false, [{ type: "PLAY_PROGRESS", playerId: "a", card: "ceasefire" }])).toBeNull();
  });

  it("palisades and ruins are listed for assistive tech, and buildings are found by vertex", () => {
    const view = bannerView();
    const withPieces = { ...view, banner: { ...view.banner!, palisades: [{ edge: "e1", owner: "b" }], razed: [{ vertex: "v9", owner: "c", by: "a" }] }, players: view.players.map((p) => (p.id === "b" ? { ...p, cities: ["v1"] } : p)) } as RedactedState;
    expect(bannerPieceList(withPieces).map((x) => x.text)).toEqual(["Bo's palisade on e1", "The ruins of Cy's settlement at v9"]);
    expect(buildingOf(withPieces, "v1")).toEqual({ owner: "b", kind: "city", walled: false });
    expect(buildingOf(withPieces, "nowhere")).toBeNull();
  });
});
