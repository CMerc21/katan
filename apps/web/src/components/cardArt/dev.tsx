/**
 * Development card illustrations (docs/card-art.md §4): one scene per card,
 * each built round a single emblem large enough to read at tray size.
 */

import type { ReactElement } from "react";
import type { DevCardType } from "@katan/engine";
import { cos, glint, peaks, ridge, seq, sin } from "./kit";

type Scene = (u: string) => ReactElement;

function metal(u: string, name: string, light: string, mid: string, dark: string): ReactElement {
  return (
    <linearGradient id={`${u}-${name}`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={light} />
      <stop offset="0.5" stopColor={mid} />
      <stop offset="1" stopColor={dark} />
    </linearGradient>
  );
}

function rays(cx: number, cy: number, n: number, r: number): string {
  return Array.from({ length: n }, (_, i) => {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + Math.PI / n / 1.6;
    return `M${cx} ${cy} L${cx + cos(a0) * r} ${cy + sin(a0) * r} L${cx + cos(a1) * r} ${cy + sin(a1) * r} Z`;
  }).join(" ");
}

function sword(u: string, angle: number): ReactElement {
  return (
    <g transform={`translate(50 74) rotate(${angle})`}>
      <path d="M-2.4 -48 L0 -54 L2.4 -48 L2.4 18 L-2.4 18 Z" fill={`url(#${u}-steel)`} stroke="#2a2c33" strokeWidth={0.6} />
      <path d="M0 -50 V16" stroke="#ffffff" strokeWidth={0.5} opacity={0.6} />
      <rect x="-10" y="18" width="20" height="3.4" rx="1.4" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.5} />
      <rect x="-1.6" y="21.4" width="3.2" height="9" fill="#4a2a18" />
      <circle cx="0" cy="32.5" r="2.6" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.5} />
    </g>
  );
}

const knight: Scene = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b2350" />
        <stop offset="0.6" stopColor="#c0583a" />
        <stop offset="1" stopColor="#f0b060" />
      </linearGradient>
      {metal(u, "steel", "#eef1f6", "#a4abb8", "#5d6470")}
      {metal(u, "gold", "#fbe7a0", "#d6a83a", "#8a5d14")}
      <linearGradient id={`${u}-shield`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#c8372a" />
        <stop offset="1" stopColor="#6e1410" />
      </linearGradient>
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-sky)`} />
    <path d={ridge(81, -2, 102, 92, 4, 124, 4)} fill="#2a1a26" />
    <g fill="#1c1220">
      <path d="M6 92 V70 h4 v-4 h3 v4 h3 v-4 h3 v4 h4 V92 Z" />
      <path d="M76 92 V64 h4 v-4 h3 v4 h3 v-4 h3 v4 h4 V92 Z" />
      <path d="M23 92 V78 H76 V92 Z" />
      <path d="M86 60 V48 l8 3 l-8 3" fill="#9b2226" />
      <path d="M86 60 V46" stroke="#1c1220" strokeWidth={0.8} />
    </g>
    {sword(u, -38)}
    {sword(u, 38)}
    <path d="M28 56 H72 V82 Q72 104 50 116 Q28 104 28 82 Z" fill={`url(#${u}-shield)`} stroke={`url(#${u}-gold)`} strokeWidth={2.4} />
    <path d="M28 56 H72 V82 Q72 104 50 116 Q28 104 28 82 Z" fill="none" stroke="#3a0c08" strokeWidth={0.6} />
    <path d="M30 86 L50 72 L70 86 L70 94 L50 80 L30 94 Z" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.5} />
    <path d="M50 92 l2 4.5 h5 l-4 3 l1.6 5 l-4.6 -3 l-4.6 3 l1.6 -5 l-4 -3 h5 Z" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.4} />
    <path d="M32 60 Q40 58 46 62" stroke="#ff9a8a" strokeWidth={0.9} fill="none" opacity={0.7} />
    <g>
      <path d="M50 14 q-2 -10 10 -12 q-4 6 2 10 q-6 0 -12 2" fill="#c8372a" stroke="#5a0c08" strokeWidth={0.5} />
      <path d="M36 50 V28 Q36 16 50 15 Q64 16 64 28 V50 Q57 55 50 55 Q43 55 36 50 Z" fill={`url(#${u}-steel)`} stroke="#2a2c33" strokeWidth={0.9} />
      <path d="M38 34 H62" stroke="#1a1c22" strokeWidth={2.6} />
      <path d="M50 20 V54" stroke="#6d7480" strokeWidth={1.2} />
      <path d="M43 42 h2 M43 46 h2 M55 42 h2 M55 46 h2" stroke="#1a1c22" strokeWidth={1.2} />
      <path d="M40 24 Q42 19 47 18" stroke="#ffffff" strokeWidth={1.1} fill="none" opacity={0.8} />
      <path d="M36 50 Q50 58 64 50" stroke={`url(#${u}-gold)`} strokeWidth={1.8} fill="none" />
    </g>
  </g>
);

