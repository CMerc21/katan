"use client";

/**
 * The bottom-centre tray (docs/phase12.md §2, docs/card-art.md §6): your
 * hand as illustrated cards, one pile per kind with a gilt count badge, the
 * three commodities only under Crown & Castle. A pile of two or more shows
 * card edges behind it; an empty pile greys out. Numerals bump on change and
 * float a ±N. While a trade offer is being composed or a discard is owed, a
 * pile click adds one of that card to it (docs/phase17.md §3).
 */

import { useMemo } from "react";
import type { CommodityHand, Hand, Resource } from "@katan/engine";
import { cardLabel } from "@/game/labels";
import { useAnchor } from "@/components/anim/anchors";
import { CardFace } from "@/components/cards";
import { useTipHandlers } from "./HelpTip";
import { HUD_COPY } from "./hudCopy";
import { TRAY_CARDS, type TrayCard } from "./model";
import { Numeral } from "./primitives";

/**
 * The tray as the place cards are chosen from (docs/phase17.md §3): a trade
 * offer's "give" side and a discard are both built by tapping piles here.
 */
export interface TrayPicking {
  /** What the picks are for: styles the tray and words the tooltip. */
  readonly purpose: "offer" | "discard";
  /** Cards already chosen, drawn as −N on the pile. */
  readonly chosen: Readonly<Partial<Record<TrayCard, number>>>;
  readonly onPick: (card: TrayCard) => void;
  /** Commodity piles can be picked too (a discard; an offer between players is resources only). */
  readonly commodities?: boolean;
  /** Nothing more can be picked (the discard is complete). */
  readonly full?: boolean;
}

/** Card width in the tray, in pixels: under MINI_BELOW, so the picture fills the face. */
const TRAY_CARD = 46;

function isResource(card: TrayCard): card is Resource {
  return card !== "cloth" && card !== "coin" && card !== "paper";
}

function Cell({ card, count, picking }: { card: TrayCard; count: number; picking: TrayPicking | null }) {
  const anchor = useAnchor(`hand:${card}`);
  const pickable = picking !== null && (isResource(card) || picking.commodities === true);
  const picked = pickable ? (picking.chosen[card] ?? 0) : 0;
  const clickable = pickable && !picking.full && count - picked > 0;
  const purpose = picking?.purpose ?? "offer";
  const tip = useTipHandlers(
    useMemo(
      () => (
        <>
          <b>
            {cardLabel(card)} · you hold {count}
          </b>
          <span className="block">{HUD_COPY.cards[card]}</span>
          {picked > 0 && <span className="block">{picked} {purpose === "discard" ? "to discard" : "in the offer"}.</span>}
        </>
      ),
      [card, count, picked, purpose],
    ),
    250,
  );
  return (
    <button
      ref={anchor}
      type="button"
      className="hud-cell"
      data-zero={count === 0 ? "true" : "false"}
      data-clickable={clickable ? "true" : undefined}
      data-testid={`tray-${card}`}
      {...(isResource(card) ? { "data-resource": card } : { "data-commodity": card })}
      aria-label={`${count} ${cardLabel(card)}`}
      aria-disabled={!clickable}
      {...tip}
      onClick={() => clickable && picking.onPick(card)}
    >
      <span className="hud-cell-card" data-pile={count >= 3 ? "3" : count >= 2 ? "2" : undefined}>
        <CardFace card={card} size={TRAY_CARD} />
      </span>
      <span className="hud-cell-count">
        <Numeral value={count} />
      </span>
      {picked > 0 && (
        <span className="hud-cell-picked" aria-hidden>
          −{picked}
        </span>
      )}
    </button>
  );
}

export function ResourceTray({ hand, commodities, crown, picking = null }: { hand: Hand | null; commodities?: CommodityHand | undefined; crown: boolean; picking?: TrayPicking | null }) {
  const cards = TRAY_CARDS.filter((c) => crown || isResource(c));
  if (!hand) {
    return (
      <div className="hud-tray hud-panel" aria-label="Your hand is hidden until you take the device" data-testid="resource-tray">
        {cards.map((c) => (
          <span key={c} className="hud-cell" data-zero="true">
            <span className="hud-cell-card">
              <CardFace card={c} size={TRAY_CARD} />
            </span>
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="hud-tray hud-panel" role="group" aria-label="Your cards" data-testid="resource-tray" data-picking={picking?.purpose}>
      <div className="contents" data-testid="hand" aria-label="Your hand">
        {cards.filter(isResource).map((c) => (
          <Cell key={c} card={c} count={hand[c]} picking={picking} />
        ))}
      </div>
      {crown && commodities && (
        <div className="contents" data-testid="commodities" aria-label="Your commodities">
          {(["cloth", "coin", "paper"] as const).map((c) => (
            <Cell key={c} card={c} count={commodities[c]} picking={picking} />
          ))}
        </div>
      )}
    </div>
  );
}
