"use client";

/**
 * Banner & Blade on the diorama (docs/phase16.md §7): palisades across
 * roads, the rubble of a razed settlement while it can still be ransomed,
 * and the ring round a building under siege. The palisade is the Blender-built
 * `palisade.glb` (tools/models/palisade.py), with the procedural stakes as the
 * fallback until it loads; the rest is procedural.
 */

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { EdgeId, PlayerColor, VertexId } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import { PLAYER_FILL } from "@/game/theme";
import { SLAB_HEIGHT, edgeWorld, vertexWorld } from "./layout3d";
import { usePiece } from "./loadPiece";
import * as P from "./palette";
import { Mat } from "./Pieces";

/** Drawn a little over life size so it reads from the table view. */
const PALISADE_SCALE = 1.3;

/** Stakes across the road, from one verge to the other: [offset across, height]. */
const STAKES: readonly (readonly [number, number])[] = [
  [-0.17, 0.2],
  [-0.085, 0.25],
  [0, 0.22],
  [0.085, 0.26],
  [0.17, 0.2],
];

/**
 * A palisade in its own frame: the road runs along local X (as the road
 * figure's group does), the stakes stand in a row across it. Sharpened tips
 * and a pennant take the owner's colour.
 */
export function PalisadeFigure({ color, ghost = false, shadows = true }: { color: PlayerColor; ghost?: boolean; shadows?: boolean }) {
  const tint = PLAYER_FILL[color];
  const cast = shadows && !ghost;
  const model = usePiece("palisade", { color: tint, ghost, castShadow: cast, receiveShadow: shadows });
  if (model) {
    // The model is built across the road on its own X with the road along Z, and already at its board size (PIECES.palisade): turn it a quarter and undo the callers' PALISADE_SCALE.
    return (
      <group name="palisade" rotation={[0, Math.PI / 2, 0]} scale={1 / PALISADE_SCALE}>
        <primitive object={model} />
      </group>
    );
  }
  return (
    <group name="palisade">
      {STAKES.map(([z, h]) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[0, h / 2, 0]} castShadow={cast}>
            <cylinderGeometry args={[0.026, 0.032, h, 7]} />
            <Mat color={P.FRAME_WOOD} ghost={ghost} />
          </mesh>
          <mesh position={[0, h + 0.03, 0]} castShadow={cast}>
            <coneGeometry args={[0.028, 0.06, 7]} />
            <Mat color={tint} ghost={ghost} />
          </mesh>
        </group>
      ))}
      {/* Two rails lash the stakes together. */}
      {[0.07, 0.15].map((y) => (
        <mesh key={y} position={[0.03, y, 0]}>
          <boxGeometry args={[0.018, 0.022, 0.4]} />
          <Mat color={P.DARK} ghost={ghost} />
        </mesh>
      ))}
      {/* A pennant on the tallest stake. */}
      <mesh position={[0, 0.36, 0.085]}>
        <cylinderGeometry args={[0.006, 0.006, 0.14, 5]} />
        <Mat color={P.DARK} ghost={ghost} />
      </mesh>
      <mesh position={[0.035, 0.4, 0.085]}>
        <boxGeometry args={[0.07, 0.04, 0.004]} />
        <Mat color={tint} ghost={ghost} />
      </mesh>
    </group>
  );
}

function PalisadeAt({ edge, color, shadows }: { edge: EdgeId; color: PlayerColor; shadows: boolean }) {
  const { mid, angle } = edgeWorld(edge);
  return (
    <group position={[mid.x, SLAB_HEIGHT, mid.z]} rotation={[0, -angle, 0]} scale={PALISADE_SCALE} name={`palisade:${edge}`}>
      <PalisadeFigure color={color} shadows={shadows} />
    </group>
  );
}

