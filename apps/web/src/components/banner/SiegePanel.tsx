"use client";

/**
 * A siege in progress (docs/phase16.md §7, docs/rules.md §18.6): both sides'
 * strength as bars, the last round's dice paired highest against highest,
 * and, for the attacker, Press on or Lift the siege. Everyone at the table
 * sees it while the battle is on screen; only the attacker gets buttons.
 * When a settlement falls its captor chooses here between taking it and
 * razing it (§18.7).
 */

import { siegeStrengths, viewToState, type Action, type PlayerColor } from "@katan/engine";
import { siegeOdds } from "@katan/bots";
import type { RedactedState } from "@/driver/types";
import { roundPairs, type Battle } from "@/game/battle";
import { playerName } from "@/game/labels";
import { PLAYER_FILL, PLAYER_TEXT } from "@/game/theme";
import { Button } from "../ui";
import { Sheet } from "../crown/Sheet";
import { buildingOf } from "./WarSheet";

function Bar({ label, left, start, color, testId }: { label: string; left: number; start: number; color: PlayerColor; testId: string }) {
  const cells = Math.max(start, left, 1);
  return (
    <div className="flex items-center gap-2" data-testid={testId} data-strength={left}>
      <span className="w-28 shrink-0 truncate text-xs">{label}</span>
      <span className="flex flex-1 gap-0.5" aria-hidden>
        {Array.from({ length: cells }, (_, i) => (
          <span key={i} className="h-3 flex-1 rounded-sm" style={{ background: i < left ? PLAYER_FILL[color] : "rgba(255,255,255,0.14)", border: "1px solid rgba(0,0,0,.4)", maxWidth: "1.6rem" }} />
        ))}
      </span>
      <span className="w-5 text-right text-sm font-semibold tabular-nums">{left}</span>
    </div>
  );
}

function Die({ value, color, lost }: { value: number; color: PlayerColor; lost: boolean }) {
  return (
    <span
      className="inline-flex h-7 w-7 items-center justify-center rounded text-sm font-bold tabular-nums"
      style={{ background: PLAYER_FILL[color], color: PLAYER_TEXT[color], opacity: lost ? 0.38 : 1, border: "1px solid rgba(0,0,0,.5)", textDecoration: lost ? "line-through" : "none" }}
    >
      {value}
    </span>
  );
}

const RESULT_TEXT: Record<NonNullable<Battle["result"]>, string> = { fell: "The defence is broken.", repelled: "The attack is spent: the defenders hold.", retreated: "The siege is lifted." };

/** The battle to show for a siege prompt seen without its events (a reload mid-siege). */
export function battleFromPrompt(view: RedactedState): Battle | null {
  if (view.phase.kind !== "modulePrompt" || view.phase.prompt.kind !== "siege") return null;
  const prompt = view.phase.prompt;
  const { attack, defence } = siegeStrengths(viewToState(view), prompt);
  return { id: prompt.id, attacker: prompt.playerId, defender: prompt.defender, target: prompt.target, attack, defence, attackStart: attack, defenceStart: defence, card: prompt.mercenaries > 0 ? "mercenaries" : prompt.sappers ? "sappers" : null, last: null, result: null };
}

