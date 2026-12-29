import * as THREE from "three";
import { tagStaticScenery } from "../render/occlusion";
import { addSeasonGround, addWaterWaves } from "../render/wind";
import { Rng } from "../core/rng";
import type { Collision, Solid } from "../game/collision";
import { buildChicken, buildSheep, TreeField, type TreeKind } from "../render/models";
import { Batcher, boxMesh, mat, textSign } from "../render/voxel";
import {
  ALL_BUILDINGS,
  BALCONY,
  BALCONY_SIGN,
  BARN,
  BUILDING_DEPTH,
  BUILDING_DOOR_COL,
  BUILDING_WIDTH,
  CRAFTING_TABLE,
  DOCK,
  FARMS,
  FIELD_PLOTS,
  getOpenGroundExclusions,
  getVillagePaths,
  isCoastTile,
  isIslandTile,
  ISLANDS,
  islandAt,
  isOpenGround,
  isOverWaterBridge,
  isPondWater,
  isWaterTile,
  MARKET,
  PROPS,
  type Prop,
  SHOP_STALLS,
  MINES,
  DUNGEONS,
  SHOP_BUILDINGS,
  WARP_STONES,
  OCEAN,
  PEN,
  POND,
  POND_CENTER,
  LIGHTHOUSES,
  ROCK_SPOTS,
  SIGNPOST,
  TREEHOUSE,
  WINDMILL,
  WORLD_COLS,
  WORLD_ROWS,
  type BuildingSpot,
  type BuildingVariant,
  type TileRect,
  isTwoStory,
} from "./layout";

export interface LightSource {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  range: number;
  flicker?: boolean;
}

export interface Door {
  spot: BuildingSpot;
  buildingId: number;
  x: number;
  z: number;
  open: boolean;
  mesh: THREE.Object3D;
  solid: Solid;
  zone: { minX: number; maxX: number; minZ: number; maxZ: number };
  returnX: number;
  returnZ: number;
  /** Prompt shown before it opens; houses say "Open door". */
  label?: string;
}

export interface TreeResource {
  index: number;
  x: number;
  z: number;
  /** Height of the top of the leaves (where a bird can perch). */
  top: number;
  size: number;
  kind: TreeKind;
  /** Set when a bird nests here; such trees can't be chopped. */
  birdId?: string;
  hits: number;
  solid: Solid;
  shakeUntil: number;
}

export interface RockResource {
  mesh: THREE.Object3D;
  solid?: Solid;
  x: number;
  z: number;
  thrown: boolean;
  vx: number;
  vz: number;
  flyUntil: number;
}

export interface Animal {
  root: THREE.Group;
  head: THREE.Object3D;
  kind: "sheep" | "chicken";
  x: number;
  z: number;
  tx: number;
  tz: number;
  waitUntil: number;
  speed: number;
  bounds: TileRect;
}

export interface WorldObjects {
  doors: Door[];
  trees: TreeResource[];
  treeField: TreeField;
  rocks: RockResource[];
  lights: LightSource[];
  windmillSails: THREE.Object3D;
  /** Lighthouse lamp beams, turned by the game each frame. */
  beams: THREE.Object3D[];
  animals: Animal[];
  glints: THREE.Mesh[];
  water: THREE.Mesh;
  pondWater: THREE.Mesh;
  windowMaterial: THREE.MeshStandardMaterial;
  /** Walking into the mine mouth takes you down into the cave. */
  mineDoors: Door[];
  /** Walking into a dungeon doorway takes you down to its monsters and treasure. */
  dungeonDoors: Door[];
  stumps: THREE.Group;
  bonfireGroup: THREE.Group;
}

// --- Ground ------------------------------------------------------------------------

// Dark and warm: deep olive grass, warm earthy paths, amber sand.
const GRASS = [0x5a8f3c, 0x548a38, 0x639a43, 0x4e8133];
const PATH = [0x7a5236, 0x704b30, 0x84593a];
const SAND = [0xc9a46a, 0xbf9a60];
/** Snowy islands (Glacier Gate): white snow instead of grass, and icy shores instead of sand. */
const SNOW = [0xf4f8fc, 0xeaf1f8, 0xffffff, 0xe2ecf5];
const ICE_SHORE = [0xcfe4f0, 0xbfd9ea];
const SNOW_ISLAND_IDS = ["glacier"];

const Tile = { Land: 0, Ocean: 1, Pond: 2 } as const;
const QUAD_ORDER = [0, 1, 2, 0, 2, 3];

function buildGround(group: THREE.Group, rng: Rng) {
  const kinds = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const colors = new Uint32Array(WORLD_COLS * WORLD_ROWS);
  const pathTiles = new Set<number>();
  for (const p of getVillagePaths()) {
    for (let y = p.y; y < p.y + p.height; y++) for (let x = p.x; x < p.x + p.width; x++) pathTiles.add(y * WORLD_COLS + x);
  }
  const fieldTile = (x: number, y: number) =>
    FIELD_PLOTS.some((p) => x >= p.x && x < p.x + p.width && y >= p.y && y < p.y + p.height);

  const snowIslands = ISLANDS.filter((island) => SNOW_ISLAND_IDS.includes(island.id));
  const snowy = (x: number, y: number) =>
    snowIslands.some((s) => Math.abs(x - s.x) <= s.radiusX + 3 && Math.abs(y - s.y) <= s.radiusY + 3 && islandAt(x + 0.5, y + 0.5)?.id === s.id);
  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      const i = y * WORLD_COLS + x;
      if (isWaterTile(x, y)) {
        kinds[i] = Tile.Ocean;
        continue;
      }
      if (isPondWater(x, y)) {
        kinds[i] = Tile.Pond;
        continue;
      }
      let color: number;
      if (isOverWaterBridge(x, y)) color = (x + y) % 2 ? 0xa86f42 : 0x98633b;
      else if (pathTiles.has(i)) color = rng.pick(PATH);
      else if (fieldTile(x, y)) color = y % 2 ? 0x6b4a2e : 0x5c3f26;
      else if (isCoastTile(x, y)) color = snowy(x, y) ? rng.pick(ICE_SHORE) : rng.pick(SAND);
      else {
        const roll = rng.frac();
        const ground = snowy(x, y) ? SNOW : GRASS;
        color = roll < 0.55 ? ground[0] : roll < 0.75 ? ground[1] : roll < 0.9 ? ground[2] : ground[3];
      }
      colors[i] = color;
    }
  }

  const isLand = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < WORLD_COLS && y < WORLD_ROWS && kinds[y * WORLD_COLS + x] === Tile.Land;
  // Worked out once per tile up front (asking again for every corner made loading slow).
  const plain = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      const i = y * WORLD_COLS + x;
      if (kinds[i] === Tile.Land && !isOverWaterBridge(x, y) && !fieldTile(x, y)) plain[i] = 1;
    }
  }
  /** Plain ground (not a bridge or a crop field): its corners can be rounded and its color blended. */
  const roundable = (x: number, y: number) => x >= 0 && y >= 0 && x < WORLD_COLS && y < WORLD_ROWS && plain[y * WORLD_COLS + x] === 1;
  /** The blended corner colors, remembered so each corner is only worked out once. */
  const cornerCache = new Map<number, THREE.Color>();
  const vertexColor = (vx: number, vz: number): THREE.Color => {
    const key = vz * (WORLD_COLS + 1) + vx;
    let col = cornerCache.get(key);
    if (!col) {
      col = blendCorner(vx, vz);
      cornerCache.set(key, col);
    }
    return col;
  };
  /** The color at a tile corner: the tiles around it blended together, so the ground has no checkerboard. */
  const blendCorner = (vx: number, vz: number): THREE.Color => {
    const out = new THREE.Color(0, 0, 0);
    const one = new THREE.Color();
    let n = 0;
    for (const [tx, tz] of [[vx - 1, vz - 1], [vx, vz - 1], [vx - 1, vz], [vx, vz]]) {
      if (!roundable(tx, tz)) continue;
      one.setHex(colors[tz * WORLD_COLS + tx]);
      out.r += one.r;
      out.g += one.g;
      out.b += one.b;
      n++;
    }
    if (!n) {
      for (const [tx, tz] of [[vx - 1, vz - 1], [vx, vz - 1], [vx - 1, vz], [vx, vz]]) if (isLand(tx, tz)) return out.setHex(colors[tz * WORLD_COLS + tx]);
      return out.setHex(0x7a8a4a);
    }
    return out.multiplyScalar(1 / n);
  };

  const CHUNK = 25;
  const c = new THREE.Color();
  // One ground material for every chunk, so the seasons can recolor the grass all at once.
  const groundMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  addSeasonGround(groundMaterial);
  for (let cy = 0; cy < WORLD_ROWS; cy += CHUNK) {
    for (let cx = 0; cx < WORLD_COLS; cx += CHUNK) {
      const positions: number[] = [];
      const normals: number[] = [];
      const cols: number[] = [];
      const quad = (pts: number[][], n: number[], color: number, shade = 1) => {
        c.setHex(color).multiplyScalar(shade);
        for (const idx of QUAD_ORDER) {
          const q = pts[idx];
          positions.push(q[0], q[1], q[2]);
          normals.push(n[0], n[1], n[2]);
          cols.push(c.r, c.g, c.b);
        }
      };
      const tri = (a: number[], b: number[], cc: number[], ca: THREE.Color, cb: THREE.Color, ccol: THREE.Color) => {
        positions.push(a[0], a[1], a[2], b[0], b[1], b[2], cc[0], cc[1], cc[2]);
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        cols.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, ccol.r, ccol.g, ccol.b);
      };
      const wall = (x0: number, z0: number, x1: number, z1: number, depth: number, color: number, shade: number) => {
        // A cliff face from (x0, z0) to (x1, z1), facing outward (to the right of the line, looking down).
        const dx = x1 - x0;
        const dz = z1 - z0;
        const l = Math.hypot(dx, dz) || 1;
        quad([[x0, 0, z0], [x0, depth, z0], [x1, depth, z1], [x1, 0, z1]], [-dz / l, 0, dx / l], color, shade);
      };
      for (let y = cy; y < Math.min(cy + CHUNK, WORLD_ROWS); y++) {
        for (let x = cx; x < Math.min(cx + CHUNK, WORLD_COLS); x++) {
          if (!isLand(x, y)) {
            // Water: fill in the inside corners of the coast with a slanted piece, so the shore curves.
            if (kinds[y * WORLD_COLS + x] === Tile.Pond) continue;
            const corners: Array<[number, number, number, number]> = [
              [-1, -1, x, y], [1, -1, x + 1, y], [1, 1, x + 1, y + 1], [-1, 1, x, y + 1],
            ];
            for (const [sx, sy, px, pz] of corners) {
              if (!roundable(x + sx, y) || !roundable(x, y + sy)) continue;
              const ca = vertexColor(px, pz);
              const a = [px, 0, pz];
              const b = [x + 0.5, 0, pz];
              const d = [px, 0, y + 0.5];
              // Keep the triangle facing up.
              if (sx * sy > 0) tri(a, d, b, ca, ca, ca);
              else tri(a, b, d, ca, ca, ca);
              // The slanted cliff face, facing out into the water.
              const [w0, w1] = sx * sy > 0 ? [d, b] : [b, d];
              wall(w0[0], w0[2], w1[0], w1[2], -1.6, 0x7f5434, 0.86);
            }
            continue;
          }
          const bridge = isOverWaterBridge(x, y);
          const side = bridge ? 0x6e4528 : 0x7f5434;
          const nearPond = isPondWater(x, y + 1) || isPondWater(x, y - 1) || isPondWater(x + 1, y) || isPondWater(x - 1, y);
          const depth = nearPond ? -0.7 : -1.6;
          const own = colors[y * WORLD_COLS + x];
          const flat = bridge || fieldTile(x, y);
          const center = new THREE.Color().setHex(own);
          // The tile's four corners, going round: top-left, top-right, bottom-right, bottom-left.
          // An outside corner with water all round it is cut off, so coasts are smooth instead of stair steps.
          const cut = (sx: number, sy: number) => !flat && !isLand(x + sx, y) && !isLand(x, y + sy) && !isLand(x + sx, y + sy);
          const ring: Array<{ p: number[]; c: THREE.Color }> = [];
          const cornerList: Array<[number, number, number, number]> = [
            [-1, -1, x, y], [1, -1, x + 1, y], [1, 1, x + 1, y + 1], [-1, 1, x, y + 1],
          ];
          for (const [sx, sy, px, pz] of cornerList) {
            const cc = flat ? center : vertexColor(px, pz);
            if (cut(sx, sy)) {
              const mid = cc.clone().lerp(center, 0.5);
              // Coming in along one edge and leaving along the other, in the same order as the ring.
              const before = sx === sy ? [px, 0, y + 0.5] : [x + 0.5, 0, pz];
              const after = sx === sy ? [x + 0.5, 0, pz] : [px, 0, y + 0.5];
              ring.push({ p: before, c: mid }, { p: after, c: mid });
            } else ring.push({ p: [px, 0, pz], c: cc });
          }
          // Fan from the middle of the tile (going round counter-clockwise when seen from above).
          const mid = [x + 0.5, 0, y + 0.5];
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i];
            const b = ring[(i + 1) % ring.length];
            tri(mid, b.p, a.p, center, b.c, a.c);
          }
          // Cliff faces where the land meets water (shortened where a corner was cut).
          const tl = cut(-1, -1), tr = cut(1, -1), br = cut(1, 1), bl = cut(-1, 1);
          if (!isLand(x, y - 1)) wall(tr ? x + 0.5 : x + 1, y, tl ? x + 0.5 : x, y, depth, side, 0.8);
          if (!isLand(x + 1, y)) wall(x + 1, br ? y + 0.5 : y + 1, x + 1, tr ? y + 0.5 : y, depth, side, 0.88);
          if (!isLand(x, y + 1)) wall(bl ? x + 0.5 : x, y + 1, br ? x + 0.5 : x + 1, y + 1, depth, side, 0.95);
          if (!isLand(x - 1, y)) wall(x, tl ? y + 0.5 : y, x, bl ? y + 0.5 : y + 1, depth, side, 0.88);
          if (tl) wall(x + 0.5, y, x, y + 0.5, depth, side, 0.84);
          if (tr) wall(x + 1, y + 0.5, x + 0.5, y, depth, side, 0.84);
          if (br) wall(x + 0.5, y + 1, x + 1, y + 0.5, depth, side, 0.9);
          if (bl) wall(x, y + 0.5, x + 0.5, y + 1, depth, side, 0.9);
        }
      }
      if (positions.length === 0) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, groundMaterial);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // Cliff skirt round the outside of the map, so it reads as a floating island.
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD_COLS, 3, WORLD_ROWS),
    new THREE.MeshStandardMaterial({ color: 0x6b4429, roughness: 1 }),
  );
  skirt.position.set(WORLD_COLS / 2, -3.1, WORLD_ROWS / 2);
  group.add(skirt);
}

