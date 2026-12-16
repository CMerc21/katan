/**
 * Banner & Blade heuristics (docs/rules.md §18, docs/phase16.md §4). Like
 * the crown rules these read only the redacted view and choose from the
 * legal list:
 *
 * - `siegeOdds`: the exact chance that an attack pressed to the end takes a
 *   defence (the dice of §18.6).
 * - `bannerBeforeBuild`: a Ceasefire or a Ransom when it helps, the best
 *   siege on offer when the odds clear the level's bar, a palisade break,
 *   and a march toward a building worth besieging.
 * - `bannerBuild`: activate knights that stand at an enemy gate, a palisade
 *   from spare wood and clay once knights are about.
 * - `chooseBannerPrompt`: press on or retreat, capture or raze.
 * - `bannerEasy`: the easy bot's coin flips.
 */

import { defenceStrength, siegeBar, viewToState, warOpen, type Action, type GameState, type VertexId } from "@katan/engine";
import { geo, handTotal, myHand, player, publicVP, rawPipCount } from "./eval";
import { best, ofType, pick, type RedactedState, type Rng } from "./types";

type Siege = Extract<Action, { type: "SIEGE" }>;

// ---------------------------------------------------------------------------
// Odds (§18.6)

/** Chance of each (attack losses, defence losses) pair for `a` attack dice against `d` defence dice. */
const ROUND_CACHE = new Map<string, Map<string, number>>();

function roundOutcomes(a: number, d: number): Map<string, number> {
  const key = `${a}:${d}`;
  const cached = ROUND_CACHE.get(key);
  if (cached) return cached;
  const out = new Map<string, number>();
  const total = 6 ** (a + d);
  const dice: number[] = new Array<number>(a + d).fill(1);
  for (let n = 0; n < total; n++) {
    let x = n;
    for (let i = 0; i < a + d; i++) {
      dice[i] = (x % 6) + 1;
      x = Math.floor(x / 6);
    }
    const attack = dice.slice(0, a).sort((p, q) => q - p);
    const defence = dice.slice(a).sort((p, q) => q - p);
    let la = 0;
    let ld = 0;
    for (let i = 0; i < Math.min(a, d); i++) {
      if ((attack[i] as number) > (defence[i] as number)) ld += 1;
      else la += 1;
    }
    const k = `${la}:${ld}`;
    out.set(k, (out.get(k) ?? 0) + 1 / total);
  }
  ROUND_CACHE.set(key, out);
  return out;
}

const ODDS_CACHE = new Map<string, number>();

/** §18.6: the chance that `attack` points, pressed to the end, wear `defence` points down to nothing. */
export function siegeOdds(attack: number, defence: number): number {
  if (defence <= 0) return 1;
  if (attack <= 0) return 0;
  const key = `${attack}:${defence}`;
  const cached = ODDS_CACHE.get(key);
  if (cached !== undefined) return cached;
  let p = 0;
  for (const [k, chance] of roundOutcomes(Math.min(3, attack), Math.min(2, defence))) {
    const [la, ld] = k.split(":").map(Number) as [number, number];
    p += chance * siegeOdds(attack - la, defence - ld);
  }
  ODDS_CACHE.set(key, p);
  return p;
}

// ---------------------------------------------------------------------------
// Reading the view

function knights(view: RedactedState) {
  return view.crown?.knights ?? [];
}

function knightAt(view: RedactedState, vertex: VertexId) {
  return knights(view).find((k) => k.at === vertex) ?? null;
}

function attackOf(view: RedactedState, action: Siege): number {
  return action.knights.reduce((n, v) => n + (knightAt(view, v)?.level ?? 0), 0) + (action.card === "mercenaries" ? 2 : 0);
}

function buildingOwner(view: RedactedState, vertex: VertexId): { owner: string; city: boolean } | null {
  for (const p of view.players) {
    if (p.cities.includes(vertex)) return { owner: p.id, city: true };
    if (p.settlements.includes(vertex)) return { owner: p.id, city: false };
  }
  return null;
}

