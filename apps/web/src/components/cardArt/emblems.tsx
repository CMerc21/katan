/**
 * The victory emblem (docs/card-art.md §9): a gold crown in a laurel wreath.
 * It is the one mark for "this is worth points" everywhere: the Victory point
 * card, the point cards of Crown & Castle, and the banner's point badge.
 */

import type { ReactElement } from "react";
import { cos, sin } from "./kit";

/**
 * Draws in a 60 × 60 box. `crown` "full" fills the wreath with the crown;
 * "top" leaves the middle clear for a number and sets a small crown on the rim.
 */
export function crownWreath(u: string, crown: "full" | "top" = "full"): ReactElement {
  const leaves = (side: 1 | -1): ReactElement[] =>
    Array.from({ length: 9 }, (_, i) => {
      const deg = 90 + side * (22 + i * (crown === "top" ? 14.5 : 16));
      const t = (deg * Math.PI) / 180;
      const x = 30 + cos(t) * 23;
      const y = 32 + sin(t) * 23;
      return <ellipse key={`${side}${i}`} cx={x} cy={y} rx={2.6} ry={6} transform={`rotate(${deg + 90 + side * 35} ${x} ${y})`} fill={i % 2 ? "#7fae45" : "#5a8a2e"} stroke="#24400f" strokeWidth={0.5} />;
    });
  const body = (
    <g>
      <path d="M17 40 L15.5 22 L23 29.5 L30 16 L37 29.5 L44.5 22 L43 40 Z" fill={`url(#${u}-cw)`} stroke="#4a3010" strokeWidth={0.9} strokeLinejoin="round" />
      <rect x="16.4" y="36" width="27.2" height="6" rx="1.2" fill={`url(#${u}-cw)`} stroke="#4a3010" strokeWidth={0.8} />
      <circle cx="30" cy="39" r="1.9" fill="#b3261e" stroke="#4a0a08" strokeWidth={0.4} />
      <circle cx="22.5" cy="39" r="1.4" fill="#2a5a9b" />
      <circle cx="37.5" cy="39" r="1.4" fill="#2a8a4a" />
      <circle cx="30" cy="15.5" r="1.9" fill={`url(#${u}-cw)`} stroke="#4a3010" strokeWidth={0.5} />
      <circle cx="15.5" cy="21.5" r="1.5" fill={`url(#${u}-cw)`} stroke="#4a3010" strokeWidth={0.5} />
      <circle cx="44.5" cy="21.5" r="1.5" fill={`url(#${u}-cw)`} stroke="#4a3010" strokeWidth={0.5} />
    </g>
  );
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-cw`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b0" />
          <stop offset="0.5" stopColor="#e2b444" />
          <stop offset="1" stopColor="#8a5d14" />
        </linearGradient>
      </defs>
      {leaves(1)}
      {leaves(-1)}
      <path d="M26.5 55 q3.5 3 7 0 l-1.2 4.5 l-2.3 -1.6 l-2.3 1.6 Z" fill="#9b2226" stroke="#4a0a08" strokeWidth={0.4} />
      {crown === "full" ? body : <g transform="translate(18.6 -3) scale(0.38)">{body}</g>}
    </g>
  );
}