/** Bridge railings and white foam on the shore. */
function buildEdges(batch: Batcher) {
  // (Paths blend softly into the grass, so they have no hard dark edge lines.)
  // Railing posts along the bridges and the pier.
  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      if (!isOverWaterBridge(x, y) || (x + y) % 2) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!isWaterTile(x + dx, y + dy)) continue;
        batch.box(0.16, 0.75, 0.16, 0x6b4226, x + 0.5 + dx * 0.4, 0, y + 0.5 + dy * 0.4);
      }
    }
  }

  const rng = new Rng("foam");
  const land = (x: number, y: number) => !isWaterTile(x, y) && x >= 0 && y >= 0 && x < WORLD_COLS && y < WORLD_ROWS;
  for (let y = OCEAN.y; y < OCEAN.y + OCEAN.height; y++) {
    for (let x = OCEAN.x; x < OCEAN.x + OCEAN.width; x++) {
      if (!isWaterTile(x, y)) continue;
      const near = land(x - 1, y) || land(x + 1, y) || land(x, y - 1) || land(x, y + 1);
      if (!near || isOverWaterBridge(x - 1, y) || isOverWaterBridge(x + 1, y) || isOverWaterBridge(x, y - 1) || isOverWaterBridge(x, y + 1)) continue;
      // Soft round foam, nudged in toward the land so the patches run together along the shore.
      let lx = 0;
      let lz = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (land(x + dx, y + dz)) { lx += dx; lz += dz; }
      const size = 0.9 + rng.frac() * 0.45;
      FOAM_MATRIX.compose(
        new THREE.Vector3(x + 0.5 + lx * 0.12, -0.3, y + 0.5 + lz * 0.12),
        FOAM_TURN.setFromAxisAngle(FOAM_UP, rng.frac() * Math.PI),
        new THREE.Vector3(size, 0.05, size * (0.8 + rng.frac() * 0.3)),
      );
      batch.add(FOAM_DISC, mat(0xeaf8f6), FOAM_MATRIX, x + 0.5, y + 0.5, false);
    }
  }
}

const FOAM_DISC = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const FOAM_MATRIX = new THREE.Matrix4();
const FOAM_TURN = new THREE.Quaternion();
const FOAM_UP = new THREE.Vector3(0, 1, 0);

function buildWater(group: THREE.Group, objects: Partial<WorldObjects>) {
  const seabed = new THREE.Mesh(
    new THREE.PlaneGeometry(OCEAN.width, OCEAN.height),
    new THREE.MeshStandardMaterial({ color: 0xc5a66c, roughness: 1 }),
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.set(OCEAN.x + OCEAN.width / 2, -1.55, OCEAN.y + OCEAN.height / 2);
  group.add(seabed);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(OCEAN.width, OCEAN.height),
    new THREE.MeshStandardMaterial({ color: 0x1d6478, transparent: true, opacity: 0.86, roughness: 0.2, metalness: 0.1 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(OCEAN.x + OCEAN.width / 2, -0.32, OCEAN.y + OCEAN.height / 2);
  water.receiveShadow = true;
  group.add(water);
  addWaterWaves(water.material as THREE.Material);
  objects.water = water;

  // Glints in three groups that fade in and out at different times.
  const rng = new Rng("water-glints");
  const glints: THREE.Mesh[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const positions: THREE.Matrix4[] = [];
    for (let i = 0; i < 2600; i++) {
      const x = OCEAN.x + rng.frac() * OCEAN.width;
      const z = OCEAN.y + rng.frac() * OCEAN.height;
      if (!isWaterTile(Math.floor(x), Math.floor(z))) continue;
      positions.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, -0.27, z),
        new THREE.Quaternion(),
        new THREE.Vector3(0.5 + rng.frac() * 0.6, 0.02, 0.07),
      ));
    }
    const material = new THREE.MeshBasicMaterial({ color: 0xd6f4fb, transparent: true, opacity: 0 });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, positions.length);
    positions.forEach((m, i) => mesh.setMatrixAt(i, m));
    glints.push(mesh);
    group.add(mesh);
  }
  objects.glints = glints;

  // Pond
  const pondBed = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x5a7a5a, roughness: 1 }));
  pondBed.rotation.x = -Math.PI / 2;
  pondBed.scale.set(POND.width / 2 + 0.6, POND.height / 2 + 0.6, 1);
  pondBed.position.set(POND_CENTER.x, -0.68, POND_CENTER.y);
  group.add(pondBed);
  const pondWater = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshStandardMaterial({ color: 0x2a6f7a, transparent: true, opacity: 0.87, roughness: 0.15 }),
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(POND.width / 2 + 0.6, POND.height / 2 + 0.6, 1);
  pondWater.position.set(POND_CENTER.x, -0.18, POND_CENTER.y);
  pondWater.receiveShadow = true;
  group.add(pondWater);
  addWaterWaves(pondWater.material as THREE.Material);
  objects.pondWater = pondWater;
}

// --- Buildings ---------------------------------------------------------------------

const BUILDING_STYLE: Record<BuildingVariant, { wall: number; roof: number; trim: number }> = {
  wood: { wall: 0xd2b48a, roof: 0x4a78c2, trim: 0x7a5030 },
  red: { wall: 0xb5533f, roof: 0xc0473a, trim: 0x6e3a26 },
  stone: { wall: 0xa9a9a2, roof: 0x4a78c2, trim: 0x6f6d68 },
  tree: { wall: 0x9a6a3c, roof: 0x4f8a3a, trim: 0x5b3a22 },
  windmill: { wall: 0xe9e1cf, roof: 0x8a4a32, trim: 0x5b3a22 },
  lighthouse: { wall: 0xf4efe2, roof: 0xc0392b, trim: 0x3a3a3a },
  mine: { wall: 0x5d5f5e, roof: 0x4a4c4b, trim: 0x6b4226 },
  dungeon: { wall: 0x4a4852, roof: 0x3a3842, trim: 0x2a2830 },
  shop: { wall: 0xf0e0b8, roof: 0x7a3ab8, trim: 0xd9a520 },
};

// --- Shade -----------------------------------------------------------------------------

/** Roofs and awnings that block the sun (trees are checked separately, since they can be chopped). */
const shadeRects: Array<{ x0: number; z0: number; x1: number; z1: number }> = [];

function addShade(x0: number, z0: number, x1: number, z1: number) {
  shadeRects.push({ x0, z0, x1, z1 });
}

/** True if something overhead keeps the sun off this spot: leaves, a roof or an awning. */
export function isShaded(x: number, z: number, trees: TreeResource[]): boolean {
  for (const r of shadeRects) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true;
  for (const t of trees) {
    if (t.kind === "bush") continue;
    const half = 0.85 * t.size;
    if (Math.abs(x - t.x) < half && Math.abs(z - t.z) < half) return true;
  }
  return false;
}

// --- Two-story houses ------------------------------------------------------------------

/** Height of the second floor and the balconies. */
export const UPPER_Y = 3.0;

interface HousePlatform {
  deck: { x0: number; x1: number; z0: number; z1: number };
  /** Stairs up the east side: ground at z0, the balcony at z1. */
  ramp: { x0: number; x1: number; z0: number; z1: number };
}
const housePlatforms: HousePlatform[] = [];

/** The front balcony of a two-story house and the stairs up to it (not grouped with the house, so it hides on its own). */
function buildHouseBalcony(batch: Batcher, collision: Collision, spot: BuildingSpot) {
  const style = BUILDING_STYLE[spot.variant];
  const wood = 0x8a5a32;
  const dark = 0x5e3b22;
  const front = spot.y + BUILDING_DEPTH - 0.02;
  const deck = { x0: spot.x + 0.35, x1: spot.x + 10.3, z0: front, z1: front + 1.4 };
  const ramp = { x0: spot.x + 9.0, x1: spot.x + 10.3, z0: spot.y + 0.8, z1: front };
  housePlatforms.push({ deck, ramp });

  // Deck, planks and two posts at the front corners
  const dw = deck.x1 - deck.x0;
  const dcx = (deck.x0 + deck.x1) / 2;
  const dcz = (deck.z0 + deck.z1) / 2;
  batch.box(dw, 0.2, deck.z1 - deck.z0, wood, dcx, UPPER_Y - 0.2, dcz);
  for (let i = 0; i < Math.floor(dw / 0.9); i++) batch.box(0.84, 0.04, 1.36, i % 2 ? 0xa86f42 : 0x98633b, deck.x0 + 0.45 + i * 0.9, UPPER_Y, dcz, { cast: false });
  for (const px of [deck.x0 + 0.15, deck.x1 - 0.15]) {
    batch.box(0.26, UPPER_Y - 0.2, 0.26, dark, px, 0, deck.z1 - 0.15);
    collision.add(px, deck.z1 - 0.15, 0.3, 0.3);
  }
  // Railing along the front and the west end
  const railTop = UPPER_Y + 0.8;
  for (let rx = deck.x0 + 0.05; rx <= deck.x1 - 0.05; rx += 0.55) batch.box(0.09, 0.8, 0.09, dark, rx, UPPER_Y, deck.z1 - 0.05);
  batch.box(dw, 0.1, 0.14, style.trim, dcx, railTop, deck.z1 - 0.05);
  for (let rz = deck.z0 + 0.3; rz < deck.z1; rz += 0.5) batch.box(0.09, 0.8, 0.09, dark, deck.x0 + 0.05, UPPER_Y, rz);
  batch.box(0.14, 0.1, 1.4, style.trim, deck.x0 + 0.05, railTop, dcz);
  for (let rz = deck.z0 + 0.3; rz < deck.z1; rz += 0.5) batch.box(0.09, 0.8, 0.09, dark, deck.x1 - 0.05, UPPER_Y, rz);
  batch.box(0.14, 0.1, 1.4, style.trim, deck.x1 - 0.05, railTop, dcz);

  // Stairs climbing toward the front along the east wall, with a rail on the outside
  const steps = 9;
  const len = ramp.z1 - ramp.z0;
  const sx = (ramp.x0 + ramp.x1) / 2;
  for (let i = 0; i < steps; i++) {
    const hgt = (UPPER_Y * (i + 1)) / steps;
    batch.box(ramp.x1 - ramp.x0, hgt, len / steps + 0.01, i % 2 ? 0x98633b : 0xa86f42, sx, 0, ramp.z0 + ((i + 0.5) * len) / steps);
    if (i >= 2) batch.box(0.09, 0.8, 0.09, dark, ramp.x1 - 0.05, hgt, ramp.z0 + ((i + 0.5) * len) / steps);
  }
  // Villagers and monsters walk around the stairs, not into them.
  collision.add(sx, ramp.z0 + len / 2, ramp.x1 - ramp.x0, len).othersOnly = true;
}

