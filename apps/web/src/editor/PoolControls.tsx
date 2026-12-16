"use client";

/**
 * Fine control over what a board draws (docs/rules.md §13.3, §17.4): the
 * harbour count and the islands harbours may stand on, and the face-down
 * bags — what is in each, what must be drawn, and which islands have a bag
 * of their own. Pure presentation over the editor's model actions.
 */

import { useMemo, useState } from "react";
import { TERRAINS, discoveryPoolFor, harborTarget, poolGroups, producesOnToken, type BoardDefinition, type DiscoveryBag, type HarborPlacement, type Terrain } from "@katan/engine";
import { Button } from "@/components/ui";
import { TERRAIN_FILL } from "@/game/theme";
import type { EditorAction } from "./model";

export const TERRAIN_LABEL: Record<Terrain, string> = { forest: "Forest", claypit: "Clay pit", meadow: "Meadow", farmland: "Farmland", mountain: "Mountain", wasteland: "Wasteland", gold: "Gold", lake: "Lake" };
const NUMBERS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] as const;

function countsOf<T>(list: readonly T[]): Map<T, number> {
  const m = new Map<T, number>();
  for (const x of list) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
}

/** `list` with `item` added once, or its last copy removed. */
function step<T>(list: readonly T[], item: T, delta: 1 | -1): T[] {
  const out = [...list];
  if (delta > 0) out.push(item);
  else {
    const k = out.lastIndexOf(item);
    if (k >= 0) out.splice(k, 1);
  }
  return out;
}

function Stepper({ value, onStep, label, testId, min = 0, max = Infinity }: { value: number; onStep: (d: 1 | -1) => void; label: string; testId?: string; min?: number; max?: number }) {
  return (
    <span className="inline-flex items-center">
      <button type="button" className="rounded px-1 hover:bg-parchment-deep disabled:opacity-30" aria-label={`One fewer: ${label}`} onClick={() => onStep(-1)} disabled={value <= min}>
        −
      </button>
      <span className="w-4 text-center tabular-nums" data-testid={testId}>
        {value}
      </span>
      <button type="button" className="rounded px-1 hover:bg-parchment-deep disabled:opacity-30" aria-label={`One more: ${label}`} onClick={() => onStep(1)} disabled={value >= max}>
        +
      </button>
    </span>
  );
}

/** docs/rules.md §13.3: harbours per game and where they may go. */
export function HarborPlacementControls({ def, islands, startIslands, dispatch }: { def: BoardDefinition; islands: number; startIslands: readonly number[]; dispatch: (a: EditorAction) => void }) {
  const placement = def.harborPlacement;
  const set = (p: HarborPlacement | null) => dispatch({ type: "setHarborPlacement", placement: p });
  const count = harborTarget(def);
  const where = placement?.islands;
  const chosen = Array.isArray(where) ? where : [];
  const fixed = def.generation.harbors === "fixed";
  return (
    <div className="mt-2 rounded-md border border-line/70 p-1.5 text-xs" data-testid="harbor-placement">
      <div className="flex items-center justify-between gap-1">
        <span className="font-semibold">Harbours per game</span>
        <span className="flex items-center gap-1">
          <Stepper value={count} label="harbours per game" testId="harbor-count" max={30} onStep={(d) => set({ ...placement, count: Math.max(0, count + d) })} />
          <button type="button" className={`text-[11px] underline ${placement?.count !== undefined ? "" : "opacity-50"}`} disabled={placement?.count === undefined} onClick={() => set(placement?.islands !== undefined ? { islands: placement.islands } : null)} data-testid="harbor-count-auto">
            {placement?.count !== undefined ? "Auto" : "auto"}
          </button>
        </span>
      </div>
      {islands > 1 && (
        <div className="mt-1">
          <span className="font-semibold">Harbours on</span>
          <div className="mt-0.5 flex flex-wrap gap-1" role="group" aria-label="Islands harbours may stand on">
            <Button size="sm" variant={where === undefined ? "primary" : "secondary"} aria-pressed={where === undefined} onClick={() => set(placement?.count !== undefined ? { count: placement.count } : null)} data-testid="harbor-islands-all">
              Every island
            </Button>
            <Button size="sm" variant={where === "start" ? "primary" : "secondary"} aria-pressed={where === "start"} onClick={() => set({ ...placement, islands: "start" })} title={startIslands.length === 0 ? "Pick starting islands under Scenario; until then this means every island" : `Islands ${startIslands.map((i) => i + 1).join(", ")}`} data-testid="harbor-islands-start">
              Starting islands
            </Button>
            {Array.from({ length: islands }, (_, i) => {
              const on = chosen.includes(i);
              return (
                <Button key={i} size="sm" variant={on ? "primary" : "secondary"} aria-pressed={on} onClick={() => set({ ...placement, islands: on ? chosen.filter((x) => x !== i) : [...chosen, i] })} data-testid={`harbor-island-${i}`}>
                  {i + 1}
                </Button>
              );
            })}
          </div>
        </div>
      )}
      <p className="mt-1 text-[11px] leading-snug text-ink-soft">
        {fixed
          ? "Harbours are Fixed, so these only apply after switching Harbours to Shuffle under Game setup."
          : def.harbors.length > 0
            ? `Each game picks ${Math.min(count, def.harbors.length)} of the ${def.harbors.length} placed spots at random. Clear them to have spots chosen around the coast instead.`
            : "Spots are spread around the coast of the chosen islands each game. Auto-place shows one layout."}
      </p>
    </div>
  );
}

