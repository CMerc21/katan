"use client";

/**
 * The barbarian fleet's track on the table (docs/phase12.md §4, docs/rules.md
 * §16.6): a chain of sea hexes hooked onto the board's top-left corner, the
 * way the fleet's tiles attach to a real board, each a modelled hex of dark
 * water with crests, rocks, a wreck or a raiders' totem; a buoy for every
 * step of the course from the open sea, gold once the fleet has passed it,
 * to a stone watchtower with a lit beacon on the hex against the board; a
 * barbarian longship (docs/props.md §5) that eases (600 ms) one marker per
 * fleet step, and one threat card anchored in screen space above the far
 * end: the fleet's seven steps as pips, the barbarians' strength against the
 * active knights, and whether the realm would hold. The card carries the
 * `fleet-track` attributes the specs read.
 */

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { FLEET_STEPS, type HexId } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import { LongshipFigure } from "@/board3d/Crown3d";
import { TRACK_TILE_DEPTH, TRACK_TILE_UNIT, usePiece, type PieceName } from "@/board3d/loadPiece";
import { SEA_HEIGHT, type Bounds } from "@/board3d/layout3d";
import { EVENT_DIE_LABEL } from "@/game/labels";
import { HUD_COPY } from "@/hud/hudCopy";
import { Icon } from "@/hud/icons";
import * as P from "@/board3d/palette";
import { barbarianTrackLayout } from "./layout";

const MOVE_MS = 600;
/** The track's hexes are drawn a hair inside the grid so they read as separate tiles. */
const TILE_INSET = TRACK_TILE_UNIT;
/** The three sea tiles the chain is laid from, and the colours of a course buoy's pennant before and after the fleet passes it. */
const TILE_MODELS: readonly PieceName[] = ["track_tile_1", "track_tile_2", "track_tile_3"];
const MARKER_AHEAD = "#efe8d8";
const MARKER_PASSED = "#d9a437";
/** How far past the last step the watchtower stands, so the fleet lands at its foot and not on it. */
const TOWER_SETBACK = 0.34;
/** How far to the side of the course each buoy rides. */
const MARKER_OFFSET = 0.3;

/*
 * Keeping the pills on screen. They are anchored to a world point above the
 * track's open-sea end. On a large Phase 8 board, or after the camera is
 * dragged, that point can project outside the canvas and the pills were
 * clipped by the window edge — "Active knights" rendered as "ctive knights".
 * `pillPosition` below keeps drei's projection but holds the result inside
 * the viewport, clear of the HUD's bands, the left rail and the dice widget.
 */
/** Room the pill block needs; the longest is "Active knights NN (+NN inactive)". */
const PILL_WIDTH = 236;
const PILL_HEIGHT = 124;
/** Clear of the left rail (80) and the top band (`--hud-top` + `--hud-margin`). */
const GUTTER_LEFT = 96;
const GUTTER_TOP = 124;
const GUTTER_RIGHT = 16;
/** The bottom band plus the dice widget that hangs above the tray. */
const GUTTER_BOTTOM = 190;

const projected = new THREE.Vector3();

function clamp(v: number, lo: number, hi: number): number {
  return hi < lo ? lo : Math.min(hi, Math.max(lo, v));
}

function pillPosition(el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }): number[] {
  projected.setFromMatrixPosition(el.matrixWorld).project(camera);
  const halfW = size.width / 2;
  const halfH = size.height / 2;
  // Behind the camera, `project` mirrors the point; the clamp below parks it
  // at the near edge either way, which is what we want for a status readout.
  const x = projected.x * halfW + halfW;
  const y = -(projected.y * halfH) + halfH;
  return [clamp(x, GUTTER_LEFT, size.width - PILL_WIDTH - GUTTER_RIGHT), clamp(y, GUTTER_TOP, size.height - GUTTER_BOTTOM - PILL_HEIGHT)];
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function FleetShip({ from, to, key_ }: { from: { x: number; z: number }; to: { x: number; z: number }; key_: number }) {
  const group = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const seen = useRef(key_);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const now = clock.getElapsedTime() * 1000;
    if (seen.current !== key_) {
      seen.current = key_;
      start.current = now;
    }
    const t = start.current === null ? 1 : Math.min(1, (now - start.current) / MOVE_MS);
    const k = easeInOut(t);
    g.position.x = from.x + (to.x - from.x) * k;
    g.position.z = from.z + (to.z - from.z) * k;
    g.position.y = SEA_HEIGHT + 0.005 + Math.sin(k * Math.PI) * 0.18 + Math.sin(now / 600) * 0.01;
    // The longship's hull runs along its local x axis; it keeps its last heading while at rest.
    if (to.x !== from.x || to.z !== from.z) g.rotation.y = Math.atan2(-(to.z - from.z), to.x - from.x);
  });
  return (
    <group ref={group} position={[to.x, SEA_HEIGHT + 0.005, to.z]} rotation={[0, -Math.PI / 4, 0]} name="fleet-ship">
      <LongshipFigure />
    </group>
  );
}

