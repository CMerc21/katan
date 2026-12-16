"use client";

/**
 * The city improvement flip book in the HUD (docs/phase17.md §7, docs/rules.md
 * §16.3): Crown & Castle's three tracks as the pages of a ring-bound book
 * above the action buttons. Each page shows its level as five pips, the
 * commodity the next level costs against what is held, and lights up when the
 * engine lists the improvement as legal: one click on a lit page builds it.
 * Any other click opens the full sheet, which explains the abilities and the
 * metropolises. The on-table chart (`ImprovementCard`) stays where it lies,
 * but it sat at the frame's edge and took two steps; this is the same book
 * where the hand is. It folds down to a slim tab (docs/phase17.md §9) that
 * keeps the three levels and still glows when a level can be bought; the
 * choice is remembered on this device.
 */

const FOLD_KEY = "katan.hud.book";

function loadFolded(): boolean {
  try {
    return window.localStorage.getItem(FOLD_KEY) === "folded";
  } catch {
    return false;
  }
}

function saveFolded(folded: boolean): void {
  try {
    window.localStorage.setItem(FOLD_KEY, folded ? "folded" : "open");
  } catch {
    /* private mode */
  }
}

import { useEffect, useState, type CSSProperties } from "react";
import { MAX_LEVEL, type Action } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import { CommodityCardFace } from "@/components/cards";
import { COMMODITY_LABEL, TRACK_ABILITY, TRACK_LABEL } from "@/game/labels";
import { TRACK_COLOR } from "@/game/theme";
import { HUD_COPY } from "./hudCopy";
import { useTipHandlers } from "./HelpTip";
import { improvementPages, type ImprovementPage } from "./model";

function Page({ page, me, onDispatch, onOpen }: { page: ImprovementPage; me: string; onDispatch: (a: Action) => void; onOpen: () => void }) {
  const name = TRACK_LABEL[page.track];
  const commodity = COMMODITY_LABEL[page.commodity].toLowerCase();
  const tip = useTipHandlers(
    <>
      <b>
        {name} · level {page.level} of {MAX_LEVEL}
      </b>
      <div>{TRACK_ABILITY[page.track]}</div>
      {!page.complete && (
        <div>
          {HUD_COPY.book.next(page.level + 1, page.cost, commodity)} · {HUD_COPY.book.held(page.held, commodity)}
        </div>
      )}
      {page.metropolis && <div>{page.metropolis === "mine" ? HUD_COPY.book.metropolisMine : HUD_COPY.book.metropolisTheirs}</div>}
      <div className="hud-dim">{page.ready ? HUD_COPY.book.clickToBuild : (page.reason ?? "")}</div>
    </>,
    200,
  );
  return (
    <button
      type="button"
      className="hud-book-page"
      style={{ "--track": TRACK_COLOR[page.track] } as CSSProperties}
      data-ready={page.ready ? "true" : "false"}
      data-complete={page.complete ? "true" : undefined}
      data-track={page.track}
      data-level={page.level}
      data-testid={`book-${page.track}`}
      aria-label={`${name}, level ${page.level} of ${MAX_LEVEL}. ${page.ready ? HUD_COPY.book.next(page.level + 1, page.cost, commodity) : (page.reason ?? "")}`}
      onClick={() => (page.ready ? onDispatch({ type: "BUILD_IMPROVEMENT", playerId: me, track: page.track }) : onOpen())}
      {...tip}
    >
      <span className="hud-book-name">
        {name}
        {page.metropolis === "mine" && (
          <span className="hud-book-crown" aria-hidden>
            ♛
          </span>
        )}
      </span>
      <span className="hud-book-pips" aria-hidden>
        {Array.from({ length: MAX_LEVEL }, (_, i) => (
          <i key={i} data-on={i < page.level ? "true" : undefined} data-next={i === page.level && page.ready ? "true" : undefined} data-unlock={i === 2 ? "true" : undefined} />
        ))}
      </span>
      {page.complete ? (
        <span className="hud-book-cost">{HUD_COPY.book.complete}</span>
      ) : (
        <span className="hud-book-cost" data-short={page.held < page.cost ? "true" : undefined}>
          <CommodityCardFace commodity={page.commodity} size={20} />
          <b>{page.held}</b>/{page.cost}
        </span>
      )}
      <span className="hud-book-go" aria-hidden>
        {page.ready ? HUD_COPY.book.upgrade : page.complete ? "" : `${HUD_COPY.book.level} ${page.level + 1}`}
      </span>
    </button>
  );
}

export function ImprovementDock({ view, me, legal, onDispatch, onOpen }: { view: RedactedState; me: string; legal: readonly Action[]; onDispatch: (a: Action) => void; onOpen: () => void }) {
  const [folded, setFolded] = useState(false);
  useEffect(() => setFolded(loadFolded()), []);
  const fold = (next: boolean) => {
    setFolded(next);
    saveFolded(next);
  };
  const pages = improvementPages(view, me, legal);
  if (pages.length === 0) return null;
  const ready = pages.filter((p) => p.ready).length;
  if (folded) {
    const label = `${HUD_COPY.book.title}: ${pages.map((p) => `${TRACK_LABEL[p.track]} ${p.level}`).join(", ")}${ready > 0 ? `. ${HUD_COPY.book.readyFolded}` : ""}. ${HUD_COPY.book.unfold}`;
    return (
      <button type="button" className="hud-book-tab hud-interactive" onClick={() => fold(false)} aria-label={label} title={label} aria-expanded={false} data-testid="improvement-book-unfold" data-ready={ready > 0 ? "true" : "false"}>
        <span className="hud-book-tab-title">{HUD_COPY.book.short}</span>
        {pages.map((p) => (
          <span key={p.track} className="hud-book-tab-level" style={{ "--track": TRACK_COLOR[p.track] } as CSSProperties} data-ready={p.ready ? "true" : undefined}>
            {p.level}
          </span>
        ))}
        <span className="hud-book-tab-chevron" aria-hidden>
          ▴
        </span>
      </button>
    );
  }
  return (
    <div className="hud-book hud-interactive" role="group" aria-label={HUD_COPY.book.title} data-testid="improvement-book" data-ready={ready > 0 ? "true" : "false"}>
      <span className="hud-book-rings" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      <div className="hud-book-head">
        <button type="button" className="hud-book-title" onClick={onOpen} title={HUD_COPY.book.open} data-testid="improvement-book-open">
          {HUD_COPY.book.title}
        </button>
        <button type="button" className="hud-book-fold" onClick={() => fold(true)} title={HUD_COPY.book.fold} aria-label={HUD_COPY.book.fold} aria-expanded={true} data-testid="improvement-book-fold">
          <span aria-hidden>▾</span>
        </button>
      </div>
      <div className="hud-book-pages">
        {pages.map((p) => (
          <Page key={p.track} page={p} me={me} onDispatch={onDispatch} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}
