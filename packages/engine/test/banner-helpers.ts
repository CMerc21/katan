/**
 * Shared fixtures for the Banner & Blade tests (docs/rules.md §18). The
 * standard field: A's settlement and roads run into B's roads, which lead
 * to B's settlement or city; knights march along both.
 */

import { beginnerDefinition, standardFrame } from "../src/frames";
import { createGame } from "../src/game";
import { GEOMETRY, type VertexId } from "../src/geometry";
import { rng } from "../src/rng";
import type { Scenario } from "../src/scenario";
import type { BannerMode, BannerState } from "../src/modules/types";
import { applyActionWithEvents } from "../src/actions";
import type { GameEvent } from "../src/events";
import type { Action, GameState } from "../src/types";
import { ACTION_PHASE, FOUR, give, inPhase, mut, pathEdges, place, vertexPath } from "./helpers";
import { A, B, crownOf } from "./crown-helpers";

export function bannerScenario(mode: BannerMode, board = beginnerDefinition(), victoryPoints = 13): Scenario {
  return { id: `banner-${mode}`, name: "Banner & Blade", board, modules: { crown: true, banner: mode }, victoryPoints };
}

export const BANNER_RANDOM = (mode: BannerMode): Scenario => bannerScenario(mode, standardFrame());

export function bannerGame(mode: BannerMode = "cutthroat", seed = "banner"): GameState {
  return createGame({ seed, players: FOUR, scenario: bannerScenario(mode) });
}

export function bannerOf(state: GameState): BannerState {
  if (!state.banner) throw new Error("banner is off");
  return state.banner;
}

export const FULL = { wood: 6, clay: 6, wool: 6, grain: 6, ore: 6 };
/** A corner of hex 1,0 on the beginner board (see crown-knights.test.ts). */
export const V0 = "1,0|1,1|2,0";

export interface Field {
  readonly state: GameState;
  /** p[0] A's settlement; p[0..2] A's roads; p[2..5] B's roads; p[5] B's building (the target). */
  readonly p: VertexId[];
  readonly target: VertexId;
  /** The vertex next to the target on the road: where an attacker stands. */
  readonly gate: VertexId;
  /** A free vertex next to the target that is not `gate`. */
  readonly flank: VertexId;
}

/**
 * A's turn, action phase. A: settlement p0, roads p0–p1–p2. B: roads p2–p3–p4–p5 and a road to
 * `flank`, a settlement (or city) at p5, plus `extra` more settlements elsewhere so the floor does
 * not protect the target.
 */
export function field(mode: BannerMode = "cutthroat", options: { city?: boolean; extra?: number } = {}): Field {
  const p = vertexPath(V0, 5);
  const target = p[5] as VertexId;
  const gate = p[4] as VertexId;
  const flank = GEOMETRY.vertexNeighbors[target]!.find((n) => !p.includes(n)) as VertexId;
  let s = inPhase(bannerGame(mode), ACTION_PHASE, A);
  s = place(s, A, { settlements: [p[0] as VertexId], roads: pathEdges(p.slice(0, 3)) });
  s = place(s, B, { roads: [...pathEdges(p.slice(2)), ...pathEdges([target, flank])], ...(options.city ? { cities: [target] } : { settlements: [target] }) });
  // Far-away settlements for B (never next to the field).
  const taken = new Set<VertexId>([...p, flank, ...p.flatMap((v) => GEOMETRY.vertexNeighbors[v] ?? []), ...(GEOMETRY.vertexNeighbors[flank] ?? [])]);
  const extras: VertexId[] = [];
  for (const v of GEOMETRY.vertices) {
    if (extras.length >= (options.extra ?? 2)) break;
    if (taken.has(v)) continue;
    extras.push(v);
    taken.add(v);
    for (const n of GEOMETRY.vertexNeighbors[v] ?? []) taken.add(n);
  }
  s = place(s, B, { settlements: extras });
  s = give(give(s, A, FULL), B, FULL);
  return { state: s, p, target, gate, flank };
}

/** Open the war in a calm game: one barbarian attack has happened. */
export function afterFirstAttack(state: GameState): GameState {
  return mut(state, (s) => void (crownOf(s).attacks = 1));
}

/**
 * Set `actionIndex` so the next siege round rolls dice that satisfy `want` (attack dice, then
 * defence dice, each sorted high to low, as the round will see them).
 */
export function withSiegeDice(state: GameState, attackDice: number, defenceDice: number, want: (attack: number[], defence: number[]) => boolean): GameState {
  for (let i = 0; i < 200_000; i++) {
    const draw = rng(state.seed, i);
    const a: number[] = [];
    const d: number[] = [];
    for (let k = 0; k < attackDice; k++) a.push(draw.int(6) + 1);
    for (let k = 0; k < defenceDice; k++) d.push(draw.int(6) + 1);
    a.sort((x, y) => y - x);
    d.sort((x, y) => y - x);
    if (want(a, d)) return mut(state, (s) => void (s.actionIndex = i));
  }
  throw new Error("no action index gives those siege dice");
}

/** Pairs won by the attacker when sorted dice are compared (ties to the defender). */
export function attackerWins(a: readonly number[], d: readonly number[]): number {
  let n = 0;
  for (let i = 0; i < Math.min(a.length, d.length); i++) if ((a[i] as number) > (d[i] as number)) n += 1;
  return n;
}

/**
 * Declare a siege and roll its first round (§18.6: the attacker rolls by hand). The roll sees the
 * `actionIndex` the state came in with, so `withSiegeDice` still picks the first round's dice.
 */
export function firstRound(state: GameState, siege: Action): { state: GameState; events: GameEvent[] } {
  const declared = applyActionWithEvents(state, siege);
  const rolled = applyActionWithEvents(mut(declared.state, (s) => void (s.actionIndex = state.actionIndex)), { type: "SIEGE_PRESS", playerId: siege.playerId });
  return { state: rolled.state, events: [...declared.events, ...rolled.events] };
}
