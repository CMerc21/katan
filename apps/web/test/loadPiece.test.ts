import "./glbImages";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GEOMETRY } from "@katan/engine";
import { CAP_NY, CITY_HEIGHT, PIECES, PIECE_COLORS, ROOF_NY, WALL_FOOTPRINT, ZONE_BASE, ZONE_CAP, ZONE_MIDDLE, ZONE_ROOF, ZONE_TOP, assemblePiece, axisRotationY, dimColor, DIM_FACTOR, disposePiece, parsePiece, pieceFit, pieceMaterial, pieceMaterials, prepareGeometry, DETAIL_GAIN, type PieceTextures, zoneCount, zoneOf, isGlowPart, isPlayerPart, type PieceConfig, type PieceName, type PiecePart } from "@/board3d/loadPiece";
import { EDGE_LENGTH, HEX_RADIUS, edgeWorld } from "@/board3d/layout3d";
import { DEFAULT_PIECE_DESIGNS, PIECE_DESIGN_IDS, PIECE_DESIGN_LABELS, PIECE_KINDS, parsePieceDesigns, type PieceDesign } from "@/board3d/pieceDesigns";
import { PIECE_KIND, PLAYER_DARK_SHADE, pieceConfig, pieceFile } from "@/board3d/loadPiece";
import { parseSettings } from "@/game/settings";

const MODELS = path.resolve(__dirname, "../public/models");
const glb = (name: PieceName, design?: PieceDesign): ArrayBuffer => {
  const buf = readFileSync(path.join(MODELS, `${pieceFile(name, design)}.glb`));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
};
const ALL = Object.keys(PIECES) as PieceName[];
/** Every model the game can load: a piece that comes in designs once per design, the rest once. `label` is the file's name. */
interface ModelFile {
  readonly label: string;
  readonly name: PieceName;
  readonly design: PieceDesign | undefined;
}
const FILES: ModelFile[] = ALL.flatMap((name): ModelFile[] => (PIECE_KIND[name] ? PIECE_DESIGN_IDS.map((design) => ({ label: pieceFile(name, design), name, design })) : [{ label: name, name, design: undefined }]));
const ON_DISK = FILES.filter((f) => existsSync(path.join(MODELS, `${f.label}.glb`)));
/** The pieces that are nobody's: no part of them takes a player's colour. */
const UNOWNED: readonly PieceName[] = ["robber", "pirate", "port_sign", "track_tile_1", "track_tile_2", "track_tile_3", "track_tower"];

/** A centre-pivoted box like a Meshy export: raw extents (x, y, z), optionally shifted so min Y is `minY`. */
function meshyBox(x: number, y: number, z: number, minY = -y / 2): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x, y, z, 2, 2, 2);
  g.translate(0, minY + y / 2, 0);
  return g;
}

describe("edge length in the board code", () => {
  it("EDGE_LENGTH is the hex circumradius and the distance between every edge's two vertices", () => {
    expect(EDGE_LENGTH).toBe(HEX_RADIUS);
    for (const e of GEOMETRY.edges) {
      const { a, b } = edgeWorld(e);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(EDGE_LENGTH, 9);
    }
  });
});

