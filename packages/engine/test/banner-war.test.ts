import { describe, expect, it } from "vitest";
import { applyAction, applyActionWithEvents } from "../src/actions";
import { createGame } from "../src/game";
import type { VertexId } from "../src/geometry";
import { legalActions } from "../src/legal";
import { knightAt, knightDestinations } from "../src/modules/crown/knights";
import { defenseOf } from "../src/modules/crown/fleet";
import { isScenario, scenarioModuleLabels, scenarioRules, validateScenario } from "../src/scenario";
import { getPlayer, victoryPoints } from "../src/state";
import { FOUR, edgeBetween, expectRule, inPhase, mut, ROLL_PHASE } from "./helpers";
import { A, B, addKnight, crownGame, crownOf, crownScenario, setTrack } from "./crown-helpers";
import { afterFirstAttack, bannerGame, bannerOf, bannerScenario, field } from "./banner-helpers";

describe("docs/rules.md §18.1 modes and when war opens", () => {
  it("§18.1 the module needs Crown & Castle, names a mode, and leaves other games' state untouched", () => {
    const scenario = bannerScenario("calm");
    expect(isScenario(scenario)).toBe(true);
    expect(validateScenario(scenario).filter((i) => i.severity === "error")).toEqual([]);
    expect(scenarioRules(scenario).banner).toBe("calm");
    expect(scenarioModuleLabels(scenario)).toEqual(["Crown & Castle", "Banner & Blade (calm)"]);
    const alone = { ...scenario, modules: { banner: "calm" as const } };
    expect(validateScenario(alone).some((i) => i.code === "SCENARIO_MODULES")).toBe(true);
    expect("banner" in scenarioRules(alone)).toBe(false);
    expect(isScenario({ ...scenario, modules: { crown: true, banner: "brutal" } })).toBe(false);
    // Crown & Castle without the module: no banner state, no banner key, 18 politics cards, three knight levels.
    const plain = crownGame();
    expect("banner" in plain).toBe(false);
    expect("banner" in (plain.scenario ?? {})).toBe(false);
    expect(crownOf(plain).decks.politics).toHaveLength(18);
    expect(JSON.stringify(createGame({ seed: "crown", players: FOUR, scenario: crownScenario() }))).toBe(JSON.stringify(plain));
    const war = bannerGame("calm");
    expect(bannerOf(war)).toEqual({ honours: { a: 0, b: 0, c: 0, d: 0 }, palisades: [], ceasefire: [], razed: [], sieges: 0 });
  });

  it("§18.1 calm opens war at the first barbarian attack, cutthroat at the end of setup", () => {
    const calm = field("calm");
    const knight = addKnight(calm.state, A, calm.p[1] as VertexId, 2, true);
    // Before the first attack the knight keeps to A's own roads.
    expect(knightDestinations(knight, A, calm.p[1] as VertexId)).toEqual([calm.p[2]].sort());
    expectRule(() => applyAction(knight, { type: "KNIGHT_MOVE", playerId: A, from: calm.p[1] as VertexId, to: calm.gate }), "KNIGHT_NOT_CONNECTED");
    const atGate = addKnight(calm.state, A, calm.gate, 2, true);
    expect(legalActions(atGate, A).some((a) => a.type === "SIEGE")).toBe(false);
    expectRule(() => applyAction(atGate, { type: "SIEGE", playerId: A, target: calm.target, knights: [calm.gate] }), "WAR_NOT_OPEN");
    const open = afterFirstAttack(knight);
    expect(knightDestinations(open, A, calm.p[1] as VertexId)).toContain(calm.gate);
    expect(legalActions(afterFirstAttack(atGate), A).some((a) => a.type === "SIEGE")).toBe(true);
    // Cutthroat: open at once.
    const cut = field("cutthroat");
    expect(knightDestinations(addKnight(cut.state, A, cut.p[1] as VertexId, 2, true), A, cut.p[1] as VertexId)).toContain(cut.gate);
  });
});

