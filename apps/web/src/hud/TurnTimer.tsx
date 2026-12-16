"use client";

/**
 * The turn clock (docs/rules.md §19) under the status line: who the game
 * waits on and the time left, with a bar that turns red in the last ten
 * seconds. Online, when the clock runs out this client asks the server to
 * apply the timeout (any seated client may; the server checks the clock).
 */

import { useEffect, useRef, useState } from "react";
import type { GameDriver, RedactedState } from "@/driver/types";

/** Seconds past the deadline before a client asks the server, so clocks a little apart do not race. */
const ASK_AFTER_S = 1.5;

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function TurnTimer({ driver, view, me }: { driver: GameDriver; view: RedactedState; me: string }) {
  const [now, setNow] = useState(() => Date.now());
  const asked = useRef<string | null>(null);
  const clock = driver.turnClock?.() ?? null;
  const active = clock !== null;
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  const left = clock ? clock.seconds - (now - clock.since) / 1000 : 0;
  const askKey = clock ? `${clock.playerId}:${clock.since}` : "";
  useEffect(() => {
    if (!clock || !driver.expireTurn || left >= -ASK_AFTER_S || asked.current === askKey) return;
    asked.current = askKey;
    void driver.expireTurn();
  }, [clock, driver, left, askKey]);
  if (!clock) return null;
  const who = clock.playerId === me ? "You" : (view.players.find((p) => p.id === clock.playerId)?.name ?? "Someone");
  const urgent = left <= 10;
  const share = Math.max(0, Math.min(1, left / clock.seconds));
  return (
    <span className={`flex items-center gap-2 text-xs tabular-nums ${urgent ? "text-[#ff8a80]" : "hud-dim"}`} data-testid="turn-timer" data-left={Math.max(0, Math.ceil(left))} title="Turn timer: when it runs out the turn is played out for them">
      <span aria-hidden>⏳</span>
      <span>
        {who}: {formatClock(left)}
      </span>
      <span className="relative h-1 w-16 overflow-hidden rounded-full bg-white/15" aria-hidden>
        <span className={`absolute inset-y-0 left-0 rounded-full ${urgent ? "bg-[#ff8a80]" : "bg-[#e8c46a]"}`} style={{ width: `${share * 100}%` }} />
      </span>
    </span>
  );
}
