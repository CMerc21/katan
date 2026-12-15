/**
 * Resource and commodity card illustrations (docs/card-art.md §2, §3). Each
 * scene draws in a 100 × 124 box: a landscape that says where the material
 * comes from, and the material itself, large, in the middle. `u` is the
 * card's id prefix for gradients.
 */

import type { ReactElement } from "react";
import type { Commodity, Resource } from "@katan/engine";
import { circle, cloud, cos, glint, peaks, pineRow, ridge, seq, sin, tuft } from "./kit";

type Scene = (u: string) => ReactElement;

// ---------------------------------------------------------------------------
// Wood: a pile of cut logs in a pine forest.

function logBody(cx: number, cy: number, r: number, dx: number, dy: number, fill: string): ReactElement {
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * r;
  const ny = (dx / len) * r;
  const d = `M${cx + nx} ${cy + ny} L${cx + dx + nx} ${cy + dy + ny} A${r} ${r} 0 0 0 ${cx + dx - nx} ${cy + dy - ny} L${cx - nx} ${cy - ny} Z`;
  const lines = [-0.6, -0.15, 0.35, 0.75].map((t, i) => `M${cx + nx * t + dx * 0.05} ${cy + ny * t + dy * 0.05} l${dx * (0.6 + (i % 2) * 0.3)} ${dy * (0.6 + (i % 2) * 0.3)}`).join(" ");
  return (
    <g>
      <path d={d} fill={fill} stroke="#24160c" strokeWidth={0.9} />
      <path d={lines} stroke="#2a1a0e" strokeWidth={0.7} opacity={0.55} fill="none" />
    </g>
  );
}

function logEnd(u: string, cx: number, cy: number, r: number, seed: number): ReactElement {
  const rr = seq(seed);
  const rings = [0.22, 0.42, 0.6, 0.76].map((k) => circle(cx + (rr() - 0.5) * 0.8, cy + (rr() - 0.5) * 0.8, r * k)).join(" ");
  const a = rr() * Math.PI * 2;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#3d2614" />
      <circle cx={cx} cy={cy} r={r * 0.88} fill={`url(#${u}-grain)`} />
      <path d={rings} fill="none" stroke="#a8743d" strokeWidth={0.6} opacity={0.75} />
      <path d={`M${cx} ${cy} l${cos(a) * r * 0.8} ${sin(a) * r * 0.8}`} stroke="#6b4422" strokeWidth={0.8} />
      <circle cx={cx} cy={cy} r={0.9} fill="#7a4e26" />
    </g>
  );
}