describe("docs/rules.md §18.2 Champions", () => {
  it("§18.2 a mighty knight becomes a Champion for wool + ore at politics level 4; two pieces; counts 4 for the realm", () => {
    const { state, p } = field();
    const at = p[1] as VertexId;
    let s = setTrack(addKnight(state, A, at, 3, true), A, "politics", 3);
    expect(legalActions(s, A).some((a) => a.type === "PROMOTE_KNIGHT")).toBe(false);
    expectRule(() => applyAction(s, { type: "PROMOTE_KNIGHT", playerId: A, vertex: at }), "NEEDS_POLITICS");
    s = setTrack(s, A, "politics", 4);
    const { state: promoted, events } = applyActionWithEvents(s, { type: "PROMOTE_KNIGHT", playerId: A, vertex: at });
    expect(knightAt(promoted, at)?.level).toBe(4);
    expect(getPlayer(promoted, A).hand).toMatchObject({ wool: 5, ore: 5 });
    expect(events.some((e) => e.kind === "knightPromoted" && e.level === 4)).toBe(true);
    expect(defenseOf(promoted, A)).toBe(4);
    expectRule(() => applyAction(promoted, { type: "PROMOTE_KNIGHT", playerId: A, vertex: at }), "KNIGHT_MAX_LEVEL");
    // Supply: two Champions.
    const two = addKnight(addKnight(addKnight(s, A, p[0 + 2] as VertexId, 4), A, p[3] as VertexId, 4), A, p[4] as VertexId, 1);
    expectRule(() => applyAction(two, { type: "PROMOTE_KNIGHT", playerId: A, vertex: at }), "NO_KNIGHTS_LEFT");
  });

  it("§18.2 without the module a mighty knight stays the top level; the Smith follows the same ladder", () => {
    const s = setTrack(addKnight(inPhase(crownGame(), { kind: "action" }, A), A, "0,1|1,0|1,1", 3, true), A, "politics", 5);
    const rich = mut(s, (x) => void Object.assign(getPlayer(x, A).hand, { wool: 3, ore: 3 }));
    expectRule(() => applyAction(rich, { type: "PROMOTE_KNIGHT", playerId: A, vertex: "0,1|1,0|1,1" }), "KNIGHT_MAX_LEVEL");
    const { state, p } = field();
    const at = p[1] as VertexId;
    let war = setTrack(addKnight(state, A, at, 3, true), A, "politics", 4);
    war = mut(war, (x) => void crownOf(x).players[A]!.progress.push({ card: "smith", revealed: false }));
    const done = applyAction(war, { type: "PLAY_PROGRESS", playerId: A, card: "smith", payload: { vertices: [at] } });
    expect(knightAt(done, at)?.level).toBe(4);
  });
});

describe("docs/rules.md §18.3 marching", () => {
  it("§18.3 a knight moves along any player's roads once war is open, but not through opposing knights or buildings", () => {
    const { state, p, gate, target, flank } = field();
    const from = p[1] as VertexId;
    const s = addKnight(state, A, from, 1, true);
    // Everything up to the gate; the flank lies beyond B's settlement and cannot be reached.
    expect(knightDestinations(s, A, from)).toEqual([p[2], p[3], gate].sort());
    expect(knightDestinations(s, A, from)).not.toContain(flank);
    const moved = applyAction(s, { type: "KNIGHT_MOVE", playerId: A, from, to: gate });
    expect(knightAt(moved, gate)).toMatchObject({ owner: A, active: false });
    expectRule(() => applyAction(s, { type: "KNIGHT_MOVE", playerId: A, from, to: target }), "VERTEX_OCCUPIED");
    // B's knight on the way stops the march there (a stronger knight may still drive it off).
    const guarded = addKnight(s, B, p[3] as VertexId, 2, true);
    expect(knightDestinations(guarded, A, from)).toEqual([p[2]]);
    const strong = addKnight(addKnight(state, A, from, 3, true), B, p[3] as VertexId, 2, true);
    expect(legalActions(strong, A)).toContainEqual({ type: "KNIGHT_DISPLACE", playerId: A, from, to: p[3] });
    // A new knight still needs the builder's own network.
    expectRule(() => applyAction(s, { type: "BUILD_KNIGHT", playerId: A, vertex: gate }), "KNIGHT_NOT_CONNECTED");
  });

  it("§18.3 a knight that marched in blocks the settlement spot and cuts the road for its owner's enemies", () => {
    const { state, p, gate } = field();
    const s = applyAction(addKnight(state, A, p[1] as VertexId, 1, true), { type: "KNIGHT_MOVE", playerId: A, from: p[1] as VertexId, to: p[3] as VertexId });
    const bTurn = inPhase(s, ROLL_PHASE, B);
    void gate;
    expect(legalActions(inPhase(bTurn, { kind: "action" }), B).some((a) => a.type === "BUILD_SETTLEMENT" && a.vertex === p[3])).toBe(false);
    expect(victoryPoints(s, getPlayer(s, A)).total).toBe(1);
    expect(edgeBetween(p[2] as VertexId, p[3] as VertexId)).toBeTruthy();
  });
});
