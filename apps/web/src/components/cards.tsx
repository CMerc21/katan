"use client";

/**
 * Card faces (docs/card-art.md): illustrated resource, commodity,
 * development and progress cards in a shared bevelled frame with a title
 * plate. All SVG, all original; the scenes live in ./cardArt.
 */

import { useId } from "react";
import { VP_PROGRESS_CARDS, trackOfCard, type Commodity, type DevCardType, type ProgressCard, type Resource, type Track } from "@katan/engine";
import { COMMODITY_LABEL, DEV_CARD_LABEL, PROGRESS_CARD_LABEL, RESOURCE_LABEL, TRACK_LABEL } from "@/game/labels";
import { TRACK_COLOR, TRACK_FRAME } from "@/game/theme";
import { DEV_SCENES } from "./cardArt/dev";
import { CardBackArt, CardFrame, WALNUT_FRAME, type FrameStyle } from "./cardArt/frame";
import { safeId } from "./cardArt/kit";
import { bookArt, type BookProps } from "./cardArt/book";
import { AWARD_LABEL, AWARD_SCENES, type Award } from "./cardArt/awards";
import { crownWreath } from "./cardArt/emblems";
import { isWarCard, progressScene, type WarCard } from "./cardArt/progress";
import { COMMODITY_SCENES, RESOURCE_SCENES } from "./cardArt/resources";

const RESOURCE_FRAME: FrameStyle = WALNUT_FRAME;
const DEV_FRAME: FrameStyle = { frame: ["#7a1f22", "#2a080a"], gilt: "#e2b84e", plate: ["#f6ecd2", "#e0cc9e"], plateText: "#3a0e0e" };

export function ResourceCardFace({ resource, size = 40, count }: { resource: Resource; size?: number; count?: number }) {
  const u = safeId(useId());
  return <CardFrame u={u} width={size} style={RESOURCE_FRAME} title={count !== undefined ? `${count} ${RESOURCE_LABEL[resource]}` : RESOURCE_LABEL[resource]} scene={RESOURCE_SCENES[resource](u)} />;
}

/** A face-down card back: walnut, a gilt lattice and a hex medallion. */
export function CardBack({ size = 40 }: { size?: number }) {
  const u = safeId(useId());
  return <CardBackArt u={u} width={size} />;
}

/** A progress deck's back, in its track's colours and named, so the three decks are told apart at a glance. */
export function ProgressBack({ track, size = 40 }: { track: Track; size?: number }) {
  const u = safeId(useId());
  return <CardBackArt u={u} width={size} tint={TRACK_FRAME[track]} label={TRACK_LABEL[track]} />;
}

export function DevCardFace({ type, size = 40 }: { type: DevCardType; size?: number }) {
  const u = safeId(useId());
  return <CardFrame u={u} width={size} style={DEV_FRAME} title={DEV_CARD_LABEL[type]} scene={DEV_SCENES[type](u)} />;
}

// ---------------------------------------------------------------------------
// Crown & Castle (docs/phase11.md §11): commodity cards and progress cards.

/** Commodity frames take a dark shade of the commodity's own colour. */
const COMMODITY_FRAME: Record<Commodity, FrameStyle> = {
  cloth: { ...WALNUT_FRAME, frame: ["#6e3a72", "#241026"] },
  coin: { ...WALNUT_FRAME, frame: ["#8a5a1a", "#2e1c06"] },
  paper: { ...WALNUT_FRAME, frame: ["#2f6274", "#0e2028"] },
};

export function CommodityCardFace({ commodity, size = 40, count }: { commodity: Commodity; size?: number; count?: number }) {
  const u = safeId(useId());
  return <CardFrame u={u} width={size} style={COMMODITY_FRAME[commodity]} title={count !== undefined ? `${count} ${COMMODITY_LABEL[commodity]}` : COMMODITY_LABEL[commodity]} scene={COMMODITY_SCENES[commodity](u)} />;
}

/** A resource or commodity face by name. */
export function CardFace({ card, size = 40, count }: { card: Resource | Commodity; size?: number; count?: number }) {
  if (card === "cloth" || card === "coin" || card === "paper") return <CommodityCardFace commodity={card} size={size} {...(count !== undefined ? { count } : {})} />;
  return <ResourceCardFace resource={card} size={size} {...(count !== undefined ? { count } : {})} />;
}


const WAR_FRAME: FrameStyle = { frame: ["#5a5f6a", "#17181c"], gilt: "#d8dde6", plate: ["#f4e9cf", "#dcc89c"], plateText: "#2a0e0e" };
const WAR_ACCENT = "#9b2226";
const WAR_CARD_LABEL: Record<WarCard, string> = { mercenaries: "Mercenaries", ceasefire: "Ceasefire", sappers: "Sappers", ransom: "Ransom" };

/**
 * A progress card. The war cards of Banner & Blade sit in the politics deck
 * but wear their own iron frame and camp backdrop, so they are told apart at
 * a glance; they are recognised by id, before the engine's track lookup.
 */
export function ProgressCardFace({ card, size = 40 }: { card: ProgressCard | WarCard; size?: number }) {
  const u = safeId(useId());
  if (isWarCard(card)) {
    const label = (PROGRESS_CARD_LABEL as Record<string, string | undefined>)[card] ?? WAR_CARD_LABEL[card];
    return <CardFrame u={u} width={size} style={WAR_FRAME} title={label} scene={progressScene(u, card, "war", WAR_ACCENT)} />;
  }
  const track = trackOfCard(card);
  const vp = VP_PROGRESS_CARDS.includes(card);
  const overlay = vp ? (
    <g>
      <circle cx="82" cy="19" r="13.5" fill="#2a1408" stroke="#d4ad4a" strokeWidth={0.9} />
      <g transform="translate(68.5 5.5) scale(0.45)">{crownWreath(`${u}v`)}</g>
    </g>
  ) : undefined;
  return <CardFrame u={u} width={size} style={{ ...WALNUT_FRAME, frame: TRACK_FRAME[track] }} title={PROGRESS_CARD_LABEL[card]} scene={progressScene(u, card, track, TRACK_COLOR[track])} overlay={overlay} />;
}

const AWARD_FRAME: FrameStyle = { frame: ["#2f5a3c", "#0e2014"], gilt: "#e6c260", plate: ["#f6ecd2", "#e0cc9e"], plateText: "#14301c" };

/** A title card: Longest Road, Largest Army, Harbormaster or a battle honour. */
export function AwardCardFace({ award, size = 40 }: { award: Award; size?: number }) {
  const u = safeId(useId());
  return <CardFrame u={u} width={size} style={AWARD_FRAME} title={AWARD_LABEL[award]} scene={AWARD_SCENES[award](u)} />;
}

/** The victory emblem on its own: the crown in a laurel wreath, or the wreath round a number. */
export function VictoryEmblem({ size = 24, crown = "full" }: { size?: number; crown?: "full" | "top" }) {
  const u = safeId(useId());
  return (
    <svg viewBox="0 0 60 62" width={size} height={size * (62 / 60)} aria-hidden focusable="false" className="shrink-0">
      {crownWreath(u, crown)}
    </svg>
  );
}

/** A player's city improvement flip book (docs/card-art.md §11). */
export function ImprovementBook({ width = 160, ...book }: BookProps & { width?: number }) {
  const u = safeId(useId());
  return (
    <svg viewBox="0 0 200 254" width={width} height={width * 1.27} aria-hidden focusable="false" className="shrink-0" data-book={book.name}>
      {bookArt(u, book)}
    </svg>
  );
}
