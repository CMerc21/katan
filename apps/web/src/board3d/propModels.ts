/**
 * Blender-built scenery (tools/models/props.py): one GLB per prop kind under
 * `public/models/props/<kind>.glb`, built at prop scale with its base at
 * y = 0. Each is turned into the same shape of geometry the procedural props
 * produce (non-indexed, a per-vertex `color`; the normals are the ones the
 * build exported, smooth with its sharp edges split) so the instanced
 * pipeline in `Props.tsx` draws it unchanged, plus the `uv`s and the baked
 * detail and normal maps of a textured build (as the pieces, `loadPiece.ts`),
 * which multiply over those colours; the parts named `glow*` (lit
 * windows, the kiln's fire, the mine's lantern) come out as a second geometry
 * drawn unlit. Until a model loads, or if it cannot, the procedural geometry
 * stands in.
 */

import { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODEL_PATH, isGlowPart, type PieceTextures } from "./loadPiece";
import type { PropKind } from "./props";

export interface PropModel {
  /** Lit parts, colours baked into the `color` attribute. */
  readonly lit: THREE.BufferGeometry;
  /** `glow*` parts with their colour baked in, or null when the prop has none. */
  readonly glow: THREE.BufferGeometry | null;
  /** The baked detail and normal maps the lit parts share, or null on an untextured build. */
  readonly textures: PieceTextures | null;
}

/** The kinds with a model on disk. The windmill and the gull animate and stay procedural; the sea crest and the sluice too. */
export const MODELLED_PROPS: readonly PropKind[] = [
  "pine",
  "oak",
  "cabin",
  "shepherdHut",
  "sheep",
  "wheat",
  "mound",
  "kiln",
  "brickStack",
  "cart",
  "peak",
  "mine",
  "goldNugget",
  "silverNugget",
  "cactus",
  "rock",
  "bonePile",
  "logPile",
  "stump",
  "fallenLog",
  "fence",
  "rope",
  "crook",
  "coin",
  "reed",
];

interface Chunk {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array | null;
  color: THREE.Color;
}

function bake(chunks: Chunk[]): THREE.BufferGeometry | null {
  if (chunks.length === 0) return null;
  const count = chunks.reduce((n, c) => n + c.positions.length, 0);
  const position = new Float32Array(count);
  const color = new Float32Array(count);
  const normal = new Float32Array(count);
  let at = 0;
  for (const c of chunks) {
    position.set(c.positions, at);
    normal.set(c.normals, at);
    for (let i = 0; i < c.positions.length; i += 3) {
      color[at + i] = c.color.r;
      color[at + i + 1] = c.color.g;
      color[at + i + 2] = c.color.b;
    }
    at += c.positions.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  if (chunks.every((c) => c.uvs !== null)) {
    const uv = new Float32Array((count / 3) * 2);
    let to = 0;
    for (const c of chunks) {
      uv.set(c.uvs as Float32Array, to);
      to += (c.uvs as Float32Array).length;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  g.normalizeNormals();
  g.computeBoundingSphere();
  return g;
}

/** Split a parsed prop GLB into its lit and glowing geometry. */
export function preparePropModel(gltf: GLTF): PropModel {
  gltf.scene.updateMatrixWorld(true);
  const lit: Chunk[] = [];
  const glow: Chunk[] = [];
  const textures: PieceTextures = { map: null, normalMap: null };
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
    let g = mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    const uv = g.getAttribute("uv");
    const chunk: Chunk = {
      positions: Float32Array.from(g.getAttribute("position").array as ArrayLike<number>),
      normals: Float32Array.from(g.getAttribute("normal").array as ArrayLike<number>),
      uvs: uv ? Float32Array.from(uv.array as ArrayLike<number>) : null,
      color: material?.color?.clone() ?? new THREE.Color(0.5, 0.5, 0.5),
    };
    const glowing = isGlowPart(material?.name ?? "");
    if (!glowing) {
      textures.map ??= material?.map ?? null;
      textures.normalMap ??= material?.normalMap ?? null;
    }
    (glowing ? glow : lit).push(chunk);
    g.dispose();
  });
  const litGeometry = bake(lit);
  if (!litGeometry) throw new Error("prop GLB has no lit mesh");
  const textured = litGeometry.getAttribute("uv") !== undefined && (textures.map !== null || textures.normalMap !== null);
  return { lit: litGeometry, glow: bake(glow), textures: textured ? textures : null };
}

const loader = new GLTFLoader();
const cache = new Map<PropKind, Promise<PropModel>>();

export function loadPropModel(kind: PropKind): Promise<PropModel> {
  let pending = cache.get(kind);
  if (!pending) {
    pending = new Promise<PropModel>((resolve, reject) => {
      loader.load(
        `${MODEL_PATH}/props/${kind}.glb`,
        (gltf) => {
          try {
            resolve(preparePropModel(gltf));
          } catch (err) {
            reject(err);
          }
        },
        undefined,
        reject,
      );
    });
    pending.catch(() => cache.delete(kind));
    cache.set(kind, pending);
  }
  return pending;
}

/** The kind's model once loaded, or null (not modelled, still loading, or failed) so the caller keeps the procedural geometry. */
export function usePropModel(kind: PropKind): PropModel | null {
  const [model, setModel] = useState<PropModel | null>(null);
  useEffect(() => {
    if (!MODELLED_PROPS.includes(kind)) return;
    let live = true;
    loadPropModel(kind)
      .then((m) => {
        if (live) setModel(m);
      })
      .catch((err: unknown) => {
        if (live) console.warn(`[board3d] props/${kind}.glb failed to load, using the procedural prop`, err);
      });
    return () => {
      live = false;
    };
  }, [kind]);
  return model;
}
