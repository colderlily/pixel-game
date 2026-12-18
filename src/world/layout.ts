// The world map. Everything is written in layoutDesign.ts at its "design" spot;
// this file slides it all over by WORLD_SHIFT so the world has room on every
// side (and the far west islands, written at negative x, land inside the map).
// Everything the game uses comes from here, already moved into place.

import * as D from "./layoutDesign";
import type { BuildingSpot, Island, NpcDef, TileRect } from "./layoutDesign";

export * from "./layoutDesign";

const SX = D.WORLD_SHIFT.x;
const SY = D.WORLD_SHIFT.y;

/** A copy of a design thing, moved into the world (anything with an x and y moves; so does a farm's gateX). */
function shifted<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => shifted(v)) as T;
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = typeof v === "object" ? shifted(v) : v;
  if (typeof out.x === "number" && typeof out.y === "number") {
    out.x = (out.x as number) + SX;
    out.y = (out.y as number) + SY;
  }
  if (typeof out.gateX === "number") out.gateX = (out.gateX as number) + SX;
  return out as T;
}

export const ISLANDS: Island[] = shifted(D.ISLANDS);
export const BRIDGES: TileRect[] = shifted(D.BRIDGES);
export const PIER: TileRect = BRIDGES[D.BRIDGES.indexOf(D.PIER)];

export const VILLAGE_BUILDINGS: BuildingSpot[] = shifted(D.VILLAGE_BUILDINGS);
export const ISLAND_BUILDINGS: BuildingSpot[] = shifted(D.ISLAND_BUILDINGS);
export const ALL_BUILDINGS = [...VILLAGE_BUILDINGS, ...ISLAND_BUILDINGS];

export const LIGHTHOUSES = shifted(D.LIGHTHOUSES);
export const TREEHOUSE = shifted(D.TREEHOUSE);
export const DOCK = shifted(D.DOCK);
export const POND = shifted(D.POND);
export const POND_CENTER = shifted(D.POND_CENTER);
export const CRAFTING_TABLE = shifted(D.CRAFTING_TABLE);
export const MARKET = shifted(D.MARKET);
export const HOME_SPAWN = shifted(D.HOME_SPAWN);
export const DEFAULT_SPAWN = shifted(D.DEFAULT_SPAWN);
export const SIGNPOST = shifted(D.SIGNPOST);
export const BALCONY = shifted(D.BALCONY);
export const BALCONY_STAIRS = shifted(D.BALCONY_STAIRS);
export const BALCONY_SIGN = shifted(D.BALCONY_SIGN);
export const STARTER_PATHS = shifted(D.STARTER_PATHS);
export const SOUTH_PATHS = shifted(D.SOUTH_PATHS);
export const FIELD_PLOTS = shifted(D.FIELD_PLOTS);
export const FARMS = shifted(D.FARMS);
export const WINDMILL = shifted(D.WINDMILL);
export const BARN = shifted(D.BARN);
export const PEN = shifted(D.PEN);
export const MINE = shifted(D.MINE);
export const MINES = shifted(D.MINES);
export const ROCK_SPOTS = shifted(D.ROCK_SPOTS);
export const DUNGEONS = shifted(D.DUNGEONS);
export const WARP_STONES = shifted(D.WARP_STONES);
export const TRAINING_DUMMIES = shifted(D.TRAINING_DUMMIES);
export const NPCS: NpcDef[] = shifted(D.NPCS);
export const BAZAAR_DOOR = shifted(D.BAZAAR_DOOR);
export const SET_BAZAAR_DOOR = shifted(D.SET_BAZAAR_DOOR);
export const SHOP_STALLS = shifted(D.SHOP_STALLS);
export const PROPS = shifted(D.PROPS);

// --- Tile questions, asked in world spots -----------------------------------------

export function isIslandTile(tileX: number, tileY: number): boolean {
  return D.isIslandTile(tileX - SX, tileY - SY);
}

export function isCoastTile(tileX: number, tileY: number): boolean {
  return D.isCoastTile(tileX - SX, tileY - SY);
}

export function islandAt(x: number, y: number): Island | undefined {
  const island = D.islandAt(x - SX, y - SY);
  return island && ISLANDS[D.ISLANDS.indexOf(island)];
}

export function isBridgeTile(tileX: number, tileY: number): boolean {
  return D.isBridgeTile(tileX - SX, tileY - SY);
}

export function isWaterTile(tileX: number, tileY: number): boolean {
  return D.isWaterTile(tileX - SX, tileY - SY);
}

export function isOverWaterBridge(tileX: number, tileY: number): boolean {
  return D.isOverWaterBridge(tileX - SX, tileY - SY);
}

export function isPondWater(tileX: number, tileY: number): boolean {
  return D.isPondWater(tileX - SX, tileY - SY);
}

export function getVillagePaths(): TileRect[] {
  return shifted(D.getVillagePaths());
}

export function getOpenGroundExclusions(): TileRect[] {
  return shifted(D.getOpenGroundExclusions());
}

export function isOpenGround(tileX: number, tileY: number, exclusions: TileRect[]): boolean {
  if (!isIslandTile(tileX, tileY) || isCoastTile(tileX, tileY) || isBridgeTile(tileX, tileY)) return false;
  const nearBuilding = ALL_BUILDINGS.some(
    (spot) =>
      tileX >= spot.x - 1 &&
      tileX <= spot.x + D.BUILDING_WIDTH + (D.isTwoStory(spot) ? 2 : 0) &&
      tileY >= spot.y - 1 &&
      tileY <= spot.y + D.BUILDING_DEPTH + (D.isTwoStory(spot) ? 1 : 0),
  );
  if (nearBuilding) return false;
  return !exclusions.some((r) => tileX >= r.x && tileX < r.x + r.width && tileY >= r.y && tileY < r.y + r.height);
}

/** How far a spot saved on an older map has to move to be in the same place now (or undefined: too old). */
export function oldMapShift(version: number | undefined): { x: number; y: number } | undefined {
  // Version 3: before the world grew. Version 4: before the Starfall Isles were added up north (the world was 40 rows shorter at the top).
  if (version === 3) return { x: SX, y: SY };
  if (version === 4) return { x: 0, y: SY - 40 };
  if (version === D.MAP_VERSION) return { x: 0, y: 0 };
  return undefined;
}
