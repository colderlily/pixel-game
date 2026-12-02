import Phaser from "phaser";
import { getCoins } from "./economy";
import { getGameProgressSnapshot, restoreGameProgress } from "./gameState";
import { INVENTORY_ITEMS, readInventory } from "./inventory";

const SAVE_KEY = "pixel-game-save-v1";

export interface SavedPlayerState {
  x: number;
  y: number;
  hp: number;
  kills: number;
}

interface SaveData {
  version: 1;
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
  registry: Phaser.Data.DataManager,
  player: SavedPlayerState,
): string {
  try {
    const data: SaveData = {
      version: 1,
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

export function loadSavedGame(
  registry: Phaser.Data.DataManager,
): { player: SavedPlayerState | null; status: string } {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { player: null, status: "No saved game yet." };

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

    return { player: parsed.player, status: "Saved game loaded." };
  } catch (error) {
    console.error("Could not load saved game progress.", error);
    return { player: null, status: "Saved game could not be loaded." };
  }
}
