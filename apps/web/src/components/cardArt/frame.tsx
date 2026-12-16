/**
 * The card frame (docs/card-art.md §1): a 100 × 140 card with a bevelled
 * border, a gilt inner rule, an illustrated window and a ribbon title plate.
 * Below `MINI_BELOW` pixels wide the title would be unreadable, so the card
 * drops it and lets the picture fill the face.
 */

import type { ReactElement, ReactNode } from "react";
import { cos, sin } from "./kit";

export const MINI_BELOW = 60;

export interface FrameStyle {
  /** Border gradient, light edge to dark edge. */
  readonly frame: readonly [string, string];
  /** Rule, window edge and corner studs. */
  readonly gilt: string;
  /** Title plate fill and its text. */
  readonly plate: readonly [string, string];
  readonly plateText: string;
}

export const WALNUT_FRAME: FrameStyle = { frame: ["#5b3b24", "#24160c"], gilt: "#d4ad4a", plate: ["#f4e9cf", "#dcc89c"], plateText: "#2a1c12" };

/** Scene space is 100 × 124; these place it in the full and the mini window. */
const FULL_WINDOW = { x: 7, y: 7, w: 86, h: 106.6, t: "translate(7 7) scale(0.86)" };
const MINI_WINDOW = { x: 5, y: 5, w: 90, h: 130, t: "translate(-2.42 5) scale(1.0484)" };

function titleSize(title: string): number {
  return Math.min(9.5, 76 / (title.length * 0.66));
}

export function CardFrame({ u, width, style, title, scene, overlay, label }: { u: string; width: number; style: FrameStyle; title: string; scene: ReactElement; overlay?: ReactNode; label?: string }) {
  const mini = width < MINI_BELOW;
  const win = mini ? MINI_WINDOW : FULL_WINDOW;
  const fs = titleSize(title);
  return (
    <svg
      viewBox="0 0 100 140"
      width={width}
      height={width * 1.4}
      className="shrink-0"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-card-face={title}
      style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.45))" }}
    >
      <defs>
        <clipPath id={`${u}-win`}>
          <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={mini ? 5 : 3.5} />
        </clipPath>
        <linearGradient id={`${u}-frame`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={style.frame[0]} />
          <stop offset="1" stopColor={style.frame[1]} />
        </linearGradient>
        <radialGradient id={`${u}-vig`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.42} />
        </radialGradient>
        <linearGradient id={`${u}-plate`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={style.plate[0]} />
          <stop offset="1" stopColor={style.plate[1]} />
        </linearGradient>
      </defs>
      <rect x="0.8" y="0.8" width="98.4" height="138.4" rx="7.5" fill={`url(#${u}-frame)`} stroke="#0d0805" strokeWidth={1.2} />
      <path d="M3 10 V8 a5 5 0 0 1 5 -5 H92" stroke="#ffffff" strokeOpacity={0.18} strokeWidth={1} fill="none" />
      {!mini && <rect x="3.3" y="3.3" width="93.4" height="133.4" rx="5.6" fill="none" stroke={style.gilt} strokeWidth={0.9} opacity={0.85} />}
      <g clipPath={`url(#${u}-win)`}>
        <g transform={win.t}>{scene}</g>
        <rect x={win.x} y={win.y} width={win.w} height={win.h} fill={`url(#${u}-vig)`} />
      </g>
      <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={mini ? 5 : 3.5} fill="none" stroke={style.gilt} strokeWidth={mini ? 1.6 : 1.2} />
      {!mini && (
        <g fill={style.gilt} stroke="#3a2610" strokeWidth={0.4}>
          {[
            [7, 7],
            [93, 7],
          ].map(([x, y]) => (
            <path key={x} d={`M${x} ${y! - 3} l3 3 l-3 3 l-3 -3 Z`} />
          ))}
        </g>
      )}
      {overlay}
      {!mini && (
        <g>
          <path d="M5 116.5 H95 l-3.5 8.5 l3.5 8.5 H5 l3.5 -8.5 Z" fill="#000" opacity={0.35} transform="translate(0 1)" />
          <path d="M5 116.5 H95 l-3.5 8.5 l3.5 8.5 H5 l3.5 -8.5 Z" fill={`url(#${u}-plate)`} stroke={style.gilt} strokeWidth={0.9} strokeLinejoin="round" />
          <path d="M13 119 H87 M13 131 H87" stroke={style.gilt} strokeWidth={0.4} opacity={0.7} />
          <text x="50" y={125 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={700} letterSpacing={0.4} fill={style.plateText} fontFamily="Cinzel, 'Trajan Pro', 'Palatino Linotype', Palatino, Georgia, serif">
            {title}
          </text>
        </g>
      )}
    </svg>
  );
}

/**
 * The shared back: walnut with a gilt lattice and a hex medallion. A progress
 * deck passes its track's `tint` (the card frame's two colours) and `label`,
 * so the three decks read apart on the table and in the hand.
 */
export function CardBackArt({ u, width, tint, label }: { u: string; width: number; tint?: readonly [string, string] | undefined; label?: string | undefined }) {
  const hex = (r: number): string =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return `${i ? "L" : "M"}${50 + cos(a) * r} ${70 + sin(a) * r}`;
    }).join(" ") + " Z";
  return (
    <svg viewBox="0 0 100 140" width={width} height={width * 1.4} aria-hidden className="shrink-0" style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.45))" }}>
      <defs>
        <linearGradient id={`${u}-bk`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tint?.[0] ?? "#6b3a1c"} />
          <stop offset="1" stopColor={tint?.[1] ?? "#2a140a"} />
        </linearGradient>
        <pattern id={`${u}-lat`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 5 H10 M5 0 V10" stroke="#c9a227" strokeWidth={0.5} opacity={0.35} />
        </pattern>
        <radialGradient id={`${u}-med`} cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#f6dc8a" />
          <stop offset="1" stopColor="#a87a1e" />
        </radialGradient>
      </defs>
      <rect x="0.8" y="0.8" width="98.4" height="138.4" rx="7.5" fill={`url(#${u}-bk)`} stroke="#0d0805" strokeWidth={1.2} />
      <rect x="7" y="7" width="86" height="126" rx="4" fill={`url(#${u}-lat)`} stroke="#c9a227" strokeWidth={1.2} />
      <rect x="10" y="10" width="80" height="120" rx="3" fill="none" stroke="#c9a227" strokeWidth={0.5} />
      <path d={hex(26)} fill={tint?.[1] ?? "#2a140a"} stroke="#c9a227" strokeWidth={1.6} />
      <path d={hex(19)} fill={`url(#${u}-med)`} stroke="#5a3a0c" strokeWidth={0.8} />
      <path d={hex(12)} fill={tint?.[0] ?? "#7a2a1e"} stroke="#5a3a0c" strokeWidth={0.8} />
      <path d="M44 74 l6 -10 l6 10 Z" fill="#f6dc8a" />
      {[
        [50, 20],
        [50, 120],
        [18, 70],
        [82, 70],
      ].map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} ${y! - 4} l4 4 l-4 4 l-4 -4 Z`} fill="#c9a227" />
      ))}
      {label && (
        <g>
          <rect x="14" y="104" width="72" height="17" rx="3" fill="#f4e9cf" stroke="#c9a227" strokeWidth={1} />
          <text x="50" y="116.5" textAnchor="middle" fontSize={label.length > 7 ? 9.5 : 11} fontWeight={700} letterSpacing={0.8} fill={tint?.[1] ?? "#2a1c12"} fontFamily="Georgia, serif">
            {label.toUpperCase()}
          </text>
        </g>
      )}
    </svg>
  );
}
