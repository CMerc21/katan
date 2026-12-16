/**
 * Clearings round the pieces (docs/phase17.md §1). The scenery is laid out
 * per tile from a seed and knows nothing of the game, so a settlement could
 * land in a stand of pines and a road under a fence, and the piece lost to
 * the props round it. Every town and road now clears the scenery that stands
 * on its spot: the props are still laid out the same (the layout stays
 * seeded and stable), and the ones inside a clearing are simply not drawn.
 * Pure, so it is unit tested.
 */

import type { EdgeId, HexId, VertexId } from "@katan/engine";
import { edgeWorld, vertexWorld } from "./layout3d";
import { FOOTPRINT, type PropInstance, type PropKind } from "./props";

/** A prop with its world position. */
export interface Placed extends PropInstance {
  readonly hex: HexId;
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
}

export interface Clearing {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

/** Round a settlement, city or knight, in hex edges: the widest piece (a walled city, at PLAY_SCALE) is about 0.86 across. */
export const TOWN_CLEARING = 0.45;
/** Along a road, which is 0.15 wide: three spots this size cover its length. */
export const ROAD_CLEARING = 0.2;
/** The sea's own props ride round the ships and are never cleared. */
const NEVER_CLEARED: ReadonlySet<PropKind> = new Set<PropKind>(["crest", "gull"]);

/** The clearings for the occupied corners and edges. */
export function clearings(vertices: readonly VertexId[], edges: readonly EdgeId[]): Clearing[] {
  const out: Clearing[] = [];
  for (const v of vertices) {
    const p = vertexWorld(v);
    out.push({ x: p.x, z: p.z, r: TOWN_CLEARING });
  }
  for (const e of edges) {
    const { mid, a, b } = edgeWorld(e);
    out.push({ x: mid.x, z: mid.z, r: ROAD_CLEARING });
    out.push({ x: mid.x + (a.x - mid.x) * 0.55, z: mid.z + (a.z - mid.z) * 0.55, r: ROAD_CLEARING });
    out.push({ x: mid.x + (b.x - mid.x) * 0.55, z: mid.z + (b.z - mid.z) * 0.55, r: ROAD_CLEARING });
  }
  return out;
}

/** The props left standing: a prop goes when its footprint reaches into a clearing. With nothing to clear the same map is returned. */
export function clearAround(groups: ReadonlyMap<PropKind, Placed[]>, spots: readonly Clearing[]): ReadonlyMap<PropKind, Placed[]> {
  if (spots.length === 0) return groups;
  const out = new Map<PropKind, Placed[]>();
  for (const [kind, items] of groups) {
    if (NEVER_CLEARED.has(kind)) {
      out.set(kind, items);
      continue;
    }
    const reach = FOOTPRINT[kind] * 0.5;
    out.set(
      kind,
      items.filter((p) => !spots.some((c) => Math.hypot(p.wx - c.x, p.wz - c.z) < c.r + reach * p.scale)),
    );
  }
  return out;
}