/** The bag an editor scope reads and writes: the shared bag (null) or an island's own. */
function bagOf(def: BoardDefinition, island: number | null): DiscoveryBag | undefined {
  if (island === null) return def.discovery;
  return def.discovery?.islands?.find((b) => b.island === island);
}

/** docs/rules.md §17.4: the face-down bags, by island. */
export function DiscoveryBagControls({ def, islands, dispatch }: { def: BoardDefinition; islands: readonly string[][]; dispatch: (a: EditorAction) => void }) {
  const groups = useMemo(() => poolGroups(def), [def]);
  // Pool tiles per island, whichever bag they draw from now.
  const tilesOn = useMemo(() => {
    const index = new Map<string, number>();
    islands.forEach((c, i) => c.forEach((h) => index.set(h, i)));
    const out = new Map<number, number>();
    for (const h of def.hexes) if (h.kind === "land" && h.extras?.discover === "pool") {
      const i = index.get(`${h.at.q},${h.at.r}`);
      if (i !== undefined) out.set(i, (out.get(i) ?? 0) + 1);
    }
    return out;
  }, [def, islands]);
  const [scope, setScope] = useState<number | null>(null);
  const own = scope === null ? true : bagOf(def, scope) !== undefined;
  const reading = scope !== null && own ? scope : null;
  const resolved = useMemo(() => discoveryPoolFor(def, reading), [def, reading]);
  const tiles = groups.get(reading)?.length ?? 0;
  const raw = bagOf(def, reading);
  const terrainCounts = countsOf(resolved.terrains);
  const requireCounts = countsOf(resolved.require);
  const tokenCounts = countsOf(resolved.tokens);
  const requireTokenCounts = countsOf(resolved.requireTokens);
  const write = (patch: Partial<DiscoveryBag>) => {
    const next: DiscoveryBag = {
      terrains: resolved.terrains,
      ...(raw?.tokens || patch.tokens || patch.requireTokens ? { tokens: resolved.tokens } : {}),
      require: resolved.require,
      requireTokens: resolved.requireTokens,
      ...patch,
    };
    dispatch({ type: "setDiscoveryBag", island: reading, bag: next });
  };
  const islandScopes = islands.map((_, i) => i).filter((i) => (tilesOn.get(i) ?? 0) > 0 || bagOf(def, i) !== undefined);
  const producingTiles = resolved.terrains.length > 0 ? Math.min(tiles, resolved.terrains.filter(producesOnToken).length) : 0;
  return (
    <div className="mt-1.5 text-xs" data-testid="discovery-pool">
      {islands.length > 1 && islandScopes.length > 0 && (
        <div className="mb-1 flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Which bag to edit">
          <Button size="sm" variant={scope === null ? "primary" : "secondary"} aria-pressed={scope === null} onClick={() => setScope(null)} data-testid="pool-scope-shared">
            Shared
          </Button>
          {islandScopes.map((i) => (
            <Button key={i} size="sm" variant={scope === i ? "primary" : "secondary"} aria-pressed={scope === i} onClick={() => setScope(i)} data-testid={`pool-scope-${i}`}>
              Island {i + 1}
              {bagOf(def, i) ? " ★" : ""}
            </Button>
          ))}
        </div>
      )}
      {scope !== null && !own ? (
        <div className="rounded-md border border-line/70 p-1.5">
          <p className="text-[11px] text-ink-soft">Island {scope + 1}&apos;s {tilesOn.get(scope) ?? 0} face-down tile(s) draw from the shared bag.</p>
          <Button size="sm" className="mt-1" onClick={() => dispatch({ type: "setDiscoveryBag", island: scope, bag: {} })} data-testid="pool-island-own">
            Give island {scope + 1} its own bag
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <span className="font-semibold">
              {scope === null ? "Shared bag" : `Island ${scope + 1}'s bag`}: {resolved.terrains.length} for {tiles} tile{tiles === 1 ? "" : "s"}
            </span>
            {scope === null ? (
              <button type="button" className={`text-[11px] underline ${raw && (raw.terrains || raw.tokens || raw.require || raw.requireTokens) ? "" : "opacity-50"}`} disabled={!raw || !(raw.terrains || raw.tokens || raw.require || raw.requireTokens)} onClick={() => dispatch({ type: "setDiscoveryBag", island: null, bag: null })} data-testid="discovery-pool-auto">
                {raw && (raw.terrains || raw.tokens || raw.require || raw.requireTokens) ? "Back to automatic" : "Automatic"}
              </button>
            ) : (
              <button type="button" className="text-[11px] underline" onClick={() => dispatch({ type: "setDiscoveryBag", island: scope, bag: null })} data-testid="pool-island-shared">
                Use the shared bag
              </button>
            )}
          </div>
          <table className="mt-1 w-full">
            <thead>
              <tr className="text-[10px] text-ink-soft">
                <th className="text-left font-normal">Terrain</th>
                <th className="font-normal" title="How many are in the bag; 0 keeps it off the face-down tiles">
                  In bag
                </th>
                <th className="font-normal" title="Always drawn, whatever else comes up">
                  Must draw
                </th>
              </tr>
            </thead>
            <tbody>
              {TERRAINS.map((t) => {
                const inBag = terrainCounts.get(t) ?? 0;
                const must = requireCounts.get(t) ?? 0;
                return (
                  <tr key={t}>
                    <td>
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-3 w-3 rounded-sm border border-ink/40" style={{ background: TERRAIN_FILL[t] }} />
                        {TERRAIN_LABEL[t]}
                      </span>
                    </td>
                    <td className="text-center">
                      <Stepper value={inBag} label={`${TERRAIN_LABEL[t]} in the bag`} testId={`pool-count-${t}`} onStep={(d) => write({ terrains: step(resolved.terrains, t, d), ...(d < 0 && must >= inBag ? { require: step(resolved.require, t, -1) } : {}) })} />
                    </td>
                    <td className="text-center">
                      <Stepper value={must} label={`${TERRAIN_LABEL[t]} always drawn`} testId={`pool-require-${t}`} max={inBag} onStep={(d) => write({ require: step(resolved.require, t, d) })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <table className="mt-1.5 w-full" data-testid="pool-numbers">
            <thead>
              <tr className="text-[10px] text-ink-soft">
                <th className="text-left font-normal">Number</th>
                <th className="font-normal">In bag</th>
                <th className="font-normal" title="Always dealt to a face-down tile that takes a number">
                  Must deal
                </th>
              </tr>
            </thead>
            <tbody>
              {NUMBERS.map((n) => {
                const inBag = tokenCounts.get(n) ?? 0;
                const must = requireTokenCounts.get(n) ?? 0;
                return (
                  <tr key={n}>
                    <td className={`tabular-nums ${n === 6 || n === 8 ? "font-semibold text-clay" : ""}`}>{n}</td>
                    <td className="text-center">
                      <Stepper value={inBag} label={`${n} in the bag`} testId={`pool-token-${n}`} onStep={(d) => write({ tokens: step(resolved.tokens, n, d), ...(d < 0 && must >= inBag ? { requireTokens: step(resolved.requireTokens, n, -1) } : {}) })} />
                    </td>
                    <td className="text-center">
                      <Stepper value={must} label={`${n} always dealt`} testId={`pool-require-token-${n}`} max={inBag} onStep={(d) => write({ requireTokens: step(resolved.requireTokens, n, d) })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] leading-snug text-ink-soft">
            Each game draws {tiles} from the bag: the Must draw ones first, the rest at random. A terrain or number at 0 never shows up. Up to {producingTiles} tile{producingTiles === 1 ? "" : "s"} take a number; numbers short of that are topped up automatically.
          </p>
        </>
      )}
    </div>
  );
}
