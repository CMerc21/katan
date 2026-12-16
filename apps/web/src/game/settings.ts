"use client";

/**
 * Per-user settings (docs/phase7.md §2.1, §7; docs/phase7-5.md §7): animation
 * speed, sound, graphics quality, follow-turns camera. Stored in localStorage
 * and, when signed in, mirrored to the auth user's metadata so they follow
 * the player across devices. `prefers-reduced-motion` forces animations off.
 */

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SCENE, isSceneId, type SceneId } from "@/board3d/scene";
import { DEFAULT_PIECE_DESIGNS, parsePieceDesigns, type PieceDesigns } from "@/board3d/pieceDesigns";

export type AnimationSpeed = "normal" | "fast" | "off";
export type Quality = "high" | "medium" | "low";

export interface Settings {
  readonly animation: AnimationSpeed;
  readonly sound: boolean;
  readonly quality: Quality | "auto";
  readonly followTurns: boolean;
  /** Where the board stands: the table, the open sea or the mountain bay (docs/phase15.md §5). */
  readonly scene: SceneId;
  /** Which of its three models each kind of piece is drawn as (docs/phase15.md §8). */
  readonly pieces: PieceDesigns;
}

export const DEFAULT_SETTINGS: Settings = { animation: "normal", sound: false, quality: "auto", followTurns: false, scene: DEFAULT_SCENE, pieces: DEFAULT_PIECE_DESIGNS };

const KEY = "katan.settings";
const listeners = new Set<(s: Settings) => void>();
let remoteSync: ((s: Settings) => void) | null = null;

function isSpeed(v: unknown): v is AnimationSpeed {
  return v === "normal" || v === "fast" || v === "off";
}
function isQuality(v: unknown): v is Quality | "auto" {
  return v === "high" || v === "medium" || v === "low" || v === "auto";
}

export function parseSettings(raw: unknown): Settings {
  const obj = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    animation: isSpeed(obj.animation) ? obj.animation : DEFAULT_SETTINGS.animation,
    sound: typeof obj.sound === "boolean" ? obj.sound : DEFAULT_SETTINGS.sound,
    quality: isQuality(obj.quality) ? obj.quality : DEFAULT_SETTINGS.quality,
    followTurns: typeof obj.followTurns === "boolean" ? obj.followTurns : DEFAULT_SETTINGS.followTurns,
    scene: isSceneId(obj.scene) ? obj.scene : DEFAULT_SETTINGS.scene,
    pieces: parsePieceDesigns(obj.pieces),
  };
}

export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? parseSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: Settings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode; keep in memory */
  }
  for (const cb of listeners) cb(next);
  remoteSync?.(next);
}

/** Install the "mirror to profile" hook (the online client does this once a session exists). */
export function setRemoteSettingsSync(fn: ((s: Settings) => void) | null): void {
  remoteSync = fn;
}

/** Merge settings that arrived from the profile (remote wins only when local storage is empty). */
export function adoptRemoteSettings(raw: unknown): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(KEY)) return;
  } catch {
    return;
  }
  const parsed = parseSettings(raw);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(parsed));
  } catch {
    /* ignore */
  }
  for (const cb of listeners) cb(parsed);
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The animation speed actually used: reduced motion forces "off" (docs/phase7.md §2.1). */
export function effectiveSpeed(s: Settings): AnimationSpeed {
  return prefersReducedMotion() ? "off" : s.animation;
}

/**
 * The piece designs alone, read from storage on the first render rather than after it: the diorama only ever renders in
 * the browser, and starting from the defaults would fetch the default models before the chosen ones.
 */
export function usePieceDesigns(): PieceDesigns {
  const [pieces, setPieces] = useState<PieceDesigns>(() => loadSettings().pieces);
  useEffect(() => {
    const onChange = (s: Settings) => setPieces((cur) => (JSON.stringify(cur) === JSON.stringify(s.pieces) ? cur : s.pieces));
    onChange(loadSettings());
    listeners.add(onChange);
    return () => void listeners.delete(onChange);
  }, []);
  return pieces;
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  useEffect(() => {
    setSettings(loadSettings());
    listeners.add(setSettings);
    return () => void listeners.delete(setSettings);
  }, []);
  const update = useCallback((patch: Partial<Settings>) => saveSettings({ ...loadSettings(), ...patch }), []);
  return [settings, update];
}