describe("piece config (world units, hex edge = 1)", () => {
  it("every piece has positive world dimensions and a model path name", () => {
    for (const name of ALL) {
      const fit = PIECES[name].fit;
      expect(fit.height).toBeGreaterThan(0);
      if ("width" in fit) {
        expect(fit.width).toBeGreaterThan(0);
        expect(fit.length).toBeGreaterThan(0);
      }
      expect(name).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it("pins the sizes given for the new pieces", () => {
    const dims = (n: PieceName) => {
      const f = PIECES[n].fit;
      return "width" in f ? [f.width, f.height, f.length] : [f.height];
    };
    expect(dims("city")).toEqual([0.56, CITY_HEIGHT, 0.56]);
    expect(dims("metropolis")).toEqual([0.66, 0.82, 0.66]);
    expect(dims("metropolis_walled")).toEqual([WALL_FOOTPRINT, 0.89, WALL_FOOTPRINT]);
    expect(dims("city_walled")).toEqual([WALL_FOOTPRINT, 0.81, WALL_FOOTPRINT]);
    expect(dims("ship")).toEqual([0.26, 0.6, 0.76]);
    expect(dims("barbarian_ship")).toEqual([0.3, 0.5, 0.65]);
    expect(dims("pirate")).toEqual([0.3, 0.6, 0.62]);
    expect(dims("merchant")).toEqual([0.46]);
    // Heights include the spear (level 1) and the banner (level 4), so they do not simply climb with the level.
    expect(dims("knight_1")).toEqual([0.49]);
    expect(dims("knight_2")).toEqual([0.45]);
    expect(dims("knight_3")).toEqual([0.49]);
    expect(dims("knight_4")).toEqual([0.71]);
    expect(dims("palisade")).toEqual([0.36]);
    // A city is wider than a settlement, and every upgrade stands taller than the plain city.
    expect(0.56).toBeGreaterThan(PIECES.settlement.fit.height);
    for (const name of ["metropolis", "city_walled", "metropolis_walled"] as const) expect(PIECES[name].fit.height).toBeGreaterThan(CITY_HEIGHT);
    // A knight is never shorter than a settlement: at 0.26 it was the smallest thing on the land.
    expect(PIECES.knight_1.fit.height).toBeGreaterThanOrEqual(PIECES.settlement.fit.height);
    expect(dims("port_sign")).toEqual([0.4]);
    expect(dims("road")).toEqual([0.15, 0.075, 0.78]);
  });

  it("every piece is Blender-built with named parts, and none turns its length axis (ships are modelled long on Z)", () => {
    for (const name of ALL) {
      expect(PIECES[name].parts).toBe(true);
      expect(PIECES[name].zones).toBeNull();
    }
    expect(ALL.filter((n) => PIECES[n].axis === "x")).toEqual([]);
  });
});

describe("city upgrades are larger than the plain city", () => {
  const size = (n: PieceName) => {
    const f = PIECES[n].fit;
    if (!("width" in f)) throw new Error(`${n} has no per-axis fit`);
    return f;
  };

  it("both upgrades stand taller than the plain city", () => {
    expect(PIECES.city.fit.height).toBe(CITY_HEIGHT);
    for (const n of ["city_walled", "metropolis", "metropolis_walled"] as const) {
      expect(size(n).height).toBeGreaterThan(CITY_HEIGHT);
    }
    // The grandest piece on the board is the walled metropolis.
    expect(size("metropolis_walled").height).toBeGreaterThan(size("metropolis").height);
    expect(size("metropolis").height).toBeGreaterThan(size("city_walled").height);
  });

  it("the wall footprint is the same on a walled city and a walled metropolis, and wider than the unwalled models", () => {
    for (const n of ["city_walled", "metropolis_walled"] as const) {
      expect(size(n).width).toBe(WALL_FOOTPRINT);
      expect(size(n).length).toBe(WALL_FOOTPRINT);
    }
    expect(WALL_FOOTPRINT).toBeGreaterThan(size("metropolis").width);
  });

  it.each(PIECE_DESIGN_IDS)("design %s: every form of the city is at one scale, the walled forms are wider and the metropolis taller", async (design) => {
    const world = async (name: PieceName) => {
      const g = await parsePiece(name, glb(name, design));
      const group = assemblePiece(name, g, { color: "#3060c0", neutral: PIECE_COLORS.grey }, design);
      group.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      const scale = group.scale.x;
      disposePiece(group);
      return { size, scale };
    };
    const city = await world("city");
    const walled = await world("city_walled");
    const metropolis = await world("metropolis");
    const both = await world("metropolis_walled");
    for (const form of [walled, metropolis, both]) expect(form.scale).toBeCloseTo(city.scale, 9);
    // The keep is the measure: it stands CITY_HEIGHT tall, and no design's plain city is shorter than that.
    expect(city.size.y).toBeGreaterThanOrEqual(CITY_HEIGHT - 0.01);
    expect(walled.size.x).toBeGreaterThan(city.size.x + 0.1);
    expect(both.size.x).toBeCloseTo(walled.size.x, 1);
    expect(metropolis.size.y).toBeGreaterThan(city.size.y);
    expect(both.size.y).toBeGreaterThan(city.size.y);
    // The wall ring is about the footprint the config has always given a walled city.
    expect(Math.abs(walled.size.x - WALL_FOOTPRINT)).toBeLessThan(0.06);
  });
});

/** Zoned configs for the zone machinery, which no shipped piece uses any more (they all carry named parts). */
const SAIL: PieceConfig = { zones: { topMinY: 0.2 }, axis: "x", fit: { width: 0.26, height: 0.32, length: 0.76 } };
const BANDED: PieceConfig = { zones: { baseMaxY: -0.42, topMinY: 0.1 }, fit: { height: 0.4 } };

describe("zones", () => {
  it("zoneOf classifies by the raw-space Y thresholds", () => {
    const z = { baseMaxY: -0.34, topMinY: -0.11 };
    expect(zoneOf(z.baseMaxY, z)).toBe(ZONE_BASE);
    expect(zoneOf(z.baseMaxY - 0.01, z)).toBe(ZONE_BASE);
    expect(zoneOf(z.topMinY, z)).toBe(ZONE_TOP);
    expect(zoneOf((z.baseMaxY + z.topMinY) / 2, z)).toBe(ZONE_MIDDLE);
    // Without `detail` the facing is ignored.
    expect(zoneOf((z.baseMaxY + z.topMinY) / 2, z, 1)).toBe(ZONE_MIDDLE);
    expect(zoneCount(z)).toBe(3);
  });

  it("a detail zone set splits the middle band by facing into wall, roof and cap", () => {
    const z = { baseMaxY: -0.4, topMinY: 0.3, detail: true };
    expect(zoneCount(z)).toBe(5);
    expect(zoneOf(0, z, 0)).toBe(ZONE_MIDDLE);
    expect(zoneOf(0, z, ROOF_NY)).toBe(ZONE_MIDDLE);
    expect(zoneOf(0, z, ROOF_NY + 0.01)).toBe(ZONE_ROOF);
    expect(zoneOf(0, z, -0.6)).toBe(ZONE_ROOF);
    expect(zoneOf(0, z, CAP_NY + 0.01)).toBe(ZONE_CAP);
    expect(zoneOf(0, z, -1)).toBe(ZONE_CAP);
    // Base and top still win over facing.
    expect(zoneOf(-0.45, z, 1)).toBe(ZONE_BASE);
    expect(zoneOf(0.35, z, 1)).toBe(ZONE_TOP);
  });

  it("a detail box gets its level faces in the cap group and its vertical faces in the wall group", () => {
    const g = prepareGeometry(meshyBox(1, 1, 1, -0.5), { zones: { baseMaxY: -0.4, topMinY: 0.4, detail: true }, fit: { height: 1 } });
    expect(g.groups.map((gr) => gr.materialIndex)).toEqual([ZONE_BASE, ZONE_MIDDLE, ZONE_TOP, ZONE_ROOF, ZONE_CAP]);
    // The bottom face is base, the top face is top; the four sides are wall; a box has no slopes and no level face in the middle band.
    expect(g.groups[ZONE_MIDDLE]!.count).toBe(4 * 8 * 3);
    expect(g.groups[ZONE_ROOF]!.count).toBe(0);
    expect(g.groups[ZONE_CAP]!.count).toBe(0);
    const mats = pieceMaterials({ zones: { baseMaxY: -0.4, topMinY: 0.4, detail: true }, fit: { height: 1 } }, { color: "#ff0000", neutral: "#808080", roof: "#402020", cap: "#e0e0e0" }) as THREE.MeshStandardMaterial[];
    expect(mats).toHaveLength(5);
    expect(mats[ZONE_ROOF]!.color.getHexString()).toBe("402020");
    expect(mats[ZONE_CAP]!.color.getHexString()).toBe("e0e0e0");
    expect(mats[ZONE_MIDDLE]!.color.getHexString()).toBe("808080");
  });

  it("a top-only zone (ship sail) has an empty base group and colours the sail, not the hull", () => {
    const g = prepareGeometry(meshyBox(1, 0.9, 0.3, -0.455), SAIL);
    expect(g.groups.map((gr) => gr.materialIndex)).toEqual([ZONE_BASE, ZONE_MIDDLE, ZONE_TOP]);
    expect(g.groups[ZONE_BASE]!.count).toBe(0);
    expect(g.groups[ZONE_MIDDLE]!.count).toBeGreaterThan(0);
    expect(g.groups[ZONE_TOP]!.count).toBeGreaterThan(0);
    const mats = pieceMaterials(SAIL, { color: "#ff0000", neutral: PIECE_COLORS.wood }) as THREE.MeshStandardMaterial[];
    expect(mats[ZONE_TOP]!.color.getHexString()).toBe("ff0000");
    expect(mats[ZONE_MIDDLE]!.color.getHexString()).toBe(PIECE_COLORS.wood.slice(1));
  });

  it("dimColor multiplies a colour by 0.55 for inactive knights", () => {
    expect(dimColor("#ffffff")).toBe(`#${new THREE.Color(0.55, 0.55, 0.55).getHexString()}`);
    expect(dimColor("#000000")).toBe("#000000");
  });
});

describe("fit and lift", () => {
  it("lifts by the model's actual min Y, not an assumed -0.5", () => {
    const g = prepareGeometry(meshyBox(0.8, 0.9, 0.8, -0.436), PIECES.merchant);
    const { lift } = pieceFit(PIECES.merchant, g);
    expect(lift).toBeCloseTo(0.436, 6);
    const group = assemblePiece("merchant", g, { color: PIECE_COLORS.merchant });
    group.updateMatrixWorld(true);
    const world = new THREE.Box3().setFromObject(group);
    expect(world.min.y).toBeCloseTo(0, 6);
    expect(world.max.y).toBeCloseTo(0.46, 6);
    disposePiece(group);
  });

  it("an axis-x model is turned so its raw X length presents on Z, then fitted per axis (ship 0.26 × 0.32 × 0.76)", () => {
    // Raw: long on X (1.0), 0.9 tall with the hull bottom at -0.455, 0.3 wide on Z.
    const g = prepareGeometry(meshyBox(1, 0.9, 0.3, -0.455), SAIL);
    expect(axisRotationY(SAIL)).toBeCloseTo(-Math.PI / 2, 9);
    const { scale, lift } = pieceFit(SAIL, g);
    expect(lift).toBeCloseTo(0.455, 6);
    expect(scale.z).toBeCloseTo(0.76 / 1, 6);
    expect(scale.x).toBeCloseTo(0.26 / 0.3, 6);
    expect(scale.y).toBeCloseTo(0.32 / 0.9, 6);
  });

  it("the ships are modelled long on Z and fitted per axis with no quarter turn", () => {
    for (const name of ["ship", "barbarian_ship", "pirate"] as const) {
      const g = prepareGeometry(meshyBox(0.4, 0.8, 1), PIECES[name]);
      const group = assemblePiece(name, g, { color: PIECE_COLORS.darkRed, neutral: PIECE_COLORS.nearBlack });
      const mesh = group.children[0] as THREE.Mesh;
      expect(mesh.rotation.y).toBe(0);
      expect(mesh.rotation.x).toBe(0);
      group.updateMatrixWorld(true);
      const world = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      const f = PIECES[name].fit;
      if (!("width" in f)) throw new Error("expected per-axis fit");
      expect(world.x).toBeCloseTo(f.width, 5);
      expect(world.y).toBeCloseTo(f.height, 5);
      expect(world.z).toBeCloseTo(f.length, 5);
      disposePiece(group);
    }
  });

  it("height-only pieces scale uniformly to world height (settlement 0.48, robber 0.50, knights 0.45-0.71, palisade 0.36)", () => {
    const expected = { settlement: 0.24 * 2, robber: 0.5, knight_1: 0.49, knight_2: 0.45, knight_3: 0.49, knight_4: 0.71, palisade: 0.36, merchant: 0.46, port_sign: 0.4 } as const;
    for (const name of Object.keys(expected) as (keyof typeof expected)[]) {
      const g = prepareGeometry(meshyBox(0.9, 1, 0.9), PIECES[name]);
      const { scale } = pieceFit(PIECES[name], g);
      expect(scale.x).toBe(scale.y);
      expect(scale.z).toBe(scale.y);
      expect(scale.y).toBeCloseTo(expected[name], 6);
    }
  });

  it("the city and its upgrades are fitted per axis to their world sizes", () => {
    for (const name of ["city", "metropolis", "city_walled", "metropolis_walled"] as const) {
      const g = prepareGeometry(meshyBox(0.7, 1, 0.6), PIECES[name]);
      const group = assemblePiece(name, g, { color: "#3060c0", neutral: PIECE_COLORS.grey });
      group.updateMatrixWorld(true);
      const world = new THREE.Box3().setFromObject(group);
      const f = PIECES[name].fit;
      if (!("width" in f)) throw new Error("expected per-axis fit");
      expect(world.max.x - world.min.x).toBeCloseTo(f.width, 5);
      expect(world.max.y - world.min.y).toBeCloseTo(f.height, 5);
      expect(world.max.z - world.min.z).toBeCloseTo(f.length, 5);
      expect(world.min.y).toBeCloseTo(0, 5);
      disposePiece(group);
    }
  });
});

describe("materials", () => {
  it("a zoned piece gets the player colour on base and top and the neutral in the middle", () => {
    const mats = pieceMaterials(BANDED, { color: "#3060c0", neutral: "#7a8798" }) as THREE.MeshStandardMaterial[];
    expect(mats).toHaveLength(3);
    expect(mats[ZONE_BASE]!.color.getHexString()).toBe("3060c0");
    expect(mats[ZONE_MIDDLE]!.color.getHexString()).toBe("7a8798");
    expect(mats[ZONE_TOP]!.color.getHexString()).toBe("3060c0");
    for (const m of mats) {
      expect(m.flatShading).toBe(true);
      expect(m.roughness).toBe(0.8);
    }
  });

  it("unzoned and fully player-coloured pieces get one material", () => {
    expect(Array.isArray(pieceMaterials(PIECES.road, { color: "#c03030" }))).toBe(false);
    expect(Array.isArray(pieceMaterials(PIECES.robber, { color: "#1a1a1a" }))).toBe(false);
  });

  it("the material takes its colour and roughness from the caller and honours ghost", () => {
    const player = pieceMaterial({ color: "#ff0000" });
    expect(player.color.getHexString()).toBe("ff0000");
    expect(player.roughness).toBe(0.8);
    expect(pieceMaterial({ color: "#ff0000", roughness: 1 }).roughness).toBe(1);
    const ghost = pieceMaterial({ color: "#00ff00", ghost: true });
    expect(ghost.transparent).toBe(true);
    expect(ghost.opacity).toBe(0.5);
    expect(ghost.depthWrite).toBe(false);
  });
});

describe("GLB files in public/models", () => {
  it("lists which models are present (the rest fall back to the procedural figures)", () => {
    const missing = FILES.filter((f) => !ON_DISK.includes(f)).map((f) => f.label);
    console.info(`[models] present: ${ON_DISK.map((f) => f.label).join(", ")}; missing: ${missing.join(", ") || "none"}`);
    // Every piece is modelled, and every design of the pieces that come in three.
    expect(missing).toEqual([]);
  });

  it.each(ON_DISK)("$label.glb parses, is non-indexed with unit normals, and is centre-pivoted", async ({ name, design }) => {
    const g = await parsePiece(name, glb(name, design));
    const pos = g.getAttribute("position");
    expect(pos.count).toBeGreaterThan(0);
    expect(pos.count % 3).toBe(0);
    expect(g.index).toBeNull();
    const n = g.getAttribute("normal");
    expect(n.count).toBe(pos.count);
    for (let i = 0; i < n.count; i += 97) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 3);
    const box = g.boundingBox!;
    expect(Math.abs(box.min.y + box.max.y)).toBeLessThan(0.1);
  });

  it.each(ON_DISK)("$label is faceted: the build exports no normals, so every triangle gets one flat normal", async ({ name, design }) => {
    const g = await parsePiece(name, glb(name, design));
    const pos = g.getAttribute("position");
    const n = g.getAttribute("normal");
    // On a flat-shaded mesh all three corners of every triangle share one normal; a smooth one has triangles whose corners differ.
    let smooth = 0;
    for (let t = 0; t < pos.count; t += 3) {
      if (Math.abs(n.getX(t) - n.getX(t + 1)) + Math.abs(n.getY(t) - n.getY(t + 1)) + Math.abs(n.getZ(t) - n.getZ(t + 1)) > 1e-3) smooth++;
    }
    expect(smooth).toBe(0);
    // The part materials shade with the geometry's own normals, so a smooth build (KATAN_STYLE=clean) would shade smooth without a code change.
    const mats = pieceMaterials(PIECES[name], { color: "#3060c0" }, g) as THREE.Material[];
    for (const m of mats) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) expect((m as THREE.MeshStandardMaterial).flatShading).toBe(false);
  });

  it.each(ON_DISK)("$label assembles with its foot at y = 0 and the configured world size", async ({ name, design }) => {
    const g = await parsePiece(name, glb(name, design));
    const group = assemblePiece(name, g, { color: "#1a1a1a", neutral: "#888888", castShadow: true }, design);
    const mesh = group.children[0] as THREE.Mesh;
    expect(mesh.position.y).toBeCloseTo(-g.boundingBox!.min.y, 6);
    expect(mesh.castShadow).toBe(true);
    group.updateMatrixWorld(true);
    const world = new THREE.Box3().setFromObject(group);
    expect(world.min.y).toBeCloseTo(0, 5);
    const config = pieceConfig(name, design);
    const f = config.fit;
    if (config.unit !== undefined) {
      // Fitted by scale (a piece that comes in designs, a track tile): so many world units to the model's unit, on each axis.
      const [x, y, z] = typeof config.unit === "number" ? [config.unit, config.unit, config.unit] : config.unit;
      expect(group.scale.x).toBeCloseTo(x, 9);
      expect(group.scale.y).toBeCloseTo(y, 9);
      expect(group.scale.z).toBeCloseTo(z, 9);
    } else {
      expect(world.max.y).toBeCloseTo(f.height, 5);
      if ("width" in f) {
        expect(world.max.x - world.min.x).toBeCloseTo(f.width, 5);
        expect(world.max.z - world.min.z).toBeCloseTo(f.length, 5);
      } else {
        expect(group.scale.x).toBe(group.scale.y);
        expect(group.scale.z).toBe(group.scale.y);
      }
    }
    disposePiece(group);
  });

  it.each(PIECE_DESIGN_IDS)("road design %s is one unit long on Z, so it spans the listed share of an edge whatever its width", async (design) => {
    const g = await parsePiece("road", glb("road", design));
    const box = g.boundingBox!;
    expect(box.max.z - box.min.z).toBeCloseTo(1, 2);
    expect(box.max.x - box.min.x).toBeLessThan(0.32);
    const group = assemblePiece("road", g, { color: "#3060c0" }, design);
    group.updateMatrixWorld(true);
    const world = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
    const fit = PIECES.road.fit as { width: number; height: number; length: number };
    expect(world.z).toBeCloseTo(fit.length, 2);
    // A road is a strip, never a wall: under a quarter of an edge wide and low enough to see over.
    expect(world.x).toBeLessThan(0.25 * EDGE_LENGTH);
    expect(world.y).toBeLessThan(0.14);
    disposePiece(group);
  });

  it("every design stands at a size the board has room for", async () => {
    const world = async (name: PieceName, design: PieceDesign) => {
      const g = await parsePiece(name, glb(name, design));
      const group = assemblePiece(name, g, { color: "#3060c0" }, design);
      group.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      disposePiece(group);
      return size;
    };
    for (const design of PIECE_DESIGN_IDS) {
      const settlement = await world("settlement", design);
      // The base disc is one model unit across: the same footprint for every design, with room between two on neighbouring corners.
      expect(Math.max(settlement.x, settlement.z)).toBeLessThan(0.56);
      expect(settlement.y).toBeGreaterThanOrEqual(PIECES.settlement.fit.height);
      expect(settlement.y).toBeLessThan(0.7);
      const city = await world("city", design);
      expect(city.y).toBeGreaterThan(settlement.y);
      for (const level of [1, 2, 3, 4] as const) {
        const knight = await world(`knight_${level}`, design);
        expect(knight.y).toBeGreaterThan(0.4);
        expect(knight.y).toBeLessThan(0.75);
        // A rider's couched lance is the longest thing a knight carries.
        expect(Math.max(knight.x, knight.z)).toBeLessThan(0.65);
      }
      const ship = await world("ship", design);
      expect(ship.z).toBeGreaterThan(0.6);
      expect(ship.z).toBeLessThan(0.86);
      const fleet = await world("barbarian_ship", design);
      expect(fleet.z).toBeGreaterThan(0.5);
      expect(fleet.z).toBeLessThan(0.75);
    }
  });

  it.each(ON_DISK)("$label carries named parts: the player's colour on its player parts, baked colours on the rest", async ({ name, design }) => {
    expect(PIECES[name].parts).toBe(true);
    const g = await parsePiece(name, glb(name, design));
    const parts = g.userData.parts as PiecePart[];
    // The robber, the pirate, the harbour sign and the track's tiles and tower are nobody's: no part takes a player colour.
    expect(parts.some((p) => isPlayerPart(p.name))).toBe(!UNOWNED.includes(name));
    expect(parts.some((p) => !isPlayerPart(p.name) && !isGlowPart(p.name))).toBe(true);
    expect(g.groups).toHaveLength(parts.length);
    expect(g.groups.reduce((n, gr) => n + gr.count, 0)).toBe(g.getAttribute("position").count);
    const mats = pieceMaterials(PIECES[name], { color: "#3060c0" }, g) as THREE.Material[];
    // A textured part's colour is lifted by DETAIL_GAIN, because its detail map is stored a little under white.
    const textures = g.userData.textures as PieceTextures;
    const gain = textures.map ? DETAIL_GAIN : 1;
    const sameColour = (m: THREE.MeshStandardMaterial, hex: string) => {
      const want = new THREE.Color(hex).multiplyScalar(gain);
      expect(m.color.r).toBeCloseTo(want.r, 5);
      expect(m.color.g).toBeCloseTo(want.g, 5);
      expect(m.color.b).toBeCloseTo(want.b, 5);
    };
    // The parts are merged by kind (player, neutral, baked, glow): at most four draw calls a piece, however many parts it was modelled in.
    expect(parts.length).toBeLessThanOrEqual(4);
    expect(new Set(parts.map((p) => p.name)).size).toBe(parts.length);
    const colour = g.getAttribute("color");
    parts.forEach((p, i) => {
      const m = mats[i] as THREE.MeshStandardMaterial;
      if (isPlayerPart(p.name)) {
        sameColour(m, "#3060c0");
        // The player group's vertex colours are shades of the owner's colour, never the red the part was modelled in: grey, at full or the dark shade.
        expect(m.vertexColors).toBe(true);
        const group = g.groups[i]!;
        for (let v = group.start; v < group.start + group.count; v += 53) {
          expect(colour.getX(v)).toBe(colour.getY(v));
          expect(colour.getY(v)).toBe(colour.getZ(v));
          expect([1, PLAYER_DARK_SHADE]).toContain(colour.getX(v));
        }
      } else if (!isGlowPart(p.name)) {
        // Baked parts keep their own colours per vertex; the material is white, lifted by the gain.
        sameColour(m, "#ffffff");
        expect(m.vertexColors).toBe(true);
      }
    });
    // Every baked vertex carries a colour the GLB gave one of its materials.
    expect(colour.count).toBe(g.getAttribute("position").count);
  });

  it("a `player_dark` part takes the owner's colour a shade down (the log road's every other log)", async () => {
    const g = await parsePiece("road", glb("road", "b"));
    const parts = g.userData.parts as PiecePart[];
    const player = g.groups[parts.findIndex((p) => p.name === "player")]!;
    const colour = g.getAttribute("color");
    const shades = new Set<number>();
    for (let v = player.start; v < player.start + player.count; v++) shades.add(colour.getX(v));
    expect([...shades].sort()).toEqual([PLAYER_DARK_SHADE, 1]);
  });

  it("a caller's neutral colour and dim still reach the merged parts", async () => {
    const g = await parsePiece("ship", glb("ship", "a"));
    const parts = g.userData.parts as PiecePart[];
    const mats = pieceMaterials(PIECES.ship, { color: "#3060c0", neutral: "#111111", dim: true }, g) as THREE.MeshStandardMaterial[];
    const neutral = parts.findIndex((p) => p.name === "neutral");
    const baked = parts.findIndex((p) => p.name === "baked");
    expect(neutral).toBeGreaterThanOrEqual(0);
    expect(mats[neutral]!.vertexColors).toBe(false);
    const gain = (g.userData.textures as PieceTextures).map ? DETAIL_GAIN : 1;
    expect(mats[neutral]!.color.r).toBeCloseTo(new THREE.Color(dimColor("#111111")).r * gain, 5);
    if (baked >= 0) expect(mats[baked]!.color.r).toBeCloseTo(DIM_FACTOR * gain, 5);
  });

  it("every ship and every barbarian ship has a hull the caller colours (wood, black for a pirate, near black for the fleet) and a sail in the caller's colour", async () => {
    for (const name of ["ship", "barbarian_ship"] as const) {
      for (const design of PIECE_DESIGN_IDS) {
        const parts = (await parsePiece(name, glb(name, design))).userData.parts as PiecePart[];
        expect(parts.map((p) => p.name)).toEqual(expect.arrayContaining(["player", "neutral"]));
      }
    }
  });

  it.each(ON_DISK)("$label carries baked shading: UVs on every vertex, the detail map on its lit parts (and the normal map of a painted build, if any) and none on its lit windows", async ({ name, design }) => {
    const g = await parsePiece(name, glb(name, design));
    const textures = g.userData.textures as PieceTextures;
    expect(textures.map).not.toBeNull();
    const uv = g.getAttribute("uv");
    expect(uv.count).toBe(g.getAttribute("position").count);
    for (let i = 0; i < uv.count; i += 97) {
      expect(uv.getX(i)).toBeGreaterThanOrEqual(-1e-4);
      expect(uv.getX(i)).toBeLessThanOrEqual(1 + 1e-4);
      expect(uv.getY(i)).toBeGreaterThanOrEqual(-1e-4);
      expect(uv.getY(i)).toBeLessThanOrEqual(1 + 1e-4);
    }
    const parts = g.userData.parts as PiecePart[];
    const mats = pieceMaterials(PIECES[name], { color: "#3060c0" }, g) as THREE.Material[];
    parts.forEach((p, i) => {
      if (isGlowPart(p.name)) expect((mats[i] as THREE.MeshBasicMaterial).map ?? null).toBeNull();
      else {
        expect((mats[i] as THREE.MeshStandardMaterial).map).toBe(textures.map);
        expect((mats[i] as THREE.MeshStandardMaterial).normalMap).toBe(textures.normalMap);
      }
    });
  });
});

describe("piece designs (docs/phase15.md §8)", () => {
  it("six kinds of piece come in three designs each, and every one has a name for the Settings panel", () => {
    expect(PIECE_KINDS).toEqual(["settlement", "city", "knight", "road", "ship", "fleet"]);
    expect(PIECE_DESIGN_IDS).toEqual(["a", "b", "c"]);
    const names = new Set<string>();
    for (const kind of PIECE_KINDS) {
      expect(PIECE_DESIGN_LABELS[kind].title.length).toBeGreaterThan(0);
      for (const d of PIECE_DESIGN_IDS) names.add(`${kind}:${PIECE_DESIGN_LABELS[kind].designs[d]}`);
    }
    expect(names.size).toBe(18);
  });

  it("a designed piece loads `<name>_<design>.glb`; the rest load `<name>.glb` whatever is chosen", () => {
    expect(pieceFile("settlement", "b")).toBe("settlement_b");
    expect(pieceFile("metropolis_walled", "c")).toBe("metropolis_walled_c");
    expect(pieceFile("knight_4", "a")).toBe("knight_4_a");
    expect(pieceFile("barbarian_ship", "b")).toBe("barbarian_ship_b");
    for (const name of ["robber", "merchant", "pirate", "palisade", "port_sign", "track_tower"] as const) {
      expect(PIECE_KIND[name]).toBeUndefined();
      expect(pieceFile(name, "c")).toBe(name);
      expect(pieceConfig(name, "c")).toBe(PIECES[name]);
    }
    // Every form of the city follows the one choice, and so do the four knights.
    for (const name of ["city", "city_walled", "metropolis", "metropolis_walled"] as const) expect(PIECE_KIND[name]).toBe("city");
    for (const name of ["knight_1", "knight_2", "knight_3", "knight_4"] as const) expect(PIECE_KIND[name]).toBe("knight");
  });

  it("a design's scale comes from the sizes in PIECES, so resizing a piece there resizes all three of its designs", () => {
    expect(pieceConfig("settlement", "c").unit).toBe(PIECES.settlement.fit.height);
    for (const name of ["city", "city_walled", "metropolis", "metropolis_walled"] as const) expect(pieceConfig(name, "b").unit).toBeCloseTo(CITY_HEIGHT / 1.37, 9);
    const road = pieceConfig("road", "a").unit as readonly [number, number, number];
    expect(road[2]).toBe((PIECES.road.fit as { length: number }).length);
    // The footmen's and riders' bodies grow a little with each level. (The Meshy figures are three different sculpts,
    // each a unit tall, so theirs are set one by one: the broad Stone Sentinel is drawn smaller than the slim Slate Knight.)
    for (const d of ["b", "c"] as const) {
      const units = ([1, 2, 3] as const).map((l) => pieceConfig(`knight_${l}`, d).unit as number);
      expect(units[1]!).toBeGreaterThan(units[0]!);
      expect(units[2]!).toBeGreaterThan(units[1]!);
      expect(pieceConfig("knight_4", d).unit as number).toBeCloseTo(units[2]!, 2);
    }
  });

  it("the choice is stored with the settings and survives a bad or partial value", () => {
    expect(parseSettings({}).pieces).toEqual(DEFAULT_PIECE_DESIGNS);
    expect(parseSettings({ pieces: { city: "c", knight: "b" } }).pieces).toEqual({ ...DEFAULT_PIECE_DESIGNS, city: "c", knight: "b" });
    expect(parsePieceDesigns({ city: "z", road: 3, ship: "b", extra: "a" })).toEqual({ ...DEFAULT_PIECE_DESIGNS, ship: "b" });
    expect(parsePieceDesigns(null)).toEqual(DEFAULT_PIECE_DESIGNS);
    // The knights default to the original Meshy figures.
    expect(DEFAULT_PIECE_DESIGNS.knight).toBe("a");
  });
});
