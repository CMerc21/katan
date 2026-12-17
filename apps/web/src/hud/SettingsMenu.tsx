"use client";

/**
 * The Settings panel body (docs/phase7.md §2.1, §7; docs/phase7-5.md §3, §6):
 * animation speed, sound, graphics quality and follow-turns. Rendered inside
 * the left rail's Settings SidePanel (docs/phase12.md §3).
 */

import { UI_SCALES, prefersReducedMotion, useSettings, type AnimationSpeed, type Quality } from "@/game/settings";
import type { QualitySource } from "@/board3d/quality";
import { SCENES, SCENE_IDS } from "@/board3d/scene";
import { PIECE_DESIGN_IDS, PIECE_DESIGN_LABELS, PIECE_KINDS } from "@/board3d/pieceDesigns";
import { Button } from "@/components/ui";

export interface ActiveQuality {
  readonly quality: Quality;
  readonly source: QualitySource;
}

const SOURCE_TEXT: Record<QualitySource, string> = {
  manual: "your choice; the frame watchdog will not change it",
  auto: "auto-detected; lowered automatically if frames stay slow",
  watchdog: "lowered by the frame watchdog for this session",
};

function label(q: string): string {
  return q[0]!.toUpperCase() + q.slice(1);
}

export function SettingsBody({ showGraphics = false, activeQuality }: { showGraphics?: boolean; activeQuality?: ActiveQuality | undefined }) {
  const [settings, update] = useSettings();
  const reduced = prefersReducedMotion();
  return (
    <div className="text-sm">
      <fieldset>
        <legend className="font-semibold">Animation speed</legend>
        <div className="mt-1 flex gap-1" role="radiogroup">
          {(["normal", "fast", "off"] as AnimationSpeed[]).map((s) => (
            <Button key={s} size="sm" role="radio" aria-checked={settings.animation === s} variant={settings.animation === s ? "primary" : "secondary"} onClick={() => update({ animation: s })} data-testid={`speed-${s}`}>
              {s === "normal" ? "Normal" : s === "fast" ? "Fast" : "Off"}
            </Button>
          ))}
        </div>
        {reduced && <p className="mt-1 text-xs text-ink-soft">Your system prefers reduced motion, so animations are off.</p>}
      </fieldset>
      <fieldset className="mt-3">
        <legend className="font-semibold">Interface size</legend>
        <div className="mt-1 flex flex-wrap gap-1" role="radiogroup">
          {UI_SCALES.map((k) => (
            <Button key={k} size="sm" role="radio" aria-checked={settings.uiScale === k} variant={settings.uiScale === k ? "primary" : "secondary"} onClick={() => update({ uiScale: k })} data-testid={`ui-scale-${Math.round(k * 100)}`}>
              {Math.round(k * 100)}%
            </Button>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-soft">Shrinks or enlarges the banners, the hand, the buttons and the flip book; the board is not changed.</p>
      </fieldset>
      <label className="mt-3 flex items-center gap-2">
        <input type="checkbox" checked={settings.sound} onChange={(e) => update({ sound: e.target.checked })} data-testid="sound-toggle" />
        Sound
      </label>
      {showGraphics && (
        <>
          <fieldset className="mt-3">
            <legend className="font-semibold">Graphics</legend>
            <div className="mt-1 flex flex-wrap gap-1" role="radiogroup">
              {(["auto", "high", "medium", "low"] as (Quality | "auto")[]).map((q) => (
                <Button key={q} size="sm" role="radio" aria-checked={settings.quality === q} variant={settings.quality === q ? "primary" : "secondary"} onClick={() => update({ quality: q })} data-testid={`quality-${q}`}>
                  {label(q)}
                </Button>
              ))}
            </div>
            {activeQuality && (
              <p className="mt-1 text-xs text-ink-soft" data-testid="quality-active" data-quality={activeQuality.quality} data-source={activeQuality.source}>
                Active: {label(activeQuality.quality)} ({SOURCE_TEXT[activeQuality.source]})
              </p>
            )}
          </fieldset>
          <fieldset className="mt-3">
            <legend className="font-semibold">Scene</legend>
            <div className="mt-1 flex flex-wrap gap-1" role="radiogroup">
              {SCENE_IDS.map((id) => (
                <Button key={id} size="sm" role="radio" aria-checked={settings.scene === id} variant={settings.scene === id ? "primary" : "secondary"} onClick={() => update({ scene: id })} data-testid={`scene-${id}`}>
                  {SCENES[id].label}
                </Button>
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-soft">{SCENES[settings.scene].blurb}</p>
          </fieldset>
          {/* Closed by default: six rows of choices would push the lobby's settings sheet over its Play button. */}
          <details className="mt-3" data-testid="pieces-section">
            <summary className="cursor-pointer select-none font-semibold" data-testid="pieces-toggle">
              Pieces <span className="text-xs font-normal text-ink-soft">three designs of each, pick yours</span>
            </summary>
            <p className="mt-1 text-xs text-ink-soft">Yours is what you see; other players choose their own.</p>
            {PIECE_KINDS.map((kind) => (
              <div key={kind} className="mt-1.5" role="radiogroup" aria-label={PIECE_DESIGN_LABELS[kind].title}>
                <div className="text-xs text-ink-soft">{PIECE_DESIGN_LABELS[kind].title}</div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {PIECE_DESIGN_IDS.map((d) => (
                    <Button key={d} size="sm" role="radio" aria-checked={settings.pieces[kind] === d} variant={settings.pieces[kind] === d ? "primary" : "secondary"} onClick={() => update({ pieces: { ...settings.pieces, [kind]: d } })} data-testid={`piece-${kind}-${d}`}>
                      {PIECE_DESIGN_LABELS[kind].designs[d]}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </details>
          <label className="mt-3 flex items-center gap-2">
            <input type="checkbox" checked={settings.followTurns} onChange={(e) => update({ followTurns: e.target.checked })} data-testid="follow-turns" />
            Follow turns with the camera
          </label>
        </>
      )}
      <p className="mt-4 text-xs text-ink-soft">
        Keys: <kbd>E</kbd> end turn · <kbd>T</kbd> trade · <kbd>L</kbd> log · <kbd>Space</kbd> skip · <kbd>Esc</kbd> close
      </p>
    </div>
  );
}
