"use client";

/**
 * A siege in progress (docs/phase16.md §7, docs/rules.md §18.6): both sides'
 * strength as bars, the last round's dice paired highest against highest,
 * and, for the attacker, Roll the dice or Lift the siege: every round is
 * rolled by hand and the dice tumble before they land (§18.6). A duel
 * between two equal knights (§18.11) gets the same dice in a smaller panel. Everyone at the table
 * sees it while the battle is on screen; only the attacker gets buttons.
 * When a settlement falls its captor chooses here between taking it and
 * razing it (§18.7).
 */

import { useEffect, useState } from "react";
import { siegeStrengths, viewToState, type Action, type PlayerColor, type PlayerId, type VertexId } from "@katan/engine";
import { siegeOdds } from "@katan/bots";
import type { RedactedState } from "@/driver/types";
import { roundPairs, type Battle } from "@/game/battle";
import { KNIGHT_LEVEL_LABEL, playerName } from "@/game/labels";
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

/** How long the dice tumble before they land. */
export const TUMBLE_MS = 1100;

/**
 * True for `TUMBLE_MS` after `key` changes to a new roll. A roll already there on the first render has landed (a siege
 * seen after a reload), unless `fresh` says the panel only ever appears with a roll just made (a duel).
 */
function useTumble(key: string | null, animate: boolean, fresh = false): boolean {
  const [state, setState] = useState<{ key: string | null; rolling: boolean }>({ key, rolling: fresh && animate && key !== null });
  if (state.key !== key) setState({ key, rolling: animate && key !== null });
  useEffect(() => {
    if (!state.rolling) return;
    const t = setTimeout(() => setState((s) => ({ ...s, rolling: false })), TUMBLE_MS);
    return () => clearTimeout(t);
  }, [state.rolling, state.key]);
  return state.rolling && state.key === key;
}

/** A face that changes every beat while the dice are in the air (decoration only: the result comes from the server). */
function useSpinFace(rolling: boolean): number {
  const [face, setFace] = useState(1);
  useEffect(() => {
    if (!rolling) return;
    const t = setInterval(() => setFace((f) => ((f + 1 + Math.floor(Math.random() * 5)) % 6) + 1), 90);
    return () => clearInterval(t);
  }, [rolling]);
  return face;
}

