/**
 * Banner & Blade §18.4 (docs/rules.md): palisades. One wood and one clay,
 * on an own road, three per player; other players' knights cannot cross.
 * Knights with levels adding up to 2 break one as their action.
 */

import { boardGeometry } from "../../board";
import { RuleError } from "../../errors";
import type { EdgeId, VertexId } from "../../geometry";
import { pay, requireCurrent, requirePhase } from "../../guards";
import { currentPlayerId, emit, getPlayer, hasResources } from "../../state";
import type { Action, BreakPalisadeAction, BuildPalisadeAction, GameState, Player, PlayerId } from "../../types";
import { MAX_PALISADES, PALISADE_BREAK_STRENGTH, type Knight, type Palisade } from "../types";
import { warOpen } from "../crown/common";
import { knightCanAct, knightsOf, requireOwnKnight } from "../crown/knights";
import { PALISADE_COST, bannerState } from "./common";

export function palisadeAt(state: GameState, edge: EdgeId): Palisade | null {
  return bannerState(state).palisades.find((p) => p.edge === edge) ?? null;
}

export function palisadesOf(state: GameState, playerId: PlayerId): Palisade[] {
  return bannerState(state).palisades.filter((p) => p.owner === playerId);
}

/** Own roads that could take a palisade. */
export function palisadeSites(state: GameState, player: Player): EdgeId[] {
  const taken = new Set(bannerState(state).palisades.map((p) => p.edge));
  return player.roads.filter((e) => !taken.has(e));
}

export function removePalisade(state: GameState, edge: EdgeId): Palisade {
  const list = bannerState(state).palisades;
  const idx = list.findIndex((p) => p.edge === edge);
  if (idx < 0) throw new RuleError("NO_PALISADE", `no palisade on ${edge}`);
  return list.splice(idx, 1)[0] as Palisade;
}

/** Another player's palisade on `edge` (NO_PALISADE otherwise). */
export function requireEnemyPalisade(state: GameState, playerId: PlayerId, edge: unknown): Palisade {
  const palisade = typeof edge === "string" ? palisadeAt(state, edge) : null;
  if (!palisade || palisade.owner === playerId) throw new RuleError("NO_PALISADE", "no opposing palisade there");
  return palisade;
}

/** The player's knights standing on either end of `edge`. */
export function knightsAtEnds(state: GameState, playerId: PlayerId, edge: EdgeId): Knight[] {
  const ends = boardGeometry(state.board).edgeVertices[edge] ?? [];
  return knightsOf(state, playerId).filter((k) => (ends as readonly VertexId[]).includes(k.at));
}

export function applyBuildPalisade(state: GameState, action: BuildPalisadeAction): void {
  requirePhase(state, "action");
  const player = requireCurrent(state, action.playerId);
  if (typeof action.edge !== "string" || !player.roads.includes(action.edge)) throw new RuleError("NOT_YOUR_ROAD", "a palisade goes on one of your own roads");
  if (palisadeAt(state, action.edge) !== null) throw new RuleError("EDGE_HAS_PALISADE", "that road already has a palisade");
  if (palisadesOf(state, player.id).length >= MAX_PALISADES) throw new RuleError("PALISADE_LIMIT", `at most ${MAX_PALISADES} palisades`);
  pay(state, player, PALISADE_COST);
  bannerState(state).palisades.push({ edge: action.edge, owner: player.id });
  emit(state, { kind: "palisadeBuilt", playerId: player.id, edge: action.edge });
}

export function applyBreakPalisade(state: GameState, action: BreakPalisadeAction): void {
  requirePhase(state, "action");
  const player = requireCurrent(state, action.playerId);
  if (!warOpen(state)) throw new RuleError("WAR_NOT_OPEN", "war is not open yet");
  const palisade = requireEnemyPalisade(state, player.id, action.edge);
  const vertices: unknown = action.knights;
  if (!Array.isArray(vertices) || vertices.length < 1 || !vertices.every((v: unknown) => typeof v === "string") || new Set(vertices).size !== vertices.length) {
    throw new RuleError("INVALID_PAYLOAD", "name the knights that break the palisade");
  }
  const ends = boardGeometry(state.board).edgeVertices[palisade.edge] ?? [];
  const knights: Knight[] = [];
  for (const v of vertices as VertexId[]) {
    const knight = requireOwnKnight(state, player.id, v);
    if (!knight.active) throw new RuleError("KNIGHT_INACTIVE", "an inactive knight cannot act");
    if (knight.actedThisTurn) throw new RuleError("KNIGHT_ACTED", "that knight has already acted this turn");
    if (!(ends as readonly VertexId[]).includes(v)) throw new RuleError("NOT_ADJACENT", "that knight does not stand at the palisade");
    knights.push(knight);
  }
  if (knights.reduce((n, k) => n + k.level, 0) < PALISADE_BREAK_STRENGTH) throw new RuleError("TOO_WEAK", `breaking a palisade takes knight levels adding up to ${PALISADE_BREAK_STRENGTH}`);
  for (const k of knights) {
    k.active = false;
    k.actedThisTurn = true;
  }
  removePalisade(state, palisade.edge);
  emit(state, { kind: "palisadeBroken", playerId: player.id, owner: palisade.owner, edge: palisade.edge, by: "knights", knights: knights.map((k) => k.at) });
}

/** A palisade leaves with its road (Diplomat, an undone build). */
export function prunePalisades(state: GameState): void {
  const banner = bannerState(state);
  const lost = banner.palisades.filter((p) => !getPlayer(state, p.owner).roads.includes(p.edge));
  if (lost.length === 0) return;
  banner.palisades = banner.palisades.filter((p) => !lost.includes(p));
  for (const p of lost) emit(state, { kind: "palisadeBroken", playerId: p.owner, owner: p.owner, edge: p.edge, by: "roadLost", knights: [] });
}

/** Every non-empty set of `knights` whose levels reach the breaking strength. */
function breakingSets(knights: readonly Knight[]): VertexId[][] {
  const out: VertexId[][] = [];
  const n = knights.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const set = knights.filter((_, i) => (mask & (1 << i)) !== 0);
    if (set.reduce((sum, k) => sum + k.level, 0) < PALISADE_BREAK_STRENGTH) continue;
    out.push(set.map((k) => k.at).sort());
  }
  return out;
}

export function palisadeActions(state: GameState, player: Player, out: Action[]): void {
  if (state.phase.kind !== "action" || currentPlayerId(state) !== player.id) return;
  const playerId = player.id;
  if (hasResources(player.hand, PALISADE_COST) && palisadesOf(state, playerId).length < MAX_PALISADES) {
    for (const edge of palisadeSites(state, player)) out.push({ type: "BUILD_PALISADE", playerId, edge });
  }
  if (!warOpen(state)) return;
  for (const palisade of bannerState(state).palisades) {
    if (palisade.owner === playerId) continue;
    const ready = knightsAtEnds(state, playerId, palisade.edge).filter(knightCanAct);
    for (const knights of breakingSets(ready)) out.push({ type: "BREAK_PALISADE", playerId, edge: palisade.edge, knights });
  }
}
