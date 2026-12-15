/**
 * Scenes (docs/phase15.md §5): where the board stands. The table is the
 * lamplit room the game began with; the open sea and the mountain bay put the
 * same board outdoors, on water that runs off into haze under a blue sky.
 * A scene only changes the surroundings and the light. The board, the pieces
 * and every rule are the same in all three.
 *
 * Everything that differs between scenes is a value in `SCENES`, so
 * `Board3D` reads one record and never tests a scene's name except to choose
 * which surroundings to mount (`Scenery.tsx`).
 */

import { BACKDROP, ENV_GROUND, ENV_HORIZON, ENV_NADIR, ENV_ZENITH, FILL_GROUND, FILL_SKY, KEY_LIGHT, RIM_LIGHT } from "./palette";

export type SceneId = "table" | "sea" | "bay";

export const SCENE_IDS: readonly SceneId[] = ["table", "sea", "bay"];

export function isSceneId(v: unknown): v is SceneId {
  return v === "table" || v === "sea" || v === "bay";
}

export interface SceneSky {
  readonly zenith: string;
  readonly horizon: string;
  readonly cloud: string;
  readonly sun: string;
}

export interface SceneConfig {
  readonly label: string;
  /** One line for the settings menu. */
  readonly blurb: string;
  /** Outdoors: an ocean and a sky in place of the table and the dark. */
  readonly outdoor: boolean;
  /** The canvas clear colour and the fog colour: the dark of the room, or the haze at the horizon. */
  readonly backdrop: string;
  /** Fog planes, in board radii past the camera's distance to the board (see `DepthFog`). */
  readonly fogNear: number;
  readonly fogFar: number;
  readonly key: { readonly color: string; readonly elevation: number; readonly intensity: number };
  readonly rim: { readonly color: string; readonly intensity: number };
  /** Hemisphere fill: sky and ground colours, and its strength with and without the environment map. */
  readonly fill: { readonly sky: string; readonly ground: string; readonly intensity: number; readonly noEnv: number };
  /** The equirect image-based light's ramp (`environment.ts`). */
  readonly env: { readonly zenith: string; readonly horizon: string; readonly ground: string; readonly nadir: string };
  readonly exposure: number;
  readonly vignette: number;
  /** The playing view's elevation: steep over the table, a little lower outdoors so the far shore and the haze are in the frame. */
  readonly elevation: number;
  /** How far down the camera may tilt, in radians above the horizon. */
  readonly minElevation: number;
  /** Where the load-in starts: swing round the board, elevation, and distance as a multiple of the framing distance. */
  readonly intro: { readonly azimuth: number; readonly elevation: number; readonly distance: number; readonly dusk: boolean };
  readonly sky: SceneSky | null;
  /** A multiplier on every sea surface's colour (`setSeaTint`). */
  readonly seaTint: readonly [number, number, number];
}

const deg = (d: number) => (d * Math.PI) / 180;

/** The haze the sea runs off into, and the sky's colour at the horizon: one value, so the water has no far edge. */
export const HAZE = "#CFE4F2";

const DAYLIGHT = {
  outdoor: true,
  backdrop: HAZE,
  fogNear: 0.15,
  fogFar: 2.8,
  // A high, clear afternoon: a warm-white sun, and a strong blue fill from the open sky.
  key: { color: "#FFF0D2", elevation: deg(40), intensity: 1.95 },
  rim: { color: "#BFDcF5", intensity: 0.4 },
  fill: { sky: "#BBD8F5", ground: "#3D6F86", intensity: 0.2, noEnv: 0.5 },
  env: { zenith: "#4F8FD6", horizon: "#DCEBF5", ground: "#3F7890", nadir: "#24485C" },
  exposure: 1.2,
  vignette: 0.14,
  elevation: deg(49),
  minElevation: deg(7),
  // Low across the water with the horizon in view, then up and round into the playing view.
  intro: { azimuth: 0.9, elevation: deg(11), distance: 1.25, dusk: false },
  sky: { zenith: "#1F72D2", horizon: HAZE, cloud: "#FFFFFF", sun: "#FFF6DC" },
  // Open water under a clear sky is brighter and bluer than the table's lamplit teal.
  seaTint: [1.12, 1.22, 1.5],
} as const;

export const SCENES: Record<SceneId, SceneConfig> = {
  table: {
    label: "Table",
    blurb: "A lamplit table at game night",
    outdoor: false,
    backdrop: BACKDROP,
    fogNear: 1.6,
    fogFar: 5,
    key: { color: KEY_LIGHT, elevation: deg(33), intensity: 1.8 },
    rim: { color: RIM_LIGHT, intensity: 0.45 },
    fill: { sky: FILL_SKY, ground: FILL_GROUND, intensity: 0.08, noEnv: 0.34 },
    env: { zenith: ENV_ZENITH, horizon: ENV_HORIZON, ground: ENV_GROUND, nadir: ENV_NADIR },
    exposure: 1.28,
    vignette: 0.32,
    elevation: deg(56),
    minElevation: deg(20),
    intro: { azimuth: 0.75, elevation: deg(74), distance: 2.1, dusk: true },
    sky: null,
    seaTint: [1, 1, 1],
  },
  sea: { label: "Open sea", blurb: "Nothing but water to the horizon", ...DAYLIGHT },
  // The range is the point of the bay, so its haze starts farther off than the open sea's.
  bay: { label: "Mountain bay", blurb: "A bay ringed by beaches and mountains", ...DAYLIGHT, fogNear: 0.7, fogFar: 5.4 },
};

export const DEFAULT_SCENE: SceneId = "bay";

/** The sea's surface outdoors, in world units: just under the lowest facet of a sea tile (0.15 less its relief and jitter), so the tiles read as the board's own water without a step at their edge. */
export const OCEAN_LEVEL = 0.11;
/** The ocean reaches this many board radii out; well past where the fog has closed. */
export const OCEAN_REACH = 28;
/** Outdoors the bank, the piece piles and the dice stand on rafts; this is the deck's height. */
export const RAFT_DECK = 0.2;

/** The bay: open water for this far past the board's edge (about three tiles), then the beach. */
export const BAY_WATER = 4.8;
/** The shore's depth from the waterline to the back of the range. */
export const BAY_DEPTH = 12;
/** The range stands back from the camera: fully gone within `BAY_OPEN` radians of the camera's side, fully up beyond `BAY_CLOSED`. */
export const BAY_OPEN = deg(48);
export const BAY_CLOSED = deg(82);
