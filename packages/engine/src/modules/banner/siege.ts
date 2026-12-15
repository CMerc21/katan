/**
 * Banner & Blade §18.5–§18.8 (docs/rules.md): sieges. Knights next to an
 * opposing settlement or city attack it; rounds of dice wear both sides
 * down until the attack is spent, the attacker retreats or the building
 * falls (captured, razed or sacked). Battle honours go to the winner.
 */

import { boardGeometry } from "../../board";
import { RuleError } from "../../errors";
import type { VertexId } from "../../geometry";
import { requireCurrent, requirePhase, requirePrompted } from "../../guards";
import { rng, type Rng } from "../../rng";
import { updateLongestRoad } from "../../specialCards";
import type { EventBody } from "../../events";
import { buildingAt, cardCount, currentPlayerId, emit, getPlayer } from "../../state";
import { stealRandomCard } from "../../turnHelpers";
import type { Action, GameState, Player, PlayerId, SiegeAction, SiegePressAction, SiegeRetreatAction, SiegeSpoilsAction } from "../../types";
import { finishPrompt, parkPrompt } from "../prompt";
import { BANNER_FLOOR, MERCENARY_STRENGTH, SIEGE_SPOILS, WALL_DEFENCE, type Knight, type KnightLevel, type ModulePrompt } from "../types";
import { crownPlayer, warOpen } from "../crown/common";
import { downgradeCity } from "../crown/fleet";
import { metropolisAt } from "../crown/improvements";
import { knightAt, knightCanAct, knightsInSupply, knightsOf, removeKnight, requireOwnKnight } from "../crown/knights";
import { holdsProgress, removeHeldProgress, returnToDeck } from "../crown/progress";
import { bannerState, requireMode } from "./common";

type SiegePrompt = Extract<ModulePrompt, { kind: "siege" }>;
type SpoilsPrompt = Extract<ModulePrompt, { kind: "siegeSpoils" }>;

// ---------------------------------------------------------------------------
// Queries

function neighbours(state: GameState, vertex: VertexId): readonly VertexId[] {
  return boardGeometry(state.board).vertexNeighbors[vertex] ?? [];
}

/** §18.5: why `vertex` cannot be besieged by `attacker`, or null when it can (knights are not looked at). */
export function siegeBar(state: GameState, attacker: PlayerId, vertex: VertexId): "NO_TARGET" | "SIEGE_IMMUNE" | null {
  const building = buildingAt(state, vertex);
  if (!building || building.owner === attacker) return "NO_TARGET";
  if (metropolisAt(state, vertex) !== null) return "SIEGE_IMMUNE";
  if (bannerState(state).ceasefire.includes(building.owner)) return "SIEGE_IMMUNE";
  const owner = getPlayer(state, building.owner);
  if (owner.settlements.length + owner.cities.length <= BANNER_FLOOR[requireMode(state)]) return "SIEGE_IMMUNE";
  return null;
}

/** The attacker's knights that could join a siege of `target`: ready and standing next to it. */
export function siegeKnights(state: GameState, attacker: PlayerId, target: VertexId): Knight[] {
  const near = neighbours(state, target);
  return knightsOf(state, attacker).filter((k) => knightCanAct(k) && near.includes(k.at));
}

/** §18.5: the owner's active knights standing next to `target`. */
export function defendingKnights(state: GameState, defender: PlayerId, target: VertexId): Knight[] {
  const near = neighbours(state, target);
  return knightsOf(state, defender).filter((k) => k.active && near.includes(k.at));
}

/** §18.5: the defence a siege of `target` would meet (`sappers` ignores the wall). */
export function defenceStrength(state: GameState, target: VertexId, sappers = false): number {
  const building = buildingAt(state, target);
  if (!building) return 0;
  const wall = !sappers && crownPlayer(state, building.owner).walls.includes(target) ? WALL_DEFENCE : 0;
  return (building.kind === "city" ? 2 : 1) + wall + defendingKnights(state, building.owner, target).reduce((n, k) => n + k.level, 0);
}