/** What taking `target` is worth: points swung, the pips it carries, more against the leader. */
function targetValue(view: RedactedState, target: VertexId): number {
  const b = buildingOwner(view, target);
  if (!b) return 0;
  const lead = Math.max(...view.players.filter((p) => p.id !== view.viewer).map((p) => publicVP(p)));
  return (b.city ? 2 : 1) + 1 + rawPipCount(view, target) * 0.08 + (publicVP(player(view, b.owner)) >= lead ? 0.75 : 0);
}

/** The knights the fleet still needs: no siege when the barbarians are close and the bot's share is short. */
function fleetNeedsKnights(view: RedactedState): boolean {
  const crown = view.crown;
  if (!crown) return false;
  const cities = view.players.reduce((n, p) => n + p.cities.length, 0);
  const fair = cities === 0 ? 0 : Math.max(1, Math.ceil(cities / view.players.length));
  const active = knights(view).filter((k) => k.owner === view.viewer && k.active).reduce((n, k) => n + k.level, 0);
  return crown.fleet >= 5 && active <= fair && player(view, view.viewer).cities.length > 0;
}

interface ScoredSiege {
  readonly action: Siege;
  readonly odds: number;
  readonly score: number;
}

function scoreSieges(view: RedactedState, state: GameState, legal: Action[]): ScoredSiege[] {
  return ofType(legal, "SIEGE").map((action) => {
    const odds = siegeOdds(attackOf(view, action), defenceStrength(state, action.target, action.card === "sappers"));
    // A card is worth holding back unless it moves the odds; knights committed are knights the fleet does not meet.
    const cost = (action.card ? 0.15 : 0) + action.knights.length * 0.02;
    return { action, odds, score: odds * targetValue(view, action.target) - cost };
  });
}

// ---------------------------------------------------------------------------
// Decisions

/** The odds a level wants before it declares a siege. */
const SIEGE_BAR = { medium: 0.62, hard: 0.55 } as const;

export function bannerBeforeBuild(view: RedactedState, legal: Action[], rng: Rng, level: "medium" | "hard" = "medium"): Action | null {
  if (!view.banner || !view.crown) return null;
  const state = viewToState(view);

  // A razed settlement comes back for two cards: always worth it.
  const ransom = ofType(legal, "PLAY_PROGRESS").find((a) => a.card === "ransom");
  if (ransom) return ransom;

  // A Ceasefire when an opposing knight stands ready at one of the bot's gates.
  const ceasefire = ofType(legal, "PLAY_PROGRESS").find((a) => a.card === "ceasefire");
  if (ceasefire && threatenedBuildings(view, state).length > 0) return ceasefire;

  if (!warOpen(state)) return null;

  if (!fleetNeedsKnights(view)) {
    const sieges = scoreSieges(view, state, legal).filter((s) => s.odds >= SIEGE_BAR[level]);
    if (sieges.length) return best(rng, sieges, (s) => s.score).action;

    const sappers = ofType(legal, "PLAY_PROGRESS").find((a) => a.card === "sappers");
    if (sappers) return sappers;
    const breaks = ofType(legal, "BREAK_PALISADE");
    if (breaks.length) return best(rng, breaks, (a) => -a.knights.length);

    // March a ready knight to the gate of a building it could take once it is active again.
    const moves = ofType(legal, "KNIGHT_MOVE").filter((a) => gateValue(view, state, a.from, a.to) > gateValue(view, state, a.from, a.from));
    if (moves.length) {
      const move = best(rng, moves, (a) => gateValue(view, state, a.from, a.to));
      if (gateValue(view, state, move.from, move.to) > 0) return move;
    }
  }
  return null;
}

/** Own buildings an opposing active knight stands next to (and could besiege). */
function threatenedBuildings(view: RedactedState, state: GameState): VertexId[] {
  if (!warOpen(state)) return [];
  const g = geo(view);
  const me = player(view, view.viewer);
  const out: VertexId[] = [];
  for (const v of [...me.settlements, ...me.cities]) {
    const near = g.vertexNeighbors[v] ?? [];
    const attackers = knights(view).filter((k) => k.owner !== view.viewer && k.active && near.includes(k.at));
    if (attackers.length === 0) continue;
    const owner = attackers[0]?.owner;
    if (owner !== undefined && siegeBar(state, owner, v) === null) out.push(v);
  }
  return out;
}

