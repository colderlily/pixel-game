// The land of Wildwind: one big smooth open world (hills, a lake, snowy peaks, woods and a shore).
// Everything here is made from math, so the same place always looks the same.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// --- Noise -------------------------------------------------------------------------------

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
/** Soft, cloudy noise from 0 to 1. */
export function fbm(x: number, y: number, octaves = 5) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < octaves; i++) {
    s += a * vnoise(x * f, y * f);
    n += a;
    a *= 0.5;
    f *= 2;
  }
  return s / n;
}
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// --- The map ------------------------------------------------------------------------------

/** The world goes from -HALF to +HALF on both x and z. North is -z. */
export const HALF = 500;
export const WATER_Y = 0;
export const SNOW_Y = 40;

export const LAKE = { x: 40, z: 40, r: 75 };
/** A little island in the middle of Lake Mirra. */
export const LAKE_ISLAND = { x: 55, z: 30, r: 11 };
export const START = { x: 0, z: 210 };
export const OLD_GATE = { x: -28, z: 160 };
export const VILLAGE = { x: -130, z: 95, name: "Kettleford" };

export type Region = "meadow" | "woods" | "ember" | "frost" | "shore";

export function regionAt(x: number, z: number): Region {
  if (z < -190) return "frost";
  if (z > 330) return "shore";
  if (x < -190) return "woods";
  if (x > 190) return "ember";
  return "meadow";
}
export const REGION_NAMES: Record<Region, string> = {
  meadow: "Greenmeadow Vale",
  woods: "Whisper Woods",
  ember: "Ember Hills",
  frost: "Frostpeaks",
  shore: "Sunsand Shore",
};

/** Flat places for towns, towers and Trial Stones. */
interface FlatSpot { x: number; z: number; r: number; h?: number }
const FLATS: FlatSpot[] = [];

export interface Spire { id: string; name: string; x: number; z: number; height: number }
export const SPIRES: Spire[] = [
  { id: "spire-vale", name: "Vale Spire", x: 70, z: 170, height: 30 },
  { id: "spire-woods", name: "Woods Spire", x: -300, z: 20, height: 34 },
  { id: "spire-ember", name: "Ember Spire", x: 310, z: -10, height: 32 },
  { id: "spire-frost", name: "Frost Spire", x: -20, z: -260, height: 30 },
];

export type TrialKind = "battle" | "tiles" | "climb" | "switches";
export interface TrialStone { id: string; name: string; x: number; z: number; kind: TrialKind }
export const TRIALS: TrialStone[] = [
  { id: "trial-gate", name: "Gatekeeper Trial", x: -60, z: 200, kind: "switches" },
  { id: "trial-lake", name: "Lakewind Trial", x: 140, z: 90, kind: "tiles" },
  { id: "trial-kettle", name: "Kettle Hill Trial", x: -170, z: 150, kind: "climb" },
  { id: "trial-whisper", name: "Whisper Trial", x: -360, z: -110, kind: "battle" },
  { id: "trial-ember", name: "Cinder Trial", x: 380, z: 120, kind: "climb" },
  { id: "trial-ash", name: "Ashwind Trial", x: 250, z: -160, kind: "tiles" },
  { id: "trial-frost", name: "Icebound Trial", x: 140, z: -330, kind: "battle" },
  { id: "trial-shore", name: "Tidepool Trial", x: -90, z: 380, kind: "switches" },
  // Greenmeadow, outside the wind wall.
  { id: "trial-reed", name: "Reedwhistle Trial", x: 150, z: -90, kind: "switches" },
  { id: "trial-hollow", name: "Hollowstone Trial", x: -130, z: -130, kind: "battle" },
  { id: "trial-sunrise", name: "Sunrise Trial", x: 175, z: 285, kind: "tiles" },
  // Whisper Woods.
  { id: "trial-moss", name: "Mossback Trial", x: -260, z: 260, kind: "climb" },
  { id: "trial-owl", name: "Owlroost Trial", x: -400, z: -20, kind: "switches" },
  { id: "trial-fern", name: "Fernshade Trial", x: -230, z: -60, kind: "tiles" },
  { id: "trial-root", name: "Deeproot Trial", x: -330, z: 190, kind: "battle" },
  // Ember Hills.
  { id: "trial-forge", name: "Forgeheart Trial", x: 230, z: -60, kind: "battle" },
  { id: "trial-blaze", name: "Blazepeak Trial", x: 390, z: -170, kind: "climb" },
  { id: "trial-smolder", name: "Smolder Trial", x: 300, z: 230, kind: "switches" },
  { id: "trial-magma", name: "Magmaglow Trial", x: 225, z: 160, kind: "tiles" },
  // Frostpeaks.
  { id: "trial-glacier", name: "Glacier Trial", x: -200, z: -250, kind: "climb" },
  { id: "trial-snowcap", name: "Snowcap Trial", x: 60, z: -385, kind: "switches" },
  { id: "trial-aurora", name: "Aurora Trial", x: -330, z: -330, kind: "tiles" },
  { id: "trial-icicle", name: "Icicle Trial", x: 250, z: -280, kind: "battle" },
  // Sunsand Shore.
  { id: "trial-shell", name: "Seashell Trial", x: 60, z: 350, kind: "tiles" },
  { id: "trial-dune", name: "Dunewind Trial", x: -210, z: 350, kind: "climb" },
  { id: "trial-gull", name: "Gullcry Trial", x: 260, z: 352, kind: "battle" },
];

