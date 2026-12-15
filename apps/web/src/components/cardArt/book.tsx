/**
 * The city improvement book (docs/card-art.md §11): each player's flip book
 * of the three tracks. A leather cover in the player's colour, ring-bound
 * along the top, with one column of five flip pages per track. A page that
 * has been reached is turned to its coloured side with a gilt numeral; the
 * third page of a track (its ability) carries a gilt star, and a crown sits
 * over a track whose metropolis the player holds. Drawn at 200 × 254, the
 * aspect of the card on the table.
 */

import type { ReactElement } from "react";
import { MAX_LEVEL, TRACKS, type Track } from "@katan/engine";

const FONT =
  "Cinzel, 'Trajan Pro', 'Palatino Linotype', Palatino, Georgia, serif";

/** Light and dark of each track's page, and its heading. */
const PAGE: Record<Track, { light: string; dark: string; label: string }> = {
  trade: { light: "#a977b0", dark: "#5e2a68", label: "Trade" },
  politics: { light: "#e0a83a", dark: "#8a5a14", label: "Politics" },
  science: { light: "#6aa6b8", dark: "#245a6e", label: "Science" },
};

/** The small emblem over each column: a bolt of cloth, a coin, a scroll. */
function emblem(track: Track): ReactElement {
  switch (track) {
    case "trade":
      return (
        <g>
          <rect
            x="-8"
            y="-4"
            width="16"
            height="8"
            rx="1.5"
            fill="#f1e8d4"
            stroke="#2a1c12"
            strokeWidth={0.8}
          />
          <path
            d="M-8 0 H8 M-3 -4 V4 M3 -4 V4"
            stroke="#8a7a58"
            strokeWidth={0.6}
          />
        </g>
      );
    case "politics":
      return (
        <g>
          <circle r="6.5" fill="#f2cc5a" stroke="#2a1c12" strokeWidth={0.8} />
          <path
            d="M-3.4 2 V-2 l1.7 1.6 l1.7 -3 l1.7 3 l1.7 -1.6 V2 Z"
            fill="#8a5a14"
          />
        </g>
      );
    case "science":
      return (
        <g>
          <rect
            x="-6"
            y="-6.5"
            width="12"
            height="13"
            rx="1"
            fill="#f6ead0"
            stroke="#2a1c12"
            strokeWidth={0.8}
          />
          <path
            d="M-3.5 -3 H3.5 M-3.5 0 H3.5 M-3.5 3 H1.5"
            stroke="#3a2a1e"
            strokeWidth={0.7}
          />
        </g>
      );
    default: {
      const exhaustive: never = track;
      return <g>{String(exhaustive)}</g>;
    }
  }
}

export interface BookProps {
  readonly name: string;
  readonly color: string;
  readonly tracks: Readonly<Record<Track, number>>;
  readonly metropolises: Readonly<Record<Track, boolean>>;
}

