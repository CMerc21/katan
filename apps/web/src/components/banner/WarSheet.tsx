"use client";

/**
 * The war sheet (docs/phase16.md §7, docs/rules.md §18): a non-modal panel
 * over the board for the three things a player does at war. Lay siege: pick
 * the building on the board (or here), choose which ready knights commit and
 * whether a war card rides along, see both strengths and the odds, confirm.
 * Raise a palisade and knock one down hand over to an edge target mode.
 * Every option is one of the driver's legal actions.
 */

import { useMemo, useState } from "react";
import { BANNER_FLOOR, MERCENARY_STRENGTH, WALL_DEFENCE, defenceStrength, defendingKnights, viewToState, warOpen, type Action, type VertexId } from "@katan/engine";
import { siegeOdds } from "@katan/bots";
import type { RedactedState } from "@/driver/types";
import type { TargetMode } from "@/board3d/Interaction";
import { KNIGHT_LEVEL_LABEL, playerName } from "@/game/labels";
import { PLAYER_FILL } from "@/game/theme";
import { Button } from "../ui";
import { Sheet } from "../crown/Sheet";

type Siege = Extract<Action, { type: "SIEGE" }>;
type Card = "none" | "mercenaries" | "sappers";

const percent = (p: number) => `${Math.round(p * 100)}%`;

/** Who owns the building at `vertex`, and what it is. */
export function buildingOf(view: RedactedState, vertex: VertexId): { owner: string; kind: "settlement" | "city"; walled: boolean } | null {
  for (const p of view.players) {
    if (p.cities.includes(vertex)) return { owner: p.id, kind: "city", walled: view.crown?.players[p.id]?.walls.includes(vertex) === true };
    if (p.settlements.includes(vertex)) return { owner: p.id, kind: "settlement", walled: false };
  }
  return null;
}

/** What happens to the building if the siege wins (docs/rules.md §18.7). */
function fallText(view: RedactedState, kind: "settlement" | "city"): string {
  const mode = view.scenario?.banner ?? "calm";
  if (kind === "settlement") return "If it falls you capture it (it costs you a settlement piece) or raze it.";
  if (mode === "calm") return "If it falls the city is sacked back to a settlement and you take 2 of their cards at random.";
  return "If it falls the city is yours (a settlement if you have no city piece left) and you take 2 of their cards at random.";
}

function SiegeSetup({ view, target, sieges, onDispatch }: { view: RedactedState; target: VertexId; sieges: Siege[]; onDispatch: (a: Action) => void }) {
  const options = useMemo(() => sieges.filter((a) => a.target === target), [sieges, target]);
  const eligible = useMemo(() => [...new Set(options.flatMap((a) => a.knights))].sort(), [options]);
  const [left, setLeft] = useState<ReadonlySet<VertexId>>(new Set());
  const [card, setCard] = useState<Card>("none");
  const state = useMemo(() => viewToState(view), [view]);
  const building = buildingOf(view, target);
  if (!building) return null;
  const chosen = eligible.filter((v) => !left.has(v));
  const canMercenaries = options.some((a) => a.card === "mercenaries");
  const canSappers = options.some((a) => a.card === "sappers");
  const useCard: Card = (card === "mercenaries" && canMercenaries) || (card === "sappers" && canSappers) ? card : "none";
  const levelAt = (v: VertexId) => view.crown?.knights.find((k) => k.at === v)?.level ?? 1;
  const attack = chosen.reduce((n, v) => n + levelAt(v), 0) + (useCard === "mercenaries" ? MERCENARY_STRENGTH : 0);
  const defence = defenceStrength(state, target, useCard === "sappers");
  const defenders = defendingKnights(state, building.owner, target);
  const action = options.find((a) => (a.card ?? "none") === useCard && a.knights.length === chosen.length && chosen.every((v) => a.knights.includes(v)));
  const owner = view.players.find((p) => p.id === building.owner);
  const parts = [`${building.kind === "city" ? "city 2" : "settlement 1"}`, ...(building.walled ? [useCard === "sappers" ? "wall ignored" : `wall ${WALL_DEFENCE}`] : []), ...(defenders.length > 0 ? [`knights ${defenders.reduce((n, k) => n + k.level, 0)}`] : [])];
  return (
    <div className="space-y-2" data-testid="siege-setup">
      <p className="text-sm">
        <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: PLAYER_FILL[owner?.color ?? "white"] }} />
        {playerName(view, building.owner)}&rsquo;s {building.walled ? "walled " : ""}
        {building.kind} at {target}
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Knights to commit">
        {eligible.map((v) => {
          const on = !left.has(v);
          return (
            <Button
              key={v}
              size="sm"
              variant={on ? "primary" : "secondary"}
              aria-pressed={on}
              onClick={() =>
                setLeft((s) => {
                  const next = new Set(s);
                  if (on) next.add(v);
                  else next.delete(v);
                  return next;
                })
              }
              data-testid={`siege-knight-${v}`}
            >
              {KNIGHT_LEVEL_LABEL[levelAt(v)]} knight · {levelAt(v)}
            </Button>
          );
        })}
      </div>
      {(canMercenaries || canSappers) && (
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="War card">
          <span className="text-xs text-ink-soft">War card</span>
          <Button size="sm" role="radio" aria-checked={useCard === "none"} variant={useCard === "none" ? "primary" : "secondary"} onClick={() => setCard("none")}>
            None
          </Button>
          {canMercenaries && (
            <Button size="sm" role="radio" aria-checked={useCard === "mercenaries"} variant={useCard === "mercenaries" ? "primary" : "secondary"} onClick={() => setCard("mercenaries")} data-testid="siege-card-mercenaries">
              Mercenaries (+{MERCENARY_STRENGTH})
            </Button>
          )}
          {canSappers && (
            <Button size="sm" role="radio" aria-checked={useCard === "sappers"} variant={useCard === "sappers" ? "primary" : "secondary"} onClick={() => setCard("sappers")} data-testid="siege-card-sappers">
              Sappers (ignore the wall)
            </Button>
          )}
        </div>
      )}
      <p className="text-sm tabular-nums" data-testid="siege-strengths">
        <strong>Attack {attack}</strong> against <strong>defence {defence}</strong> <span className="text-xs text-ink-soft">({parts.join(" + ")})</span>
        {attack > 0 && <span className="ml-1 text-xs text-ink-soft">· about {percent(siegeOdds(attack, defence))} if you fight to the end</span>}
      </p>
      <p className="text-xs text-ink-soft">
        {fallText(view, building.kind)} Winning earns a battle honour (+1 point); so does holding you off. Committed knights are spent for the turn, and each point you lose wounds one.
      </p>
      <div className="flex justify-end">
        <Button variant="primary" disabled={!action} reason={chosen.length === 0 ? "Commit at least one knight" : "Not an option"} onClick={() => action && onDispatch(action)} data-testid="siege-confirm">
          Lay siege
        </Button>
      </div>
    </div>
  );
}

