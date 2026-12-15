import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { playRandomGame } from "./helpers";
import { CROWN_RANDOM, crownOf } from "./crown-helpers";
import { checkCrownInvariants } from "./crown-invariants";

describe("docs/phase11.md §12 property-based random play with Crown & Castle", () => {
  // A random driver at 13 VP is slow (median ~270 turns, a tail past 1000: raids keep sacking
  // undefended cities and no progress card is played yet), so the cap is wider than the base suite's 400.
  const MAX_TURNS = 1500;

  it(`docs/phase11.md §12 50 random legal-action games end within ${MAX_TURNS} turns with commodity, knight, wall, metropolis and VP invariants intact`, () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (n) => {
        const game = playRandomGame(`crown-${n}`, { scenario: CROWN_RANDOM, maxTurns: MAX_TURNS, onStep: checkCrownInvariants });
        expect(game.final.phase.kind).toBe("ended");
        expect(game.final.winner).not.toBeNull();
        expect(game.turnsPlayed).toBeLessThan(MAX_TURNS);
        expect(crownOf(game.final).attacks).toBeGreaterThan(0);
      }),
      { numRuns: 50, seed: 11 },
    );
  }, 600_000);
});
