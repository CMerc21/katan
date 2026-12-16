/**
 * Turn timer (docs/rules.md §19): when the player the game waits on runs out
 * of time, the table plays the least it can for them. Pure: shared by the
 * hotseat driver and the server's `turn-timeout` function.
 */

import { applyActionWithEvents, legalActions, nextActor, type Action, type GameEvent, type GameState, type PlayerId } from "@katan/engine";
import { mediumBot } from "./medium";
import { botStep } from "./simulate";

/** The choices for the timed-out player, best first: finish the turn or step aside; anything else goes to a bot. */
export const TIMEOUT_PREFERENCE: readonly Action["type"][] = ["END_TURN", "SPECIAL_BUILD_DONE", "REJECT_TRADE", "CANCEL_TRADE", "ROLL"];

/** Choice presets offered on the create-game forms, in seconds (0 is off). */
export const TURN_TIMER_CHOICES: readonly number[] = [0, 30, 60, 90, 120, 180, 300];
export const MAX_TURN_SECONDS = 600;

/**
 * The clock restarts whenever this changes: a new turn, a different player to
 * wait on, or the second setup round (the last player places twice in a row,
 * and each placement gets its own time).
 */
export function waitKey(state: GameState): string {
  if (state.phase.kind === "ended") return "ended";
  const round = state.phase.kind === "setup" && state.phase.round === 1 ? "|s1" : "";
  return `${state.turn}|${nextActor(state)}${round}`;
}

/**
 * docs/rules.md §19.1: whether a batch of actions starts a new wait. It does
 * when the wait key moved, or when anyone but the player now waited on acted
 * (in setup the same player can be waited on again after the others place).
 */
export function clockRestarts(beforeKey: string, applied: readonly Action[], after: GameState): boolean {
  if (waitKey(after) !== beforeKey) return true;
  if (after.phase.kind === "ended") return false;
  const actor = nextActor(after);
  return applied.some((a) => a.playerId !== actor);
}

/** One action for `actor` on a timeout: a preferred action if legal, else the medium bot's choice. */
export function timeoutStep(state: GameState, actor: PlayerId): Action {
  const legal = legalActions(state, actor);
  for (const type of TIMEOUT_PREFERENCE) {
    const hit = legal.find((a) => a.type === type);
    if (hit) return hit;
  }
  return botStep(state, actor, mediumBot());
}

export interface TimeoutResult {
  readonly state: GameState;
  readonly actions: Action[];
  readonly events: GameEvent[];
}

/**
 * Play for `actor` until the game stops waiting on them (their turn ends, or
 * their pending choice is made), capped so nothing can loop.
 */
export function playTimeout(state: GameState, actor: PlayerId, cap = 60): TimeoutResult {
  const actions: Action[] = [];
  const events: GameEvent[] = [];
  const start = waitKey(state);
  while (state.phase.kind !== "ended" && nextActor(state) === actor && waitKey(state) === start && actions.length < cap) {
    const action = timeoutStep(state, actor);
    const applied = applyActionWithEvents(state, action);
    state = applied.state;
    actions.push(action);
    events.push(...applied.events);
  }
  return { state, actions, events };
}