/** The four Storm Warden lairs. Each needs its Spire climbed and enough Wind Pearls. */
export type WardenId = "bramble" | "cinder" | "frost" | "tide";
export interface Lair { id: WardenId; name: string; x: number; z: number; spire: string; pearls: number }
export const LAIRS: Lair[] = [
  { id: "bramble", name: "Bramble Hollow", x: -385, z: 100, spire: "spire-woods", pearls: 6 },
  { id: "cinder", name: "Cinder Crater", x: 385, z: 30, spire: "spire-ember", pearls: 10 },
  { id: "frost", name: "Frozen Throat", x: 40, z: -300, spire: "spire-frost", pearls: 15 },
  { id: "tide", name: "Tidewrack Grotto", x: -140, z: 352, spire: "spire-vale", pearls: 20 },
];

export interface Camp { x: number; z: number; kind: "thornling" | "rockmite"; count: number }
export const CAMPS: Camp[] = [
  { x: 30, z: 120, kind: "thornling", count: 3 },
  { x: -80, z: 20, kind: "thornling", count: 3 },
  { x: -250, z: 140, kind: "thornling", count: 4 },
  { x: -330, z: -200, kind: "thornling", count: 4 },
  { x: 250, z: 60, kind: "rockmite", count: 3 },
  { x: 330, z: -120, kind: "rockmite", count: 4 },
  { x: 160, z: -60, kind: "rockmite", count: 3 },
  { x: -120, z: -300, kind: "rockmite", count: 3 },
  { x: 60, z: -220, kind: "thornling", count: 3 },
  { x: 120, z: 360, kind: "thornling", count: 3 },
];

export interface Campfire { x: number; z: number }
export const CAMPFIRES: Campfire[] = [
  { x: START.x + 4, z: START.z - 3 },
  { x: VILLAGE.x, z: VILLAGE.z },
  { x: -280, z: -60 },
  { x: 280, z: 40 },
  { x: 40, z: -180 },
  { x: 20, z: 380 },
];

for (const s of SPIRES) FLATS.push({ x: s.x, z: s.z, r: 16 });
for (const t of TRIALS) FLATS.push({ x: t.x, z: t.z, r: 14 });
for (const l of LAIRS) FLATS.push({ x: l.x, z: l.z, r: 14 });
for (const c of CAMPFIRES) FLATS.push({ x: c.x, z: c.z, r: 10 });
FLATS.push({ x: VILLAGE.x, z: VILLAGE.z, r: 42 });
FLATS.push({ x: START.x, z: START.z, r: 14 });
FLATS.push({ x: OLD_GATE.x, z: OLD_GATE.z, r: 16 });

/** The raw shape of the land, before towns and towers flatten it. */
function rawHeight(x: number, z: number): number {
  let h = (fbm(x * 0.006 + 3, z * 0.006 + 7) - 0.42) * 34;
  h += (fbm(x * 0.025, z * 0.025, 3) - 0.5) * 6;
  // The starting hill, looking north over the Old Gate and the lake.
  h += 10 * Math.exp(-((x - START.x) ** 2 + (z - START.z) ** 2) / 1800);
  // Lake Mirra.
  const dl = Math.hypot((x - LAKE.x) / 1.3, z - LAKE.z);
  h -= 22 * smooth(LAKE.r, LAKE.r * 0.35, dl);
  // The lake island pokes up out of the water.
  const di = Math.hypot(x - LAKE_ISLAND.x, z - LAKE_ISLAND.z);
  h += 25 * smooth(LAKE_ISLAND.r * 1.6, LAKE_ISLAND.r * 0.3, di);
  // Frostpeaks in the north: tall jagged mountains.
  const north = smooth(-150, -300, z);
  const ridge = 1 - Math.abs(fbm(x * 0.012 + 11, z * 0.012 + 5) * 2 - 1);
  h += north * (ridge * ridge * 95 + 10);
  // Ember Hills: big round hills.
  h += smooth(150, 260, x) * fbm(x * 0.015 + 40, z * 0.015) * 40;
  // Whisper Woods: gentle hollows.
  h += smooth(-150, -260, x) * (fbm(x * 0.02, z * 0.02 + 9) - 0.4) * 14;
  // Sunsand Shore: slopes down into the sea.
  h = h * (1 - smooth(320, 400, z)) + smooth(330, 470, z) * -14 + (1 - smooth(330, 470, z)) * 0;
  if (z > 330) h = Math.min(h, 6 - (z - 330) * 0.12);
  // Mountain walls round the edge of the world (not the sea side).
  const edge = Math.max(Math.abs(x), z < 0 ? -z : 0);
  h += smooth(420, 495, edge) * (60 + ridge * 40);
  return h;
}