function buildHouse(
  group: THREE.Group,
  batch: Batcher,
  collision: Collision,
  spot: BuildingSpot,
  buildingId: number,
  windowMaterial: THREE.MeshStandardMaterial,
  lights: LightSource[],
): Door {
  const style = BUILDING_STYLE[spot.variant];
  const x0 = spot.x + 0.15;
  const x1 = spot.x + BUILDING_WIDTH - 0.15;
  const z0 = spot.y + 0.6;
  const z1 = spot.y + BUILDING_DEPTH - 0.02;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const twoStory = isTwoStory(spot);
  const h = twoStory ? 5.7 : 3.1;
  // The roof hangs out past the walls (and the balcony and stairs of a two-story house).
  addShade(x0 - 0.4, z0 - 0.5, x1 + (twoStory ? 1.6 : 0.4), z1 + (twoStory ? 1.5 : 0.5));

  batch.box(w, h, d, style.wall, cx, 0, cz);
  for (const [sx, sz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) batch.box(0.35, h, 0.35, style.trim, sx, 0, sz);
  batch.box(w + 0.1, 0.25, d + 0.1, style.trim, cx, h - 0.25, cz);
  if (spot.variant === "stone") {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
      batch.box(0.6, 0.18, 0.04, 0x8f8f88, x0 + 0.8 + i * 1.4 + (row % 2) * 0.7, 0.4 + row * 0.9, z1 + 0.01);
    }
  }

  // Gabled roof running east-west.
  const roofMat = mat(style.roof);
  const slope = new THREE.BoxGeometry(w + 0.8, 0.3, d / 2 + 0.75);
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(cx, h + 0.95, cz + s * (d / 4 + 0.2)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(s * 0.62, 0, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    batch.add(slope, roofMat, m, cx, cz);
  }
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 1.6)]);
  const gable = new THREE.ExtrudeGeometry(tri, { depth: w - 0.02, bevelEnabled: false });
  const gm = new THREE.Matrix4().compose(
    new THREE.Vector3(x0 + 0.01, h, cz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)),
    new THREE.Vector3(1, 1, 1),
  );
  batch.add(gable, mat(style.wall), gm, cx, cz);
  batch.box(w + 0.9, 0.26, 0.4, style.trim, cx, h + 1.65, cz);
  batch.box(0.7, 1.5, 0.7, 0x8c8a86, x1 - 1.6, h + 0.7, cz - 0.6);
  // A lightning rod on the roof ridge, so storms can't hurt the house.
  batch.box(0.06, 1.3, 0.06, 0x4a4a52, x0 + 0.9, h + 1.85, cz);
  batch.box(0.14, 0.14, 0.14, 0xc8a040, x0 + 0.9, h + 3.13, cz);

  const doorX = spot.x + BUILDING_DOOR_COL + 0.5;
  if (twoStory) {
    // A band between the floors, upstairs windows and the balcony door.
    batch.box(w + 0.12, 0.2, d + 0.12, style.trim, cx, UPPER_Y - 0.1, cz);
    for (const wx of [x0 + 1.6, x1 - 1.6]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(wx, UPPER_Y + 1.35, z1 + 0.03), new THREE.Quaternion(), new THREE.Vector3(1.1, 1, 0.08));
      batch.add(new THREE.BoxGeometry(1, 1, 1), windowMaterial, m, wx, z1, false);
      batch.box(1.3, 0.14, 0.22, style.trim, wx, UPPER_Y + 0.78, z1 + 0.1);
      batch.box(0.1, 1, 0.1, style.trim, wx, UPPER_Y + 0.85, z1 + 0.07);
    }
    batch.box(1.2, 1.9, 0.08, 0x6b4226, doorX, UPPER_Y, z1 + 0.04);
    batch.box(1.4, 0.18, 0.18, style.trim, doorX, UPPER_Y + 1.9, z1 + 0.08);
    batch.box(0.1, 0.1, 0.08, 0xe6c35c, doorX + 0.35, UPPER_Y + 0.9, z1 + 0.1);
  }

  // Door, doorway and lamp
  batch.box(1.5, 2.0, 0.08, 0x1a1412, doorX, 0, z1 + 0.02, { cast: false });
  batch.box(1.8, 0.2, 0.2, style.trim, doorX, 2.0, z1 + 0.08);
  const door = boxMesh(1.3, 1.9, 0.12, 0x6b4226, doorX, 0, z1 + 0.08);
  door.add(boxMesh(0.12 / 1.3, 0.12 / 1.9, 1.2, 0xe6c35c, 0.3, 0.05, 0.4));
  group.add(door);
  batch.box(0.25, 0.3, 0.25, 0xffd27a, doorX + 1.05, 2.1, z1 + 0.15, { emissive: 0xff9a30, emissiveIntensity: 0.6, cast: false });
  lights.push({ x: doorX + 1.05, y: 2.3, z: z1 + 0.6, color: 0xffb060, intensity: 5, range: 6 });

  if (spot.variant === "shop") {
    // The Grand Bazaar: a big sign, striped awnings over the windows, and crates of goods out front
    const sign = textSign(SHOP_BUILDINGS[spot.id]?.sign ?? "GRAND BAZAAR", 5.6, 0.9, "#3a1a6a", "#ffe08a");
    sign.position.set(cx, h + 0.55, z1 + 0.75);
    sign.rotation.x = -0.35;
    group.add(sign);
    for (const wx of [x0 + 1.6, x1 - 1.6]) {
      for (let i = 0; i < 4; i++) batch.box(0.42, 0.1, 0.9, i % 2 ? 0xffd84a : 0x7a3ab8, wx - 0.63 + i * 0.42, 2.45, z1 + 0.4, { rotX: 0.35 });
    }
    const goods = [0xc94435, 0xe7bd4c, 0x7fd8f0, 0x9aa3ab, 0x72954c, 0xf2c230];
    for (const [i, bx] of [x0 + 0.6, x1 - 0.6].entries()) {
      batch.box(0.8, 0.6, 0.7, 0x8a5a32, bx, 0, z1 + 0.6);
      for (let k = 0; k < 3; k++) batch.box(0.22, 0.22, 0.22, goods[(i * 3 + k) % goods.length], bx - 0.22 + k * 0.22, 0.6, z1 + 0.6);
    }
  }

  // Windows (they glow at night through the shared material)
  for (const wx of [x0 + 1.6, x1 - 1.6]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(wx, 1.75, z1 + 0.03), new THREE.Quaternion(), new THREE.Vector3(1.1, 1, 0.08));
    batch.add(new THREE.BoxGeometry(1, 1, 1), windowMaterial, m, wx, z1, false);
    batch.box(1.3, 0.14, 0.22, style.trim, wx, 1.17, z1 + 0.1);
    batch.box(0.1, 1, 0.1, style.trim, wx, 1.25, z1 + 0.07);
  }

  // Cozy touches: shutters and flower boxes on the windows, a stone doorstep, a potted plant by the door.
  let hash = 0;
  for (const c of spot.id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const shutter = [0x2f6a9a, 0x3a8a4a, 0xb8453a, 0x6a4a9a, 0x2a8a8a, 0xd08a2a][hash % 6];
  const flowers = [0xff5a7a, 0xffd23a, 0xffffff, 0xb05aff, 0xff8a3a, 0x5ab0ff];
  const winRows = twoStory ? [0, UPPER_Y] : [0];
  for (const up of winRows) {
    for (const wx of [x0 + 1.6, x1 - 1.6]) {
      for (const s of [-1, 1]) batch.box(0.34, 1.05, 0.06, shutter, wx + s * 0.78, 1.22 + up, z1 + 0.06);
      batch.box(1.2, 0.24, 0.3, 0x7a5030, wx, 0.88 + up, z1 + 0.27);
      batch.box(1.1, 0.04, 0.24, 0x4a3020, wx, 1.12 + up, z1 + 0.27, { cast: false });
      for (let i = 0; i < 5; i++) {
        const fx = wx - 0.44 + i * 0.22;
        batch.box(0.05, 0.14, 0.05, 0x3a8a3a, fx, 1.12 + up, z1 + 0.3, { cast: false });
        batch.box(0.15, 0.12, 0.15, flowers[(hash + i * 2 + (wx > cx ? 1 : 0)) % flowers.length], fx, 1.24 + up, z1 + 0.3, { cast: false });
      }
    }
  }
  batch.box(1.9, 0.08, 0.7, 0x9a968c, doorX, 0, z1 + 0.38, { cast: false });
  batch.box(1.2, 0.02, 0.45, 0xb8453a, doorX, 0.08, z1 + 0.36, { cast: false });
  if (spot.variant !== "shop") {
    const potX = doorX - 1.2;
    batch.box(0.4, 0.38, 0.4, 0xb8643a, potX, 0, z1 + 0.35);
    batch.box(0.44, 0.08, 0.44, 0xc8744a, potX, 0.34, z1 + 0.35);
    batch.box(0.28, 0.55, 0.28, 0x3a9a4a, potX, 0.42, z1 + 0.35);
    batch.box(0.44, 0.3, 0.44, 0x4ab85a, potX, 0.7, z1 + 0.35);
    batch.box(0.12, 0.12, 0.12, flowers[hash % flowers.length], potX + 0.12, 1.0, z1 + 0.42, { cast: false });
  }
  // A cozy wreath of leaves on the door's wall over the doorway, and a little house number.
  batch.box(0.5, 0.36, 0.05, 0xf0e6c8, doorX, 2.25, z1 + 0.12, { cast: false });
  batch.box(0.1, 0.2, 0.06, 0x3a3020, doorX - 0.08, 2.33, z1 + 0.13, { cast: false });
  batch.box(0.1, 0.2, 0.06, 0x3a3020, doorX + 0.08, 2.33, z1 + 0.13, { cast: false });

  // Collision: the house minus the doorway in its front row.
  const frontZ = spot.y + BUILDING_DEPTH - 1;
  collision.add(spot.x + BUILDING_WIDTH / 2, (spot.y + 0.4 + frontZ) / 2, BUILDING_WIDTH - 0.1, frontZ - spot.y - 0.4);
  const gapL = spot.x + BUILDING_DOOR_COL - 0.5;
  const gapR = spot.x + BUILDING_DOOR_COL + 1.5;
  collision.add((spot.x + gapL) / 2, frontZ + 0.5, gapL - spot.x, 1);
  collision.add((gapR + spot.x + BUILDING_WIDTH) / 2, frontZ + 0.5, spot.x + BUILDING_WIDTH - gapR, 1);
  const doorSolid = collision.add(doorX, frontZ + 0.5, 2, 1);

  const bottom = spot.y + BUILDING_DEPTH;
  return {
    spot,
    buildingId,
    x: doorX,
    z: frontZ + 0.5,
    open: false,
    mesh: door,
    solid: doorSolid,
    zone: { minX: doorX - 0.85, maxX: doorX + 0.85, minZ: bottom - 0.4, maxZ: bottom + 0.3 },
    returnX: doorX,
    returnZ: bottom + 0.75,
  };
}

/** The Endless Cave's entrance: like a dungeon gate, built once the game knows where it fits. */
export function buildEndlessCave(group: THREE.Group, collision: Collision, lights: LightSource[], x: number, z: number, buildingId: number): Door {
  const batch = new Batcher();
  batch.beginGroup(group);
  const door = buildDungeonEntrance(group, batch, collision, new Rng("endless-cave"), lights, { ...DUNGEONS[0], id: "endless", name: "ENDLESS CAVE ∞", x, y: z, level: 0 }, buildingId);
  batch.endGroup();
  batch.build(group);
  return door;
}

/** A stone cottage the player built: same as the village houses, built while the game runs. */
export function buildPlayerHouse(group: THREE.Group, collision: Collision, spot: BuildingSpot, buildingId: number, windowMaterial: THREE.MeshStandardMaterial, lights: LightSource[]): Door {
  const batch = new Batcher();
  batch.beginGroup(group);
  const door = buildHouse(group, batch, collision, spot, buildingId, windowMaterial, lights);
  batch.endGroup();
  if (isTwoStory(spot)) buildHouseBalcony(batch, collision, spot);
  batch.build(group);
  return door;
}

// --- Village props -------------------------------------------------------------------

function buildPondRim(batch: Batcher, collision: Collision, rng: Rng) {
  const rx = POND.width / 2 + 0.75;
  const rz = POND.height / 2 + 0.7;
  for (let a = 0; a < Math.PI * 2; a += 0.22) {
    const s = 0.45 + rng.frac() * 0.25;
    batch.box(s, 0.25 + rng.frac() * 0.2, s, rng.pick([0x8c8a86, 0x9d9b96, 0x7b7975]), POND_CENTER.x + Math.cos(a) * rx, 0, POND_CENTER.y + Math.sin(a) * rz);
  }
  batch.box(0.5, 0.04, 0.5, 0x3f9a45, POND_CENTER.x + 1.4, -0.16, POND_CENTER.y + 0.6, { cast: false });
  batch.box(0.4, 0.04, 0.4, 0x3f9a45, POND_CENTER.x - 0.9, -0.16, POND_CENTER.y + 1.2, { cast: false });
  collision.add(POND_CENTER.x, POND_CENTER.y, POND.width - 0.5, POND.height - 0.5);
}

function buildCraftingTable(batch: Batcher, collision: Collision) {
  const { x, y: z } = CRAFTING_TABLE;
  batch.box(2.0, 0.15, 1.0, 0xb17a45, x, 0.85, z);
  for (const [a, b] of [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]]) batch.box(0.16, 0.85, 0.16, 0x684329, x + a, 0, z + b);
  batch.box(0.35, 0.25, 0.25, 0x9aa3a6, x - 0.4, 1.0, z - 0.1);
  batch.box(0.8, 0.1, 0.1, 0x6b4226, x + 0.3, 1.0, z + 0.15);
  batch.box(0.1, 0.1, 0.6, 0x6b4226, x + 0.6, 1.0, z - 0.1);
  collision.add(x, z + 0.25, 1.75, 1.1);
}