const victoryPoint: Scene = (u) => {
  const leaves = (side: 1 | -1): ReactElement[] =>
    Array.from({ length: 10 }, (_, i) => {
      const deg = 90 + side * (24 + i * 15);
      const t = (deg * Math.PI) / 180;
      const x = 50 + cos(t) * 30;
      const y = 72 + sin(t) * 30;
      const rot = deg + 90 + side * 35;
      return <ellipse key={`${side}${i}`} cx={x} cy={y} rx={3.2} ry={7.5} transform={`rotate(${rot} ${x} ${y})`} fill={i % 2 ? "#6f9a3d" : "#557d2c"} stroke="#2e4a16" strokeWidth={0.5} />;
    });
  return (
    <g>
      <defs>
        <radialGradient id={`${u}-bg`} cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor="#fbe3a0" />
          <stop offset="0.6" stopColor="#d79a3a" />
          <stop offset="1" stopColor="#7a3a14" />
        </radialGradient>
        {metal(u, "gold", "#fff2b0", "#e2b444", "#8a5d14")}
        <linearGradient id={`${u}-cushion`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c8372a" />
          <stop offset="1" stopColor="#6e1410" />
        </linearGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-bg)`} />
      <path d={rays(50, 66, 18, 110)} fill="#fff6d0" opacity={0.25} />
      <path d="M50 102 m-30 -30 a30 30 0 0 0 60 0" stroke="#3e5a1e" strokeWidth={1.4} fill="none" opacity={0.8} transform="rotate(0)" />
      {leaves(1)}
      {leaves(-1)}
      <path d="M44 100 q6 6 12 0 l-2 8 l-4 -3 l-4 3 Z" fill="#9b2226" stroke="#5a0c08" strokeWidth={0.5} />
      <ellipse cx="50" cy="84" rx="22" ry="7" fill={`url(#${u}-cushion)`} stroke="#4a0a08" strokeWidth={0.7} />
      <path d="M28 84 l-4 4 M72 84 l4 4" stroke="#e2b444" strokeWidth={1.4} />
      <g>
        <path d="M32 80 L30 56 L40 66 L50 48 L60 66 L70 56 L68 80 Z" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.9} strokeLinejoin="round" />
        <rect x="31" y="74" width="38" height="8" rx="1.5" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.8} />
        <circle cx="50" cy="78" r="2.6" fill="#9b2226" stroke="#4a0a08" strokeWidth={0.5} />
        <circle cx="40" cy="78" r="2" fill="#2a5a9b" stroke="#0a1a3a" strokeWidth={0.5} />
        <circle cx="60" cy="78" r="2" fill="#2a8a4a" stroke="#0a3a1a" strokeWidth={0.5} />
        <circle cx="50" cy="47" r="2.6" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.6} />
        <circle cx="30" cy="55" r="2" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.6} />
        <circle cx="70" cy="55" r="2" fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.6} />
        <path d="M35 72 L34 60" stroke="#fff8d8" strokeWidth={1.2} opacity={0.8} />
      </g>
      <path d={`${glint(28, 40, 4)} ${glint(74, 36, 3)} ${glint(80, 96, 2.6)} ${glint(22, 98, 2.4)}`} fill="#fffbe6" />
    </g>
  );
};

