/**
 * Award cards (docs/card-art.md §10): the titles a player holds rather than
 * plays. Longest Road, Largest Army, the Harbormaster of the Wayfarers
 * variant and the battle honour of Banner & Blade.
 */

import type { ReactElement } from "react";
import { crownWreath } from "./emblems";
import { cloud, glint, peaks, ridge } from "./kit";

type Scene = (u: string) => ReactElement;

export type Award = "longestRoad" | "largestArmy" | "harbormaster" | "battleHonour";

export const AWARD_LABEL: Record<Award, string> = {
  longestRoad: "Longest Road",
  largestArmy: "Largest Army",
  harbormaster: "Harbormaster",
  battleHonour: "Battle Honour",
};

function gold(u: string): ReactElement {
  return (
    <linearGradient id={`${u}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fff2b0" />
      <stop offset="0.5" stopColor="#dcae40" />
      <stop offset="1" stopColor="#7a5010" />
    </linearGradient>
  );
}

function steel(u: string): ReactElement {
  return (
    <linearGradient id={`${u}-steel`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f1f3f7" />
      <stop offset="0.5" stopColor="#a9b0bc" />
      <stop offset="1" stopColor="#5d6470" />
    </linearGradient>
  );
}

// A road winding from the foreground through hills to a far castle.
const longestRoad: Scene = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7fb2dc" />
        <stop offset="1" stopColor="#f6e6c0" />
      </linearGradient>
      <linearGradient id={`${u}-road`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e2cfa4" />
        <stop offset="1" stopColor="#a8875a" />
      </linearGradient>
      {gold(u)}
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-sky)`} />
    <path d={cloud(56, 16, 30)} fill="#ffffff" opacity={0.9} />
    <path d={peaks(7, -4, 104, 52, 12, 22, 4).d} fill="#9fb0c4" />
    <g fill="#6f7890">
      <path d="M40 40 V28 h2 v-2 h2 v2 h2 v-2 h2 v2 h2 V40 Z" />
      <path d="M36 42 V34 h4 v8 Z M50 42 V34 h4 v8 Z" />
      <path d="M45 26 V20 l5 2 l-5 2" fill="#9b2226" />
    </g>
    <path d={ridge(11, -2, 102, 46, 4, 124, 4)} fill="#a5c878" />
    <path d={ridge(15, -2, 102, 64, 5, 124, 4)} fill="#86b45a" />
    <path d={ridge(19, -2, 102, 86, 5, 124, 4)} fill="#689a40" />
    <path d="M44 42 Q62 48 52 56 Q30 64 44 74 Q78 86 58 98 Q40 108 30 124 L84 124 Q88 108 76 96 Q62 84 56 76 Q44 66 60 58 Q72 50 48 42 Z" fill={`url(#${u}-road)`} stroke="#6b5434" strokeWidth={0.7} />
    <path d="M47 46 q8 4 4 8 M44 66 q-2 5 6 9 M64 92 q4 8 -6 16 M52 112 l-4 10" stroke="#f6ecd0" strokeWidth={1.1} strokeDasharray="3 3" fill="none" />
    <g>
      <path d="M12 124 V84 M26 124 V88" stroke="#5a3a1e" strokeWidth={2.6} />
      <path d="M8 86 Q19 76 30 90 L30 96 Q19 84 8 92 Z" fill="#9b2226" stroke="#4a0a08" strokeWidth={0.6} />
      <path d="M8 89 Q19 79 30 93" stroke={`url(#${u}-gold)`} strokeWidth={1} fill="none" />
    </g>
    <g>
      <path d="M80 122 v-12 q0 -6 6 -6 q6 0 6 6 v12 Z" fill="#c2bbac" stroke="#4a463e" strokeWidth={0.7} />
      <text x="86" y="116" textAnchor="middle" fontSize="6.5" fontWeight={700} fill="#4a463e" fontFamily="Georgia, serif">
        V
      </text>
    </g>
    <path d={glint(48, 22, 3)} fill="#fffbe6" />
  </g>
);

function spear(x: number, top: number, u: string, key: string): ReactElement {
  return (
    <g key={key}>
      <path d={`M${x} 124 V${top + 8}`} stroke="#5a3a1e" strokeWidth={1.6} />
      <path d={`M${x} ${top} l2.6 8 h-5.2 Z`} fill={`url(#${u}-steel)`} stroke="#2a2c33" strokeWidth={0.5} />
    </g>
  );
}

function helm(x: number, y: number, s: number, u: string, key: string): ReactElement {
  return (
    <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-10 14 V-2 Q-10 -12 0 -13 Q10 -12 10 -2 V14 Q5 18 0 18 Q-5 18 -10 14 Z" fill={`url(#${u}-steel)`} stroke="#2a2c33" strokeWidth={0.9} />
      <path d="M-8 1 H8" stroke="#16181d" strokeWidth={2.2} />
      <path d="M0 -9 V17" stroke="#6d7480" strokeWidth={1} />
      <path d="M-7 -6 Q-5 -10 -1 -11" stroke="#ffffff" strokeWidth={0.9} fill="none" opacity={0.8} />
      <path d="M-13 30 Q-13 16 0 18 Q13 16 13 30 Z" fill="#7a2a22" stroke="#3a0c08" strokeWidth={0.8} />
    </g>
  );
}

// A rank of helmed knights under raised spears and a war banner.
const largestArmy: Scene = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a2f52" />
        <stop offset="0.6" stopColor="#c45f3c" />
        <stop offset="1" stopColor="#f2b566" />
      </linearGradient>
      {gold(u)}
      {steel(u)}
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-sky)`} />
    <circle cx="50" cy="70" r="26" fill="#ffd98a" opacity={0.35} />
    <path d={ridge(27, -2, 102, 84, 4, 124, 4)} fill="#3a2230" />
    {[8, 20, 34, 66, 80, 92].map((x, i) => spear(x, 30 + (i % 3) * 7, u, `s${i}`))}
    <g>
      <path d="M50 124 V14" stroke="#5a3a1e" strokeWidth={2.2} />
      <path d="M51 16 H80 L72 28 L80 40 H51 Z" fill="#b3261e" stroke="#4a0a08" strokeWidth={0.8} />
      <path d="M58 23 l6 5 l-6 5 Z" fill={`url(#${u}-gold)`} />
      <path d="M51 18.5 H76 M51 37.5 H76" stroke={`url(#${u}-gold)`} strokeWidth={1} />
      <circle cx="50" cy="13" r="2.4" fill={`url(#${u}-gold)`} stroke="#4a3010" strokeWidth={0.5} />
    </g>
    {helm(22, 84, 0.9, u, "h1")}
    {helm(78, 84, 0.9, u, "h2")}
    {helm(50, 88, 1.25, u, "h3")}
    <rect x="-2" y="116" width="104" height="10" fill="#22141c" />
    <path d={`${glint(44, 78, 2.6)} ${glint(84, 34, 2)}`} fill="#fffbe6" />
  </g>
);