const flatHeights = new Map<FlatSpot, number>();
/** How high the ground is here. */
export function terrainHeight(x: number, z: number): number {
  let h = rawHeight(x, z);
  for (const f of FLATS) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d > f.r) continue;
    let target = flatHeights.get(f);
    if (target === undefined) {
      target = Math.max(2, rawHeight(f.x, f.z));
      flatHeights.set(f, target);
    }
    h += (target - h) * smooth(f.r, f.r * 0.55, d);
  }
  return h;
}

// --- The ground mesh, and exact heights that match it --------------------------------------

const N = 340;
const STEP = (HALF * 2) / N;
const grid = new Float32Array((N + 1) * (N + 1));

/** Height of the drawn ground (the same triangles you see), so you never float or sink. */
export function groundY(x: number, z: number): number {
  const gx = (x + HALF) / STEP, gz = (z + HALF) / STEP;
  const ix = Math.max(0, Math.min(N - 1, Math.floor(gx)));
  const iz = Math.max(0, Math.min(N - 1, Math.floor(gz)));
  const fx = Math.min(1, Math.max(0, gx - ix)), fz = Math.min(1, Math.max(0, gz - iz));
  const a = grid[iz * (N + 1) + ix];
  const b = grid[(iz + 1) * (N + 1) + ix];
  const c = grid[(iz + 1) * (N + 1) + ix + 1];
  const d = grid[iz * (N + 1) + ix + 1];
  if (fx + fz <= 1) return a + (d - a) * fx + (b - a) * fz;
  return c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}

/** How steep the ground is here (0 = flat, 1 = 45 degrees). */
export function slopeAt(x: number, z: number): number {
  const e = 0.8;
  const dx = groundY(x + e, z) - groundY(x - e, z);
  const dz = groundY(x, z + e) - groundY(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}

// --- Toon materials ------------------------------------------------------------------------

export const RAMP = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();
const toonCache = new Map<string, THREE.MeshToonMaterial>();
/** A cel-shaded material (flat bands of light and shadow). */
export function toon(color: number | string, opts: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: RAMP, ...opts });
    toonCache.set(key, m);
  }
  return m;
}
export const INK = new THREE.MeshBasicMaterial({ color: 0x2c3a34, side: THREE.BackSide });

/** A mesh with a dark outline round it. */
export function inked(geo: THREE.BufferGeometry, material: THREE.Material, s = 1.06): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  const o = new THREE.Mesh(geo, INK);
  o.scale.setScalar(s);
  m.add(o);
  return m;
}

// --- Things you bump into (trees, towers, houses) ------------------------------------------

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  /** Height of the top above the ground under it. You can climb up and stand on top. */
  top: number;
  base: number;
  /** Radius at the top, for things that get thinner going up (towers). Same as r if missing. */
  rTop?: number;
}
const CELL = 16;
const obstacleGrid = new Map<number, Obstacle[]>();
const cellKey = (cx: number, cz: number) => cx * 10007 + cz;
export function addObstacle(o: Obstacle) {
  const x0 = Math.floor((o.x - o.r) / CELL), x1 = Math.floor((o.x + o.r) / CELL);
  const z0 = Math.floor((o.z - o.r) / CELL), z1 = Math.floor((o.z + o.r) / CELL);
  for (let cx = x0; cx <= x1; cx++)
    for (let cz = z0; cz <= z1; cz++) {
      const k = cellKey(cx, cz);
      let list = obstacleGrid.get(k);
      if (!list) obstacleGrid.set(k, (list = []));
      list.push(o);
    }
}
export function obstaclesNear(x: number, z: number): Obstacle[] {
  return obstacleGrid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
}

// --- Building the world ---------------------------------------------------------------------

export interface AppleTree { x: number; z: number; y: number; apples: THREE.Mesh[]; regrowAt: number }
export interface Pickup { id: "puffcap" | "emberPepper" | "frostmint" | "crystal"; mesh: THREE.Object3D; x: number; z: number; y: number; takenUntil: number }

export interface BuiltWorld {
  water: THREE.Mesh;
  appleTrees: AppleTree[];
  pickups: Pickup[];
  fires: THREE.Mesh[];
  spireTops: Map<string, THREE.Mesh>;
  trialGlows: Map<string, THREE.Mesh>;
}

const rng = (() => {
  let seed = 12345;
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
})();

