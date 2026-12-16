import { describe, expect, it } from "vitest";
import { applyAction, applyActionWithEvents } from "../src/actions";
import type { VertexId } from "../src/geometry";
import { legalActions } from "../src/legal";
import { rng } from "../src/rng";
import { knightAt, knightDestinations } from "../src/modules/crown/knights";
import { getPlayer } from "../src/state";
import type { GameState } from "../src/types";
import { ACTION_PHASE, ROLL_PHASE, edgeBetween, expectRule, inPhase, mut } from "./helpers";
import { A, B, addKnight, crownOf } from "./crown-helpers";
import { afterFirstAttack, attackerWins, bannerOf, field, firstRound, withSiegeDice } from "./banner-helpers";

function hold(state: GameState, playerId: string, card: "mercenaries" | "ceasefire" | "sappers" | "ransom" | "diplomat"): GameState {
  return mut(state, (s) => void crownOf(s).players[playerId]!.progress.push({ card, revealed: false }));
}

describe("docs/rules.md §18.4 palisades", () => {
  it("§18.4 a palisade costs wood + clay, goes on an own road without one, three per player, even before war opens", () => {
    const f = field("calm");
    const roads = getPlayer(f.state, A).roads;
    const edge = roads[0]!;
    expect(legalActions(f.state, A).filter((a) => a.type === "BUILD_PALISADE").map((a) => a.type === "BUILD_PALISADE" && a.edge).sort()).toEqual([...roads].sort());
    const { state: built, events } = applyActionWithEvents(f.state, { type: "BUILD_PALISADE", playerId: A, edge });
    expect(bannerOf(built).palisades).toEqual([{ edge, owner: A }]);
    expect(getPlayer(built, A).hand).toMatchObject({ wood: 5, clay: 5 });
    expect(events.some((e) => e.kind === "palisadeBuilt" && e.edge === edge)).toBe(true);
    expectRule(() => applyAction(built, { type: "BUILD_PALISADE", playerId: A, edge }), "EDGE_HAS_PALISADE");
    expectRule(() => applyAction(built, { type: "BUILD_PALISADE", playerId: A, edge: getPlayer(built, B).roads[0]! }), "NOT_YOUR_ROAD");
    expectRule(() => applyAction(inPhase(built, ROLL_PHASE), { type: "BUILD_PALISADE", playerId: A, edge: roads[1]! }), "WRONG_PHASE");
    expectRule(() => applyAction(mut(built, (s) => void (getPlayer(s, A).hand.clay = 0)), { type: "BUILD_PALISADE", playerId: A, edge: roads[1]! }), "INSUFFICIENT_RESOURCES");
    const bTurn = inPhase(f.state, ACTION_PHASE, B);
    const bRoads = getPlayer(bTurn, B).roads;
    let s = bTurn;
    for (const e of bRoads.slice(0, 3)) s = applyAction(s, { type: "BUILD_PALISADE", playerId: B, edge: e });
    expectRule(() => applyAction(s, { type: "BUILD_PALISADE", playerId: B, edge: bRoads[3]! }), "PALISADE_LIMIT");
    expect(legalActions(s, B).some((a) => a.type === "BUILD_PALISADE")).toBe(false);
  });

  it("§18.4 other players' knights cannot cross a palisade; the owner's can", () => {
    const f = field();
    const from = f.p[1] as VertexId;
    const gateEdge = edgeBetween(f.p[3] as VertexId, f.gate);
    const s = mut(addKnight(addKnight(f.state, A, from, 2, true), B, f.flank, 1, true), (x) => void bannerOf(x).palisades.push({ edge: gateEdge, owner: B }));
    expect(knightDestinations(s, A, from)).toEqual([f.p[2], f.p[3]].sort());
    expectRule(() => applyAction(s, { type: "KNIGHT_MOVE", playerId: A, from, to: f.gate }), "KNIGHT_NOT_CONNECTED");
    // B's own knight walks through its palisade (round the settlement it cannot go, so place it on the road).
    const own = mut(addKnight(f.state, B, f.gate, 1, true), (x) => void bannerOf(x).palisades.push({ edge: gateEdge, owner: B }));
    expect(knightDestinations(inPhase(own, ACTION_PHASE, B), B, f.gate)).toContain(f.p[3]);
  });

  it("§18.4 knights at either end with levels adding up to 2 break it as their action, once war is open", () => {
    const f = field("calm");
    const gateEdge = edgeBetween(f.p[3] as VertexId, f.gate);
    const at = f.p[3] as VertexId;
    const base = mut(f.state, (x) => void bannerOf(x).palisades.push({ edge: gateEdge, owner: B }));
    const strong = addKnight(base, A, at, 2, true);
    expectRule(() => applyAction(strong, { type: "BREAK_PALISADE", playerId: A, edge: gateEdge, knights: [at] }), "WAR_NOT_OPEN");
    expect(legalActions(strong, A).some((a) => a.type === "BREAK_PALISADE")).toBe(false);
    const open = afterFirstAttack(strong);
    expect(legalActions(open, A).filter((a) => a.type === "BREAK_PALISADE")).toEqual([{ type: "BREAK_PALISADE", playerId: A, edge: gateEdge, knights: [at] }]);
    const { state: broken, events } = applyActionWithEvents(open, { type: "BREAK_PALISADE", playerId: A, edge: gateEdge, knights: [at] });
    expect(bannerOf(broken).palisades).toEqual([]);
    expect(knightAt(broken, at)).toMatchObject({ active: false, actedThisTurn: true });
    expect(events.find((e) => e.kind === "palisadeBroken")).toMatchObject({ playerId: A, owner: B, edge: gateEdge, by: "knights" });
    // A basic knight alone is too weak; an inactive one cannot act; a far one does not count.
    expectRule(() => applyAction(afterFirstAttack(addKnight(base, A, at, 1, true)), { type: "BREAK_PALISADE", playerId: A, edge: gateEdge, knights: [at] }), "TOO_WEAK");
    expectRule(() => applyAction(afterFirstAttack(addKnight(base, A, at, 3, false)), { type: "BREAK_PALISADE", playerId: A, edge: gateEdge, knights: [at] }), "KNIGHT_INACTIVE");
    expectRule(() => applyAction(afterFirstAttack(addKnight(base, A, f.p[2] as VertexId, 3, true)), { type: "BREAK_PALISADE", playerId: A, edge: gateEdge, knights: [f.p[2] as VertexId] }), "NOT_ADJACENT");
    expectRule(() => applyAction(open, { type: "BREAK_PALISADE", playerId: A, edge: edgeBetween(f.p[2] as VertexId, at), knights: [at] }), "NO_PALISADE");
    // The owner cannot "break" their own.
    expectRule(() => applyAction(inPhase(afterFirstAttack(addKnight(base, B, at, 3, true)), ACTION_PHASE, B), { type: "BREAK_PALISADE", playerId: B, edge: gateEdge, knights: [at] }), "NO_PALISADE");
  });

  it("§18.4 a palisade leaves the board with its road (Diplomat)", () => {
    const f = field();
    // B's road to the flank is open (nothing of B's at its far end): the Diplomat may remove it.
    const flankEdge = edgeBetween(f.target, f.flank);
    const gateEdge = edgeBetween(f.p[3] as VertexId, f.gate);
    let s = mut(f.state, (x) => {
      bannerOf(x).palisades.push({ edge: flankEdge, owner: B }, { edge: gateEdge, owner: B });
    });
    s = hold(s, A, "diplomat");
    const { state: next, events } = applyActionWithEvents(s, { type: "PLAY_PROGRESS", playerId: A, card: "diplomat", payload: { edge: flankEdge } });
    expect(getPlayer(next, B).roads).not.toContain(flankEdge);
    expect(bannerOf(next).palisades).toEqual([{ edge: gateEdge, owner: B }]);
    expect(events.find((e) => e.kind === "palisadeBroken")).toMatchObject({ owner: B, edge: flankEdge, by: "roadLost" });
  });
});

