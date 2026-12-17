import { describe, expect, it } from "vitest";
import { applyActionWithEvents } from "../src/actions";
import { createGame } from "../src/game";
import { scenarioRules, validateScenario } from "../src/scenario";
import type { GameState } from "../src/types";
import { FOUR, ROLL_PHASE, inPhase, mut } from "./helpers";
import { A, crownGame, crownOf, crownScenario, withForcedRoll } from "./crown-helpers";

function calmGame(rounds = 3): GameState {
  return createGame({ seed: "calm", players: FOUR, scenario: { ...crownScenario(), fleetGrace: rounds } });
}

function rollRed(state: GameState, red: number, turn: number) {
  const s = mut(inPhase(state, ROLL_PHASE, A), (x) => void (x.turn = turn));
  return applyActionWithEvents(withForcedRoll(s, [red, 2], "fleet"), { type: "ROLL", playerId: A });
}

describe("docs/rules.md §16.6 calm seas (barbarian grace period)", () => {
  it("§16.6 during the calm rounds a fleet face moves the fleet only on a red 1–3", () => {
    const s = calmGame(3);
    expect(s.scenario?.fleetGrace).toBe(3);
    const high = rollRed(s, 4, 0);
    expect(crownOf(high.state).fleet).toBe(0);
    expect(high.events.some((e) => e.kind === "fleetBecalmed")).toBe(true);
    expect(high.events.some((e) => e.kind === "fleetAdvanced")).toBe(false);
    const low = rollRed(s, 3, 0);
    expect(crownOf(low.state).fleet).toBe(1);
    // The last calm turn is round 3's last seat (turn 11 with four players); turn 12 is round 4.
    expect(crownOf(rollRed(s, 6, 11).state).fleet).toBe(0);
    expect(crownOf(rollRed(s, 6, 12).state).fleet).toBe(1);
  });

  it("§16.6 with no calm rounds (or a game from before the rule) every fleet face moves the fleet", () => {
    const plain = crownGame();
    expect(plain.scenario?.fleetGrace).toBeUndefined();
    expect(crownOf(rollRed(plain, 6, 0).state).fleet).toBe(1);
  });

  it("§16.6 the calm rounds are kept only with Crown & Castle and must be 0–10 whole rounds", () => {
    const base = crownScenario();
    expect(scenarioRules({ ...base, fleetGrace: 3 }).fleetGrace).toBe(3);
    expect(scenarioRules({ ...base, fleetGrace: 0 }).fleetGrace).toBeUndefined();
    expect(scenarioRules({ ...base, modules: {}, fleetGrace: 3 }).fleetGrace).toBeUndefined();
    expect(validateScenario({ ...base, fleetGrace: 11 }).some((i) => i.code === "SCENARIO_FLEET_GRACE")).toBe(true);
    expect(validateScenario({ ...base, fleetGrace: 2 }).some((i) => i.code === "SCENARIO_FLEET_GRACE")).toBe(false);
  });
});