export function buildWorld(scene: THREE.Scene): BuiltWorld {
  // Ground heights.
  for (let iz = 0; iz <= N; iz++)
    for (let ix = 0; ix <= N; ix++) grid[iz * (N + 1) + ix] = terrainHeight(-HALF + ix * STEP, -HALF + iz * STEP);

  // Ground mesh with soft colors: meadow greens, golden Ember grass, sand, rock and snow.
  const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N, N);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols: number[] = [];
  const grass = new THREE.Color(0x92c858), grassD = new THREE.Color(0x58a044), dry = new THREE.Color(0xc4d468), sunny = new THREE.Color(0xb0dc64);
  const ember = new THREE.Color(0xc9a85a), emberD = new THREE.Color(0xa4703e);
  const woods = new THREE.Color(0x4f8040);
  const sand = new THREE.Color(0xe2cf96), rock = new THREE.Color(0x9b9a8a), snow = new THREE.Color(0xf2f6f8), lakeBed = new THREE.Color(0x8a9a6a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const ix = Math.round((x + HALF) / STEP), iz = Math.round((z + HALF) / STEP);
    const y = grid[iz * (N + 1) + ix];
    pos.setY(i, y);
    const n = fbm(x * 0.06, z * 0.06, 3);
    c.copy(grassD).lerp(grass, n).lerp(dry, Math.max(0, n - 0.62) * 1.6);
    // Big sunny patches and darker hollows, so the meadow isn't one flat green.
    const patch = fbm(x * 0.012 + 21, z * 0.012 - 4, 3);
    c.lerp(sunny, smooth(0.5, 0.72, patch) * 0.55);
    c.multiplyScalar(0.9 + smooth(0.2, 0.45, patch) * 0.12);
    const em = smooth(150, 230, x);
    if (em > 0) c.lerp(new THREE.Color().copy(emberD).lerp(ember, n), em);
    const wd = smooth(-150, -240, x) * (1 - smooth(-150, -230, -z) * 0);
    if (wd > 0) c.lerp(woods, wd * 0.6);
    if (y < 1.6) c.lerp(sand, smooth(1.6, 0.6, y));
    if (y < -1.5) c.copy(lakeBed);
    const sl = slopeAtGrid(ix, iz);
    if (sl > 0.75) c.lerp(rock, Math.min(1, (sl - 0.75) * 2.5));
    if (y > SNOW_Y + n * 12 || (z < -200 && y > 22 + n * 10)) c.copy(snow);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: RAMP }));
  ground.receiveShadow = true;
  scene.add(ground);

  // Water: the sea, and Lake Mirra (one big sheet at sea level). Each corner knows how deep
  // the water is there, so it's turquoise and foamy by the shore and deep blue far out.
  const wgeo = new THREE.PlaneGeometry(HALF * 2.6, HALF * 2.6, 340, 340);
  wgeo.rotateX(-Math.PI / 2);
  const wp = wgeo.attributes.position as THREE.BufferAttribute;
  const depth = new Float32Array(wp.count);
  for (let i = 0; i < wp.count; i++) depth[i] = Math.max(-4, Math.min(30, WATER_Y - groundY(wp.getX(i), wp.getZ(i))));
  wgeo.setAttribute("aDepth", new THREE.BufferAttribute(depth, 1));
  const water = new THREE.Mesh(
    wgeo,
    new THREE.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: 1 } }]),
      vertexShader: "uniform float uTime; attribute float aDepth; varying float vD; varying vec3 vW;\n" + THREE.ShaderChunk.fog_pars_vertex + `
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          float k = clamp(aDepth * 0.5, 0.0, 1.0);
          w.y += (sin(w.x * 0.21 + uTime * 1.2) + sin(w.z * 0.17 + uTime * 0.9)) * 0.06 * k;
          vD = aDepth; vW = w.xyz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;` + THREE.ShaderChunk.fog_vertex + "}",
      fragmentShader: "uniform float uTime, uLight; varying float vD; varying vec3 vW;\n" + THREE.ShaderChunk.fog_pars_fragment + `
        void main(){
          vec3 shallow = vec3(0.42, 0.86, 0.80), mid = vec3(0.24, 0.64, 0.78), deep = vec3(0.12, 0.38, 0.60);
          vec3 c = mix(shallow, mid, smoothstep(0.0, 3.0, vD));
          c = mix(c, deep, smoothstep(3.0, 14.0, vD));
          // Toon wave bands drifting across the water.
          float w = sin(vW.x * 0.33 + uTime * 1.3) * sin(vW.z * 0.29 - uTime * 1.1) + 0.6 * sin((vW.x + vW.z) * 0.12 + uTime * 0.7);
          c += vec3(0.07, 0.09, 0.09) * step(0.95, w);
          c -= vec3(0.03, 0.04, 0.03) * step(w, -1.05);
          // White foam that laps at the shore.
          float lap = 0.45 + 0.2 * sin(uTime * 1.4 + vW.x * 0.15 + vW.z * 0.11);
          float foam = 1.0 - smoothstep(lap, lap + 0.18, vD);
          float rings = step(0.55, sin(vD * 5.0 - uTime * 2.2)) * (1.0 - smoothstep(0.3, 1.6, vD));
          float f = max(foam, rings * 0.7);
          c = mix(c, vec3(0.97, 0.99, 1.0), f);
          // Sun sparkles.
          vec2 cell = floor(vW.xz * 1.3);
          float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          c += vec3(1.0, 0.96, 0.82) * step(0.986, r) * step(0.7, sin(uTime * 3.0 + r * 50.0)) * uLight;
          c *= uLight;
          gl_FragColor = vec4(c, mix(0.72, 0.93, smoothstep(0.0, 5.0, vD)) + f * 0.2);` + THREE.ShaderChunk.fog_fragment + "}",
    }),
  );
  water.position.y = WATER_Y;
  scene.add(water);

  const built: BuiltWorld = { water, appleTrees: [], pickups: [], fires: [], spireTops: new Map(), trialGlows: new Map() };
  buildTrees(scene, built);
  buildOldGate(scene);
  buildVillage(scene);
  buildSpires(scene, built);
  buildTrials(scene, built);
  buildCampfires(scene, built);
  buildPickups(scene, built);
  buildRocks(scene);
  return built;
}

