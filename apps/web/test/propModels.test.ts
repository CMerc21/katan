import "./glbImages";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODELLED_PROPS, preparePropModel } from "@/board3d/propModels";
import { INSTANCED_KINDS } from "@/board3d/props";

const DIR = path.resolve(__dirname, "../public/models/props");
const parse = (kind: string) =>
  new Promise<GLTF>((resolve, reject) => {
    const buf = readFileSync(path.join(DIR, `${kind}.glb`));
    new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", resolve, reject);
  });

describe("Blender-built scenery (tools/models/props.py)", () => {
  it("every modelled kind is an instanced kind and has its GLB on disk", () => {
    for (const kind of MODELLED_PROPS) {
      expect(INSTANCED_KINDS).toContain(kind);
      expect(existsSync(path.join(DIR, `${kind}.glb`))).toBe(true);
    }
  });

  it.each(MODELLED_PROPS)("%s bakes into a coloured geometry with its exported normals, standing on y = 0 inside its tile", async (kind) => {
    const model = preparePropModel(await parse(kind));
    const g = model.lit;
    expect(g.index).toBeNull();
    expect(g.getAttribute("color").count).toBe(g.getAttribute("position").count);
    const n = g.getAttribute("normal");
    expect(n.count).toBe(g.getAttribute("position").count);
    for (let i = 0; i < n.count; i += 53) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 3);
    // Textured like the pieces: a UV per vertex and the baked detail and normal maps.
    expect(g.getAttribute("uv").count).toBe(g.getAttribute("position").count);
    expect(model.textures?.map).toBeTruthy();
    expect(model.textures?.normalMap).toBeTruthy();
    g.computeBoundingBox();
    const box = g.boundingBox!;
    expect(box.min.y).toBeGreaterThan(-0.005);
    expect(box.min.y).toBeLessThan(0.02);
    // Nothing taller than a peak, nothing wider than a quarter of a hex.
    expect(box.max.y).toBeLessThan(0.6);
    expect(Math.max(box.max.x - box.min.x, box.max.z - box.min.z)).toBeLessThan(0.5);
  });

  it("the lit openings come out as glow geometry", async () => {
    for (const kind of ["cabin", "shepherdHut", "kiln", "mine"] as const) {
      const model = preparePropModel(await parse(kind));
      expect(model.glow).not.toBeNull();
    }
    expect(preparePropModel(await parse("pine")).glow).toBeNull();
  });
});
