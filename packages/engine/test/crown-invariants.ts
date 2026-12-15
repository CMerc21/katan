/**
 * Invariants for Crown & Castle games (docs/phase11.md §12), with the terms
 * Banner & Blade adds when it is on (docs/rules.md §18): the war cards, the
 * Champions, palisades and battle honours.
 */

import { RESOURCES } from "../src/board";
import { COMMODITIES, COMMODITY_BANK, KNIGHTS_PER_LEVEL, KNIGHT_LEVELS, MAX_PALISADES, MAX_WALLS, PROGRESS_DECKS, PROGRESS_HAND_LIMIT, TRACKS, VP_PROGRESS_CARDS, WAR_DECK } from "../src/modules/types";
import { buildingAt, victoryPoints } from "../src/state";
import { BANK_PER_RESOURCE, type Action, type GameState } from "../src/types";
import { crownOf } from "./crown-helpers";

function assertEq(actual: unknown, expected: unknown, what: string): void {
  if (actual !== expected) throw new Error(`invariant: ${what} expected ${String(expected)} got ${String(actual)}`);
}

/** Cheap invariant checks for Crown & Castle games (docs/phase11.md §12). */
export function checkCrownInvariants(state: GameState, action?: Action): void {
  void action;
  const crown = crownOf(state);

  // Resource conservation (95) and piece supplies.
  let total = 0;
  for (const r of RESOURCES) {
    let n = state.bank[r];
    for (const p of state.players) {
      if (p.hand[r] < 0) throw new Error(`invariant: ${p.id} ${r} negative`);
      n += p.hand[r];
    }
    assertEq(n, BANK_PER_RESOURCE, `total ${r}`);
    total += n;
  }
  assertEq(total, 95, "total resources");
  for (const p of state.players) {
    assertEq(p.roads.length + p.pieces.roads, 15, `${p.id} roads`);
    assertEq(p.settlements.length + p.pieces.settlements, 5, `${p.id} settlements`);
    assertEq(p.cities.length + p.pieces.cities, 4, `${p.id} cities`);
  }
  assertEq(state.devDeck.length, 0, "dev deck");

  // Commodity conservation: bank + hands = 36.
  let commodities = 0;
  for (const c of COMMODITIES) {
    let n = crown.bank[c];
    if (n < 0) throw new Error(`invariant: commodity bank ${c} negative`);
    for (const cp of Object.values(crown.players)) {
      if (cp.commodities[c] < 0) throw new Error(`invariant: ${c} negative`);
      n += cp.commodities[c];
    }
    assertEq(n, COMMODITY_BANK, `total ${c}`);
    commodities += n;
  }
  assertEq(commodities, 3 * COMMODITY_BANK, "total commodities");

  // Progress cards: decks plus hands hold exactly the printed cards; nobody holds more than the limit outside a discard prompt.
  const held = Object.values(crown.players).flatMap((cp) => cp.progress.map((c) => c.card));
  assertEq(held.length + TRACKS.reduce((n, t) => n + crown.decks[t].length, 0), TRACKS.reduce((n, t) => n + PROGRESS_DECKS[t].reduce((m, [, k]) => m + k, 0), 0) + (state.banner ? WAR_DECK.reduce((m, [, k]) => m + k, 0) : 0), "progress cards");
  if (state.phase.kind !== "modulePrompt" || state.phase.prompt.kind !== "discardProgress") {
    for (const cp of Object.values(crown.players)) {
      if (cp.progress.filter((c) => !c.revealed).length > PROGRESS_HAND_LIMIT) throw new Error("invariant: progress hand over the limit");
    }
  }

  // Knights: at most two per level per player, one per vertex, never on a building.
  const seen = new Set<string>();
  for (const p of state.players) {
    for (const level of KNIGHT_LEVELS) {
      if (level === 4 && !state.banner && crown.knights.some((k) => k.level === 4)) throw new Error("invariant: a Champion without Banner & Blade");
      const n = crown.knights.filter((k) => k.owner === p.id && k.level === level).length;
      if (n > KNIGHTS_PER_LEVEL) throw new Error(`invariant: ${p.id} has ${n} level-${level} knights`);
    }
  }
  for (const k of crown.knights) {
    if (seen.has(k.at)) throw new Error(`invariant: two knights at ${k.at}`);
    seen.add(k.at);
    if (buildingAt(state, k.at) !== null) throw new Error(`invariant: knight on a building at ${k.at}`);
  }

  // Walls: at most three, only on own cities. Metropolises: on the holder's cities, holder recorded.
  for (const p of state.players) {
    const cp = crown.players[p.id]!;
    if (cp.walls.length > MAX_WALLS) throw new Error(`invariant: ${p.id} has ${cp.walls.length} walls`);
    for (const v of cp.walls) if (!p.cities.includes(v)) throw new Error(`invariant: wall off a city at ${v}`);
    assertEq(new Set(cp.walls).size, cp.walls.length, `${p.id} distinct walls`);
    for (const t of TRACKS) {
      const v = cp.metropolises[t];
      if (v === null) continue;
      if (!p.cities.includes(v)) throw new Error(`invariant: ${t} metropolis of ${p.id} at ${v} is not a city`);
      assertEq(crown.metropolis[t], p.id, `${t} metropolis holder`);
      if (cp.tracks[t] < 4) throw new Error(`invariant: ${p.id} holds the ${t} metropolis below level 4`);
    }
    for (const t of TRACKS) if (cp.tracks[t] < 0 || cp.tracks[t] > 5) throw new Error(`invariant: ${p.id} ${t} level ${cp.tracks[t]}`);
  }
  for (const t of TRACKS) {
    const holder = crown.metropolis[t];
    if (holder !== null && crown.players[holder]!.metropolises[t] === null) throw new Error(`invariant: ${t} metropolis holder without a city`);
  }
  if (crown.fleet < 0 || crown.fleet > 6) throw new Error(`invariant: fleet at ${crown.fleet}`);
  if (crown.defenderSupply + state.players.reduce((n, p) => n + crown.players[p.id]!.defenderChips, 0) !== 6) throw new Error("invariant: defender chips");
  assertEq(state.largestArmy.playerId, null, "largest army");

  // Victory points match an independent recount.
  for (const p of state.players) {
    const cp = crown.players[p.id]!;
    let expected = p.settlements.length + 2 * p.cities.length;
    if (state.longestRoad.playerId === p.id) expected += 2;
    expected += 2 * TRACKS.filter((t) => cp.metropolises[t] !== null).length;
    expected += cp.defenderChips;
    expected += cp.progress.filter((c) => c.revealed && VP_PROGRESS_CARDS.includes(c.card)).length;
    if (crown.merchant?.playerId === p.id) expected += 1;
    expected += state.banner?.honours[p.id] ?? 0;
    const vp = victoryPoints(state, p);
    assertEq(vp.total, expected, `${p.id} victory points`);
    assertEq(vp.hiddenVP, 0, `${p.id} hidden points`);
  }

  // Banner & Blade: palisades sit on their owner's roads, three at most, one per edge; honours never go negative.
  if (state.banner) {
    const edges = new Set<string>();
    for (const pal of state.banner.palisades) {
      if (edges.has(pal.edge)) throw new Error(`invariant: two palisades on ${pal.edge}`);
      edges.add(pal.edge);
      const owner = state.players.find((p) => p.id === pal.owner);
      if (!owner || !owner.roads.includes(pal.edge)) throw new Error(`invariant: palisade off its owner's road at ${pal.edge}`);
    }
    for (const p of state.players) {
      if (state.banner.palisades.filter((x) => x.owner === p.id).length > MAX_PALISADES) throw new Error(`invariant: ${p.id} has too many palisades`);
      if ((state.banner.honours[p.id] ?? 0) < 0) throw new Error("invariant: negative honours");
      if (state.phase.kind !== "setup" && p.settlements.length + p.cities.length < 1) throw new Error(`invariant: ${p.id} was wiped out`);
    }
  }

  if (state.phase.kind === "ended" && state.winner === null) throw new Error("invariant: ended without winner");
}