function Die({ value, color, lost, rolling = false }: { value: number; color: PlayerColor; lost: boolean; rolling?: boolean }) {
  const face = useSpinFace(rolling);
  const out = lost && !rolling;
  return (
    <span
      className={`inline-flex h-8 w-8 items-center justify-center rounded text-base font-bold tabular-nums ${rolling ? "siege-die-rolling" : "siege-die-landed"}`}
      data-rolling={rolling ? "true" : "false"}
      style={{ background: PLAYER_FILL[color], color: PLAYER_TEXT[color], opacity: out ? 0.38 : 1, border: "1px solid rgba(0,0,0,.5)", textDecoration: out ? "line-through" : "none" }}
    >
      {rolling ? face : value}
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

export function SiegePanel({ view, me, battle, legal, animate = true, onDispatch }: { view: RedactedState; me: string; battle: Battle; legal: Action[]; animate?: boolean; onDispatch: (a: Action) => void }) {
  const rolling = useTumble(battle.last ? `${battle.id}:${battle.last.round}` : null, animate);
  // While the dice are in the air the bars still show what each side took into the round.
  const attackShown = battle.attack + (rolling && battle.last ? battle.last.attackLosses : 0);
  const defenceShown = battle.defence + (rolling && battle.last ? battle.last.defenceLosses : 0);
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
        <Bar label={`Attack${battle.card === "mercenaries" ? " (mercenaries)" : battle.card === "sappers" ? " (sappers)" : ""}`} left={attackShown} start={battle.attackStart} color={colorOf(battle.attacker)} testId="siege-attack" />
        <Bar label="Defence" left={defenceShown} start={battle.defenceStart} color={colorOf(battle.defender)} testId="siege-defence" />
      </div>
      {battle.last && (
        <div className="mt-2 flex flex-wrap items-center gap-3" data-testid="siege-dice" data-rolling={rolling ? "true" : "false"} aria-label={`Round ${battle.last.round}: attack rolled ${battle.last.attackDice.join(", ")}, defence rolled ${battle.last.defenceDice.join(", ")}`}>
          <span className="text-xs text-ink-soft">Round {battle.last.round}</span>
          {pairs.map((p, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              <Die value={p.attack} color={colorOf(battle.attacker)} lost={p.winner === "defence"} rolling={rolling} />
              <span className="text-xs text-ink-soft">vs</span>
              <Die value={p.defence} color={colorOf(battle.defender)} lost={p.winner === "attack"} rolling={rolling} />
            </span>
          ))}
          {spare.map((v, i) => (
            <span key={`spare-${i}`} className="opacity-60">
              <Die value={v} color={colorOf(battle.attacker)} lost={false} rolling={rolling} />
            </span>
          ))}
          <span className="text-xs" style={{ visibility: rolling ? "hidden" : "visible" }}>
            {battle.last.attackLosses > 0 && `attack −${battle.last.attackLosses}`}
            {battle.last.attackLosses > 0 && battle.last.defenceLosses > 0 && " · "}
            {battle.last.defenceLosses > 0 && `defence −${battle.last.defenceLosses}`}
          </span>
        </div>
      )}
      {battle.result !== null && !rolling && (
        <p className="mt-2 text-sm font-semibold" data-testid="siege-result">
          {RESULT_TEXT[battle.result]}
        </p>
      )}
      {battle.result === null && !rolling && press && retreat && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto text-xs text-ink-soft">
            {battle.last === null ? "Your knights are in place. " : ""}About {Math.round(siegeOdds(battle.attack, battle.defence) * 100)}% to break them if you fight to the end.
          </span>
          <Button size="sm" onClick={() => onDispatch(retreat)} data-testid="siege-retreat">
            {battle.last === null ? "Call it off" : "Lift the siege"}
          </Button>
          <Button size="sm" variant="primary" onClick={() => onDispatch(press)} data-testid="siege-press">
            {battle.last === null ? "Roll the dice" : "Roll again"}
          </Button>
        </div>
      )}
      {battle.result === null && !press && !rolling && <p className="mt-2 text-xs text-ink-soft">{battle.attacker === me ? "Rolling…" : `Waiting for ${playerName(view, battle.attacker)} to roll${battle.last === null ? "" : " again or withdraw"}.`}</p>}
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

/** A duel between two equal knights (docs/rules.md §18.11): asked for (`pending`) or just fought (`result`). */
export interface DuelShown {
  readonly attacker: PlayerId;
  readonly defender: PlayerId;
  readonly level: number;
  readonly from: VertexId;
  readonly to: VertexId;
  /** Set once the dice have been rolled; `seq` tells one duel's roll from the next. */
  readonly result: { readonly attackDie: number; readonly defenceDie: number; readonly won: boolean; readonly seq: number } | null;
}

export function DuelPanel({ view, me, duel, animate = true, onRoll, onCancel }: { view: RedactedState; me: string; duel: DuelShown; animate?: boolean; onRoll?: (() => void) | undefined; onCancel?: (() => void) | undefined }) {
  const colorOf = (id: string): PlayerColor => view.players.find((p) => p.id === id)?.color ?? "white";
  const rolling = useTumble(duel.result ? `duel:${duel.result.seq}` : null, animate, true);
  const level = (KNIGHT_LEVEL_LABEL[duel.level as 1 | 2 | 3 | 4] ?? "").toLowerCase();
  const title = `${duel.attacker === me ? "Your" : `${playerName(view, duel.attacker)}'s`} ${level} knight challenges ${duel.defender === me ? "yours" : `${playerName(view, duel.defender)}'s`}`;
  return (
    <Sheet title={title} testId="duel-panel" side>
      {duel.result === null ? (
        <>
          <p className="text-xs text-ink-soft">Equal knights fight a duel: one die each, the higher wins and a tie goes to the defender. Win and their knight is driven off; lose and yours stays where it is. Either way your knight has acted.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {onCancel && (
              <Button size="sm" onClick={onCancel} data-testid="duel-cancel">
                Not now
              </Button>
            )}
            {onRoll && (
              <Button size="sm" variant="primary" onClick={onRoll} data-testid="duel-roll">
                Roll the dice
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2" data-testid="duel-dice" data-rolling={rolling ? "true" : "false"} aria-label={`The challenger rolled ${duel.result.attackDie}, the defender ${duel.result.defenceDie}`}>
            <Die value={duel.result.attackDie} color={colorOf(duel.attacker)} lost={!duel.result.won} rolling={rolling} />
            <span className="text-xs text-ink-soft">vs</span>
            <Die value={duel.result.defenceDie} color={colorOf(duel.defender)} lost={duel.result.won} rolling={rolling} />
          </div>
          {!rolling && (
            <p className="mt-2 text-sm font-semibold" data-testid="duel-result">
              {duel.result.won ? "The challenger wins: the knight is driven off." : duel.result.attackDie === duel.result.defenceDie ? "A tie: the defender holds." : "The defender holds."}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
