/**
 * Small drawing helpers shared by the card illustrations (docs/card-art.md).
 * Everything here returns SVG path data or plain numbers, so a scene stays a
 * pure function of its id prefix and the same card always draws the same.
 */

/** A seeded 0..1 sequence (an LCG) so tree lines and grass tufts never jitter between renders. */
export function seq(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const f = (n: number): string => (Math.round(n * 100) / 100).toString();

/** One pine: three tiers of boughs over a short trunk, base centred on (x, y). */
export function pine(x: number, y: number, h: number): string {
  const w = h * 0.36;
  const p = (dx: number, dy: number): string => `${f(x + dx)} ${f(y - dy)}`;
  return `M${p(0, h)} L${p(w * 0.5, h * 0.62)} L${p(w * 0.28, h * 0.62)} L${p(w * 0.78, h * 0.3)} L${p(w * 0.42, h * 0.3)} L${p(w, 0)} L${p(-w, 0)} L${p(-w * 0.42, h * 0.3)} L${p(-w * 0.78, h * 0.3)} L${p(-w * 0.28, h * 0.62)} L${p(-w * 0.5, h * 0.62)} Z`;
}

/** A row of pines along a baseline, as one path. */
export function pineRow(seed: number, x0: number, x1: number, y: number, hMin: number, hMax: number, step: number): string {
  const r = seq(seed);
  let d = "";
  for (let x = x0; x <= x1; x += step * (0.7 + r() * 0.6)) d += pine(x, y + r() * 3, hMin + r() * (hMax - hMin));
  return d;
}

/** A soft ridge line from x0 to x1 around height y, closed down to `bottom`. */
export function ridge(seed: number, x0: number, x1: number, y: number, amp: number, bottom: number, segments = 6): string {
  const r = seq(seed);
  const step = (x1 - x0) / segments;
  let d = `M${f(x0)} ${f(bottom)} L${f(x0)} ${f(y + (r() - 0.5) * amp)}`;
  for (let i = 1; i <= segments; i++) {
    const x = x0 + i * step;
    const cy = y + (r() - 0.5) * amp * 2;
    d += ` Q${f(x - step / 2)} ${f(cy - amp * 0.6)} ${f(x)} ${f(y + (r() - 0.5) * amp)}`;
  }
  return `${d} L${f(x1)} ${f(bottom)} Z`;
}

/** Jagged mountains: alternating peaks and saddles between x0 and x1. */
export function peaks(seed: number, x0: number, x1: number, base: number, hMin: number, hMax: number, count: number): { d: string; tops: [number, number][] } {
  const r = seq(seed);
  const step = (x1 - x0) / count;
  const tops: [number, number][] = [];
  let d = `M${f(x0)} ${f(base)}`;
  for (let i = 0; i < count; i++) {
    const px = x0 + step * (i + 0.3 + r() * 0.4);
    const py = base - (hMin + r() * (hMax - hMin));
    tops.push([px, py]);
    d += ` L${f(px)} ${f(py)} L${f(x0 + step * (i + 1))} ${f(base - (hMin * 0.35 + r() * hMin * 0.3))}`;
  }
  return { d: `${d} L${f(x1)} ${f(base)} Z`, tops };
}

/** A grass tuft of a few blades rooted at (x, y). */
export function tuft(x: number, y: number, h: number, lean = 0): string {
  const blades = [-0.5, -0.2, 0.1, 0.4];
  return blades.map((b) => `M${f(x + b * h * 0.4)} ${f(y)} Q${f(x + b * h * 0.5 + lean)} ${f(y - h * 0.6)} ${f(x + b * h + lean * 1.5)} ${f(y - h * (0.8 + Math.abs(b) * 0.3))}`).join(" ");
}

/** A four-pointed glint centred on (x, y). */
export function glint(x: number, y: number, r: number): string {
  const s = r * 0.22;
  return `M${f(x)} ${f(y - r)} L${f(x + s)} ${f(y - s)} L${f(x + r)} ${f(y)} L${f(x + s)} ${f(y + s)} L${f(x)} ${f(y + r)} L${f(x - s)} ${f(y + s)} L${f(x - r)} ${f(y)} L${f(x - s)} ${f(y - s)} Z`;
}

/** A puffy cloud of overlapping circles along a flat bottom. */
export function cloud(x: number, y: number, w: number): string {
  const r = w / 5;
  const c = (cx: number, cy: number, rr: number): string => `M${f(cx - rr)} ${f(cy)} a${f(rr)} ${f(rr)} 0 1 0 ${f(rr * 2)} 0 a${f(rr)} ${f(rr)} 0 1 0 ${f(-rr * 2)} 0 Z`;
  const base = `M${f(x)} ${f(y + r * 0.3)} a${f(w / 2)} ${f(r * 0.55)} 0 1 0 ${f(w)} 0 a${f(w / 2)} ${f(r * 0.55)} 0 1 0 ${f(-w)} 0 Z`;
  return [c(x + r, y, r), c(x + r * 2.4, y - r * 0.6, r * 1.3), c(x + r * 3.8, y - r * 0.1, r * 1.05), base].join(" ");
}

/** A turning-ring outline: a circle as path data, for use inside one compound path. */
export function circle(cx: number, cy: number, r: number): string {
  return `M${f(cx - r)} ${f(cy)} a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0 Z`;
}

/** Turn React's useId output into something safe inside url(#…). */
export function safeId(raw: string): string {
  return `k${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

/**
 * Trigonometry rounded to four places. Math.cos and Math.sin may differ in
 * the last bit between the server and the browser, which breaks hydration
 * of any path built from them; products of the rounded values do not.
 */
export const cos = (a: number): number => Math.round(Math.cos(a) * 1e4) / 1e4;
export const sin = (a: number): number => Math.round(Math.sin(a) * 1e4) / 1e4;