const roadBuilding: Scene = (u) => {
  const r = seq(19);
  const cobbles = Array.from({ length: 34 }, () => {
    const t = r();
    const y = 70 + t * t * 54;
    const half = 3 + t * t * 26;
    const x = 52 - t * 6 + (r() - 0.5) * 2 * half * 0.85;
    const s = 0.8 + t * 3;
    return `M${x - s} ${y} q${s} ${-s * 0.6} ${s * 2} 0 q${-s} ${s * 0.6} ${-s * 2} 0 Z`;
  }).join(" ");
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fcbe6" />
          <stop offset="1" stopColor="#f0e6c8" />
        </linearGradient>
        <linearGradient id={`${u}-road`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9b08a" />
          <stop offset="1" stopColor="#8a6e4a" />
        </linearGradient>
        {metal(u, "wood", "#b07a46", "#8a5a30", "#5a3a1e")}
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <path d={peaks(13, -4, 104, 66, 10, 18, 3).d} fill="#9fb0c0" />
      <path d={ridge(29, -2, 102, 68, 5, 124, 4)} fill="#8fbd66" />
      <path d={ridge(33, -2, 102, 84, 6, 124, 4)} fill="#6f9f48" />
      <path d="M50 66 Q56 72 48 80 Q36 96 22 124 L86 124 Q66 98 60 84 Q56 74 52 66 Z" fill={`url(#${u}-road)`} />
      <path d={cobbles} fill="#a48a64" stroke="#6b5434" strokeWidth={0.3} />
      <path d="M50 66 Q56 72 48 80 Q36 96 22 124 M52 66 Q56 74 60 84 Q66 98 86 124" stroke="#5a4428" strokeWidth={0.8} fill="none" />
      <path d="M48 64 h6 v3 h-6 Z M46 62 l5 -4 l5 4 Z" fill="#7a5a3a" />
      <g>
        <rect x="16" y="40" width="4.6" height="70" fill={`url(#${u}-wood)`} stroke="#2a1a0e" strokeWidth={0.6} />
        <path d="M14 46 H40 l6 5 l-6 5 H14 Z" fill={`url(#${u}-wood)`} stroke="#2a1a0e" strokeWidth={0.7} />
        <path d="M24 62 H2 l-5 4.5 l5 4.5 H24 Z" fill={`url(#${u}-wood)`} stroke="#2a1a0e" strokeWidth={0.7} />
        <path d="M18 49 h18 M18 53 h14 M4 65 h16 M6 68.5 h12" stroke="#3a2412" strokeWidth={0.8} opacity={0.7} />
      </g>
      <g>
        <path d="M70 116 L84 56" stroke="#7a5230" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M82 52 h6" stroke="#5a3a1e" strokeWidth={2.6} strokeLinecap="round" />
        <path d="M66 112 q-1 10 6 11 q7 -1 6 -10 l-5 -4 Z" fill="#9aa1ad" stroke="#3a3c44" strokeWidth={0.7} transform="rotate(13 72 112)" />
      </g>
      <g>
        <path d="M80 114 v-10 q0 -6 6 -6 q6 0 6 6 v10 Z" fill="#b2ab9c" stroke="#4a463e" strokeWidth={0.7} />
        <text x="86" y="109" textAnchor="middle" fontSize="6" fontWeight={700} fill="#4a463e" fontFamily="Georgia, serif">
          II
        </text>
      </g>
    </g>
  );
};

const invention: Scene = (u) => {
  const teeth = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const c = (rad: number, da: number): string => `${76 + cos(a + da) * rad} ${30 + sin(a + da) * rad}`;
    return `M${c(15, -0.12)} L${c(19, -0.08)} L${c(19, 0.08)} L${c(15, 0.12)}`;
  }).join(" ");
  return (
    <g>
      <defs>
        <radialGradient id={`${u}-bg`} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0" stopColor="#3f6a78" />
          <stop offset="1" stopColor="#14232a" />
        </radialGradient>
        {metal(u, "brass", "#fbe7a0", "#c99a3a", "#6b4510")}
        <radialGradient id={`${u}-globe`} cx="0.35" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#bfe3f0" />
          <stop offset="0.5" stopColor="#4a8db0" />
          <stop offset="1" stopColor="#1a3f5a" />
        </radialGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-bg)`} />
      <g stroke="#9ec9d6" strokeWidth={0.5} fill="none" opacity={0.35}>
        <circle cx="22" cy="26" r="14" />
        <path d="M8 26 H36 M22 12 V40 M12 16 L32 36" />
        <path d="M6 96 l20 -16 l10 12 Z" />
        <path d="M70 100 q10 -10 22 0" />
      </g>
      <g opacity={0.7}>
        <circle cx="76" cy="30" r="15" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.6} />
        <path d={teeth} fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.6} />
        <circle cx="76" cy="30" r="5" fill="#14232a" />
      </g>
      <path d="M40 108 h20 l-3 -6 h-14 Z" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.7} />
      <rect x="47.5" y="86" width="5" height="17" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.6} />
      <ellipse cx="50" cy="110" rx="18" ry="3" fill="#000" opacity={0.4} />
      <circle cx="50" cy="60" r="10" fill={`url(#${u}-globe)`} stroke="#0e2234" strokeWidth={0.6} />
      <path d="M44 56 q4 -3 7 0 q3 4 7 1 M43 63 q5 3 9 0" stroke="#7aa65a" strokeWidth={1.4} fill="none" />
      <g fill="none" stroke={`url(#${u}-brass)`} strokeWidth={2.6}>
        <circle cx="50" cy="60" r="27" />
        <ellipse cx="50" cy="60" rx="27" ry="9" transform="rotate(-24 50 60)" />
        <ellipse cx="50" cy="60" rx="9" ry="27" transform="rotate(-24 50 60)" />
        <ellipse cx="50" cy="60" rx="27" ry="14" transform="rotate(30 50 60)" />
      </g>
      <g fill="none" stroke="#4a3010" strokeWidth={0.5}>
        <circle cx="50" cy="60" r="28.3" />
        <circle cx="50" cy="60" r="25.7" />
      </g>
      <path d="M50 31 V89" stroke="#6b4510" strokeWidth={1.2} />
      <circle cx="50" cy="31" r="2.4" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.5} />
      <path d="M30 44 a27 27 0 0 1 14 -10" stroke="#fff6c8" strokeWidth={1.2} fill="none" opacity={0.8} />
      <path d={`${glint(28, 40, 3)} ${glint(78, 78, 2.4)}`} fill="#fff6c8" />
    </g>
  );
};

