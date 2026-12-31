// Where everything in Greenmeadow sits. All positions are in tiles: x runs
// east, y (the 3D z axis) runs south, and one tile is one 3D unit.
//
// The world is an ocean with seven islands: the big Greenmeadow island in the
// middle (the original village, farm and mine) and six smaller islands around
// it, each joined to Greenmeadow by a bridge.

/**
 * The islands here are written in "design" spots. The real world is bigger: layout.ts
 * slides everything over by WORLD_SHIFT, so there's sea on every side (and room out west).
 * Design spots can go negative (the far west islands) as far as -WORLD_SHIFT.
 */
export const WORLD_SHIFT = { x: 440, y: 420 };
export const WORLD_COLS = 840 + WORLD_SHIFT.x + 40;
export const WORLD_ROWS = 530 + WORLD_SHIFT.y + 40;
const SX = WORLD_SHIFT.x;
const SY = WORLD_SHIFT.y;
const cell = (x: number, y: number) => (y + SY) * WORLD_COLS + (x + SX);

/** Player positions in save files are still stored in the old 16px units. */
export const SAVE_SCALE = 16;
/** Bumped when the map moves things around, so old saves can be moved too. */
export const MAP_VERSION = 5;

/**
 * Greenmeadow's contents were designed on a map that started at 0,0. This is
 * how far they were moved to sit in the middle of the ocean (old saves add it).
 */
export const MAIN_OFFSET = { x: 114, y: 46 };
const OX = MAIN_OFFSET.x;
const OY = MAIN_OFFSET.y;
const at = (x: number, y: number) => ({ x: x + OX, y: y + OY });
const rect = (x: number, y: number, width: number, height: number): TileRect => ({ x: x + OX, y: y + OY, width, height });

/**
 * Map version 3 spread the islands apart: the west islands stayed put,
 * Greenmeadow moved 30 tiles east and the east islands 60. Moves a tile
 * position from a version 2 map to where it is now.
 */
export function fromMapVersion2(x: number, y: number) {
  return { x: x < 77 ? x : x > 175 ? x + 60 : x + 30, y };
}

export interface TileRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The whole map is sea apart from the islands. */
export const OCEAN: TileRect = { x: 0, y: 0, width: WORLD_COLS, height: WORLD_ROWS };

// --- Islands -------------------------------------------------------------------

export type IslandId = "main" | "village" | "lighthouseNorth" | "farm" | "fisher" | "forest" | "lighthouseSouth" | "crown" | "training" | "whale" | "frost" | "sunstone" | "marsh" | "dragon" | "reef" | "lantern" | "pebble" | "starter" | "rainbow"
  // The far, far, FAR away islands out west
  | "sunset" | "starfall" | "meteor" | "mithril" | "aurora" | "skyreach" | "comet" | "glacier" | "starpeak" | "frostfire" | "cloud" | "candy" | "jungle" | "volcano" | "desert" | "crystal" | "pirate" | "moon"
  // Carnival Isle: 32 festival tents and the horse race track
  | "carnival"
  | "derby"
  | "splash"
  | "play";

export interface Island {
  id: IslandId;
  name: string;
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  /** 2 is an oval; higher numbers give a squarer island. */
  power: number;
}

/** Where the islands were first laid out; everything on them is placed against these. */
const BASE_ISLANDS: Island[] = [
  { id: "main", name: "Greenmeadow", x: 155, y: 122, radiusX: 48, radiusY: 84, power: 4 },
  { id: "village", name: "Hearth Isle", x: 38, y: 45, radiusX: 24, radiusY: 19, power: 2 },
  { id: "lighthouseNorth", name: "North Light", x: 270, y: 40, radiusX: 15, radiusY: 13, power: 2 },
  { id: "farm", name: "Harvest Isle", x: 36, y: 130, radiusX: 35, radiusY: 27, power: 2.6 },
  { id: "fisher", name: "Tidewatch", x: 272, y: 128, radiusX: 19, radiusY: 16, power: 2 },
  { id: "forest", name: "Whisperwood", x: 42, y: 212, radiusX: 21, radiusY: 17, power: 2 },
  { id: "lighthouseSouth", name: "South Light", x: 268, y: 212, radiusX: 16, radiusY: 14, power: 2 },
  // Where the north bridges meet: one little home.
  { id: "crown", name: "Crown Isle", x: 155, y: 20, radiusX: 15, radiusY: 12, power: 2 },
  // South of Greenmeadow, joined by three bridges: a place to practice fighting.
  { id: "training", name: "Training Isle", x: 155, y: 238, radiusX: 24, radiusY: 15, power: 2 },
  // Starter Isle: a huge island far to the south with the Starter Village in the middle (warp there!)
  { id: "starter", name: "Starter Isle", x: 330, y: 395, radiusX: 90, radiusY: 56, power: 3 },
  // The far islands: far, far out to the east, with no bridges. Use a warp stone to get there!
  { id: "whale", name: "Whale Rock", x: 620, y: 50, radiusX: 16, radiusY: 11, power: 2 },
  { id: "frost", name: "Frostpeak", x: 470, y: 50, radiusX: 20, radiusY: 15, power: 2 },
  { id: "sunstone", name: "Sunstone Isle", x: 470, y: 130, radiusX: 22, radiusY: 18, power: 2 },
  { id: "marsh", name: "Mushroom Marsh", x: 620, y: 130, radiusX: 20, radiusY: 16, power: 2 },
  { id: "dragon", name: "Dragon's Rest", x: 620, y: 288, radiusX: 30, radiusY: 22, power: 2 },
  { id: "reef", name: "Coral Reef", x: 470, y: 210, radiusX: 19, radiusY: 15, power: 2 },
  { id: "lantern", name: "Lantern Isle", x: 620, y: 210, radiusX: 22, radiusY: 15, power: 2 },
  { id: "pebble", name: "Pebble Cove", x: 470, y: 288, radiusX: 20, radiusY: 15, power: 2 },
  // The newest island, east of Lantern Isle (already where it belongs: it isn't moved or grown).
  { id: "rainbow", name: "Rainbow Isle", x: 785, y: 310, radiusX: 42, radiusY: 32, power: 2 },
  // Sunset Isle: the Sunset Isles' village island, east of Crystal Isle. Already in place.
  // The Starfall Isles: way up north, above the Meadowlands (already in place). Starfall Village is in the middle.
  { id: "starfall", name: "Starfall Isle", x: 250, y: -100, radiusX: 56, radiusY: 40, power: 3 },
  { id: "meteor", name: "Meteor Crater", x: 60, y: -90, radiusX: 46, radiusY: 34, power: 2 },
  { id: "mithril", name: "Mithril Peaks", x: 440, y: -90, radiusX: 46, radiusY: 34, power: 2 },
  { id: "aurora", name: "Aurora Glade", x: 60, y: -210, radiusX: 46, radiusY: 34, power: 2 },
  { id: "skyreach", name: "Skyreach", x: 250, y: -210, radiusX: 46, radiusY: 34, power: 2 },
  { id: "comet", name: "Comet Cove", x: 440, y: -210, radiusX: 46, radiusY: 34, power: 2 },
  { id: "glacier", name: "Glacier Gate", x: 60, y: -330, radiusX: 46, radiusY: 34, power: 2 },
  { id: "starpeak", name: "Star Peak", x: 250, y: -330, radiusX: 46, radiusY: 34, power: 2 },
  { id: "frostfire", name: "Frostfire Isle", x: 440, y: -330, radiusX: 46, radiusY: 34, power: 2 },
  { id: "sunset", name: "Sunset Isle", x: -32, y: 300, radiusX: 54, radiusY: 44, power: 3 },
  // The far, far, FAR away islands: way out west of Greenmeadow (warp there!). Already in place.
  { id: "cloud", name: "Cloud Peak", x: -300, y: 60, radiusX: 44, radiusY: 33, power: 2 },
  { id: "candy", name: "Candy Isle", x: -150, y: 60, radiusX: 44, radiusY: 33, power: 2 },
  { id: "jungle", name: "Jungle Isle", x: -300, y: 180, radiusX: 44, radiusY: 33, power: 2 },
  { id: "volcano", name: "Volcano Isle", x: -150, y: 180, radiusX: 44, radiusY: 33, power: 2 },
  { id: "desert", name: "Desert Dunes", x: -300, y: 300, radiusX: 44, radiusY: 33, power: 2 },
  { id: "crystal", name: "Crystal Isle", x: -150, y: 300, radiusX: 44, radiusY: 33, power: 2 },
  { id: "pirate", name: "Pirate Cove", x: -300, y: 420, radiusX: 44, radiusY: 33, power: 2 },
  { id: "moon", name: "Moonlight Isle", x: -150, y: 420, radiusX: 44, radiusY: 33, power: 2 },
  // Carnival Isle: out in the sea south of Greenmeadow. Tents, games, and a horse race track!
  { id: "carnival", name: "Carnival Isle", x: 130, y: 500, radiusX: 56, radiusY: 38, power: 2.4 },
  // Derby Downs: between Greenmeadow and Carnival Isle. One BIG horse race track.
  { id: "derby", name: "Derby Downs", x: 131, y: 408, radiusX: 62, radiusY: 40, power: 2.6 },
  // Splash Isle: the water park, out in the sea north of the Starter Village (a bridge joins them).
  { id: "splash", name: "Splash Isle", x: 330, y: 283, radiusX: 40, radiusY: 28, power: 2.4 },
  // Playground Isle: soccer and the hedge maze, north of Splash Isle (a bridge joins them).
  { id: "play", name: "Playground Isle", x: 330, y: 193, radiusX: 46, radiusY: 30, power: 2.4 },
];

/** Each outer island slid in toward Greenmeadow, so the bridges are much shorter. */
const ISLAND_SHIFT: Record<string, { x: number; y: number }> = {
  village: { x: 30, y: 0 },
  farm: { x: 30, y: 0 },
  forest: { x: 30, y: 0 },
  lighthouseNorth: { x: -35, y: 0 },
  fisher: { x: -35, y: 0 },
  lighthouseSouth: { x: -35, y: 0 },
  // The far islands, spread out wide (everything on them moves along with farMoved)
  frost: { x: 50, y: 20 },
  whale: { x: 40, y: 20 },
  sunstone: { x: 50, y: 60 },
  marsh: { x: 40, y: 60 },
  reef: { x: 50, y: 100 },
  lantern: { x: 40, y: 100 },
  pebble: { x: 50, y: 142 },
  dragon: { x: 40, y: 142 },
};
/** The far islands are grown this much bigger than first written, so the bridges between them are short. */
const FAR_GROW: Record<string, number> = { frost: 2.3, whale: 2.3, sunstone: 2.3, marsh: 2.3, reef: 2.3, lantern: 2.3, pebble: 2.3, dragon: 2.3 };
const FAR_IDS = new Set<string>(["frost", "whale", "sunstone", "marsh", "reef", "lantern", "pebble", "dragon"]);
/** The islands that get two extra houses with folk in front: the far islands and Rainbow Isle. */
/** The far, far, FAR away islands out west. */
export const WEST_IDS = ["cloud", "candy", "jungle", "volcano", "desert", "crystal", "pirate", "moon"] as const;
/** The Starfall Isles up north (not counting Starfall Isle, which has a whole village). */
export const NORTH_IDS = ["meteor", "mithril", "aurora", "skyreach", "comet", "glacier", "starpeak", "frostfire"] as const;
const HOUSE_IDS: string[] = [...FAR_IDS, "rainbow", ...WEST_IDS, ...NORTH_IDS];

