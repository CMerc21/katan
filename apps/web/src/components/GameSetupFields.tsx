"use client";

/**
 * The create-game dials (docs/phase16.md §6): a points-to-win slider and, when
 * the chosen scenario plays Crown & Castle, the Banner & Blade war mode. Shared
 * by the hotseat and create-lobby forms.
 */

import { useState } from "react";
import { MAX_VICTORY_POINTS, MIN_VICTORY_POINTS } from "@katan/engine";
import { TURN_TIMER_CHOICES } from "@katan/bots";
import { Button } from "@/components/ui";
import { choiceKey, choiceScenario, type BoardChoice } from "@/components/BoardPicker";
import { WAR_BLURB, WAR_CHOICES, WAR_LABEL, baseSetup, clampPoints, warAvailable, type GameSetup } from "@/game/setup";

/** The dials for the chosen board; picking another board puts them back on that board's own values. */
export function useGameSetup(board: BoardChoice): [GameSetup, (next: GameSetup) => void] {
  const key = choiceKey(board);
  const [custom, setCustom] = useState<{ key: string; setup: GameSetup } | null>(null);
  const setup = custom && custom.key === key ? custom.setup : baseSetup(choiceScenario(board));
  return [setup, (next) => setCustom({ key, setup: next })];
}

export function GameSetupFields({ board, value, onChange }: { board: BoardChoice; value: GameSetup; onChange: (next: GameSetup) => void }) {
  const scenario = choiceScenario(board);
  const base = baseSetup(scenario);
  const war = warAvailable(scenario);
  return (
    <div className="space-y-3" data-testid="game-setup">
      <div>
        <label htmlFor="setup-points" className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium">Points to win</span>
          <span>
            <output htmlFor="setup-points" className="font-display text-lg font-semibold tabular-nums" data-testid="setup-points-value">
              {value.victoryPoints}
            </output>
            {value.victoryPoints !== base.victoryPoints && (
              <button type="button" className="ml-2 text-xs underline" onClick={() => onChange({ ...value, victoryPoints: base.victoryPoints })}>
                back to {base.victoryPoints}
              </button>
            )}
          </span>
        </label>
        <input
          id="setup-points"
          data-testid="setup-points"
          type="range"
          className="mt-1 w-full accent-wax"
          min={MIN_VICTORY_POINTS}
          max={MAX_VICTORY_POINTS}
          step={1}
          value={value.victoryPoints}
          onChange={(e) => onChange({ ...value, victoryPoints: clampPoints(Number(e.target.value)) })}
        />
        <div className="flex justify-between text-xs text-ink-soft" aria-hidden>
          <span>{MIN_VICTORY_POINTS}</span>
          <span>{MAX_VICTORY_POINTS}</span>
        </div>
      </div>
      {war && (
        <div>
          <div className="text-sm font-medium" id="setup-war-label">
            War between players (Banner &amp; Blade)
          </div>
          <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="setup-war-label">
            {WAR_CHOICES.map((w) => (
              <Button key={w} size="sm" role="radio" aria-checked={value.war === w} variant={value.war === w ? "primary" : "secondary"} onClick={() => onChange({ ...value, war: w })} data-testid={`setup-war-${w}`}>
                {WAR_LABEL[w]}
              </Button>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-soft" data-testid="setup-war-blurb">
            {WAR_BLURB[value.war]}
          </p>
        </div>
      )}
      {war && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={value.calmSeas} onChange={(e) => onChange({ ...value, calmSeas: e.target.checked })} data-testid="setup-calm-seas" />
          <span>
            <span className="font-medium">Calm seas</span>
            <span className="block text-xs text-ink-soft">In the first three rounds the barbarian fleet sails only on a red 1–3, so it rarely lands before anyone has a knight.</span>
          </span>
        </label>
      )}
    </div>
  );
}

/** docs/rules.md §19: the turn timer, off by default. */
export function TurnTimerField({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">Turn timer</span>
      <select className="rounded border border-line bg-white/60 px-2 py-1 text-sm" value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label="Turn timer" data-testid="turn-timer-select">
        {TURN_TIMER_CHOICES.map((s) => (
          <option key={s} value={s}>
            {s === 0 ? "Off" : s < 60 ? `${s} seconds` : s % 60 === 0 ? `${s / 60} minute${s === 60 ? "" : "s"}` : `${Math.floor(s / 60)} min ${s % 60} s`}
          </option>
        ))}
      </select>
      {value > 0 && <span className="text-xs text-ink-soft">When it runs out, the turn is rolled and ended for that player.</span>}
    </label>
  );
}