function slopeAtGrid(ix: number, iz: number) {
  const g = (a: number, b: number) => grid[Math.max(0, Math.min(N, b)) * (N + 1) + Math.max(0, Math.min(N, a))];
  const dx = g(ix + 1, iz) - g(ix - 1, iz);
  const dz = g(ix, iz + 1) - g(ix, iz - 1);
  return Math.hypot(dx, dz) / (2 * STEP);
}

/** Is this a good spot for a tree (dry, not too steep, not in a town)? */
function treeSpot(x: number, z: number) {
  const y = groundY(x, z);
  if (y < 1.5 || y > SNOW_Y + 4 || slopeAt(x, z) > 0.7) return false;
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 45) return false;
  if (Math.hypot(x - START.x, z - START.z) < 16) return false;
  for (const f of [...SPIRES, ...TRIALS, ...CAMPFIRES]) if (Math.hypot(x - f.x, z - f.z) < 14) return false;
  return true;
}

function buildTrees(scene: THREE.Scene, built: BuiltWorld) {
  const MAX = 3200;
  const crownGeo = puffyCrown(), pineGeo = tieredPine();
  const leafMat = toon(0xffffff, { vertexColors: true });
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, MAX);
  const crownInk = new THREE.InstancedMesh(crownGeo, INK, MAX);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.32, 1, 7), toon(0x7a5a3e), MAX);
  const pines = new THREE.InstancedMesh(pineGeo, leafMat, MAX);
  const pineInk = new THREE.InstancedMesh(pineGeo, INK, MAX);
  crowns.castShadow = trunks.castShadow = pines.castShadow = true;
  const ink = new THREE.Matrix4();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const col = new THREE.Color();
  let nc = 0, np = 0, nt = 0;
  const appleGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const appleMat = toon(0xd8402c);
  for (let tries = 0; tries < 26000 && nt < MAX; tries++) {
    const x = (rng() - 0.5) * (HALF * 2 - 80), z = (rng() - 0.5) * (HALF * 2 - 80);
    const reg = regionAt(x, z);
    const density = reg === "woods" ? 0.32 : reg === "frost" ? 0.55 : reg === "ember" ? 0.62 : reg === "shore" ? 0.7 : 0.52;
    if (fbm(x * 0.02 + 9, z * 0.02) < density) continue;
    if (!treeSpot(x, z)) continue;
    const y = groundY(x, z);
    const r = 1.6 + rng() * 1.7;
    const pine = reg === "frost" || (reg === "woods" && rng() < 0.4) || y > 26;
    if (pine) {
      q.setFromAxisAngle(v.set(0, 1, 0), rng() * 6.28);
      m4.compose(v.set(x, y + r * 1.9, z), q, s.set(r * 0.9, r * 2.8, r * 0.9));
      pines.setMatrixAt(np, m4);
      pineInk.setMatrixAt(np, ink.compose(v, q, s.multiplyScalar(1.06)));
      pines.setColorAt(np, col.setHex(reg === "frost" ? 0x4a8a6c : 0x3a8048).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.07));
      np++;
    } else {
      q.setFromAxisAngle(v.set(0, 1, 0), rng() * 6.28);
      m4.compose(v.set(x, y + r * 1.35, z), q, s.set(r, r * 1.1, r));
      crowns.setMatrixAt(nc, m4);
      crownInk.setMatrixAt(nc, ink.compose(v, q, s.multiplyScalar(1.05)));
      // Lots of kinds of trees: blossoms in the meadow, autumn colors in the Ember Hills.
      const pick = rng();
      const palette =
        reg === "ember" ? [0xe8902a, 0xd8542a, 0xf0b83a, 0xc87a2a] :
        reg === "woods" ? [0x3f8a44, 0x4e9a3e, 0x2f7a40, 0x5aa848] :
        reg === "shore" ? [0x7cc050, 0x9ad060, 0x6ab048, 0xf0a8c8] :
        [0x62ac48, 0x78bc44, 0x56a04c, 0x9cc84a];
      let base = palette[Math.floor(pick * 4)];
      if (reg === "meadow" && rng() < 0.16) base = rng() < 0.6 ? 0xf6a8c8 : 0xfad6e4;
      crowns.setColorAt(nc, col.setHex(base).offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.06));
      nc++;
      // Some meadow trees have apples you can pick.
      if (reg === "meadow" && rng() < 0.22) {
        const apples: THREE.Mesh[] = [];
        for (let k = 0; k < 3; k++) {
          const a = new THREE.Mesh(appleGeo, appleMat);
          const ang = rng() * Math.PI * 2;
          a.position.set(x + Math.cos(ang) * r * 0.85, y + r * (1.0 + rng() * 0.5), z + Math.sin(ang) * r * 0.85);
          scene.add(a);
          apples.push(a);
        }
        built.appleTrees.push({ x, z, y, apples, regrowAt: 0 });
      }
    }
    m4.compose(v.set(x, y + r * 0.55, z), q.identity(), s.set(1, r * 1.1, 1));
    trunks.setMatrixAt(nt, m4);
    nt++;
    addObstacle({ x, z, r: 0.38, rTop: 0.25, top: pine ? r * 3.2 : r * 2.4, base: y });
  }
  crowns.count = crownInk.count = nc;
  pines.count = pineInk.count = np;
  trunks.count = nt;
  scene.add(crowns, crownInk, trunks, pines, pineInk);
}