/** Moves something written at a far island's old spot along with its island. */
function farMoved<T extends { x: number; y: number }>(thing: T): T {
  for (const island of BASE_ISLANDS) {
    if (!FAR_IDS.has(island.id)) continue;
    const dx = Math.abs(thing.x - island.x) / island.radiusX;
    const dy = Math.abs(thing.y - island.y) / island.radiusY;
    if ((dx ** island.power + dy ** island.power) ** (1 / island.power) <= 2) {
      const d = ISLAND_SHIFT[island.id];
      return { ...thing, x: thing.x + d.x, y: thing.y + d.y };
    }
  }
  return thing;
}

export const ISLANDS: Island[] = BASE_ISLANDS.map((island) => {
  const d = ISLAND_SHIFT[island.id] ?? { x: 0, y: 0 };
  const grow = FAR_GROW[island.id] ?? 1;
  return { ...island, x: island.x + d.x, y: island.y + d.y, radiusX: Math.round(island.radiusX * grow), radiusY: Math.round(island.radiusY * grow) };
});

/** How far a spot laid out on an outer island moves with it (0 on Greenmeadow). */
function shiftAt(x: number, y: number): { x: number; y: number } {
  for (const island of BASE_ISLANDS) {
    if (island.id === "main") continue;
    const dx = Math.abs(x - island.x) / island.radiusX;
    const dy = Math.abs(y - island.y) / island.radiusY;
    if ((dx ** island.power + dy ** island.power) ** (1 / island.power) <= 1.4) return ISLAND_SHIFT[island.id] ?? { x: 0, y: 0 };
  }
  return { x: 0, y: 0 };
}

/** Move a point (or a rectangle, by its middle) along with its island. */
function moved<T extends { x: number; y: number; width?: number; height?: number }>(thing: T): T {
  const d = shiftAt(thing.x + (thing.width ?? 0) / 2, thing.y + (thing.height ?? 0) / 2);
  return { ...thing, x: thing.x + d.x, y: thing.y + d.y };
}

/**
 * Bridges from Greenmeadow to each island, plus the fishing pier on Tidewatch.
 * Each is a straight, three-tile-wide strip. A bridge to a corner island
 * leaves Greenmeadow straight out to the side, then turns up or down to
 * reach it. One more bridge climbs north from the top of Greenmeadow and
 * splits west to Hearth Isle and east to North Light.
 */
/** The fishing pier off Tidewatch, where pier birds sit. */
export const PIER: TileRect = { x: 252, y: 131, width: 13, height: 3 };

export const BRIDGES: TileRect[] = [
  { x: 130, y: 440, width: 3, height: 32 }, // Derby Downs: south across the sea to Carnival Isle
  { x: 329, y: 305, width: 3, height: 41 }, // Starter Isle: north across the sea to Splash Isle
  { x: 329, y: 217, width: 3, height: 43 }, // Splash Isle: north across the sea to Playground Isle
  { x: 82, y: 62, width: 37, height: 3 }, // Hearth Isle: west from the village road...
  { x: 82, y: 56, width: 3, height: 9 }, // ...then up onto the island
  { x: 194, y: 60, width: 42, height: 3 }, // North Light: east from the village road...
  { x: 233, y: 48, width: 3, height: 15 }, // ...then up onto the island
  { x: 154, y: 29, width: 3, height: 12 }, // North bridge: up from the top of Greenmeadow to Crown Isle...
  { x: 82, y: 29, width: 144, height: 3 }, // ...and from Crown Isle west to Hearth Isle and east to North Light
  { x: 82, y: 29, width: 3, height: 5 }, // onto Hearth Isle's north shore
  { x: 85, y: 129, width: 32, height: 3 }, // Harvest Isle
  { x: 196, y: 127, width: 26, height: 3 }, // Tidewatch
  { x: 73, y: 189, width: 51, height: 3 }, // Whisperwood
  { x: 73, y: 189, width: 3, height: 11 },
  { x: 192, y: 185, width: 42, height: 3 }, // South Light
  { x: 231, y: 185, width: 3, height: 16 },
  PIER, // Tidewatch fishing pier
  { x: 154, y: 200, width: 3, height: 26 }, // Training Isle: down from the bottom of Greenmeadow
  { x: 90, y: 217, width: 52, height: 3 }, // Training Isle from Whisperwood: east...
  { x: 139, y: 217, width: 3, height: 12 }, // ...then down onto the island
  { x: 169, y: 217, width: 52, height: 3 }, // Training Isle from South Light: west...
  { x: 169, y: 217, width: 3, height: 12 }, // ...then down onto the island
  // ...and from South Light down, then east onto Starter Isle
  { x: 232, y: 222, width: 3, height: 156 },
  { x: 232, y: 375, width: 14, height: 3 },
  ...farBridges(),
];

/** The far islands, joined in a big ladder (two long rows going down, and across), and to Starter Isle. */
function farBridges(): TileRect[] {
  const isle = (id: IslandId) => ISLANDS.find((i) => i.id === id)!;
  const out: TileRect[] = [];
  const down = (a: IslandId, b: IslandId) => {
    const A = isle(a);
    const B = isle(b);
    const top = Math.round(A.y + A.radiusY - 5);
    out.push({ x: Math.round(A.x) - 1, y: top, width: 3, height: Math.round(B.y - B.radiusY + 5) - top });
  };
  const across = (a: IslandId, b: IslandId) => {
    const A = isle(a);
    const B = isle(b);
    const left = Math.round(A.x + A.radiusX - 5);
    out.push({ x: left, y: Math.round(A.y) - 1, width: Math.round(B.x - B.radiusX + 5) - left, height: 3 });
  };
  down("frost", "sunstone");
  down("sunstone", "reef");
  down("reef", "pebble");
  down("whale", "marsh");
  down("marsh", "lantern");
  down("lantern", "dragon");
  across("frost", "whale");
  across("sunstone", "marsh");
  across("reef", "lantern");
  across("pebble", "dragon");
  across("lantern", "rainbow");
  // The far west islands: two rows going down, joined across
  down("cloud", "jungle");
  down("jungle", "desert");
  down("desert", "pirate");
  down("candy", "volcano");
  down("volcano", "crystal");
  down("crystal", "moon");
  across("cloud", "candy");
  across("jungle", "volcano");
  across("desert", "crystal");
  across("pirate", "moon");
  across("crystal", "sunset");
  // The Starfall Isles: a grid of bridges, and one long bridge north from North Light up to Starfall Village
  across("meteor", "starfall");
  across("starfall", "mithril");
  across("aurora", "skyreach");
  across("skyreach", "comet");
  down("aurora", "meteor");
  down("skyreach", "starfall");
  down("comet", "mithril");
  down("glacier", "aurora");
  down("starpeak", "skyreach");
  down("frostfire", "comet");
  across("glacier", "starpeak");
  across("starpeak", "frostfire");
  {
    const sf = isle("starfall");
    const ln = isle("lighthouseNorth");
    const top = Math.round(sf.y + sf.radiusY - 5);
    out.push({ x: Math.round(ln.x) - 1, y: top, width: 3, height: Math.round(ln.y - ln.radiusY + 5) - top });
  }
  // Starter Isle
  const pebble = isle("pebble");
  // Straight across from Starter Isle's east shore onto Pebble Cove
  const py = Math.round(pebble.y) - 1;
  out.push({ x: 404, y: py, width: Math.round(pebble.x - pebble.radiusX + 6) - 404, height: 3 });
  return out;
}

/** How far a point is from an island's centre: under 1 is inside its outline. */
function islandShapeDistance(island: Island, px: number, py: number): number {
  const dx = Math.abs(px - island.x) / island.radiusX;
  const dy = Math.abs(py - island.y) / island.radiusY;
  return (dx ** island.power + dy ** island.power) ** (1 / island.power);
}

/** A wobbly coastline, so the islands don't look like perfect ovals. */
function coastWobble(island: Island, px: number, py: number): number {
  const angle = Math.atan2((py - island.y) / island.radiusY, (px - island.x) / island.radiusX);
  const seed = island.x * 0.37 + island.y * 0.11;
  return 0.035 * Math.sin(3 * angle + seed) + 0.025 * Math.sin(7 * angle + seed * 2.3);
}

let landMask: Uint8Array | null = null;
let coastMask: Uint8Array | null = null;

function masks() {
  if (landMask && coastMask) return { land: landMask, coast: coastMask };
  const land = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  // Only look near each island (much faster than checking every island on every tile).
  for (const island of ISLANDS) {
    for (let y = Math.floor(island.y - island.radiusY * 1.15) - 1; y <= Math.ceil(island.y + island.radiusY * 1.15) + 1; y++) {
      for (let x = Math.floor(island.x - island.radiusX * 1.15) - 1; x <= Math.ceil(island.x + island.radiusX * 1.15) + 1; x++) {
        if (!inBounds(x, y)) continue;
        const px = x + 0.5;
        const py = y + 0.5;
        if (islandShapeDistance(island, px, py) <= 1 + coastWobble(island, px, py)) land[cell(x, y)] = 1;
      }
    }
  }
  // Sand: land within two tiles of the sea.
  const coast = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const isLand = (x: number, y: number) => inBounds(x, y) && land[cell(x, y)] === 1;
  for (let y = -SY; y < WORLD_ROWS - SY; y++) {
    for (let x = -SX; x < WORLD_COLS - SX; x++) {
      if (land[cell(x, y)] !== 1) continue;
      search: for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (!isLand(x + dx, y + dy)) {
            coast[cell(x, y)] = 1;
            break search;
          }
        }
      }
    }
  }
  landMask = land;
  coastMask = coast;
  return { land, coast };
}

function inBounds(tileX: number, tileY: number) {
  return tileX >= -SX && tileY >= -SY && tileX < WORLD_COLS - SX && tileY < WORLD_ROWS - SY;
}

export function isIslandTile(tileX: number, tileY: number): boolean {
  return inBounds(tileX, tileY) && masks().land[cell(tileX, tileY)] === 1;
}

