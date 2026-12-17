"use client";

/**
 * The diorama board (docs/phase7-5.md §2): one Canvas with the camera rig,
 * lights, table, tiles, props, harbours, pieces, robber, interaction layer,
 * dice, projector and quality-gated post-processing. Accessible target
 * buttons are laid over the canvas at projected positions so keyboard and
 * assistive users (and the e2e specs) can act without raycasting.
 */

import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, Vignette } from "@react-three/postprocessing";
import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as THREE from "three";
import type { Action, EdgeId, HexId, PlayerColor, Terrain, VertexId } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import type { Step } from "@/game/eventQueue";
import { useAnchors } from "@/components/anim/anchors";
import { CameraRig } from "./Camera";
import { Atmosphere, smokes, type Chimney } from "./Atmosphere";
import { prefersReducedMotion } from "@/game/settings";
import { AnimatedPirate, AnimatedRobber, DiceTray3D, Projector, projectWorld, type CameraSnapshot } from "./Effects3d";
import { Foam } from "./Foam";
import { Harbor } from "./Harbor";
import { INTERACTION_LAYER, InteractionLayer, NO_PICK, computeTargets, targetLabel, targetName, type CrownPick, type TargetMode } from "./Interaction";
import { clearings } from "./clearings";
import { boardBounds, cameraBounds, hexWorld, edgeWorld, ringAround, vertexWorld, SLAB_HEIGHT, type Bounds, type World } from "./layout3d";
import { TERRAIN_LIFT } from "./slab";
import { DioramaEnvironment } from "./environment";
import { setLightPool, setSeaTint, tickAmbient, withAmbient } from "./ambient";
import { DEFAULT_SCENE, RAFT_DECK, SCENES, type SceneConfig, type SceneId } from "./scene";
import { Mountains, Ocean, Rafts, Sky } from "./Scenery";
import { CityFigure, RoadFigure, SettlementFigure, ShipFigure } from "./Pieces";
import { Props, type PropHex } from "./Props";
import { FrameWatchdog, QUALITY_PRESETS, detectQuality, readDeviceInfo, type Quality } from "./quality";
import { woodTexture } from "./textures";
import { bankLayout } from "@/board/props/layout";
import { Icon } from "@/hud/icons";
import { cardLabel, portLabel } from "@/game/labels";
import { PLAYER_FILL, PLAYER_TEXT } from "@/game/theme";
import { robberMarks, type RobberMark } from "@/hud/story";
import { Tiles, type TileInfo } from "./Tiles";
import { FaceDownTiles } from "./Discovery3d";
import { WayfarersBoard, wayfarersPieceList } from "./Wayfarers3d";
import { CrownBoard, CrownCityFigure, crownCityUpgrades, crownPieceList } from "./Crown3d";
import { BannerBoard, bannerPieceList } from "./Banner3d";

export type { CrownPick, TargetMode };

export interface Board3DProps {
  view: RedactedState;
  legal: Action[];
  mode: TargetMode;
  /** Move-ship mode: the ship picked so far (docs/phase9.md §8). */
  moveFrom?: EdgeId | null;
  onPickShip?: (edge: EdgeId) => void;
  /** Wagon mode (docs/phase10.md §7): the stops picked so far and the pick callback. */
  wagonPath?: readonly VertexId[];
  onPickStep?: (vertex: VertexId) => void;
  /** Crown & Castle (docs/phase11.md §11): the knight being moved / the first pick of a two-step card, and the pick callbacks. */
  crownPick?: CrownPick;
  /** Banner & Blade (docs/phase16.md §7): the building under siege and who attacks it. */
  siege?: { target: VertexId; attacker: string } | null;
  onPickKnight?: (vertex: VertexId) => void;
  onPick?: (id: string) => void;
  meColor: PlayerColor;
  /** A player whose pieces are outlined (a hovered banner), or null. */
  highlight?: string | null | undefined;
  onAction: (action: Action) => void;
  step?: Step | null;
  onSkip?: (() => void) | undefined;
  /** Esc / tap on empty table cancels targeting mode. */
  onCancelMode?: () => void;
  /** Effective quality (after auto-detection and step-downs). */
  quality: Quality;
  /** The watchdog asked for one step down (docs/phase7-5.md §6). Omit it (a manual preset) and no watchdog runs. */
  onDegrade?: (next: Quality) => void;
  /** Auto-detection result on first load, when the setting is "auto". */
  onDetected?: (q: Quality) => void;
  followTurns?: boolean;
  /** HTML anchored to a hex (the steal popover) or a vertex (the knight menu). */
  overlay?: { hex: HexId; node: ReactNode } | { vertex: VertexId; node: ReactNode } | null;
  /** Editor mode: top-down orthographic-ish framing and ghost cells (Phase 8). */
  children?: ReactNode;
  /** The props that stand on the table (bank, piece piles, cards). Outdoors they are lifted onto rafts. */
  tableProps?: ReactNode;
  /** The bounds `tableProps` are laid out from, where they differ from the diorama's own (which include the decorative sea ring). */
  tableBounds?: Bounds;
  /** Where the board stands (docs/phase15.md §5). */
  scene?: SceneId;
  /** The board is covered (a hotseat handoff): hold the load-in swoop until it is uncovered. */
  introHeld?: boolean;
}

/**
 * Key, rim and fill (docs/props.md §6). A directional key from azimuth −40°
 * with PCF soft shadows; a dim cool rim from the opposite side, which draws a
 * lit edge on every figurine without filling the shadows; and a small
 * hemisphere on top of the image-based light in `environment.ts`. The key's
 * colour, height and strength, the fill and the exposure belong to the scene
 * (`scene.ts`): a low amber lamp-lit afternoon at the table, a high clear day
 * outdoors.
 *
 * The key/ambient ratio is the "washed" dial: with too much ambient every
 * form is compressed into the same mid band. The stylised low-poly look this
 * board is after runs near 4.5:1, so the key is strong and the ambient low.
 *
 * The key's shadow camera is fitted to the land, not the whole board. The sea
 * and frame tiles cast nothing worth seeing, and on a board with a wide sea
 * they were taking most of the shadow map's resolution — which is why nothing
 * used to read as standing on anything.
 */
