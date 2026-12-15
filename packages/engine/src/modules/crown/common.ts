/**
 * Crown & Castle (docs/phase11.md): small accessors and costs shared by the
 * section files. Nothing here mutates state.
 */

import { RuleError } from "../../errors";
import { hand } from "../../state";
import type { GameState, Hand, Player, PlayerId } from "../../types";
import type { BannerMode, CrownPlayer, CrownState, KnightLevel } from "../types";

/** The module state; the hooks only run when `enabled`, so it is never null in practice. */
export function crownState(state: GameState): CrownState {
  if (!state.crown) throw new RuleError("MODULE_OFF", "Crown & Castle is not on in this game");
  return state.crown;
}

export function crownPlayer(state: GameState, id: PlayerId): CrownPlayer {
  const cp = crownState(state).players[id];
  if (!cp) throw new RuleError("UNKNOWN_PLAYER", `unknown player ${id}`);
  return cp;
}

/** Banner & Blade's mode (docs/rules.md §18.1), or null when the war module is off. */
export function bannerMode(state: GameState): BannerMode | null {
  return state.scenario?.crown === true ? (state.scenario.banner ?? null) : null;
}

/** §18.1: war is open from the first barbarian attack (calm) or from the end of setup (cutthroat). */
export function warOpen(state: GameState): boolean {
  const mode = bannerMode(state);
  if (mode === null || state.phase.kind === "setup") return false;
  return mode === "cutthroat" || crownState(state).attacks > 0;
}

/** §16.5 / §18.2: mighty knights top the ladder unless Banner & Blade adds the Champion. */
export function maxKnightLevel(state: GameState): KnightLevel {
  return bannerMode(state) === null ? 3 : 4;
}

/** The politics level a knight of `level` needs (§16.5: 3 for mighty; §18.2: 4 for a Champion). */
export function politicsNeeded(level: KnightLevel): number {
  return level >= 3 ? level : 0;
}

/** Players in seat order starting from the current player. */
export function seatOrder(state: GameState): Player[] {
  const n = state.players.length;
  const out: Player[] = [];
  for (let step = 0; step < n; step++) out.push(state.players[(state.currentPlayer + step) % n] as Player);
  return out;
}

/** docs/phase11.md §5, §7 */
export const KNIGHT_COST: Hand = hand({ wool: 1, ore: 1 });
export const ACTIVATE_COST: Hand = hand({ grain: 1 });
export const WALL_COST: Hand = hand({ clay: 2 });