/** Sandy land along the shore. */
export function isCoastTile(tileX: number, tileY: number): boolean {
  return inBounds(tileX, tileY) && masks().coast[cell(tileX, tileY)] === 1;
}

/** Which island a point is on, if any (for map labels and NPC chatter). */
export function islandAt(x: number, y: number): Island | undefined {
  return ISLANDS.find((island) => islandShapeDistance(island, x, y) <= 1.05);
}

function bridgeListHas(tileX: number, tileY: number): boolean {
  return BRIDGES.some((b) => tileX >= b.x && tileX < b.x + b.width && tileY >= b.y && tileY < b.y + b.height);
}

/** Which tiles are bridges, worked out once (checking the whole list for every tile made loading slow). */
let bridgeMask: Uint8Array | null = null;

export function isBridgeTile(tileX: number, tileY: number): boolean {
  if (!inBounds(tileX, tileY)) return bridgeListHas(tileX, tileY);
  if (!bridgeMask) {
    bridgeMask = new Uint8Array(WORLD_COLS * WORLD_ROWS);
    for (const b of BRIDGES) {
      for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) if (inBounds(x, y)) bridgeMask[cell(x, y)] = 1;
    }
  }
  return bridgeMask[cell(tileX, tileY)] === 1;
}

export function isWaterTile(tileX: number, tileY: number): boolean {
  return inBounds(tileX, tileY) && !isIslandTile(tileX, tileY) && !isBridgeTile(tileX, tileY);
}

/** Bridge tiles that cross open water (drawn as planks, not grass). */
export function isOverWaterBridge(tileX: number, tileY: number): boolean {
  return inBounds(tileX, tileY) && !isIslandTile(tileX, tileY) && isBridgeTile(tileX, tileY);
}

// --- Buildings ---------------------------------------------------------------

export type BuildingVariant = "wood" | "red" | "stone" | "tree" | "windmill" | "lighthouse" | "mine" | "dungeon" | "shop";
export const BUILDING_WIDTH = 9;
export const BUILDING_DEPTH = 6;
/** The door is in the bottom row, this many tiles from the left edge. */
export const BUILDING_DOOR_COL = 4;

export interface BuildingSpot {
  id: string;
  x: number;
  y: number;
  variant: BuildingVariant;
}

const villageSpot = (id: string, x: number, y: number, variant: BuildingVariant): BuildingSpot => ({ id, ...at(x, y), variant });

// Keep these twelve first and in this order: chest progress is saved by index.
export const VILLAGE_BUILDINGS: BuildingSpot[] = [
  villageSpot("north-wood", 12, 8, "wood"),
  villageSpot("north-red", 28, 8, "red"),
  villageSpot("north-stone", 44, 8, "stone"),
  villageSpot("northeast-red", 60, 10, "red"),
  villageSpot("middle-west-red", 12, 24, "red"),
  villageSpot("middle-wood", 28, 24, "wood"),
  villageSpot("middle-stone", 44, 24, "stone"),
  villageSpot("middle-east-wood", 60, 24, "wood"),
  villageSpot("southwest-stone", 12, 42, "stone"),
  villageSpot("south-red", 28, 42, "red"),
  villageSpot("south-wood", 44, 42, "wood"),
  villageSpot("southeast-stone", 60, 42, "stone"),
];

export const ISLAND_BUILDINGS: BuildingSpot[] = ([
  { id: "hearth-wood", x: 24, y: 34, variant: "wood" },
  { id: "hearth-red", x: 40, y: 32, variant: "red" },
  { id: "hearth-stone", x: 30, y: 48, variant: "stone" },
  { id: "north-light-cottage", x: 270, y: 40, variant: "stone" },
  { id: "harvest-farmhouse", x: 24, y: 120, variant: "wood" },
  { id: "tidewatch-red", x: 270, y: 118, variant: "red" },
  { id: "south-light-cottage", x: 258, y: 206, variant: "wood" },
  { id: "crown-home", x: 150, y: 11, variant: "wood" },
] as BuildingSpot[]).map((spot) => {
  const d = shiftAt(spot.x + 4.5, spot.y + 3);
  return { ...spot, x: spot.x + d.x, y: spot.y + d.y };
}).concat(([
  // The far islands (written at their old spots; farMoved puts them where the islands are now)
  { id: "whale-home", x: 615, y: 44, variant: "wood" },
  { id: "frost-home", x: 465, y: 43, variant: "stone" },
  { id: "sunstone-home", x: 465, y: 123, variant: "red" },
  { id: "marsh-home", x: 615, y: 123, variant: "wood" },
  { id: "dragon-home", x: 615, y: 281, variant: "stone" },
  { id: "reef-home", x: 465, y: 203, variant: "red" },
  { id: "lantern-home", x: 615, y: 203, variant: "wood" },
  { id: "pebble-home", x: 465, y: 281, variant: "stone" },
  { id: "rainbow-home", x: 780, y: 300, variant: "red" }, // Rainbow Isle (already in place)
  // Dragon Village on Dragon's Rest (already in place)
  { id: "dragonvillage-1", x: 620, y: 392, variant: "wood" },
  { id: "dragonvillage-2", x: 634, y: 392, variant: "red" },
  { id: "dragonvillage-3", x: 668, y: 392, variant: "stone" },
  { id: "dragonvillage-4", x: 682, y: 392, variant: "wood" },
  { id: "dragonvillage-5", x: 606, y: 412, variant: "red" },
  { id: "dragonvillage-6", x: 700, y: 412, variant: "stone" },
  { id: "dragonvillage-7", x: 628, y: 460, variant: "wood" },
  { id: "dragonvillage-8", x: 642, y: 460, variant: "red" },
  { id: "dragonvillage-9", x: 656, y: 460, variant: "stone" },
  { id: "dragonvillage-10", x: 670, y: 460, variant: "wood" },
  { id: "dragonvillage-11", x: 682, y: 460, variant: "red" },
  { id: "dragonvillage-12", x: 602, y: 436, variant: "stone" },
  // The other Starfall Isles (already in place)
  { id: "meteor-home", x: 55, y: -100, variant: "stone" },
  { id: "mithril-home", x: 435, y: -100, variant: "stone" },
  { id: "aurora-home", x: 55, y: -220, variant: "wood" },
  { id: "skyreach-home", x: 245, y: -220, variant: "red" },
  { id: "comet-home", x: 435, y: -220, variant: "wood" },
  { id: "glacier-home", x: 55, y: -340, variant: "stone" },
  { id: "starpeak-home", x: 245, y: -340, variant: "red" },
  { id: "frostfire-home", x: 435, y: -340, variant: "stone" },
  // Starfall Village on Starfall Isle (already in place); the Star Forge is a walk-in shop
  { id: "starfall-1", x: 218, y: -123, variant: "wood" },
  { id: "starfall-2", x: 232, y: -123, variant: "red" },
  { id: "star-forge", x: 258, y: -123, variant: "shop" },
  { id: "starfall-4", x: 272, y: -123, variant: "wood" },
  { id: "starfall-5", x: 218, y: -93, variant: "red" },
  { id: "starfall-6", x: 232, y: -93, variant: "wood" },
  { id: "starfall-7", x: 258, y: -93, variant: "red" },
  { id: "starfall-8", x: 272, y: -93, variant: "stone" },
  // Sunset Village on Sunset Isle (already in place)
  { id: "sunset-1", x: -64, y: 277, variant: "wood" },
  { id: "sunset-2", x: -50, y: 277, variant: "red" },
  { id: "set-bazaar", x: -24, y: 277, variant: "shop" }, // the Set Bazaar: Outfitter Olivia works inside
  { id: "sunset-4", x: -10, y: 277, variant: "wood" },
  { id: "sunset-5", x: -64, y: 307, variant: "red" },
  { id: "sunset-6", x: -50, y: 307, variant: "wood" },
  { id: "sunset-7", x: -24, y: 307, variant: "red" },
  { id: "sunset-8", x: -10, y: 307, variant: "stone" },
  // The far west islands (already in place)
  { id: "cloud-home", x: -305, y: 50, variant: "stone" },
  { id: "candy-home", x: -155, y: 50, variant: "red" },
  { id: "jungle-home", x: -305, y: 170, variant: "wood" },
  { id: "volcano-home", x: -155, y: 170, variant: "stone" },
  { id: "desert-home", x: -305, y: 290, variant: "red" },
  { id: "crystal-home", x: -155, y: 290, variant: "stone" },
  { id: "pirate-home", x: -305, y: 410, variant: "wood" },
  { id: "moon-home", x: -155, y: 410, variant: "stone" },
  // Starter Village
  { id: "starter-1", x: 298, y: 372, variant: "wood" },
  { id: "starter-2", x: 312, y: 372, variant: "red" },
  { id: "grand-bazaar", x: 338, y: 372, variant: "shop" }, // the Grand Bazaar: Trader Tobias works inside
  { id: "starter-4", x: 352, y: 372, variant: "wood" },
  { id: "starter-5", x: 298, y: 402, variant: "red" },
  { id: "starter-6", x: 312, y: 402, variant: "wood" },
  { id: "starter-7", x: 338, y: 402, variant: "red" },
  { id: "starter-8", x: 352, y: 402, variant: "stone" },
] as BuildingSpot[]).map(farMoved), farHouses());

/** Two more houses on each far island (they grew big): to the left and right of the middle, a bit south. */
function farHouses(): BuildingSpot[] {
  const variants: BuildingVariant[] = ["wood", "red", "stone"];
  const out: BuildingSpot[] = [];
  HOUSE_IDS.forEach((id, i) => {
    const isle = ISLANDS.find((x) => x.id === id)!;
    const y = Math.round(isle.y + isle.radiusY * 0.18);
    out.push({ id: `${id}-west`, x: Math.round(isle.x - isle.radiusX * 0.55) - 4, y, variant: variants[i % 3] });
    out.push({ id: `${id}-east`, x: Math.round(isle.x + isle.radiusX * 0.42) - 4, y, variant: variants[(i + 1) % 3] });
  });
  return out;
}

export const ALL_BUILDINGS = [...VILLAGE_BUILDINGS, ...ISLAND_BUILDINGS];

/** Just a few houses have a second floor, with a front balcony and stairs up the east side. */
const TWO_STORY_IDS = new Set(["north-stone", "middle-west-red", "south-red", "southeast-stone", "hearth-red", "tidewatch-red"]);
export const isTwoStory = (spot: BuildingSpot) => TWO_STORY_IDS.has(spot.id) || spot.id.startsWith("player-house");

// --- Island landmarks ----------------------------------------------------------

/** Tower centres. */
export const LIGHTHOUSES = [
  { x: 262, y: 35 },
  { x: 276, y: 211 },
].map(moved);