/** Shade a shape darker at the bottom and brighter on top, like light through leaves. */
function shadeByHeight(g: THREE.BufferGeometry, lo: number, hi: number) {
  const p = g.attributes.position;
  const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - lo) / (hi - lo)));
    const b = 0.62 + t * 0.5;
    cols[i * 3] = b;
    cols[i * 3 + 1] = b;
    cols[i * 3 + 2] = b * 0.97;
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return g;
}

/** A round tree top made of several puffs of leaves. */
function puffyCrown() {
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 0.78], [0.55, 0.12, 0.22, 0.55], [-0.52, 0.08, -0.22, 0.58], [0.12, 0.48, -0.28, 0.55],
    [-0.18, 0.4, 0.42, 0.5], [0.22, -0.22, -0.52, 0.45], [-0.3, -0.18, 0.5, 0.42],
  ];
  const parts = puffs.map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate(x, y, z);
    return g;
  });
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return shadeByHeight(g, -0.7, 0.95);
}

/** A pine tree made of three stacked layers of branches. */
function tieredPine() {
  const tiers: Array<[number, number, number]> = [[-0.22, 1.0, 0.55], [0.08, 0.78, 0.48], [0.34, 0.52, 0.4]];
  const parts = tiers.map(([y, r, h]) => {
    const g = new THREE.ConeGeometry(r, h, 9).toNonIndexed();
    g.deleteAttribute("uv");
    g.translate(0, y, 0);
    return g;
  });
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return shadeByHeight(g, -0.5, 0.6);
}

function buildRocks(scene: THREE.Scene) {
  const MAX = 500;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), toon(0xa8a598), MAX);
  rocks.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  let n = 0;
  for (let t = 0; t < 4000 && n < MAX; t++) {
    const x = (rng() - 0.5) * 900, z = (rng() - 0.5) * 900;
    if (!treeSpot(x, z) || fbm(x * 0.03 + 50, z * 0.03) < 0.6) continue;
    const y = groundY(x, z), r = 0.6 + rng() * 1.6;
    q.setFromEuler(new THREE.Euler(rng(), rng() * 6, rng()));
    m4.compose(v.set(x, y + r * 0.3, z), q, s.set(r * 1.2, r * 0.8, r));
    rocks.setMatrixAt(n++, m4);
    addObstacle({ x, z, r: r * 0.9, top: r * 1.0, base: y });
  }
  rocks.count = n;
  scene.add(rocks);
}

/** The Old Gate: ancient stone ruins on the hill below the start (from picture #5). */
function buildOldGate(scene: THREE.Scene) {
  const stone = toon(0xc3bcaa), moss = toon(0x78a85a);
  const gate = new THREE.Group();
  const gx = OLD_GATE.x, gz = OLD_GATE.z, gy = groundY(gx, gz);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, m: THREE.Material = stone) => {
    const b = inked(new THREE.BoxGeometry(w, h, d), m, 1.03);
    b.position.set(x, y, z);
    b.rotation.z = rz;
    gate.add(b);
  };
  box(1.6, 9, 1.6, -3.2, 4.5, 0);
  box(1.6, 7, 1.6, 3.2, 3.5, 0);
  box(8.4, 1.4, 1.8, 0.2, 9.4, 0, -0.06);
  box(1.8, 0.5, 2, -3.2, 9.4, 0, 0, moss);
  box(1.3, 4, 1.3, 8, 2, 3);
  box(1.3, 2.4, 1.3, -8, 1.2, -2.5);
  box(3, 1, 1.4, 6, 0.4, -4, 0.3);
  gate.position.set(gx, gy - 0.3, gz);
  gate.rotation.y = 0.35;
  scene.add(gate);
  const rot = (x: number, z: number) => ({ x: gx + x * Math.cos(0.35) + z * Math.sin(0.35), z: gz - x * Math.sin(0.35) + z * Math.cos(0.35) });
  for (const [x, z, h] of [[-3.2, 0, 9.5], [3.2, 0, 7.5], [8, 3, 4], [-8, -2.5, 2.4]]) {
    const p = rot(x, z);
    addObstacle({ x: p.x, z: p.z, r: 1.0, top: h, base: gy });
  }
}