export function bonfirePosition(index: number) {
  return { x: CRAFTING_TABLE.x + 2 + index * 1.5, z: CRAFTING_TABLE.y + 1 };
}

/** A campfire with flickering flames; returns the flame meshes to animate. */
export function buildBonfire(group: THREE.Group, x: number, z: number): THREE.Mesh[] {
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) group.add(boxMesh(0.22, 0.16, 0.22, 0x8c8a86, x + Math.cos(a) * 0.45, 0, z + Math.sin(a) * 0.45));
  for (const r of [0.6, -0.6]) {
    const log = boxMesh(0.9, 0.14, 0.16, 0x6b4226, x, 0.02, z);
    log.rotation.y = r;
    group.add(log);
  }
  const flames: THREE.Mesh[] = [];
  for (const [h, r, c, y] of [[0.85, 0.3, 0xd8452f, 0.1], [0.62, 0.21, 0xf08b37, 0.12], [0.36, 0.12, 0xffdf75, 0.14]] as const) {
    const geometry = new THREE.ConeGeometry(r, h, 6);
    geometry.translate(0, h / 2, 0);
    const flame = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, flatShading: true }));
    flame.position.set(x, y, z);
    flame.userData.phase = Math.random() * 10;
    group.add(flame);
    flames.push(flame);
  }
  return flames;
}

function buildMarket(group: THREE.Group, batch: Batcher, collision: Collision) {
  const x = MARKET.x + 2.5;
  const z = MARKET.y + 2.3;
  batch.box(4.2, 1.0, 0.9, 0x684329, x, 0, z);
  batch.box(4.3, 0.12, 1.0, 0xb17a45, x, 1.0, z);
  for (const px of [-2, 2]) batch.box(0.18, 2.4, 0.18, 0x51341f, x + px, 0, z - 0.45);
  for (let i = 0; i < 6; i++) {
    batch.box(0.72, 0.14, 1.8, i % 2 ? 0xf0d49a : 0xb64c3c, x - 1.8 + i * 0.72, 2.55, z - 0.05, { rotX: 0.28 });
  }
  const produce: Array<[number, number]> = [[0xc94435, -1.5], [0xe7bd4c, -0.75], [0x72954c, 0], [0xc94435, 0.75], [0xe7bd4c, 1.5]];
  for (const [color, dx] of produce) {
    batch.box(0.55, 0.15, 0.45, 0x49301f, x + dx, 1.12, z);
    for (let k = 0; k < 3; k++) batch.box(0.18, 0.18, 0.18, color, x + dx + (k - 1) * 0.15, 1.27, z + (k % 2) * 0.12 - 0.05);
  }
  const sign = textSign("MARKET", 2.4, 0.5, "#51341f", "#fff2b3");
  sign.position.set(x, 3.25, z - 0.4);
  sign.rotation.x = -0.25;
  group.add(sign);
  collision.add(x, z, 4.1, 0.9);
  addShade(x - 2.2, z - 1.0, x + 2.2, z + 0.9);
}

/** One island decoration (see PROPS in the layout). */
function buildProp(batch: Batcher, collision: Collision, lights: LightSource[], pr: Prop, rng: Rng) {
  const { x, y: z } = pr;
  const solid = (w: number, d: number) => collision.add(x, z, w, d);
  switch (pr.kind) {
    case "snowman":
      batch.box(1.0, 0.8, 1.0, 0xf4f8fc, x, 0, z);
      batch.box(0.75, 0.6, 0.75, 0xf4f8fc, x, 0.8, z);
      batch.box(0.55, 0.5, 0.55, 0xf4f8fc, x, 1.4, z);
      batch.box(0.1, 0.1, 0.3, 0xf28a1a, x, 1.6, z + 0.38);
      for (const s of [-1, 1]) batch.box(0.08, 0.08, 0.04, 0x1a1a1a, x + s * 0.13, 1.72, z + 0.28);
      batch.box(0.5, 0.35, 0.5, 0x1a1a1a, x, 1.9, z);
      batch.box(0.8, 0.12, 0.16, 0xd9342b, x, 1.38, z + 0.3);
      solid(0.9, 0.9);
      break;
    case "iceCrystal": {
      const h = rng.float(0.8, 1.8);
      batch.box(0.35, h, 0.35, 0xbfe8f8, x, 0, z, { rotY: rng.float(0, 1.5), emissive: 0x3a7a9a, emissiveIntensity: 0.4 });
      batch.box(0.25, h * 0.6, 0.25, 0xe0f6ff, x + 0.3, 0, z + 0.1, { rotZ: -0.3, emissive: 0x3a7a9a, emissiveIntensity: 0.4 });
      solid(0.6, 0.6);
      break;
    }
    case "whaleBones":
      // A giant ribcage arching over the sand, with the skull at one end
      for (let i = 0; i < 6; i++) {
        const bx = x - 2.5 + i;
        for (const s of [-1, 1]) {
          batch.box(0.25, 2.2 - Math.abs(i - 2.5) * 0.25, 0.25, 0xece6d4, bx, 0, z + s * 1.1, { rotX: s * 0.35 });
        }
      }
      batch.box(6.5, 0.3, 0.3, 0xe2dcc8, x, 0.1, z);
      batch.box(1.6, 1.0, 1.4, 0xece6d4, x + 3.6, 0, z);
      solid(1.6, 1.4);
      break;
    case "anchor":
      batch.box(0.2, 1.6, 0.2, 0x4a4c52, x, 0, z, { rotZ: 0.4 });
      batch.box(1.0, 0.2, 0.2, 0x4a4c52, x - 0.3, 0.1, z, { rotZ: 0.4 });
      batch.box(0.5, 0.15, 0.15, 0x4a4c52, x + 0.25, 1.35, z, { rotZ: 0.4 });
      solid(0.7, 0.5);
      break;
    case "sundial":
      batch.box(2.6, 0.3, 2.6, 0xd9c69a, x, 0, z);
      batch.box(2.2, 0.05, 2.2, 0xf2e2b0, x, 0.3, z);
      batch.box(0.12, 1.2, 1.0, 0xd9a520, x, 0.3, z, { rotX: -0.6 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        batch.box(0.1, 0.06, 0.25, 0x7a5030, x + Math.cos(a) * 0.95, 0.32, z + Math.sin(a) * 0.95, { rotY: -a });
      }
      solid(2.6, 2.6);
      break;
    case "sunflower": {
      const h = rng.float(1.2, 1.8);
      batch.box(0.1, h, 0.1, 0x4f9a3f, x, 0, z);
      batch.box(0.6, 0.6, 0.1, 0xffd23a, x, h, z + 0.05);
      batch.box(0.25, 0.25, 0.12, 0x6b4226, x, h + 0.17, z + 0.08);
      batch.box(0.35, 0.1, 0.2, 0x4f9a3f, x + 0.15, h * 0.45, z);
      break;
    }
    case "palm": {
      for (let i = 0; i < 6; i++) batch.box(0.32, 0.6, 0.32, i % 2 ? 0x9a6a3c : 0x8a5a32, x + i * 0.06, i * 0.58, z);
      const top = 3.5;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        batch.box(0.4, 0.1, 1.6, 0x3fa84a, x + 0.3 + Math.cos(a) * 0.7, top - 0.15, z + Math.sin(a) * 0.7, { rotY: -a + Math.PI / 2, rotX: 0.35 });
      }
      for (const [cx, cz] of [[0.15, 0.15], [0.45, 0.05], [0.3, -0.15]]) batch.box(0.22, 0.22, 0.22, 0x6b4226, x + cx, top - 0.5, z + cz);
      solid(0.5, 0.5);
      break;
    }
    case "bigMushroom": {
      const h = rng.float(1.6, 2.6);
      const cap = rng.pick([0xd9342b, 0xb86ad8, 0xe8702a]);
      batch.box(0.5, h, 0.5, 0xf2eee0, x, 0, z);
      batch.box(2.0, 0.6, 2.0, cap, x, h, z);
      batch.box(1.4, 0.3, 1.4, cap, x, h + 0.6, z);
      for (const [dx, dz] of [[-0.6, 0.4], [0.5, -0.5], [0.3, 0.7], [-0.4, -0.6]]) batch.box(0.25, 0.1, 0.25, 0xffffff, x + dx, h + 0.6, z + dz);
      solid(0.7, 0.7);
      break;
    }
    case "toadstool": {
      const cap = rng.pick([0xd9342b, 0xb86ad8, 0x6ad8c8]);
      batch.box(0.14, 0.3, 0.14, 0xf2eee0, x, 0, z);
      batch.box(0.4, 0.14, 0.4, cap, x, 0.3, z, cap === 0x6ad8c8 ? { emissive: 0x2a8a7a, emissiveIntensity: 0.8 } : {});
      break;
    }
    case "coral": {
      const c = rng.pick([0xf26a8a, 0xf2a03a, 0xb86ad8, 0x6ad8c8]);
      for (let i = 0; i < 4; i++) batch.box(0.16, rng.float(0.5, 1.1), 0.16, c, x + rng.float(-0.35, 0.35), 0, z + rng.float(-0.35, 0.35), { rotZ: rng.float(-0.4, 0.4) });
      batch.box(0.3, 0.08, 0.25, 0xf4ece0, x + 0.6, 0, z + 0.3);
      break;
    }
    case "umbrella": {
      const c = rng.pick([0xd9342b, 0x3a7ad9, 0xffd23a]);
      batch.box(0.1, 2.0, 0.1, 0xf4f4f4, x, 0, z, { rotZ: 0.1 });
      for (let i = 0; i < 4; i++) batch.box(0.6, 0.1, 2.0, i % 2 ? c : 0xf4f4f4, x - 0.9 + i * 0.6, 2.0, z, { rotZ: (i < 2 ? 1 : -1) * 0.2 });
      batch.box(1.0, 0.05, 1.8, 0xf2d27a, x + 0.6, 0, z + 1.0, { cast: false });
      solid(0.3, 0.3);
      break;
    }
    case "lampPost":
      batch.box(0.16, 2.4, 0.16, 0x2a2a30, x, 0, z);
      batch.box(0.4, 0.1, 0.4, 0x2a2a30, x, 0, z);
      batch.box(0.4, 0.45, 0.4, 0xffd27a, x, 2.4, z, { emissive: 0xffa040, emissiveIntensity: 1.6, cast: false });
      batch.box(0.5, 0.1, 0.5, 0x2a2a30, x, 2.85, z);
      lights.push({ x, y: 2.6, z, color: 0xffc070, intensity: 5, range: 7 });
      solid(0.3, 0.3);
      break;
    case "paperLantern": {
      const c = rng.pick([0xd9342b, 0xf2a03a, 0xffd23a]);
      for (const s of [-1, 1]) batch.box(0.12, 2.0, 0.12, 0x6b4226, x + s * 1.0, 0, z);
      batch.box(2.1, 0.08, 0.08, 0x3a2a1a, x, 1.95, z);
      for (const dx of [-0.55, 0, 0.55]) batch.box(0.32, 0.42, 0.32, c, x + dx, 1.4, z, { emissive: 0xff7a30, emissiveIntensity: 1.2, cast: false });
      solid(2.1, 0.3);
      break;
    }
    case "cairn": {
      let h = 0;
      const n = rng.between(3, 6);
      for (let i = 0; i < n; i++) {
        const w = 0.8 - i * 0.1;
        const t = rng.float(0.2, 0.3);
        batch.box(w, t, w * 0.85, rng.pick([0x8c8a86, 0x9d9b96, 0x7d7b76]), x + rng.float(-0.05, 0.05), h, z, { rotY: rng.float(0, 1) });
        h += t;
      }
      solid(0.7, 0.7);
      break;
    }
    case "rockPile":
      for (let i = 0; i < 4; i++) batch.box(rng.float(0.3, 0.6), rng.float(0.2, 0.45), rng.float(0.3, 0.6), rng.pick([0x8c8a86, 0x6f6d68, 0x9d9b96]), x + rng.float(-0.45, 0.45), 0, z + rng.float(-0.45, 0.45), { rotY: rng.float(0, 1.5) });
      break;
    case "dragonStatue":
      // A stone dragon curled on a plinth, with glowing eyes
      batch.box(3.2, 0.6, 2.4, 0x6f6d68, x, 0, z);
      batch.box(2.2, 1.0, 1.2, 0x55535c, x, 0.6, z);
      batch.box(0.7, 1.4, 0.6, 0x55535c, x + 1.0, 1.4, z);
      batch.box(1.0, 0.6, 0.7, 0x4a4852, x + 1.35, 2.6, z);
      for (const s of [-1, 1]) {
        batch.box(0.12, 0.12, 0.06, 0xff5a2a, x + 1.7, 2.85, z + s * 0.2, { emissive: 0xff3a10, emissiveIntensity: 2 });
        batch.box(0.12, 0.4, 0.12, 0xece6d4, x + 1.15, 3.2, z + s * 0.25, { rotZ: -0.4 });
        batch.box(1.4, 0.1, 0.9, 0x4a4852, x - 0.2, 1.7, z + s * 0.85, { rotX: s * 0.5 });
      }
      batch.box(1.6, 0.35, 0.35, 0x55535c, x - 1.6, 0.6, z + 0.3, { rotY: 0.5 });
      lights.push({ x: x + 1.8, y: 2.9, z, color: 0xff6a3a, intensity: 3, range: 5 });
      solid(3.2, 2.4);
      break;
    case "lavaRock":
      batch.box(rng.float(0.5, 0.8), rng.float(0.3, 0.6), rng.float(0.5, 0.8), 0x2a2628, x, 0, z, { rotY: rng.float(0, 1.5) });
      batch.box(0.2, 0.05, 0.4, 0xff6a1a, x, rng.float(0.3, 0.35), z, { emissive: 0xff4a10, emissiveIntensity: 1.6, cast: false });
      solid(0.6, 0.6);
      break;
    case "well":
      for (const [dx, dz] of [[-0.8, 0], [0.8, 0], [0, -0.8], [0, 0.8]]) batch.box(dx ? 0.3 : 1.9, 0.8, dz ? 0.3 : 1.9, 0x9d9b94, x + dx, 0, z + dz);
      batch.box(1.3, 0.05, 1.3, 0x2a5a7a, x, 0.5, z, { cast: false });
      for (const s of [-1, 1]) batch.box(0.15, 1.6, 0.15, 0x6b4226, x + s * 0.8, 0.8, z);
      batch.box(2.2, 0.15, 1.4, 0xc0473a, x, 2.4, z);
      batch.box(0.35, 0.3, 0.35, 0x8a5a32, x, 1.6, z);
      solid(1.9, 1.9);
      break;
    case "flowerBed": {
      batch.box(1.6, 0.2, 0.9, 0x6b4a2e, x, 0, z);
      for (let i = 0; i < 6; i++) batch.box(0.16, 0.16, 0.16, rng.pick([0xff7aa8, 0xffe08a, 0xb07aff, 0xffffff, 0xd9342b]), x - 0.6 + (i % 3) * 0.6, 0.3, z - 0.2 + Math.floor(i / 3) * 0.4);
      break;
    }
    case "bench":
      batch.box(1.6, 0.1, 0.5, 0x9a6a3c, x, 0.45, z);
      batch.box(1.6, 0.4, 0.08, 0x9a6a3c, x, 0.55, z - 0.22);
      for (const s of [-1, 1]) batch.box(0.1, 0.45, 0.4, 0x5b3a22, x + s * 0.7, 0, z);
      solid(1.6, 0.5);
      break;
    case "haystack":
      batch.box(1.2, 0.8, 1.2, 0xe6c36a, x, 0, z);
      batch.box(0.9, 0.4, 0.9, 0xd9b25a, x, 0.8, z);
      solid(1.2, 1.2);
      break;
  }
}

