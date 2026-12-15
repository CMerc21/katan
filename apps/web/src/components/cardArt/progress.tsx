/**
 * Crown & Castle progress cards (docs/card-art.md §5): a backdrop per track
 * (a harbour for trade, a throne hall for politics, a workshop for science)
 * and a gilt medallion carrying the card's own emblem. A new track (the
 * planned war track) needs one more entry in TRACK_BACKDROP and its cards'
 * glyphs; the frame and layout are shared.
 */

import type { ReactElement } from "react";
import type { ProgressCard, Track } from "@katan/engine";
import { cos, glint, ridge, sin } from "./kit";

type Backdrop = (u: string) => ReactElement;
/** A glyph draws in a 60 × 60 box; `m` is the metal fill, `a` the track's accent. */
type Glyph = (m: string, a: string) => ReactElement;

const D = "#2a1c12";

const trade: Backdrop = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-bd`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f2c88a" />
        <stop offset="0.55" stopColor="#e7a8a0" />
        <stop offset="0.56" stopColor="#5f8fa8" />
        <stop offset="1" stopColor="#2c536a" />
      </linearGradient>
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-bd)`} />
    <path d="M-2 70 q10 -2 20 0 t20 0 t20 0 t20 0 t24 0 M-2 84 q12 -2 24 0 t24 0 t24 0 t32 0 M-2 100 q14 -3 28 0 t28 0 t48 0" stroke="#bfe0ee" strokeWidth={0.8} fill="none" opacity={0.6} />
    <g fill="#3a2a36">
      <path d="M70 68 h22 l-3 4 h-16 Z" />
      <path d="M80 68 V44 M80 46 L92 64 H80 Z M80 48 L72 62 H80 Z" stroke="#3a2a36" strokeWidth={0.8} />
    </g>
    <path d="M-2 104 H40 V124 H-2 Z" fill="#5a3a22" />
    <path d="M6 104 v20 M18 104 v20 M30 104 v20" stroke="#2a1a10" strokeWidth={1} />
  </g>
);

const politics: Backdrop = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-bd`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5a1a1a" />
        <stop offset="1" stopColor="#2a0c0c" />
      </linearGradient>
      <linearGradient id={`${u}-col`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8a7a66" />
        <stop offset="0.5" stopColor="#d8ccb6" />
        <stop offset="1" stopColor="#8a7a66" />
      </linearGradient>
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-bd)`} />
    <path d="M30 0 V20 Q50 34 70 20 V0 Z" fill="#c9a227" opacity={0.12} />
    <rect x="4" y="0" width="12" height="124" fill={`url(#${u}-col)`} />
    <rect x="84" y="0" width="12" height="124" fill={`url(#${u}-col)`} />
    <path d="M16 0 Q24 40 18 124 L16 124 Z M84 0 Q76 40 82 124 L84 124 Z" fill="#9b2226" />
    <path d="M-2 0 H102 V8 Q76 18 50 8 Q24 18 -2 8 Z" fill="#9b2226" stroke="#c9a227" strokeWidth={0.8} />
    <path d="M30 124 L40 98 H60 L70 124 Z" fill="#7a1a1a" />
    <path d="M30 124 L40 98 H60 L70 124" stroke="#c9a227" strokeWidth={0.8} fill="none" />
  </g>
);