/** Buildings `attacker` could besiege right now, each with the ready knights standing next to it. */
export function siegeTargets(state: GameState, attacker: PlayerId): { target: VertexId; knights: Knight[] }[] {
  if (!warOpen(state)) return [];
  const out: { target: VertexId; knights: Knight[] }[] = [];
  const seen = new Set<VertexId>();
  for (const knight of knightsOf(state, attacker)) {
    if (!knightCanAct(knight)) continue;
    for (const target of neighbours(state, knight.at)) {
      if (seen.has(target)) continue;
      seen.add(target);
      if (siegeBar(state, attacker, target) !== null) continue;
      out.push({ target, knights: siegeKnights(state, attacker, target) });
    }
  }
  return out.sort((a, b) => (a.target < b.target ? -1 : 1));
}

function attackOf(state: GameState, prompt: SiegePrompt): number {
  return prompt.mercenaries + prompt.knights.reduce((n, v) => n + (knightAt(state, v)?.level ?? 0), 0);
}

function defenceOf(state: GameState, prompt: SiegePrompt): number {
  return prompt.base + prompt.wall + defendingKnights(state, prompt.defender, prompt.target).reduce((n, k) => n + k.level, 0);
}

/** Where a siege in progress stands: what is left of each side (for the HUD's strength bars). */
export function siegeStrengths(state: GameState, prompt: SiegePrompt): { attack: number; defence: number } {
  return { attack: attackOf(state, prompt), defence: defenceOf(state, prompt) };
}

// ---------------------------------------------------------------------------
// Losses

/** The strongest of `knights` (ties: the lowest vertex id). */
function strongest(knights: readonly Knight[]): Knight | null {
  let best: Knight | null = null;
  for (const k of knights) if (best === null || k.level > best.level || (k.level === best.level && k.at < best.at)) best = k;
  return best;
}

/** §18.6: a knight that takes a loss drops to the next lower level with a piece in supply, or leaves the board. Returns false when it left. */
function wound(state: GameState, knight: Knight, events: EventBody[]): boolean {
  for (let level = knight.level - 1; level >= 1; level--) {
    if (knightsInSupply(state, knight.owner, level as KnightLevel) <= 0) continue;
    knight.level = level as KnightLevel;
    events.push({ kind: "knightDemoted", playerId: knight.owner, vertex: knight.at, level: knight.level });
    return true;
  }
  removeKnight(state, knight.at);
  events.push({ kind: "knightRemoved", playerId: knight.owner, vertex: knight.at, reason: "siege" });
  return false;
}

function attackerLoss(state: GameState, prompt: SiegePrompt, events: EventBody[]): void {
  prompt.attackLost += 1;
  if (prompt.mercenaries > 0) {
    prompt.mercenaries -= 1;
    return;
  }
  const knight = strongest(prompt.knights.map((v) => knightAt(state, v)).filter((k): k is Knight => k !== null));
  if (!knight) return;
  const at = knight.at;
  if (!wound(state, knight, events)) prompt.knights = prompt.knights.filter((v) => v !== at);
}

function defenderLoss(state: GameState, prompt: SiegePrompt, events: EventBody[]): void {
  const knight = strongest(defendingKnights(state, prompt.defender, prompt.target));
  if (knight) {
    wound(state, knight, events);
    return;
  }
  if (prompt.wall > 0) {
    prompt.wall -= 1;
    if (prompt.wall === 0) destroyWall(state, prompt.defender, prompt.target, events);
    return;
  }
  prompt.base -= 1;
}

function destroyWall(state: GameState, owner: PlayerId, vertex: VertexId, events: EventBody[]): void {
  const walls = crownPlayer(state, owner).walls;
  const idx = walls.indexOf(vertex);
  if (idx < 0) return;
  walls.splice(idx, 1);
  events.push({ kind: "wallDestroyed", playerId: owner, vertex });
}

// ---------------------------------------------------------------------------
// Rounds and endings

function rollDice(draw: Rng, count: number): number[] {
  const dice: number[] = [];
  for (let i = 0; i < count; i++) dice.push(draw.int(6) + 1);
  return dice.sort((a, b) => b - a);
}

