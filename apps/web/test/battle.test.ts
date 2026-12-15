import { describe, expect, it } from "vitest";
import type { GameEvent } from "@katan/engine";
import { battleReduce, roundPairs, type Battle } from "../src/game/battle";

const ev = (body: Record<string, unknown>): GameEvent => ({ seq: 0, ...body }) as unknown as GameEvent;
const declared = ev({ kind: "siegeDeclared", playerId: "a", defender: "b", id: 3, target: "v1", knights: ["v2"], attack: 5, defence: 3, card: "mercenaries" });
const round = ev({ kind: "siegeRound", playerId: "a", defender: "b", id: 3, target: "v1", round: 1, attackDice: [2, 6, 4], defenceDice: [4, 5], attackLosses: 1, defenceLosses: 1, attack: 4, defence: 2 });

describe("docs/phase16.md §7 the siege on screen", () => {
  it("a declaration opens the battle at full strength", () => {
    const b = battleReduce(null, declared)!;
    expect(b).toMatchObject({ id: 3, attacker: "a", defender: "b", target: "v1", attack: 5, defence: 3, attackStart: 5, defenceStart: 3, card: "mercenaries", last: null, result: null });
  });

  it("a round updates what is left and sorts the dice highest first", () => {
    const b = battleReduce(battleReduce(null, declared), round)!;
    expect(b.attack).toBe(4);
    expect(b.defence).toBe(2);
    expect(b.attackStart).toBe(5);
    expect(b.last).toEqual({ round: 1, attackDice: [6, 4, 2], defenceDice: [5, 4], attackLosses: 1, defenceLosses: 1 });
  });

  it("a round seen without its declaration still makes a battle", () => {
    const b = battleReduce(null, round)!;
    expect(b.attackStart).toBe(5);
    expect(b.defenceStart).toBe(3);
    expect(b.attack).toBe(4);
  });

  it("the result stays up until the next roll or turn", () => {
    let b: Battle | null = battleReduce(battleReduce(null, declared), round);
    b = battleReduce(b, ev({ kind: "siegeEnded", playerId: "a", defender: "b", id: 3, target: "v1", result: "repelled" }));
    expect(b?.result).toBe("repelled");
    b = battleReduce(b, ev({ kind: "honourAwarded", playerId: "b", role: "defender", total: 1 }));
    expect(b?.result).toBe("repelled");
    expect(battleReduce(b, ev({ kind: "turnStarted", playerId: "b" }))).toBeNull();
  });

  it("a battle still being fought survives a new turn's events", () => {
    const b = battleReduce(null, declared);
    expect(battleReduce(b, ev({ kind: "diceRolled", playerId: "a", dice: [1, 2] }))).toBe(b);
  });

  it("docs/rules.md §18.6 pairs compare highest against highest and ties go to the defender", () => {
    expect(roundPairs({ round: 1, attackDice: [6, 4, 2], defenceDice: [5, 4], attackLosses: 1, defenceLosses: 1 })).toEqual([
      { attack: 6, defence: 5, winner: "attack" },
      { attack: 4, defence: 4, winner: "defence" },
    ]);
  });
});
