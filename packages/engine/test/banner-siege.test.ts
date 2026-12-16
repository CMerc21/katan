import { describe, expect, it } from "vitest";
import { applyAction, applyActionWithEvents } from "../src/actions";
import type { VertexId } from "../src/geometry";
import { legalActions } from "../src/legal";
import { knightAt } from "../src/modules/crown/knights";
import { defenceStrength } from "../src/modules/banner/siege";
import { buildingAt, cardCount, getPlayer, nextActor, victoryPoints } from "../src/state";
import type { GameState } from "../src/types";
import { expectRule, mut } from "./helpers";
import { A, B, addKnight, crownOf } from "./crown-helpers";
import { attackerWins, bannerOf, field, firstRound, withSiegeDice } from "./banner-helpers";

const siege = (f: { target: VertexId; gate: VertexId }, extra: Partial<{ knights: VertexId[]; card: "mercenaries" | "sappers" }> = {}) =>
  ({ type: "SIEGE", playerId: A, target: f.target, knights: extra.knights ?? [f.gate], ...(extra.card ? { card: extra.card } : {}) }) as const;

function wall(state: GameState, vertex: VertexId): GameState {
  return mut(state, (s) => void crownOf(s).players[B]!.walls.push(vertex));
}

describe("docs/rules.md §18.5 declaring a siege", () => {
  it("§18.5 ready knights next to an opposing building attack it and become inactive; strengths are levels, building, wall and nearby active knights", () => {
    const f = field("cutthroat", { city: true });
    let s = addKnight(f.state, A, f.gate, 3, true);
    expect(defenceStrength(s, f.target)).toBe(2);
    s = wall(s, f.target);
    expect(defenceStrength(s, f.target)).toBe(4);
    expect(defenceStrength(addKnight(s, B, f.flank, 2, true), f.target)).toBe(6);
    expect(defenceStrength(addKnight(s, B, f.flank, 2, false), f.target)).toBe(4); // inactive knights add nothing
    expect(defenceStrength(addKnight(s, B, f.p[2] as VertexId, 3, true), f.target)).toBe(4); // not next to the target
    expect(legalActions(s, A).filter((a) => a.type === "SIEGE")).toEqual([siege(f)]);
    const { state: next, events } = firstRound(withSiegeDice(s, 3, 2, (a, d) => attackerWins(a, d) === 1), siege(f));
    expect(events.find((e) => e.kind === "siegeDeclared")).toMatchObject({ playerId: A, defender: B, target: f.target, attack: 3, defence: 4, card: null });
    expect(knightAt(next, f.gate)).toMatchObject({ active: false, actedThisTurn: true });
    expect(next.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", playerId: A, round: 1 } });
    expect(nextActor(next)).toBe(A);
  });

  it("§18.5 errors: no building, own building, far knight, inactive or used knight, too many knights, the wrong turn", () => {
    const f = field();
    const s = addKnight(f.state, A, f.gate, 2, true);
    expectRule(() => applyAction(s, { ...siege(f), target: f.p[3] as VertexId }), "NO_TARGET");
    expectRule(() => applyAction(s, { ...siege(f), target: f.p[0] as VertexId }), "NO_TARGET");
    expectRule(() => applyAction(addKnight(f.state, A, f.p[2] as VertexId, 2, true), siege(f, { knights: [f.p[2] as VertexId] })), "NOT_ADJACENT");
    expectRule(() => applyAction(addKnight(f.state, A, f.gate, 2, false), siege(f)), "KNIGHT_INACTIVE");
    expectRule(() => applyAction(addKnight(f.state, A, f.gate, 2, true, true), siege(f)), "KNIGHT_ACTED");
    expectRule(() => applyAction(s, siege(f, { knights: [] })), "INVALID_PAYLOAD");
    expectRule(() => applyAction(s, siege(f, { knights: [f.gate, f.gate] })), "INVALID_PAYLOAD");
    expectRule(() => applyAction(s, { ...siege(f), playerId: B }), "NOT_YOUR_TURN");
    expectRule(() => applyAction(addKnight(f.state, B, f.gate, 2, true), siege(f)), "NOT_YOUR_KNIGHT");
    expectRule(() => applyAction(s, siege(f, { card: "mercenaries" })), "NO_PROGRESS_CARD");
  });

  it("§18.5 a metropolis, a Ceasefire and the floor (two buildings in calm, one in cutthroat) bar a siege", () => {
    const city = field("cutthroat", { city: true });
    const metro = mut(addKnight(city.state, A, city.gate, 2, true), (s) => {
      crownOf(s).players[B]!.metropolises.trade = city.target;
      crownOf(s).metropolis.trade = B;
      crownOf(s).players[B]!.tracks.trade = 4;
    });
    expectRule(() => applyAction(metro, siege(city)), "SIEGE_IMMUNE");
    expect(legalActions(metro, A).some((a) => a.type === "SIEGE")).toBe(false);
    const truce = mut(addKnight(city.state, A, city.gate, 2, true), (s) => void bannerOf(s).ceasefire.push(B));
    expectRule(() => applyAction(truce, siege(city)), "SIEGE_IMMUNE");
    // The floor.
    const cutLast = field("cutthroat", { extra: 0 });
    expectRule(() => applyAction(addKnight(cutLast.state, A, cutLast.gate, 2, true), siege(cutLast)), "SIEGE_IMMUNE");
    const cutTwo = field("cutthroat", { extra: 1 });
    expect(legalActions(addKnight(cutTwo.state, A, cutTwo.gate, 2, true), A).some((a) => a.type === "SIEGE")).toBe(true);
    const calmTwo = mut(field("calm", { extra: 1 }).state, (s) => void (crownOf(s).attacks = 1));
    const calmF = field("calm", { extra: 1 });
    expectRule(() => applyAction(addKnight(calmTwo, A, calmF.gate, 2, true), siege(calmF)), "SIEGE_IMMUNE");
    const calmThree = field("calm", { extra: 2 });
    const open = mut(addKnight(calmThree.state, A, calmThree.gate, 2, true), (s) => void (crownOf(s).attacks = 1));
    expect(legalActions(open, A).some((a) => a.type === "SIEGE")).toBe(true);
  });
});

describe("docs/rules.md §18.6 battle rounds", () => {
  it("§18.6 dice: up to three for the attack, up to two for the defence, never more than the strength; ties go to the defender", () => {
    const f = field();
    // Attack 1 against a settlement's 1: one die each. A tie is a loss for the attacker.
    const s = addKnight(f.state, A, f.gate, 1, true);
    const { state: lost, events } = firstRound(withSiegeDice(s, 1, 1, (a, d) => a[0] === d[0]), siege(f));
    const round = events.find((e) => e.kind === "siegeRound");
    expect(round).toMatchObject({ round: 1, attackLosses: 1, defenceLosses: 0, attack: 0, defence: 1 });
    expect(round && round.kind === "siegeRound" && [round.attackDice.length, round.defenceDice.length]).toEqual([1, 1]);
    expect(knightAt(lost, f.gate)).toBeNull(); // a basic knight that takes a loss leaves the board
    expect(events.some((e) => e.kind === "knightRemoved" && e.reason === "siege")).toBe(true);
    expect(events.find((e) => e.kind === "siegeEnded")).toMatchObject({ result: "repelled" });
    expect(lost.phase.kind).toBe("action");
    // Attack 4 against a walled city with a strong knight beside it (2 + 2 + 2 = 6): three dice against two.
    const c = field("cutthroat", { city: true });
    const big = addKnight(mut(addKnight(c.state, A, c.gate, 4, true), (x) => void crownOf(x).players[B]!.walls.push(c.target)), B, c.flank, 2, true);
    const r = firstRound(withSiegeDice(big, 3, 2, () => true), siege(c)).events.find((e) => e.kind === "siegeRound");
    expect(r && r.kind === "siegeRound" && [r.attackDice.length, r.defenceDice.length]).toEqual([3, 2]);
  });

  it("§18.6 losses: the strongest knight drops a level, the defender loses knights, then the wall, then the building", () => {
    const c = field("cutthroat", { city: true });
    let s = addKnight(addKnight(c.state, A, c.gate, 4, true), B, c.flank, 1, true);
    s = mut(s, (x) => void crownOf(x).players[B]!.walls.push(c.target));
    // Round 1: the attacker wins both pairs: B's basic knight falls, then the wall takes one point.
    let step = firstRound(withSiegeDice(s, 3, 2, (a, d) => attackerWins(a, d) === 2), siege(c));
    expect(knightAt(step.state, c.flank)).toBeNull();
    expect(step.state.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", wall: 1, base: 2, attackLost: 0 } });
    expect(crownOf(step.state).players[B]!.walls).toContain(c.target);
    expect(legalActions(step.state, A)).toEqual([
      { type: "SIEGE_PRESS", playerId: A },
      { type: "SIEGE_RETREAT", playerId: A },
    ]);
    expect(legalActions(step.state, B)).toEqual([]);
    // Round 2: the defender wins both: the Champion drops to mighty, then to strong.
    step = applyActionWithEvents(withSiegeDice(step.state, 3, 2, (a, d) => attackerWins(a, d) === 0), { type: "SIEGE_PRESS", playerId: A });
    expect(knightAt(step.state, c.gate)?.level).toBe(2);
    expect(step.events.filter((e) => e.kind === "knightDemoted").map((e) => e.kind === "knightDemoted" && e.level)).toEqual([3, 2]);
    expect(step.state.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", wall: 1, base: 2, attackLost: 2, round: 2 } });
    // Round 3: two dice each; the attacker wins both: the wall is destroyed and the city loses a point.
    step = applyActionWithEvents(withSiegeDice(step.state, 2, 2, (a, d) => attackerWins(a, d) === 2), { type: "SIEGE_PRESS", playerId: A });
    expect(step.events.some((e) => e.kind === "wallDestroyed" && e.vertex === c.target)).toBe(true);
    expect(crownOf(step.state).players[B]!.walls).not.toContain(c.target);
    expect(step.state.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", wall: 0, base: 1 } });
  });

  it("§18.6 a wounded knight skips a level with no piece in supply, and leaves when none is free", () => {
    const f = field();
    // Both strong pieces are on the board elsewhere: the mighty knight at the gate drops straight to basic.
    let s = addKnight(addKnight(addKnight(f.state, A, f.gate, 3, true), A, f.p[1] as VertexId, 2), A, f.p[2] as VertexId, 2);
    let step = firstRound(withSiegeDice(s, 3, 1, (a, d) => attackerWins(a, d) === 0), siege(f));
    expect(knightAt(step.state, f.gate)?.level).toBe(1);
    // Both lower levels taken: the knight leaves the board.
    s = addKnight(addKnight(addKnight(addKnight(f.state, A, f.gate, 2, true), A, f.p[1] as VertexId, 1), A, f.p[2] as VertexId, 1), B, f.flank, 3, true);
    step = firstRound(withSiegeDice(s, 2, 2, (a, d) => attackerWins(a, d) === 0), siege(f));
    expect(knightAt(step.state, f.gate)).toBeNull();
    expect(step.events.find((e) => e.kind === "siegeEnded")).toMatchObject({ result: "repelled" });
  });
});

describe("docs/rules.md §18.7 when a building falls", () => {
  const fallen = (mode: "calm" | "cutthroat", city: boolean) => {
    const f = field(mode, { city });
    const open = mut(addKnight(f.state, A, f.gate, 4, true), (s) => void (crownOf(s).attacks = 1));
    const step = firstRound(withSiegeDice(open, 3, city ? 2 : 1, (a, d) => attackerWins(a, d) === d.length), siege(f));
    return { f, before: open, ...step };
  };

  it("§18.7 a settlement is captured or razed at the attacker's choice; cutthroat adds two random cards", () => {
    const { f, state, events } = fallen("cutthroat", false);
    expect(events.find((e) => e.kind === "siegeEnded")).toMatchObject({ result: "fell" });
    expect(state.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siegeSpoils", playerId: A, target: f.target, defender: B } });
    expect(legalActions(state, A)).toEqual([
      { type: "SIEGE_SPOILS", playerId: A, choice: "capture" },
      { type: "SIEGE_SPOILS", playerId: A, choice: "raze" },
    ]);
    const cardsBefore = cardCount(state, getPlayer(state, B));
    const captured = applyActionWithEvents(state, { type: "SIEGE_SPOILS", playerId: A, choice: "capture" });
    expect(buildingAt(captured.state, f.target)).toEqual({ owner: A, kind: "settlement" });
    expect(getPlayer(captured.state, A).pieces.settlements).toBe(3);
    expect(getPlayer(captured.state, B).pieces.settlements).toBe(3);
    expect(cardCount(captured.state, getPlayer(captured.state, B))).toBe(cardsBefore - 2);
    expect(captured.events.filter((e) => e.kind === "stole")).toHaveLength(2);
    expect(captured.state.phase.kind).toBe("action");
    // 1 settlement + the captured one + the battle honour.
    expect(victoryPoints(captured.state, getPlayer(captured.state, A)).total).toBe(3);
    const razed = applyAction(state, { type: "SIEGE_SPOILS", playerId: A, choice: "raze" });
    expect(buildingAt(razed, f.target)).toBeNull();
    expect(bannerOf(razed).razed).toEqual([{ vertex: f.target, owner: B, by: A }]);
    expect(getPlayer(razed, B).pieces.settlements).toBe(3);
    // Without a settlement piece the attacker can only raze, with no prompt.
    const noPiece = mut(fallen("cutthroat", false).before, (s) => void (getPlayer(s, A).pieces.settlements = 0));
    const auto = firstRound(withSiegeDice(noPiece, 3, 1, (a, d) => attackerWins(a, d) === 1), siege(f));
    expect(auto.events.some((e) => e.kind === "buildingRazed")).toBe(true);
    expect(auto.state.phase.kind).toBe("action");
    // Calm: no cards for a settlement.
    const calm = fallen("calm", false);
    const calmCards = cardCount(calm.state, getPlayer(calm.state, B));
    const taken = applyAction(calm.state, { type: "SIEGE_SPOILS", playerId: A, choice: "capture" });
    expect(cardCount(taken, getPlayer(taken, B))).toBe(calmCards);
  });

  it("§18.7 a city is sacked in calm (settlement again, two cards) and captured in cutthroat", () => {
    const pressOn = (start: ReturnType<typeof fallen>) => {
      let step = { state: start.state, events: start.events };
      while (step.state.phase.kind === "modulePrompt" && step.state.phase.prompt.kind === "siege") {
        const dice = Math.min(2, step.state.phase.prompt.base);
        step = applyActionWithEvents(withSiegeDice(step.state, 3, dice, (a, d) => attackerWins(a, d) === d.length), { type: "SIEGE_PRESS", playerId: A });
      }
      return step;
    };
    const calm = fallen("calm", true);
    const before = cardCount(calm.before, getPlayer(calm.before, B));
    const sacked = pressOn(calm);
    const all = [...calm.events, ...sacked.events];
    expect(all.some((e) => e.kind === "citySacked" && e.owner === B)).toBe(true);
    expect(buildingAt(sacked.state, calm.f.target)).toEqual({ owner: B, kind: "settlement" });
    expect(cardCount(sacked.state, getPlayer(sacked.state, B))).toBe(before - 2);
    expect(sacked.state.phase.kind).toBe("action");
    const cut = fallen("cutthroat", true);
    const taken = pressOn(cut);
    expect(buildingAt(taken.state, cut.f.target)).toEqual({ owner: A, kind: "city" });
    expect(getPlayer(taken.state, B).pieces.cities).toBe(4);
    expect(getPlayer(taken.state, A).pieces.cities).toBe(3);
    // 1 settlement + a captured city + the honour = 4.
    expect(victoryPoints(taken.state, getPlayer(taken.state, A)).total).toBe(4);
    // No city piece: it becomes the attacker's settlement.
    const noCity = mut(cut.before, (s) => void (getPlayer(s, A).pieces.cities = 0));
    const asSettlement = pressOn({ ...cut, ...firstRound(withSiegeDice(noCity, 3, 2, (a, d) => attackerWins(a, d) === 2), siege(cut.f)) });
    expect(buildingAt(asSettlement.state, cut.f.target)).toEqual({ owner: A, kind: "settlement" });
  });
});

describe("docs/rules.md §18.8 battle honours", () => {
  it("§18.8 the attacker earns one when the building falls; the defender when it stands and the attack lost strength; a free retreat earns none", () => {
    const f = field("cutthroat", { city: true });
    const s = addKnight(f.state, A, f.gate, 3, true);
    // A costly round, then a retreat: B is honoured.
    const hurt = firstRound(withSiegeDice(s, 3, 2, (a, d) => attackerWins(a, d) === 1), siege(f)).state;
    const away = applyActionWithEvents(hurt, { type: "SIEGE_RETREAT", playerId: A });
    expect(away.events.find((e) => e.kind === "siegeEnded")).toMatchObject({ result: "retreated" });
    expect(away.events.find((e) => e.kind === "honourAwarded")).toMatchObject({ playerId: B, role: "defender", total: 1 });
    expect(bannerOf(away.state).honours).toMatchObject({ a: 0, b: 1 });
    expect(victoryPoints(away.state, getPlayer(away.state, B)).publicVP).toBe(2 + 2 + 1);
    // A round that cost the attacker nothing, then a retreat: nobody is honoured.
    const walled = mut(s, (x) => void crownOf(x).players[B]!.walls.push(f.target));
    const clean = firstRound(withSiegeDice(walled, 3, 2, (a, d) => attackerWins(a, d) === 2), siege(f)).state;
    const free = applyActionWithEvents(clean, { type: "SIEGE_RETREAT", playerId: A });
    expect(free.events.some((e) => e.kind === "honourAwarded")).toBe(false);
    expect(bannerOf(free.state).honours).toMatchObject({ a: 0, b: 0 });
    expectRule(() => applyAction(clean, { type: "SIEGE_RETREAT", playerId: B }), "NOT_YOUR_PROMPT");
    expectRule(() => applyAction(s, { type: "SIEGE_PRESS", playerId: A }), "WRONG_PHASE");
  });

  it("§18.8 an honour that brings the attacker to the target ends the game", () => {
    const f = field("cutthroat");
    const near = mut(addKnight(f.state, A, f.gate, 4, true), (s) => void (bannerOf(s).honours[A] = 11));
    const done = firstRound(withSiegeDice(near, 3, 1, (a, d) => attackerWins(a, d) === 1), siege(f)).state;
    expect(done.phase.kind).toBe("ended");
    expect(done.winner).toBe(A);
  });
});

describe("docs/rules.md §18.6 rolling by hand", () => {
  it("§18.6 declaring a siege rolls nothing: the attacker rolls the first round or retreats, and a retreat before any roll earns no honour", () => {
    const f = field("cutthroat", { city: true });
    const s = addKnight(f.state, A, f.gate, 3, true);
    const declared = applyActionWithEvents(s, siege(f));
    expect(declared.events.map((e) => e.kind)).toEqual(["siegeDeclared"]);
    expect(declared.state.phase).toMatchObject({ kind: "modulePrompt", prompt: { kind: "siege", round: 0, attackLost: 0 } });
    expect(knightAt(declared.state, f.gate)).toMatchObject({ level: 3, active: false, actedThisTurn: true });
    expect(legalActions(declared.state, A)).toEqual([
      { type: "SIEGE_PRESS", playerId: A },
      { type: "SIEGE_RETREAT", playerId: A },
    ]);
    const rolled = applyActionWithEvents(declared.state, { type: "SIEGE_PRESS", playerId: A });
    expect(rolled.events.find((e) => e.kind === "siegeRound")).toMatchObject({ round: 1 });
    const away = applyActionWithEvents(declared.state, { type: "SIEGE_RETREAT", playerId: A });
    expect(away.events.map((e) => e.kind)).toEqual(["siegeEnded"]);
    expect(Object.values(bannerOf(away.state).honours).every((n) => n === 0)).toBe(true);
    expect(away.state.phase).toEqual({ kind: "action" });
  });
});