/**
 * The landing on the hex against the board: a stone watchtower on a rock with a beacon burning on top
 * (`track_tower.glb`), turned to face the course; a squat tower on a red disc until it loads.
 */
function Landing({ x, z, turn, shadows }: { x: number; z: number; turn: number; shadows: boolean }) {
  const y = SEA_HEIGHT;
  const model = usePiece("track_tower", { color: "#9b2226", castShadow: shadows, receiveShadow: shadows });
  if (model) {
    return (
      <group position={[x, y - 0.004, z]} rotation={[0, turn, 0]} name="fleet-landing">
        <primitive object={model} />
      </group>
    );
  }
  return (
    <group position={[x, y, z]} name="fleet-landing">
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.24, 20]} />
        <meshStandardMaterial color="#9b2226" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.13, 0]} castShadow={shadows}>
        <cylinderGeometry args={[0.08, 0.1, 0.26, 8]} />
        <meshStandardMaterial color={P.KEEP_WALL} flatShading />
      </mesh>
      <mesh position={[0, 0.31, 0]} castShadow={shadows}>
        <coneGeometry args={[0.105, 0.1, 8]} />
        <meshStandardMaterial color={P.KEEP_CAP} flatShading />
      </mesh>
    </group>
  );
}

/** One hex of the track: the modelled sea tile (dark water, crests, rocks), or a plain slab until it loads. */
function TrackTile({ x, z, index, materials, shadows }: { x: number; z: number; index: number; materials: THREE.Material[]; shadows: boolean }) {
  const model = usePiece(TILE_MODELS[index % TILE_MODELS.length]!, { color: "#17466b", receiveShadow: shadows });
  if (model) {
    // A hex looks the same turned by a sixth, so each tile is turned differently and no two read alike.
    return (
      <group position={[x, SEA_HEIGHT - TRACK_TILE_DEPTH, z]} rotation={[0, (index * 2 * Math.PI) / 3 + (index % 2 ? Math.PI / 3 : 0), 0]} name={`fleet-tile:${index}`}>
        <primitive object={model} />
      </group>
    );
  }
  return (
    <mesh material={materials} position={[x, SEA_HEIGHT / 2, z]} receiveShadow={shadows} name={`fleet-tile:${index}`}>
      <cylinderGeometry args={[TILE_INSET, TILE_INSET, SEA_HEIGHT, 6]} />
    </mesh>
  );
}