export const KEY_AZIMUTH = (-40 * Math.PI) / 180;
export const RIM_AZIMUTH = KEY_AZIMUTH + Math.PI;
export const RIM_ELEVATION = (26 * Math.PI) / 180;

/** The shadow frustum reaches this far past the land's radius, so piers and coastal ships still cast. */
export const SHADOW_MARGIN = 1.5;

/*
 * `NeutralToneMapping` (Khronos PBR Neutral) replaces r3f's ACES default. ACES
 * is built for filmed footage and desaturates exactly the saturated mid-tones
 * this palette is made of — it was turning the terrain colours in `palette.ts`
 * to mud. Neutral keeps them and only rolls off the highlights. The exposure
 * is the scene's.
 */
/** The contact-shadow plane clears the land tops' relief (±`LAND_RELIEF`). */
export const CONTACT_LIFT = 0.03;

/**
 * The post-processing composer switches the renderer's `autoClear` off for
 * good, and the contact-shadow pass renders into its own target without
 * clearing it. Together that left every moving thing's shadow painted on for
 * ever: a gull circling a sea tile drew a dark ring on it. One of these on
 * either side of `ContactShadows` (frame callbacks run in mount order) turns
 * clearing on for that pass and back off for the composer.
 */
function AutoClear({ on }: { on: boolean }) {
  useFrame(({ gl }) => {
    gl.autoClear = on;
  });
  return null;
}

/** How many frames the contact shadows are redrawn for after anything on the board changes. */
export const CONTACT_FRAMES = 120;

/**
 * Grounding for the pieces and props on High: the plane sits just clear of
 * the tops' relief, so the slabs themselves never darken it.
 *
 * The pass draws the whole scene a second time, which on High was half again
 * as many draw calls every frame for shadows that only change when a piece
 * does. So it runs for `CONTACT_FRAMES` and then holds its picture: drei
 * restarts the count whenever the component renders again, which happens on
 * every change of the game (this renders with `Board3D`) and when a model
 * finishes loading (the bump below). Gulls and smoke no longer drag a blob
 * across the tiles either.
 */
function GroundShadows({ landBounds }: { landBounds: Bounds }) {
  const [, bump] = useState(0);
  useEffect(() => {
    const manager = THREE.DefaultLoadingManager;
    const before = manager.onLoad;
    manager.onLoad = () => {
      before?.();
      bump((n) => n + 1);
    };
    return () => {
      manager.onLoad = before;
    };
  }, []);
  return (
    <>
      <AutoClear on />
      <ContactShadows
        position={[landBounds.cx, SLAB_HEIGHT + CONTACT_LIFT, landBounds.cz]}
        scale={(landBounds.radius + SHADOW_MARGIN) * 2}
        resolution={1024}
        far={0.9}
        blur={2.4}
        opacity={0.5}
        frames={CONTACT_FRAMES}
      />
      <AutoClear on={false} />
    </>
  );
}

/**
 * Atmospheric depth. Without fog the table (or the sea) runs to a hard
 * horizon, which flattens the scene into a single plane; the fog colour is
 * the scene's backdrop, so the table dissolves into the dark and the sea into
 * the haze under the sky instead of ending.
 *
 * The fog follows the camera: its planes are set in board radii past the
 * camera's distance to the board's centre (`fogNear`, `fogFar` in
 * `scene.ts`), so the board itself stays clear at any zoom and only what
 * lies beyond it fades.
 */
function DepthFog({ bounds, config }: { bounds: Bounds; config: SceneConfig }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const fog = useMemo(() => new THREE.Fog(config.backdrop, 1, 2), [config.backdrop]);
  useEffect(() => {
    scene.fog = fog;
    return () => {
      if (scene.fog === fog) scene.fog = null;
    };
  }, [scene, fog]);
  useFrame(() => {
    const d = Math.hypot(camera.position.x - bounds.cx, camera.position.y, camera.position.z - bounds.cz);
    fog.near = d + bounds.radius * config.fogNear;
    fog.far = d + bounds.radius * config.fogFar;
  });
  return null;
}

function lightPosition(cx: number, cz: number, azimuth: number, elevation: number, distance: number): [number, number, number] {
  return [cx + distance * Math.cos(elevation) * Math.sin(azimuth), distance * Math.sin(elevation), cz + distance * Math.cos(elevation) * Math.cos(azimuth)];
}

/** The light coming up with the load-in swoop: exposure eases from dusk to full over `INTRO_LIGHT_MS`. */
export const INTRO_LIGHT_MS = 2600;
export const INTRO_EXPOSURE = 0.15;

function IntroLight({ held, exposure }: { held: boolean; exposure: number }) {
  const gl = useThree((s) => s.gl);
  const start = useRef<number | null>(null);
  useFrame(() => {
    if (start.current === Infinity) return;
    if (held) {
      gl.toneMappingExposure = INTRO_EXPOSURE;
      start.current = null;
      return;
    }
    const now = performance.now();
    if (start.current === null) start.current = now;
    const k = Math.min(1, (now - start.current) / INTRO_LIGHT_MS);
    gl.toneMappingExposure = INTRO_EXPOSURE + (exposure - INTRO_EXPOSURE) * (1 - Math.pow(1 - k, 2));
    if (k >= 1) start.current = Infinity;
  });
  useEffect(() => () => void (gl.toneMappingExposure = exposure), [gl, exposure]);
  return null;
}