const monopoly: Scene = (u) => {
  const pile = Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx={14 + (i % 3) * 4.5 + Math.floor(i / 3) * 2} cy={73 - Math.floor(i / 3) * 2.4} rx={5} ry={1.8} fill={`url(#${u}-gold)`} stroke="#5a3a0c" strokeWidth={0.4} />);
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2d9a8" />
          <stop offset="1" stopColor="#c89a62" />
        </linearGradient>
        {metal(u, "gold", "#fff2b0", "#d9a83a", "#7a5010")}
        {metal(u, "brass", "#f6dc90", "#b88a30", "#5a3a0c")}
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <g>
        <path d="M-2 40 H34 L30 50 H2 Z" fill="#9b2226" />
        <path d="M2 40 l4 10 M10 40 l3 10 M18 40 l2 10 M26 40 l1 10" stroke="#f2ead6" strokeWidth={3} />
        <rect x="2" y="50" width="28" height="30" fill="#6b4a2c" />
        <path d="M66 36 H102 L98 46 H70 Z" fill="#2a5a8f" />
        <path d="M70 36 l3 10 M78 36 l2 10 M86 36 l2 10 M94 36 l1 10" stroke="#f2ead6" strokeWidth={3} />
        <rect x="70" y="46" width="28" height="34" fill="#6b4a2c" />
        <path d="M4 60 h24 M72 58 h24" stroke="#3a2412" strokeWidth={0.8} />
        <circle cx="10" cy="57" r="2.4" fill="#d9a642" />
        <circle cx="16" cy="57" r="2.4" fill="#c4613a" />
        <circle cx="80" cy="55" r="2.4" fill="#a5b95e" />
        <circle cx="88" cy="55" r="2.4" fill="#7d8089" />
      </g>
      <rect x="-2" y="96" width="104" height="30" fill="#7a5532" />
      <path d="M-2 96 H102" stroke="#3a2412" strokeWidth={1} />
      <ellipse cx="50" cy="104" rx="30" ry="3.6" fill="#2a1a0e" opacity={0.45} />
      <path d="M38 102 h24 l-4 -5 h-16 Z" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.7} />
      <rect x="48" y="30" width="4" height="68" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.6} />
      <circle cx="50" cy="28" r="3.6" fill={`url(#${u}-gold)`} stroke="#4a3010" strokeWidth={0.6} />
      <path d="M18.7 42.7 L81.3 29.3" stroke={`url(#${u}-brass)`} strokeWidth={4} strokeLinecap="round" />
      <path d="M18.7 42.7 L81.3 29.3" stroke="#4a3010" strokeWidth={0.5} />
      <path d="M18.7 43 L8 74 M18.7 43 L29.4 74 M81.3 30 L70.6 60 M81.3 30 L92 60" stroke="#5a3a0c" strokeWidth={0.6} />
      <path d="M6 74 Q18.7 84 31.4 74 Z" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.7} />
      {pile}
      <path d="M68.6 60 Q81.3 70 94 60 Z" fill={`url(#${u}-brass)`} stroke="#4a3010" strokeWidth={0.7} />
      <g>
        <path d="M60 100 q-10 -2 -8 -14 q2 -8 10 -10 l-2 -4 h10 l-2 4 q8 2 10 10 q2 12 -8 14 Z" fill="#8a5a2c" stroke="#3a2010" strokeWidth={0.8} />
        <path d="M60 76 h10" stroke="#c9a227" strokeWidth={1.6} />
        <text x="65" y="94" textAnchor="middle" fontSize="9" fontWeight={700} fill="#e7c36a" fontFamily="Georgia, serif">
          ¤
        </text>
      </g>
      <path d={`${glint(30, 74, 2.6)} ${glint(84, 62, 2)}`} fill="#fffbe6" />
    </g>
  );
};

export const DEV_SCENES: Record<DevCardType, Scene> = { knight, victoryPoint, roadBuilding, invention, monopoly };