/** Kettleford: round cottages with cone roofs round a campfire. */
function buildVillage(scene: THREE.Scene) {
  const walls = [0xf0e2c4, 0xe8d0a8, 0xf4ead8, 0xdcc49a];
  const roofs = [0xc4583a, 0x5a7ab8, 0x8a5a9a, 0xd89a3a];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const x = VILLAGE.x + Math.cos(a) * 24, z = VILLAGE.z + Math.sin(a) * 24;
    const y = groundY(x, z);
    const g = new THREE.Group();
    const wall = inked(new THREE.CylinderGeometry(3.2, 3.4, 4, 16), toon(walls[i % 4]), 1.03);
    wall.position.y = 2;
    const roof = inked(new THREE.ConeGeometry(4.2, 3.4, 16), toon(roofs[i % 4]), 1.03);
    roof.position.y = 5.6;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.3), toon(0x6a4a2e));
    door.position.set(0, 1.1, 3.25);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
    win.position.set(1.8, 2.6, 2.75);
    win.rotation.y = 0.55;
    g.add(wall, roof, door, win);
    g.position.set(x, y - 0.1, z);
    g.lookAt(VILLAGE.x, y, VILLAGE.z);
    scene.add(g);
    addObstacle({ x, z, r: 3.5, top: 4, base: y });
  }
  // A signpost.
  const post = inked(new THREE.BoxGeometry(0.25, 2.2, 0.25), toon(0x7a5a3e));
  const sign = inked(new THREE.BoxGeometry(1.8, 0.7, 0.12), toon(0xc8a070));
  const sx = VILLAGE.x + 10, sz = VILLAGE.z + 10, sy = groundY(sx, sz);
  post.position.set(sx, sy + 1.1, sz);
  sign.position.set(sx, sy + 1.9, sz);
  scene.add(post, sign);
}

/** Lookout Spires: tall stone towers. Climb to the top to fill in the map. */
function buildSpires(scene: THREE.Scene, built: BuiltWorld) {
  for (const s of SPIRES) {
    const y = groundY(s.x, s.z);
    const g = new THREE.Group();
    const tower = inked(new THREE.CylinderGeometry(2.4, 3.6, s.height, 10), toon(0xb8b0a0), 1.03);
    tower.position.y = s.height / 2;
    g.add(tower);
    for (let k = 1; k < 5; k++) {
      const ring = inked(new THREE.TorusGeometry(3.6 - k * 0.24, 0.25, 6, 20), toon(0x8a8478), 1.05);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = (s.height / 5) * k;
      g.add(ring);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.6, 0.8, 12), toon(0x9a9284));
    top.position.y = s.height + 0.4;
    g.add(top);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), new THREE.MeshBasicMaterial({ color: 0x7fd8ff }));
    gem.position.y = s.height + 2.6;
    g.add(gem);
    g.position.set(s.x, y, s.z);
    scene.add(g);
    built.spireTops.set(s.id, gem);
    addObstacle({ x: s.x, z: s.z, r: 3.7, rTop: 2.5, top: s.height + 0.8, base: y });
  }
}

/** Trial Stones: glowing stone arches. Each holds a challenge and a Spirit Orb. */
function buildTrials(scene: THREE.Scene, built: BuiltWorld) {
  for (const t of TRIALS) {
    const y = groundY(t.x, t.z);
    const g = new THREE.Group();
    const stone = toon(0x5a6470);
    const l = inked(new THREE.BoxGeometry(0.9, 4.2, 0.9), stone, 1.04);
    l.position.set(-1.6, 2.1, 0);
    const r = inked(new THREE.BoxGeometry(0.9, 4.2, 0.9), stone, 1.04);
    r.position.set(1.6, 2.1, 0);
    const top = inked(new THREE.BoxGeometry(4.4, 0.8, 1.1), stone, 1.04);
    top.position.set(0, 4.5, 0);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.6), new THREE.MeshBasicMaterial({ color: 0x6ff0e0, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    glow.position.set(0, 2.0, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.4, 20), toon(0x8a92a0));
    base.position.y = 0.1;
    g.add(base, l, r, top, glow);
    g.position.set(t.x, y, t.z);
    g.rotation.y = Math.atan2(START.x - t.x, START.z - t.z);
    scene.add(g);
    built.trialGlows.set(t.id, glow);
  }
}

