"use client";

/**
 * The outdoor scenes' surroundings (docs/phase15.md §5): the sky, the open
 * ocean that takes the table's place, the bay's shore and mountains, and the
 * rafts under the table's props. `Board3D` mounts these when the scene is an
 * outdoor one; the board itself is untouched.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AMBIENT, setCameraSide, withAmbient } from "./ambient";
import { INTERACTION_LAYER } from "./Interaction";
import type { Bounds } from "./layout3d";
import { BAY_CLOSED, BAY_OPEN, type SceneSky } from "./scene";
import { OCEAN_MESH_Y, bayTrees, buildBayGeometry, buildOceanGeometry, buildRaftGeometry, raftRects } from "./sceneryGeo";

/* -------------------------------------------------------------------- sky */

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uCloud;
uniform vec3 uSunColour;
uniform vec3 uSun;
uniform float uTime;
varying vec3 vDir;
float skyHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x), mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float skyFbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += skyNoise(p) * a;
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  // Haze at the horizon (the fog's own colour, so the sea has no far edge), deepening to blue overhead.
  // The playing camera never looks far above the horizon, so the blue has to arrive within a few degrees of it.
  vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.1, h), 0.5) * (0.85 + 0.15 * smoothstep(0.1, 0.6, h)));
  float s = max(dot(d, uSun), 0.0);
  col += uSunColour * (pow(s, 600.0) * 2.0 + pow(s, 18.0) * 0.22);
  // Clouds on a plane overhead, drifting; they thin out toward the horizon and into the haze.
  vec2 p = d.xz / (h + 0.16) * 0.75 + vec2(uTime * 0.012, uTime * 0.005);
  float n = skyFbm(p);
  float c = smoothstep(0.55, 0.72, n) * smoothstep(0.015, 0.07, d.y);
  float lit = 0.82 + 0.18 * smoothstep(0.5, 0.85, skyFbm(p + uSun.xz * 0.25));
  col = mix(col, uCloud * lit, c * 0.9);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * The sky: a dome that follows the camera, drawn first and behind
 * everything. It is unlit and not tone mapped, like the fog, so its horizon
 * is exactly the fog's colour.
 */
export function Sky({ sky, sun }: { sky: SceneSky; sun: THREE.Vector3 }) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uZenith: { value: new THREE.Color(sky.zenith) },
          uHorizon: { value: new THREE.Color(sky.horizon) },
          uCloud: { value: new THREE.Color(sky.cloud) },
          uSunColour: { value: new THREE.Color(sky.sun) },
          uSun: { value: sun.clone().normalize() },
          uTime: AMBIENT.time,
        },
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
      }),
    [sky, sun],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position);
  });
  return (
    <mesh ref={mesh} material={material} renderOrder={-1000} frustumCulled={false} name="sky">
      <sphereGeometry args={[60, 32, 16]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ ocean */

/** The open water. It takes the table's taps: a tap on empty water skips or cancels, a double tap resets the view. */
export function Ocean({ bounds, shadows, onTap, onDoubleTap }: { bounds: Bounds; shadows: boolean; onTap: () => void; onDoubleTap: () => void }) {
  const geometry = useMemo(() => buildOceanGeometry(bounds), [bounds]);
  const material = useMemo(() => withAmbient(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.3 }), { sea: true }), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh geometry={geometry} material={material} position={[0, OCEAN_MESH_Y, 0]} receiveShadow={shadows} layers={INTERACTION_LAYER} onClick={onTap} onDoubleClick={onDoubleTap} frustumCulled={false} name="ocean" />;
}

/* -------------------------------------------------------------------- bay */

const SINK = { open: BAY_OPEN, closed: BAY_CLOSED, drop: 9 };

function pineGeometry(): THREE.BufferGeometry {
  // Two stacked cones on a short trunk, with vertex colours, as one geometry.
  const parts: { g: THREE.BufferGeometry; colour: string }[] = [
    { g: new THREE.CylinderGeometry(0.05, 0.07, 0.3, 5).translate(0, 0.15, 0), colour: "#5E3F27" },
    { g: new THREE.ConeGeometry(0.34, 0.7, 6).translate(0, 0.6, 0), colour: "#3F7A45" },
    { g: new THREE.ConeGeometry(0.24, 0.6, 6).translate(0, 1.0, 0), colour: "#4E8F50" },
  ];
  const positions: number[] = [];
  const colours: number[] = [];
  const c = new THREE.Color();
  for (const part of parts) {
    const flat = part.g.toNonIndexed();
    const pos = flat.attributes.position!.array;
    c.set(part.colour);
    for (let i = 0; i < pos.length; i += 3) {
      positions.push(pos[i]!, pos[i + 1]!, pos[i + 2]!);
      colours.push(c.r, c.g, c.b);
    }
    flat.dispose();
    part.g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * The bay's shore: a beach, foothills with pines and a mountain range all the
 * way round the water. Whatever stands on the camera's side of the board
 * sinks out of the way (`sink` in ambient.ts), so the range always frames the
 * far side and never hides the board.
 */
export function Mountains({ bounds, trees: withTrees }: { bounds: Bounds; trees: boolean }) {
  const geometry = useMemo(() => buildBayGeometry(bounds), [bounds]);
  const material = useMemo(() => withAmbient(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), { sink: SINK }), []);
  const pine = useMemo(pineGeometry, []);
  const pineMaterial = useMemo(() => withAmbient(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), { sink: SINK, sway: 0.05 }), []);
  const trees = useMemo(() => (withTrees ? bayTrees(bounds) : []), [bounds, withTrees]);
  const forest = useRef<THREE.InstancedMesh>(null);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () => {
      material.dispose();
      pine.dispose();
      pineMaterial.dispose();
    },
    [material, pine, pineMaterial],
  );
  useLayoutEffect(() => {
    const mesh = forest.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.shade * 6.28, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.setScalar(0.8 + t.shade * 0.35));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [trees]);
  const camera = useThree((s) => s.camera);
  useFrame(() => setCameraSide(bounds.cx, bounds.cz, Math.atan2(camera.position.x - bounds.cx, camera.position.z - bounds.cz)));
  return (
    <group name="bay">
      <mesh geometry={geometry} material={material} frustumCulled={false} name="mountains" />
      {trees.length > 0 && <instancedMesh key={trees.length} ref={forest} args={[pine, pineMaterial, trees.length]} frustumCulled={false} name="bay-trees" />}
    </group>
  );
}

/* ------------------------------------------------------------------ rafts */

/**
 * Plank decks under the bank, the piece piles and the dice tray. `Board3D`
 * lifts those props to `RAFT_DECK` to stand on them.
 */
export function Rafts({ propBounds, bounds, seats, crown, tides, shadows }: { propBounds: Bounds; bounds: Bounds; seats: number; crown: boolean; tides: boolean; shadows: boolean }) {
  const geometry = useMemo(() => buildRaftGeometry(raftRects(propBounds, bounds, seats, crown, tides)), [propBounds, bounds, seats, crown, tides]);
  const material = useMemo(() => withAmbient(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh geometry={geometry} material={material} castShadow={shadows} receiveShadow={shadows} name="rafts" />;
}