/** §18.6: one round. Mutates `prompt`; returns how the siege stands afterwards. */
function fightRound(state: GameState, prompt: SiegePrompt, draw: Rng): "fell" | "repelled" | "continues" {
  const attackDice = rollDice(draw, Math.min(3, attackOf(state, prompt)));
  const defenceDice = rollDice(draw, Math.min(2, defenceOf(state, prompt)));
  let attackLosses = 0;
  let defenceLosses = 0;
  for (let i = 0; i < Math.min(attackDice.length, defenceDice.length); i++) {
    if ((attackDice[i] as number) > (defenceDice[i] as number)) defenceLosses += 1;
    else attackLosses += 1;
  }
  prompt.round += 1;
  // The dice come first in the event stream; the knights and walls that paid for them follow.
  const losses: EventBody[] = [];
  for (let i = 0; i < attackLosses; i++) attackerLoss(state, prompt, losses);
  for (let i = 0; i < defenceLosses; i++) defenderLoss(state, prompt, losses);
  const attack = attackOf(state, prompt);
  const defence = defenceOf(state, prompt);
  emit(state, { kind: "siegeRound", playerId: prompt.playerId, defender: prompt.defender, id: prompt.id, target: prompt.target, round: prompt.round, attackDice, defenceDice, attackLosses, defenceLosses, attack, defence });
  for (const body of losses) emit(state, body);
  if (defence <= 0) return "fell";
  if (attack <= 0) return "repelled";
  return "continues";
}

function awardHonour(state: GameState, playerId: PlayerId, role: "attacker" | "defender"): void {
  const banner = bannerState(state);
  const total = (banner.honours[playerId] ?? 0) + 1;
  banner.honours[playerId] = total;
  emit(state, { kind: "honourAwarded", playerId, role, total });
}

function takeSpoils(state: GameState, attacker: Player, defender: Player, draw: Rng): void {
  for (let i = 0; i < SIEGE_SPOILS && cardCount(state, defender) > 0; i++) stealRandomCard(state, attacker, defender, draw);
}

function capture(state: GameState, attacker: Player, defender: Player, vertex: VertexId, piece: "settlement" | "city"): void {
  const was = defender.cities.includes(vertex) ? "city" : "settlement";
  const list = was === "city" ? defender.cities : defender.settlements;
  list.splice(list.indexOf(vertex), 1);
  if (was === "city") {
    defender.pieces.cities += 1;
    const walls = crownPlayer(state, defender.id).walls;
    const w = walls.indexOf(vertex);
    if (w >= 0) walls.splice(w, 1); // §16.7: a wall is lost with its city
  } else {
    defender.pieces.settlements += 1;
  }
  if (piece === "city") {
    attacker.cities.push(vertex);
    attacker.pieces.cities -= 1;
  } else {
    attacker.settlements.push(vertex);
    attacker.pieces.settlements -= 1;
  }
  emit(state, { kind: "buildingCaptured", playerId: attacker.id, from: defender.id, vertex, became: piece, was });
}

function raze(state: GameState, attacker: Player, defender: Player, vertex: VertexId): void {
  defender.settlements.splice(defender.settlements.indexOf(vertex), 1);
  defender.pieces.settlements += 1;
  bannerState(state).razed.push({ vertex, owner: defender.id, by: attacker.id });
  emit(state, { kind: "buildingRazed", playerId: attacker.id, owner: defender.id, vertex });
}

/** §18.7: the building fell. Returns the spoils prompt when the attacker has a choice to make. */
function resolveFall(state: GameState, prompt: SiegePrompt, draw: Rng): SpoilsPrompt | null {
  const attacker = getPlayer(state, prompt.playerId);
  const defender = getPlayer(state, prompt.defender);
  const mode = requireMode(state);
  emit(state, { kind: "siegeEnded", playerId: attacker.id, defender: defender.id, id: prompt.id, target: prompt.target, result: "fell" });
  awardHonour(state, attacker.id, "attacker");
  if (defender.settlements.includes(prompt.target)) {
    if (attacker.pieces.settlements > 0) return { kind: "siegeSpoils", playerId: attacker.id, id: prompt.id, target: prompt.target, defender: defender.id };
    raze(state, attacker, defender, prompt.target);
    if (mode === "cutthroat") takeSpoils(state, attacker, defender, draw);
  } else if (mode === "cutthroat" && (attacker.pieces.cities > 0 || attacker.pieces.settlements > 0)) {
    capture(state, attacker, defender, prompt.target, attacker.pieces.cities > 0 ? "city" : "settlement");
    takeSpoils(state, attacker, defender, draw);
  } else {
    emit(state, { kind: "citySacked", playerId: attacker.id, owner: defender.id, vertex: prompt.target });
    downgradeCity(state, defender, prompt.target);
    takeSpoils(state, attacker, defender, draw);
  }
  updateLongestRoad(state);
  return null;
}