/** How good `at` is as a place for the knight from `from` to stand: the best target next to it, weighted by the odds its level gives. */
function gateValue(view: RedactedState, state: GameState, from: VertexId, at: VertexId): number {
  const level = knightAt(view, from)?.level ?? 0;
  let top = 0;
  for (const target of geo(view).vertexNeighbors[at] ?? []) {
    if (siegeBar(state, view.viewer, target) !== null) continue;
    const odds = siegeOdds(level, defenceStrength(state, target));
    if (odds < 0.5) continue;
    top = Math.max(top, odds * targetValue(view, target));
  }
  return top;
}

export function bannerBuild(view: RedactedState, legal: Action[], rng: Rng): Action | null {
  if (!view.banner || !view.crown) return null;
  const state = viewToState(view);
  // A knight at an enemy gate is worth a grain: it can lay siege next turn.
  if (warOpen(state)) {
    const activations = ofType(legal, "ACTIVATE_KNIGHT").filter((a) => gateValue(view, state, a.vertex, a.vertex) > 0);
    if (activations.length) return best(rng, activations, (a) => gateValue(view, state, a.vertex, a.vertex));
  }
  // A palisade from spare cards once opposing knights are on the board: on the road beside the richest own building.
  const palisades = ofType(legal, "BUILD_PALISADE");
  const hand = myHand(view);
  const foes = knights(view).filter((k) => k.owner !== view.viewer).length;
  if (palisades.length && foes > 0 && handTotal(hand) >= 7 && hand.wood >= 2 && hand.clay >= 2) {
    const g = geo(view);
    const me = player(view, view.viewer);
    const mine = new Set<VertexId>([...me.settlements, ...me.cities]);
    const guard = (a: (typeof palisades)[number]): number => {
      let top = 0;
      for (const v of g.edgeVertices[a.edge] ?? []) if (mine.has(v)) top = Math.max(top, 1 + rawPipCount(view, v) * 0.1 + (me.cities.includes(v) ? 1 : 0));
      return top;
    };
    const pickEdge = best(rng, palisades, guard);
    if (guard(pickEdge) > 0) return pickEdge;
  }
  return null;
}

export function chooseBannerPrompt(view: RedactedState, legal: Action[], rng: Rng): Action | null {
  const phase = view.phase;
  if (phase.kind !== "modulePrompt" || !view.banner) return null;
  const prompt = phase.prompt;
  if (prompt.kind === "siegeSpoils") {
    // A captured settlement is a point and its income; raze only when no piece is left.
    return ofType(legal, "SIEGE_SPOILS").find((a) => a.choice === "capture") ?? ofType(legal, "SIEGE_SPOILS")[0] ?? null;
  }
  if (prompt.kind === "siege") {
    const press = ofType(legal, "SIEGE_PRESS")[0];
    const retreat = ofType(legal, "SIEGE_RETREAT")[0];
    if (!press || !retreat) return press ?? retreat ?? null;
    // The bot chose this siege a moment ago: the first roll (§18.6) always follows.
    if (prompt.round === 0) return press;
    const attack = prompt.mercenaries + prompt.knights.reduce((n, v) => n + (knightAt(view, v)?.level ?? 0), 0);
    const near = geo(view).vertexNeighbors[prompt.target] ?? [];
    const defence = prompt.base + prompt.wall + knights(view).filter((k) => k.owner === prompt.defender && k.active && near.includes(k.at)).reduce((n, k) => n + k.level, 0);
    // Once the attack has bled, a retreat hands over an honour anyway: only a poor chance is worth walking away from.
    const bar = prompt.attackLost > 0 ? 0.35 : 0.5;
    void rng;
    return siegeOdds(attack, defence) >= bar ? press : retreat;
  }
  return null;
}

/** The easy bot: goes to war on a whim, with whatever it has. */
export function bannerEasy(view: RedactedState, legal: Action[], rng: Rng): Action | null {
  if (!view.banner) return null;
  const sieges = ofType(legal, "SIEGE");
  if (sieges.length && rng() < 0.5) return pick(rng, sieges);
  const breaks = ofType(legal, "BREAK_PALISADE");
  if (breaks.length && rng() < 0.3) return pick(rng, breaks);
  const palisades = ofType(legal, "BUILD_PALISADE");
  if (palisades.length && rng() < 0.05) return pick(rng, palisades);
  return null;
}