/** What is left of a razed settlement: a few charred stones and a stump of the frame. */
function Rubble({ vertex }: { vertex: VertexId }) {
  const p = vertexWorld(vertex);
  return (
    <group position={[p.x, SLAB_HEIGHT, p.z]} name={`rubble:${vertex}`}>
      {(
        [
          [-0.06, 0.02, 0.03, 0.07, 0.3],
          [0.05, 0.018, -0.04, 0.06, 1.1],
          [0.01, 0.025, 0.07, 0.05, 2.0],
          [-0.02, 0.015, -0.07, 0.045, 0.7],
        ] as const
      ).map(([x, y, z, size, turn]) => (
        <mesh key={`${x}:${z}`} position={[x, y, z]} rotation={[0, turn, 0.2]}>
          <boxGeometry args={[size, size * 0.6, size * 0.8]} />
          <Mat color={P.DARK} />
        </mesh>
      ))}
      <mesh position={[0.02, 0.05, 0]} rotation={[0, 0, 0.35]}>
        <boxGeometry args={[0.02, 0.1, 0.02]} />
        <Mat color={P.FRAME_WOOD} />
      </mesh>
    </group>
  );
}

/** The ring round a building under siege, in the attacker's colour. It breathes when `idle` motion is on. */
function SiegeRing({ vertex, color, idle }: { vertex: VertexId; color: PlayerColor; idle: boolean }) {
  const p = vertexWorld(vertex);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const s = idle ? 1 + Math.sin(clock.getElapsedTime() * 5) * 0.08 : 1;
    ring.current.scale.set(s, s, 1);
  });
  return (
    <group position={[p.x, SLAB_HEIGHT + 0.012, p.z]} name={`siege:${vertex}`}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.58, 36]} />
        <meshBasicMaterial color={PLAYER_FILL[color]} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.6, 0.63, 36]} />
        <meshBasicMaterial color="#b12a2e" transparent opacity={0.8} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Everything Banner & Blade adds to the board, from the rendered view. */
export function BannerBoard({ view, shadows, idle, siege: shown = null }: { view: RedactedState; shadows: boolean; idle: boolean; /** The siege on screen, when the caller follows it through the event stream (the phase lags the animation). */ siege?: { target: VertexId; attacker: string } | null }) {
  const b = view.banner;
  if (!b || !view.scenario?.banner) return null;
  const colorOf = new Map(view.players.map((p) => [p.id, p.color] as const));
  const prompt = view.phase.kind === "modulePrompt" && (view.phase.prompt.kind === "siege" || view.phase.prompt.kind === "siegeSpoils") ? view.phase.prompt : null;
  const siege = shown ?? (prompt ? { target: prompt.target, attacker: prompt.playerId } : null);
  return (
    <group name="banner">
      {b.palisades.map((p) => (
        <PalisadeAt key={p.edge} edge={p.edge} color={colorOf.get(p.owner) ?? "white"} shadows={shadows} />
      ))}
      {b.razed.map((r) => (
        <Rubble key={r.vertex} vertex={r.vertex} />
      ))}
      {siege && <SiegeRing vertex={siege.target} color={colorOf.get(siege.attacker) ?? "white"} idle={idle} />}
    </group>
  );
}

/** The sr-only lines for the module's pieces. */
export function bannerPieceList(view: RedactedState): { key: string; piece: string; color?: PlayerColor; text: string }[] {
  const out: { key: string; piece: string; color?: PlayerColor; text: string }[] = [];
  const b = view.banner;
  if (!b || !view.scenario?.banner) return out;
  const player = (id: string) => view.players.find((p) => p.id === id);
  for (const p of b.palisades) {
    const owner = player(p.owner);
    out.push({ key: `palisade:${p.edge}`, piece: "palisade", ...(owner ? { color: owner.color } : {}), text: `${owner?.name ?? p.owner}'s palisade on ${p.edge}` });
  }
  for (const r of b.razed) out.push({ key: `rubble:${r.vertex}`, piece: "rubble", text: `The ruins of ${player(r.owner)?.name ?? r.owner}'s settlement at ${r.vertex}` });
  return out;
}