/** A stall behind each island shopkeeper, with a striped roof and the shop's name on top. The Grand Bazaar's is extra big. */
function buildShopStall(group: THREE.Group, batch: Batcher, collision: Collision, st: (typeof SHOP_STALLS)[number]) {
  {
    const k = st.big ? 1.5 : 1;
    const x = st.x;
    const z = st.y;
    const w = 4.2 * k;
    batch.box(w, 1.0, 0.9, 0x684329, x, 0, z);
    batch.box(w + 0.1, 0.12, 1.0, 0xb17a45, x, 1.0, z);
    for (const px of [-w / 2, w / 2]) batch.box(0.18, 2.4 * k, 0.18, 0x51341f, x + px, 0, z - 0.45);
    const stripes = st.big ? 9 : 6;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const color = st.big ? (i % 2 ? 0xffd84a : 0x7a3ab8) : i % 2 ? 0xf0d49a : 0x3a7ad9;
      batch.box(sw, 0.14, 1.8, color, x - w / 2 + sw / 2 + i * sw, 2.55 * k, z - 0.05, { rotX: 0.28 });
    }
    // Goods on the counter
    const colors = [0xc94435, 0xe7bd4c, 0x72954c, 0x9aa3ab, 0x7fd8f0, 0xf2c230];
    const n = st.big ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const dx = (i - (n - 1) / 2) * (w / (n + 0.5));
      batch.box(0.5, 0.15, 0.45, 0x49301f, x + dx, 1.12, z);
      batch.box(0.3, 0.3, 0.3, colors[i % colors.length], x + dx, 1.27, z);
    }
    const sign = textSign(st.name, st.big ? 4.4 : 2.4, st.big ? 0.8 : 0.5, st.big ? "#3a1a6a" : "#51341f", "#ffe08a");
    sign.position.set(x, 2.55 * k + 0.75 * k, z - 0.4);
    sign.rotation.x = -0.25;
    group.add(sign);
    collision.add(x, z, w, 0.9);
  }
}

// --- South district -------------------------------------------------------------------

function fence(batch: Batcher, collision: Collision, rect: TileRect, gateX?: number) {
  const left = rect.x;
  const right = rect.x + rect.width;
  const top = rect.y;
  const bottom = rect.y + rect.height;
  const gateL = gateX ?? Infinity;
  const gateR = gateL + 2;
  const rail = (x0: number, x1: number, z: number) => {
    batch.box(x1 - x0, 0.1, 0.08, 0xa8794c, (x0 + x1) / 2, 0.45, z);
    batch.box(x1 - x0, 0.1, 0.08, 0xa8794c, (x0 + x1) / 2, 0.8, z);
    collision.add((x0 + x1) / 2, z, x1 - x0, 0.3);
  };
  for (let x = left; x <= right; x++) {
    batch.box(0.16, 1.0, 0.16, 0x6b4226, x, 0, top);
    if (!(x > gateL && x < gateR)) batch.box(0.16, 1.0, 0.16, 0x6b4226, x, 0, bottom);
  }
  rail(left, right, top);
  if (gateX === undefined) rail(left, right, bottom);
  else {
    rail(left, gateL, bottom);
    rail(gateR, right, bottom);
  }
  for (const x of [left, right]) {
    for (let z = top + 1; z < bottom; z++) batch.box(0.16, 1.0, 0.16, 0x6b4226, x, 0, z);
    batch.box(0.08, 0.1, bottom - top, 0xa8794c, x, 0.45, (top + bottom) / 2);
    batch.box(0.08, 0.1, bottom - top, 0xa8794c, x, 0.8, (top + bottom) / 2);
    collision.add(x, (top + bottom) / 2, 0.3, bottom - top);
  }
}

function buildFields(batch: Batcher, collision: Collision, rng: Rng) {
  for (const plot of FIELD_PLOTS) {
    for (let row = 0; row < plot.height; row++) {
      for (let col = 0; col < plot.width; col++) {
        const x = plot.x + col + 0.5;
        const z = plot.y + row + 0.5;
        if (plot.crop === "wheat") {
          for (const [dx, dz] of [[-0.25, -0.2], [0.2, 0.1], [-0.05, 0.3]]) {
            const h = 0.55 + rng.frac() * 0.25;
            batch.box(0.07, h, 0.07, 0xc9a43e, x + dx, 0, z + dz);
            batch.box(0.14, 0.22, 0.14, 0xe8c95a, x + dx, h, z + dz);
          }
        } else if (plot.crop === "cabbage") {
          batch.box(0.55, 0.3, 0.55, 0x4f9a3f, x, 0, z);
          batch.box(0.35, 0.18, 0.35, 0x8fd06a, x, 0.3, z);
        } else if (rng.frac() < 0.55) {
          batch.box(0.6, 0.42, 0.6, 0xe0782a, x, 0, z);
          batch.box(0.08, 0.14, 0.08, 0x4a6b2a, x, 0.42, z);
        } else {
          batch.box(0.45, 0.1, 0.45, 0x4f9a3f, x, 0, z, { cast: false });
        }
      }
    }
  }
  for (const farm of FARMS) {
    fence(batch, collision, farm.fence, farm.gateX);
    buildScarecrow(batch, farm.scarecrow.x, farm.scarecrow.y);
  }
}

function buildScarecrow(batch: Batcher, sx: number, sz: number) {
  batch.box(0.12, 1.6, 0.12, 0x6b4226, sx, 0, sz);
  batch.box(1.4, 0.1, 0.1, 0x6b4226, sx, 1.2, sz);
  batch.box(0.5, 0.6, 0.3, 0xb0563c, sx, 0.75, sz);
  batch.box(0.38, 0.38, 0.36, 0xe6d2a0, sx, 1.35, sz);
  batch.box(0.7, 0.06, 0.7, 0xd8b44a, sx, 1.72, sz);
  batch.box(0.32, 0.25, 0.32, 0xd8b44a, sx, 1.78, sz);
  batch.box(0.15, 0.2, 0.1, 0xe8c95a, sx - 0.72, 1.05, sz);
  batch.box(0.15, 0.2, 0.1, 0xe8c95a, sx + 0.72, 1.05, sz);
}

/**
 * A walk-in door on the front (+z) of a square tower `size` wide, standing on
 * a base `baseY` high. Leaves a doorway gap in the tower's collision.
 */
function towerDoor(group: THREE.Group, batch: Batcher, collision: Collision, spot: BuildingSpot, buildingId: number, x: number, z: number, size: number, baseY: number): Door {
  const front = z + size / 2;
  batch.box(1.1, 1.6, 0.06, 0x1a1412, x, baseY, front - 0.02, { cast: false });
  batch.box(1.3, 0.16, 0.2, 0x3a3a3a, x, baseY + 1.6, front + 0.04);
  const door = boxMesh(0.9, 1.5, 0.1, 0x5b3a22, x, baseY, front + 0.03);
  door.add(boxMesh(0.12 / 0.9, 0.12 / 1.5, 1.2, 0xe6c35c, 0.3, 0.05, 0.4));
  group.add(door);
  // Solid tower, minus a one-tile doorway at the front.
  collision.add(x, z - 0.3, size, size - 0.6);
  const side = (size - 1.1) / 2;
  for (const s of [-1, 1]) collision.add(x + s * (0.55 + side / 2), front - 0.3, side, 0.6);
  const solid = collision.add(x, front - 0.3, 1.1, 0.6);
  return {
    spot,
    buildingId,
    x,
    z: front,
    open: false,
    mesh: door,
    solid,
    zone: { minX: x - 0.5, maxX: x + 0.5, minZ: front - 0.35, maxZ: front + 0.35 },
    returnX: x,
    returnZ: front + 0.8,
  };
}

function buildWindmill(group: THREE.Group, batch: Batcher, collision: Collision, lights: LightSource[], doors: Door[], buildingId: number): THREE.Object3D {
  const { x, y: z } = WINDMILL;
  batch.box(3.4, 0.4, 3.4, 0x8c8a86, x, 0, z);
  for (let i = 0; i < 6; i++) {
    const w = 2.8 - i * 0.24;
    batch.box(w, 1, w, i % 2 ? 0xe9e1cf : 0xdcd3bf, x, 0.4 + i, z);
  }
  batch.box(2.1, 0.6, 2.4, 0x8a4a32, x, 6.4, z);
  batch.box(1.3, 0.55, 1.7, 0x8a4a32, x, 7.0, z);
  batch.box(0.6, 0.6, 0.1, 0xfff0b8, x, 3.2, z + 1.05, { emissive: 0x6b5a20, cast: false });
  lights.push({ x, y: 3.5, z: z + 1.6, color: 0xffc070, intensity: 4, range: 6 });
  doors.push(towerDoor(group, batch, collision, { id: "windmill", x, y: z, variant: "windmill" }, buildingId, x, z, 2.9, 0.4));

  const hub = new THREE.Group();
  hub.position.set(x, 6.2, z + 1.35);
  hub.add(boxMesh(0.5, 0.5, 0.4, 0x5b3a22, 0, -0.25, 0));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(boxMesh(0.18, 3.8, 0.12, 0x6b4226, 0, 0, 0));
    arm.add(boxMesh(0.95, 2.9, 0.05, 0xf4efe2, 0.58, 0.8, 0));
    hub.add(arm);
  }
  group.add(hub);
  return hub;
}

