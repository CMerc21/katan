import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/actions";
import { legalActions } from "../src/legal";
import { legalActionsForView, redact } from "../src/redact";
import { builtInScenario } from "../src/scenarios";
import type { BannerMode } from "../src/modules/types";
import type { Action, GameState } from "../src/types";
import { playRandomGame } from "./helpers";
import { checkCrownInvariants } from "./crown-invariants";
import { BANNER_RANDOM, bannerOf } from "./banner-helpers";

describe("docs/rules.md §18 property-based random play with Banner & Blade", () => {
  const MAX_TURNS = 1500;

  for (const mode of ["calm", "cutthroat"] as BannerMode[]) {
    it(`docs/rules.md §18 50 random ${mode} games end within ${MAX_TURNS} turns with the crown invariants, palisades, honours and the floor intact`, () => {
      let sieges = 0;
      let honours = 0;
      fc.assert(
        fc.property(fc.integer({ min: 0, max: 1_000_000 }), (n) => {
          const game = playRandomGame(`banner-${mode}-${n}`, { scenario: BANNER_RANDOM(mode), maxTurns: MAX_TURNS, onStep: checkCrownInvariants });
          expect(game.final.phase.kind).toBe("ended");
          expect(game.final.winner).not.toBeNull();
          expect(game.turnsPlayed).toBeLessThan(MAX_TURNS);
          sieges += bannerOf(game.final).sieges;
          honours += Object.values(bannerOf(game.final).honours).reduce((a, b) => a + b, 0);
        }),
        { numRuns: 50, seed: 16 },
      );
      // The random driver does go to war: the rules are exercised, not just carried along.
      expect(sieges).toBeGreaterThan(50);
      expect(honours).toBeGreaterThan(0);
    }, 600_000);
  }

  it("docs/rules.md §18 every legal action is accepted along a cutthroat game (sieges, palisades and war cards included)", () => {
    const states: GameState[] = [];
    playRandomGame("banner-contract", { scenario: BANNER_RANDOM("cutthroat"), onStep: (s) => void states.push(s) });
    const seen = new Set<Action["type"]>();
    for (const state of states.filter((_, i) => i % 5 === 0)) {
      for (const p of state.players) {
        for (const action of legalActions(state, p.id)) {
          seen.add(action.type);
          expect(() => applyAction(state, action)).not.toThrow();
        }
      }
    }
    expect(seen.has("SIEGE")).toBe(true);
    expect(seen.has("BUILD_PALISADE")).toBe(true);
  }, 120_000);

  it("docs/rules.md §18 legal actions from a redacted view match the authoritative ones through a game of the built-in scenario", () => {
    let checked = 0;
    playRandomGame("banner-view", {
      // Without calm seas, the game this test has always walked: with them the same seed reaches a Master Merchant
      // or a Spy aimed at a hidden hand, which `viewToState` cannot list (hidden cards stay hidden; the online
      // client takes the server's list). See docs/phase17.md §9.
      scenario: { ...builtInScenario("bannerStandard"), fleetGrace: 0 },
      onStep: (state) => {
        if (state.turn % 3 !== 0) return;
        for (const p of state.players) {
          expect(legalActionsForView(redact(state, p.id))).toEqual(legalActions(state, p.id));
          checked++;
        }
      },
    });
    expect(checked).toBeGreaterThan(200);
  }, 120_000);
});