// A ship's wheel before a harbour with a lighthouse and a ship at anchor.
const harbormaster: Scene = (u) => {
  const spokes = Array.from({ length: 8 }, (_, i) => `rotate(${i * 45} 50 78)`);
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8cc4e0" />
          <stop offset="0.5" stopColor="#f3dcb0" />
          <stop offset="0.51" stopColor="#4f8fa8" />
          <stop offset="1" stopColor="#1f4a60" />
        </linearGradient>
        <linearGradient id={`${u}-wood`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b8824a" />
          <stop offset="1" stopColor="#5a3a1e" />
        </linearGradient>
        {gold(u)}
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <path d={cloud(8, 16, 26)} fill="#ffffff" opacity={0.85} />
      <path d="M-2 68 q8 -2 16 0 t16 0 t16 0 t16 0 t16 0 t24 0 M-2 80 q10 -2 20 0 t20 0 t20 0 t20 0 t24 0" stroke="#bfe0ee" strokeWidth={0.8} fill="none" opacity={0.55} />
      <g>
        <path d="M78 62 H96 L94 30 H80 Z" fill="#f2ead6" stroke="#4a463e" strokeWidth={0.7} />
        <path d="M79.2 50 H94.8 L94.4 42 H79.8 Z" fill="#b3261e" />
        <rect x="80" y="22" width="14" height="8" fill="#2a2c33" />
        <rect x="83" y="23.5" width="8" height="5" fill="#ffe58a" />
        <path d="M78 22 L87 14 L96 22 Z" fill="#b3261e" stroke="#4a0a08" strokeWidth={0.6} />
        <path d="M83 26 L40 14 L40 22 Z M91 26 L100 20 V30 Z" fill="#fff3b0" opacity={0.35} />
        <path d="M70 62 H102 V66 H70 Z" fill="#6b6a64" />
      </g>
      <g fill="#3a2a36">
        <path d="M8 62 h24 l-3 5 h-18 Z" />
        <path d="M20 62 V38" stroke="#3a2a36" strokeWidth={1} />
        <path d="M21 40 L32 58 H21 Z M19 42 L11 56 H19 Z" fill="#f2ead6" stroke="#3a2a36" strokeWidth={0.6} />
      </g>
      <ellipse cx="50" cy="112" rx="30" ry="4" fill="#06202c" opacity={0.5} />
      <g>
        {spokes.map((t) => (
          <g key={t} transform={t}>
            <rect x="48.4" y="42" width="3.2" height="36" fill={`url(#${u}-wood)`} stroke="#2a1a0e" strokeWidth={0.5} />
            <rect x="47.6" y="40" width="4.8" height="7" rx="2.2" fill={`url(#${u}-wood)`} stroke="#2a1a0e" strokeWidth={0.5} />
          </g>
        ))}
        <circle cx="50" cy="78" r="26" fill="none" stroke="#2a1a0e" strokeWidth={7.4} />
        <circle cx="50" cy="78" r="26" fill="none" stroke={`url(#${u}-wood)`} strokeWidth={6} />
        <circle cx="50" cy="78" r="23" fill="none" stroke={`url(#${u}-gold)`} strokeWidth={0.9} />
        <circle cx="50" cy="78" r="8.5" fill={`url(#${u}-gold)`} stroke="#4a3010" strokeWidth={0.8} />
        <path d="M50 73 v10 M46.5 75.5 h7 M45.5 80 q4.5 4.5 9 0" stroke="#4a3010" strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <path d="M30 62 a26 26 0 0 1 12 -9" stroke="#f6dcae" strokeWidth={1.2} fill="none" opacity={0.7} />
      </g>
      <path d={`${glint(30, 56, 2.6)} ${glint(87, 26, 3)}`} fill="#fffbe6" />
    </g>
  );
};