/** The trunk centre of the tree house on Whisperwood; you climb in from the south. */
export const TREEHOUSE = moved({ id: "treehouse", x: 38.5, y: 210.5 });

/** Wooden decking where the Tidewatch pier meets the shore. */
export const DOCK = moved({ x: 284, y: 130 });

// --- Greenmeadow features ------------------------------------------------------

export const POND = rect(4, 35, 8, 5);
export const POND_CENTER = { x: POND.x + POND.width / 2, y: POND.y + POND.height / 2 };
export const CRAFTING_TABLE = at(14.5, 37.5);
/** Just south of the village, beside the road down to the farm. */
export const MARKET = at(30, 52);
/** The path in front of the market, in Greenmeadow village (monsters stay away from here too). */
export const HOME_SPAWN = at(35.5, 57);
/** Where every game starts: the town square of the Starter Village, just south of its warp stone. */
export const DEFAULT_SPAWN = { x: 330.5, y: 398.5 };
export const SIGNPOST = at(38, 50);
/** Center of the Birdwatch Balcony, just south of the market. Its stairs face north. */
export const BALCONY = at(35, 62.5);
/** Stand about here (at the foot of the stairs) to use the binoculars. */
export const BALCONY_STAIRS = { x: BALCONY.x, y: BALCONY.y - 2.6 };
/** The how-to sign beside the balcony stairs. */
export const BALCONY_SIGN = { x: BALCONY.x - 1.9, y: BALCONY.y - 3.1 };

export function isPondWater(tileX: number, tileY: number): boolean {
  const dx = (tileX + 0.5 - POND_CENTER.x) / (POND.width / 2);
  const dy = (tileY + 0.5 - POND_CENTER.y) / (POND.height / 2);
  return dx * dx + dy * dy <= 1;
}

const VILLAGE_ROADS_Y = [16, 32, 48];

export function getVillagePaths(): TileRect[] {
  const paths: TileRect[] = [
    rect(5, 16, 70, 2),
    rect(5, 32, 70, 2),
    rect(5, 48, 70, 2),
    rect(73, 49, 6, 8),
    rect(39, 16, 2, 34),
    rect(32, 56, 8, 2), // market front, joining the farm road
  ];
  for (const spot of VILLAGE_BUILDINGS) {
    const doorY = spot.y - OY + BUILDING_DEPTH - 1;
    const nextRoadY = VILLAGE_ROADS_Y.find((roadY) => roadY >= doorY) ?? 48;
    paths.push(rect(spot.x - OX + 3, doorY, 3, nextRoadY - doorY + 2));
  }
  return [...paths, ...SOUTH_PATHS, ...BRIDGE_PATHS, ...ISLAND_PATHS, ...STARTER_PATHS];
}

// --- Starter Village (on Starter Isle) -------------------------------------------

/** The Starter Village's streets: two rows of houses facing a square with the warp stone. */
export const STARTER_PATHS: TileRect[] = [
  { x: 296, y: 379, width: 70, height: 3 }, // north street, in front of the north houses
  { x: 296, y: 409, width: 70, height: 3 }, // south street
  { x: 329, y: 368, width: 3, height: 52 }, // main street, north to south through the square
  { x: 323, y: 386, width: 15, height: 15 }, // the village square
  // Starfall Village (on Starfall Isle), laid out like the Starter Village
  { x: 216, y: -116, width: 70, height: 3 },
  { x: 216, y: -86, width: 70, height: 3 },
  { x: 249, y: -127, width: 3, height: 52 },
  { x: 243, y: -109, width: 15, height: 15 },
  // Dragon Village (on Dragon's Rest): a street in front of each row of houses
  { x: 618, y: 399, width: 75, height: 3 },
  { x: 626, y: 467, width: 67, height: 3 },
  // Sunset Village (on Sunset Isle), laid out just like the Starter Village
  { x: -66, y: 284, width: 70, height: 3 },
  { x: -66, y: 314, width: 70, height: 3 },
  { x: -33, y: 273, width: 3, height: 52 },
  { x: -39, y: 291, width: 15, height: 15 },
];

// --- South district ------------------------------------------------------------

export const SOUTH_PATHS: TileRect[] = [
  rect(39, 50, 2, 72),
  rect(8, 120, 62, 2),
  // The mine road: south, then around the west side of the hill to the mine's front door.
  rect(39, 122, 2, 7),
  rect(27, 127, 14, 2),
  rect(27, 127, 2, 17),
  rect(27, 142, 15, 2),
];

/** Roads from Greenmeadow's paths out to each bridge. */
const BRIDGE_PATHS: TileRect[] = [
  rect(2, 83, 37, 2), // west to Harvest Isle
  rect(41, 81, 41, 2), // east to Tidewatch
  rect(8, 122, 2, 23), // south-west to Whisperwood
  rect(68, 120, 2, 21), // south-east to South Light
  rect(68, 139, 11, 2),
];

/** Little paths on the outer islands. */
const ISLAND_PATHS: TileRect[] = ([
  { x: 22, y: 41, width: 30, height: 2 }, // Hearth Isle main street
  { x: 27, y: 39, width: 3, height: 3 },
  { x: 43, y: 37, width: 3, height: 5 },
  { x: 33, y: 53, width: 3, height: 4 },
  { x: 52, y: 41, width: 3, height: 15 },
  { x: 187, y: 60, width: 7, height: 3 }, // Greenmeadow: road end up to the North Light bridge
  { x: 261, y: 37, width: 2, height: 9 }, // North Light
  { x: 273, y: 45, width: 3, height: 3 },
  { x: 263, y: 46, width: 12, height: 2 },
  { x: 27, y: 125, width: 3, height: 8 }, // Harvest Isle farmhouse round the fields
  { x: 27, y: 131, width: 6, height: 2 },
  { x: 31, y: 131, width: 2, height: 12 },
  { x: 31, y: 141, width: 25, height: 2 },
  { x: 54, y: 129, width: 2, height: 14 },
  { x: 273, y: 123, width: 3, height: 6 }, // Tidewatch house to the pier
  { x: 257, y: 128, width: 30, height: 2 },
  { x: 267, y: 200, width: 2, height: 13 }, // South Light
  { x: 261, y: 211, width: 3, height: 3 },
  { x: 256, y: 213, width: 18, height: 2 },
  { x: 37, y: 212, width: 3, height: 8 }, // Whisperwood trail to the tree house
  { x: 34, y: 212, width: 5, height: 2 },
  { x: 34, y: 205, width: 2, height: 9 },
  { x: 34, y: 205, width: 12, height: 2 },
  { x: 43, y: 199, width: 3, height: 7 },
] as TileRect[]).map(moved);

export interface FarmPlot extends TileRect {
  crop: "wheat" | "cabbage" | "pumpkin";
}

export const FIELD_PLOTS: FarmPlot[] = [
  { ...rect(12, 100, 8, 7), crop: "wheat" },
  { ...rect(22, 100, 8, 7), crop: "cabbage" },
  { ...rect(12, 109, 18, 7), crop: "pumpkin" },
  // Harvest Isle
  { x: 34, y: 126, width: 7, height: 4, crop: "wheat" },
  { x: 43, y: 126, width: 8, height: 4, crop: "cabbage" },
  { x: 34, y: 134, width: 17, height: 5, crop: "pumpkin" },
];

/** Fenced fields; each has a gate in its bottom fence and a scarecrow. */
export const FARMS: Array<{ fence: TileRect; gateX: number; scarecrow: { x: number; y: number } }> = [
  { fence: rect(11, 99, 20, 18), gateX: 20 + OX, scarecrow: at(21, 104) },
  { fence: { x: 33, y: 125, width: 19, height: 15 }, gateX: 41, scarecrow: { x: 42, y: 128 } },
];
export const WINDMILL = at(16, 129);
export const BARN = rect(44, 92, 9, 6);
export const PEN = rect(44, 102, 14, 10);
export const MINE = at(40, 140);
/** Mining caves: the old Greenmeadow mine, and the Pebble Mine on Pebble Cove (its mouth faces south). */
export const MINES = [
  { id: "mine", sign: "MINE", name: "old mine", x: MINE.x, y: MINE.y },
  { id: "pebble-mine", sign: "PEBBLE MINE", name: "Pebble Mine", x: 500, y: 414 },
];

export const ROCK_SPOTS = ([
  at(7, 58),
  at(72, 60),
  at(76, 68),
  at(35, 135),
  at(45, 134),
  at(37, 132),
  at(44, 137),
  { x: 20, y: 52 },
  { x: 274, y: 32 },
  { x: 265, y: 135 },
  { x: 282, y: 120 },
  { x: 48, y: 220 },
  { x: 30, y: 205 },
  { x: 274, y: 220 },
  { x: 50, y: 118 },
] as Array<{ x: number; y: number }>).map(moved);

/** Areas kept clear of trees and flowers. */
export function getOpenGroundExclusions(): TileRect[] {
  const [lightN, lightS] = LIGHTHOUSES;
  return [
    { x: POND.x - 1, y: POND.y - 1, width: POND.width + 2, height: POND.height + 2 },
    { x: Math.floor(CRAFTING_TABLE.x) - 1, y: Math.floor(CRAFTING_TABLE.y) - 1, width: 4, height: 4 },
    { x: MARKET.x - 1, y: MARKET.y - 1, width: 7, height: 6 },
    rect(12, 32, 4, 5),
    rect(74, 53, 5, 5),
    ...FARMS.map(({ fence }) => ({ x: fence.x - 1, y: fence.y - 1, width: fence.width + 3, height: fence.height + 4 })),
    rect(11, 123, 10, 10),
    rect(42, 90, 18, 24),
    rect(26, 126, 27, 20), // the mine hill and its yard
    ...MINES.slice(1).map((m) => ({ x: m.x - 11, y: m.y - 11, width: 23, height: 20 })), // other mines' hills and yards
    rect(36, 46, 6, 5),
    rect(31, 58, 8, 8), // Birdwatch Balcony
    { x: Math.floor(CRAFTING_TABLE.x) + 1, y: Math.floor(CRAFTING_TABLE.y), width: 8, height: 3 }, // bonfires
    { x: lightN.x - 3, y: lightN.y - 3, width: 7, height: 7 },
    { x: lightS.x - 3, y: lightS.y - 3, width: 7, height: 7 },
    { x: Math.floor(TREEHOUSE.x) - 4, y: Math.floor(TREEHOUSE.y) - 4, width: 9, height: 9 },
    { x: DOCK.x - 2, y: DOCK.y - 2, width: 5, height: 5 },
    { x: 143, y: 230, width: 22, height: 17 }, // Training Isle's practice yard
    { x: 130 - 57, y: 500 - 39, width: 114, height: 78 }, // all of Carnival Isle (kept clear for the tents and the games)
    { x: 131 - 63, y: 408 - 41, width: 126, height: 82 }, // all of Derby Downs (kept clear for the race track)
    { x: 330 - 47, y: 193 - 31, width: 94, height: 62 }, // all of Playground Isle (kept clear for soccer and the maze)
    { x: 330 - 41, y: 283 - 29, width: 82, height: 58 }, // all of Splash Isle (kept clear for the water park)
    ...DUNGEONS.map((d) => ({ x: d.x - 5, y: d.y - 6, width: 11, height: 10 })),
    ...WARP_STONES.map((w) => ({ x: Math.floor(w.x) - 2, y: Math.floor(w.y) - 2, width: 5, height: 5 })),
    ...SHOP_STALLS.map((st) => ({ x: Math.floor(st.x) - 4, y: Math.floor(st.y) - 3, width: 9, height: 6 })),
    ...PROPS.map((pr) => {
      const r = (pr.kind === "whaleBones" ? 4 : pr.kind === "dragonStatue" ? 3 : 2);
      return { x: Math.floor(pr.x) - r, y: Math.floor(pr.y) - r, width: r * 2 + 1, height: r * 2 + 1 };
    }),
    { x: 144, y: 19, width: 8, height: 5 }, // the chopping log on Crown Isle
    ...getVillagePaths(),
  ];
}

