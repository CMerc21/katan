"use client";

/**
 * The round buttons bottom right (docs/phase12.md §5): Cards (small), Trade
 * and End turn, each with a gold ring when enabled. During the roll phase
 * the End turn slot becomes the Roll button: half again as large, solid
 * gold, with two dice on it. Once rolled, End turn takes the same large
 * slot (docs/phase17.md §9) and blinks: slowly when nothing is left to build
 * or a while into the turn, faster as the turn timer runs down. While the
 * animation queue drains the slot becomes Skip.
 */

import type { ReactNode } from "react";

import { HUD_COPY } from "./hudCopy";
import { Icon, type IconName } from "./icons";
import { useTipHandlers } from "./HelpTip";

export interface RoundAction {
  readonly enabled: boolean;
  readonly reason?: string | null | undefined;
  readonly onClick: () => void;
}

/**
 * Two dice mid-tumble for the Roll button: the one thing on screen that has
 * to say "this is how your turn starts" without being read (docs/phase17.md
 * §7). One is red under Crown & Castle, as on the table.
 */
function RollDice({ red }: { red: boolean }) {
  const die = (fill: string, pip: string, pips: readonly (readonly [number, number])[]) => (
    <>
      <rect x={-21} y={-21} width={42} height={42} rx={9} fill="rgba(0,0,0,0.28)" transform="translate(2.5 3.5)" />
      <rect x={-21} y={-21} width={42} height={42} rx={9} fill={fill} stroke="#2a1c0c" strokeWidth={2.5} />
      {pips.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={4.2} fill={pip} />
      ))}
    </>
  );
  return (
    <svg viewBox="0 0 100 100" className="hud-roll-dice" aria-hidden>
      <g transform="translate(35 60) rotate(-14)">
        {die(red ? "#b3261a" : "#f6efdd", red ? "#f6efdd" : "#2a1c0c", [
          [-10, -10],
          [10, -10],
          [0, 0],
          [-10, 10],
          [10, 10],
        ])}
      </g>
      <g transform="translate(66 38) rotate(16)">
        {die("#f6efdd", "#2a1c0c", [
          [-10, -10],
          [0, 0],
          [10, 10],
        ])}
      </g>
    </svg>
  );
}

function Round({ icon, label, help, action, testId, size = "large", pulse = false, urgency = 0, count, pressed, art }: { icon: IconName; label: string; help: string; action: RoundAction; testId: string; size?: "large" | "small" | "hero"; pulse?: boolean; urgency?: number; count?: number | undefined; pressed?: boolean | undefined; art?: ReactNode }) {
  const tip = useTipHandlers(
    <>
      <b>{label}</b>
      <div>{help}</div>
      {!action.enabled && action.reason && <div className="hud-dim">{action.reason}</div>}
    </>,
  );
  return (
    <button
      type="button"
      className="hud-round"
      data-size={size}
      data-enabled={action.enabled ? "true" : "false"}
      data-pulse={pulse && action.enabled ? "true" : undefined}
      data-urgency={urgency > 0 && action.enabled ? String(urgency) : undefined}
      data-count={count !== undefined && count > 0 ? String(count) : undefined}
      disabled={!action.enabled}
      aria-disabled={!action.enabled ? true : undefined}
      aria-pressed={pressed}
      aria-label={label}
      title={!action.enabled && action.reason ? action.reason : help}
      data-testid={testId}
      onClick={action.onClick}
      {...tip}
    >
      {art ?? <Icon name={icon} />}
      <span className="hud-round-label" aria-hidden>
        {label}
      </span>
    </button>
  );
}

export interface ActionButtonsProps {
  /** The roll phase for me: the primary slot rolls. */
  roll: RoundAction | null;
  /** §5.6: take back the last paid build; shown only while it is legal. */
  undo: RoundAction | null;
  endTurn: RoundAction;
  /** How hard End turn blinks, 0 (still) to 3 (fast); see `endTurnUrgency` in model.ts. */
  endTurnUrgency: number;
  trade: RoundAction;
  cards: RoundAction;
  cardCount: number;
  cardsOpen: boolean;
  /** The special build phase's "done" (docs/rules.md §13). */
  specialBuildDone: RoundAction | null;
  draining: boolean;
  onSkip: () => void;
  /** Crown & Castle rolls a red die: the Roll button shows one. */
  redDie?: boolean;
}

export function ActionButtons(props: ActionButtonsProps) {
  const { roll, undo, endTurn, endTurnUrgency, trade, cards, cardCount, cardsOpen, specialBuildDone, draining, onSkip, redDie = false } = props;
  if (draining) {
    return (
      <div className="hud-actions" aria-label="Actions">
        <Round icon="history" label="Skip" help={HUD_COPY.actions.skip.help} action={{ enabled: true, onClick: onSkip }} testId="skip" />
      </div>
    );
  }
  return (
    <div className="hud-actions" aria-label="Actions">
      {undo && <Round icon="undo" label={HUD_COPY.actions.undo.label} help={HUD_COPY.actions.undo.help} action={undo} testId="undo-build" size="small" />}
      <Round icon="cards" label={HUD_COPY.actions.cards.label} help={HUD_COPY.actions.cards.help} action={cards} testId="cards" size="small" count={cardCount} pressed={cardsOpen} />
      <Round icon="trade" label={HUD_COPY.actions.trade.label} help={HUD_COPY.actions.trade.help} action={trade} testId="trade" />
      {roll ? (
        <Round key="roll" icon="dice" label={HUD_COPY.actions.roll.label} help={HUD_COPY.actions.roll.help} action={roll} testId="roll" size="hero" art={<RollDice red={redDie} />} pulse />
      ) : specialBuildDone ? (
        <Round key="special-build-done" icon="hourglass" label="Done" help="Finish your special build." action={specialBuildDone} testId="special-build-done" pulse />
      ) : (
        <Round key="end-turn" icon="hourglass" label={HUD_COPY.actions.endTurn.label} help={HUD_COPY.actions.endTurn.help} action={endTurn} testId="end-turn" size={endTurn.enabled ? "hero" : "large"} urgency={endTurnUrgency} />
      )}
    </div>
  );
}
