import { describe, expect, it } from "vitest";
import { createGame, type HexId } from "@katan/engine";
import { sinkKeep } from "@/board3d/ambient";
import { bankLayout, pileLayout, pileSlot } from "@/board/props/layout";
import { boardBounds } from "@/board3d/layout3d";
import { BAY_CLOSED, BAY_DEPTH, BAY_OPEN, DEFAULT_SCENE, HAZE, OCEAN_LEVEL, RAFT_DECK, SCENES, SCENE_IDS, isSceneId } from "@/board3d/scene";
import { BAY_PEAK, bayHeight, bayInner, bayTrees, buildBayGeometry, buildOceanGeometry, buildRaftGeometry, oceanRings, raftRects } from "@/board3d/sceneryGeo";
import { SEA_SLAB_HEIGHT } from "@/board3d/slab";
import { DEFAULT_SETTINGS, parseSettings } from "@/game/settings";

const state = createGame({ seed: "scenery", players: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }] });
const bounds = boardBounds(Object.keys(state.board.hexes) as HexId[]);

describe("docs/phase15.md §5 scenes", () => {
  it("there are three, the outdoor ones share the haze as backdrop and fog, and the setting round-trips", () => {
    expect(SCENE_IDS).toEqual(["table", "sea", "bay"]);
    expect(SCENES.table.outdoor).toBe(false);
    expect(SCENES.table.sky).toBeNull();
    for (const id of ["sea", "bay"] as const) {
      expect(SCENES[id].outdoor).toBe(true);
      expect(SCENES[id].backdrop).toBe(HAZE);
      expect(SCENES[id].sky?.horizon).toBe(HAZE);
      // Outdoors the camera can tilt down to the horizon; over the table it cannot.
      expect(SCENES[id].minElevation).toBeLessThan(SCENES.table.minElevation);
      expect(SCENES[id].intro.elevation).toBeLessThan(SCENES[id].elevation);
    }
    expect(isSceneId("bay")).toBe(true);
    expect(isSceneId("moon")).toBe(false);
    expect(DEFAULT_SETTINGS.scene).toBe(DEFAULT_SCENE);
    expect(parseSettings({ scene: "sea" }).scene).toBe("sea");
    expect(parseSettings({ scene: "moon" }).scene).toBe(DEFAULT_SCENE);
    expect(parseSettings({}).scene).toBe(DEFAULT_SCENE);
    // docs/phase17.md §9: the interface size is one of the offered steps, 100% otherwise.
    expect(parseSettings({ uiScale: 0.9 }).uiScale).toBe(0.9);
    expect(parseSettings({ uiScale: 3 }).uiScale).toBe(1);
    expect(parseSettings({}).uiScale).toBe(DEFAULT_SETTINGS.uiScale);
  });

  it("the ocean lies under the sea tiles' tops and reaches well past the board", () => {
    expect(OCEAN_LEVEL).toBeLessThan(SEA_SLAB_HEIGHT - 0.03);
    expect(OCEAN_LEVEL).toBeGreaterThan(0);
    const rings = oceanRings(bounds.radius);
    expect(rings[rings.length - 1]!).toBeGreaterThan(bounds.radius * 20);
    // Fine near the board, coarser far out.
    expect(rings[2]! - rings[1]!).toBeLessThan(1);
    expect(rings[rings.length - 1]! - rings[rings.length - 2]!).toBeGreaterThan(5);
    const g = buildOceanGeometry(bounds);
    const pos = g.attributes.position!;
    const normal = g.attributes.normal!;
    for (let i = 0; i < pos.count; i += 97) {
      expect(pos.getY(i)).toBeCloseTo(SEA_SLAB_HEIGHT, 6);
      expect(normal.getY(i)).toBeGreaterThan(0.99);
    }
  });

  it("the bay is open water to the shore, a beach at the waterline, then a range", () => {
    const r0 = bayInner(bounds);
    let peak = 0;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      const at = (r: number) => bayHeight(bounds.cx + Math.sin(a) * r, bounds.cz + Math.cos(a) * r, bounds);
      // Under water everywhere inside the bay.
      expect(at(r0 - 0.5)).toBeLessThan(OCEAN_LEVEL);
      expect(at(bounds.radius + 1)).toBeLessThan(OCEAN_LEVEL);
      // Dry sand a short way up the beach, and low.
      const beach = at(r0 + BAY_DEPTH * 0.1);
      expect(beach).toBeGreaterThan(OCEAN_LEVEL);
      expect(beach).toBeLessThan(0.6);
      for (let t = 0.3; t <= 0.9; t += 0.05) peak = Math.max(peak, at(r0 + BAY_DEPTH * t));
    }
    expect(peak).toBeGreaterThan(BAY_PEAK * 0.6);
    expect(peak).toBeLessThan(BAY_PEAK + 2);
    const g = buildBayGeometry(bounds);
    expect(g.attributes.position!.count).toBeGreaterThan(1000);
    expect(g.attributes.color!.count).toBe(g.attributes.position!.count);
  });

  it("pines stand on dry foothills, never on the beach's edge or the peaks", () => {
    const trees = bayTrees(bounds);
    expect(trees.length).toBeGreaterThan(100);
    for (const t of trees) {
      expect(t.y).toBeGreaterThan(OCEAN_LEVEL + 0.2);
      expect(t.y).toBeLessThan(3);
      expect(Math.hypot(t.x - bounds.cx, t.z - bounds.cz)).toBeGreaterThan(bayInner(bounds));
    }
    expect(bayTrees(bounds)).toEqual(trees);
  });

  it("the range is gone on the camera's side of the board and stands on the far side", () => {
    expect(sinkKeep(0, 0, BAY_OPEN, BAY_CLOSED)).toBe(0);
    expect(sinkKeep(BAY_OPEN * 0.9, 0, BAY_OPEN, BAY_CLOSED)).toBe(0);
    expect(sinkKeep(Math.PI, 0, BAY_OPEN, BAY_CLOSED)).toBe(1);
    expect(sinkKeep(Math.PI / 2, 0, BAY_OPEN, BAY_CLOSED)).toBe(1);
    // It wraps: just either side of ±π is the same place.
    expect(sinkKeep(-3.1, 3.1, BAY_OPEN, BAY_CLOSED)).toBe(0);
    const mid = sinkKeep((BAY_OPEN + BAY_CLOSED) / 2, 0, BAY_OPEN, BAY_CLOSED);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
  });

  it("every table prop has a raft under it, clear of the bay's shore", () => {
    for (const crown of [false, true]) {
      const seats = 6;
      const rects = raftRects(bounds, bounds, seats, crown);
      expect(rects).toHaveLength(seats + 2);
      const inside = (x: number, z: number) => rects.some((r) => Math.abs(x - r.cx) <= r.w / 2 + 1e-9 && Math.abs(z - r.cz) <= r.d / 2 + 1e-9);
      const bank = bankLayout(bounds, crown ? 8 : 5);
      expect(inside(bank.origin.x, bank.origin.z)).toBe(true);
      expect(inside(bank.deck.x, bank.deck.z)).toBe(true);
      for (let s = 0; s < seats; s++) {
        const pile = pileLayout(bounds, s);
        // The first and last road of a full row, and the far row.
        for (const i of [0, 14]) {
          const p = pileSlot(pile, i, 16, 0.14, 0);
          expect(inside(p.x, p.z)).toBe(true);
          expect(inside(p.x + pile.across.x * 1.32, p.z + pile.across.z * 1.32)).toBe(true);
        }
      }
      for (const r of rects) {
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          expect(Math.hypot(r.cx + (sx * r.w) / 2 - bounds.cx, r.cz + (sz * r.d) / 2 - bounds.cz)).toBeLessThan(bayInner(bounds) + 1.5);
        }
      }
      const g = buildRaftGeometry(rects);
      g.computeBoundingBox();
      expect(g.boundingBox!.max.y).toBeCloseTo(RAFT_DECK, 6);
      expect(g.boundingBox!.min.y).toBeLessThan(OCEAN_LEVEL);
    }
  });

  it("under Tides a seat's raft is deeper, to hold the ships' second line", () => {
    const bounds = { cx: 0, cz: 0, radius: 5, minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
    const plain = raftRects(bounds, bounds, 4, false)[1]!;
    const tides = raftRects(bounds, bounds, 4, false, true)[1]!;
    expect(tides.d).toBeGreaterThan(plain.d + 0.3);
    expect(tides.w).toBeCloseTo(plain.w, 5);
  });
});