export function isOpenGround(tileX: number, tileY: number, exclusions: TileRect[]): boolean {
  if (!isIslandTile(tileX, tileY) || isCoastTile(tileX, tileY) || isBridgeTile(tileX, tileY)) return false;
  const nearBuilding = ALL_BUILDINGS.some(
    (spot) =>
      tileX >= spot.x - 1 &&
      tileX <= spot.x + BUILDING_WIDTH + (isTwoStory(spot) ? 2 : 0) &&
      tileY >= spot.y - 1 &&
      tileY <= spot.y + BUILDING_DEPTH + (isTwoStory(spot) ? 1 : 0),
  );
  if (nearBuilding) return false;
  return !exclusions.some(
    (r) => tileX >= r.x && tileX < r.x + r.width && tileY >= r.y && tileY < r.y + r.height,
  );
}

// --- People --------------------------------------------------------------------

export type Look = "wizard" | "villagerA" | "villagerB" | "elder" | "girl";
export type NpcActivity = "wander" | "fishing" | "chopping" | "idle" | "shopkeeper";
export type SideQuestKey = "islandFish" | "lighthouseWood" | "meadowWood" | "fernBonfire" | "galeRocks" | "brookFood" | "farmFood" | "minerRocks" | "wrenWood" | "sageEmerald" | "potterRocks" | "tillyFish" | "ashWood" | "tamFood" | "pearlFish" | "samRocks" | "cinderWood" | "opalGold" | "marloFish" | "kitFeather" | "bjornCoal" | "yukiCrystal" | "solCopper" | "dotIron" | "fenSilk" | "pipFood" | "ignisIron" | "galenBone" | "coralShell" | "tessFish" | "lumiCoal" | "vitraRock" | "roccoRock" | "jadeGold" | "orenWood" | "rexBone" | "nimbusFeather" | "breezeSilk" | "cocoApple" | "gusFood" | "indyWood" | "pollyFeather" | "blazeCoal" | "magnusIron" | "zedFish" | "tutBone" | "gemmaCrystal" | "rubyGold" | "redbeardGold" | "sallyWood" | "lunaEmerald" | "orionFish" | "rigelMeteor" | "vegaStone" | "grumMithril" | "peakFood" | "auraGem" | "kikiFish" | "zephyrFeather" | "skyeSilk" | "halleyShard" | "novaWood" | "bjornJrCoal" | "pippaFish" | "celesteShard" | "tomCrystal" | "flintIron" | "ivyBone";

export interface NpcDef {
  x: number;
  y: number;
  look: Look;
  name?: string;
  activity?: NpcActivity;
  questId?: SideQuestKey;
  lines?: string[];
  /** Fishers: where they cast their line (the village pond if not given). */
  fishAt?: { x: number; y: number };
}

/** Dungeons: a stone doorway (facing south, mouth at x,y) leading down to a hall of monsters and treasure. Harder each level. */
export const DUNGEONS = ([
  { id: "goblin-hollow", name: "GOBLIN HOLLOW", x: 69, y: 130, level: 1 },
  { id: "spider-den", name: "SPIDER DEN", x: 78, y: 213, level: 2 },
  { id: "bone-crypt", name: "BONE CRYPT", x: 235, y: 136, level: 3 },
  // On the second islands
  { id: "crystal-cavern", name: "CRYSTAL CAVERN", x: 262, y: 396, level: 2 },
  { id: "shadow-mine", name: "SHADOW MINE", x: 398, y: 385, level: 3 },
  { id: "dragon-lair", name: "DRAGON'S LAIR", x: 632, y: 300, level: 4 },
]).map(farMoved).concat([
  // More dungeons on the far islands (already where they belong)
  { id: "ice-cave", name: "ICE CAVE", x: 520, y: 57, level: 2 },
  { id: "spore-pit", name: "SPORE PIT", x: 675, y: 191, level: 3 },
  { id: "sunken-grotto", name: "SUNKEN GROTTO", x: 516, y: 292, level: 2 },
  { id: "ghost-hall", name: "GHOST HALL", x: 662, y: 297, level: 3 },
  { id: "prism-vault", name: "PRISM VAULT", x: 762, y: 310, level: 4 },
  // The far, far, FAR away west islands
  { id: "storm-tower", name: "STORM TOWER", x: -313, y: 50, level: 3 },
  { id: "snake-temple", name: "SNAKE TEMPLE", x: -313, y: 180, level: 3 },
  { id: "magma-depths", name: "MAGMA DEPTHS", x: -157, y: 185, level: 4 },
  { id: "sand-tomb", name: "SAND TOMB", x: -289, y: 297, level: 3 },
  { id: "pirate-cave", name: "PIRATE CAVE", x: -307, y: 425, level: 2 },
  { id: "moon-crypt", name: "MOON CRYPT", x: -150, y: 404, level: 4 },
  // The Goblin King's own dungeon, on the east side of Greenmeadow: just him and two little goblins.
  { id: "goblin-throne", name: "GOBLIN KING'S THRONE", x: 186, y: 150, level: 3 },
  // The Starfall Isles up north: one on every island
  { id: "star-vault", name: "STAR VAULT", x: 290, y: -106, level: 3 },
  { id: "meteor-pit", name: "METEOR PIT", x: 71, y: -93, level: 3 },
  { id: "mithril-mine", name: "MITHRIL MINE", x: 440, y: -106, level: 3 },
  { id: "aurora-cave", name: "AURORA CAVE", x: 81, y: -211, level: 3 },
  { id: "sky-tower", name: "SKY TOWER", x: 247, y: -200, level: 4 },
  { id: "comet-cavern", name: "COMET CAVERN", x: 441, y: -200, level: 4 },
  { id: "frozen-tomb", name: "FROZEN TOMB", x: 57, y: -320, level: 4 },
  { id: "starlight-crypt", name: "STARLIGHT CRYPT", x: 254, y: -320, level: 4 },
  { id: "frostfire-forge", name: "FROSTFIRE FORGE", x: 451, y: -333, level: 4 },
]);

/** Warp stones: one on every island. Touch one to warp to any other island. */
export const WARP_STONES: Array<{ island: IslandId; emoji: string; x: number; y: number }> = ([
  { island: "starter", emoji: "🏘", x: 330.5, y: 394.5 },
  { island: "main", emoji: "🏡", x: 157.5, y: 122.5 },
  { island: "village", emoji: "🔥", x: 72.5, y: 45.5 },
  { island: "lighthouseNorth", emoji: "🗼", x: 235.5, y: 35.5 },
  { island: "farm", emoji: "🌾", x: 66.5, y: 136.5 },
  { island: "fisher", emoji: "🎣", x: 231.5, y: 124.5 },
  { island: "forest", emoji: "🌲", x: 74.5, y: 219.5 },
  { island: "lighthouseSouth", emoji: "🗼", x: 233.5, y: 217.5 },
  { island: "crown", emoji: "👑", x: 155.5, y: 21.5 },
  { island: "training", emoji: "🎯", x: 167.5, y: 238.5 },
  { island: "whale", emoji: "🐋", x: 620.5, y: 54.5 },
  { island: "frost", emoji: "❄️", x: 472.5, y: 53.5 },
  { island: "sunstone", emoji: "☀️", x: 472.5, y: 133.5 },
  { island: "marsh", emoji: "🍄", x: 622.5, y: 133.5 },
  { island: "dragon", emoji: "🐉", x: 622.5, y: 291.5 },
  { island: "reef", emoji: "🐠", x: 470.5, y: 213.5 },
  { island: "lantern", emoji: "🏮", x: 622.5, y: 213.5 },
  { island: "pebble", emoji: "🪨", x: 470.5, y: 291.5 },
  { island: "rainbow", emoji: "🌈", x: 787.5, y: 310.5 },
  { island: "sunset", emoji: "🌅", x: -31.5, y: 299.5 },
  { island: "starfall", emoji: "⭐", x: 250.5, y: -100.5 },
  { island: "meteor", emoji: "☄️", x: 62.5, y: -89.5 },
  { island: "mithril", emoji: "🔷", x: 442.5, y: -89.5 },
  { island: "aurora", emoji: "🌌", x: 62.5, y: -209.5 },
  { island: "skyreach", emoji: "🪽", x: 252.5, y: -209.5 },
  { island: "comet", emoji: "💫", x: 442.5, y: -209.5 },
  { island: "glacier", emoji: "🧊", x: 62.5, y: -329.5 },
  { island: "starpeak", emoji: "🌟", x: 252.5, y: -329.5 },
  { island: "frostfire", emoji: "🔥", x: 442.5, y: -329.5 },
  { island: "cloud", emoji: "☁️", x: -297.5, y: 60.5 },
  { island: "candy", emoji: "🍭", x: -147.5, y: 60.5 },
  { island: "jungle", emoji: "🌴", x: -297.5, y: 180.5 },
  { island: "volcano", emoji: "🌋", x: -147.5, y: 180.5 },
  { island: "desert", emoji: "🏜", x: -297.5, y: 300.5 },
  { island: "crystal", emoji: "💎", x: -147.5, y: 300.5 },
  { island: "pirate", emoji: "🏴‍☠️", x: -297.5, y: 420.5 },
  { island: "moon", emoji: "🌙", x: -147.5, y: 420.5 },
  { island: "carnival", emoji: "🎡", x: 108.5, y: 523.5 },
  { island: "derby", emoji: "🐎", x: 145.5, y: 442.5 },
  { island: "splash", emoji: "🌊", x: 337.5, y: 302.5 },
  { island: "play", emoji: "⚽", x: 337.5, y: 213.5 },
] as Array<{ island: IslandId; emoji: string; x: number; y: number }>).map(farMoved);