function buildCampfires(scene: THREE.Scene, built: BuiltWorld) {
  for (const c of CAMPFIRES) {
    const y = groundY(c.x, c.z);
    const g = new THREE.Group();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), toon(0x8a8a82));
      st.position.set(Math.cos(a) * 0.9, 0.15, Math.sin(a) * 0.9);
      g.add(st);
    }
    for (let k = 0; k < 3; k++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 6), toon(0x6a4a2e));
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (k / 3) * Math.PI;
      log.position.y = 0.2;
      g.add(log);
    }
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0xffa03a, transparent: true, opacity: 0.9 }));
    fire.position.y = 0.75;
    g.add(fire);
    g.position.set(c.x, y, c.z);
    scene.add(g);
    built.fires.push(fire);
  }
}

/** Mushrooms, peppers, mint and crystals scattered round the land. */
function buildPickups(scene: THREE.Scene, built: BuiltWorld) {
  const make = (id: Pickup["id"]): THREE.Object3D => {
    const g = new THREE.Group();
    if (id === "puffcap") {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 6), toon(0xf4ead8));
      stem.position.y = 0.15;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xe06a4a));
      cap.position.y = 0.28;
      g.add(stem, cap);
    } else if (id === "emberPepper") {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 8), toon(0xe8402a));
      p.rotation.z = Math.PI;
      p.position.y = 0.3;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), toon(0x4f8a3a));
      leaf.scale.set(1, 0.4, 1);
      leaf.position.y = 0.06;
      g.add(p, leaf);
    } else if (id === "frostmint") {
      for (let k = 0; k < 5; k++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), toon(0x8ae0d0, { emissive: 0x2a6a6a }));
        l.scale.set(0.6, 1.4, 0.3);
        l.position.set(Math.cos(k * 1.3) * 0.12, 0.18, Math.sin(k * 1.3) * 0.12);
        l.rotation.z = Math.cos(k) * 0.5;
        g.add(l);
      }
    } else {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), toon(0x9a7aff, { emissive: 0x4a2aa0 }));
      c.position.y = 0.4;
      c.scale.y = 1.6;
      g.add(c);
    }
    return g;
  };
  for (let t = 0; t < 6000 && built.pickups.length < 420; t++) {
    const x = (rng() - 0.5) * 900, z = (rng() - 0.5) * 900;
    const y = groundY(x, z);
    if (y < 1 || slopeAt(x, z) > 0.8) continue;
    const reg = regionAt(x, z);
    const id: Pickup["id"] | undefined =
      reg === "frost" ? (rng() < 0.75 ? "frostmint" : "crystal") :
      reg === "ember" ? (rng() < 0.7 ? "emberPepper" : "crystal") :
      reg === "woods" ? "puffcap" :
      rng() < 0.6 ? "puffcap" : rng() < 0.5 ? "crystal" : undefined;
    if (!id || (id === "crystal" && slopeAt(x, z) < 0.3 && rng() < 0.6)) continue;
    const mesh = make(id);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    built.pickups.push({ id, mesh, x, z, y, takenUntil: 0 });
  }
}

const REGION_ORDER: Region[] = ["meadow", "woods", "ember", "frost", "shore"];
/** Hidden Sky Feathers: 60 glowing feathers tucked away on hilltops and high places. */
export function featherSpots(): Array<{ x: number; z: number; y: number }> {
  let seed = 4242;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const spots: Array<{ x: number; z: number; y: number }> = [];
  let tries = 0;
  while (spots.length < 60 && tries++ < 20000) {
    // Pick the highest bump among a few tries, so feathers sit on hilltops and ridges.
    let best: { x: number; z: number; y: number; score: number } | undefined;
    const want = REGION_ORDER[spots.length % REGION_ORDER.length];
    for (let k = 0; k < 12; k++) {
      const x = (rnd() - 0.5) * 820, z = (rnd() - 0.5) * 780 - 10;
      if (regionAt(x, z) !== want) continue;
      const y = terrainHeight(x, z);
      if (y < WATER_Y + 1 || z > 372) continue;
      let ring = 0;
      for (let a = 0; a < 6; a++) ring += terrainHeight(x + Math.cos(a) * 10, z + Math.sin(a) * 10);
      const score = y - ring / 6;
      if (!best || score > best.score) best = { x, z, y, score };
    }
    if (!best || best.score < (want === "shore" ? 0.2 : 0.6)) continue;
    if (spots.some((p) => Math.hypot(p.x - best!.x, p.z - best!.z) < (want === "shore" ? 22 : 40))) continue;
    if (Math.hypot(best.x - START.x, best.z - START.z) < 20) continue;
    spots.push({ x: best.x, z: best.z, y: best.y });
  }
  return spots;
}
