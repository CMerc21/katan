/**
 * Banner & Blade (docs/rules.md §18, docs/phase16.md): accessors and costs
 * shared by the section files.
 */

import { RuleError } from "../../errors";
import { hand } from "../../state";
import type { GameState, Hand, PlayerId } from "../../types";
import type { BannerMode, BannerState } from "../types";
import { bannerMode } from "../crown/common";

/** The module state; the hooks only run when `enabled`, so it is never missing in practice. */
export function bannerState(state: GameState): BannerState {
  if (!state.banner) throw new RuleError("MODULE_OFF", "Banner & Blade is not on in this game");
  return state.banner;
}

export function requireMode(state: GameState): BannerMode {
  const mode = bannerMode(state);
  if (mode === null) throw new RuleError("MODULE_OFF", "Banner & Blade is not on in this game");
  return mode;
}

export function honoursOf(state: GameState, playerId: PlayerId): number {
  return state.banner?.honours[playerId] ?? 0;
}

/** §18.4 */
export const PALISADE_COST: Hand = hand({ wood: 1, clay: 1 });