/** Keeps the renderer's exposure at the scene's (the Canvas only reads it once, at creation). */
function Exposure({ value }: { value: number }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMappingExposure = value;
  }, [gl, value]);
  return null;
}

/** Drives the shared ambient clock (cloud shadows, tree sway) on presets with idle motion. */
function AmbientClock({ enabled }: { enabled: boolean }) {
  useFrame(({ clock }, delta) => tickAmbient(clock.getElapsedTime(), delta, enabled));
  return null;
}

function Lights({ shadows, shadowMap, bounds, landBounds, environment, config }: { shadows: boolean; shadowMap: number; bounds: Bounds; landBounds: Bounds; environment: boolean; config: SceneConfig }) {
  const r = landBounds.radius + SHADOW_MARGIN;
  const d = Math.max(bounds.radius, r) * 2;
  // The key aims at the land's centre. Leaving the target at the world origin
  // put the shadow frustum off the board on any map not centred there.
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(landBounds.cx, 0, landBounds.cz);
    return o;
  }, [landBounds.cx, landBounds.cz]);
  return (
    <>
      <primitive object={target} />
      <hemisphereLight args={[config.fill.sky, config.fill.ground, environment ? config.fill.intensity : config.fill.noEnv]} />
      {/* Keyed on the map size: three never resizes a light's shadow map once it exists, so going from Medium to High
          in Settings drew a 2048 viewport into the 1024 map and threw a blown-up quarter of the shadows across the sea. */}
      <directionalLight
        key={shadowMap}
        position={lightPosition(landBounds.cx, landBounds.cz, KEY_AZIMUTH, config.key.elevation, d)}
        target={target}
        intensity={config.key.intensity}
        color={config.key.color}
        castShadow={shadows}
        shadow-mapSize={[shadowMap || 1024, shadowMap || 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-camera-near={0.5}
        shadow-camera-far={d * 2.5}
      />
      <directionalLight position={lightPosition(bounds.cx, bounds.cz, RIM_AZIMUTH, RIM_ELEVATION, d)} intensity={config.rim.intensity} color={config.rim.color} />
    </>
  );
}

/**
 * Outlines under one player's pieces while their banner is hovered: a ring at
 * each settlement and city, a bar along each road and ship, in the player's
 * colour, breathing with the target rings' idle motion.
 */
function PlayerHighlight({ player, idle }: { player: RedactedState["players"][number]; idle: boolean }) {
  const colour = PLAYER_FILL[player.color];
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const s = idle ? 1 + Math.sin(clock.getElapsedTime() * 3) * 0.06 : 1;
    for (const child of g.children) child.scale.setScalar(s);
  });
  const material = <meshBasicMaterial color={colour} transparent opacity={0.75} depthWrite={false} />;
  return (
    <group ref={group} name={`highlight:${player.id}`}>
      {[...player.settlements, ...player.cities].map((v) => {
        const p = vertexWorld(v);
        return (
          <mesh key={`v:${v}`} position={[p.x, SLAB_HEIGHT + 0.012, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.26, 0.36, 28]} />
            {material}
          </mesh>
        );
      })}
      {[...player.roads, ...player.ships].map((e) => {
        const { mid, angle } = edgeWorld(e);
        return (
          <group key={`e:${e}`} position={[mid.x, SLAB_HEIGHT + 0.012, mid.z]} rotation={[0, -angle, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.9, 0.3]} />
              {material}
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Table({ bounds, shadows, onTap, onDoubleTap }: { bounds: { cx: number; cz: number; radius: number }; shadows: boolean; onTap: () => void; onDoubleTap: () => void }) {
  const texture = useMemo(() => woodTexture(), []);
  // The table sits in a pool of lamplight centred on the board and runs off into the dark (ambient.ts).
  const material = useMemo(() => withAmbient(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 }), { pool: true }), [texture]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => setLightPool(bounds.cx, bounds.cz, bounds.radius), [bounds.cx, bounds.cz, bounds.radius]);
  const size = bounds.radius * 8;
  return (
    <mesh position={[bounds.cx, -0.02, bounds.cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows} layers={INTERACTION_LAYER} onClick={onTap} onDoubleClick={onDoubleTap} name="table">
      <planeGeometry args={[size, size]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/** Steps down after sustained slow frames (docs/phase7-5.md §6); mounted only while the setting is Auto. */
function Watchdog({ onDegrade }: { onDegrade: () => void }) {
  const dog = useMemo(() => new FrameWatchdog(), []);
  useFrame((_, delta) => {
    if (dog.sample(delta * 1000, performance.now())) onDegrade();
  });
  return null;
}

function Detector({ onDetected }: { onDetected: (q: Quality) => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const ctx = gl.getContext();
    onDetected(detectQuality(readDeviceInfo(ctx)));
  }, [gl, onDetected]);
  return null;
}

/**
 * A counter that ticks whenever the camera moves or the canvas resizes
 * (docs/phase17.md §6). The DOM overlay subscribes to it; `Board3D` does not.
 * The camera used to bump a state on `Board3D` itself, so every frame of a
 * drag, a zoom or the load-in swoop reconciled the whole scene (every tile,
 * prop and piece) and the picture stuttered while it moved.
 */
interface CameraStore {
  readonly bump: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly version: () => number;
}

function createCameraStore(): CameraStore {
  let version = 0;
  const listeners = new Set<() => void>();
  return {
    bump: () => {
      version += 1;
      for (const l of listeners) l();
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    version: () => version,
  };
}

interface OverlayPoint {
  readonly key: string;
  readonly world: World;
  readonly y: number;
}

interface BoardOverlayProps {
  camera: CameraStore;
  snapshot: { current: CameraSnapshot | null };
  points: readonly OverlayPoint[];
  targets: ReturnType<typeof computeTargets>;
  view: RedactedState;
  mode: TargetMode;
  hoveredPort: { vertex: VertexId; kind: Board3DProps["view"]["board"]["ports"][number]["kind"] } | null;
  overlay: Board3DProps["overlay"];
  onAction: (action: Action) => void;
  onPickShip: Board3DProps["onPickShip"];
  onPickKnight: Board3DProps["onPickKnight"];
  onPick: Board3DProps["onPick"];
  onPickStep: Board3DProps["onPickStep"];
}

/** Everything drawn in the DOM over the canvas at a board position: the accessible target buttons, the robber marks, the port chip and the caller's popover. */
function BoardOverlay({ camera, snapshot, points, targets, view, mode, hoveredPort, overlay, onAction, onPickShip, onPickKnight, onPick, onPickStep }: BoardOverlayProps) {
  const camVersion = useSyncExternalStore(camera.subscribe, camera.version, camera.version);
  // Synchronous projection: overlay buttons change in the same render as the legal targets.
  const projected = useMemo(() => {
    const snap = snapshot.current;
    void camVersion;
    if (!snap) return [];
    const v = new THREE.Vector3();
    return points.map((p) => ({ key: p.key, ...projectWorld(snap, p.world, p.y, v) }));
  }, [points, camVersion, snapshot]);
  const actionFor = useCallback(
    (key: string): Action | null => {
      if (key.startsWith("target-vertex-")) return targets.vertices.get(key.slice("target-vertex-".length)) ?? null;
      if (key.startsWith("target-edge-")) return targets.edges.get(key.slice("target-edge-".length)) ?? null;
      if (key.startsWith("target-hex-")) return targets.hexes.get(key.slice("target-hex-".length)) ?? null;
      return null;
    },
    [targets],
  );
  const robberTargets = useMemo(() => {
    const out: { hex: HexId; marks: RobberMark[]; x: number; y: number }[] = [];
    for (const [hex, action] of targets.hexes) {
      if (action.type !== "MOVE_ROBBER" || action.target === "pirate") continue;
      const at = projected.find((p) => p.key === `target-hex-${hex}`);
      if (at?.visible) out.push({ hex, marks: robberMarks(view, hex, view.viewer), x: at.x, y: at.y });
    }
    return out;
  }, [targets, projected, view]);
  const overlayPos = projected.find((p) => p.key === "overlay");
  return (
    <>
      {/* Accessible targets over the canvas: same actions as the raycast layer. */}
      <div className="pointer-events-none absolute inset-0" data-testid="targets">
        {projected
          .filter((p) => p.visible && p.key !== "overlay")
          .map((p) => {
            if (p.key.startsWith("target-ship-")) {
              const edge = p.key.slice("target-ship-".length);
              return (
                <button
                  key={p.key}
                  type="button"
                  className="pointer-events-auto absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-gilt"
                  style={{ left: p.x, top: p.y }}
                  aria-label={`Move the ship on ${edge}`}
                  data-testid={p.key}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPickShip?.(edge);
                  }}
                />
              );
            }
            // Crown & Castle (docs/phase11.md §11): knight picks and the first pick of a two-step card.
            if (p.key.startsWith("target-knight-")) {
              const vertex = p.key.slice("target-knight-".length);
              return (
                <button
                  key={p.key}
                  type="button"
                  className="pointer-events-auto absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-gilt"
                  style={{ left: p.x, top: p.y }}
                  aria-label={`Your knight at ${vertex}`}
                  data-testid={p.key}
                  data-target="knightAct"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPickKnight?.(vertex);
                  }}
                />
              );
            }
            if (p.key.startsWith("target-pick-")) {
              const id = p.key.slice("target-pick-".length);
              return (
                <button
                  key={p.key}
                  type="button"
                  className="pointer-events-auto absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-gilt"
                  style={{ left: p.x, top: p.y }}
                  aria-label={`Choose ${id} first`}
                  data-testid={p.key}
                  data-target={`pick:${mode ?? ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPick?.(id);
                  }}
                />
              );
            }
            if (p.key.startsWith("target-step-")) {
              const vertex = p.key.slice("target-step-".length);
              return (
                <button
                  key={p.key}
                  type="button"
                  className="pointer-events-auto absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-gilt"
                  style={{ left: p.x, top: p.y }}
                  aria-label={`Drive the wagon to ${vertex}`}
                  data-testid={p.key}
                  data-target="wagon"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPickStep?.(vertex);
                  }}
                />
              );
            }
            const action = actionFor(p.key);
            if (!action) return null;
            const id = p.key.startsWith("target-vertex-") ? p.key.slice(14) : p.key.startsWith("target-edge-") ? p.key.slice(12) : p.key.slice(11);
            return (
              <button
                key={p.key}
                type="button"
                className="pointer-events-auto absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-gilt"
                style={{ left: p.x, top: p.y }}
                aria-label={targetLabel(action, id)}
                data-testid={p.key}
                data-target={targetName(action)}
                onClick={(e) => {
                  e.stopPropagation();
                  onAction(action);
                }}
              />
            );
          })}
      </div>

      {/* docs/phase17.md §3: every tile the robber could move to says whose buildings it would hit and how many cards they hold. */}
      {robberTargets.map(({ hex, marks, x, y }) => (
        <div key={hex} className="robber-mark pointer-events-none absolute z-10" style={{ left: x, top: y }} data-testid={`robber-mark-${hex}`} data-empty={marks.length === 0 ? "true" : undefined}>
          {marks.length === 0 ? (
            <span className="robber-mark-none">nobody</span>
          ) : (
            marks.map((m) => (
              <span key={m.playerId} className="robber-mark-pip" style={{ background: PLAYER_FILL[m.color], color: PLAYER_TEXT[m.color] }} title={`${view.players.find((p) => p.id === m.playerId)?.name ?? ""}: ${m.cards} cards`}>
                {m.cards}
              </span>
            ))
          )}
        </div>
      ))}

      {/* A settlement target on a port: the port's ratio, where the sign is too small to read. */}
      {hoveredPort &&
        (() => {
          const at = projected.find((p) => p.key === `target-vertex-${hoveredPort.vertex}`);
          if (!at?.visible) return null;
          return (
            <div className="pointer-events-none absolute z-20 -translate-x-1/2" style={{ left: at.x, top: at.y - 34 }} data-testid="port-tip">
              <span className="hud-scene-pill">
                Port <b>{portLabel(hoveredPort.kind)}</b> {hoveredPort.kind === "any" ? "any" : cardLabel(hoveredPort.kind)}
              </span>
            </div>
          );
        })()}

      {overlay && overlayPos?.visible && (
        <div className="absolute z-20 -translate-x-1/2" style={{ left: overlayPos.x, top: overlayPos.y }}>
          {overlay.node}
        </div>
      )}
    </>
  );
}

export function Board3D(props: Board3DProps) {
  const { view, legal, mode, moveFrom = null, onPickShip, wagonPath = [], onPickStep, crownPick = NO_PICK, siege = null, onPickKnight, onPick, meColor, highlight = null, onAction, step = null, onSkip, onCancelMode, quality, onDegrade, onDetected, followTurns = false, overlay = null, children, tableProps, tableBounds, scene = DEFAULT_SCENE, introHeld = false } = props;
  const config = SCENES[scene];
  const outdoor = config.outdoor;
  // Outdoors the table's props stand on rafts, so everything that rests on the table rides at the deck's height.
  const tableLift = config.outdoor ? RAFT_DECK : 0;
  useEffect(() => setSeaTint(...config.seaTint), [config.seaTint]);
  const sun = useMemo(() => new THREE.Vector3(...lightPosition(0, 0, KEY_AZIMUTH, config.key.elevation, 1)), [config.key.elevation]);
  const preset = QUALITY_PRESETS[quality];
  const anchors = useAnchors();
  const [resetToken, setResetToken] = useState(0);
  const snapshot = useRef<CameraSnapshot | null>(null);
  // The camera's moves are published to the overlay alone (docs/phase17.md §6); the board itself does not render again for them.
  const cameraStore = useMemo(createCameraStore, []);

  const hexIds = useMemo(() => Object.keys(view.board.hexes) as HexId[], [view.board]);
  // docs/rules.md §17: face-down tiles show their back, no terrain relief and no props.
  const hidden = useMemo(() => view.discovery?.hidden ?? [], [view.discovery]);
  /*
   * Land that touches neither sea nor frame (every coast of the classic
   * boards) is dressed with a ring of open water, so the island sits in an
   * ocean like a physical board instead of ending at the table top.
   * Decoration only (`ringAround`): the engine never sees these cells.
   */
  const allSea = useMemo(
    () => [...view.board.sea, ...ringAround(hexIds, new Set<HexId>([...hexIds, ...view.board.sea, ...view.board.frame]), 1)],
    [hexIds, view.board.sea, view.board.frame],
  );
  const tiles: TileInfo[] = useMemo(
    () => [
      ...hexIds.map((id) => {
        const t = view.board.hexes[id]!;
        return hidden.includes(id) ? { id, kind: "land" as const, terrain: null, token: null } : { id, kind: "land" as const, terrain: t.terrain as Terrain, token: t.token };
      }),
      // Outdoors the ocean itself is the water round the coast, so the decorative ring is not drawn.
      ...(outdoor ? view.board.sea : allSea).map((id) => ({ id, kind: "sea" as const, terrain: null, token: null })),
      ...view.board.frame.map((id) => ({ id, kind: "frame" as const, terrain: null, token: null })),
    ],
    [hexIds, view.board, hidden, allSea, outdoor],
  );
  const propHexes = useMemo<PropHex[]>(() => tiles.filter((t) => (t.kind === "land" && t.terrain) || t.kind === "sea").map((t) => ({ id: t.id, terrain: t.kind === "sea" ? "sea" : (t.terrain as Terrain) })), [tiles]);
  const robberCentred = view.board.hexes[view.robberHex]?.token === null;
  const cityUpgrades = useMemo(() => crownCityUpgrades(view), [view]);
  const landSet = useMemo(() => new Set(hexIds), [hexIds]);
  const seaSet = useMemo(() => new Set(allSea), [allSea]);
  /**
   * A tile's interior rides its terrain's centre lift (`TERRAIN_LIFT`), so
   * everything standing at the middle of a hex has to rise with it. Sea and
   * frame cells are not in `board.hexes`, so they fall through to 0.
   */
  const liftOf = useCallback((hex: HexId) => (view.board.hexes[hex]?.terrain ? TERRAIN_LIFT[view.board.hexes[hex]!.terrain as Terrain] : 0), [view.board.hexes]);
  const bounds = useMemo(() => boardBounds([...hexIds, ...allSea]), [hexIds, allSea]);
  // The shadow frustum and the contact-shadow plane are fitted to the land alone.
  const landBounds = useMemo(() => boardBounds(hexIds), [hexIds]);
  const framed = useMemo(() => cameraBounds(bounds, landBounds), [bounds, landBounds]);
  // The hovered target, for the port chip.
  const [hover, setHover] = useState<{ kind: string; id: string } | null>(null);
  const hoveredPort = useMemo(() => {
    if (!hover || hover.kind !== "vertex") return null;
    const port = view.board.ports.find((pt) => pt.vertices.includes(hover.id));
    return port ? { vertex: hover.id, kind: port.kind } : null;
  }, [hover, view.board.ports]);
  const highlighted = useMemo(() => (highlight ? (view.players.find((p) => p.id === highlight) ?? null) : null), [highlight, view.players]);
  const centre = useMemo<World>(() => ({ x: bounds.cx, z: bounds.cz }), [bounds]);
  const targets = useMemo(() => computeTargets(legal, view.phase.kind, mode, moveFrom, wagonPath, crownPick), [legal, view.phase.kind, mode, moveFrom, wagonPath, crownPick]);

  // Anchors: hex/vertex/edge → viewport through the camera (flying cards).
  useEffect(() => {
    anchors.setProjector((key) => {
      const snap = snapshot.current;
      if (!snap) return null;
      // The bank and the deck are props on the table (docs/phase12.md §7): flights aim at their layout spots.
      if (key === "bank" || key === "deck") {
        const layout = bankLayout(bounds, view.scenario?.crown ? 8 : 5, view.scenario?.crown === true);
        const p = projectWorld(snap, key === "bank" ? layout.centre : layout.deck, 0.2 + tableLift);
        return p.visible ? { x: snap.rect.left + p.x, y: snap.rect.top + p.y } : null;
      }
      const [kind, id] = key.split(":", 2);
      if (!id) return null;
      const world = kind === "hex" ? hexWorld(id) : kind === "vertex" ? vertexWorld(id) : kind === "edge" ? edgeWorld(id).mid : null;
      if (!world) return null;
      const p = projectWorld(snap, world, SLAB_HEIGHT + 0.2);
      return p.visible ? { x: snap.rect.left + p.x, y: snap.rect.top + p.y } : null;
    });
    return () => anchors.setProjector(null);
  }, [anchors, bounds, view.scenario?.crown, tableLift]);

  // Overlay buttons for every target (accessibility and tests).
  const points = useMemo(() => {
    const out: { key: string; world: World; y: number }[] = [];
    for (const v of targets.vertices.keys()) out.push({ key: `target-vertex-${v}`, world: vertexWorld(v), y: SLAB_HEIGHT + 0.1 });
    for (const e of targets.edges.keys()) out.push({ key: `target-edge-${e}`, world: edgeWorld(e).mid, y: SLAB_HEIGHT + 0.05 });
    for (const h of targets.hexes.keys()) out.push({ key: `target-hex-${h}`, world: hexWorld(h), y: SLAB_HEIGHT + 0.1 });
    for (const e of targets.ships) out.push({ key: `target-ship-${e}`, world: edgeWorld(e).mid, y: SLAB_HEIGHT + 0.2 });
    for (const v of targets.steps) out.push({ key: `target-step-${v}`, world: vertexWorld(v), y: SLAB_HEIGHT + 0.1 });
    // Crown & Castle (docs/phase11.md §11)
    for (const v of targets.knights) out.push({ key: `target-knight-${v}`, world: vertexWorld(v), y: SLAB_HEIGHT + 0.3 });
    for (const v of targets.picks.vertices) out.push({ key: `target-pick-${v}`, world: vertexWorld(v), y: SLAB_HEIGHT + 0.1 });
    for (const e of targets.picks.edges) out.push({ key: `target-pick-${e}`, world: edgeWorld(e).mid, y: SLAB_HEIGHT + 0.05 });
    for (const h of targets.picks.hexes) out.push({ key: `target-pick-${h}`, world: hexWorld(h), y: SLAB_HEIGHT + 0.1 });
    if (overlay) out.push({ key: "overlay", world: "hex" in overlay ? hexWorld(overlay.hex) : vertexWorld(overlay.vertex), y: SLAB_HEIGHT + 0.3 });
    return out;
  }, [targets, overlay]);
  // Animation cues.
  const event = step?.kind === "event" ? step.event : null;
  const justBuilt = event?.kind === "built" ? event : null;
  const freshShip = event?.kind === "shipBuilt" ? { at: event.at, seq: event.seq } : event?.kind === "shipMoved" ? { at: event.to, seq: event.seq } : null;
  const rolled = event?.kind === "diceRolled" ? event.dice[0] + event.dice[1] : null;
  const rollKey = event?.kind === "diceRolled" ? event.seq : null;
  const blockedHex = event?.kind === "productionBlocked" ? event.hex : null;
  // docs/phase17.md §2: the rolled number's tiles stay lit from the dice landing until the last card has left them.
  const [glow, setGlow] = useState<number | null>(null);
  useEffect(() => {
    if (event?.kind === "diceRolled") setGlow(event.card ? event.card.total : event.dice[0] + event.dice[1]);
    else if (!(event?.kind === "produced" || event?.kind === "commoditiesProduced" || event?.kind === "productionBlocked" || event?.kind === "bankShort")) setGlow(null);
  }, [event]);
  // Crown & Castle (docs/phase11.md §11): a knight that just arrived pops in; the event die lands with the number dice.
  const freshKnight = event?.kind === "knightBuilt" ? event.vertex : event?.kind === "knightMoved" || event?.kind === "knightDisplaced" ? event.to : event?.kind === "knightRetreated" ? event.to : null;
  const eventDie = view.scenario?.crown ? (view.crown?.lastEvent ?? null) : null;
  const focus = useMemo<World | null>(() => {
    if (!followTurns || event?.kind !== "turnStarted" || event.playerId === view.viewer) return null;
    const p = view.players.find((x) => x.id === event.playerId);
    if (!p) return null;
    const spots = [...p.settlements, ...p.cities].map(vertexWorld);
    if (spots.length === 0) return null;
    return { x: spots.reduce((n, s) => n + s.x, 0) / spots.length, z: spots.reduce((n, s) => n + s.z, 0) / spots.length };
  }, [followTurns, event, view]);
  const hero = useMemo<World | null>(() => {
    if (view.phase.kind !== "ended" || !view.winner) return null;
    const p = view.players.find((x) => x.id === view.winner);
    const spots = p ? [...p.settlements, ...p.cities].map(vertexWorld) : [];
    if (spots.length === 0) return null;
    return { x: spots.reduce((n, s) => n + s.x, 0) / spots.length, z: spots.reduce((n, s) => n + s.z, 0) / spots.length };
  }, [view]);

  const me = view.players.find((p) => p.id === view.viewer);
  const myVertices = useMemo(() => new Set([...(me?.settlements ?? []), ...(me?.cities ?? [])]), [me]);
  const layers = useMemo(() => {
    const l = new THREE.Layers();
    l.set(INTERACTION_LAYER);
    return l;
  }, []);

  // docs/phase17.md §1: no scenery where a piece stands. Keyed on the occupied spots, so the props are only laid out again when one is added.
  const occupied = useMemo(() => {
    const vertices = [...view.players.flatMap((p) => [...p.settlements, ...p.cities]), ...(view.crown?.knights.map((k) => k.at) ?? [])];
    const edges = view.players.flatMap((p) => p.roads);
    return JSON.stringify([vertices, edges]);
  }, [view.players, view.crown?.knights]);
  const cleared = useMemo(() => {
    const [vertices, edges] = JSON.parse(occupied) as [string[], string[]];
    return clearings(vertices, edges);
  }, [occupied]);

  // Life on the board (Atmosphere): smoke from the towns with a fire lit (about a third of them), a few butterflies over the fields.
  const chimneys = useMemo<Chimney[]>(
    () => view.players.flatMap((p) => [...p.settlements.map((v) => ({ at: vertexWorld(v), city: false })), ...p.cities.map((v) => ({ at: vertexWorld(v), city: true }))]).filter((c) => smokes(c.at)),
    [view.players],
  );
  const fields = useMemo(() => hexIds.filter((h) => !hidden.includes(h) && (view.board.hexes[h]?.terrain === "meadow" || view.board.hexes[h]?.terrain === "farmland")), [hexIds, hidden, view.board.hexes]);
  // The load-in swoop runs once per mount, on presets with idle motion, unless the player asked for reduced motion.
  const [intro] = useState(() => preset.idleMotion && !prefersReducedMotion());

  return (
    <div className="relative h-full w-full" data-testid="board3d" data-quality={quality}>
      <Canvas
        shadows={preset.shadows ? { type: THREE.PCFSoftShadowMap } : false}
        dpr={[1, preset.dpr]}
        raycaster={{ layers }}
        gl={{ antialias: quality !== "low", powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: config.exposure }}
        onPointerMissed={() => {
          if (onSkip) onSkip();
          else onCancelMode?.();
        }}
        style={{ touchAction: "none" }}
      >
        <color attach="background" args={[config.backdrop]} />
        <Exposure value={config.exposure} />
        <DepthFog bounds={bounds} config={config} />
        <AmbientClock enabled={preset.idleMotion} />
        <CameraRig bounds={framed} resetToken={resetToken} focus={focus} hero={hero} intro={intro} introHeld={introHeld} introFrom={config.intro} minElevation={config.minElevation} elevation={config.elevation} />
        {intro && config.intro.dusk && <IntroLight held={introHeld} exposure={config.exposure} />}
        <Lights shadows={preset.shadows} shadowMap={preset.shadowMap} bounds={bounds} landBounds={landBounds} environment={preset.envIntensity > 0} config={config} />
        <DioramaEnvironment intensity={preset.envIntensity} keyAzimuth={KEY_AZIMUTH} keyElevation={config.key.elevation} colours={config.env} />
        {config.outdoor ? (
          <>
            {config.sky && <Sky sky={config.sky} sun={sun} />}
            <Ocean bounds={bounds} shadows={preset.shadows} onTap={() => (onSkip ? onSkip() : onCancelMode?.())} onDoubleTap={() => setResetToken((t) => t + 1)} />
            {scene === "bay" && <Mountains bounds={bounds} trees={preset.propDensity >= 0.7} />}
            <Rafts propBounds={tableBounds ?? bounds} bounds={bounds} seats={view.players.length} crown={view.scenario?.crown === true} tides={view.scenario?.tides === true} shadows={preset.shadows} />
          </>
        ) : (
          <Table bounds={bounds} shadows={preset.shadows} onTap={() => (onSkip ? onSkip() : onCancelMode?.())} onDoubleTap={() => setResetToken((t) => t + 1)} />
        )}
        <group name="board">
          <Tiles tiles={tiles} robberHex={view.robberHex} rolled={rolled} rollKey={rollKey} blockedHex={blockedHex} shadows={preset.shadows} idle={preset.idleMotion} glow={glow} />
          {(hidden.length > 0 || view.board.hidden) && <FaceDownTiles hidden={hidden} shadows={preset.shadows} />}
          {preset.contactShadows && <GroundShadows landBounds={landBounds} />}
          <Props hexes={propHexes} density={preset.propDensity} idle={preset.idleMotion} shadows={preset.shadows} clear={cleared} />
          <Foam land={landSet} sea={seaSet} centre={centre} />
          {view.board.ports.map((port) => (
            <Harbor key={port.edge} port={port} centre={centre} owned={port.vertices.some((v) => myVertices.has(v))} shadows={preset.shadows} land={landSet} />
          ))}
          <group name="pieces">
            {view.players.flatMap((p) => [
              ...p.roads.map((e) => <RoadFigure key={`r:${e}`} edge={e} color={p.color} fresh={justBuilt?.piece === "road" && justBuilt.at === e} seq={justBuilt?.seq ?? null} shadows={preset.shadows} />),
              ...p.settlements.map((v) => <SettlementFigure key={`s:${v}`} vertex={v} color={p.color} fresh={justBuilt?.piece === "settlement" && justBuilt.at === v} seq={justBuilt?.seq ?? null} shadows={preset.shadows} />),
              ...p.cities.map((v) => {
                const up = cityUpgrades.get(v);
                const fresh = justBuilt?.piece === "city" && justBuilt.at === v;
                return up ? (
                  <CrownCityFigure key={`c:${v}`} vertex={v} color={p.color} walled={up.walled} metropolis={up.metropolis} fresh={fresh} seq={justBuilt?.seq ?? null} shadows={preset.shadows} />
                ) : (
                  <CityFigure key={`c:${v}`} vertex={v} color={p.color} fresh={fresh} seq={justBuilt?.seq ?? null} shadows={preset.shadows} />
                );
              }),
              ...p.ships.map((e) => <ShipFigure key={`sh:${e}`} edge={e} color={p.color} fresh={freshShip?.at === e} seq={freshShip?.seq ?? null} shadows={preset.shadows} />),
            ])}
          </group>
          <WayfarersBoard view={view} shadows={preset.shadows} idle={preset.idleMotion} centre={centre} land={landSet} />
          <CrownBoard view={view} shadows={preset.shadows} freshKnight={freshKnight} liftOf={liftOf} />
          {preset.idleMotion && <Atmosphere bounds={bounds} chimneys={chimneys} sea={allSea} fields={fields} shadows={preset.shadows} />}
          <BannerBoard view={view} shadows={preset.shadows} idle={preset.idleMotion} siege={siege} />
          <AnimatedRobber hex={view.robberHex} shadows={preset.shadows} centred={robberCentred} liftOf={liftOf} />
          {view.pirateHex !== null && <AnimatedPirate hex={view.pirateHex} shadows={preset.shadows} />}
          {highlighted && <PlayerHighlight player={highlighted} idle={preset.idleMotion} />}
          <InteractionLayer targets={targets} color={meColor} onAction={onAction} onHover={setHover} idle={preset.idleMotion} subtle={mode === null} liftOf={liftOf} {...(onPickShip ? { onPickShip } : {})} {...(onPickStep ? { onPickStep } : {})} {...(onPickKnight ? { onPickKnight } : {})} {...(onPick ? { onPick } : {})} />
          <group position={[0, tableLift, 0]} name="table-props">
            <DiceTray3D bounds={bounds} dice={view.lastRoll} rollKey={rollKey} shadows={preset.shadows} eventDie={eventDie} redDie={view.scenario?.crown === true} />
            {tableProps}
          </group>
          {children}
        </group>
        <Projector snapshot={snapshot} onChange={cameraStore.bump} />
        {onDetected && <Detector onDetected={onDetected} />}
        {onDegrade && <Watchdog onDegrade={() => onDegrade(quality)} />}
        {preset.postfx && (
          <EffectComposer enabled multisampling={0}>
            {/* Only the lit openings clear this threshold; the board's own
                highlights stay under it, so the bloom reads as lamplight
                rather than a haze over everything. */}
            {preset.bloom ? <Bloom intensity={0.8} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur radius={0.65} /> : <></>}
            {/* No tilt-shift: the blur it laid over the top and bottom of the
                frame softened the banners' side of the board and the near
                piles, and the miniature read came out as an out-of-focus one.
                The vignette alone shades the corners without touching the board. */}
            {/* A light grade: a touch more colour and contrast, so the late sun reads as warm light and not a beige wash. */}
            <HueSaturation saturation={0.14} />
            <BrightnessContrast contrast={0.08} />
            <Vignette offset={0.5} darkness={config.vignette} />
          </EffectComposer>
        )}
      </Canvas>

      {/* A text summary of the pieces for assistive tech (and the specs count them here). */}
      <ul className="sr-only" data-testid="board" aria-label="Pieces on the board">
        {view.players.flatMap((p) => [
          ...p.roads.map((e) => (
            <li key={`r:${e}`} data-piece="road" data-color={p.color}>
              {p.name} road on {e}
            </li>
          )),
          ...p.settlements.map((v) => (
            <li key={`s:${v}`} data-piece="settlement" data-color={p.color}>
              {p.name} settlement at {v}
            </li>
          )),
          ...p.cities.map((v) => (
            <li key={`c:${v}`} data-piece="city" data-color={p.color}>
              {p.name} city at {v}
            </li>
          )),
          ...p.ships.map((e) => (
            <li key={`sh:${e}`} data-piece="ship" data-color={p.color}>
              {p.name} ship on {e}
            </li>
          )),
        ])}
        <li data-piece="robber">Robber on {view.robberHex}</li>
        {view.pirateHex !== null && <li data-piece="pirate">Pirate on {view.pirateHex}</li>}
        {[...wayfarersPieceList(view), ...crownPieceList(view), ...bannerPieceList(view)].map((item) => (
          <li key={item.key} data-piece={item.piece} data-color={item.color}>
            {item.text}
          </li>
        ))}
      </ul>

      <BoardOverlay camera={cameraStore} snapshot={snapshot} points={points} targets={targets} view={view} mode={mode} hoveredPort={hoveredPort} overlay={overlay} onAction={onAction} onPickShip={onPickShip} onPickKnight={onPickKnight} onPick={onPick} onPickStep={onPickStep} />

      <button type="button" className="hud-icon-btn hud-panel hud-camera" onClick={() => setResetToken((t) => t + 1)} data-testid="reset-view" title="Reset view" aria-label="Reset view">
        <Icon name="camera" />
      </button>
    </div>
  );
}