/** A step of the course: a buoy whose pennant turns gold once the fleet has passed it; a flat disc until the model loads. */
function CourseMarker({ x, z, passed, turn, shadows }: { x: number; z: number; passed: boolean; turn: number; shadows: boolean }) {
  const color = passed ? MARKER_PASSED : MARKER_AHEAD;
  const model = usePiece("track_marker", { color, castShadow: shadows, receiveShadow: shadows });
  if (model) {
    return (
      <group position={[x, SEA_HEIGHT, z]} rotation={[0, turn, 0]} name="fleet-marker">
        <primitive object={model} />
      </group>
    );
  }
  return (
    <mesh position={[x, SEA_HEIGHT + 0.006, z]} rotation={[-Math.PI / 2, 0, 0]} name="fleet-marker">
      <circleGeometry args={[0.12, 18]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

/**
 * On open water the track's hexes are a lane of dark, deep water standing a
 * hair proud of the sea: the pale shoal they used to be read as swimming-pool
 * tiles laid on the bay (docs/phase17.md §7). The markers are bone on it and
 * turn gold as the fleet passes.
 */
const SHOAL_TOP = "#123a5c";
const SHOAL_SIDE = "#0d2c47";
const SHOAL_LIFT = 0.03;

export function BarbarianTrack({ view, bounds, shadows = true, outdoor = false }: { view: RedactedState; bounds: Bounds; shadows?: boolean; /** The board stands on open water (docs/phase15.md §5). */ outdoor?: boolean }) {
  void bounds;
  const c = view.crown;
  const hexes = useMemo<HexId[]>(() => [...(Object.keys(view.board.hexes) as HexId[]), ...view.board.sea, ...view.board.frame], [view.board]);
  const layout = useMemo(() => barbarianTrackLayout(hexes, FLEET_STEPS), [hexes]);
  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: outdoor ? SHOAL_SIDE : P.SEA_SIDE, roughness: 0.6, flatShading: true });
    const top = new THREE.MeshStandardMaterial({ color: outdoor ? SHOAL_TOP : P.SEA_TOP, roughness: 0.45, flatShading: true });
    return [side, top, side];
  }, [outdoor]);
  const previous = useRef(0);
  if (!view.scenario?.crown || !c) return null;
  const strength = view.players.reduce((n, p) => n + p.cities.length, 0);
  const defence = c.knights.filter((k) => k.active).reduce((n, k) => n + k.level, 0);
  // Knights that are not active add nothing when the fleet lands (docs/rules.md §16.6): say how much is asleep, and whether the realm would hold.
  const asleep = c.knights.filter((k) => !k.active).reduce((n, k) => n + k.level, 0);
  const holds = defence >= strength;
  const at = (step: number) => (step <= 0 ? layout.start : layout.dots[Math.min(step, FLEET_STEPS) - 1]!);
  const from = at(previous.current);
  const to = at(c.fleet);
  if (previous.current !== c.fleet) previous.current = c.fleet;
  return (
    <group name="barbarian-track" position={[0, outdoor ? SHOAL_LIFT : 0, 0]}>
      {/* The track's sea hexes, from the open sea to the board's corner. */}
      {layout.tiles.map((t, i) => (
        <TrackTile key={i} x={t.x} z={t.z} index={i} materials={materials} shadows={shadows} />
      ))}
      {/* The course: a line of buoys beside the fleet's path, gold once it has passed them, and the watchtower where it lands. */}
      {layout.dots.map((d, i) => {
        const step = i + 1;
        const before = i === 0 ? layout.start : layout.dots[i - 1]!;
        const len = Math.hypot(d.x - before.x, d.z - before.z) || 1;
        const along = { x: (d.x - before.x) / len, z: (d.z - before.z) / len };
        if (step === FLEET_STEPS) return <Landing key={i} x={d.x + along.x * TOWER_SETBACK} z={d.z + along.z * TOWER_SETBACK} turn={Math.atan2(-along.x, -along.z)} shadows={shadows} />;
        // Each buoy rides to one side of the course, alternately, so the ship passes between them rather than over them.
        const side = i % 2 ? 1 : -1;
        return <CourseMarker key={i} x={d.x - along.z * MARKER_OFFSET * side} z={d.z + along.x * MARKER_OFFSET * side} passed={step <= c.fleet} turn={i * 1.9} shadows={shadows} />;
      })}
      <FleetShip from={from} to={to} key_={c.fleet} />
      {/* The threat card stands on the open water left of the landing, below the chain: with the land framed (docs/phase17.md §1)
          the chain's far end is at the frame's corner, and a card anchored there lay across the tiles and the ship.
          The clamp in `pillPosition` holds it against the left gutter. */}
      <Html position={[layout.end.x - 6, 0.2, layout.end.z + 0.1]} zIndexRange={[5, 0]} calculatePosition={pillPosition} style={{ pointerEvents: "none" }}>
        <div
          className="hud-threat"
          role="group"
          aria-label={`Barbarian fleet at step ${c.fleet} of ${FLEET_STEPS}; ${c.attacks} attacks so far`}
          title={`${HUD_COPY.table.barbarians} Strength ${strength} (cities) against defence ${defence} (active knights).${asleep > 0 ? ` ${asleep} more in inactive knights will not count unless they are activated.` : ""} A defence equal to the strength holds.`}
          data-testid="fleet-track"
          data-position={c.fleet}
          data-attacks={c.attacks}
          data-holds={holds ? "true" : "false"}
        >
          <div className="hud-threat-head">
            <Icon name="sail" size={14} />
            <span>Barbarians</span>
            <span className="hud-threat-steps" aria-hidden>
              {Array.from({ length: FLEET_STEPS }, (_, i) => (
                <i key={i} data-on={i < c.fleet ? "true" : undefined} data-last={i === FLEET_STEPS - 1 ? "true" : undefined} />
              ))}
            </span>
            <span className="hud-threat-count">
              <b>{c.fleet}</b>/{FLEET_STEPS}
            </span>
          </div>
          <div className="hud-threat-odds">
            <span className="hud-threat-side" data-side="fleet" title="Barbarian strength: one for every city on the board">
              <Icon name="sail" size={16} />
              <b>{strength}</b>
            </span>
            <span className="hud-threat-vs">vs</span>
            <span className="hud-threat-side" data-side="knights" title="Active knights, by level">
              <Icon name="knight" size={16} />
              <b>{defence}</b>
            </span>
            {asleep > 0 && <span className="hud-threat-asleep" data-testid="fleet-asleep">(+{asleep} inactive)</span>}
          </div>
          {strength > 0 && (
            <div className="hud-threat-verdict" data-testid="fleet-verdict" data-holds={holds ? "true" : "false"}>
              {holds ? "The realm would hold" : `${strength - defence} more needed to hold`}
            </div>
          )}
          {c.fleet > 0 && <span className="sr-only" data-testid="fleet-ship">the fleet is at sea</span>}
          <span className="sr-only" data-testid="fleet-odds">
            {strength} vs {defence}
          </span>
          <span className="sr-only" data-testid="fleet-attacks">
            {c.attacks} attack{c.attacks === 1 ? "" : "s"}
          </span>
          {c.lastEvent && (
            <div className="hud-threat-event" data-testid="last-event-die" title={`Event die: ${EVENT_DIE_LABEL[c.lastEvent]}`}>
              Event die: {EVENT_DIE_LABEL[c.lastEvent]}
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}
