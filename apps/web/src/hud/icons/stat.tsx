/**
 * Coloured glyphs for the player banners (docs/card-art.md §7). The rail and
 * buttons keep the monochrome set in ./index; the banners read from across
 * the table, so their stats get small painted icons instead. Roads take the
 * banner's player colour through `var(--player)`.
 */

import type { ReactElement } from "react";
import { Icon, type IconName } from "./index";

const O = "#1a110a";

const GLYPHS: Partial<Record<IconName, ReactElement>> = {
  road: (
    <g>
      <rect x="2" y="9" width="20" height="6" rx="1.6" transform="rotate(-28 12 12)" fill="var(--player, #c0392b)" stroke={O} strokeWidth={1.2} />
      <path d="M6 15.5 L18 9" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={1} transform="translate(0 -1.6)" />
    </g>
  ),
  army: (
    <g strokeLinecap="round">
      <path d="M4 4 L18 18 M20 4 L6 18" stroke={O} strokeWidth={3.6} />
      <path d="M4 4 L18 18 M20 4 L6 18" stroke="#d7dce4" strokeWidth={2} />
      <path d="M14.5 19.5 L19.5 14.5 M4.5 14.5 L9.5 19.5" stroke="#d6a83a" strokeWidth={2.4} />
      <circle cx="20.5" cy="20.5" r="1.8" fill="#d6a83a" stroke={O} strokeWidth={0.8} />
      <circle cx="3.5" cy="20.5" r="1.8" fill="#d6a83a" stroke={O} strokeWidth={0.8} />
    </g>
  ),
  knight: (
    <g>
      <path d="M12 2 q-1 -1.5 3 -1.8 q-1 1.6 0 2.6 Z" fill="#c8372a" />
      <path d="M5 20 V10 Q5 3 12 3 Q19 3 19 10 V20 Q15 22 12 22 Q9 22 5 20 Z" fill="#c9ced8" stroke={O} strokeWidth={1.2} />
      <path d="M6 11 H18" stroke={O} strokeWidth={2} />
      <path d="M12 4 V21" stroke="#7d8490" strokeWidth={1} />
      <path d="M8 7 Q9 5 11 4.6" stroke="#ffffff" strokeWidth={1} fill="none" />
    </g>
  ),
  shield: (
    <g>
      <path d="M4 3 H20 V11 Q20 18 12 22 Q4 18 4 11 Z" fill="#b3302a" stroke={O} strokeWidth={1.2} />
      <path d="M4 12 L12 7 L20 12 V15 L12 10 L4 15 Z" fill="#e2b444" />
      <path d="M4 3 H20" stroke="#e2b444" strokeWidth={1.4} />
    </g>
  ),
  card: (
    <g>
      <rect x="5" y="2" width="14" height="20" rx="2" fill="#6b3a1c" stroke={O} strokeWidth={1.2} />
      <rect x="7" y="4" width="10" height="16" rx="1" fill="none" stroke="#d4ad4a" strokeWidth={0.8} />
      <path d="M12 8 l3.4 2 v4 l-3.4 2 l-3.4 -2 v-4 Z" fill="#d4ad4a" stroke={O} strokeWidth={0.6} />
    </g>
  ),
  cards: (
    <g>
      <rect x="3" y="4" width="12" height="17" rx="1.8" transform="rotate(-14 9 12)" fill="#e9dcc0" stroke={O} strokeWidth={1.1} />
      <rect x="9" y="3" width="12" height="17" rx="1.8" transform="rotate(10 15 12)" fill="#f4ead2" stroke={O} strokeWidth={1.1} />
      <rect x="11" y="6" width="8" height="7" rx="1" transform="rotate(10 15 12)" fill="#6f9a3d" />
      <path d="M11 15.5 h7" transform="rotate(10 15 12)" stroke="#8a6a3a" strokeWidth={1} />
    </g>
  ),
};

/** A painted banner glyph where one exists, else the monochrome icon. */
export function StatGlyph({ name, size = 18 }: { name: IconName; size?: number }) {
  const g = GLYPHS[name];
  if (!g) return <Icon name={name} size={size} />;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden focusable="false" data-icon={name} className="hud-glyph">
      {g}
    </svg>
  );
}
