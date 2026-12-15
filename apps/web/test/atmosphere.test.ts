import { describe, expect, it } from "vitest";
import { WIND_DIR, gustAt } from "@/board3d/ambient";
import { flockAt, hash01, puffAt } from "@/board3d/Atmosphere";
import { DEFAULT_ELEVATION, INTRO_ELEVATION, INTRO_DISTANCE, introCameraPosition, defaultCameraPosition } from "@/board3d/Camera";

const bounds = { cx: 0.5, cz: -0.25, radius: 4, minX: -3.5, maxX: 4.5, minZ: -4.25, maxZ: 3.75 };

describe("docs/phase15.md §2 ambient life", () => {
  it("the gust field stays in 0–1 and travels downwind", () => {
    let lo = 1;
    let hi = 0;
    for (let i = 0; i < 400; i++) {
      const g = gustAt((i % 20) - 10, Math.floor(i / 20) - 10, i * 0.37);
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
    }
    expect(lo).toBeGreaterThanOrEqual(0);
    expect(hi).toBeLessThanOrEqual(1);
    expect(hi - lo).toBeGreaterThan(0.5);
    // What is at the origin now is one second's travel downwind a second later.
    const step = 0.9;
    expect(gustAt(WIND_DIR[0] * step, WIND_DIR[1] * step, 1)).toBeCloseTo(gustAt(0, 0, 0), 6);
  });

  it("a smoke puff grows out of the chimney, rises, drifts and is gone at the end of its life", () => {
    expect(puffAt(0, 0.5, false).size).toBe(0);
    const mid = puffAt(0.5, 0.5, false);
    expect(mid.size).toBeGreaterThan(0.03);
    expect(mid.up).toBeGreaterThan(0.2);
    expect(puffAt(0.5, 1, false).drift).toBeGreaterThan(puffAt(0.5, 0, false).drift);
    expect(puffAt(1, 0.5, false).size).toBe(0);
    expect(puffAt(0.5, 0.5, true).size).toBeGreaterThan(mid.size);
  });

  it("the flock crosses the board, then the sky is empty until the next crossing", () => {
    const start = flockAt(0, bounds)!;
    const middle = flockAt(5.5, bounds)!;
    const end = flockAt(10.9, bounds)!;
    expect(start.along).toBe(0);
    expect(Math.hypot(middle.pos.x - bounds.cx, middle.pos.z - bounds.cz)).toBeLessThan(bounds.radius);
    expect(Math.hypot(end.pos.x - start.pos.x, end.pos.z - start.pos.z)).toBeGreaterThan(bounds.radius * 2);
    expect(flockAt(15, bounds)).toBeNull();
    expect(flockAt(26.5, bounds)).not.toBeNull();
  });

  it("hash01 is deterministic and in range", () => {
    expect(hash01(3, 4)).toBe(hash01(3, 4));
    for (let i = 0; i < 50; i++) {
      const h = hash01(i, i * 2);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });
});

describe("docs/phase15.md §3 the load-in swoop", () => {
  it("starts higher, steeper and farther back than the table view", () => {
    const from = introCameraPosition(bounds, 1.6);
    const to = defaultCameraPosition(bounds, 1.6);
    const d = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - bounds.cx, p.y, p.z - bounds.cz);
    expect(INTRO_ELEVATION).toBeGreaterThan(DEFAULT_ELEVATION);
    expect(d(from) / d(to)).toBeCloseTo(INTRO_DISTANCE, 5);
    expect(from.y).toBeGreaterThan(to.y);
  });
});
