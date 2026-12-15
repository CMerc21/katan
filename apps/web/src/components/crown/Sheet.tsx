"use client";

/**
 * A non-modal panel over the board (docs/phase11.md §11): prompts whose
 * answer is a spot on the board (a retreat, a metropolis, a city to give up,
 * a deserting knight) keep the board clickable and offer their other
 * answers here. Rendered inside the board's `<main>`.
 */

import type { ReactNode } from "react";

/** `side` puts the panel on the right edge, clear of the tray and the mode hint: the war sheets are taller and stay up while the board is used (docs/phase16.md §7). */
export function Sheet({ title, children, testId, side = false }: { title: string; children: ReactNode; testId: string; side?: boolean }) {
  const place = side ? "right-3 top-[20%] w-[min(22rem,calc(100%-1.5rem))] max-h-[62%] overflow-y-auto" : "bottom-3 left-1/2 w-[min(28rem,calc(100%-1.5rem))] -translate-x-1/2";
  return (
    <div className={`hud-panel hud-dark absolute z-10 rounded-md p-3 ${place}`} role="dialog" aria-label={title} data-testid={testId}>
      <p className="font-display mb-2 text-sm font-semibold">{title}</p>
      {children}
    </div>
  );
}