const wood: Scene = (u) => {
  const pile: [number, number][] = [
    [27, 101],
    [50, 101],
    [73, 101],
    [38.5, 81],
    [61.5, 81],
    [50, 61],
  ];
  const r = 11.5;
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dfa4" />
          <stop offset="0.55" stopColor="#c9dcb6" />
          <stop offset="1" stopColor="#8fae8a" />
        </linearGradient>
        <radialGradient id={`${u}-grain`} cx="0.45" cy="0.4" r="0.65">
          <stop offset="0" stopColor="#f3d29a" />
          <stop offset="0.7" stopColor="#d9a463" />
          <stop offset="1" stopColor="#b07a42" />
        </radialGradient>
        <linearGradient id={`${u}-bark`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a5230" />
          <stop offset="1" stopColor="#4a2f18" />
        </linearGradient>
        <linearGradient id={`${u}-ground`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f7f3a" />
          <stop offset="1" stopColor="#2f4a22" />
        </linearGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <circle cx="74" cy="22" r="16" fill="#fff6d6" opacity={0.55} />
      <path d="M58 0 L72 0 L40 124 L14 124 Z M82 0 L90 0 L72 124 L58 124 Z" fill="#fff8dc" opacity={0.14} />
      <path d={pineRow(11, -4, 104, 60, 16, 24, 7)} fill="#86a493" />
      <path d={pineRow(23, -6, 106, 72, 24, 36, 9)} fill="#4f7a5c" />
      <path d={pineRow(37, -10, 110, 84, 34, 50, 13)} fill="#2f5139" />
      <path d={ridge(5, -2, 102, 86, 3, 124)} fill={`url(#${u}-ground)`} />
      <ellipse cx="50" cy="113" rx="40" ry="5" fill="#1d2c14" opacity={0.45} />
      {pile.map(([x, y]) => (
        <g key={`b${x}-${y}`}>{logBody(x, y, r, 16, -10, `url(#${u}-bark)`)}</g>
      ))}
      {pile.map(([x, y], i) => (
        <g key={`e${x}-${y}`}>{logEnd(u, x, y, r, 101 + i * 7)}</g>
      ))}
      <path d={`${tuft(8, 116, 10, -1)} ${tuft(16, 119, 8)} ${tuft(88, 117, 11, 1)} ${tuft(94, 120, 7)}`} stroke="#6f9a3d" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <path d="M4 112 q6 -8 12 -2 M90 110 q5 -7 9 -1" stroke="#8cb556" strokeWidth={1} fill="none" />
    </g>
  );
};

// ---------------------------------------------------------------------------
// Clay: a stack of fired bricks below terraced clay hills and a kiln.

function brick(x: number, y: number, w: number, h: number, dx: number, dy: number, u: string, key: string): ReactElement {
  return (
    <g key={key}>
      <path d={`M${x} ${y - h} l${dx} ${dy} h${w} l${-dx} ${-dy} Z`} fill={`url(#${u}-btop)`} stroke="#4a1e10" strokeWidth={0.8} strokeLinejoin="round" />
      <path d={`M${x + w} ${y - h} l${dx} ${dy} v${h} l${-dx} ${-dy} Z`} fill="#7c2f1a" stroke="#4a1e10" strokeWidth={0.8} strokeLinejoin="round" />
      <rect x={x} y={y - h} width={w} height={h} fill={`url(#${u}-bfront)`} stroke="#4a1e10" strokeWidth={0.8} />
      <path d={`M${x + 3} ${y - h + 3} h${w * 0.5} M${x + w * 0.45} ${y - 3} h${w * 0.4}`} stroke="#e4936b" strokeWidth={0.7} opacity={0.7} />
      <circle cx={x + w * 0.25} cy={y - h * 0.4} r={0.6} fill="#5a2312" />
      <circle cx={x + w * 0.7} cy={y - h * 0.6} r={0.5} fill="#5a2312" />
    </g>
  );
}

const clay: Scene = (u) => {
  const w = 26;
  const h = 11;
  const dx = 8;
  const dy = -6;
  const rows: [number, number][] = [
    [9, 110],
    [35, 110],
    [61, 110],
    [22, 99],
    [48, 99],
    [35, 88],
  ];
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7d9a4" />
          <stop offset="1" stopColor="#eaa978" />
        </linearGradient>
        <linearGradient id={`${u}-bfront`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c4613a" />
          <stop offset="1" stopColor="#9a4026" />
        </linearGradient>
        <linearGradient id={`${u}-btop`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e48a5e" />
          <stop offset="1" stopColor="#cf6e45" />
        </linearGradient>
        <radialGradient id={`${u}-fire`} cx="0.5" cy="0.7" r="0.6">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#d2501f" />
        </radialGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <circle cx="70" cy="30" r="11" fill="#fff0c8" opacity={0.8} />
      <path d={ridge(3, -2, 102, 58, 6, 124, 4)} fill="#d79a72" />
      <path d={ridge(9, -2, 102, 70, 7, 124, 5)} fill="#c27350" />
      <path d="M-2 76 Q30 70 60 78 T102 74 M-2 82 Q34 77 64 84 T102 80" stroke="#a65a3a" strokeWidth={1.2} fill="none" opacity={0.7} />
      <path d={ridge(14, -2, 102, 86, 5, 124, 4)} fill="#a8573a" />
      <path d="M-2 92 Q40 87 102 94 M-2 100 Q50 95 102 102" stroke="#8a4329" strokeWidth={1} fill="none" opacity={0.6} />
      <g>
        <path d="M12 74 q0 -14 11 -14 q11 0 11 14 Z" fill="#8f4a2e" stroke="#4a1e10" strokeWidth={0.8} />
        <path d="M19 74 v-5 a4 4 0 0 1 8 0 v5 Z" fill={`url(#${u}-fire)`} />
        <path d="M23 60 q-4 -6 1 -10 q5 -4 1 -10 q-3 -5 2 -9" stroke="#f4e6d6" strokeWidth={2.2} fill="none" opacity={0.6} strokeLinecap="round" />
      </g>
      <ellipse cx="52" cy="114" rx="44" ry="5" fill="#4a1e10" opacity={0.35} />
      {rows.map(([x, y], i) => brick(x, y, w, h, dx, dy, u, `b${i}`))}
      <path d={`${tuft(6, 120, 7)} ${tuft(94, 121, 8)}`} stroke="#8a7a3a" strokeWidth={1} fill="none" strokeLinecap="round" />
    </g>
  );
};

// ---------------------------------------------------------------------------
// Wool: a big sheep in a fenced pasture.

const wool: Scene = (u) => {
  const r = seq(77);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    puffs.push([46 + cos(a) * 22, 86 + sin(a) * 14, 7 + r() * 2.5]);
  }
  const flowers = Array.from({ length: 14 }, () => [r() * 100, 106 + r() * 16] as const);
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fc4e3" />
          <stop offset="1" stopColor="#e4f1ef" />
        </linearGradient>
        <radialGradient id={`${u}-fleece`} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#f1ebdc" />
          <stop offset="1" stopColor="#cbbf9f" />
        </radialGradient>
        <linearGradient id={`${u}-field`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fb14f" />
          <stop offset="1" stopColor="#4d7f2e" />
        </linearGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <path d={`${cloud(8, 22, 30)} ${cloud(60, 14, 34)}`} fill="#ffffff" opacity={0.9} />
      <path d={ridge(21, -2, 102, 60, 6, 124, 3)} fill="#a9cd84" />
      <path d={ridge(31, -2, 102, 70, 5, 124, 4)} fill="#8fbd66" />
      <g fill="#ffffff" stroke="#7a8a5a" strokeWidth={0.4}>
        <ellipse cx="18" cy="62" rx="2.4" ry="1.5" />
        <ellipse cx="26" cy="64" rx="2" ry="1.3" />
        <ellipse cx="80" cy="67" rx="2.2" ry="1.4" />
      </g>
      <path d="M-2 78 L102 72" stroke="#7a5532" strokeWidth={1.4} />
      <path d="M-2 83 L102 77" stroke="#7a5532" strokeWidth={1.4} />
      {[4, 22, 40, 58, 76, 94].map((x) => (
        <rect key={x} x={x} y={72 - x * 0.06} width={2.6} height={16} fill="#5f3f22" />
      ))}
      <path d={ridge(41, -2, 102, 92, 4, 124, 4)} fill={`url(#${u}-field)`} />
      <ellipse cx="50" cy="114" rx="32" ry="4.5" fill="#24400f" opacity={0.4} />
      <g stroke="#1e1a17" strokeWidth={1}>
        {[30, 38, 54, 62].map((x, i) => (
          <path key={x} d={`M${x} 96 l${i % 2 ? 1 : -1} 17 h3 l0 -17 Z`} fill="#2b2622" />
        ))}
      </g>
      <circle cx="22" cy="80" r="5" fill={`url(#${u}-fleece)`} stroke="#9a8f74" strokeWidth={0.6} />
      {puffs.map(([x, y, rad], i) => (
        <circle key={i} cx={x} cy={y} r={rad} fill={`url(#${u}-fleece)`} stroke="#9a8f74" strokeWidth={0.6} />
      ))}
      <ellipse cx="46" cy="86" rx="22" ry="14" fill={`url(#${u}-fleece)`} />
      <path d="M32 80 q3 -3 6 0 q3 -3 6 0 M46 92 q3 -3 6 0 q3 -3 6 0 M36 90 q2 -2 4 0" stroke="#d6ccb4" strokeWidth={0.8} fill="none" />
      <g>
        <ellipse cx="74" cy="73" rx="5" ry="2.6" transform="rotate(-25 74 73)" fill="#2b2622" />
        <ellipse cx="86" cy="75" rx="5" ry="2.6" transform="rotate(25 86 75)" fill="#2b2622" />
        <path d="M72 76 Q72 68 80 68 Q88 68 88 77 Q88 88 80 92 Q72 88 72 76 Z" fill="#2b2622" stroke="#151210" strokeWidth={0.8} />
        <path d="M76 73 q4 -3 8 0" stroke="#4a423b" strokeWidth={1} fill="none" />
        <circle cx="76.8" cy="77" r="1.7" fill="#f3eadb" />
        <circle cx="83.6" cy="77" r="1.7" fill="#f3eadb" />
        <circle cx="77.2" cy="77.3" r="0.9" fill="#111" />
        <circle cx="83.2" cy="77.3" r="0.9" fill="#111" />
        <path d="M78 87 q2 1.5 4 0" stroke="#6b5f55" strokeWidth={0.8} fill="none" />
        <circle cx="77" cy="68" r="3.2" fill={`url(#${u}-fleece)`} />
        <circle cx="81" cy="66.5" r="3.6" fill={`url(#${u}-fleece)`} />
        <circle cx="85" cy="68.5" r="3" fill={`url(#${u}-fleece)`} />
      </g>
      {flowers.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.9} fill={i % 3 === 0 ? "#f5d55a" : "#ffffff"} />
      ))}
      <path d={`${tuft(14, 118, 8)} ${tuft(70, 120, 9)} ${tuft(90, 116, 7)} ${tuft(40, 122, 6)}`} stroke="#5d9234" strokeWidth={1.1} fill="none" strokeLinecap="round" />
    </g>
  );
};