function buildBarn(batch: Batcher, collision: Collision, lights: LightSource[]) {
  const x0 = BARN.x;
  const z0 = BARN.y + 0.5;
  const w = BARN.width;
  const d = BARN.height - 0.5;
  const cx = x0 + w / 2;
  const cz = z0 + d / 2;
  const z1 = z0 + d;
  addShade(x0 - 0.3, z0 - 0.7, x0 + w + 0.3, z1 + 0.7);
  batch.box(w, 3.4, d, 0xa8382c, cx, 0, cz);
  for (let px = x0 + 0.6; px < x0 + w; px += 0.6) batch.box(0.05, 3.3, 0.02, 0x93302a, px, 0, z1 + 0.005, { cast: false });
  batch.box(w + 0.1, 0.2, d + 0.1, 0xf0ece0, cx, 3.3, cz);
  for (const s of [-1, 1]) batch.box(w + 0.6, 0.3, d / 2 + 0.9, 0x5b3a2a, cx, 4.15, cz + s * (d / 4 + 0.1), { rotX: s * 0.75 });
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 2.1)]);
  batch.add(
    new THREE.ExtrudeGeometry(tri, { depth: w - 0.02, bevelEnabled: false }),
    mat(0xa8382c),
    new THREE.Matrix4().compose(new THREE.Vector3(x0 + 0.01, 3.4, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)),
    cx,
    cz,
  );
  // Big doors with white X trim
  batch.box(2.6, 2.4, 0.06, 0x7a2a22, cx, 0, z1 + 0.03);
  for (const s of [-1, 1]) {
    batch.box(0.12, 2.4, 0.08, 0xf0ece0, cx + s * 1.3, 0, z1 + 0.06);
    batch.box(1.5, 0.1, 0.06, 0xf0ece0, cx + s * 0.65, 1.15, z1 + 0.08, { rotZ: s * 1.0 });
    batch.box(1.5, 0.1, 0.06, 0xf0ece0, cx + s * 0.65, 1.15, z1 + 0.09, { rotZ: -s * 1.0 });
  }
  batch.box(2.7, 0.12, 0.08, 0xf0ece0, cx, 2.38, z1 + 0.06);
  batch.box(1.0, 0.8, 0.06, 0x3a2418, cx, 2.6, z1 + 0.03);
  for (const wx of [x0 + 1.3, x0 + w - 1.3]) {
    batch.box(0.9, 0.8, 0.06, 0xfff0b8, wx, 1.3, z1 + 0.03, { emissive: 0x6b5a20, cast: false });
    lights.push({ x: wx, y: 1.7, z: z1 + 0.8, color: 0xffc070, intensity: 3, range: 5 });
  }
  // Hay bales
  for (const [hx, hz, hy] of [[x0 + w + 0.6, z1 - 0.6, 0], [x0 + w + 1.5, z1 - 0.6, 0], [x0 + w + 1.05, z1 - 0.6, 0.6]]) {
    batch.box(0.85, 0.6, 0.9, 0xd8b44a, hx, hy, hz);
    batch.box(0.86, 0.04, 0.91, 0xb8963a, hx, hy + 0.3, hz);
  }
  collision.add(cx, cz, w, d);
  collision.add(x0 + w + 1.05, z1 - 0.6, 1.9, 0.9);
}

function buildPen(group: THREE.Group, batch: Batcher, collision: Collision, rng: Rng): Animal[] {
  fence(batch, collision, PEN);
  batch.box(1.6, 0.45, 0.6, 0x6b4226, PEN.x + PEN.width - 1.6, 0, PEN.y + 1.2);
  batch.box(1.4, 0.06, 0.45, 0x3e91a4, PEN.x + PEN.width - 1.6, 0.4, PEN.y + 1.2, { cast: false });
  const bounds = { x: PEN.x + 0.7, y: PEN.y + 0.7, width: PEN.width - 1.4, height: PEN.height - 1.4 };
  const animals: Animal[] = [];
  for (let i = 0; i < 9; i++) {
    const kind = i < 4 ? "sheep" : "chicken";
    const model = kind === "sheep" ? buildSheep() : buildChicken();
    const x = bounds.x + rng.frac() * bounds.width;
    const z = bounds.y + rng.frac() * bounds.height;
    model.root.position.set(x, 0, z);
    model.root.rotation.y = rng.frac() * Math.PI * 2;
    model.root.userData.occSkip = true; // animals wander, so they never hide
    group.add(model.root);
    animals.push({ root: model.root, head: model.head, kind, x, z, tx: x, tz: z, waitUntil: rng.frac() * 3000, speed: kind === "sheep" ? 0.9 : 1.4, bounds });
  }
  return animals;
}

function buildMine(group: THREE.Group, batch: Batcher, collision: Collision, rng: Rng, lights: LightSource[], buildingId: number, mine: (typeof MINES)[number]): Door {
  const { x: cx, y: mouthZ } = mine;
  const greys = [0x6f7473, 0x7b8180, 0x8c8a86, 0x949a99];
  // The hill rises behind (north of) the mouth, so the entrance faces the camera.
  for (let i = 0; i < 160; i++) {
    const bx = cx + rng.float(-9.5, 9.5);
    const back = rng.float(-0.3, 9.5);
    const bz = mouthZ - back;
    const fromCentre = Math.abs(bx - cx) / 9.5;
    if (back < 1.6 && Math.abs(bx - cx) < 1.5) continue;
    if (back < fromCentre * 2.5) continue;
    const peak = 4.2 - fromCentre * 3 + Math.min(2, back * 0.4);
    const s = rng.float(1.0, 2.0);
    batch.box(s, rng.float(0.6, peak), s * rng.float(0.8, 1.2), rng.pick(greys), bx, 0, bz);
  }
  // Timber-framed mouth with a dark doorway, facing south
  batch.box(1.7, 1.9, 0.4, 0x0d0a09, cx, 0, mouthZ - 0.1, { cast: false });
  batch.box(0.28, 2.2, 0.28, 0x6b4226, cx - 1.0, 0, mouthZ + 0.1);
  batch.box(0.28, 2.2, 0.28, 0x6b4226, cx + 1.0, 0, mouthZ + 0.1);
  batch.box(2.5, 0.3, 0.32, 0x6b4226, cx, 2.15, mouthZ + 0.1);
  for (const lx of [cx - 1.4, cx + 1.4]) {
    batch.box(0.2, 0.28, 0.2, 0xffd27a, lx, 1.5, mouthZ + 0.25, { emissive: 0xff9a30, cast: false });
    lights.push({ x: lx, y: 1.8, z: mouthZ + 0.8, color: 0xffb050, intensity: 6, range: 7, flicker: true });
  }
  const sign = textSign(mine.sign, mine.sign.length > 5 ? 2.6 : 1.6, 0.45, "#51341f", "#fff2b3");
  sign.position.set(cx, 2.65, mouthZ + 0.3);
  sign.rotation.x = -0.2;
  group.add(sign);
  // Rails coming out of the mouth, and an ore cart parked beside them (off the road)
  for (let z = mouthZ - 0.2; z < mouthZ + 3.6; z += 0.4) batch.box(1.0, 0.06, 0.16, 0x6b4226, cx, 0, z, { cast: false });
  for (const rx of [cx - 0.38, cx + 0.38]) batch.box(0.06, 0.07, 3.8, 0x9aa3a6, rx, 0.06, mouthZ + 1.7, { cast: false });
  const cartX = cx - 2.7;
  const cartZ = mouthZ + 0.9;
  batch.box(1.1, 0.6, 1.4, 0x5e5a56, cartX, 0.2, cartZ);
  batch.box(0.9, 0.08, 1.2, 0x2c2a28, cartX, 0.8, cartZ);
  for (let i = 0; i < 6; i++) batch.box(0.28, 0.28, 0.28, rng.pick([0x6b6f74, 0x3fb7d6, 0xe2c25a]), cartX - 0.3 + (i % 3) * 0.3, 0.82 + (i > 2 ? 0.14 : 0), cartZ - 0.3 + (i % 2) * 0.5);
  for (const [wx, wz] of [[-0.6, -0.45], [0.6, -0.45], [-0.6, 0.45], [0.6, 0.45]]) batch.box(0.1, 0.3, 0.3, 0x202020, cartX + wx, 0.05, cartZ + wz);
  collision.add(cartX, cartZ, 1.2, 1.4);
  // Crates with a pickaxe
  for (const [ox, oz, oy] of [[2.2, 0.8, 0], [3.0, 0.8, 0], [2.6, 0.8, 0.7]]) batch.box(0.7, 0.7, 0.7, 0xa8794c, cx + ox, oy, mouthZ + oz);
  batch.box(0.07, 1.0, 0.07, 0x8a5a32, cx + 1.9, 0, mouthZ + 0.3, { rotZ: 0.3 });
  batch.box(0.08, 0.1, 0.7, 0xb9c3c9, cx + 1.75, 0.95, mouthZ + 0.3, { rotZ: 0.3 });
  collision.add(cx + 2.6, mouthZ + 0.8, 1.6, 0.8);
  // The hill itself
  collision.add(cx - 5.5, mouthZ - 4.8, 8, 9.6);
  collision.add(cx + 5.5, mouthZ - 4.8, 8, 9.6);
  collision.add(cx, mouthZ - 5.6, 3.2, 9);

  // Not a real door: walking into the dark mouth takes you inside.
  return {
    spot: { id: mine.id, x: Math.floor(cx), y: Math.floor(mouthZ), variant: "mine" },
    label: mine.name,
    buildingId,
    x: cx,
    z: mouthZ,
    open: true,
    mesh: new THREE.Object3D(),
    solid: { minX: 0, minZ: 0, maxX: 0, maxZ: 0, enabled: false },
    zone: { minX: cx - 0.8, maxX: cx + 0.8, minZ: mouthZ - 1.3, maxZ: mouthZ + 0.3 },
    returnX: cx,
    returnZ: mouthZ + 1.6,
  };
}

/** A warp stone: a ring of standing stones around a glowing purple crystal. */
function buildWarpStone(group: THREE.Group, batch: Batcher, collision: Collision, lights: LightSource[], x: number, z: number) {
  batch.box(2.4, 0.12, 2.4, 0x6a6878, x, 0, z, { cast: false });
  batch.box(1.8, 0.14, 1.8, 0x8a5ad8, x, 0.04, z, { emissive: 0x5a2aa8, emissiveIntensity: 0.8, cast: false });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    batch.box(0.32, 1.1, 0.32, 0x7a7888, x + Math.cos(a) * 1.05, 0, z + Math.sin(a) * 1.05);
  }
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38),
    new THREE.MeshStandardMaterial({ color: 0xc8a0ff, emissive: 0x8a4aff, emissiveIntensity: 1.4, roughness: 0.2 }),
  );
  crystal.position.set(x, 1.25, z);
  crystal.scale.y = 1.6;
  crystal.userData.warpCrystal = true;
  crystal.userData.occSkip = true;
  group.add(crystal);
  lights.push({ x, y: 1.6, z, color: 0xb080ff, intensity: 6, range: 7 });
  collision.add(x, z, 0.5, 0.5);
}

/** A dungeon doorway: a crumbling stone gate with skulls and green torches, facing south. */
function buildDungeonEntrance(
  group: THREE.Group,
  batch: Batcher,
  collision: Collision,
  rng: Rng,
  lights: LightSource[],
  d: (typeof DUNGEONS)[number],
  buildingId: number,
): Door {
  const cx = d.x + 0.5;
  const mouthZ = d.y + 0.5;
  const greys = [0x4a4852, 0x55535c, 0x3e3c44, 0x5f5d66];
  // A mound of dark stone behind the gate
  for (let i = 0; i < 50; i++) {
    const bx = cx + rng.float(-4.2, 4.2);
    const back = rng.float(0.3, 5);
    if (back < 1.4 && Math.abs(bx - cx) < 1.4) continue;
    const s = rng.float(0.9, 1.6);
    batch.box(s, rng.float(0.8, 3.2 - Math.abs(bx - cx) * 0.4 + back * 0.2), s, rng.pick(greys), bx, 0, mouthZ - back);
  }
  // The gate: two pillars, a lintel, and a black doorway
  batch.box(1.8, 2.2, 0.4, 0x050407, cx, 0, mouthZ - 0.15, { cast: false });
  for (const px of [cx - 1.25, cx + 1.25]) {
    batch.box(0.6, 2.8, 0.6, 0x5f5d66, px, 0, mouthZ);
    batch.box(0.3, 0.3, 0.3, 0xe8e2cc, px, 2.8, mouthZ + 0.05); // skull on top
    batch.box(0.08, 0.08, 0.04, 0x111111, px - 0.07, 2.92, mouthZ + 0.21);
    batch.box(0.08, 0.08, 0.04, 0x111111, px + 0.07, 2.92, mouthZ + 0.21);
  }
  batch.box(3.2, 0.45, 0.7, 0x4a4852, cx, 2.35, mouthZ);
  for (const lx of [cx - 1.9, cx + 1.9]) {
    batch.box(0.1, 0.5, 0.1, 0x6b4226, lx, 1.1, mouthZ + 0.3);
    batch.box(0.2, 0.22, 0.2, 0x9aff6a, lx, 1.6, mouthZ + 0.3, { emissive: 0x3aff3a, emissiveIntensity: 2, cast: false });
    lights.push({ x: lx, y: 1.9, z: mouthZ + 0.9, color: 0x9aff8a, intensity: 5, range: 6, flicker: true });
  }
  // Stars on the sign show how hard it is.
  const sign = textSign(`${d.name} ${"★".repeat(d.level)}`, 2.6, 0.45, "#2a2830", "#9aff8a");
  sign.position.set(cx, 3.0, mouthZ + 0.4);
  sign.rotation.x = -0.2;
  group.add(sign);
  collision.add(cx - 2.8, mouthZ - 2.6, 3, 5.2);
  collision.add(cx + 2.8, mouthZ - 2.6, 3, 5.2);
  collision.add(cx, mouthZ - 3.4, 2.6, 4.4);
  addShade(cx - 4.5, mouthZ - 5, cx + 4.5, mouthZ);
  return {
    spot: { id: `dungeon-${d.id}`, x: Math.floor(cx), y: Math.floor(mouthZ), variant: "dungeon" },
    buildingId,
    x: cx,
    z: mouthZ,
    open: true,
    mesh: new THREE.Object3D(),
    solid: { minX: 0, minZ: 0, maxX: 0, maxZ: 0, enabled: false },
    zone: { minX: cx - 0.8, maxX: cx + 0.8, minZ: mouthZ - 1.2, maxZ: mouthZ + 0.3 },
    returnX: cx,
    returnZ: mouthZ + 1.6,
    label: d.name,
  };
}