// A medal on a ribbon: crossed swords in a wreath, over a battlefield at dawn.
const battleHonour: Scene = (u) => (
  <g>
    <defs>
      <radialGradient id={`${u}-bg`} cx="0.5" cy="0.55" r="0.75">
        <stop offset="0" stopColor="#f0c070" />
        <stop offset="0.55" stopColor="#8a3a2a" />
        <stop offset="1" stopColor="#2a1018" />
      </radialGradient>
      {gold(u)}
      {steel(u)}
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-bg)`} />
    <path d={ridge(33, -2, 102, 104, 3, 124, 4)} fill="#22101a" />
    <g fill="#22101a">
      <path d="M8 104 V84 M14 104 V88 M88 104 V82 M94 104 V90" stroke="#22101a" strokeWidth={1.2} />
      <path d="M8 84 l8 3 l-8 3 Z M88 82 l-8 3 l8 3 Z" fill="#9b2226" />
    </g>
    <path d="M36 0 L46 0 L54 34 L42 38 Z" fill="#9b2226" stroke="#4a0a08" strokeWidth={0.6} />
    <path d="M64 0 L54 0 L46 34 L58 38 Z" fill="#b3302a" stroke="#4a0a08" strokeWidth={0.6} />
    <path d="M39 0 L47 36 M61 0 L53 36" stroke={`url(#${u}-gold)`} strokeWidth={1} />
    <circle cx="50" cy="68" r="31" fill="#000" opacity={0.3} />
    <circle cx="50" cy="66" r="30" fill={`url(#${u}-gold)`} stroke="#4a3010" strokeWidth={1} />
    <circle cx="50" cy="66" r="25.5" fill="#6e1410" stroke="#4a3010" strokeWidth={0.8} />
    <g strokeLinecap="round">
      <path d="M34 50 L66 82 M66 50 L34 82" stroke="#16181d" strokeWidth={4.6} />
      <path d="M34 50 L66 82 M66 50 L34 82" stroke={`url(#${u}-steel)`} strokeWidth={3} />
      <path d="M57 80 L64 73 M43 80 L36 73" stroke={`url(#${u}-gold)`} strokeWidth={3} />
    </g>
    <g transform="translate(35 45) scale(0.5)">{crownWreath(u, "top")}</g>
    <path d={`${glint(30, 46, 3.4)} ${glint(74, 88, 2.4)}`} fill="#fffbe6" />
  </g>
);

export const AWARD_SCENES: Record<Award, Scene> = { longestRoad, largestArmy, harbormaster, battleHonour };