/** Training Isle's practice dummies: hit them all you like, they never fight back. */
export const TRAINING_DUMMIES = [
  { x: 151, y: 238 }, { x: 155, y: 236 }, { x: 159, y: 238 },
  { x: 151, y: 243 }, { x: 155, y: 241 }, { x: 159, y: 243 },
];

const villager = (x: number, y: number, def: Omit<NpcDef, "x" | "y">): NpcDef => ({ ...at(x, y), ...def });

export const NPCS: NpcDef[] = ([
  // Greenmeadow
  villager(6, 20, { look: "wizard" }),
  villager(20, 20, { look: "elder" }),
  villager(33, 56, { look: "girl", name: "Market Keeper", activity: "shopkeeper" }),
  villager(52, 20, { look: "villagerA" }),
  villager(68, 20, { look: "villagerB" }),
  villager(30, 36, { look: "girl" }),
  villager(20, 36, { look: "elder" }),
  villager(36, 36, { look: "villagerA" }),
  villager(52, 36, { look: "wizard" }),
  villager(68, 36, { look: "villagerB" }),
  villager(6, 55, { look: "girl" }),
  villager(36, 62, { look: "villagerA" }),
  { x: POND.x - 0.6, y: POND_CENTER.y - 0.25, look: "villagerB", name: "Finn", activity: "fishing" },
  { x: POND_CENTER.x - 0.5, y: POND.y - 0.55, look: "elder", name: "Old Brook", activity: "fishing", questId: "brookFood" },
  villager(76, 55, { look: "villagerA", name: "Meadow Guide", activity: "chopping", questId: "meadowWood" }),
  villager(33, 108, {
    look: "villagerA", name: "Farmer Hale", activity: "idle", questId: "farmFood",
    lines: [
      "Welcome to the south farm! Wheat, cabbages and pumpkins this year.",
      "The windmill grinds our flour. Mind the sheep, they wander.",
    ],
  }),
  villager(45, 143, {
    look: "elder", name: "Miner Dell", activity: "idle", questId: "minerRocks",
    lines: [
      "This is the old Greenmeadow mine.",
      "Loose rocks lie all around the entrance. Pick them up, they make fine throwing stones.",
    ],
  }),
  villager(50, 100, {
    look: "girl", name: "Shepherd Wren", activity: "idle", questId: "wrenWood",
    lines: [
      "These are my sheep and chickens.",
      "They're safe inside the fence, but goblins come out after dark.",
    ],
  }),
  villager(44, 80, {
    look: "wizard", name: "Bridge Sage", questId: "sageEmerald",
    lines: [
      "Bridges lead from Greenmeadow to all eight outer islands. One starts at the north tip, and one at the south tip.",
      "Press M to see the whole world map.",
    ],
  }),

  // Hearth Isle
  { x: 36, y: 44, look: "girl", name: "Island Gardener", lines: ["Hearth Isle has the best flower beds in the sea.", "The houses here are open; step inside and say hello."] },
  { x: 47, y: 45, look: "villagerB", name: "Potter Jun", activity: "idle", questId: "potterRocks", lines: ["I fire my pots in the stone house kiln.", "Greenmeadow is just over the bridge to the east."] },
  { x: 22, y: 45, look: "elder", name: "Granny Fern", questId: "fernBonfire", lines: ["I've lived on Hearth Isle all my life.", "On clear nights you can see both lighthouses from here."] },
  { x: 44, y: 55, look: "villagerA" },

  // North Light
  { x: 265, y: 41, look: "elder", name: "Lighthouse Keeper", questId: "lighthouseWood" },
  { x: 274, y: 50, look: "wizard", name: "Stargazer Nim", lines: ["The North Light guides the boats home.", "Its beam sweeps the sea all night long."] },

  // Harvest Isle
  { x: 42, y: 142, look: "girl", name: "Farmer Tilly", activity: "idle", questId: "tillyFish", lines: ["Harvest Isle feeds half of Greenmeadow!", "Come back at harvest time, the pumpkins get huge."] },
  { x: 24, y: 133, look: "villagerA", name: "Farmhand Bo", lines: ["Up at dawn, in bed at dusk. That's farm life.", "The farmhouse chest has something for travelers."] },

  // Tidewatch
  { x: 296, y: 132, look: "villagerA", name: "Tidewatch Fisher", activity: "idle", questId: "islandFish" },
  { x: 259, y: 131, look: "villagerB", name: "Bridge Warden", lines: ["Welcome to Tidewatch!", "Walk out on the pier and you'll find our fisher."] },
  { x: 277, y: 136, look: "girl", name: "Net-mender Pia", lines: ["These nets won't fix themselves.", "The sea's calm today. Good fishing weather."] },

  // Whisperwood
  {
    x: 41, y: 217, look: "villagerB", name: "Ranger Ash", activity: "idle", questId: "ashWood",
    lines: [
      "Welcome to Whisperwood. That's my tree house up there.",
      "Climb the ladder if you need a rest. There's a bed, and a chest you can keep things in.",
    ],
  },

  // South Light
  { x: 272, y: 216, look: "elder", name: "Keeper Gale", activity: "idle", questId: "galeRocks", lines: ["The South Light has burned for a hundred years.", "I keep the lamp lit and the gulls away."] },
  // Quest people around the islands
  { x: 284, y: 124, look: "girl", name: "Diver Pearl", activity: "idle", questId: "pearlFish", lines: ["The reef around Tidewatch is full of turtles.", "Walk the beach, sometimes shells wash up."] },
  { x: 50, y: 124, look: "villagerB", name: "Sandcastle Sam", activity: "idle", questId: "samRocks", lines: ["Sand everywhere! It's the best.", "Harvest Isle has the sunniest beach in the sea."] },
  { x: 53, y: 40, look: "elder", name: "Smith Cinder", activity: "idle", questId: "cinderWood", lines: ["I make tools for all of Hearth Isle.", "Hot work, smithing. Hot, hot work."] },
  villager(48, 82, { look: "girl", name: "Jeweler Opal", activity: "idle", questId: "opalGold", lines: ["Gold, emeralds... I love anything that sparkles.", "Watch out for fool's gold. It's shiny, but it isn't worth much."] }),

  // Crown Isle (where the north bridges meet; it doesn't move)
  { x: 158, y: 22, look: "girl", name: "Juniper", lines: ["This is my home! My dad and my uncle live here too.", "All the north bridges meet right here at Crown Isle."] },
  { x: 147, y: 21, look: "villagerA", name: "Juniper's Dad", activity: "chopping", lines: ["Just practicing my chopping on this old log.", "I never chop the real trees. They keep our home shady."] },
  { x: 164, y: 25, look: "villagerB", name: "Uncle Rowe", activity: "fishing", fishAt: { x: 170, y: 25 }, lines: ["I've been fishing here all morning.", "Not a single bite. I don't think there are any fish here, ha!"] },

  // Training Isle
  { x: 147, y: 234, look: "villagerA", name: "Coach Bram", activity: "idle", lines: ["Welcome to Training Isle! Hit the dummies to practice.", "Try your sword, then hold SPACE for a spin attack. The dummies never fight back."] },
  { x: 265, y: 219, look: "villagerA", name: "Gull Watcher Tam", questId: "tamFood", lines: ["Count the gulls with me! I'm up to forty.", "This is the quietest island in the sea."] },
] as NpcDef[]).map(moved).concat(([
  // The far islands (written at their old spots; farMoved puts them where the islands are now)
  { x: 612, y: 52, look: "elder", name: "Captain Marlo", activity: "idle", questId: "marloFish", lines: ["Whale Rock is named for the big whales that swim past.", "I sailed every sea before I settled here."] },
  { x: 627, y: 52, look: "girl", name: "Lookout Kit", activity: "idle", questId: "kitFeather", lines: ["I watch for whales from the cliffs.", "Sometimes I see a hundred gulls at once!"] },
  { x: 462, y: 51, look: "villagerA", name: "Snow Hermit Bjorn", activity: "idle", questId: "bjornCoal", lines: ["Brr! Frostpeak is the coldest island in the sea.", "A good coal fire keeps the frost away."] },
  { x: 477, y: 51, look: "girl", name: "Ice Carver Yuki", activity: "idle", questId: "yukiCrystal", lines: ["I carve statues out of ice.", "Crystals make the best eyes for my ice owls."] },
  { x: 469, y: 53, look: "villagerB", name: "Blacksmith Brann", activity: "shopkeeper" },
  { x: 462, y: 131, look: "wizard", name: "Sundial Keeper Sol", activity: "idle", questId: "solCopper", lines: ["The big sundial tells the time for every island.", "It's made of shiny copper."] },
  { x: 469, y: 133, look: "villagerA", name: "Fruit Seller Mango", activity: "shopkeeper" },
  { x: 477, y: 131, look: "girl", name: "Tinker Dot", activity: "idle", questId: "dotIron", lines: ["I build little wind-up birds.", "Iron makes the best springs."] },
  { x: 612, y: 131, look: "elder", name: "Toad Doctor Fen", activity: "idle", questId: "fenSilk", lines: ["The toads here sing all night long.", "Spider silk makes perfect bandages for toads."] },
  { x: 619, y: 133, look: "girl", name: "Potion Brewer Hazel", activity: "shopkeeper" },
  { x: 627, y: 131, look: "villagerB", name: "Picker Pip", activity: "idle", questId: "pipFood", lines: ["I pick the mushrooms. The SAFE ones!", "Never eat a purple mushroom."] },
  { x: 612, y: 289, look: "wizard", name: "Dragon Keeper Ignis", activity: "idle", questId: "ignisIron", lines: ["A real dragon slept here long ago.", "I'm building an iron gate in case it ever comes back."] },
  { x: 619, y: 291, look: "girl", name: "Gem Trader Zara", activity: "shopkeeper" },
  { x: 627, y: 289, look: "elder", name: "Old Knight Galen", activity: "idle", questId: "galenBone", lines: ["I fought a hundred skeletons in my day.", "Bring me their bones and I'll tell you a story."] },
  { x: 462, y: 211, look: "girl", name: "Reef Diver Coral", activity: "idle", questId: "coralShell", lines: ["The reef is full of colors under the water.", "I collect the prettiest shells."] },
  { x: 477, y: 211, look: "villagerA", name: "Turtle Friend Tess", activity: "idle", questId: "tessFish", lines: ["The baby turtles are hungry today.", "Turtles can live for a hundred years!"] },
  { x: 612, y: 211, look: "villagerB", name: "Lamplighter Lumi", activity: "idle", questId: "lumiCoal", lines: ["I light every lantern on the island each night.", "Coal keeps them glowing till morning."] },
  { x: 627, y: 211, look: "girl", name: "Glassblower Vitra", activity: "idle", questId: "vitraRock", lines: ["I melt sand and stone into glass.", "My lanterns light up the whole sea."] },
  { x: 619, y: 213, look: "elder", name: "Lantern Shopkeeper Wick", activity: "shopkeeper" },
  { x: 462, y: 289, look: "villagerA", name: "Stone Skipper Rocco", activity: "idle", questId: "roccoRock", lines: ["My record is twelve skips!", "The flattest stones are on Pebble Cove."] },
  { x: 477, y: 289, look: "girl", name: "Treasure Hunter Jade", activity: "idle", questId: "jadeGold", lines: ["I dig for buried treasure all over the islands.", "Gold is my favorite thing in the world."] },
  // Dragon Village (already in place)
  { x: 646, y: 408, look: "villagerB", name: "Dragon Trader Drake", activity: "shopkeeper" },
  { x: 630, y: 405, look: "villagerA", name: "Blacksmith Ember", activity: "idle", lines: ["I forge armor that can stop a dragon's bite!", "Drake sells the best upgrades in all of Dragonvale."] },
  { x: 690, y: 405, look: "girl", name: "Dragon Rider Kai", activity: "idle", lines: ["One day I'll ride a real dragon.", "Welcome to Dragon Village, the biggest village in Dragonvale!"] },
  { x: 640, y: 472, look: "girl", name: "Tiny Tilda", lines: ["I found a dragon scale once! Or maybe a rock.", "Race you around the village!"] },
  { x: 675, y: 472, look: "elder", name: "Grandma Rosa", lines: ["I've lived in Dragon Village my whole life.", "Stay away from the Dragon's Lair, dear. Or bring lots of potions."] },
  // Starfall Village (already in place)
  { x: 246, y: -104, look: "elder", name: "Mayor Polaris", activity: "idle", lines: ["Welcome to Starfall Village, the top of the world!", "Stars fall on these islands. Their shards are very rare."] },
  { x: 238, y: -110, look: "villagerA", name: "Watcher Orion", activity: "idle", lines: ["The long bridge south takes you to North Light and the Meadowlands.", "Nova at the Star Forge makes the best armor in the world."] },
  { x: 265, y: -109, look: "girl", name: "Little Luna", activity: "idle", lines: ["I make wishes on every falling star!", "Mithril Peaks is east, Meteor Crater is west."] },
  { x: 270, y: -98, look: "villagerB", name: "Snowball Sam", lines: ["Brrr! It's chilly up north.", "Want to build a snow fort?"] },
  // Sunset Village (already in place)
  { x: -36, y: 296, look: "elder", name: "Mayor Dusk", activity: "idle", lines: ["Welcome to Sunset Village, the heart of the Sunset Isles!", "Every evening the whole sky turns orange and pink."] },
  { x: -26, y: 303, look: "girl", name: "Shell Seller Shelly", activity: "shopkeeper" },
  { x: -44, y: 290, look: "villagerA", name: "Watchman Rook", activity: "idle", lines: ["I watch the sun go down every night from here.", "The bridge west takes you to Crystal Isle."] },
  { x: -17, y: 291, look: "villagerB", name: "Fisher Finn Jr.", activity: "idle", lines: ["My grandpa is Old Sailor Finn, out on Whale Rock!", "The fish are huge out west."] },
  { x: -52, y: 300, look: "girl", name: "Daisy", lines: ["Have you seen the volcano? It's so cool!", "Candy Isle is my favorite. Yum!"] },
  { x: -12, y: 302, look: "villagerA", name: "Max", lines: ["I'm not scared of the Moon Crypt. Okay, maybe a little.", "Race you to the warp stone!"] },
  // Starter Village
  { x: 326, y: 391, look: "elder", name: "Village Chief Oren", activity: "idle", questId: "orenWood", lines: ["Welcome to the Starter Village, the biggest village in the sea!", "The warp stone in the square can take you to every island."] },
  { x: 336, y: 398, look: "girl", name: "Baker Bea", activity: "shopkeeper" },
  { x: 318, y: 385, look: "villagerA", name: "Guard Rex", activity: "idle", questId: "rexBone", lines: ["I keep the village safe at night.", "Skeletons don't scare me. Much."] },
  { x: 345, y: 386, look: "villagerB", name: "Farmer Joe", activity: "idle", lines: ["Starter Isle has the best soil in the sea.", "Huge island, huh? You could walk all day out there."] },
  { x: 310, y: 395, look: "girl", name: "Lily", lines: ["Race you to the warp stone!", "I'm going to be an explorer when I grow up."] },
  { x: 350, y: 397, look: "villagerA", name: "Timmy", lines: ["Have you been to Dragon's Rest? I'm scared of dragons.", "My mom makes the best pies."] },
] as NpcDef[]).map(farMoved), farFolk());