// ---------------------------------------------------------------------------
// Grain: a tied sheaf of wheat over a harvest field at sunset.

function stalk(u: string, angle: number, len: number, key: string): ReactElement {
  const kernels: ReactElement[] = [];
  const head = 22;
  for (let i = 0; i < 7; i++) {
    const y = -len + i * (head / 7);
    for (const side of [-1, 1]) {
      kernels.push(<ellipse key={`${i}${side}`} cx={side * 2} cy={y + (side > 0 ? 1.4 : 0)} rx={2} ry={3.4} transform={`rotate(${side * 28} ${side * 2} ${y})`} fill={`url(#${u}-kernel)`} stroke="#6b4a14" strokeWidth={0.6} />);
    }
  }
  const awns = Array.from({ length: 6 }, (_, i) => {
    const y = -len + i * (head / 7);
    return `M${-2.8} ${y - 1} l${-4} ${-8} M${2.8} ${y} l${4} ${-8}`;
  }).join(" ");
  return (
    <g key={key} transform={`rotate(${angle})`}>
      <path d={`M0 0 L0 ${-len + head}`} stroke="#8a6420" strokeWidth={2.2} />
      <path d={`M0 0 L0 ${-len + head}`} stroke="#e0b450" strokeWidth={1} />
      <path d={awns} stroke="#fff0b0" strokeWidth={0.55} />
      <path d={`M0 ${-len - 1} l0 -10`} stroke="#e7c36a" strokeWidth={0.45} />
      {kernels}
      <path d={`M0 ${-len + head + 6} q-6 -4 -9 -12`} stroke="#9aa04a" strokeWidth={1.3} fill="none" />
    </g>
  );
}