function buildSignpost(group: THREE.Group, batch: Batcher) {
  const { x, y: z } = SIGNPOST;
  batch.box(0.14, 1.5, 0.14, 0x6b4226, x, 0, z);
  const sign = textSign("FARM · MINE", 1.8, 0.42, "#b17a45", "#3a2414");
  sign.position.set(x + 0.2, 1.3, z + 0.08);
  group.add(sign);
  batch.box(1.9, 0.5, 0.06, 0x8a5a32, x + 0.2, 1.06, z + 0.02);
}

/** A raised wooden lookout with mounted binoculars, for spotting birds in the trees. */
const BALCONY_DECK_Y = 1.4;

function buildBalcony(group: THREE.Group, batch: Batcher, collision: Collision) {
  const { x, y: z } = BALCONY;
  const deckY = BALCONY_DECK_Y;
  addShade(x - 2.3, z - 1.6, x + 2.3, z + 1.6);
  const wood = 0x8a5a32;
  const dark = 0x5e3b22;
  // Posts and deck
  for (const [dx, dz] of [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]]) batch.box(0.28, deckY, 0.28, dark, x + dx, 0, z + dz);
  batch.box(4.6, 0.2, 3.2, wood, x, deckY - 0.2, z);
  for (let i = 0; i < 5; i++) batch.box(0.86, 0.04, 3.1, i % 2 ? 0xa86f42 : 0x98633b, x - 1.84 + i * 0.92, deckY, z, { cast: false });
  // Railing on three sides, with a gap at the top of the stairs (north side)
  for (let i = 0; i <= 8; i++) {
    const rx = x - 2.15 + i * 0.5375;
    batch.box(0.1, 0.8, 0.1, dark, rx, deckY, z + 1.5);
    if (Math.abs(rx - x) > 0.7) batch.box(0.1, 0.8, 0.1, dark, rx, deckY, z - 1.5);
  }
  for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) batch.box(0.1, 0.8, 0.1, dark, x + s * 2.2, deckY, z - 1.5 + i * 0.6);
  batch.box(4.5, 0.1, 0.14, wood, x, deckY + 0.8, z + 1.5);
  for (const s of [-1, 1]) {
    batch.box(1.5, 0.1, 0.14, wood, x + s * 1.45, deckY + 0.8, z - 1.5);
    batch.box(0.14, 0.1, 3.1, wood, x + s * 2.2, deckY + 0.8, z);
  }
  // Stairs down to the north
  for (let i = 0; i < 4; i++) {
    const h = deckY - i * 0.35;
    batch.box(1.3, h, 0.4, i % 2 ? 0x98633b : 0xa86f42, x, 0, z - 1.8 - i * 0.4);
  }
  // Binoculars on a post at the front rail, looking out over the trees
  batch.box(0.12, 0.9, 0.12, 0x3a3a3e, x, deckY, z + 1.1);
  batch.box(0.4, 0.08, 0.2, 0x3a3a3e, x, deckY + 0.9, z + 1.1);
  for (const s of [-1, 1]) {
    batch.box(0.16, 0.16, 0.44, 0x24242a, x + s * 0.12, deckY + 0.95, z + 1.15, { rotX: -0.2 });
    batch.box(0.12, 0.12, 0.03, 0x8fd3f0, x + s * 0.12, deckY + 0.97, z + 1.38, { emissive: 0x2a6a8a, emissiveIntensity: 0.6, cast: false });
  }
  // Sign on the front rail
  const sign = textSign("BIRDWATCH", 2.2, 0.45, "#6b4226", "#fff2b3");
  sign.position.set(x, deckY + 0.45, z + 1.6);
  group.add(sign);
  // You can walk up the stairs and stand on the deck: only the rails (and the
  // sides of the stairs) block you, so the deck can't be walked under or off.
  collision.add(x, z + 1.6, 4.7, 0.2);
  for (const s of [-1, 1]) {
    collision.add(x + s * 2.3, z, 0.2, 3.4);
    collision.add(x + s * 1.5, z - 1.6, 1.6, 0.2);
    collision.add(x + s * 0.78, z - 2.5, 0.16, 1.9);
  }
  collision.add(x, z + 1.1, 0.3, 0.3); // binocular post
  // A sign by the stairs that explains the binoculars (press E to read it).
  const sx = BALCONY_SIGN.x;
  const sz = BALCONY_SIGN.y;
  batch.box(0.14, 1.3, 0.14, dark, sx, 0, sz);
  batch.box(1.3, 0.75, 0.08, 0xb17a45, sx, 0.75, sz + 0.06);
  const howTo = textSign("BINOCULARS: E", 1.2, 0.3, "#b17a45", "#3a2414");
  howTo.position.set(sx, 1.2, sz + 0.11);
  group.add(howTo);
  collision.add(sx, sz, 0.3, 0.3);
  // Villagers and monsters walk on the ground, so keep them off the deck and
  // stairs (otherwise they'd look like they were walking underneath it).
  collision.add(x, z, 4.7, 3.4).othersOnly = true;
  collision.add(x, z - 2.5, 1.6, 2).othersOnly = true;
}

/** How high the ground is at a point: the balcony deck and its stairs are raised. */
/**
 * How high the ground is here: the Birdwatch Balcony, house stairs and house balconies.
 * `current` is the player's height now: a house balcony only holds you up if you are already
 * up there, so you can still walk underneath it to the front door.
 */
export function groundHeightAt(px: number, pz: number, current = 0): number {
  const { x, y: z } = BALCONY;
  const dx = Math.abs(px - x);
  if (dx < 2.3 && Math.abs(pz - z) < 1.6) return BALCONY_DECK_Y;
  if (dx < 0.7 && pz <= z - 1.6 && pz > z - 3.4) return BALCONY_DECK_Y * (1 - (z - 1.6 - pz) / 1.8);
  for (const { deck, ramp } of housePlatforms) {
    if (px > ramp.x0 && px < ramp.x1 && pz > ramp.z0 && pz <= ramp.z1) return (UPPER_Y * (pz - ramp.z0)) / (ramp.z1 - ramp.z0);
    if (current > UPPER_Y / 2 && px > deck.x0 && px < deck.x1 && pz > deck.z0 && pz < deck.z1) return UPPER_Y;
  }
  return 0;
}

// --- Island landmarks ------------------------------------------------------------------

/** A red-and-white lighthouse; returns the lamp beam so it can turn at night. */
function buildLighthouse(group: THREE.Group, batch: Batcher, collision: Collision, lights: LightSource[], x: number, z: number, doors: Door[], buildingId: number, id: string): THREE.Object3D {
  doors.push(towerDoor(group, batch, collision, { id, x, y: z, variant: "lighthouse" }, buildingId, x, z, 2.8, 0.5));
  batch.box(4.2, 0.5, 4.2, 0x8c8a86, x, 0, z);
  for (let i = 0; i < 8; i++) {
    const w = 2.8 - i * 0.12;
    batch.box(w, 1, w, i % 2 ? 0xf4efe2 : 0xc0392b, x, 0.5 + i, z);
  }
  for (const wy of [3.3, 5.6]) {
    const half = (2.8 - (wy - 0.5) * 0.12) / 2;
    batch.box(0.45, 0.6, 0.06, 0xfff0b8, x, wy, z + half + 0.03, { emissive: 0x6b5a20, cast: false });
  }
  // Gallery, railing and lamp room
  batch.box(3.2, 0.2, 3.2, 0x3a3a3a, x, 8.5, z);
  for (const s of [-1, 1]) {
    batch.box(3.2, 0.08, 0.08, 0x3a3a3a, x, 9.2, z + s * 1.55);
    batch.box(0.08, 0.08, 3.2, 0x3a3a3a, x + s * 1.55, 9.2, z);
    for (const t of [-1, 0, 1]) {
      batch.box(0.08, 0.7, 0.08, 0x3a3a3a, x + t * 1.5, 8.7, z + s * 1.55);
      batch.box(0.08, 0.7, 0.08, 0x3a3a3a, x + s * 1.55, 8.7, z + t * 1.5);
    }
  }
  batch.box(1.5, 1.3, 1.5, 0xfff3b0, x, 8.7, z, { emissive: 0xffc040, emissiveIntensity: 1.5, cast: false });
  for (const [a, b] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) batch.box(0.12, 1.3, 0.12, 0x2a2a2a, x + a, 8.7, z + b);
  const roof = new THREE.ConeGeometry(1.35, 1.3, 4);
  batch.add(
    roof,
    mat(0xc0392b),
    new THREE.Matrix4().compose(new THREE.Vector3(x, 10.65, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 4, 0)), new THREE.Vector3(1, 1, 1)),
    x,
    z,
  );
  batch.box(0.25, 0.25, 0.25, 0xd6a832, x, 11.25, z);
  // A lightning rod on the very top, so storms can't hurt it.
  batch.box(0.07, 1.6, 0.07, 0x4a4a52, x, 11.5, z);
  batch.box(0.16, 0.16, 0.16, 0xc8a040, x, 13.05, z);
  lights.push({ x, y: 9.4, z, color: 0xfff0b0, intensity: 14, range: 18 });
  lights.push({ x, y: 1.6, z: z + 2.2, color: 0xffb060, intensity: 4, range: 6 });

  // Two cones of light pointing opposite ways from the lamp.
  const beam = new THREE.Group();
  beam.position.set(x, 9.35, z);
  const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.6, 18, 10, 1, true), beamMaterial);
    cone.rotation.z = (s * Math.PI) / 2;
    cone.position.x = s * 9;
    beam.add(cone);
  }
  beam.visible = false;
  beam.userData.occSkip = true; // the long light beams shouldn't make the whole lighthouse hide from far away
  group.add(beam);
  return beam;
}

/** Decking, barrels and crates where the Tidewatch pier starts. */
function buildDock(batch: Batcher, collision: Collision) {
  const { x, y: z } = DOCK;
  for (let i = 0; i < 5; i++) batch.box(0.9, 0.06, 3.4, i % 2 ? 0xa86f42 : 0x98633b, x - 0.6 + i * 0.95, 0, z + 2, { cast: false });
  for (const [bx, bz] of [[x - 1.2, z + 0.4], [x - 0.4, z + 0.3]]) {
    batch.box(0.65, 0.85, 0.65, 0x8a5a32, bx, 0, bz);
    batch.box(0.67, 0.06, 0.67, 0x55534e, bx, 0.62, bz);
    collision.add(bx, bz, 0.65, 0.65);
  }
  batch.box(0.8, 0.7, 0.8, 0xa8794c, x + 3.2, 0, z + 0.4);
  batch.box(0.6, 0.5, 0.6, 0xa8794c, x + 3.2, 0.7, z + 0.4);
  collision.add(x + 3.2, z + 0.4, 0.8, 0.8);
  // A fishing net hung on two poles
  for (const nx of [x + 1, x + 2.4]) batch.box(0.1, 1.5, 0.1, 0x6b4226, nx, 0, z + 0.2);
  batch.box(1.4, 0.8, 0.04, 0xd8cfa8, x + 1.7, 0.6, z + 0.2, { cast: false });
}

