import { describe, expect, it } from "vitest";
import { applyAction, createGame, nextActor, type GameState } from "@katan/engine";
import { clockRestarts, playTimeout, timeoutStep, waitKey } from "../src/index";
import type { Action } from "@katan/engine";

const FOUR = [
  { id: "a", name: "A" },
  { id: "b", name: "B" },
  { id: "c", name: "C" },
  { id: "d", name: "D" },
];

describe("docs/rules.md §19 turn timer", () => {
  it("§19.2 a timed-out setup placement is made for the player, and the clock key moves on", () => {
    const g = createGame({ seed: "timer", players: FOUR, board: "random" });
    const key = waitKey(g);
    const r = playTimeout(g, "a");
    expect(r.actions.length).toBeGreaterThan(0);
    expect(r.actions.every((a) => a.playerId === "a")).toBe(true);
    expect(nextActor(r.state)).not.toBe("a");
    expect(waitKey(r.state)).not.toBe(key);
  });

  it("§19.1 in setup the last player places twice in a row: the clock restarts when the others have placed in between", () => {
    let g: GameState = createGame({ seed: "timer-snake", players: FOUR, board: "random" });
    const start = waitKey(g);
    const between: Action[] = [];
    // Everyone's first placement until "d" is waited on for the first time.
    while (nextActor(g) !== "d") {
      const r = playTimeout(g, nextActor(g));
      between.push(...r.actions);
      g = r.state;
    }
    expect(clockRestarts(start, between, g)).toBe(true);
    const dKey = waitKey(g);
    // "d" places a settlement and its road, then is waited on again (the snake turn): a new wait with its own time.
    const r = playTimeout(g, "d");
    expect(r.actions.map((a) => a.type)).toEqual(["BUILD_SETTLEMENT", "BUILD_ROAD"]);
    expect(nextActor(r.state)).toBe("d");
    expect(clockRestarts(dKey, r.actions, r.state)).toBe(true);
    // Building on your own turn never restarts it.
    let main: GameState = r.state;
    while (main.phase.kind === "setup" || main.phase.kind === "chooseGold") main = playTimeout(main, nextActor(main)).state;
    const key = waitKey(main);
    const roll = timeoutStep(main, nextActor(main));
    expect(clockRestarts(key, [roll], applyAction(main, roll))).toBe(waitKey(applyAction(main, roll)) !== key);
  });

  it("§19.2 after setup, timeouts only roll, settle a seven and end the turn: they never spend for the player", () => {
    let g: GameState = createGame({ seed: "timer-game", players: FOUR, board: "random" });
    let rolls = 0;
    for (let steps = 0; steps < 300 && g.phase.kind !== "ended"; steps++) {
      const setup = g.phase.kind === "setup";
      const r = playTimeout(g, nextActor(g));
      expect(r.actions.length).toBeGreaterThan(0);
      if (!setup) for (const a of r.actions) expect(["ROLL", "END_TURN", "DISCARD", "MOVE_ROBBER", "STEAL", "CHOOSE_GOLD"]).toContain(a.type);
      rolls += r.actions.filter((a) => a.type === "ROLL").length;
      g = r.state;
    }
    expect(rolls).toBeGreaterThan(20);
  });

  it("§19.2 the preferred step ends the turn once rolled", () => {
    let g: GameState = createGame({ seed: "timer-end", players: FOUR, board: "random" });
    while (g.phase.kind === "setup" || g.phase.kind === "chooseGold") g = playTimeout(g, nextActor(g)).state;
    const actor = nextActor(g);
    const first = timeoutStep(g, actor);
    expect(first.type).toBe("ROLL");
    g = applyAction(g, first);
    while (nextActor(g) !== actor) g = playTimeout(g, nextActor(g)).state;
    if (g.turn === 1 || g.players[g.currentPlayer]?.id === actor) {
      const step = timeoutStep(g, actor);
      expect(["END_TURN", "MOVE_ROBBER", "STEAL"]).toContain(step.type);
    }
  });
});