export function bookArt(
  u: string,
  { name, color, tracks, metropolises }: BookProps,
): ReactElement {
  const colW = 56;
  const pageH = 25;
  const top = 86;
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-cover`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor="#1a110a" />
        </linearGradient>
        <linearGradient id={`${u}-paper`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7efd9" />
          <stop offset="1" stopColor="#dfd0a8" />
        </linearGradient>
        <linearGradient id={`${u}-gilt`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b0" />
          <stop offset="0.5" stopColor="#dcae40" />
          <stop offset="1" stopColor="#7a5010" />
        </linearGradient>
        {TRACKS.map((t) => (
          <linearGradient key={t} id={`${u}-${t}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={PAGE[t].light} />
            <stop offset="1" stopColor={PAGE[t].dark} />
          </linearGradient>
        ))}
      </defs>
      {/* Cover, page block and its stacked edges. */}
      <rect
        x="1"
        y="6"
        width="198"
        height="247"
        rx="9"
        fill={`url(#${u}-cover)`}
        stroke="#0d0805"
        strokeWidth={1.6}
      />
      <rect
        x="5"
        y="10"
        width="190"
        height="239"
        rx="6"
        fill="none"
        stroke={`url(#${u}-gilt)`}
        strokeWidth={1.1}
      />
      <rect x="12" y="20" width="176" height="224" rx="3" fill="#b9a57c" />
      <rect
        x="10"
        y="17"
        width="180"
        height="224"
        rx="3"
        fill={`url(#${u}-paper)`}
        stroke="#6b5430"
        strokeWidth={0.8}
      />
      {/* The name band. */}
      <path d="M10 24 H190 V48 H10 Z" fill={color} />
      <path d="M10 24 H190 V48 H10 Z" fill="#000" opacity={0.12} />
      <path d="M10 48 H190" stroke={`url(#${u}-gilt)`} strokeWidth={1.4} />
      <text
        x="100"
        y="41.5"
        textAnchor="middle"
        fontSize={Math.min(15, (190 / Math.max(6, name.length)) * 1.25)}
        fontWeight={700}
        letterSpacing={0.6}
        fill="#ffffff"
        fontFamily={FONT}
        stroke="#000"
        strokeOpacity={0.35}
        strokeWidth={0.5}
        paintOrder="stroke"
      >
        {name.length > 14 ? `${name.slice(0, 13)}…` : name}
      </text>
      {/* Ring binding along the top. */}
      {Array.from({ length: 9 }, (_, i) => {
        const x = 24 + i * 19;
        return (
          <g key={i}>
            <circle cx={x} cy="21" r="2.6" fill="#1a110a" />
            <path
              d={`M${x} 21 V7`}
              stroke="#3a3c44"
              strokeWidth={3.4}
              strokeLinecap="round"
            />
            <path
              d={`M${x} 21 V7`}
              stroke="#c9ced8"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          </g>
        );
      })}
      {TRACKS.map((t, i) => {
        const x0 = 16 + i * colW;
        const level = tracks[t];
        return (
          <g key={t}>
            <g transform={`translate(${x0 + colW / 2} 60)`}>{emblem(t)}</g>
            <text
              x={x0 + colW / 2}
              y="78"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight={700}
              fill={PAGE[t].dark}
              fontFamily={FONT}
            >
              {PAGE[t].label}
            </text>
            {Array.from({ length: MAX_LEVEL }, (_, k) => {
              const n = MAX_LEVEL - k;
              const y = top + k * (pageH + 5);
              const reached = n <= level;
              const x = x0 + 4;
              const w = colW - 8;
              return (
                <g key={n}>
                  <rect
                    x={x + 1.2}
                    y={y + 1.6}
                    width={w}
                    height={pageH}
                    rx="2.5"
                    fill="#000"
                    opacity={0.22}
                  />
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={pageH}
                    rx="2.5"
                    fill={reached ? `url(#${u}-${t})` : "#efe4c6"}
                    stroke={
                      n === 3
                        ? `url(#${u}-gilt)`
                        : reached
                          ? "#1a110a"
                          : "#a8987a"
                    }
                    strokeWidth={n === 3 ? 2 : 0.9}
                    strokeDasharray={reached || n === 3 ? undefined : "3 2"}
                  />
                  {reached && (
                    <path
                      d={`M${x + 2} ${y + 3.5} H${x + w - 2}`}
                      stroke="#ffffff"
                      strokeOpacity={0.35}
                      strokeWidth={1.2}
                    />
                  )}
                  {/* The turned corner of a flipped page. */}
                  {reached && (
                    <path
                      d={`M${x + w - 8} ${y + pageH} L${x + w} ${y + pageH - 8} L${x + w} ${y + pageH} Z`}
                      fill="#f7efd9"
                      stroke="#1a110a"
                      strokeWidth={0.6}
                    />
                  )}
                  <text
                    x={x + w / 2}
                    y={y + pageH / 2 + 5}
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight={700}
                    fill={reached ? "#fff6d6" : "#a8987a"}
                    fontFamily={FONT}
                  >
                    {n}
                  </text>
                  {n === 3 && (
                    <path
                      d={`M${x + 8} ${y + 7} l1.4 3 h3.2 l-2.6 2 l1 3.2 l-3 -2 l-3 2 l1 -3.2 l-2.6 -2 h3.2 Z`}
                      fill={`url(#${u}-gilt)`}
                      stroke="#4a3010"
                      strokeWidth={0.4}
                    />
                  )}
                </g>
              );
            })}
            {metropolises[t] && (
              <g transform={`translate(${x0 + colW / 2} 60)`}>
                <circle
                  r="11"
                  fill="#2a1408"
                  stroke={`url(#${u}-gilt)`}
                  strokeWidth={1.2}
                />
                <path
                  d="M-7 5 V-4 l3.5 3.4 l3.5 -6.4 l3.5 6.4 l3.5 -3.4 V5 Z"
                  fill={`url(#${u}-gilt)`}
                  stroke="#4a3010"
                  strokeWidth={0.6}
                  strokeLinejoin="round"
                />
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