/** Someone in front of each new far-island house, with something to say. */
function farFolk(): NpcDef[] {
  const folk: Record<string, Array<[Look, string, string[], SideQuestKey?]>> = {
    frost: [["villagerB", "Skier Sven", ["I ski down every hill on this island!", "Watch out for the slippery ice."]], ["girl", "Snowflake Nora", ["No two snowflakes are the same. I've checked!", "Cocoa tastes best on Frostpeak."]]],
    whale: [["elder", "Old Sailor Finn", ["That big skeleton? A whale washed up here long ago.", "I've sailed past every island you can see."]], ["villagerA", "Net Mender Bo", ["I fix the fishing nets all day.", "The puffins steal my fish when I'm not looking."]]],
    sunstone: [["girl", "Sunflower Sunny", ["My sunflowers always turn to face the sun.", "It's always warm on Sunstone Isle."]], ["villagerB", "Palm Climber Raj", ["I can climb a palm tree in ten seconds!", "Coconuts? Not today, sorry."]]],
    marsh: [["wizard", "Mushroom Sage Moro", ["Never eat a mushroom you don't know.", "The glowing ones light up at night."]], ["girl", "Frog Catcher Lulu", ["I catch frogs and then let them go.", "Ribbit! That's frog for hello."]]],
    reef: [["villagerA", "Snorkel Sam", ["There are fish of every color down there!", "Coral is alive, so don't step on it."]], ["girl", "Beach Bella", ["My umbrella keeps the sun off.", "Want to build a sandcastle?"]]],
    lantern: [["elder", "Lamp Maker Ada", ["I made every lamp on this island.", "At night the whole island glows."]], ["villagerB", "Night Owl Ned", ["I stay up all night watching the lanterns.", "Shh, I'm sleepy in the daytime."]]],
    pebble: [["villagerA", "Rock Stacker Rudy", ["My tallest rock tower had nine stones!", "Balance is everything."]], ["girl", "Pebble Pia", ["I collect the smoothest pebbles.", "This one looks like a heart!"]]],
    rainbow: [["girl", "Painter Iris", ["I paint with every color of the rainbow.", "Red, orange, yellow, green, blue, purple!"]], ["villagerA", "Kite Flyer Kip", ["The wind here is perfect for kites.", "Mine got stuck in a tree once. Twice, actually."]]],
    meteor: [["villagerB", "Stargazer Rigel", ["A falling star made this crater!", "Break the boulders here: some have Star Shards inside."], "rigelMeteor"], ["girl", "Crater Kid Vega", ["I found a glowing rock once. Mom says it's a Star Shard!", "Star Shards sparkle in the dark."], "vegaStone"]],
    mithril: [["elder", "Old Miner Grum", ["Mithril is lighter than a feather and stronger than iron.", "Mine the boulders on these peaks to find it."], "grumMithril"], ["villagerA", "Climber Peak", ["I've climbed every peak up here. Twice!", "The view from the top is amazing."], "peakFood"]],
    aurora: [["wizard", "Light Weaver Aura", ["At night the sky glows green and purple here.", "That's the aurora. Isn't it beautiful?"], "auraGem"], ["girl", "Snow Fox Kiki", ["I have a pet snow fox. He's shy.", "Shh, he's hiding behind that tree."], "kikiFish"]],
    skyreach: [["villagerB", "Cloud Keeper Zephyr", ["Skyreach is the highest island in the world.", "On a clear day you can see Greenmeadow way down south."], "zephyrFeather"], ["girl", "Wing Rider Skye", ["I want to fly like the birds up here.", "Have you seen the hawks? They're huge!"], "skyeSilk"]],
    glacier: [["villagerB", "Ice Guard Bjorn Jr.", ["Glacier Gate is the coldest place in the world.", "Wear something warm, or at least a hat!"], "bjornJrCoal"], ["girl", "Penguin Pal Pippa", ["The penguins here love fish.", "Waddle waddle!"], "pippaFish"]],
    starpeak: [["wizard", "Star Sage Celeste", ["Star Peak is closer to the stars than anywhere.", "Every dungeon up north guards Star Shards."], "celesteShard"], ["villagerA", "Telescope Tom", ["With my telescope I can see the moon's craters!", "Want a look? Oops, it's daytime."], "tomCrystal"]],
    frostfire: [["villagerB", "Fire Dancer Flint", ["Ice AND fire on one island. Weird, right?", "The hot springs keep us warm."], "flintIron"], ["girl", "Ember Ivy", ["I toast marshmallows on the frostfire vents.", "Careful, they're hot!"], "ivyBone"]],
    comet: [["villagerA", "Comet Chaser Halley", ["A comet zooms past here every hundred years.", "I'm waiting for the next one. Only 97 years to go!"], "halleyShard"], ["elder", "Star Sailor Nova Sr.", ["My grandchild runs the Star Forge in Starfall Village.", "Tell Nova I said hi!"], "novaWood"]],
    cloud: [["villagerA", "Sky Captain Nimbus", ["Up here, you can touch the clouds!", "My airship needs feathers for its sails."], "nimbusFeather"], ["girl", "Kite Maker Breeze", ["The wind never stops on Cloud Peak.", "Silk makes the strongest kite strings."], "breezeSilk"]],
    candy: [["girl", "Candy Maker Coco", ["Everything here smells like sugar!", "Candy apples are my favorite thing to make."], "cocoApple"], ["villagerB", "Gumdrop Gus", ["I ate a gumdrop as big as my head once.", "I get SO hungry making candy all day."], "gusFood"]],
    jungle: [["villagerB", "Explorer Indy", ["I've explored every jungle in the world. Well, two.", "The Snake Temple is full of traps!"], "indyWood"], ["girl", "Parrot Keeper Polly", ["Polly want a cracker? That's my parrot's name too.", "My parrots love colorful feathers."], "pollyFeather"]],
    volcano: [["villagerA", "Fire Keeper Blaze", ["The volcano rumbles when it's hungry.", "Don't touch the glowing rocks. Trust me."], "blazeCoal"], ["elder", "Lava Smith Magnus", ["I forge my swords in real lava!", "Only the bravest go into the Magma Depths."], "magnusIron"]],
    desert: [["villagerB", "Camel Rider Zed", ["My camel can walk for days without water.", "Fish? In the desert? Yes please!"], "zedFish"], ["wizard", "Tomb Digger Tut", ["The Sand Tomb is older than the islands.", "Skeletons guard every corner down there."], "tutBone"]],
    crystal: [["girl", "Gem Cutter Gemma", ["Every crystal here sparkles a different color.", "Hold one up to the sun. Pretty!"], "gemmaCrystal"], ["villagerA", "Jeweler Ruby", ["I make crowns and rings for the whole world.", "Gold is my favorite thing ever."], "rubyGold"]],
    pirate: [["elder", "Captain Redbeard", ["Arr! Welcome to Pirate Cove, matey!", "Me treasure chest is looking a bit empty."], "redbeardGold"], ["girl", "Shipwright Sally", ["I build the fastest pirate ships around.", "A good ship needs a LOT of wood."], "sallyWood"]],
    moon: [["wizard", "Stargazer Luna", ["The moon is always full on Moonlight Isle.", "Emeralds glow green under the moonlight."], "lunaEmerald"], ["villagerB", "Night Fisher Orion", ["The best fish only bite at night.", "Shh, you'll scare them away!"], "orionFish"]],
    dragon: [["wizard", "Dragon Scholar Wyn", ["The statue shows the dragon that slept here.", "The glowing rocks are still warm from dragon fire."]], ["villagerB", "Brave Knight Tam", ["I'm not scared of dragons. Well, maybe a little.", "The Dragon's Lair is the hardest dungeon of all."]]],
  };
  const out: NpcDef[] = [];
  for (const id of HOUSE_IDS) {
    for (const [k, side] of (["west", "east"] as const).entries()) {
      const house = ISLAND_BUILDINGS.find((b) => b.id === `${id}-${side}`)!;
      const [look, name, lines, questId] = folk[id][k];
      out.push({ x: house.x + BUILDING_DOOR_COL + 2.5, y: house.y + BUILDING_DEPTH + 2, look, name, activity: "idle", lines, ...(questId ? { questId } : {}) });
    }
  }
  return out;
}