export function WarSheet({ view, me, legal, mode, target, onMode, onTarget, onDispatch, onClose }: { view: RedactedState; me: string; legal: Action[]; mode: TargetMode; target: VertexId | null; onMode: (m: TargetMode) => void; onTarget: (v: VertexId) => void; onDispatch: (a: Action) => void; onClose: () => void }) {
  const sieges = useMemo(() => legal.filter((a): a is Siege => a.type === "SIEGE"), [legal]);
  const targets = useMemo(() => [...new Set(sieges.map((a) => a.target))].sort(), [sieges]);
  const canBuild = legal.some((a) => a.type === "BUILD_PALISADE");
  const canBreak = legal.some((a) => a.type === "BREAK_PALISADE");
  const open = useMemo(() => warOpen(viewToState(view)), [view]);
  const closed = open ? null : "War opens after the first barbarian attack";
  const banner = view.banner;
  const mine = banner?.palisades.filter((p) => p.owner === me).length ?? 0;
  const floor = BANNER_FLOOR[view.scenario?.banner ?? "calm"];
  const picked = mode === "siege" && target !== null && targets.includes(target) ? target : null;
  return (
    <Sheet title="War" testId="war-sheet" side>
      <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="War actions">
        <Button size="sm" variant={mode === "siege" ? "primary" : "secondary"} aria-pressed={mode === "siege"} disabled={targets.length === 0} reason={closed ?? "No ready knight of yours stands next to a building you can besiege"} onClick={() => onMode("siege")} data-testid="war-siege">
          Lay siege
        </Button>
        <Button size="sm" variant={mode === "palisade" ? "primary" : "secondary"} aria-pressed={mode === "palisade"} disabled={!canBuild} reason={mine >= 3 ? "All three of your palisades are up" : "Needs 1 wood + 1 clay and a road of yours without one"} onClick={() => onMode("palisade")} data-testid="war-palisade">
          Raise a palisade
        </Button>
        <Button size="sm" variant={mode === "breakPalisade" ? "primary" : "secondary"} aria-pressed={mode === "breakPalisade"} disabled={!canBreak} reason={closed ?? "Needs ready knights of total level 2 at an opposing palisade"} onClick={() => onMode("breakPalisade")} data-testid="war-break">
          Knock one down
        </Button>
        <Button size="sm" variant="quiet" className="ml-auto" aria-label="Close" onClick={onClose} data-testid="war-close">
          ✕
        </Button>
      </div>
      {mode === "siege" && picked === null && (
        <div data-testid="siege-targets">
          <p className="mb-1 text-xs text-ink-soft">Choose the building on the board, or here:</p>
          <div className="flex flex-wrap gap-1.5">
            {targets.map((v) => {
              const b = buildingOf(view, v);
              return (
                <Button key={v} size="sm" onClick={() => onTarget(v)} data-testid={`siege-target-${v}`}>
                  {b ? `${playerName(view, b.owner)}'s ${b.kind}` : "Building"} at {v}
                </Button>
              );
            })}
          </div>
        </div>
      )}
      {picked !== null && <SiegeSetup key={picked} view={view} target={picked} sieges={sieges} onDispatch={onDispatch} />}
      {mode === "palisade" && <p className="text-xs text-ink-soft">Click one of your roads. A palisade costs 1 wood + 1 clay and stops other players&rsquo; knights from marching along that road. You have {mine} of 3 up.</p>}
      {mode === "breakPalisade" && <p className="text-xs text-ink-soft">Click an opposing palisade next to your knights. The knights that tear it down are spent for the turn.</p>}
      {mode !== "siege" && mode !== "palisade" && mode !== "breakPalisade" && (
        <p className="text-xs text-ink-soft">
          {closed ?? "Ready knights standing next to another player's settlement or city may besiege it."} Nobody can be cut below {floor} building{floor === 1 ? "" : "s"}, and a metropolis cannot be attacked.
        </p>
      )}
    </Sheet>
  );
}