const grain: Scene = (u) => {
  const angles = [-30, -19, -9, 0, 9, 19, 30];
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6f8fb8" />
          <stop offset="0.45" stopColor="#e9b98a" />
          <stop offset="1" stopColor="#f6d79a" />
        </linearGradient>
        <linearGradient id={`${u}-kernel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8dc7e" />
          <stop offset="1" stopColor="#c8912c" />
        </linearGradient>
        <linearGradient id={`${u}-field`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b98a3a" />
          <stop offset="1" stopColor="#7a5a1e" />
        </linearGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <circle cx="74" cy="50" r="18" fill="#fff3c9" opacity={0.5} />
      <circle cx="74" cy="50" r="9" fill="#fff8e2" />
      <path d={ridge(17, -2, 102, 64, 4, 124, 3)} fill="#c99d63" opacity={0.8} />
      <g fill="#8a6a44">
        <path d="M16 62 l2 -14 h2 l2 14 Z" />
        <path d="M19 49 l-9 -6 l1 -1.6 l9 6 Z M19 49 l9 -6 l-1 -1.6 l-9 6 Z M19 49 l-5 9 l1.6 0.9 l5 -9 Z M19 49 l5 9 l-1.6 0.9 l-5 -9 Z" />
        <path d="M84 64 v-6 l5 -4 l5 4 v6 Z" />
      </g>
      <path d={ridge(19, -2, 102, 70, 2, 124, 3)} fill={`url(#${u}-field)`} />
      <path d={[-60, -40, -20, 0, 20, 40, 60, 80, 100, 120, 140, 160].map((x) => `M50 68 L${x} 124`).join(" ")} stroke="#9c6f22" strokeWidth={1.2} opacity={0.45} />
      <path d="M-2 82 H102 M-2 96 H102" stroke="#f0cf75" strokeWidth={0.8} opacity={0.5} />
      <ellipse cx="50" cy="117" rx="26" ry="4" fill="#6b4a14" opacity={0.4} />
      <g transform="translate(50 116)">
        {[-12, -6, 0, 6, 12].map((a) => (
          <path key={a} d={`M0 -24 L${a * 0.7} 0`} stroke="#a77a26" strokeWidth={1.6} />
        ))}
        {angles.map((a, i) => stalk(u, a, 78 - Math.abs(a) * 0.35, `s${i}`))}
        <path d="M-6 -26 h12 v5 h-12 Z" fill="#8a5a2c" stroke="#4a2f18" strokeWidth={0.6} />
        <path d="M-6 -24.5 h12 M-6 -22.5 h12" stroke="#c08a4a" strokeWidth={0.5} />
        <path d="M5 -22 q6 3 4 9" stroke="#8a5a2c" strokeWidth={1.1} fill="none" />
      </g>
    </g>
  );
};

// ---------------------------------------------------------------------------
// Ore: a faceted chunk of ore with veins, in front of snowy peaks.

const ore: Scene = (u) => {
  const far = peaks(51, -4, 104, 70, 26, 40, 4);
  const mid = peaks(63, -4, 104, 84, 16, 26, 5);
  const P = {
    A: [20, 104],
    B: [15, 84],
    C: [26, 62],
    D: [44, 50],
    E: [64, 53],
    F: [80, 66],
    G: [87, 88],
    H: [74, 106],
    I: [46, 111],
    J: [44, 78],
    K: [66, 80],
  } as const;
  const poly = (...ks: (keyof typeof P)[]): string => `M${ks.map((k) => P[k].join(" ")).join(" L")} Z`;
  const facets: [string, string][] = [
    [poly("C", "D", "J"), "#d3d6de"],
    [poly("D", "E", "K", "J"), "#b3b8c4"],
    [poly("B", "C", "J"), "#a2a7b4"],
    [poly("E", "F", "K"), "#8d929f"],
    [poly("F", "G", "K"), "#6f7480"],
    [poly("A", "B", "J", "I"), "#80848f"],
    [poly("J", "K", "H", "I"), "#646875"],
    [poly("K", "G", "H"), "#4f525d"],
  ];
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fb0cc" />
          <stop offset="1" stopColor="#ecdcc6" />
        </linearGradient>
        <linearGradient id={`${u}-slope`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5c5f69" />
          <stop offset="1" stopColor="#34363d" />
        </linearGradient>
        <linearGradient id={`${u}-crystal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3f4ff" />
          <stop offset="1" stopColor="#6aa3c8" />
        </linearGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-sky)`} />
      <path d={far.d} fill="#8f97ab" />
      <path d={far.tops.map(([x, y]) => `M${x} ${y} l-6 9 l3 -1 l3 3 l3 -3 l3 1 Z`).join(" ")} fill="#f6f7fb" />
      <path d={mid.d} fill="#6c7283" />
      <path d={mid.tops.map(([x, y]) => `M${x} ${y} l-4 6 l4 -1.5 l4 1.5 Z`).join(" ")} fill="#e8eaf0" opacity={0.85} />
      <path d={ridge(71, -2, 102, 94, 4, 124, 4)} fill={`url(#${u}-slope)`} />
      <ellipse cx="51" cy="112" rx="40" ry="5" fill="#15161a" opacity={0.5} />
      <g strokeLinejoin="round">
        {facets.map(([d, fill], i) => (
          <path key={i} d={d} fill={fill} stroke="#3d4049" strokeWidth={0.5} />
        ))}
        <path d={poly("A", "B", "C", "D", "E", "F", "G", "H", "I")} fill="none" stroke="#25262c" strokeWidth={1.2} />
        <path d="M24 94 L36 86 L44 90 L58 84 M50 100 L60 94 L72 96 M30 70 L38 66" stroke="#e6bf55" strokeWidth={1.5} fill="none" strokeLinecap="round" />
        <path d="M24 94 L36 86 L44 90 L58 84" stroke="#fff3c0" strokeWidth={0.5} fill="none" />
        <path d="M60 66 L64 58 L67 66 Z M66 68 L71 61 L72 70 Z M55 68 L58 62 L61 69 Z" fill={`url(#${u}-crystal)`} stroke="#3c6d8e" strokeWidth={0.5} />
        <path d="M32 64 L44 54" stroke="#ffffff" strokeWidth={1.2} opacity={0.7} strokeLinecap="round" />
      </g>
      <path d={`${glint(40, 58, 4)} ${glint(64, 58, 3)} ${glint(30, 88, 2.4)} ${glint(70, 95, 2.2)}`} fill="#ffffff" />
      <g fill="#4a4c55" stroke="#2a2b30" strokeWidth={0.5}>
        <path d="M8 114 l4 -5 l5 2 l1 4 Z" />
        <path d="M86 112 l3 -4 l5 1 l1 4 Z" />
        <path d="M18 120 l3 -3 l3 1 l0 3 Z" />
      </g>
    </g>
  );
};

// ---------------------------------------------------------------------------
// Paper: an unrolled scroll with an illuminated capital, quill and inkwell, in a scriptorium.

const paper: Scene = (u) => {
  const lines = [44, 50, 56, 62, 68, 74, 80, 86].map((y, i) => `M${i < 3 ? 42 : 32} ${y} q4 -1.5 8 0 t8 0 t8 0 t${i % 3 === 2 ? 2 : 8} 0`).join(" ");
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d3a2b" />
          <stop offset="1" stopColor="#2a1d14" />
        </linearGradient>
        <linearGradient id={`${u}-sheet`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e2cf9f" />
          <stop offset="0.3" stopColor="#f6ead0" />
          <stop offset="1" stopColor="#dcc590" />
        </linearGradient>
        <linearGradient id={`${u}-roll`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c8ae78" />
          <stop offset="0.45" stopColor="#f8ecd2" />
          <stop offset="1" stopColor="#a88c56" />
        </linearGradient>
        <linearGradient id={`${u}-desk`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#80562f" />
          <stop offset="1" stopColor="#4a301a" />
        </linearGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-wall)`} />
      <path d="M8 60 V22 a14 14 0 0 1 28 0 V60 Z" fill="#f4dfa6" />
      <path d="M22 8 V60 M8 34 H36" stroke="#4d3a2b" strokeWidth={1.6} />
      <path d="M8 60 L36 60 L82 124 L30 124 Z" fill="#fbe6b0" opacity={0.13} />
      <g>
        {[
          [70, "#7a2c2c"],
          [75, "#2f5a6b"],
          [79, "#6b5a2c"],
          [84, "#3d6b3a"],
          [88, "#5a2f5e"],
          [93, "#7a4a1f"],
        ].map(([x, c], i) => (
          <rect key={i} x={x as number} y={30 + (i % 3) * 2} width={4.2} height={22 - (i % 3) * 2} fill={c as string} stroke="#1a120c" strokeWidth={0.4} />
        ))}
        <path d="M66 52 H102 M66 54 H102" stroke="#6b4a30" strokeWidth={2} />
      </g>
      <rect x="-2" y="96" width="104" height="30" fill={`url(#${u}-desk)`} />
      <path d="M-2 104 q30 -2 60 1 t44 -1 M-2 114 q40 2 104 -1" stroke="#3a2412" strokeWidth={0.6} fill="none" opacity={0.6} />
      <ellipse cx="52" cy="108" rx="34" ry="4" fill="#1a0f08" opacity={0.5} />
      <path d="M26 36 H74 V100 Q64 104 50 100 Q36 96 26 100 Z" fill={`url(#${u}-sheet)`} stroke="#6b5430" strokeWidth={0.7} />
      <rect x="22" y="28" width="56" height="9" rx="4.5" fill={`url(#${u}-roll)`} stroke="#6b5430" strokeWidth={0.7} />
      <rect x="18" y="29.5" width="5" height="6" rx="1.5" fill="#6b3f1e" />
      <rect x="77" y="29.5" width="5" height="6" rx="1.5" fill="#6b3f1e" />
      <rect x="31" y="41" width="9" height="11" fill="#9b2226" stroke="#c9a227" strokeWidth={0.8} />
      <text x="35.5" y="50" textAnchor="middle" fontSize="9" fontWeight={700} fill="#f6d77a" fontFamily="Georgia, serif">
        K
      </text>
      <path d={lines} stroke="#3a2a1e" strokeWidth={0.8} fill="none" opacity={0.75} />
      <path d="M46 92 v10 l-3 6 M46 102 l3 6" stroke="#9b2226" strokeWidth={1.6} fill="none" />
      <circle cx="46" cy="92" r="4.2" fill="#9b2226" stroke="#5a1012" strokeWidth={0.6} />
      <circle cx="46" cy="92" r="2" fill="none" stroke="#e57a6a" strokeWidth={0.5} />
      <g>
        <ellipse cx="80" cy="108" rx="8" ry="3" fill="#120c08" opacity={0.6} />
        <path d="M73 106 q0 -9 7 -9 q7 0 7 9 Z" fill="#20262e" stroke="#0c0f12" strokeWidth={0.6} />
        <path d="M76 99 q2 -2 4 -1" stroke="#8ca2b8" strokeWidth={0.8} fill="none" />
        <rect x="77" y="94" width="6" height="3" rx="1" fill="#2c343e" />
        <path d="M80 96 Q84 70 96 52 Q92 70 82 96 Z" fill="#f6f2ea" stroke="#9a9286" strokeWidth={0.5} />
        <path d="M81 95 Q87 72 96 52" stroke="#9a9286" strokeWidth={0.5} fill="none" />
        <path d="M84 84 l4 -2 M86 78 l4 -2.5 M88 72 l4 -3 M90 66 l3.5 -3" stroke="#c9c2b4" strokeWidth={0.5} />
      </g>
    </g>
  );
};

// ---------------------------------------------------------------------------
// Cloth: a folded length of fine undyed cloth, one end draped, before a weaver's loom.

function fold(u: string, y: number, key: string): ReactElement {
  return (
    <g key={key}>
      <path d={`M20 ${y} Q20 ${y - 5} 27 ${y - 5} H75 Q82 ${y - 5} 82 ${y} Q82 ${y + 5} 75 ${y + 5} H27 Q20 ${y + 5} 20 ${y} Z`} fill={`url(#${u}-linen)`} stroke="#7a6a4c" strokeWidth={0.8} />
      <path d={`M20 ${y} Q20 ${y - 5} 27 ${y - 5} H75 Q82 ${y - 5} 82 ${y} Q82 ${y + 5} 75 ${y + 5} H27 Q20 ${y + 5} 20 ${y} Z`} fill={`url(#${u}-weave)`} />
      <path d={`M26 ${y} H78`} stroke="#b9a988" strokeWidth={0.7} />
      <path d={`M76 ${y - 4} q4 4 0 8`} stroke="#9a8a68" strokeWidth={0.7} fill="none" />
    </g>
  );
}

const cloth: Scene = (u) => (
  <g>
    <defs>
      <linearGradient id={`${u}-wall`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6e4b3a" />
        <stop offset="1" stopColor="#3a271e" />
      </linearGradient>
      <linearGradient id={`${u}-linen`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbf5e6" />
        <stop offset="0.6" stopColor="#eadfc6" />
        <stop offset="1" stopColor="#cdbf9f" />
      </linearGradient>
      <linearGradient id={`${u}-drape`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#d2c4a4" />
        <stop offset="0.2" stopColor="#fbf5e6" />
        <stop offset="0.45" stopColor="#d9ccae" />
        <stop offset="0.7" stopColor="#f6efdc" />
        <stop offset="1" stopColor="#c8ba9a" />
      </linearGradient>
      <pattern id={`${u}-weave`} width="2.4" height="2.4" patternUnits="userSpaceOnUse">
        <path d="M0 1.2 H2.4 M1.2 0 V2.4" stroke="#8a7a58" strokeWidth={0.25} opacity={0.45} />
      </pattern>
    </defs>
    <rect width="100" height="124" fill={`url(#${u}-wall)`} />
    <path d="M62 8 V46 a20 20 0 0 1 -40 0 V8 Z" fill="#f1d9a0" opacity={0.3} />
    <path d="M22 46 L62 46 L96 124 L30 124 Z" fill="#fbe6b0" opacity={0.1} />
    <g stroke="#2a1a12" strokeWidth={2.4}>
      <path d="M12 14 V86 M88 14 V86 M8 18 H92 M8 64 H92" />
    </g>
    <path d={Array.from({ length: 23 }, (_, i) => `M${16 + i * 3.1} 18 V64`).join(" ")} stroke="#e6d8b8" strokeWidth={0.5} opacity={0.65} />
    <rect x="16" y="50" width="68" height="14" fill={`url(#${u}-linen)`} opacity={0.85} />
    <rect x="16" y="50" width="68" height="14" fill={`url(#${u}-weave)`} />
    <rect x="-2" y="100" width="104" height="26" fill="#5a3a22" />
    <path d="M-2 100 H102" stroke="#2a1a10" strokeWidth={1} />
    <path d="M-2 108 q30 -2 60 1 t44 -1" stroke="#3a2412" strokeWidth={0.6} fill="none" opacity={0.6} />
    <ellipse cx="50" cy="104" rx="38" ry="4" fill="#1a0f08" opacity={0.5} />
    {fold(u, 95, "a")}
    {fold(u, 86, "b")}
    {fold(u, 77, "c")}
    <path d="M24 73 C22 88 16 102 13 119 L47 121 C46 106 49 90 48 73 Z" fill={`url(#${u}-drape)`} stroke="#7a6a4c" strokeWidth={0.8} />
    <path d="M24 73 C22 88 16 102 13 119 L47 121 C46 106 49 90 48 73 Z" fill={`url(#${u}-weave)`} />
    <path d="M30 76 C29 92 25 106 23 120 M37 75 C37 92 35 106 34 120.5 M43 75 C43 92 43 106 43 121" stroke="#a8987a" strokeWidth={0.7} fill="none" opacity={0.8} />
    <path d="M13.4 116 L47 118 M14 113.2 L46.8 115.2" stroke="#5d7391" strokeWidth={0.9} />
    <path d="M13 119 l1 3 M17 119.3 l1 3 M21 119.5 l1 3 M25 119.8 l1 3 M29 120 l1 3 M33 120.2 l1 3 M37 120.4 l1 3 M41 120.7 l1 3 M45 120.9 l1 3" stroke="#d9ccae" strokeWidth={0.6} />
    <path d="M26 72.6 H74" stroke="#ffffff" strokeWidth={0.8} opacity={0.7} />
  </g>
);

// ---------------------------------------------------------------------------
// Coin: stacks of gold coins and a struck crown in a lamplit treasury.

function coinStack(u: string, x: number, base: number, n: number, key: string): ReactElement {
  const rx = 12;
  const ry = 4.2;
  const step = 3.2;
  const top = base - n * step;
  return (
    <g key={key}>
      <path d={`M${x - rx} ${top} V${base} A${rx} ${ry} 0 0 0 ${x + rx} ${base} V${top} Z`} fill={`url(#${u}-edge)`} stroke="#5a3a0c" strokeWidth={0.7} />
      <path d={Array.from({ length: n - 1 }, (_, i) => `M${x - rx} ${top + (i + 1) * step} A${rx} ${ry} 0 0 0 ${x + rx} ${top + (i + 1) * step}`).join(" ")} stroke="#8a5d14" strokeWidth={0.6} fill="none" />
      <ellipse cx={x} cy={top} rx={rx} ry={ry} fill={`url(#${u}-face)`} stroke="#5a3a0c" strokeWidth={0.7} />
      <ellipse cx={x} cy={top} rx={rx * 0.7} ry={ry * 0.65} fill="none" stroke="#a87a1e" strokeWidth={0.6} />
    </g>
  );
}

const coin: Scene = (u) => {
  const beads = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return circle(50 + cos(a) * 16, 86 + sin(a) * 16, 0.7);
  }).join(" ");
  return (
    <g>
      <defs>
        <radialGradient id={`${u}-glow`} cx="0.5" cy="0.62" r="0.62">
          <stop offset="0" stopColor="#c98a2a" />
          <stop offset="0.55" stopColor="#4a3424" />
          <stop offset="1" stopColor="#1e1714" />
        </radialGradient>
        <linearGradient id={`${u}-edge`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9a6a14" />
          <stop offset="0.35" stopColor="#f2cc5a" />
          <stop offset="1" stopColor="#8a5a10" />
        </linearGradient>
        <radialGradient id={`${u}-face`} cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.5" stopColor="#efc04a" />
          <stop offset="1" stopColor="#b5821c" />
        </radialGradient>
      </defs>
      <rect width="100" height="124" fill={`url(#${u}-glow)`} />
      <path d="M0 24 H100 M0 46 H100 M0 68 H100 M20 0 V24 M60 0 V24 M40 24 V46 M80 24 V46 M10 46 V68 M50 46 V68 M90 46 V68" stroke="#120d0a" strokeWidth={1} opacity={0.6} />
      <path d="M14 124 V40 a36 36 0 0 1 72 0 V124" fill="none" stroke="#2a201a" strokeWidth={4} />
      <path d="M14 124 V40 a36 36 0 0 1 72 0 V124" fill="none" stroke="#6b5442" strokeWidth={1} />
      <rect x="-2" y="102" width="104" height="24" fill="#2e211a" />
      <ellipse cx="50" cy="108" rx="44" ry="5" fill="#000" opacity={0.45} />
      {coinStack(u, 18, 106, 9, "a")}
      {coinStack(u, 82, 106, 12, "b")}
      {coinStack(u, 70, 112, 5, "c")}
      <ellipse cx="50" cy="105" rx="14" ry="3" fill="#000" opacity={0.4} />
      <circle cx="50" cy="86" r="19" fill="#8a5a10" />
      <circle cx="50" cy="86" r="18" fill={`url(#${u}-face)`} stroke="#5a3a0c" strokeWidth={0.8} />
      <path d={beads} fill="#a87a1e" />
      <circle cx="50" cy="86" r="13" fill="none" stroke="#a87a1e" strokeWidth={0.8} />
      <path d="M40 92 V80 l4 4 l6 -8 l6 8 l4 -4 V92 Z" fill="#d8a83a" stroke="#6b4510" strokeWidth={0.8} strokeLinejoin="round" />
      <path d="M40 92 H60" stroke="#6b4510" strokeWidth={1.4} />
      <circle cx="50" cy="75" r="1.3" fill="#9b2226" />
      <circle cx="40" cy="79" r="1" fill="#9b2226" />
      <circle cx="60" cy="79" r="1" fill="#9b2226" />
      <path d="M38 74 a14 14 0 0 1 10 -6" stroke="#fff8d8" strokeWidth={1.4} fill="none" opacity={0.8} strokeLinecap="round" />
      <ellipse cx="34" cy="112" rx="6" ry="2.2" fill={`url(#${u}-face)`} stroke="#5a3a0c" strokeWidth={0.6} />
      <path d={`${glint(70, 70, 4)} ${glint(26, 62, 2.6)} ${glint(84, 64, 2.4)} ${glint(58, 74, 2)}`} fill="#fff6c8" />
    </g>
  );
};

export const RESOURCE_SCENES: Record<Resource, Scene> = { wood, clay, wool, grain, ore };
export const COMMODITY_SCENES: Record<Commodity, Scene> = { paper, cloth, coin };