describe("docs/rules.md §18.9 war cards", () => {
  it("§18.9 five war cards join the politics deck and are drawn, held and discarded like any progress card", () => {
    const { state } = field();
    const politics = crownOf(state).decks.politics;
    expect(politics).toHaveLength(23);
    expect(politics.filter((c) => c === "mercenaries")).toHaveLength(2);
    for (const card of ["ceasefire", "sappers", "ransom"] as const) expect(politics.filter((c) => c === card)).toHaveLength(1);
    const held = hold(state, A, "mercenaries");
    // Mercenaries are never played on their own.
    expect(legalActions(held, A).some((a) => a.type === "PLAY_PROGRESS" && a.card === "mercenaries")).toBe(false);
    expectRule(() => applyAction(held, { type: "PLAY_PROGRESS", playerId: A, card: "mercenaries" }), "INVALID_CHOICE");
  });

  it("§18.9 Mercenaries add 2 to a siege and take the first two losses", () => {
    const f = field("cutthroat", { city: true });
    const s = hold(addKnight(addKnight(f.state, A, f.gate, 1, true), B, f.flank, 3, true), A, "mercenaries");
    expect(legalActions(s, A).filter((a) => a.type === "SIEGE")).toHaveLength(2);
    const { state: next, events } = firstRound(withSiegeDice(s, 3, 2, (a, d) => attackerWins(a, d) === 0), { type: "SIEGE", playerId: A, target: f.target, knights: [f.gate], card: "mercenaries" });
    expect(events.find((e) => e.kind === "progressPlayed")).toMatchObject({ playerId: A, card: "mercenaries" });
    expect(events.find((e) => e.kind === "siegeDeclared")).toMatchObject({ attack: 3, defence: 5, card: "mercenaries" });
    expect(knightAt(next, f.gate)?.level).toBe(1); // the mercenaries took both losses
    expect(next.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", mercenaries: 0, attackLost: 2 } });
    expect(crownOf(next).players[A]!.progress).toEqual([]);
    expect(crownOf(next).decks.politics.at(-1)).toBe("mercenaries");
  });

  it("§18.9 Sappers make a city wall count for nothing in a siege, or break a palisade beside one of your knights for free", () => {
    const f = field("cutthroat", { city: true });
    const walled = mut(addKnight(f.state, A, f.gate, 2, true), (x) => void crownOf(x).players[B]!.walls.push(f.target));
    const s = hold(walled, A, "sappers");
    const { state: next, events } = firstRound(withSiegeDice(s, 2, 2, (a, d) => attackerWins(a, d) === 1), { type: "SIEGE", playerId: A, target: f.target, knights: [f.gate], card: "sappers" });
    expect(events.find((e) => e.kind === "siegeDeclared")).toMatchObject({ attack: 2, defence: 2, card: "sappers" });
    expect(next.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", sappers: true, wall: 0, base: 1 } });
    expect(crownOf(next).players[B]!.walls).toContain(f.target); // untouched while the city stands
    // No wall: the card cannot join the siege.
    expectRule(() => applyAction(hold(addKnight(f.state, A, f.gate, 2, true), A, "sappers"), { type: "SIEGE", playerId: A, target: f.target, knights: [f.gate], card: "sappers" }), "INVALID_CHOICE");
    // Against a palisade: an inactive knight at one end is enough and keeps its action.
    const gateEdge = edgeBetween(f.p[3] as VertexId, f.gate);
    const pal = hold(mut(addKnight(f.state, A, f.p[3] as VertexId, 1, false), (x) => void bannerOf(x).palisades.push({ edge: gateEdge, owner: B })), A, "sappers");
    expect(legalActions(pal, A).filter((a) => a.type === "PLAY_PROGRESS")).toEqual([{ type: "PLAY_PROGRESS", playerId: A, card: "sappers", payload: { edge: gateEdge } }]);
    expect(legalActions(inPhase(pal, ROLL_PHASE), A).some((a) => a.type === "PLAY_PROGRESS" && a.card === "sappers")).toBe(true);
    const done = applyActionWithEvents(pal, { type: "PLAY_PROGRESS", playerId: A, card: "sappers", payload: { edge: gateEdge } });
    expect(bannerOf(done.state).palisades).toEqual([]);
    expect(done.events.find((e) => e.kind === "palisadeBroken")).toMatchObject({ by: "sappers" });
    expectRule(() => applyAction(pal, { type: "PLAY_PROGRESS", playerId: A, card: "sappers", payload: { edge: edgeBetween(f.p[2] as VertexId, f.p[3] as VertexId) } }), "NO_PALISADE");
  });

  it("§18.9 a Ceasefire shields every building of its player until their next turn begins", () => {
    const f = field();
    const bTurn = hold(inPhase(addKnight(f.state, A, f.gate, 3, true), ROLL_PHASE, B), B, "ceasefire");
    const { state: truce, events } = applyActionWithEvents(bTurn, { type: "PLAY_PROGRESS", playerId: B, card: "ceasefire" });
    expect(events.some((e) => e.kind === "ceasefireDeclared" && e.playerId === B)).toBe(true);
    expect(bannerOf(truce).ceasefire).toEqual([B]);
    const aTurn = inPhase(truce, ACTION_PHASE, A);
    expect(legalActions(aTurn, A).some((a) => a.type === "SIEGE")).toBe(false);
    expectRule(() => applyAction(aTurn, { type: "SIEGE", playerId: A, target: f.target, knights: [f.gate] }), "SIEGE_IMMUNE");
    // It ends when B's next turn begins: D ends the turn before B's (seat order a, b, c, d).
    const beforeB = inPhase(truce, ACTION_PHASE, A);
    const bAgain = applyAction(beforeB, { type: "END_TURN", playerId: A });
    expect(bAgain.players[bAgain.currentPlayer]!.id).toBe(B);
    expect(bannerOf(bAgain).ceasefire).toEqual([]);
  });

  it("§18.9 Ransom puts a razed settlement back for two random cards, until the owner's next turn has ended", () => {
    const f = field("calm");
    const open = afterFirstAttack(addKnight(f.state, A, f.gate, 4, true));
    const fell = firstRound(withSiegeDice(open, 3, 1, (a, d) => attackerWins(a, d) === 1), { type: "SIEGE", playerId: A, target: f.target, knights: [f.gate] }).state;
    const razed = applyAction(fell, { type: "SIEGE_SPOILS", playerId: A, choice: "raze" });
    const bTurn = hold(applyAction(razed, { type: "END_TURN", playerId: A }), B, "ransom");
    expect(bTurn.players[bTurn.currentPlayer]!.id).toBe(B);
    expect(legalActions(bTurn, B).filter((a) => a.type === "PLAY_PROGRESS")).toEqual([{ type: "PLAY_PROGRESS", playerId: B, card: "ransom", payload: { vertex: f.target } }]);
    const aCards = getPlayer(bTurn, A).hand;
    const { state: back, events } = applyActionWithEvents(bTurn, { type: "PLAY_PROGRESS", playerId: B, card: "ransom", payload: { vertex: f.target } });
    expect(getPlayer(back, B).settlements).toContain(f.target);
    expect(bannerOf(back).razed).toEqual([]);
    expect(events.find((e) => e.kind === "settlementRansomed")).toMatchObject({ playerId: B, to: A, vertex: f.target });
    expect(events.filter((e) => e.kind === "stole" && e.to === A && e.from === B)).toHaveLength(2);
    const total = (h: Record<string, number>) => Object.values(h).reduce((n, x) => n + x, 0);
    expect(total(getPlayer(back, A).hand)).toBe(total(aCards) + 2);
    // A knight on the site, or too few cards, and it cannot be ransomed.
    expect(legalActions(addKnight(bTurn, A, f.target, 1), B).some((a) => a.type === "PLAY_PROGRESS" && a.card === "ransom")).toBe(false);
    const poor = mut(bTurn, (s) => void Object.assign(getPlayer(s, B).hand, { wood: 1, clay: 0, wool: 0, grain: 0, ore: 0 }));
    expectRule(() => applyAction(poor, { type: "PLAY_PROGRESS", playerId: B, card: "ransom", payload: { vertex: f.target } }), "INVALID_CHOICE");
    // Once B's turn has ended the site is forgotten.
    const later = applyAction(applyAction(bTurn, { type: "ROLL", playerId: B }).phase.kind === "action" ? applyAction(bTurn, { type: "ROLL", playerId: B }) : inPhase(bTurn, ACTION_PHASE, B), { type: "END_TURN", playerId: B });
    expect(bannerOf(later).razed).toEqual([]);
  });
});

/** An `actionIndex` whose first two dice (challenger, then defender) satisfy `want`. */
function withDuelDice(state: GameState, want: (attack: number, defence: number) => boolean): GameState {
  for (let i = 0; i < 10_000; i++) {
    const draw = rng(state.seed, i);
    const a = draw.int(6) + 1;
    const d = draw.int(6) + 1;
    if (want(a, d)) return mut(state, (s) => void (s.actionIndex = i));
  }
  throw new Error("no action index gives those duel dice");
}

describe("docs/rules.md §18.11 duels", () => {
  it("§18.11 once war is open a knight may challenge an equal: one die each, a tie to the defender; the loser of a won duel is displaced, a beaten challenger stays put, spent", () => {
    const f = field("calm");
    const [, n1, n2] = f.p as [VertexId, VertexId, VertexId];
    const duel = { type: "KNIGHT_DISPLACE", playerId: A, from: n1, to: n2 } as const;
    const closed = addKnight(addKnight(f.state, A, n1, 2, true), B, n2, 2, true);
    // Calm, before the first barbarian attack: equals cannot fight.
    expect(legalActions(closed, A)).not.toContainEqual(duel);
    expectRule(() => applyAction(closed, duel), "NOT_STRONGER");
    const open = afterFirstAttack(closed);
    expect(legalActions(open, A)).toContainEqual(duel);
    // A stronger knight is still out of reach.
    expectRule(() => applyAction(afterFirstAttack(addKnight(addKnight(f.state, A, n1, 2, true), B, n2, 3, true)), duel), "NOT_STRONGER");

    const won = applyActionWithEvents(withDuelDice(open, (a, d) => a > d), duel);
    expect(won.events.map((e) => e.kind)).toEqual(["knightDuel", "knightDisplaced"]);
    expect(won.events[0]).toMatchObject({ playerId: A, defender: B, level: 2, won: true });
    expect(knightAt(won.state, n2)).toMatchObject({ owner: A, level: 2, active: false, actedThisTurn: true });
    expect(won.state.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "knightRetreat", playerId: B, level: 2 } });

    for (const lose of [(a: number, d: number) => a === d, (a: number, d: number) => a < d]) {
      const lost = applyActionWithEvents(withDuelDice(open, lose), duel);
      expect(lost.events.map((e) => e.kind)).toEqual(["knightDuel"]);
      expect(lost.events[0]).toMatchObject({ won: false });
      expect(knightAt(lost.state, n1)).toMatchObject({ owner: A, level: 2, active: false, actedThisTurn: true });
      expect(knightAt(lost.state, n2)).toMatchObject({ owner: B, level: 2, active: true });
      expect(lost.state.phase).toEqual({ kind: "action" });
      expect(Object.values(bannerOf(lost.state).honours).every((n) => n === 0)).toBe(true);
    }
  });
});