export function defaultNpcName(look: Look): string {
  return look === "elder" ? "Elder Moss" : look === "wizard" ? "Green Seer" : look === "girl" ? "Mira" : "Rowan";
}

export function defaultNpcLines(look: Look): string[] {
  if (look === "wizard") return ["The old forest is awake today.", "Stay on the village paths and you will be welcome."];
  if (look === "elder") return ["Good to see a young traveler.", "There are many warm houses beyond the green."];
  if (look === "girl") return ["Hello! I am gathering flowers for the village.", "You can come inside the houses through their doors."];
  return ["Welcome to Greenmeadow.", "The market stalls are open; stop by for a visit."];
}

/** Walk-in shop buildings: the sign over the door, and who works inside. */
export const SHOP_BUILDINGS: Record<string, { sign: string; keeper: string; look: Look }> = {
  "grand-bazaar": { sign: "GRAND BAZAAR", keeper: "Trader Tobias", look: "villagerB" },
  "set-bazaar": { sign: "SET BAZAAR", keeper: "Outfitter Olivia", look: "girl" },
  "star-forge": { sign: "STAR FORGE", keeper: "Star Smith Nova", look: "wizard" },
};

/** The Set Bazaar's door (Sunset Village), for the map. */
export const SET_BAZAAR_DOOR = { x: -24 + BUILDING_DOOR_COL + 0.5, y: 277 + BUILDING_DEPTH };

/** The Grand Bazaar's door, for the map. */
export const BAZAAR_DOOR = { x: 338 + BUILDING_DOOR_COL + 0.5, y: 372 + BUILDING_DEPTH };

/** The island shops' names, for their stall signs and the map. */
export const SHOP_NAMES: Record<string, string> = {
  "Baker Bea": "BAKERY",
  "Blacksmith Brann": "FORGE",
  "Fruit Seller Mango": "FRUIT",
  "Potion Brewer Hazel": "POTIONS",
  "Gem Trader Zara": "GEMS",
  "Lantern Shopkeeper Wick": "SUPPLIES",
  "Shell Seller Shelly": "SUNSET SHOP",
  "Dragon Trader Drake": "DRAGON SHOP",
};

/** A market stall just behind every island shopkeeper (the Market Keeper has the big MARKET). */
export const SHOP_STALLS = NPCS.filter((n) => n.activity === "shopkeeper" && n.name && SHOP_NAMES[n.name]).map((n) => ({
  name: SHOP_NAMES[n.name!],
  big: false,
  x: n.x,
  y: n.y - 1.4,
}));

// --- Island decorations ----------------------------------------------------------
// Things that make each island look like itself: ice crystals on Frostpeak, mushrooms
// in the marsh, lamps on Lantern Isle... Placed once, the same every game.

export type PropKind =
  | "snowman" | "iceCrystal" | "whaleBones" | "anchor" | "sundial" | "sunflower" | "palm"
  | "bigMushroom" | "toadstool" | "coral" | "umbrella" | "lampPost" | "paperLantern"
  | "cairn" | "rockPile" | "dragonStatue" | "lavaRock" | "well" | "flowerBed" | "bench" | "haystack";

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
}

const PROP_PLAN: Record<string, Array<[PropKind, number]>> = {
  frost: [["iceCrystal", 16]],
  whale: [["whaleBones", 1], ["anchor", 3], ["rockPile", 4]],
  sunstone: [["sundial", 1], ["sunflower", 14], ["palm", 6]],
  marsh: [["bigMushroom", 7], ["toadstool", 16]],
  reef: [["coral", 14], ["umbrella", 4]],
  lantern: [["lampPost", 10], ["paperLantern", 6]],
  pebble: [["cairn", 8], ["rockPile", 8]],
  dragon: [["dragonStatue", 1], ["lavaRock", 12], ["rockPile", 4]],
  cloud: [["iceCrystal", 8], ["cairn", 6], ["bench", 3]],
  candy: [["toadstool", 14], ["flowerBed", 10], ["umbrella", 4]],
  jungle: [["palm", 14], ["bigMushroom", 4], ["flowerBed", 4]],
  volcano: [["lavaRock", 16], ["rockPile", 8]],
  desert: [["sundial", 1], ["palm", 6], ["cairn", 8], ["rockPile", 6]],
  crystal: [["iceCrystal", 16], ["rockPile", 4]],
  pirate: [["whaleBones", 1], ["anchor", 4], ["palm", 8], ["umbrella", 3]],
  moon: [["lampPost", 8], ["paperLantern", 8], ["iceCrystal", 6]],
  rainbow: [["flowerBed", 14], ["paperLantern", 8], ["bench", 4], ["sunflower", 8]],
  starfall: [["well", 1], ["iceCrystal", 8], ["lampPost", 6], ["bench", 4]],
  meteor: [["rockPile", 10], ["lavaRock", 8], ["cairn", 4]],
  mithril: [["iceCrystal", 10], ["rockPile", 10], ["cairn", 4]],
  aurora: [["iceCrystal", 12], ["paperLantern", 6], ["flowerBed", 4]],
  skyreach: [["cairn", 8], ["bench", 3], ["iceCrystal", 6]],
  comet: [["anchor", 3], ["iceCrystal", 8], ["lampPost", 6]],
  glacier: [["iceCrystal", 16], ["rockPile", 4]],
  starpeak: [["cairn", 6], ["lampPost", 6], ["iceCrystal", 6]],
  frostfire: [["lavaRock", 10], ["iceCrystal", 10]],
  sunset: [["well", 1], ["flowerBed", 10], ["bench", 6], ["palm", 8]],
  starter: [["well", 1], ["flowerBed", 10], ["bench", 6], ["haystack", 6]],
};

/** How much room each kind needs (tiles from its middle). */
const PROP_SIZE: Partial<Record<PropKind, number>> = { whaleBones: 4, dragonStatue: 3, sundial: 2, well: 2, bigMushroom: 2, palm: 2, umbrella: 2 };

export const PROPS: Prop[] = (() => {
  // A tiny seeded random, so the islands look the same every time.
  let seed = 20261217;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const busy: Array<{ x: number; y: number; r: number }> = [];
  for (const b of ALL_BUILDINGS) busy.push({ x: b.x + BUILDING_WIDTH / 2, y: b.y + BUILDING_DEPTH / 2 + 1, r: 7.5 });
  for (const n of NPCS) busy.push({ x: n.x, y: n.y, r: 3 });
  for (const w of WARP_STONES) busy.push({ x: w.x, y: w.y, r: 4 });
  for (const d of DUNGEONS) busy.push({ x: d.x, y: d.y - 1, r: 8 });
  for (const st of SHOP_STALLS) busy.push({ x: st.x, y: st.y, r: 5 });
  for (const m of MINES) busy.push({ x: m.x, y: m.y - 2, r: 13 });
  const paths = getVillagePaths();
  const out: Prop[] = [];
  for (const [id, plan] of Object.entries(PROP_PLAN)) {
    const isle = ISLANDS.find((i) => i.id === id)!;
    for (const [kind, count] of plan) {
      const size = PROP_SIZE[kind] ?? 1;
      let placed = 0;
      // The big one-of-a-kind pieces sit near the middle; the rest anywhere on the island.
      const reach = count === 1 ? 0.45 : 0.85;
      for (let tries = 0; tries < 400 && placed < count; tries++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * reach;
        const x = Math.round(isle.x + Math.cos(a) * d * isle.radiusX) + 0.5;
        const y = Math.round(isle.y + Math.sin(a) * d * isle.radiusY) + 0.5;
        let ok = true;
        for (let dy = -size; dy <= size && ok; dy++) for (let dx = -size; dx <= size && ok; dx++) {
          const tx = Math.floor(x) + dx;
          const ty = Math.floor(y) + dy;
          if (!isIslandTile(tx, ty) || isCoastTile(tx, ty) || isBridgeTile(tx, ty)) ok = false;
        }
        if (!ok) continue;
        if (busy.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + size)) continue;
        if (paths.some((p) => x > p.x - size - 1 && x < p.x + p.width + size + 1 && y > p.y - size - 1 && y < p.y + p.height + size + 1)) continue;
        busy.push({ x, y, r: size + 1.5 });
        out.push({ kind, x, y });
        placed++;
      }
    }
  }
  return out;
})();