export function SiegePanel({ view, me, battle, legal, onDispatch }: { view: RedactedState; me: string; battle: Battle; legal: Action[]; onDispatch: (a: Action) => void }) {
  const colorOf = (id: string): PlayerColor => view.players.find((p) => p.id === id)?.color ?? "white";
  const building = buildingOf(view, battle.target);
  const press = legal.find((a) => a.type === "SIEGE_PRESS");
  const retreat = legal.find((a) => a.type === "SIEGE_RETREAT");
  const pairs = battle.last ? roundPairs(battle.last) : [];
  const spare = battle.last ? battle.last.attackDice.slice(pairs.length) : [];
  const title = `${battle.attacker === me ? "You besiege" : `${playerName(view, battle.attacker)} besieges`} ${battle.defender === me ? "your" : `${playerName(view, battle.defender)}'s`} ${building?.kind ?? "building"}`;
  return (
    <Sheet title={title} testId="siege-panel" side>
      <div className="space-y-1.5">
        <Bar label={`Attack${battle.card === "mercenaries" ? " (mercenaries)" : battle.card === "sappers" ? " (sappers)" : ""}`} left={battle.attack} start={battle.attackStart} color={colorOf(battle.attacker)} testId="siege-attack" />
        <Bar label="Defence" left={battle.defence} start={battle.defenceStart} color={colorOf(battle.defender)} testId="siege-defence" />
      </div>
      {battle.last && (
        <div className="mt-2 flex flex-wrap items-center gap-3" data-testid="siege-dice" aria-label={`Round ${battle.last.round}: attack rolled ${battle.last.attackDice.join(", ")}, defence rolled ${battle.last.defenceDice.join(", ")}`}>
          <span className="text-xs text-ink-soft">Round {battle.last.round}</span>
          {pairs.map((p, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              <Die value={p.attack} color={colorOf(battle.attacker)} lost={p.winner === "defence"} />
              <span className="text-xs text-ink-soft">vs</span>
              <Die value={p.defence} color={colorOf(battle.defender)} lost={p.winner === "attack"} />
            </span>
          ))}
          {spare.map((v, i) => (
            <span key={`spare-${i}`} className="opacity-60">
              <Die value={v} color={colorOf(battle.attacker)} lost={false} />
            </span>
          ))}
          <span className="text-xs">
            {battle.last.attackLosses > 0 && `attack −${battle.last.attackLosses}`}
            {battle.last.attackLosses > 0 && battle.last.defenceLosses > 0 && " · "}
            {battle.last.defenceLosses > 0 && `defence −${battle.last.defenceLosses}`}
          </span>
        </div>
      )}
      {battle.result !== null && (
        <p className="mt-2 text-sm font-semibold" data-testid="siege-result">
          {RESULT_TEXT[battle.result]}
        </p>
      )}
      {battle.result === null && press && retreat && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto text-xs text-ink-soft">About {Math.round(siegeOdds(battle.attack, battle.defence) * 100)}% to break them if you fight on.</span>
          <Button size="sm" onClick={() => onDispatch(retreat)} data-testid="siege-retreat">
            Lift the siege
          </Button>
          <Button size="sm" variant="primary" onClick={() => onDispatch(press)} data-testid="siege-press">
            Press on
          </Button>
        </div>
      )}
      {battle.result === null && !press && <p className="mt-2 text-xs text-ink-soft">{battle.attacker === me ? "Rolling…" : `Waiting for ${playerName(view, battle.attacker)} to press on or withdraw.`}</p>}
    </Sheet>
  );
}

/** A settlement has fallen: take it or burn it (docs/rules.md §18.7). */
export function SpoilsDialog({ view, legal, onDispatch }: { view: RedactedState; legal: Action[]; onDispatch: (a: Action) => void }) {
  const prompt = view.phase.kind === "modulePrompt" && view.phase.prompt.kind === "siegeSpoils" ? view.phase.prompt : null;
  const capture = legal.find((a) => a.type === "SIEGE_SPOILS" && a.choice === "capture");
  const raze = legal.find((a) => a.type === "SIEGE_SPOILS" && a.choice === "raze");
  return (
    <Sheet title={`${prompt ? `${playerName(view, prompt.defender)}'s` : "The"} settlement has fallen`} testId="spoils-dialog" side>
      <p className="mb-2 text-xs text-ink-soft">Capture it and it becomes yours, using one of your settlement pieces. Raze it and it is gone; the owner can only bring it back with a Ransom.</p>
      <div className="flex flex-wrap justify-end gap-2">
        {raze && (
          <Button size="sm" onClick={() => onDispatch(raze)} data-testid="spoils-raze">
            Raze it
          </Button>
        )}
        <Button size="sm" variant="primary" disabled={!capture} reason="No settlement piece left" onClick={() => capture && onDispatch(capture)} data-testid="spoils-capture">
          Capture it
        </Button>
      </div>
    </Sheet>
  );
}
