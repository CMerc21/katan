/**
 * The siege on screen (docs/phase16.md §7): a small record folded from the
 * event stream so the siege panel can show both sides' strength and the
 * last round's dice to everyone at the table, not only the attacker. Pure.
 */

import type { GameEvent, PlayerId, VertexId } from "@katan/engine";

export interface BattleRound {
  readonly round: number;
  /** Highest first, as they are compared (docs/rules.md §18.6). */
  readonly attackDice: readonly number[];
  readonly defenceDice: readonly number[];
  readonly attackLosses: number;
  readonly defenceLosses: number;
}

export interface Battle {
  readonly id: number;
  readonly attacker: PlayerId;
  readonly defender: PlayerId;
  readonly target: VertexId;
  /** What each side has left. */
  readonly attack: number;
  readonly defence: number;
  /** What each side started with. */
  readonly attackStart: number;
  readonly defenceStart: number;
  readonly card: "mercenaries" | "sappers" | null;
  readonly last: BattleRound | null;
  readonly result: "fell" | "repelled" | "retreated" | null;
}

const desc = (dice: readonly number[]): number[] => [...dice].sort((a, b) => b - a);

/** The battle after `event`; null when there is none to show. A new turn clears a finished one. */
export function battleReduce(battle: Battle | null, event: GameEvent): Battle | null {
  switch (event.kind) {
    case "siegeDeclared":
      return { id: event.id, attacker: event.playerId, defender: event.defender, target: event.target, attack: event.attack, defence: event.defence, attackStart: event.attack, defenceStart: event.defence, card: event.card, last: null, result: null };
    case "siegeRound": {
      const last: BattleRound = { round: event.round, attackDice: desc(event.attackDice), defenceDice: desc(event.defenceDice), attackLosses: event.attackLosses, defenceLosses: event.defenceLosses };
      // A round seen without its declaration (a reload mid-siege): start from what it tells us.
      const base: Battle =
        battle && battle.id === event.id
          ? battle
          : { id: event.id, attacker: event.playerId, defender: event.defender, target: event.target, attack: event.attack + event.attackLosses, defence: event.defence + event.defenceLosses, attackStart: event.attack + event.attackLosses, defenceStart: event.defence + event.defenceLosses, card: null, last: null, result: null };
      return { ...base, attack: event.attack, defence: event.defence, last };
    }
    case "siegeEnded":
      return battle && battle.id === event.id ? { ...battle, result: event.result } : battle;
    case "turnStarted":
    case "diceRolled":
      return battle && battle.result !== null ? null : battle;
    default:
      return battle;
  }
}

/** Which dice of a round lost their comparison: pairs are highest against highest, ties go to the defender. */
export function roundPairs(round: BattleRound): { attack: number; defence: number; winner: "attack" | "defence" }[] {
  const n = Math.min(round.attackDice.length, round.defenceDice.length);
  const out: { attack: number; defence: number; winner: "attack" | "defence" }[] = [];
  for (let i = 0; i < n; i++) {
    const attack = round.attackDice[i]!;
    const defence = round.defenceDice[i]!;
    out.push({ attack, defence, winner: attack > defence ? "attack" : "defence" });
  }
  return out;
}