/** The Whisperwood tree house: a hut on a deck in a big tree, with a ladder up. */
function buildTreehouse(
  group: THREE.Group,
  batch: Batcher,
  collision: Collision,
  windowMaterial: THREE.MeshStandardMaterial,
  lights: LightSource[],
  buildingId: number,
): Door {
  const { x, y: z } = TREEHOUSE;
  const deck = 4.6;
  // Under the deck and the big canopy around it.
  addShade(x - 3.4, z - 3.1, x + 3.4, z + 3.1);
  const bark = 0x6b4226;

  // Trunk, roots and the branches that hold the deck
  batch.box(1.7, deck + 1.4, 1.7, bark, x, 0, z);
  for (const [rx, rz, w, d] of [[-1.0, 0.2, 0.9, 0.5], [1.0, -0.1, 0.9, 0.5], [0.2, -1.0, 0.5, 0.9], [-0.3, 1.0, 0.5, 0.6]]) batch.box(w, 0.45, d, 0x5b3a22, x + rx, 0, z + rz);
  for (const s of [-1, 1]) {
    batch.box(0.3, 2.4, 0.3, 0x5b3a22, x + s * 1.3, deck - 2.1, z - 0.6, { rotZ: -s * 0.7 });
    batch.box(0.3, 2.4, 0.3, 0x5b3a22, x + s * 0.2, deck - 2.1, z - 1.4, { rotX: 0.7 });
  }

  // Deck with a railing (open at the ladder)
  batch.box(6.4, 0.3, 5.8, 0xa8794c, x, deck, z);
  for (let i = 0; i < 7; i++) batch.box(0.04, 0.31, 5.8, 0x8a5a32, x - 3 + i, deck, z, { cast: false });
  const top = deck + 0.3;
  for (const s of [-1, 1]) {
    batch.box(0.08, 0.08, 5.8, 0x7a5030, x + s * 3.1, top + 0.8, z);
    batch.box(6.4, 0.08, 0.08, 0x7a5030, x, top + 0.8, z - 2.8);
    batch.box(2.5, 0.08, 0.08, 0x7a5030, x + s * 1.95, top + 0.8, z + 2.8);
  }
  for (let i = 0; i <= 6; i++) {
    const px = x - 3.1 + i * (6.2 / 6);
    batch.box(0.1, 0.85, 0.1, 0x7a5030, px, top, z - 2.8);
    if (Math.abs(px - x) > 0.6) batch.box(0.1, 0.85, 0.1, 0x7a5030, px, top, z + 2.8);
  }
  for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) batch.box(0.1, 0.85, 0.1, 0x7a5030, x + s * 3.1, top, z - 2.8 + i * 1.12);

  // The hut
  const hz = z - 0.7;
  const hutW = 4.2;
  const hutD = 3.2;
  const front = hz + hutD / 2;
  batch.box(hutW, 2.4, hutD, 0x9a6a3c, x, top, hz);
  for (let i = 0; i < 4; i++) batch.box(hutW + 0.02, 0.07, 0.03, 0x7a5030, x, top + 0.35 + i * 0.55, front + 0.01, { cast: false });
  batch.box(0.95, 1.7, 0.06, 0x5b3a22, x - 0.8, top, front + 0.03);
  batch.box(0.1, 0.1, 0.08, 0xe6c35c, x - 0.5, top + 0.85, front + 0.06);
  const windowMatrix = new THREE.Matrix4().compose(new THREE.Vector3(x + 1.0, top + 1.3, front + 0.03), new THREE.Quaternion(), new THREE.Vector3(0.9, 0.7, 0.06));
  batch.add(new THREE.BoxGeometry(1, 1, 1), windowMaterial, windowMatrix, x, z, false);
  batch.box(1.1, 0.1, 0.16, 0x5b3a22, x + 1.0, top + 0.9, front + 0.07);
  const slope = new THREE.BoxGeometry(hutW + 0.7, 0.25, hutD / 2 + 0.6);
  for (const s of [-1, 1]) {
    batch.add(
      slope,
      mat(0x4f8a3a),
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, top + 3.0, hz + s * (hutD / 4 + 0.2)),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(s * 0.65, 0, 0)),
        new THREE.Vector3(1, 1, 1),
      ),
      x,
      z,
    );
  }
  const gableShape = new THREE.Shape([new THREE.Vector2(-hutD / 2, 0), new THREE.Vector2(hutD / 2, 0), new THREE.Vector2(0, 1.2)]);
  batch.add(
    new THREE.ExtrudeGeometry(gableShape, { depth: hutW - 0.02, bevelEnabled: false }),
    mat(0x9a6a3c),
    new THREE.Matrix4().compose(new THREE.Vector3(x - hutW / 2 + 0.01, top + 2.4, hz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)),
    x,
    z,
  );

  // Leafy canopy behind and above the hut, so the camera can still see the door
  const leaves = [0x4f9a3f, 0x5aa84a, 0x478a38];
  for (const [lx, ly, lz, size] of [[0, 8.4, -1.6, 4.4], [-2.6, 7.6, -1.8, 3.2], [2.6, 7.8, -1.4, 3.4], [0, 9.6, -2.2, 3.0], [-3.2, 6.4, 0.4, 2.2], [3.3, 6.6, 0.2, 2.4]]) {
    batch.box(size, size * 0.7, size * 0.8, leaves[Math.abs(Math.round(lx)) % 3], x + lx, ly, z + lz);
  }

  // Ladder up the front of the trunk
  const lz = z + 0.95;
  for (const sx of [-0.38, 0.38]) batch.box(0.1, top, 0.1, 0x7a5030, x + sx, 0, lz);
  for (let y = 0.35; y < top; y += 0.45) batch.box(0.82, 0.08, 0.08, 0x9a6a3c, x, y, lz);

  // Lantern on the railing
  batch.box(0.25, 0.3, 0.25, 0xffd27a, x + 2.4, top + 0.9, z + 2.8, { emissive: 0xff9a30, emissiveIntensity: 0.8, cast: false });
  lights.push({ x: x + 2.4, y: top + 1.2, z: z + 3.2, color: 0xffb060, intensity: 7, range: 10 });
  lights.push({ x, y: 1.2, z: z + 1.8, color: 0xffb060, intensity: 3, range: 5 });

  collision.add(x, z, 1.7, 1.7);

  // A little gate at the foot of the ladder; opening it lets you climb up.
  const gateZ = z + 1.35;
  const gate = boxMesh(1.0, 0.7, 0.08, 0x8a5a32, x, 0, gateZ);
  gate.add(boxMesh(1.1, 0.12, 1.2, 0x6b4226, 0, 0.45, 0));
  group.add(gate);
  const solid = collision.add(x, gateZ, 1.2, 0.4);

  return {
    spot: { id: TREEHOUSE.id, x: Math.floor(x), y: Math.floor(z), variant: "tree" },
    buildingId,
    x,
    z: z + 1.1,
    open: false,
    mesh: gate,
    solid,
    zone: { minX: x - 0.7, maxX: x + 0.7, minZ: z + 0.85, maxZ: z + 1.75 },
    returnX: x,
    returnZ: z + 2.4,
    label: "E  Climb up to the tree house",
  };
}

// --- Trees, rocks, decoration ------------------------------------------------------------

function buildTrees(group: THREE.Group, collision: Collision, exclusions: TileRect[]) {
  const rng = new Rng("tree-seed");
  const kinds: TreeKind[] = ["green", "green", "autumn", "bush"];
  let landTiles = 0;
  for (let y = 0; y < WORLD_ROWS; y++) for (let x = 0; x < WORLD_COLS; x++) if (isIslandTile(x, y)) landTiles++;
  const forest = ISLANDS.find((island) => island.id === "forest")!;
  const forestAttempts = 420;
  // Lots of trees, so birds have plenty of places to hide.
  const attempts = Math.floor(landTiles * 0.08) + forestAttempts;
  const field = new TreeField(attempts);
  const trees: TreeResource[] = [];
  const taken = new Set<number>();
  for (let i = 0; i < attempts; i++) {
    const inForest = i < forestAttempts;
    const tileX = inForest ? Math.round(forest.x + rng.float(-forest.radiusX, forest.radiusX)) : rng.between(1, WORLD_COLS - 2);
    const tileY = inForest ? Math.round(forest.y + rng.float(-forest.radiusY, forest.radiusY)) : rng.between(1, WORLD_ROWS - 2);
    const kind = inForest ? rng.pick<TreeKind>(["green", "green", "green", "bush"]) : rng.pick(kinds);
    const size = rng.float(0.78, 1.0);
    const key = tileY * WORLD_COLS + tileX;
    if (taken.has(key) || !isOpenGround(tileX, tileY, exclusions)) continue;
    taken.add(key);
    const x = tileX + 0.5;
    const z = tileY + 0.5;
    const index = field.add(kind, x, z, size);
    const top = kind === "bush" ? 0.7 : 3.0 * size;
    trees.push({ index, x, z, top, size, kind, hits: 0, solid: collision.add(x, z, 0.75, 0.75), shakeUntil: 0 });
  }
  field.finish();
  group.add(field.group);
  return { field, trees };
}

export function buildRock(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(boxMesh(0.55, 0.32, 0.45, 0x7b8180, 0, 0, 0));
  g.add(boxMesh(0.32, 0.2, 0.3, 0x949a99, 0.06, 0.3, -0.03));
  g.position.set(x, 0, z);
  return g;
}

function buildDecor(batch: Batcher, exclusions: TileRect[]) {
  const rng = new Rng("grass-decor");
  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      const roll = rng.frac();
      if (roll > 0.07) continue;
      if (!isOpenGround(x, y, exclusions)) continue;
      const px = x + 0.2 + rng.frac() * 0.6;
      const pz = y + 0.2 + rng.frac() * 0.6;
      if (roll < 0.045) {
        batch.box(0.05, 0.22, 0.05, 0x3f8a35, px, 0, pz, { cast: false });
        batch.box(0.05, 0.16, 0.05, 0x4f9a3f, px + 0.1, 0, pz + 0.04, { cast: false });
      } else {
        batch.box(0.04, 0.2, 0.04, 0x3f8a35, px, 0, pz, { cast: false });
        batch.box(0.16, 0.08, 0.16, rng.pick([0xf2c94c, 0xf4f1e6, 0xd9534f, 0xb98be0]), px, 0.2, pz, { cast: false });
      }
    }
  }
}

// --- Everything -------------------------------------------------------------------------

export function buildWorld(group: THREE.Group, collision: Collision): WorldObjects {
  shadeRects.length = 0;
  const batch = new Batcher();
  const lights: LightSource[] = [];
  const objects: Partial<WorldObjects> = {};
  const exclusions = getOpenGroundExclusions();

  buildGround(group, new Rng("ground-seed"));
  buildWater(group, objects);

  const windowMaterial = new THREE.MeshStandardMaterial({ color: 0xfff0b8, emissive: 0x6b5a20, flatShading: true });
  // Each big structure is one see-through object: all of it hides when it blocks the view of the player.
  const asOne = <T>(build: () => T): T => {
    batch.beginGroup(group);
    const result = build();
    batch.endGroup();
    return result;
  };
  const doors = ALL_BUILDINGS.map((spot, id) => asOne(() => buildHouse(group, batch, collision, spot, id, windowMaterial, lights)));
  housePlatforms.length = 0;
  for (const spot of ALL_BUILDINGS) if (isTwoStory(spot)) buildHouseBalcony(batch, collision, spot);
  buildPondRim(batch, collision, new Rng("pond"));
  asOne(() => buildCraftingTable(batch, collision));
  asOne(() => buildMarket(group, batch, collision));
  // Island decorations, each its own object
  const propRng = new Rng("island-props");
  for (const pr of PROPS) asOne(() => buildProp(batch, collision, lights, pr, propRng));
  // Each stall is its own object, so it only hides when you're really behind it.
  for (const st of SHOP_STALLS) asOne(() => buildShopStall(group, batch, collision, st));
  asOne(() => buildSignpost(group, batch));
  buildBalcony(group, batch, collision); // walkable, so its parts hide one by one, not all at once
  buildFields(batch, collision, new Rng("fields"));
  // Doors for the tree house come first (its id is right after the houses), then the windmill and lighthouses.
  const towerDoors: Door[] = [];
  const windmillSails = asOne(() => buildWindmill(group, batch, collision, lights, towerDoors, ALL_BUILDINGS.length + 1));
  asOne(() => buildBarn(batch, collision, lights));
  const animals = buildPen(group, batch, collision, new Rng("pen"));
  const mineDoors = MINES.map((m, i) => asOne(() => buildMine(group, batch, collision, new Rng(m.id), lights, i === 0 ? ALL_BUILDINGS.length + 4 : ALL_BUILDINGS.length + 60 + i, m)));
  for (const w of WARP_STONES) asOne(() => buildWarpStone(group, batch, collision, lights, w.x, w.y));
  const dungeonDoors = DUNGEONS.map((d, i) => asOne(() => buildDungeonEntrance(group, batch, collision, new Rng(d.id), lights, d, ALL_BUILDINGS.length + 30 + i)));
  const beams = LIGHTHOUSES.map((spot, i) =>
    asOne(() => buildLighthouse(group, batch, collision, lights, spot.x, spot.y, towerDoors, ALL_BUILDINGS.length + 2 + i, i === 0 ? "north-lighthouse" : "south-lighthouse")),
  );
  buildDock(batch, collision);
  doors.push(asOne(() => buildTreehouse(group, batch, collision, windowMaterial, lights, doors.length)));
  doors.push(...towerDoors);
  const { field, trees } = buildTrees(group, collision, exclusions);
  buildDecor(batch, exclusions);
  buildEdges(batch);

  const rocks: RockResource[] = [];
  for (const spot of ROCK_SPOTS) {
    if (isWaterTile(spot.x, spot.y)) continue;
    const x = spot.x + 0.5;
    const z = spot.y + 0.5;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.5)) continue;
    const mesh = buildRock(x, z);
    mesh.userData.occSkip = true; // rocks get picked up and thrown, so they never hide
    group.add(mesh);
    rocks.push({ mesh, solid: collision.add(x, z, 0.6, 0.5), x, z, thrown: false, vx: 0, vz: 0, flyUntil: 0 });
  }

  batch.build(group);
  tagStaticScenery(group);

  const stumps = new THREE.Group();
  group.add(stumps);
  const bonfireGroup = new THREE.Group();
  group.add(bonfireGroup);

  return {
    doors,
    trees,
    treeField: field,
    rocks,
    lights,
    windmillSails,
    beams,
    animals,
    glints: objects.glints!,
    water: objects.water!,
    pondWater: objects.pondWater!,
    windowMaterial,
    mineDoors,
    dungeonDoors,
    stumps,
    bonfireGroup,
  };
}
