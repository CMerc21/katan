/**
 * The story of the turn (docs/phase17.md §2, §4, §5), pure and unit tested:
 *
 * - `narrate` folds the event stream into the one line beside the dice that
 *   says what just happened, to the viewer as "you": a roll and everything it
 *   produced as one sentence, every build, trade, steal and card, the bots'
 *   included. It replaces the toasts and pills that told the same story in
 *   six corners of the screen.
 * - `stageMoment` picks the events that take the middle of the screen while
 *   they play: a roll, the barbarians' attack, the Defender and an accepted
 *   trade (`StageMoments.tsx` draws them).
 * - `playableCards` and `nothingToBuild` decide when the Cards badge and the
 *   End turn nudge may ask for attention.
 */

import { COMMODITIES, RESOURCES, describeEvent, hexVerticesOf, isHiddenCount, parseHexId, type Action, type Commodity, type CommodityHand, type EventDie, type GameEvent, type Hand, type HexId, type PlayerColor, type Resource } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import { cardLabel, playerName } from "@/game/labels";
import { HUD_COPY } from "./hudCopy";

type Card = Resource | Commodity;
type Gains = Readonly<Record<string, Readonly<Partial<Record<Card, number>>>>>;

export type Tone = "plain" | "good" | "bad";

export interface Story {
  /** The event the line was last changed by. */
  readonly seq: number;
  readonly text: string;
  readonly tone: Tone;
  /** A roll still collecting what it produced: the roller, the total and the gains so far. */
  readonly roll?: Roll;
}

/** A roll and what has come of it so far: its sentence is rebuilt as the production (and the fleet's step, under Crown & Castle) arrive. */
interface Roll {
  readonly playerId: string;
  readonly total: number;
  readonly gains: Gains;
  /** The barbarian fleet's position, when this roll moved it. */
  readonly fleet?: number;
}

const CARDS: readonly Card[] = [...RESOURCES, ...COMMODITIES];
const COPY = HUD_COPY.story;

function count(n: number, card: Card): string {
  return `${n} ${cardLabel(card).toLowerCase()}`;
}