/** §18.8: the siege ended with the building standing. */
function resolveStand(state: GameState, prompt: SiegePrompt, result: "repelled" | "retreated"): void {
  emit(state, { kind: "siegeEnded", playerId: prompt.playerId, defender: prompt.defender, id: prompt.id, target: prompt.target, result });
  if (prompt.attackLost > 0) awardHonour(state, prompt.defender, "defender");
  updateLongestRoad(state);
}

/** Fight one round and return the prompt play continues with (null: the siege is over). */
function round(state: GameState, prompt: SiegePrompt): ModulePrompt | null {
  const draw = rng(state.seed, state.actionIndex);
  const outcome = fightRound(state, prompt, draw);
  if (outcome === "continues") return prompt;
  if (outcome === "fell") return resolveFall(state, prompt, draw);
  resolveStand(state, prompt, "repelled");
  return null;
}

// ---------------------------------------------------------------------------
// Actions

export function applySiege(state: GameState, action: SiegeAction): void {
  requirePhase(state, "action");
  const player = requireCurrent(state, action.playerId);
  if (!warOpen(state)) throw new RuleError("WAR_NOT_OPEN", "war is not open yet");
  const target: unknown = action.target;
  if (typeof target !== "string") throw new RuleError("INVALID_PAYLOAD", "a target vertex is needed");
  const bar = siegeBar(state, player.id, target);
  if (bar !== null) throw new RuleError(bar, bar === "NO_TARGET" ? "no opposing building there" : "that building cannot be besieged");
  const vertices: unknown = action.knights;
  if (!Array.isArray(vertices) || vertices.length < 1 || vertices.length > 3 || !vertices.every((v: unknown) => typeof v === "string") || new Set(vertices).size !== vertices.length) {
    throw new RuleError("INVALID_PAYLOAD", "one to three knights lay a siege");
  }
  const near = neighbours(state, target);
  const knights: Knight[] = [];
  for (const v of vertices as VertexId[]) {
    const knight = requireOwnKnight(state, player.id, v);
    if (!knight.active) throw new RuleError("KNIGHT_INACTIVE", "an inactive knight cannot act");
    if (knight.actedThisTurn) throw new RuleError("KNIGHT_ACTED", "that knight has already acted this turn");
    if (!near.includes(v)) throw new RuleError("NOT_ADJACENT", "that knight does not stand next to the target");
    knights.push(knight);
  }
  const card: unknown = action.card ?? null;
  if (card !== null && card !== "mercenaries" && card !== "sappers") throw new RuleError("INVALID_PAYLOAD", "only Mercenaries or Sappers join a siege");
  const building = buildingAt(state, target);
  if (!building) throw new RuleError("NO_TARGET", "no opposing building there");
  const walled = crownPlayer(state, building.owner).walls.includes(target);
  if (card === "sappers" && !walled) throw new RuleError("INVALID_CHOICE", "the Sappers need a city wall to undermine");
  if (card !== null) {
    if (!holdsProgress(state, player.id, card)) throw new RuleError("NO_PROGRESS_CARD", `you do not hold ${card}`);
    removeHeldProgress(state, player.id, card);
    returnToDeck(state, card);
    crownPlayer(state, player.id).progressPlayedThisTurn += 1;
    emit(state, { kind: "progressPlayed", playerId: player.id, card });
  }
  for (const k of knights) {
    k.active = false;
    k.actedThisTurn = true;
  }
  const banner = bannerState(state);
  banner.sieges += 1;
  const prompt: SiegePrompt = {
    kind: "siege",
    playerId: player.id,
    id: banner.sieges,
    target,
    defender: building.owner,
    knights: knights.map((k) => k.at).sort(),
    mercenaries: card === "mercenaries" ? MERCENARY_STRENGTH : 0,
    sappers: card === "sappers",
    base: building.kind === "city" ? 2 : 1,
    wall: walled && card !== "sappers" ? WALL_DEFENCE : 0,
    attackLost: 0,
    round: 0,
  };
  emit(state, { kind: "siegeDeclared", playerId: player.id, defender: building.owner, id: prompt.id, target, knights: [...prompt.knights], attack: attackOf(state, prompt), defence: defenceOf(state, prompt), card });
  // §18.6: no dice yet. The attacker rolls each round by hand (SIEGE_PRESS), the first included, or thinks better of it.
  parkPrompt(state, prompt);
}

