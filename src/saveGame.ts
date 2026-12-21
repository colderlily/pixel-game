import type { RegistryLike } from "./core/registry";
import { getCoins } from "./economy";
import { getGameProgressSnapshot, movePlayerHouses, restoreGameProgress } from "./gameState";
import { INVENTORY_ITEMS, readInventory } from "./inventory";
import { MAP_VERSION, oldMapShift, WORLD_SHIFT } from "./world/layout";

const SAVE_KEY = "pixel-game-save-v1";

export interface SavedPlayerState {
  x: number;
  y: number;
  hp: number;
  kills: number;
}

interface SaveData {
  version: 1;
  /** When this save was written (ms since 1970), so an older tab never overwrites a newer save. */
  savedAt?: number;
  /** Missing in saves made before the seven-island map. */
  mapVersion?: number;
  player: SavedPlayerState;
  inventory: unknown;
  coins: unknown;
  selectedItemIndex: unknown;
  armorEquipped: unknown;
  shieldRaised: unknown;
  claimedChests: unknown;
  houseStorage: unknown;
  starterToolsGranted: unknown;
  starterSwordGranted: unknown;
  starterShieldGranted: unknown;
  equipmentInventoryMigrated: unknown;
  progress: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSavedPlayer(value: unknown): value is SavedPlayerState {
  if (!isRecord(value)) return false;
  return ["x", "y", "hp", "kills"].every(
    (key) => typeof value[key] === "number" && Number.isFinite(value[key]),
  );
}

export function saveGame(
  registry: RegistryLike,
  player: SavedPlayerState,
): string {
  try {
    const data: SaveData = {
      version: 1,
      savedAt: Date.now(),
      mapVersion: MAP_VERSION,
      player,
      inventory: readInventory(registry.get("inventory")),
      coins: getCoins(registry.get("coins")),
      selectedItemIndex: registry.get("selectedItemIndex"),
      armorEquipped: registry.get("armorEquipped"),
      shieldRaised: registry.get("shieldRaised"),
      claimedChests: registry.get("claimedChests"),
      houseStorage: registry.get("houseStorage"),
      starterToolsGranted: registry.get("starterToolsGranted"),
      starterSwordGranted: registry.get("starterSwordGranted"),
      starterShieldGranted: registry.get("starterShieldGranted"),
      equipmentInventoryMigrated: registry.get("equipmentInventoryMigrated") === true,
      progress: getGameProgressSnapshot(),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return `Game saved at ${new Date().toLocaleTimeString()}.`;
  } catch (error) {
    console.error("Could not save game progress.", error);
    return "Save failed. Check your browser storage settings.";
  }
}

/** When the save in this browser was last written, or 0 if there is none. */
export function savedAt(): number {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) && typeof parsed.savedAt === "number" ? parsed.savedAt : 0;
  } catch {
    return 0;
  }
}

export function loadSavedGame(
  registry: RegistryLike,
): { player: SavedPlayerState | null; status: string; mapVersion?: number } {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { player: null, status: "No saved game yet." };

    // Keep a copy of every save we open, so progress can always be brought back.
    try { window.localStorage.setItem(`${SAVE_KEY}-backup`, raw); } catch { /* full */ }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !isSavedPlayer(parsed.player)) {
      return { player: null, status: "Saved game data is invalid." };
    }

    registry.set("inventory", readInventory(parsed.inventory));
    registry.set("coins", getCoins(parsed.coins));
    const selectedItemIndex = parsed.selectedItemIndex;
    registry.set(
      "selectedItemIndex",
      typeof selectedItemIndex === "number" &&
        Number.isInteger(selectedItemIndex) &&
        selectedItemIndex >= 0 &&
        selectedItemIndex < INVENTORY_ITEMS.length
        ? selectedItemIndex
        : 1,
    );
    registry.set("armorEquipped", parsed.armorEquipped === true);
    registry.set("shieldRaised", parsed.shieldRaised === true);
    registry.set(
      "claimedChests",
      Array.isArray(parsed.claimedChests)
        ? parsed.claimedChests.filter((id): id is string => typeof id === "string")
        : [],
    );
    registry.set("houseStorage", isRecord(parsed.houseStorage) ? parsed.houseStorage : {});
    registry.set("starterToolsGranted", parsed.starterToolsGranted === true);
    registry.set("starterSwordGranted", parsed.starterSwordGranted === true);
    registry.set("starterShieldGranted", parsed.starterShieldGranted === true);
    registry.set("equipmentInventoryMigrated", parsed.equipmentInventoryMigrated === true);
    restoreGameProgress(parsed.progress);

    const mapVersion = typeof parsed.mapVersion === "number" ? parsed.mapVersion : 1;
    // Saved before the world grew: slide built houses over with everything else.
    if (mapVersion < MAP_VERSION) {
      const shift = oldMapShift(mapVersion) ?? { x: WORLD_SHIFT.x, y: WORLD_SHIFT.y };
      movePlayerHouses(shift.x, shift.y);
    }
    return { player: parsed.player, status: "Saved game loaded.", mapVersion };
  } catch (error) {
    console.error("Could not load saved game progress.", error);
    return { player: null, status: "Saved game could not be loaded." };
  }
}
