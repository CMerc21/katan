/**
 * Crown & Castle §6 (docs/phase11.md): the barbarian fleet. Every fleet
 * face advances it; on the seventh step it attacks, comparing the number
 * of cities with the levels of the active knights.
 */

import { updateLongestRoad } from "../../specialCards";
import { RuleError } from "../../errors";
import type { VertexId } from "../../geometry";
import { requirePrompted } from "../../guards";
import { emit, getPlayer } from "../../state";
import type { Action, ChooseDowngradeAction, ChooseProgressTrackAction, GameState, Player, PlayerId } from "../../types";
import { finishPrompt, parkPrompt } from "../prompt";
import { FLEET_STEPS, TRACKS, type ModulePrompt, type Track } from "../types";
import { crownPlayer, crownState, seatOrder } from "./common";
import { metropolisAt } from "./improvements";
import { drawProgress, enforceProgressLimit } from "./progress";

/** §6: fleet strength is the number of cities on the board (metropolises included). */
export function fleetStrength(state: GameState): number {
  return state.players.reduce((n, p) => n + p.cities.length, 0);
}

/** §5: a player's defense is the sum of the levels of their active knights. */
export function defenseOf(state: GameState, playerId: PlayerId): number {
  return crownState(state)
    .knights.filter((k) => k.owner === playerId && k.active)
    .reduce((n, k) => n + k.level, 0);
}

/** §6: cities the barbarians may sack (a metropolis is immune). */
export function downgradeCandidates(state: GameState, player: Player): VertexId[] {
  return player.cities.filter((v) => metropolisAt(state, v) === null);
}

/**
 * §6 (docs/rules.md §16.6): a city becomes a settlement again; its wall is
 * lost. The city piece returns to supply and a settlement piece comes out. A
 * player with no settlement piece left loses the city outright: it is
 * removed from the board and the vertex is free again (an opponent's road
 * it was cutting may reconnect, so Longest Road is re-evaluated).
 */
export function downgradeCity(state: GameState, player: Player, vertex: VertexId): void {
  const idx = player.cities.indexOf(vertex);
  if (idx < 0) throw new RuleError("NOT_A_CITY", `no city of yours at ${vertex}`);
  player.cities.splice(idx, 1);
  player.pieces.cities += 1;
  const removed = player.pieces.settlements <= 0;
  if (!removed) {
    player.settlements.push(vertex);
    player.pieces.settlements -= 1;
  }
  const walls = crownPlayer(state, player.id).walls;
  const w = walls.indexOf(vertex);
  if (w >= 0) walls.splice(w, 1);
  emit(state, { kind: "cityDowngraded", playerId: player.id, vertex, removed });
  if (removed) updateLongestRoad(state);
}

/** The track a player is furthest along (ties: trade, then politics, then science). */
export function bestTrack(state: GameState, playerId: PlayerId): Track {
  const tracks = crownPlayer(state, playerId).tracks;
  let best: Track = "trade";
  for (const t of TRACKS) if (tracks[t] > tracks[best]) best = t;
  return best;
}

/** §16.6: the progress decks a tied defender may draw from (those with cards left). */
export function drawableTracks(state: GameState): Track[] {
  const decks = crownState(state).decks;
  return TRACKS.filter((t) => decks[t].length > 0);
}

/**
 * §16.6 calm seas: the opening rounds in which a fleet face moves the fleet
 * only on a red 1–3. Returns the scenario's round count while the current
 * turn is inside them, else 0. Round n spans turns (n-1)·players to n·players−1.
 */
export function calmRounds(state: GameState): number {
  const rounds = state.scenario?.fleetGrace ?? 0;
  return rounds > 0 && state.turn < rounds * state.players.length ? rounds : 0;
}

/** §16.6: a fleet face on the event die, with the red die it came with. */
export function fleetFace(state: GameState, red: number): void {
  const rounds = calmRounds(state);
  if (rounds > 0 && red > 3) emit(state, { kind: "fleetBecalmed", red, rounds });
  else advanceFleet(state);
}

/** §6: one step along the track; the seventh triggers the attack. */
export function advanceFleet(state: GameState): void {
  const crown = crownState(state);
  crown.fleet += 1;
  emit(state, { kind: "fleetAdvanced", position: crown.fleet });
  if (crown.fleet >= FLEET_STEPS) attack(state);
}