function list(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

function cardsText(cards: Readonly<Partial<Record<Card, number>>>): string {
  return list(CARDS.filter((c) => (cards[c] ?? 0) > 0).map((c) => count(cards[c] ?? 0, c)));
}

function handText(hand: Hand, goods?: CommodityHand | null): string {
  return cardsText({ ...hand, ...(goods ?? {}) }) || COPY.nothing;
}

function addGains(gains: Gains, add: readonly { playerId: string; card: Card; count: number }[]): Gains {
  const out: Record<string, Partial<Record<Card, number>>> = {};
  for (const [id, cards] of Object.entries(gains)) out[id] = { ...cards };
  for (const g of add) {
    const mine = (out[g.playerId] ??= {});
    mine[g.card] = (mine[g.card] ?? 0) + g.count;
  }
  return out;
}

/** "you get 1 grain, Cy gets 2 ore": the viewer first, then the seats in order. */
function gainsText(gains: Gains, view: RedactedState, me: string): string {
  const order = [me, ...view.players.map((p) => p.id).filter((id) => id !== me)];
  return order
    .filter((id) => gains[id] && cardsText(gains[id]!) !== "")
    .map((id) => (id === me ? COPY.youGet(cardsText(gains[id]!)) : COPY.theyGet(playerName(view, id), cardsText(gains[id]!))))
    .join(", ");
}

/** The line after `event`, or `prev` itself when the event has nothing to say. */
export function narrate(prev: Story | null, event: GameEvent, view: RedactedState, me: string): Story | null {
  const name = (id: string) => playerName(view, id);
  /** As the subject of a sentence. */
  const subj = (id: string) => (id === me ? "You" : name(id));
  /** Anywhere else in one. */
  const obj = (id: string) => (id === me ? "you" : name(id));
  const say = (text: string, tone: Tone = "plain"): Story => ({ seq: event.seq, text, tone });
  const toneFor = (winner: string | null, loser: string | null): Tone => (winner === me ? "good" : loser === me ? "bad" : "plain");
  const rolled = (roll: Roll): Story => {
    const gains = gainsText(roll.gains, view, me);
    const text = `${COPY.rolled(subj(roll.playerId), roll.total)}${gains ? `: ${gains}` : ""}${roll.fleet !== undefined ? COPY.fleetSuffix(roll.fleet) : ""}`;
    return { ...say(text, roll.gains[me] ? "good" : "plain"), roll };
  };

  switch (event.kind) {
    case "turnStarted":
      return say(event.playerId === me ? COPY.yourTurn : COPY.theirTurn(name(event.playerId)));
    case "diceRolled": {
      const total = event.card ? event.card.total : event.dice[0] + event.dice[1];
      return rolled({ playerId: event.playerId, total, gains: {} });
    }
    case "produced":
    case "commoditiesProduced": {
      const add = event.kind === "produced" ? event.gains.map((g) => ({ playerId: g.playerId, card: g.resource as Card, count: g.count })) : event.gains.map((g) => ({ playerId: g.playerId, card: g.commodity as Card, count: g.count }));
      if (add.length === 0) return prev;
      const roll = prev?.roll ?? null;
      const gains = addGains(roll?.gains ?? {}, add);
      const text = gainsText(gains, view, me);
      const tone: Tone = gains[me] ? "good" : "plain";
      if (!roll) return say(text.charAt(0).toUpperCase() + text.slice(1), tone);
      return rolled({ ...roll, gains });
    }
    case "productionBlocked":
    case "turnEnded":
      return prev;
    case "discarded":
      return say(COPY.discarded(subj(event.playerId), event.count), event.playerId === me ? "bad" : "plain");
    case "robberMoved":
      return say(COPY.robberMoved(subj(event.by)));
    case "pirateMoved":
      return say(COPY.pirateMoved(subj(event.by)));
    case "stole":
      return say(event.resource ? COPY.stole(subj(event.to), count(1, event.resource), obj(event.from)) : COPY.stoleHidden(subj(event.to), obj(event.from)), toneFor(event.to, event.from));
    case "built":
      return say(event.piece === "city" ? COPY.upgraded(subj(event.playerId)) : COPY.built(subj(event.playerId), event.piece));
    case "shipBuilt":
      return say(COPY.built(subj(event.playerId), "ship"));
    case "devCardBought":
      return say(COPY.boughtCard(subj(event.playerId)));
    case "progressDrawn":
      return say(COPY.drewProgress(subj(event.playerId)), event.playerId === me ? "good" : "plain");
    case "tradeOffered":
      return say(event.playerId === me ? COPY.youOffer(handText(event.give), handText(event.receive)) : COPY.theyOffer(name(event.playerId), handText(event.give), handText(event.receive)));
    case "tradeAccepted":
      return say(COPY.traded(subj(event.from), obj(event.to), handText(event.give), handText(event.receive)));
    case "maritimeTrade":
      return say(COPY.bankTrade(subj(event.playerId), count(event.count, event.give), count(1, event.receive)));
    case "fleetAdvanced":
      // The fleet steps on the roll that moved it: one sentence, not a second line that hides the roll.
      return prev?.roll ? rolled({ ...prev.roll, fleet: event.position }) : say(COPY.fleetAdvanced(event.position));
    case "fleetAttacked":
      return say(COPY.fleetAttacked(event.strength, event.defense, event.result === "defended"), event.result === "defended" ? (event.defenders.includes(me) ? "good" : "plain") : event.losers.includes(me) ? "bad" : "plain");
    case "defenderAwarded":
      return say(event.chip ? COPY.defender(subj(event.playerId), event.playerId === me) : COPY.defenderCard(subj(event.playerId), event.playerId === me), event.playerId === me ? "good" : "plain");
    case "cityDowngraded":
      return say(COPY.cityLost(subj(event.playerId), event.playerId === me), event.playerId === me ? "bad" : "plain");
    default: {
      const text = describeEvent(event, name);
      return text ? say(text.charAt(0).toUpperCase() + text.slice(1)) : prev;
    }
  }
}

// ---------------------------------------------------------------------------
// Stage moments

export type Moment =
  | { readonly kind: "roll"; readonly seq: number; readonly playerId: string; readonly dice: readonly [number, number]; readonly total: number; readonly red: boolean; readonly event: EventDie | null }
  | {
      readonly kind: "attack";
      readonly seq: number;
      readonly strength: number;
      readonly defense: number;
      readonly result: "defended" | "raided";
      /** Each player's active knight levels, strongest first; players with none are left out. */
      readonly sides: readonly { readonly playerId: string; readonly strength: number }[];
      readonly defenders: readonly string[];
      readonly losers: readonly string[];
    }
  | { readonly kind: "defender"; readonly seq: number; readonly playerId: string; readonly chip: boolean }
  | { readonly kind: "trade"; readonly seq: number; readonly from: string; readonly to: string; readonly give: Hand; readonly receive: Hand };

/** The moment an event plays in the middle of the screen, or null for the events the board and the line tell on their own. */
export function stageMoment(event: GameEvent, view: RedactedState): Moment | null {
  switch (event.kind) {
    case "diceRolled":
      // The event deck draws a card instead of rolling; the dice widget shows it.
      if (event.card) return null;
      return { kind: "roll", seq: event.seq, playerId: event.playerId, dice: event.dice, total: event.dice[0] + event.dice[1], red: event.red !== undefined, event: event.event ?? null };
    case "fleetAttacked": {
      const by = new Map<string, number>();
      for (const k of view.crown?.knights ?? []) if (k.active) by.set(k.owner, (by.get(k.owner) ?? 0) + k.level);
      const order = view.players.map((p) => p.id);
      const sides = [...by].map(([playerId, strength]) => ({ playerId, strength })).sort((a, b) => b.strength - a.strength || order.indexOf(a.playerId) - order.indexOf(b.playerId));
      return { kind: "attack", seq: event.seq, strength: event.strength, defense: event.defense, result: event.result, sides, defenders: event.defenders, losers: event.losers };
    }
    case "defenderAwarded":
      return { kind: "defender", seq: event.seq, playerId: event.playerId, chip: event.chip };
    case "tradeAccepted":
      return { kind: "trade", seq: event.seq, from: event.from, to: event.to, give: event.give, receive: event.receive };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Robber marks

export interface RobberMark {
  readonly playerId: string;
  readonly color: PlayerColor;
  /** Cards in that player's hand: what there is to steal. */
  readonly cards: number;
}

/**
 * Whose buildings stand on a tile the robber could move to (docs/phase17.md
 * §3), in seat order and never the viewer: drawn on every robber target so
 * the choice is made by looking, not by clicking each tile to find out.
 */
export function robberMarks(view: RedactedState, hex: HexId, me: string): RobberMark[] {
  const corners = new Set(hexVerticesOf(parseHexId(hex)));
  return view.players
    .filter((p) => p.id !== me && [...p.settlements, ...p.cities].some((v) => corners.has(v)))
    .map((p) => ({ playerId: p.id, color: p.color, cards: isHiddenCount(p.hand) ? p.hand.count : RESOURCES.reduce((n, r) => n + (p.hand as Hand)[r], 0) }));
}

// ---------------------------------------------------------------------------
// Attention

/** How many different cards a legal action can play right now: the Cards badge shows nothing else. */
export function playableCards(legal: readonly Action[]): number {
  const kinds = new Set<string>();
  for (const a of legal) {
    if (a.type === "PLAY_KNIGHT" || a.type === "PLAY_ROAD_BUILDING" || a.type === "PLAY_INVENTION" || a.type === "PLAY_MONOPOLY") kinds.add(a.type);
    else if (a.type === "PLAY_PROGRESS") kinds.add(`progress:${a.card}`);
  }
  return kinds.size;
}

/** The actions that never count as "something left to do": ending the turn, and trades, which are always on offer. */
const IDLE_ACTIONS: ReadonlySet<Action["type"]> = new Set<Action["type"]>(["END_TURN", "OFFER_TRADE", "MARITIME_TRADE", "CANCEL_TRADE", "REJECT_TRADE", "UNDO_BUILD"]);

/**
 * End turn is the move: the turn can end and nothing can be built, bought,
 * played or moved (a trade is always possible, so it does not count). The
 * button pulses and the status line says so, instead of leaving the player
 * to hunt the board for a target that is not there.
 */
export function nothingToBuild(legal: readonly Action[]): boolean {
  return legal.some((a) => a.type === "END_TURN") && legal.every((a) => IDLE_ACTIONS.has(a.type));
}
