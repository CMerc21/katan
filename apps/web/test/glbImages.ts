/**
 * Node has no image decoder, and the Blender-built GLBs now embed their baked
 * textures. This gives GLTFLoader what it looks for in a browser (`self`, and
 * `createImageBitmap` returning a 1 x 1 stand-in) so a GLB parses in Vitest;
 * the tests check that the maps are wired up, not their pixels.
 */
const g = globalThis as unknown as { self?: unknown; createImageBitmap?: unknown };
g.self ??= globalThis;
g.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });

export {};