function attack(state: GameState): void {
  const crown = crownState(state);
  const strength = fleetStrength(state);
  const defenses = new Map<PlayerId, number>();
  for (const p of state.players) defenses.set(p.id, defenseOf(state, p.id));
  const defense = [...defenses.values()].reduce((n, d) => n + d, 0);
  const result = defense >= strength ? "defended" : "raided";
  const order = seatOrder(state);
  let defenders: PlayerId[] = [];
  let losers: PlayerId[] = [];
  if (result === "defended") {
    const max = Math.max(...defenses.values());
    if (max > 0) defenders = order.filter((p) => defenses.get(p.id) === max).map((p) => p.id);
  } else {
    const holders = order.filter((p) => downgradeCandidates(state, p).length > 0);
    if (holders.length > 0) {
      const min = Math.min(...holders.map((p) => defenses.get(p.id) ?? 0));
      losers = holders.filter((p) => defenses.get(p.id) === min).map((p) => p.id);
    }
  }
  const idle = crown.knights.filter((k) => !k.active).reduce((n, k) => n + k.level, 0);
  emit(state, { kind: "fleetAttacked", strength, defense, idle, result, defenders, losers });

  const pendingChoices: PlayerId[] = [];
  if (result === "defended") {
    if (defenders.length === 1) {
      const id = defenders[0] as PlayerId;
      if (crown.defenderSupply > 0) {
        crown.defenderSupply -= 1;
        crownPlayer(state, id).defenderChips += 1;
        emit(state, { kind: "defenderAwarded", playerId: id, chip: true });
      }
    } else {
      for (const id of defenders) emit(state, { kind: "defenderAwarded", playerId: id, chip: false });
      // §16.6: each tied defender chooses a deck, in seat order (asked below, once the fleet has gone home).
      if (drawableTracks(state).length > 0) pendingChoices.push(...defenders);
    }
  } else {
    for (const id of losers) {
      const player = getPlayer(state, id);
      const candidates = downgradeCandidates(state, player);
      if (candidates.length === 1) downgradeCity(state, player, candidates[0] as VertexId);
      else pendingChoices.push(id);
    }
  }

  for (const k of crown.knights) k.active = false;
  emit(state, { kind: "knightsDeactivated" });
  crown.fleet = 0;
  crown.attacks += 1;

  const [first, ...rest] = pendingChoices;
  if (first !== undefined) parkPrompt(state, { kind: result === "defended" ? "defenderDraw" : "downgradeCity", playerId: first, pending: rest });
  else if (result === "defended") enforceProgressLimit(state);
}

/** §16.6: a tied defender draws from the deck of their choice; the next one is asked while cards remain. */
export function applyChooseProgressTrack(state: GameState, action: ChooseProgressTrackAction): void {
  const prompt = requirePrompted(state, "defenderDraw", action.playerId);
  if (!drawableTracks(state).includes(action.track)) throw new RuleError("INVALID_CHOICE", `the ${action.track} deck is empty`);
  drawProgress(state, action.playerId, action.track);
  const [next, ...rest] = drawableTracks(state).length > 0 ? prompt.pending : [];
  finishPrompt(state, next !== undefined ? { kind: "defenderDraw", playerId: next, pending: rest } : null);
  // §16.1: over the limit, the drawer discards at once (the next defender is asked after that).
  enforceProgressLimit(state);
}

export function applyChooseDowngrade(state: GameState, action: ChooseDowngradeAction): void {
  const prompt = requirePrompted(state, "downgradeCity", action.playerId);
  const player = getPlayer(state, action.playerId);
  if (!player.cities.includes(action.vertex)) throw new RuleError("NOT_A_CITY", `no city of yours at ${action.vertex}`);
  if (!downgradeCandidates(state, player).includes(action.vertex)) throw new RuleError("INVALID_CHOICE", "a metropolis cannot be sacked");
  downgradeCity(state, player, action.vertex);
  const [next, ...rest] = prompt.pending;
  finishPrompt(state, next !== undefined ? { kind: "downgradeCity", playerId: next, pending: rest } : null);
}

export function fleetPromptActions(state: GameState, prompt: ModulePrompt, playerId: PlayerId, out: Action[]): void {
  if (prompt.playerId !== playerId) return;
  if (prompt.kind === "defenderDraw") {
    for (const track of drawableTracks(state)) out.push({ type: "CHOOSE_PROGRESS_TRACK", playerId, track });
    return;
  }
  if (prompt.kind !== "downgradeCity") return;
  for (const vertex of downgradeCandidates(state, getPlayer(state, playerId))) out.push({ type: "CHOOSE_DOWNGRADE", playerId, vertex });
}