const science: Backdrop = (u) => (
  <g>
    <defs>
      <radialGradient id={`${u}-bd`} cx="0.5" cy="0.45" r="0.8">
        <stop offset="0" stopColor="#4f7f8c" />
        <stop offset="1" stopColor="#15262e" />
      </radialGradient>
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-bd)`} />
    <g stroke="#b8dde6" strokeWidth={0.5} fill="none" opacity={0.3}>
      <circle cx="16" cy="18" r="11" />
      <path d="M5 18 H27 M16 7 V29" />
      <path d="M72 10 l18 0 l-9 15 Z" />
      <path d="M8 106 h22 M8 110 h16 M70 104 q10 -12 22 0" />
    </g>
    <path d={ridge(3, -2, 102, 108, 2, 124, 3)} fill="#3a2a1e" />
  </g>
);

// War cards (Banner & Blade): a camp at dusk, tents and a standard.
const war: Backdrop = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-bd`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2e2438" />
        <stop offset="0.55" stopColor="#a8452e" />
        <stop offset="1" stopColor="#e8a050" />
      </linearGradient>
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-bd)`} />
    <path d={ridge(9, -2, 102, 96, 4, 124, 4)} fill="#2a1820" />
    <g fill="#3a2430">
      <path d="M2 100 L14 80 L26 100 Z M74 100 L86 78 L98 100 Z" />
      <path d="M14 80 V72 l6 2 l-6 2 M86 78 V70 l-6 2 l6 2" stroke="#3a2430" strokeWidth={0.8} fill="#9b2226" />
    </g>
    <path d="M6 124 V96 M94 124 V92" stroke="#1a0e14" strokeWidth={1.6} />
    <path d="M6 96 l3 -7 l-3 -1 Z M94 92 l-3 -7 l3 -1 Z" fill="#c9ced8" />
  </g>
);

export const WAR_CARDS = ["mercenaries", "ceasefire", "sappers", "ransom"] as const;
export type WarCard = (typeof WAR_CARDS)[number];
export function isWarCard(card: string): card is WarCard {
  return (WAR_CARDS as readonly string[]).includes(card);
}

export const TRACK_BACKDROP: Record<Track | "war", Backdrop> = { trade, politics, science, war };

/**
 * Keyed by card id. Looked up by string so that a card added to a deck (the
 * war cards join the politics deck) draws as soon as its id reaches the
 * client; `test/cardArt.test.ts` checks every progress card has a glyph.
 */
export const PROGRESS_GLYPHS: Record<ProgressCard | WarCard, Glyph> = {
  // --- Trade ---------------------------------------------------------------
  merchant: (m, a) => (
    <g>
      <path d="M20 54 q-12 -2 -10 -18 q2 -10 12 -14 l-3 -6 h22 l-3 6 q10 4 12 14 q2 16 -10 18 Z" fill="#8a5a2c" stroke={D} strokeWidth={1} />
      <path d="M19 16 h22" stroke={m} strokeWidth={3} />
      <circle cx="30" cy="38" r="8" fill={m} stroke={D} strokeWidth={0.8} />
      <path d="M27 34 h6 M27 38 h6 M27 42 h6" stroke={a} strokeWidth={1.2} />
    </g>
  ),
  tradeMonopoly: (m, a) => (
    <g>
      <rect x="8" y="24" width="44" height="28" rx="3" fill="#c9a26a" stroke={D} strokeWidth={1} />
      <path d="M8 38 H52 M30 24 V52" stroke={a} strokeWidth={3} />
      <path d="M14 24 V16 H46 V24" fill="none" stroke={D} strokeWidth={1.4} />
      <path d="M8 30 q22 4 44 0 M8 46 q22 -4 44 0" stroke="#8a6a3a" strokeWidth={0.8} fill="none" />
      <circle cx="30" cy="38" r="4" fill={m} stroke={D} strokeWidth={0.8} />
    </g>
  ),
  resourceMonopoly: (m, a) => (
    <g>
      <path d="M8 30 H52 V52 H8 Z" fill="#7a4a24" stroke={D} strokeWidth={1} />
      <path d="M8 30 Q8 14 30 14 Q52 14 52 30 Z" fill="#8a5a2c" stroke={D} strokeWidth={1} />
      <path d="M8 30 H52 M14 20 V52 M46 20 V52" stroke={m} strokeWidth={2.4} />
      <rect x="26" y="26" width="8" height="10" rx="1" fill={m} stroke={D} strokeWidth={0.8} />
      <circle cx="30" cy="31" r="1.4" fill={a} />
    </g>
  ),
  masterMerchant: (m, a) => (
    <g>
      <path d="M30 8 V52 M22 54 h16" stroke={m} strokeWidth={3} strokeLinecap="round" />
      <path d="M8 18 H52" stroke={m} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M10 18 L4 36 M10 18 L16 36 M50 18 L44 36 M50 18 L56 36" stroke={D} strokeWidth={0.7} />
      <path d="M2 36 Q10 44 18 36 Z M42 36 Q50 44 58 36 Z" fill={m} stroke={D} strokeWidth={0.9} />
      <circle cx="30" cy="8" r="3" fill={a} stroke={D} strokeWidth={0.7} />
    </g>
  ),
  merchantFleet: (m, a) => (
    <g>
      <path d="M6 40 H54 L46 52 H14 Z" fill="#7a4a24" stroke={D} strokeWidth={1} />
      <path d="M30 8 V40" stroke={D} strokeWidth={1.6} />
      <path d="M31 10 Q46 20 31 36 Z" fill="#f2ead6" stroke={D} strokeWidth={0.9} />
      <path d="M29 14 Q18 24 29 36 Z" fill={a} stroke={D} strokeWidth={0.9} />
      <path d="M30 8 l8 2 l-8 2" fill={m} />
      <path d="M2 56 q7 -3 14 0 t14 0 t14 0 t14 0" stroke="#bfe0ee" strokeWidth={1.4} fill="none" />
    </g>
  ),
  commercialHarbor: (m, a) => (
    <g>
      <circle cx="30" cy="10" r="4.4" fill="none" stroke={m} strokeWidth={2.6} />
      <path d="M30 14 V52 M20 22 H40" stroke={m} strokeWidth={3.4} strokeLinecap="round" />
      <path d="M10 36 Q12 52 30 52 Q48 52 50 36" fill="none" stroke={m} strokeWidth={3.4} strokeLinecap="round" />
      <path d="M6 38 l4 -6 l4 6 M46 38 l4 -6 l4 6" fill={m} stroke={D} strokeWidth={0.8} />
      <path d="M30 14 V52" stroke={a} strokeWidth={0.8} />
    </g>
  ),
  // --- Politics ------------------------------------------------------------
  bishop: (m, a) => (
    <g>
      <path d="M16 52 V26 Q16 10 30 4 Q44 10 44 26 V52 Z" fill="#f2ead6" stroke={D} strokeWidth={1} />
      <path d="M30 4 V52 M16 30 H44" stroke={m} strokeWidth={3} />
      <path d="M22 52 l-3 8 M38 52 l3 8" stroke={a} strokeWidth={3} />
      <path d="M30 18 v8 M26 22 h8" stroke={a} strokeWidth={1.6} />
    </g>
  ),
  constitution: (m, a) => (
    <g>
      <path d="M12 8 H48 V50 H12 Z" fill="#f4e8c8" stroke={D} strokeWidth={1} />
      <rect x="8" y="4" width="44" height="7" rx="3.5" fill="#d9c08a" stroke={D} strokeWidth={0.8} />
      <rect x="8" y="48" width="44" height="7" rx="3.5" fill="#d9c08a" stroke={D} strokeWidth={0.8} />
      <path d="M17 18 h26 M17 24 h26 M17 30 h20 M17 36 h24" stroke={D} strokeWidth={1} opacity={0.7} />
      <circle cx="40" cy="44" r="6" fill={a} stroke={D} strokeWidth={0.8} />
      <path d="M38 50 l-2 8 M42 50 l2 8" stroke={a} strokeWidth={2} />
      <circle cx="40" cy="44" r="3" fill="none" stroke={m} strokeWidth={0.8} />
    </g>
  ),
  deserter: (m, a) => (
    <g>
      <path d="M12 52 L30 24" stroke={m} strokeWidth={5} strokeLinecap="round" />
      <path d="M34 20 L48 4" stroke={m} strokeWidth={5} strokeLinecap="round" />
      <path d="M30 24 l3 -2 l-1 4 l3 -3" stroke={D} strokeWidth={1} fill="none" />
      <path d="M4 44 L18 58" stroke={a} strokeWidth={3.4} strokeLinecap="round" />
      <circle cx="9" cy="57" r="3" fill={a} stroke={D} strokeWidth={0.7} />
    </g>
  ),
  diplomat: (m, a) => (
    <g>
      <path d="M10 50 Q30 40 50 10" stroke="#6b4a24" strokeWidth={2.4} fill="none" />
      {[0, 1, 2, 3, 4].map((i) => {
        const x = 16 + i * 7.5;
        const y = 46 - i * 8.4;
        return (
          <g key={i}>
            <ellipse cx={x - 4} cy={y - 3} rx={2.6} ry={6} transform={`rotate(-50 ${x - 4} ${y - 3})`} fill={a} stroke={D} strokeWidth={0.6} />
            <ellipse cx={x + 3} cy={y + 3} rx={2.6} ry={6} transform={`rotate(40 ${x + 3} ${y + 3})`} fill={a} stroke={D} strokeWidth={0.6} />
          </g>
        );
      })}
      <circle cx="24" cy="38" r="2.4" fill={m} />
      <circle cx="40" cy="22" r="2.4" fill={m} />
    </g>
  ),
  intrigue: (m, a) => (
    <g>
      <path d="M4 22 Q30 12 56 22 Q56 40 40 42 Q32 42 30 34 Q28 42 20 42 Q4 40 4 22 Z" fill={a} stroke={D} strokeWidth={1} />
      <path d="M12 26 q6 -4 12 0 q-6 6 -12 0 Z M36 26 q6 -4 12 0 q-6 6 -12 0 Z" fill={D} />
      <path d="M4 22 Q30 12 56 22" stroke={m} strokeWidth={2} fill="none" />
      <path d="M56 22 q6 8 0 20 M4 22 q-4 10 2 18" stroke={m} strokeWidth={1.4} fill="none" />
      <path d="M30 42 V58" stroke="#6b4a24" strokeWidth={2.4} />
    </g>
  ),
  saboteur: (m, a) => (
    <g>
      <path d="M26 58 L22 28 H38 L34 58 Z" fill="#6b4a24" stroke={D} strokeWidth={1} />
      <rect x="20" y="24" width="20" height="6" rx="1.5" fill={m} stroke={D} strokeWidth={0.8} />
      <path d="M30 24 Q16 14 26 2 Q28 10 34 8 Q30 14 38 16 Q42 22 30 24 Z" fill="#e8822a" stroke="#7a2a10" strokeWidth={0.8} />
      <path d="M30 22 Q24 16 29 10 Q31 15 34 16 Q35 20 30 22 Z" fill="#ffd25a" />
      <path d="M44 10 l3 -3 M48 18 l4 -1 M12 14 l-3 -2" stroke={a} strokeWidth={1.4} strokeLinecap="round" />
    </g>
  ),
  spy: (m, a) => (
    <g>
      <path d="M2 30 Q30 4 58 30 Q30 56 2 30 Z" fill="#f2ead6" stroke={D} strokeWidth={1.2} />
      <circle cx="30" cy="30" r="12" fill={a} stroke={D} strokeWidth={1} />
      <circle cx="30" cy="30" r="5.4" fill={D} />
      <circle cx="26.5" cy="26.5" r="2.2" fill="#ffffff" />
      <path d="M2 30 Q30 4 58 30" stroke={m} strokeWidth={2} fill="none" />
      <path d="M8 18 l-4 -6 M18 11 l-2 -7 M30 8 V1 M42 11 l2 -7 M52 18 l4 -6" stroke={m} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  ),
  warlord: (m, a) => (
    <g>
      <path d="M8 8 L48 48 M52 8 L12 48" stroke={m} strokeWidth={4.4} strokeLinecap="round" />
      <path d="M8 8 L48 48 M52 8 L12 48" stroke="#ffffff" strokeWidth={0.8} opacity={0.6} />
      <path d="M40 46 l10 -10 M20 46 l-10 -10" stroke={a} strokeWidth={3.6} strokeLinecap="round" />
      <circle cx="53" cy="53" r="3.4" fill={a} stroke={D} strokeWidth={0.7} />
      <circle cx="7" cy="53" r="3.4" fill={a} stroke={D} strokeWidth={0.7} />
    </g>
  ),
  wedding: (m, a) => (
    <g>
      <circle cx="23" cy="34" r="14" fill="none" stroke={m} strokeWidth={5} />
      <circle cx="37" cy="34" r="14" fill="none" stroke={m} strokeWidth={5} />
      <circle cx="23" cy="34" r="14" fill="none" stroke={D} strokeWidth={0.6} />
      <path d="M33 10 l4 -6 l4 6 l-4 5 Z" fill={a} stroke={D} strokeWidth={0.8} />
    </g>
  ),
  // --- Science -------------------------------------------------------------
  alchemist: (m, a) => (
    <g>
      <path d="M24 4 H36 V20 L52 50 Q54 56 48 56 H12 Q6 56 8 50 L24 20 Z" fill="#dff1f4" fillOpacity={0.5} stroke={D} strokeWidth={1.2} />
      <path d="M14 40 H46 L50 50 Q52 54 48 54 H12 Q8 54 10 50 Z" fill={a} />
      <rect x="21" y="2" width="18" height="4" rx="1.5" fill={m} stroke={D} strokeWidth={0.8} />
      <circle cx="24" cy="46" r="2" fill="#ffffff" opacity={0.8} />
      <circle cx="34" cy="49" r="1.4" fill="#ffffff" opacity={0.8} />
      <circle cx="30" cy="34" r="1.6" fill={a} />
      <circle cx="33" cy="27" r="1.1" fill={a} />
    </g>
  ),
  crane: (m, a) => (
    <g>
      <path d="M10 56 L24 8 L38 56" fill="none" stroke="#7a4a24" strokeWidth={3.4} strokeLinejoin="round" />
      <path d="M24 8 L56 14" stroke="#7a4a24" strokeWidth={3} />
      <path d="M16 36 H32" stroke="#7a4a24" strokeWidth={2.4} />
      <path d="M52 14 V36" stroke={D} strokeWidth={0.9} />
      <path d="M52 36 q-4 0 -4 4 q0 4 4 4" stroke={m} strokeWidth={2} fill="none" />
      <rect x="44" y="46" width="14" height="10" fill={a} stroke={D} strokeWidth={0.8} />
      <circle cx="24" cy="8" r="3" fill={m} stroke={D} strokeWidth={0.7} />
    </g>
  ),
  engineer: (m, a) => (
    <g>
      <circle cx="30" cy="10" r="5" fill={m} stroke={D} strokeWidth={0.9} />
      <path d="M28 14 L12 56 M32 14 L48 56" stroke={m} strokeWidth={3.4} strokeLinecap="round" />
      <path d="M17 42 Q30 48 43 42" stroke={a} strokeWidth={2} fill="none" />
      <path d="M2 58 Q30 30 58 58" stroke={a} strokeWidth={1} strokeDasharray="2 2" fill="none" />
    </g>
  ),
  inventor: (m, a) => {
    const teeth = Array.from({ length: 10 }, (_, i) => {
      const t = (i / 10) * Math.PI * 2;
      const p = (r: number, d: number): string => `${30 + cos(t + d) * r} ${30 + sin(t + d) * r}`;
      return `M${p(19, -0.16)} L${p(26, -0.12)} L${p(26, 0.12)} L${p(19, 0.16)}`;
    }).join(" ");
    return (
      <g>
        <path d={teeth} fill={m} stroke={D} strokeWidth={0.8} />
        <circle cx="30" cy="30" r="20" fill={m} stroke={D} strokeWidth={1} />
        <circle cx="30" cy="30" r="12" fill="none" stroke={D} strokeWidth={0.8} />
        <circle cx="30" cy="30" r="5" fill={a} stroke={D} strokeWidth={0.8} />
        <path d="M30 18 V25 M30 35 V42 M18 30 H25 M35 30 H42" stroke={D} strokeWidth={1.4} />
      </g>
    );
  },
  irrigation: (m, a) => (
    <g>
      <path d="M30 2 Q44 22 44 32 a14 14 0 0 1 -28 0 Q16 22 30 2 Z" fill={a} stroke={D} strokeWidth={1} />
      <path d="M24 32 a6 6 0 0 0 6 6" stroke="#ffffff" strokeWidth={1.6} fill="none" opacity={0.8} />
      <path d="M2 52 q7 -4 14 0 t14 0 t14 0 t14 0 M6 58 q6 -3 12 0 t12 0 t12 0 t12 0" stroke={m} strokeWidth={2} fill="none" />
    </g>
  ),
  medicine: (m, a) => (
    <g>
      <path d="M8 30 H52 Q52 54 30 54 Q8 54 8 30 Z" fill="#cfc6b4" stroke={D} strokeWidth={1} />
      <path d="M8 30 H52" stroke={m} strokeWidth={2.6} />
      <path d="M34 34 L52 4" stroke="#8a7a66" strokeWidth={6} strokeLinecap="round" />
      <path d="M14 26 q4 -6 8 -2 q4 -6 8 0" fill={a} stroke={D} strokeWidth={0.7} />
      <path d="M30 40 v8 M26 44 h8" stroke={a} strokeWidth={2} />
    </g>
  ),
  mining: (m, a) => (
    <g>
      <path d="M14 56 L44 14" stroke="#7a4a24" strokeWidth={4} strokeLinecap="round" />
      <path d="M22 6 Q42 4 56 24 Q44 14 36 14 Q30 10 22 6 Z" fill={m} stroke={D} strokeWidth={1} />
      <path d="M2 52 l8 -10 l8 4 l4 8 Z" fill={a} stroke={D} strokeWidth={0.8} />
      <circle cx="10" cy="48" r="1.4" fill="#ffffff" />
    </g>
  ),
  printer: (m, a) => (
    <g>
      <path d="M30 14 Q18 8 4 10 V50 Q18 48 30 54 Q42 48 56 50 V10 Q42 8 30 14 Z" fill="#f4e8c8" stroke={D} strokeWidth={1.1} />
      <path d="M30 14 V54" stroke={D} strokeWidth={1} />
      <path d="M9 20 q9 -2 17 1 M9 26 q9 -2 17 1 M9 32 q9 -2 17 1 M9 38 q9 -2 13 1 M34 21 q9 -3 17 -1 M34 27 q9 -3 17 -1 M34 33 q9 -3 17 -1" stroke={D} strokeWidth={0.8} fill="none" opacity={0.7} />
      <rect x="35" y="36" width="8" height="10" fill={a} stroke={m} strokeWidth={1} />
      <path d="M4 50 Q18 48 30 54 Q42 48 56 50" stroke={m} strokeWidth={2} fill="none" />
    </g>
  ),
  roadBuilding: (m, a) => (
    <g>
      <path d="M8 58 Q24 40 28 30 Q30 22 30 14 H34 Q34 24 38 32 Q44 44 56 58 Z" fill="#c9b08a" stroke={D} strokeWidth={0.9} />
      <path d="M31 22 v4 M31 32 v5 M30 44 v6" stroke="#f2ead6" strokeWidth={1.6} />
      <path d="M12 4 V36" stroke="#7a4a24" strokeWidth={2.6} />
      <path d="M10 8 H26 l4 4 l-4 4 H10 Z" fill={a} stroke={D} strokeWidth={0.8} />
      <path d="M44 22 h12" stroke={m} strokeWidth={0} />
    </g>
  ),
  smith: (m, a) => (
    <g>
      <path d="M4 30 H42 Q52 30 56 24 Q54 36 44 38 H38 L42 48 H48 V54 H14 V48 H20 L24 38 H14 Q6 38 4 30 Z" fill="#5d6470" stroke={D} strokeWidth={1} />
      <path d="M6 31 H42" stroke="#c4cad4" strokeWidth={1.2} />
      <path d="M38 4 L24 22" stroke="#7a4a24" strokeWidth={3.4} strokeLinecap="round" />
      <rect x="14" y="16" width="16" height="9" rx="1.5" transform="rotate(-52 22 20)" fill={m} stroke={D} strokeWidth={0.8} />
      <path d="M44 16 l4 -4 M48 22 l5 -1 M40 12 l1 -5" stroke={a} strokeWidth={1.4} strokeLinecap="round" />
    </g>
  ),
  // --- War (Banner & Blade) ------------------------------------------------
  mercenaries: (m, a) => (
    <g>
      <path d="M8 50 L44 6" stroke="#7a4a24" strokeWidth={3} strokeLinecap="round" />
      <path d="M40 2 Q54 2 52 18 Q46 14 40 14 Q42 8 40 2 Z" fill="#c9ced8" stroke={D} strokeWidth={0.9} />
      <path d="M22 58 q-10 -2 -8 -14 q2 -7 9 -9 l-2 -4 h14 l-2 4 q7 2 9 9 q2 12 -8 14 Z" fill="#8a5a2c" stroke={D} strokeWidth={0.9} />
      <path d="M21 31 h14" stroke={m} strokeWidth={2.4} />
      <circle cx="28" cy="46" r="5.4" fill={m} stroke={D} strokeWidth={0.7} />
      <path d="M26 46 h4 M28 44 v4" stroke={a} strokeWidth={1.2} />
      <circle cx="50" cy="48" r="4" fill={m} stroke={D} strokeWidth={0.7} />
      <circle cx="46" cy="55" r="3.4" fill={m} stroke={D} strokeWidth={0.7} />
    </g>
  ),
  ceasefire: (m, a) => (
    <g>
      <path d="M12 58 V4" stroke="#7a4a24" strokeWidth={3} strokeLinecap="round" />
      <path d="M14 6 Q26 0 36 8 Q46 16 56 10 V34 Q46 40 36 32 Q26 24 14 30 Z" fill="#f6f2ea" stroke={D} strokeWidth={1} />
      <path d="M14 14 Q26 8 36 16 Q46 24 56 18" stroke="#cfc6b4" strokeWidth={0.8} fill="none" />
      <circle cx="12" cy="4" r="2.6" fill={m} stroke={D} strokeWidth={0.6} />
      <path d="M26 56 Q38 46 52 44" stroke="#6b4a24" strokeWidth={1.6} fill="none" />
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={32 + i * 7} cy={50 - i * 3} rx={2.2} ry={4.6} transform={`rotate(${-50 + i * 6} ${32 + i * 7} ${50 - i * 3})`} fill={a} stroke={D} strokeWidth={0.5} />
      ))}
    </g>
  ),
  sappers: (m, a) => (
    <g>
      <path d="M2 30 H58 V58 H2 Z" fill="#a8a094" stroke={D} strokeWidth={1} />
      <path d="M2 40 H58 M2 50 H58 M14 30 V40 M34 30 V40 M50 30 V40 M24 40 V50 M44 40 V50 M12 50 V58 M34 50 V58 M52 50 V58" stroke={D} strokeWidth={0.7} />
      <path d="M2 30 V22 h8 v8 M18 30 V22 h8 v8 M34 30 V22 h8 v8 M50 30 V22 h8 v8" fill="#a8a094" stroke={D} strokeWidth={1} />
      <path d="M22 58 Q22 40 30 40 Q38 40 38 58 Z" fill="#1a110a" />
      <path d="M26 26 L32 36 L28 38 L34 48 L30 50 L33 58" stroke="#1a110a" strokeWidth={1.6} fill="none" />
      <path d="M40 4 L52 18" stroke="#7a4a24" strokeWidth={3} strokeLinecap="round" />
      <path d="M34 4 Q44 -2 54 6 Q46 6 42 10 Q38 6 34 4 Z" fill={m} stroke={D} strokeWidth={0.8} />
      <path d="M8 16 l-3 -4 M14 12 l-1 -5" stroke={a} strokeWidth={1.4} strokeLinecap="round" />
    </g>
  ),
  ransom: (m, a) => (
    <g>
      <path d="M6 22 Q6 10 18 10 Q30 10 30 22" fill="none" stroke="#6d7480" strokeWidth={4} />
      <rect x="2" y="22" width="32" height="24" rx="3" fill="#8d929f" stroke={D} strokeWidth={1} />
      <circle cx="18" cy="32" r="3.4" fill={D} />
      <path d="M18 34 V41" stroke={D} strokeWidth={2.4} />
      <circle cx="46" cy="16" r="8" fill="none" stroke={m} strokeWidth={3.4} />
      <path d="M46 24 V56 M46 46 H54 M46 54 H52" stroke={m} strokeWidth={3.4} strokeLinecap="round" />
      <circle cx="46" cy="16" r="2.4" fill={a} />
      <circle cx="12" cy="54" r="4" fill={m} stroke={D} strokeWidth={0.7} />
      <circle cx="22" cy="55" r="4" fill={m} stroke={D} strokeWidth={0.7} />
    </g>
  ),
};

/** The medallion and glyph for one card, laid over its track's backdrop. */
export function progressScene(u: string, card: ProgressCard | WarCard, backdrop: Track | "war", accent: string): ReactElement {
  const glyph = (PROGRESS_GLYPHS as Record<string, Glyph | undefined>)[card];
  return (
    <g>
      {TRACK_BACKDROP[backdrop](u)}
      <defs>
        <radialGradient id={`${u}-medal`} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fbf3dc" />
          <stop offset="1" stopColor="#d9c69a" />
        </radialGradient>
        <linearGradient id={`${u}-m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.5" stopColor="#d6a83a" />
          <stop offset="1" stopColor="#7a5010" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="60" r="37" fill="#000" opacity={0.3} />
      <circle cx="50" cy="58" r="36" fill={`url(#${u}-m)`} stroke="#4a3010" strokeWidth={0.8} />
      <circle cx="50" cy="58" r="31" fill={`url(#${u}-medal)`} stroke={accent} strokeWidth={2.2} />
      {glyph && <g transform="translate(26 34) scale(0.8)">{glyph(`url(#${u}-m)`, accent)}</g>}
      <path d={glint(24, 30, 3)} fill="#fffbe6" />
    </g>
  );
}