export function applySiegePress(state: GameState, action: SiegePressAction): void {
  const prompt = { ...requirePrompted(state, "siege", action.playerId) };
  prompt.knights = [...prompt.knights];
  finishPrompt(state, round(state, prompt));
}

export function applySiegeRetreat(state: GameState, action: SiegeRetreatAction): void {
  const prompt = requirePrompted(state, "siege", action.playerId);
  resolveStand(state, prompt, "retreated");
  finishPrompt(state);
}

export function applySiegeSpoils(state: GameState, action: SiegeSpoilsAction): void {
  const prompt = requirePrompted(state, "siegeSpoils", action.playerId);
  const attacker = getPlayer(state, prompt.playerId);
  const defender = getPlayer(state, prompt.defender);
  if (action.choice === "capture") {
    if (attacker.pieces.settlements <= 0) throw new RuleError("NO_PIECES_LEFT", "no settlements left to garrison it");
    capture(state, attacker, defender, prompt.target, "settlement");
  } else if (action.choice === "raze") {
    raze(state, attacker, defender, prompt.target);
  } else {
    throw new RuleError("INVALID_PAYLOAD", "capture or raze");
  }
  if (requireMode(state) === "cutthroat") takeSpoils(state, attacker, defender, rng(state.seed, state.actionIndex));
  updateLongestRoad(state);
  finishPrompt(state);
}

// ---------------------------------------------------------------------------
// legalActions

/** Every non-empty subset of up to three vertices. */
function subsets(vertices: readonly VertexId[]): VertexId[][] {
  const out: VertexId[][] = [];
  const n = Math.min(vertices.length, 3);
  for (let mask = 1; mask < 1 << n; mask++) out.push(vertices.filter((_, i) => i < n && (mask & (1 << i)) !== 0));
  return out;
}

export function siegeActions(state: GameState, player: Player, out: Action[]): void {
  if (state.phase.kind !== "action" || currentPlayerId(state) !== player.id) return;
  const playerId = player.id;
  const mercenaries = holdsProgress(state, playerId, "mercenaries");
  const sappers = holdsProgress(state, playerId, "sappers");
  for (const { target, knights } of siegeTargets(state, playerId)) {
    const building = buildingAt(state, target);
    const walled = building !== null && crownPlayer(state, building.owner).walls.includes(target);
    for (const set of subsets(knights.map((k) => k.at).sort())) {
      out.push({ type: "SIEGE", playerId, target, knights: set });
      if (mercenaries) out.push({ type: "SIEGE", playerId, target, knights: set, card: "mercenaries" });
      if (sappers && walled) out.push({ type: "SIEGE", playerId, target, knights: set, card: "sappers" });
    }
  }
}

export function siegePromptActions(state: GameState, prompt: ModulePrompt, playerId: PlayerId, out: Action[]): void {
  if (prompt.playerId !== playerId) return;
  if (prompt.kind === "siege") {
    out.push({ type: "SIEGE_PRESS", playerId }, { type: "SIEGE_RETREAT", playerId });
  } else if (prompt.kind === "siegeSpoils") {
    if (getPlayer(state, playerId).pieces.settlements > 0) out.push({ type: "SIEGE_SPOILS", playerId, choice: "capture" });
    out.push({ type: "SIEGE_SPOILS", playerId, choice: "raze" });
  }
}
