import { ISLAND_SPECIES, buildBoat, type Species, buildPerson, type PersonRig
} from "../render/models";
import { playNote, playWhistle, playPop, playThunder, playHit } from "../sound";
import { setMusicMood, startMusic, toggleMusic } from "../music";
import { Juice } from "./juice";
import { SkyShow } from "../world/skyshow";
import { Underwater, type CatchKind } from "../world/underwater";
import { Kraken } from "../world/kraken";
import { buildGriffin } from "../render/griffin";
import { MORNING_SONG, NIGHT_SONG, OCARINA_NOTES, playOcarinaNote, playOcarinaSong } from "./ocarina";
import { getSeason, restoreClock, SEASON_DAYS, SEASON_EMOJI, setTimeOfDay, type SeasonName } from "../gameState";
import { addDaily, dailyChallenges, type DailyKind } from "../daily";
import { POTIONS } from "../inventory";
import { CAMERA_VIEW_NAMES, nextCameraView, settings } from "../settings";
import { Ambient } from "../world/ambient";
import { seasonGround, windTime } from "../render/wind";
import { Farm, GROW_SECONDS, MAX_CROPS } from "../world/farm";
import { getSavedCrops, isShadowKingBeaten, markShadowKingBeaten, setSavedCrops } from "../gameState";
import { addStat, checkTrophies, trophyLines, type TrophyFacts } from "../achievements";
import { addBossBeaten, foundBirdCount as trophyBirdCount, getBossesBeaten, questsFinished as trophyQuests } from "../gameState";
import * as THREE from "three";
import { Input, SLOT_KEYS } from "../core/input";
import { Registry } from "../core/registry";
import { clamp, distance, randomBetween, randomFloat, Rng } from "../core/rng";
import { changeCoins, getCoins } from "../economy";
import {
  addBonusMaxHp,
  advanceClock,
  BUILDING_COUNT,
  canSleepNow,
  claimChest,
  formatClock,
  getClock,
  foundBirdCount,
  getBirdNote,
  getGameProgressSnapshot,
  getElderQuest,
  setBirdNote,
  isBirdFound,
  markBirdFound,
  isBirdRewarded,
  markBirdRewarded,
  getMaxHp,
  getNightAmount,
  getSideQuest,
  isChestClaimed,
  markElderQuestCompleted,
  markElderQuestGiven,
  markSideQuestCompleted,
  markSideQuestGiven,
  SIDE_QUEST_IDS,
  addPerk,
  hasPerk,
  perkActive,
  togglePerk,
  PERKS,
  type PerkId,
  QUEST_KILL_TARGET,
  sleepUntilMorning,
  treasureFound,
  type SideQuestId,
} from "../gameState";
import {
  initHud,
  resetTransientHudLines,
  setHudLine,
  setHudLineVisible,
  setInventoryModalHandlers,
  setInventorySelectHandler,
  setBirdNoteHandler,
  setInventoryPageHandler,
  setNotebookHandler,
  setGearHandler,
  setItemUseHandler,
  type GearItem,
  type GearView,
  setSaveStatusText,
  type BirdJournal,
  updateHud,
  updateInventoryBar,
  updateInventoryModal,
  type HudLineOptions,
  type InventoryModalPage,
  INVENTORY_PAGES,
} from "../hud";
import {
  addInventoryItem,
  INVENTORY_ITEMS,
  isHandEquipment,
  readInventory,
  removeInventoryItem,
  swapEquippedItem,
  type Inventory,
  type InventoryItemId,
} from "../inventory";
import { boxMesh, mat, textSign } from "../render/voxel";
import { loadSavedGame, saveGame, savedAt } from "../saveGame";
import { playSpin, playChestOpen, playDoorOpen, playHeal, playQuestComplete, playSwing, playEnemyDeath } from "../sound";
import {
  bonfirePosition,
  buildBonfire,
  buildRock,
  buildWorld,
  groundHeightAt,
  isShaded,
  type Door,
  type LightSource,
  type RockResource,
  type WorldObjects,
} from "../world/buildWorld";
import {
  CRAFTING_TABLE,
  BALCONY,
  isCoastTile,
  PIER,
  BALCONY_SIGN,
  DEFAULT_SPAWN,
  HOME_SPAWN,
  ISLANDS,
  islandAt,
  TRAINING_DUMMIES,
  DUNGEONS,
  WARP_STONES,
  isBridgeTile,
  WEST_IDS,
  NORTH_IDS,
  oldMapShift,
  WORLD_SHIFT,
  isPondWater,
  isWaterTile,
  NPCS,
  POND,
  POND_CENTER,
  SAVE_SCALE,
  WORLD_COLS,
  WORLD_ROWS,
  isTwoStory,
} from "../world/layout";
import { drawMapMarks, drawMinimap } from "./minimap";
import { addTouchControls, TOUCH, type TouchControls } from "../core/touch";
import { animateChristmasTree, buildChristmasTree, buildPumpkins, type ChristmasTree } from "../world/seasonal";
import { isSeason, SEASON, todayKey } from "../seasons";
import { Collision } from "./collision";
import { BASIC_KINDS, ELITE_KINDS, Enemy, setMonsterLevel, type EnemyKind } from "./Enemy";
import { BIRD_EXPERT_HEARTS, BIRDS, buildBird, FEED_REWARD, JOURNAL_REWARD, type BirdInfo, type BirdModel } from "./birds";
import { hideBirdCard, MIN_NOTE_LENGTH, preloadBirdPhotos, setBinocularView, showBirdCard } from "./birdUi";
import { buildInterior, type InteriorRoom } from "./Interior";
import { buildDecor, DECOR, type DecorId } from "./decor";
import type { Solid } from "./collision";
import { Npc } from "./Npc";
import { Player } from "./Player";
import { installOcclusionFade, updateOcclusion } from "../render/occlusion";
import { addPlayerHouse, removePlayerHouse, playerLevel, swordLevel, getPlayerHouses, isPickaxeGranted, markPickaxeGranted } from "../gameState";
import { GEM_PRICES, HOUSE_ROCKS, HOUSE_WOOD } from "../inventory";
import { hideShop, showShop, type ShopPopup, type ShopSection, type ShopSlot, type ShopView } from "./shopUi";
import { hideChest, showChest, type ChestView } from "./chestUi";
import { activeSet, addSuit, ARMOR_SETS, SET_BONUS_BLOCK, setFor, type ArmorSet, ownsSuit, PLAIN_ARMOR_BLOCK, SUITS, wearSuit, wornSuit, type SuitId, type SuitInfo } from "../upgrades";
/** Shops that sell more than goods: which pages they have after BUY and SELL. */
type ShopPage = "BUY" | "SELL" | "UPGRADES" | "HATS" | "ARMOR" | "SETS";
import { hasUpgrade, isTrinketOn, MAX_PETS_OUT, petOut, PETS, petsOut, SHOES, toggleTrinket, togglePet, TRINKETS, wearShoes, wornShoes, type HatId, type UpgradeId } from "../upgrades";
import { addHat, addUpgrade, removeUpgrade, PRICE_UP, HATS, ownsHat, upgradeActive, upgradeCount, UPGRADES, wearHat, wornHat, type HatInfo, type UpgradeInfo } from "../upgrades";
import { getItemIconUrl, inventoryBarClearance } from "../hud";
import { playBuild, playPickaxe } from "../sound";
import { buildEndlessCave, buildPlayerHouse, UPPER_Y } from "../world/buildWorld";
import { ALL_BUILDINGS, BUILDING_DOOR_COL, BUILDING_DEPTH, BUILDING_WIDTH, getOpenGroundExclusions, getVillagePaths, isIslandTile, isOpenGround, MINES, type BuildingSpot } from "../world/layout";

/** A big rock you can break with the pickaxe. */
interface Boulder {
  x: number;
  z: number;
  mesh: THREE.Group;
  solid: import("./collision").Solid;
  hits: number;
  /** When a mined-out boulder grows back (0 = it's there). */
  respawnAt: number;
}
/** Pickaxe hits to break a boulder, and the rocks it gives. */
const BOULDER_HITS = 3;
/** A broken boulder gives 0 to 3 rocks: sometimes it just crumbles to dust. */
const BOULDER_ROCKS = [0, 0, 1, 1, 2, 2, 3];
const BOULDER_RESPAWN_MS = 90_000;

/** What the Market Keeper sells (keys 1-8) and buys (keys Q, W, E...). */
const SHOP_STOCK: Array<{ id: InventoryItemId; price: number; count: number }> = [
  { id: "food", price: 5, count: 1 },
  { id: "fishingRod", price: 15, count: 1 },
  { id: "axe", price: 20, count: 1 },
  { id: "pickaxe", price: 20, count: 1 },
  { id: "shield", price: 30, count: 1 },
  { id: "bow", price: 30, count: 1 },
  { id: "sword", price: 40, count: 1 },
  { id: "armor", price: 50, count: 1 },
  { id: "food", price: 20, count: 5 },
  { id: "wood", price: 15, count: 10 },
  { id: "rock", price: 25, count: 10 },
  { id: "fish", price: 12, count: 3 },
  { id: "seeds", price: 6, count: 3 },
];
/** Everything you can sell her (tools for about half what they cost). Bonfires stay put. */
const SHOP_BUYS: Array<{ id: InventoryItemId; price: number }> = [
  { id: "fish", price: 4 },
  { id: "carrot", price: 3 },
  { id: "wood", price: 2 },
  { id: "rock", price: 1 },
  { id: "food", price: 2 },
  { id: "foolsGold", price: GEM_PRICES.foolsGold },
  { id: "gold", price: GEM_PRICES.gold },
  { id: "emerald", price: GEM_PRICES.emerald },
  { id: "fishingRod", price: 7 },
  { id: "axe", price: 10 },
  { id: "pickaxe", price: 10 },
  { id: "shield", price: 15 },
  { id: "bow", price: 15 },
  { id: "sword", price: 20 },
  { id: "armor", price: 25 },
  { id: "coal", price: 4 },
  { id: "mithril", price: 18 },
  { id: "meteorite", price: 20 },
  { id: "iceGem", price: 22 },
  { id: "starShard", price: 40 },
  { id: "diamond", price: 80 },
  { id: "copper", price: 4 },
  { id: "iron", price: 6 },
  { id: "crystal", price: 15 },
  { id: "apple", price: 2 },
  { id: "feather", price: 3 },
  { id: "shell", price: 3 },
  { id: "bone", price: 3 },
  { id: "silk", price: 4 },
  { id: "healPotion", price: 8 },
  { id: "speedPotion", price: 10 },
  { id: "strengthPotion", price: 12 },
  { id: "goldenApple", price: 18 },
];
// (A and D turn the shop's pages, so they aren't sell keys.)
/** Places on the map: the home islands (all joined by bridges), and the islands you can only warp to. */
/** Somewhere the warp menu can send you: a warp stone, or the middle village. */
type WarpSpot = (typeof WARP_STONES)[number] & { village?: boolean };
/** The warp menu marks islands where fantasy folk live instead of people. */
const FOLK_BADGE: Record<Exclude<Species, "human">, string> = {
  elf: "🧝 Elves", dwarf: "🧔 Dwarves", mushroom: "🍄 Mushroom folk", ember: "🔥 Ember folk", crystal: "💎 Crystal folk",
  stone: "🪨 Stone folk", sky: "☁️ Sky folk", moon: "🌙 Moon folk", sea: "🧜 Sea folk", gnome: "🍓 Gnomes",
};

interface MapRegion {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
const AWAY_ISLANDS = new Set<string>(["starter", "whale", "frost", "sunstone", "marsh", "dragon", "reef", "lantern", "pebble", "rainbow"]);
const HOME_REGION: MapRegion = { key: "home", x: 30 + WORLD_SHIFT.x, y: 0 + WORLD_SHIFT.y, w: 245, h: 262 };
/** The second islands: Starter Isle and the eight far islands, all on one map. */
const AWAY_REGION: MapRegion = (() => {
  // Just big enough to hold every piece of land out there (and their names), with a little sea around.
  const away = ISLANDS.filter((i) => AWAY_ISLANDS.has(i.id));
  const pad = 6;
  const x0 = Math.min(...away.map((i) => i.x - i.radiusX)) - pad;
  const x1 = Math.max(...away.map((i) => i.x + i.radiusX)) + pad;
  const y0 = Math.min(...away.map((i) => i.y - i.radiusY)) - pad;
  const y1 = Math.max(...away.map((i) => i.y + i.radiusY)) + pad + 8; // room for the bottom names
  return { key: "away", x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();
/** New Year's Eve and New Year's Day (real dates), or ?season=newyear to try it. */
function newYearNow(): "eve" | "day" | undefined {
  const asked = typeof location !== "undefined" ? new URLSearchParams(location.search).get("season") : null;
  const d = new Date();
  if (d.getMonth() === 11 && d.getDate() === 31) return "eve";
  if (d.getMonth() === 0 && d.getDate() === 1) return "day";
  return asked === "newyear" ? "eve" : undefined;
}
/** Carnival Isle: its own little map. */
const CARNIVAL_REGION: MapRegion = (() => {
  // Carnival Isle and Derby Downs (the horse race island) share one map.
  const both = ISLANDS.filter((i) => i.id === "carnival" || i.id === "derby");
  const pad = 8;
  const x0 = Math.min(...both.map((i) => i.x - i.radiusX)) - pad;
  const x1 = Math.max(...both.map((i) => i.x + i.radiusX)) + pad;
  const y0 = Math.min(...both.map((i) => i.y - i.radiusY)) - pad;
  const y1 = Math.max(...both.map((i) => i.y + i.radiusY)) + pad + 8;
  return { key: "carnival", x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();
/** The Sunset Isles, the far, far, FAR away west islands: their own map. */
const WEST_SET = new Set<string>([...WEST_IDS, "sunset"]);
/** The Starfall Isles up north (Starfall Isle with its village, and the rest). */
const NORTH_SET = new Set<string>(["starfall", ...NORTH_IDS]);
const WEST_REGION: MapRegion = (() => {
  const west = ISLANDS.filter((i) => WEST_SET.has(i.id));
  const pad = 6;
  const x0 = Math.min(...west.map((i) => i.x - i.radiusX)) - pad;
  const x1 = Math.max(...west.map((i) => i.x + i.radiusX)) + pad;
  const y0 = Math.min(...west.map((i) => i.y - i.radiusY)) - pad;
  const y1 = Math.max(...west.map((i) => i.y + i.radiusY)) + pad + 8;
  return { key: "west", x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();
const NORTH_REGION: MapRegion = (() => {
  const north = ISLANDS.filter((i) => NORTH_SET.has(i.id));
  const pad = 6;
  const x0 = Math.min(...north.map((i) => i.x - i.radiusX)) - pad;
  const x1 = Math.max(...north.map((i) => i.x + i.radiusX)) + pad;
  const y0 = Math.min(...north.map((i) => i.y - i.radiusY)) - pad;
  const y1 = Math.max(...north.map((i) => i.y + i.radiusY)) + pad + 8;
  return { key: "north", x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();
/** On the second islands' map, sea is painted over this corner so none of the home islands show. */
const AWAY_HIDE = { x: 0, y: 0, w: 262 + WORLD_SHIFT.x, h: 336 + WORLD_SHIFT.y };

/** The island shops: who runs them, and what each sells (the Market Keeper sells SHOP_STOCK and has every page). */
const STORES: Record<string, { title: string; greeting: string; pages?: ShopPage[]; stock: Array<{ id: InventoryItemId; price: number; count: number }> }> = {
  "Trader Tobias": {
    title: "🏪 THE GRAND BAZAAR · STARTER VILLAGE",
    greeting: "Trader Tobias: Welcome to the Grand Bazaar! Armor, hats, materials, supplies, and I buy anything!",
    pages: ["BUY", "SELL", "UPGRADES", "ARMOR", "HATS"],
    stock: [
      { id: "food", price: 16, count: 5 }, { id: "healPotion", price: 18, count: 1 }, { id: "speedPotion", price: 22, count: 1 },
      { id: "strengthPotion", price: 26, count: 1 }, { id: "wood", price: 14, count: 10 }, { id: "rock", price: 22, count: 10 },
      { id: "coal", price: 18, count: 5 }, { id: "copper", price: 30, count: 5 }, { id: "iron", price: 45, count: 5 },
      { id: "crystal", price: 32, count: 1 }, { id: "feather", price: 4, count: 1 }, { id: "shell", price: 4, count: 1 },
      { id: "bone", price: 5, count: 1 }, { id: "silk", price: 7, count: 1 }, { id: "apple", price: 14, count: 5 },
      { id: "goldenApple", price: 38, count: 1 }, { id: "shield", price: 28, count: 1 }, { id: "armor", price: 45, count: 1 },
      { id: "fishingRod", price: 14, count: 1 }, { id: "axe", price: 18, count: 1 }, { id: "pickaxe", price: 18, count: 1 },
    ],
  },
  "Blacksmith Brann": {
    title: "⚒ BRANN'S FORGE · FROSTPEAK",
    greeting: "Blacksmith Brann: Metal and fire! What do you need?",
    stock: [
      { id: "iron", price: 12, count: 1 }, { id: "copper", price: 8, count: 1 }, { id: "coal", price: 5, count: 1 },
      { id: "iron", price: 50, count: 5 }, { id: "sword", price: 35, count: 1 }, { id: "shield", price: 25, count: 1 },
      { id: "armor", price: 45, count: 1 }, { id: "pickaxe", price: 18, count: 1 }, { id: "axe", price: 18, count: 1 },
    ],
  },
  "Fruit Seller Mango": {
    title: "🍎 MANGO'S FRUIT STAND · SUNSTONE ISLE",
    greeting: "Fruit Seller Mango: Fresh from the sunny trees!",
    stock: [
      { id: "apple", price: 4, count: 1 }, { id: "apple", price: 15, count: 5 }, { id: "food", price: 4, count: 1 },
      { id: "food", price: 18, count: 5 }, { id: "goldenApple", price: 40, count: 1 }, { id: "fish", price: 6, count: 1 },
      { id: "seeds", price: 6, count: 3 }, { id: "seeds", price: 18, count: 10 },
    ],
  },
  "Potion Brewer Hazel": {
    title: "🧪 HAZEL'S POTIONS · MUSHROOM MARSH",
    greeting: "Potion Brewer Hazel: Bubble, bubble! Every potion freshly brewed.",
    stock: [
      { id: "healPotion", price: 18, count: 1 }, { id: "speedPotion", price: 22, count: 1 }, { id: "strengthPotion", price: 28, count: 1 },
      { id: "healPotion", price: 80, count: 5 }, { id: "silk", price: 8, count: 1 },
    ],
  },
  "Gem Trader Zara": {
    title: "💎 ZARA'S GEMS · DRAGON'S REST",
    greeting: "Gem Trader Zara: Sparkly things, for those with coins!",
    stock: [
      { id: "crystal", price: 35, count: 1 }, { id: "gold", price: 40, count: 1 }, { id: "emerald", price: 50, count: 1 },
      { id: "goldenApple", price: 45, count: 1 }, { id: "strengthPotion", price: 30, count: 1 },
    ],
  },
  "Baker Bea": {
    title: "🥖 BEA'S BAKERY · STARTER VILLAGE",
    greeting: "Baker Bea: Fresh bread every morning! Welcome, traveler.",
    stock: [
      { id: "food", price: 4, count: 1 }, { id: "food", price: 18, count: 5 }, { id: "apple", price: 4, count: 1 },
      { id: "goldenApple", price: 40, count: 1 }, { id: "healPotion", price: 20, count: 1 }, { id: "wood", price: 15, count: 10 },
      { id: "fishingRod", price: 14, count: 1 }, { id: "axe", price: 18, count: 1 }, { id: "pickaxe", price: 18, count: 1 },
    ],
  },
  "Outfitter Olivia": {
    title: "🎽 THE SET BAZAAR · SUNSET VILLAGE",
    greeting: "Outfitter Olivia: Welcome to the Set Bazaar! Matching armor and hats, and every upgrade there is.",
    pages: ["SETS", "ARMOR", "HATS", "UPGRADES", "SELL"],
    stock: [],
  },
  "Star Smith Nova": {
    title: "⭐ NOVA'S STAR FORGE · STARFALL VILLAGE",
    pages: ["BUY", "SELL", "UPGRADES", "ARMOR", "HATS"],
    greeting: "Star Smith Nova: Welcome to the Star Forge! Star upgrades, armor and hats, made with the materials of the north.",
    stock: [
      { id: "food", price: 18, count: 5 }, { id: "healPotion", price: 20, count: 1 }, { id: "strengthPotion", price: 28, count: 1 },
      { id: "goldenApple", price: 40, count: 1 }, { id: "mithril", price: 45, count: 1 }, { id: "meteorite", price: 50, count: 1 },
      { id: "iceGem", price: 55, count: 1 }, { id: "starShard", price: 120, count: 1 },
    ],
  },
  "Dragon Trader Drake": {
    title: "🐉 DRAKE'S DRAGON SHOP · DRAGON VILLAGE",
    pages: ["BUY", "SELL", "UPGRADES", "ARMOR", "HATS"],
    greeting: "Dragon Trader Drake: Welcome to Dragon Village! Check out my dragon upgrades, the best in all the seas.",
    stock: [
      { id: "food", price: 18, count: 5 }, { id: "healPotion", price: 20, count: 1 }, { id: "strengthPotion", price: 28, count: 1 },
      { id: "goldenApple", price: 40, count: 1 }, { id: "iron", price: 30, count: 2 }, { id: "crystal", price: 45, count: 1 },
    ],
  },
  "Shell Seller Shelly": {
    title: "🌅 SHELLY'S SUNSET SHOP · SUNSET VILLAGE",
    greeting: "Shell Seller Shelly: Welcome to the Sunset Shop! Supplies for brave explorers.",
    stock: [
      { id: "food", price: 18, count: 5 }, { id: "healPotion", price: 20, count: 1 }, { id: "speedPotion", price: 22, count: 1 },
      { id: "strengthPotion", price: 28, count: 1 }, { id: "goldenApple", price: 40, count: 1 }, { id: "wood", price: 15, count: 10 },
      { id: "fishingRod", price: 14, count: 1 }, { id: "axe", price: 18, count: 1 }, { id: "pickaxe", price: 18, count: 1 },
    ],
  },
  "Lantern Shopkeeper Wick": {
    title: "🏮 WICK'S LANTERNS & SUPPLIES · LANTERN ISLE",
    greeting: "Lantern Shopkeeper Wick: Light for the dark, and supplies for the road.",
    stock: [
      { id: "coal", price: 5, count: 1 }, { id: "coal", price: 20, count: 5 }, { id: "wood", price: 15, count: 10 },
      { id: "rock", price: 25, count: 10 }, { id: "speedPotion", price: 24, count: 1 }, { id: "fishingRod", price: 14, count: 1 },
    ],
  },
};
// Things in the shops cost more now (selling pays the same).
for (const item of new Set([...SHOP_STOCK, ...Object.values(STORES).flatMap((st) => st.stock)])) item.price *= PRICE_UP;

const SELL_KEYS = ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyS", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyN", "KeyM", "KeyL"];
const SHOP_PAGES: ShopPage[] = ["BUY", "SELL", "UPGRADES", "HATS"];
/** Really rare finds when a boulder breaks (twice as likely down in the cave). */
const GOLD_CHANCE = 0.004; // gold is rare!
const EMERALD_CHANCE = 0.005;
/** Fool's gold looks like gold but is nearly worthless, and it's much easier to find. */
const FOOLS_GOLD_CHANCE = 0.035;

/** Side slash: hits anything this close and in front of (or beside) the player. */
const SLASH_RADIUS = 1.6;
/** Cosine of the widest angle off facing the slash still hits (about 100°). */
const SLASH_ARC_COS = -0.17;
const SPIN_RADIUS = 1.9;
const SPIN_DAMAGE = 2;
/** Autosave this often (game time, so not while paused in menus). */
const AUTOSAVE_MS = 60_000;
/** No monsters start within this many tiles of where the player spawns. */
const SPAWN_SAFE_RADIUS = 20;
/** Walk this close to a bird to spot it. */
const BIRD_SPOT_RANGE = 2;
/** "Unknown birds nearby" counts birds this close to where the binoculars point. */
const BINOCULAR_NEARBY = 34;
/** How many of each kind of bird live in the world. */
const BIRD_COPIES = 3;
/** Balcony birds perch within this distance of the Birdwatch Balcony. */
const BALCONY_BIRD_RANGE = 34;

interface BirdSpot {
  info: BirdInfo;
  model: BirdModel;
  x: number;
  y: number;
  z: number;
  phase: number;
}
const HEART_DROP_CHANCE = 0.35;
/**
 * A weak computer (little memory or few cores, like many Chromebooks) starts on lighter graphics,
 * so the game runs smoothly from the start instead of lagging until it notices.
 */
const WEAK_DEVICE = (() => {
  // Phones and tablets (like a Fire tablet) count too.
  if (TOUCH) return true;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) || (navigator.hardwareConcurrency ?? 8) <= 4;
})();
/** How many lamps and fires near you can light things up at once (each one costs a lot to draw). */
const LIGHT_POOL = WEAK_DEVICE ? 4 : 8;

// The sun's shadow box is moved in whole shadow-map pixels, so shadows stay
// still instead of shimmering as the player walks.
const SHADOW_SIZE = 30;
const SHADOW_MAP = WEAK_DEVICE ? 1024 : 2048;
const SUN_OFFSET = new THREE.Vector3(-21, 32, 28);
const SUN_DIR = SUN_OFFSET.clone().normalize();
const SUN_RIGHT = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize();
const SUN_UP = new THREE.Vector3().crossVectors(SUN_DIR, SUN_RIGHT);

// Same sky and light values as the rotatable 3D map page.
// Dark and warm: a dusty golden haze, strong golden sun, and deep shadows (less fill light).
const DAY = { sky: new THREE.Color(0xa8917a), sun: 3.0, hemi: 0.7, exposure: 0.98 };
const RAIN_SKY = new THREE.Color(0x5f6874);
const STORM_SKY = new THREE.Color(0x3a404c);
const SUNSET_SKY = new THREE.Color(0xff9466);
const LIGHTNING_SKY = new THREE.Color(0xdde6ff);
/** How long the controls stay on screen when you start playing. */
const HELP_AUTO_HIDE_MS = 60_000;
const SUNSET_LIGHT = new THREE.Color(0xff9d5c);
const NIGHT = { sky: new THREE.Color(0x101a33), sun: 0.35, hemi: 0.28, exposure: 1.2 };

const PROMPT: HudLineOptions = { x: 400, y: 500, originX: 0.5, originY: 0.5, fontSize: 12, color: "#fffbe3", background: "#263b32", padding: 6 };
const DIALOGUE: HudLineOptions = { x: 400, y: 425, originX: 0.5, originY: 0.5, fontSize: 12, color: "#ffffff", background: "#1d2924", padding: 8, maxWidth: 620, align: "center" };

/** What a quest gives you besides coins: some materials, and maybe a new move or the Wind Cape. */
interface QuestBonus {
  items?: Partial<Record<InventoryItemId, number>>;
  perk?: PerkId;
}

/** Finish this many side quests and you earn a horse. */
const HORSE_QUESTS = 11;

const SIDE_QUESTS: Record<SideQuestId, { item: InventoryItemId; needed: number; secret?: boolean; reward: number; bonus?: QuestBonus; completed: string; given: string; waiting: (n: number) => string }> = {
  islandFish: {
    item: "fish", needed: 6, reward: 22, bonus: { items: { food: 3, shell: 2 } },
    completed: "Thank you for the fish! The island pantry is full again.",
    given: "The island pantry is empty! Bring me 6 fish and I'll pay you 22 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 6.`,
  },
  lighthouseWood: {
    item: "coal", needed: 6, reward: 26, bonus: { items: { rock: 8, iron: 1 } },
    completed: "The lighthouse is shining bright again. Thanks for the coal!",
    given: "The lighthouse lamp burns coal. Mine me 6 coal from boulders and I'll pay you 26 coins.",
    waiting: (n) => `I still need coal. You have ${n} of 6.`,
  },
  meadowWood: {
    item: "wood", needed: 10, reward: 18, bonus: { items: { food: 3, apple: 2 } },
    completed: "The meadow trail is clear now. Thanks for bringing the wood!",
    given: "Help me clear the meadow trail. Bring me 10 wood and I'll pay you 18 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 10.`,
  },
  fernBonfire: {
    item: "wood", needed: 14, reward: 32, bonus: { items: { food: 4, feather: 3 } }, secret: true,
    completed: "My old bones are warm by the fire every night now. Bless you, dear.",
    given: "My hearth went cold last winter. Could you bring me 14 wood for the fire? I'd give you 32 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 14.`,
  },
  galeRocks: {
    item: "iron", needed: 4, reward: 34, bonus: { items: { wood: 8, coal: 3 } }, secret: true,
    completed: "The lamp sits steady on its new iron base. The ships thank you.",
    given: "The lamp base is rusting away. Bring me 4 iron ore to fix it and I'll pay you 34 coins.",
    waiting: (n) => `I still need iron ore. You have ${n} of 4.`,
  },
  brookFood: {
    item: "apple", needed: 6, reward: 20, bonus: { items: { fish: 4 } }, secret: true,
    completed: "A full belly and a quiet pond. What more could an old man want?",
    given: "Fish all day and I forget to eat! Bring me 6 apples from the trees and I'll give you 20 coins.",
    waiting: (n) => `I still need apples. You have ${n} of 6.`,
  },
  farmFood: {
    item: "food", needed: 6, reward: 20, bonus: { items: { wood: 8, apple: 3 } },
    completed: "Lunch for everyone! Thank you kindly.",
    given: "The farm workers are hungry. Bring me 6 food and I'll pay you 20 coins.",
    waiting: (n) => `I still need food. You have ${n} of 6.`,
  },
  minerRocks: {
    item: "copper", needed: 6, reward: 36, bonus: { items: { emerald: 1, coal: 4 } },
    completed: "Look at those lamps glow! Good work, miner!",
    given: "I'm making copper lamps for the mine. Bring me 6 copper ore and I'll pay you 36 coins.",
    waiting: (n) => `I still need copper ore. You have ${n} of 6.`,
  },
  wrenWood: {
    item: "wood", needed: 15, reward: 26, bonus: { items: { food: 4, silk: 2 } },
    completed: "The fence is fixed and the sheep are safe. Thank you!",
    given: "The sheep keep slipping through a broken fence. Bring me 15 wood and I'll pay you 26 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 15.`,
  },
  sageEmerald: {
    item: "rock", needed: 25, reward: 30, bonus: { perk: "windCape" },
    completed: "The bridge stones are fixed. Wear that cape well, traveler!",
    given: "The bridge stones are cracking. Bring me 25 rocks and I'll give you 30 coins and my magic Wind Cape, so you can travel faster!",
    waiting: (n) => `I still need rocks. You have ${n} of 25.`,
  },
  potterRocks: {
    item: "coal", needed: 8, reward: 24, bonus: { items: { wood: 6, rock: 6 } },
    completed: "The kiln is roaring. My pots thank you!",
    given: "My kiln needs fuel. Bring me 8 coal and I'll pay you 24 coins.",
    waiting: (n) => `I still need coal. You have ${n} of 8.`,
  },
  tillyFish: {
    item: "fish", needed: 8, reward: 24, bonus: { items: { food: 4, apple: 4 } },
    completed: "Happy cats, happy farm! Thanks!",
    given: "The farm cats are begging for supper. Bring me 8 fish and I'll pay you 24 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 8.`,
  },
  ashWood: {
    item: "silk", needed: 5, reward: 32, bonus: { perk: "doubleJump" },
    completed: "Strong as steel, this silk! Now, watch how a ranger jumps...",
    given: "My climbing rope snapped. Bring me 5 spider silk (spiders drop it at night) and I'll pay you 32 coins, and teach you the ranger's Double Jump!",
    waiting: (n) => `I still need spider silk. You have ${n} of 5.`,
  },
  tamFood: {
    item: "feather", needed: 6, reward: 22, bonus: { items: { fish: 3, shell: 2 } },
    completed: "What a hat! The gulls will think I'm one of them.",
    given: "I'm making a gull-feather hat! Bring me 6 feathers (they fall out of trees you chop) and I'll pay you 22 coins.",
    waiting: (n) => `I still need feathers. You have ${n} of 6.`,
  },
  pearlFish: {
    item: "shell", needed: 6, reward: 28, bonus: { items: { rock: 8, crystal: 1 } },
    completed: "Oh, they're beautiful! My shell collection is complete.",
    given: "I collect seashells. Bring me 6 (you sometimes fish them up from the sea) and I'll pay you 28 coins.",
    waiting: (n) => `I still need seashells. You have ${n} of 6.`,
  },
  samRocks: {
    item: "bone", needed: 6, reward: 26, bonus: { items: { wood: 6, rock: 6 } },
    completed: "The spookiest sandcastle on any island! Thanks!",
    given: "I want a spooky skeleton tower on my sandcastle! Bring me 6 bones from skeletons and I'll pay you 26 coins.",
    waiting: (n) => `I still need bones. You have ${n} of 6.`,
  },
  cinderWood: {
    item: "iron", needed: 8, reward: 45, bonus: { perk: "jumpSlash" },
    completed: "Fine iron! Now, here's a smith's trick: the Jump Slash.",
    given: "My forge needs iron! Mine me 8 iron ore and I'll pay you 45 coins, and teach you my Jump Slash!",
    waiting: (n) => `I still need iron ore. You have ${n} of 8.`,
  },
  opalGold: {
    item: "crystal", needed: 3, reward: 55, bonus: { items: { emerald: 1, gold: 1 } },
    completed: "The crown sparkles like the stars! Thank you so much!",
    given: "I'm making a crystal crown. Bring me 3 crystals (they're rare, deep in boulders and the mine) and I'll pay you 55 coins.",
    waiting: (n) => `I still need crystals. You have ${n} of 3.`,
  },
  marloFish: {
    item: "fish", needed: 12, reward: 40, bonus: { items: { shell: 3, food: 4 } },
    completed: "A feast for the whole crew! You're a true sailor.",
    given: "My crew is coming home hungry. Bring me 12 fish and I'll pay you 40 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 12.`,
  },
  kitFeather: {
    item: "feather", needed: 8, reward: 34, bonus: { items: { goldenApple: 1 } },
    completed: "Look, I can almost fly! Thank you!",
    given: "I want to make a feather cape like the gulls. Bring me 8 feathers for 34 coins!",
    waiting: (n) => `I still need feathers. You have ${n} of 8.`,
  },
  bjornCoal: {
    item: "coal", needed: 14, reward: 42, bonus: { items: { healPotion: 2 } },
    completed: "Ahh, warm at last. Take these potions for the road.",
    given: "My fire is almost out! Bring me 14 coal and I'll pay you 42 coins.",
    waiting: (n) => `I still need coal. You have ${n} of 14.`,
  },
  yukiCrystal: {
    item: "crystal", needed: 3, reward: 65, bonus: { items: { emerald: 1, strengthPotion: 1 } },
    completed: "My owl can see! Well, it looks like it can. Thank you!",
    given: "My ice owl needs crystal eyes and feathers. Bring me 3 crystals and I'll pay you 65 coins.",
    waiting: (n) => `I still need crystals. You have ${n} of 3.`,
  },
  solCopper: {
    item: "copper", needed: 12, reward: 44, bonus: { items: { speedPotion: 2 } },
    completed: "Now every island knows the time again!",
    given: "The sundial needs a new copper pointer. Bring me 12 copper ore and I'll pay you 44 coins.",
    waiting: (n) => `I still need copper ore. You have ${n} of 12.`,
  },
  dotIron: {
    item: "iron", needed: 8, reward: 46, bonus: { items: { strengthPotion: 1, coal: 4 } },
    completed: "Tick, tick, tweet! My birds are flying! Thanks!",
    given: "I need iron for my wind-up birds' springs. Bring me 8 iron ore for 46 coins!",
    waiting: (n) => `I still need iron ore. You have ${n} of 8.`,
  },
  fenSilk: {
    item: "silk", needed: 10, reward: 48, bonus: { items: { healPotion: 3 } },
    completed: "All better! Listen to them sing.",
    given: "The toads have sore throats from singing. Bring me 10 spider silk for bandages, and I'll pay you 48 coins.",
    waiting: (n) => `I still need spider silk. You have ${n} of 10.`,
  },
  pipFood: {
    item: "apple", needed: 14, reward: 36, bonus: { items: { goldenApple: 1 } },
    completed: "The best pie on the marsh! Here, have a golden apple.",
    given: "I'm making a mushroom-and-apple pie! Bring me 14 apples for 36 coins.",
    waiting: (n) => `I still need apples. You have ${n} of 14.`,
  },
  ignisIron: {
    item: "iron", needed: 15, reward: 70, bonus: { items: { gold: 2, crystal: 1 } },
    completed: "A gate fit for a dragon! You're very brave, little one.",
    given: "I'm building a giant iron gate for the dragon's cave. Bring me 15 iron ore and I'll pay you 70 coins.",
    waiting: (n) => `I still need iron ore. You have ${n} of 15.`,
  },
  galenBone: {
    item: "bone", needed: 14, reward: 55, bonus: { items: { strengthPotion: 2 } },
    completed: "...and that's how we won the Battle of Bone Hill! Here, take these.",
    given: "Bring me 14 bones from skeletons, and I'll pay you 55 coins and tell you about the Battle of Bone Hill.",
    waiting: (n) => `I still need bones. You have ${n} of 14.`,
  },
  coralShell: {
    item: "shell", needed: 10, reward: 45, bonus: { items: { crystal: 1, fish: 4 } },
    completed: "The turtles look so fancy now!",
    given: "I'm making a shell necklace for every turtle! Bring me 10 seashells for 45 coins.",
    waiting: (n) => `I still need seashells. You have ${n} of 10.`,
  },
  tessFish: {
    item: "fish", needed: 15, reward: 42, bonus: { items: { shell: 4, healPotion: 1 } },
    completed: "Munch munch! The babies are so happy.",
    given: "The baby turtles need 15 fish. Can you help? I'll pay you 42 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 15.`,
  },
  lumiCoal: {
    item: "coal", needed: 18, reward: 50, bonus: { items: { speedPotion: 1, iron: 2 } },
    completed: "The whole island is glowing! Beautiful.",
    given: "Every lantern needs coal tonight. Bring me 18 coal and I'll pay you 50 coins.",
    waiting: (n) => `I still need coal. You have ${n} of 18.`,
  },
  vitraRock: {
    item: "rock", needed: 35, reward: 48, bonus: { items: { crystal: 1 } },
    completed: "Look at this glass! Clear as water.",
    given: "I need lots of stone to melt into glass. Bring me 35 rocks for 48 coins.",
    waiting: (n) => `I still need rocks. You have ${n} of 35.`,
  },
  roccoRock: {
    item: "rock", needed: 30, reward: 40, bonus: { items: { goldenApple: 1, wood: 10 } },
    completed: "Found it! Watch... thirteen skips! A new record!",
    given: "I need 30 rocks to find the perfect skipping stone. I'll pay you 40 coins!",
    waiting: (n) => `I still need rocks. You have ${n} of 30.`,
  },
  jadeGold: {
    item: "gold", needed: 3, reward: 80, bonus: { items: { emerald: 2 } },
    completed: "Treasure! Real treasure! You're the best treasure hunter I know.",
    given: "I'm filling a treasure chest. Bring me 3 real gold nuggets and I'll pay you 80 coins!",
    waiting: (n) => `I still need gold. You have ${n} of 3.`,
  },
  orenWood: {
    item: "wood", needed: 20, reward: 40, bonus: { items: { food: 4, healPotion: 1 } },
    completed: "A fine fence! The Starter Village thanks you.",
    given: "The village needs a new fence around the square. Bring me 20 wood and I'll pay you 40 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 20.`,
  },
  rexBone: {
    item: "bone", needed: 8, reward: 38, bonus: { items: { strengthPotion: 1 } },
    completed: "Ha! You're braver than me. Take this potion, hero.",
    given: "Prove you're brave! Bring me 8 bones from skeletons and I'll pay you 38 coins.",
    waiting: (n) => `I still need bones. You have ${n} of 8.`,
  },
  nimbusFeather: {
    item: "feather", needed: 10, reward: 45, bonus: { items: { speedPotion: 1, food: 3 } },
    completed: "My airship sails are full of feathers now. Up, up and away!",
    given: "My airship's sails are torn! Bring me 10 feathers and I'll pay you 45 coins.",
    waiting: (n) => `I still need feathers. You have ${n} of 10.`,
  },
  breezeSilk: {
    item: "silk", needed: 6, reward: 42, bonus: { items: { feather: 4, food: 2 } },
    completed: "What a strong kite string! Watch it fly!",
    given: "My kite strings keep snapping. Bring me 6 silk from spiders and I'll pay you 42 coins.",
    waiting: (n) => `I still need silk. You have ${n} of 6.`,
  },
  cocoApple: {
    item: "apple", needed: 12, reward: 40, bonus: { items: { goldenApple: 1 } },
    completed: "Candy apples for everyone! Here's a golden one, just for you.",
    given: "I'm making candy apples! Bring me 12 apples from trees and I'll pay you 40 coins.",
    waiting: (n) => `I still need apples. You have ${n} of 12.`,
  },
  gusFood: {
    item: "food", needed: 10, reward: 36, bonus: { items: { healPotion: 1 } },
    completed: "Mmm, real food! I can't live on gumdrops alone.",
    given: "I've only eaten candy for a week! Bring me 10 food and I'll pay you 36 coins.",
    waiting: (n) => `I still need food. You have ${n} of 10.`,
  },
  indyWood: {
    item: "wood", needed: 25, reward: 46, bonus: { items: { strengthPotion: 1 } },
    completed: "Now I can build a rope bridge into the jungle. Thanks, explorer!",
    given: "I need to build a bridge over a jungle river. Bring me 25 wood and I'll pay you 46 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 25.`,
  },
  pollyFeather: {
    item: "feather", needed: 8, reward: 38, bonus: { items: { apple: 4, food: 2 } },
    completed: "Squawk! My parrots love their new nests!",
    given: "My parrots need soft nests. Bring me 8 feathers and I'll pay you 38 coins.",
    waiting: (n) => `I still need feathers. You have ${n} of 8.`,
  },
  blazeCoal: {
    item: "coal", needed: 12, reward: 52, bonus: { items: { iron: 2, healPotion: 1 } },
    completed: "The fire is roaring again! The volcano spirits are happy.",
    given: "The volcano fire is going out! Bring me 12 coal and I'll pay you 52 coins.",
    waiting: (n) => `I still need coal. You have ${n} of 12.`,
  },
  magnusIron: {
    item: "iron", needed: 8, reward: 62, bonus: { items: { strengthPotion: 2 } },
    completed: "A lava-forged sword! Here, take these potions, brave one.",
    given: "I need iron to forge a lava sword. Bring me 8 iron and I'll pay you 62 coins.",
    waiting: (n) => `I still need iron. You have ${n} of 8.`,
  },
  zedFish: {
    item: "fish", needed: 10, reward: 42, bonus: { items: { food: 4, speedPotion: 1 } },
    completed: "Fish in the desert! My camel and I thank you.",
    given: "It's so dry here, I dream about fish! Bring me 10 fish and I'll pay you 42 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 10.`,
  },
  tutBone: {
    item: "bone", needed: 12, reward: 56, bonus: { items: { gold: 2, healPotion: 1 } },
    completed: "These bones will fill the old tomb museum. Well done!",
    given: "I'm building a tomb museum! Bring me 12 bones from skeletons and I'll pay you 56 coins.",
    waiting: (n) => `I still need bones. You have ${n} of 12.`,
  },
  gemmaCrystal: {
    item: "crystal", needed: 4, reward: 72, bonus: { items: { emerald: 1, gold: 1 } },
    completed: "Look at them sparkle! Here's a gem for your trouble.",
    given: "I need rare crystals to cut. Bring me 4 crystals from boulders and I'll pay you 72 coins.",
    waiting: (n) => `I still need crystals. You have ${n} of 4.`,
  },
  rubyGold: {
    item: "gold", needed: 6, reward: 66, bonus: { items: { crystal: 1, healPotion: 1 } },
    completed: "A golden crown fit for a king! Thank you!",
    given: "I'm making a crown for a king! Bring me 6 gold and I'll pay you 66 coins.",
    waiting: (n) => `I still need gold. You have ${n} of 6.`,
  },
  redbeardGold: {
    item: "gold", needed: 8, reward: 75, bonus: { items: { goldenApple: 1, emerald: 1 } },
    completed: "Arr, me treasure chest be full again! Ye be a true pirate!",
    given: "Arr! Fill me treasure chest, matey! Bring me 8 gold and I'll pay ye 75 coins.",
    waiting: (n) => `I still need gold. You have ${n} of 8.`,
  },
  sallyWood: {
    item: "wood", needed: 30, reward: 50, bonus: { items: { fish: 5, rock: 6 } },
    completed: "The fastest pirate ship ever built! Thanks, sailor!",
    given: "I'm building a brand-new pirate ship! Bring me 30 wood and I'll pay you 50 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 30.`,
  },
  lunaEmerald: {
    item: "emerald", needed: 3, reward: 80, bonus: { items: { goldenApple: 1, strengthPotion: 1 } },
    completed: "They glow like little green moons! Thank you, star friend.",
    given: "Emeralds glow under the moon. Bring me 3 emeralds and I'll pay you 80 coins.",
    waiting: (n) => `I still need emeralds. You have ${n} of 3.`,
  },
  orionFish: {
    item: "fish", needed: 15, reward: 55, bonus: { items: { healPotion: 2 } },
    completed: "What a night of fishing! You're a natural.",
    given: "Help me catch the night fish! Bring me 15 fish and I'll pay you 55 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 15.`,
  },
  rigelMeteor: {
    item: "meteorite", needed: 6, reward: 90, bonus: { items: { starShard: 1 } },
    completed: "These meteorites are amazing! Here's a Star Shard I found.",
    given: "I want to study falling stars! Bring me 6 meteorites and I'll pay you 90 coins.",
    waiting: (n) => `I still need meteorites. You have ${n} of 6.`,
  },
  vegaStone: {
    item: "rock", needed: 20, reward: 60, bonus: { items: { goldenApple: 1 } },
    completed: "Best crater fort ever! Thanks!",
    given: "I'm building a crater fort! Bring me 20 rocks and I'll pay you 60 coins.",
    waiting: (n) => `I still need rocks. You have ${n} of 20.`,
  },
  grumMithril: {
    item: "mithril", needed: 10, reward: 100, bonus: { items: { diamond: 1 } },
    completed: "Shiny as new! Take this diamond I dug up long ago.",
    given: "My old pickaxe needs a mithril tip. Bring me 10 mithril and I'll pay you 100 coins.",
    waiting: (n) => `I still need mithril. You have ${n} of 10.`,
  },
  peakFood: {
    item: "food", needed: 12, reward: 60, bonus: { items: { speedPotion: 1 } },
    completed: "Mmm! Now I can climb all day.",
    given: "Climbing makes me SO hungry. Bring me 12 food and I'll pay you 60 coins.",
    waiting: (n) => `I still need food. You have ${n} of 12.`,
  },
  auraGem: {
    item: "iceGem", needed: 5, reward: 95, bonus: { items: { healPotion: 2 } },
    completed: "Look how they glow! Thank you, friend.",
    given: "Ice Gems catch the aurora's light. Bring me 5 and I'll pay you 95 coins.",
    waiting: (n) => `I still need ice gems. You have ${n} of 5.`,
  },
  kikiFish: {
    item: "fish", needed: 10, reward: 60, bonus: { items: { food: 3 } },
    completed: "He loves them! Look, he's not shy anymore.",
    given: "My snow fox is hungry! Bring me 10 fish and I'll pay you 60 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 10.`,
  },
  zephyrFeather: {
    item: "feather", needed: 15, reward: 70, bonus: { items: { speedPotion: 1 } },
    completed: "Now we can glide from cloud to cloud!",
    given: "I'm making wings for the cloud gliders. Bring me 15 feathers and I'll pay you 70 coins.",
    waiting: (n) => `I still need feathers. You have ${n} of 15.`,
  },
  skyeSilk: {
    item: "silk", needed: 10, reward: 75, bonus: { items: { strengthPotion: 1 } },
    completed: "Strong and light! Perfect.",
    given: "I need strong straps for my glider. Bring me 10 silk and I'll pay you 75 coins.",
    waiting: (n) => `I still need silk. You have ${n} of 10.`,
  },
  halleyShard: {
    item: "starShard", needed: 2, reward: 120, bonus: { items: { diamond: 1 } },
    completed: "They really do come from comets! Take this diamond.",
    given: "Star Shards come from comets! Bring me 2 and I'll pay you 120 coins.",
    waiting: (n) => `I still need star shards. You have ${n} of 2.`,
  },
  novaWood: {
    item: "wood", needed: 30, reward: 70, bonus: { items: { food: 4 } },
    completed: "She'll sail again! Thank you!",
    given: "My old boat needs fixing. Bring me 30 wood and I'll pay you 70 coins.",
    waiting: (n) => `I still need wood. You have ${n} of 30.`,
  },
  bjornJrCoal: {
    item: "coal", needed: 10, reward: 80, bonus: { items: { healPotion: 2 } },
    completed: "Toasty! The guards thank you.",
    given: "The gate guards need warm fires. Bring me 10 coal and I'll pay you 80 coins.",
    waiting: (n) => `I still need coal. You have ${n} of 10.`,
  },
  pippaFish: {
    item: "fish", needed: 15, reward: 70, bonus: { items: { goldenApple: 1 } },
    completed: "Waddle waddle! They're so happy!",
    given: "The penguins are hungry! Bring me 15 fish and I'll pay you 70 coins.",
    waiting: (n) => `I still need fish. You have ${n} of 15.`,
  },
  celesteShard: {
    item: "starShard", needed: 3, reward: 150, bonus: { items: { diamond: 2 } },
    completed: "Now my star map is complete! Take these diamonds.",
    given: "I'm making a map of the stars. Bring me 3 Star Shards and I'll pay you 150 coins.",
    waiting: (n) => `I still need star shards. You have ${n} of 3.`,
  },
  tomCrystal: {
    item: "crystal", needed: 4, reward: 80, bonus: { items: { strengthPotion: 1 } },
    completed: "Wow, I can see the stars so clearly now!",
    given: "My telescope needs new crystal lenses. Bring me 4 crystals and I'll pay you 80 coins.",
    waiting: (n) => `I still need crystals. You have ${n} of 4.`,
  },
  flintIron: {
    item: "iron", needed: 8, reward: 85, bonus: { items: { strengthPotion: 1 } },
    completed: "Let's dance! Thanks!",
    given: "I'm building a fire pit for dancing. Bring me 8 iron and I'll pay you 85 coins.",
    waiting: (n) => `I still need iron. You have ${n} of 8.`,
  },
  ivyBone: {
    item: "bone", needed: 10, reward: 80, bonus: { items: { healPotion: 2 } },
    completed: "Perfect sticks! Want a marshmallow?",
    given: "I'm making marshmallow sticks out of bones. Bring me 10 bones and I'll pay you 80 coins.",
    waiting: (n) => `I still need bones. You have ${n} of 10.`,
  },
};

interface Pickup {
  kind: "heart" | "coin" | "wood";
  mesh: THREE.Object3D;
  x: number;
  z: number;
  amount: number;
  born: number;
}

interface FlyingRock {
  mesh: THREE.Object3D;
  pos: { x: number; z: number };
  vx: number;
  vz: number;
  until: number;
}

interface FloatText {
  el: HTMLDivElement;
  world: THREE.Vector3;
  born: number;
  life: number;
  /** The place it was made in (it only shows while you're there). */
  scene: THREE.Object3D;
}

interface InteriorState {
  room: InteriorRoom;
  scene: THREE.Scene;
  door: Door;
  houseId: string;
  buildingId: number;
  chestOpen: boolean;
  chestClaimed: boolean;
  /** The chest's 50 slots (null = empty). */
  storage: ChestSlot[];
  loot: ChestSlot[];
  lootCoins: number;
  /** Dungeons: how hard (1-3). The treasure chest only opens once every monster is beaten. */
  dungeonLevel?: number;
}

type ChestSlot = { id: InventoryItemId; count: number } | null;
const CHEST_SLOTS = 50;

/** How often every chest fills up with new treasure: 3 minutes. */
const CHEST_REFILL_MS = 3 * 60 * 1000;

/** The chest a saved key belongs to (without its refill number). */
function chestBase(key: string): string {
  return key.replace(/-(r|day)\d+$/, "");
}

function readClaimedChests(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

/** Each chest's slots. Old saves kept a count of each item: those are laid out into slots. */
function readStorageMap(value: unknown): Record<string, ChestSlot[]> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const storage: Record<string, ChestSlot[]> = {};
  const valid = new Set<string>(INVENTORY_ITEMS.map((i) => i.id));
  for (const [house, saved] of Object.entries(value)) {
    const slots: ChestSlot[] = Array.from({ length: CHEST_SLOTS }, () => null);
    if (Array.isArray(saved)) {
      saved.slice(0, CHEST_SLOTS).forEach((slot, i) => {
        if (slot && typeof slot === "object" && valid.has(slot.id) && typeof slot.count === "number" && slot.count > 0) slots[i] = { id: slot.id, count: Math.floor(slot.count) };
      });
    } else {
      const counts = readInventory(saved);
      let i = 0;
      for (const item of INVENTORY_ITEMS) if (counts[item.id] > 0 && i < CHEST_SLOTS) slots[i++] = { id: item.id, count: counts[item.id] };
    }
    storage[house] = slots;
  }
  return storage;
}

export class Game {
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
  private input: Input;
  private registry = new Registry();
  private clock = new THREE.Clock();
  private now = 0;

  // Overworld
  private worldScene = new THREE.Scene();
  private nextTrophyCheck = 0;
  private farm = new Farm(this.worldScene);
  private ambient = new Ambient(this.worldScene, (x, z) => isIslandTile(Math.floor(x), Math.floor(z)) && !isPondWater(Math.floor(x), Math.floor(z)));
  private worldGroup = new THREE.Group();
  private collision: Collision;
  private world!: WorldObjects;
  private npcs: Npc[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private flyingRocks: FlyingRock[] = [];
  private flames: THREE.Mesh[] = [];
  private clouds: THREE.Group[] = [];
  private fishBubbles: THREE.Mesh[] = [];
  private fishSpot?: { x: number; z: number };
  /** A line cast into the sea: the bobber bobs until a fish bites. */
  /** Skeletons that burned up in the sun, waiting to rise again at night. */
  private burnedSkeletons = 0;
  private boulders: Boulder[] = [];
  /** The market shop screen, while it's open. */
  private shop?: {
    message: string;
    page: number;
    /** Whose shop: "" is the Greenmeadow market, otherwise the shopkeeper's name. */
    store: string;
    /** The "how many?" box for selling: the typed amount, and whether the next number key starts over. */
    selling?: { id: InventoryItemId; price: number; typed: string; fresh: boolean };
  };
  /** The chest screen, while it's open. */
  private chestScreen?: { message: string; picked?: ChestView["picked"] };
  /** Boulders in the mine cave (made fresh each time you go down). */
  private caveBoulders: Boulder[] = [];
  private seaLine?: { x: number; z: number; bobber: THREE.Group; biteAt: number; biteUntil: number };
  private fishBubblesUntil = 0;
  private nextFishBubblesAt = 0;
  private nextFishAt = 0;

  // Lighting
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private lightPool: THREE.PointLight[] = [];
  /** Phone and tablet controls (none on a computer). */
  private touch?: TouchControls;
  /** The big tree in the Starter Village square (only at Christmas). */
  private christmasTree?: ChristmasTree;
  private seasonGreeted = false;
  private playerLight!: THREE.PointLight;

  // Player and state
  private player: Player;
  private area: "world" | "interior" = "world";
  private interior?: InteriorState;
  private kills = 0;
  private selectedItemIndex = 1;
  private inventoryOpen = false;
  /** Show finished quests on the quest page too (press M there). */
  private showDoneQuests = false;
  private inventoryPage: InventoryModalPage = "equipment";
  private saveStatus = "No saved game yet.";
  private nextAutosaveAt = AUTOSAVE_MS;
  /** The save this tab last loaded or wrote; if the stored one is newer, another tab saved since. */
  private knownSaveAt = 0;
  /** What was in the last save (items, coins, progress), to save again as soon as any of it changes. */
  private savedFingerprint = "";
  private nextChangeCheck = 0;
  private warnedOtherTab = false;
  /** Last spot the player stood on dry land, to put them back if they ever end up in water. */
  private lastSafePos = { x: 0, z: 0 };

  // Birdwatching
  private birds: BirdSpot[] = [];
  /** The bird whose card is open. */
  private birdCard?: { bird: BirdSpot; choices: Array<{ code: string; disabled?: boolean; needsNote?: boolean; pick: () => void }> };
  /** Looking through the balcony binoculars: where the view is pointed, and since when it has been on a bird. */
  private binoculars?: { x: number; z: number; target?: BirdSpot; since: number };
  private message = "";
  private messageUntil = 0;
  private dialogueUntil = 0;
  private toastUntil = 0;
  private busy = false;
  private zoom = 1;
  /** Arrows and magic bolts flying through the air. */
  private shots: { mesh: THREE.Object3D; pos: { x: number; z: number }; y: number; vx: number; vz: number; until: number; dmg: number; magic: boolean }[] = [];
  private shootAt = -1e9;
  /** Pets that follow you around. */
  private pets: { id: string; root: THREE.Group; x: number; z: number; y: number; hop: number; nextBite: number; target?: Enemy }[] = [];
  private camTarget = new THREE.Vector3();
  /** How far the camera has been turned with the mouse (radians, 0 = looking north). */
  private cameraYaw = 0;
  /** The "!" over people who have a quest for you. */
  private questMarkers = new Map<Npc, THREE.Sprite>();
  /** The warp stone whose menu is open. */
  private warpFrom?: (typeof WARP_STONES)[number];
  private warpCrystals?: THREE.Object3D[];
  /** Potion timers (game time when they wear off; 0 = none). */
  private speedUntil = 0;
  private strengthUntil = 0;
  /** The monsters in the dungeon you're in. */
  private dungeonEnemies: Enemy[] = [];
  /** Training Isle's practice dummies. */
  private dummies: Array<{ x: number; z: number; body: THREE.Group; wobbleAt: number; wobbleX?: number; wobbleZ?: number; hits: number }> = [];
  private questMarkerTextures = new Map<string, THREE.Texture>();
  /** The camera's offset from the player, eased toward the zoom setting. */
  private camOffset = new THREE.Vector3();

  // Frame-rate watch: if the first few seconds run slowly, draw less detail.
  private perfTime = 0;
  private perfFrames = 0;
  /** 0 is full graphics; each step up is lighter (see lowerQuality). */
  private qualityStep = WEAK_DEVICE ? 1 : 0;

  // DOM overlays
  private fade: HTMLDivElement;
  private floatLayer: HTMLDivElement;
  private floats: FloatText[] = [];
  private minimap: HTMLCanvasElement;
  private bigMap: HTMLCanvasElement;
  private minimapMarker: HTMLDivElement;
  private minimapWrap: HTMLDivElement;
  /** The part of the world the map shows (where you are). */
  private mapRegion = HOME_REGION;
  /** When the Healing Ring next gives a heart (0: not counting yet). */
  private nextRingHeal = 0;
  /** When the Feather Armor next drops a feather (0: not counting yet). */
  private nextFeatherAt = 0;
  private mapMask?: HTMLDivElement;
  private compass?: { wrap: HTMLDivElement; dial: HTMLDivElement; letters: HTMLDivElement[]; arrow: HTMLDivElement; head: HTMLDivElement; label: HTMLDivElement };
  private compassLast = { x: 0, z: 0, text: "" };
  private static readonly DIRECTIONS = ["North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"];
  private mapMode: "small" | "big" | "hidden" = "small";

  // Fight feel: sparks, camera shake, hit-stop, critical hits and combos.
  private juice = new Juice();
  private seaCollision!: Collision;
  private skyShow?: SkyShow;
  /** True only while the player's own step is being worked out (they can swim; nobody else can). */
  private swimOK = false;
  private nextSplashAt = 0;
  private swimTip = false;
  private nextWakeAt = 0;
  private sailTip = false;
  private seaLook = { x: 0, z: -3 };
  private helpShown?: boolean;
  /** The controls have hidden themselves once; after that only ? shows and hides them. */
  private helpPinned = false;
  private shakeVec = new THREE.Vector3();
  private combo = 0;
  private comboUntil = 0;
  private bestCombo = 0;
  private comboFloat?: FloatText;
  private nextMoodCheck = 0;

  constructor(host: HTMLElement) {
    installOcclusionFade();
    startMusic();
    // Smooth edges cost a lot on a weak computer, and can only be chosen here, at the start.
    // Smooth edges everywhere (phones and tablets skip it: they're too slow).
    this.renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    // Soft shadow edges (not jagged squares).
    this.renderer.shadowMap.type = WEAK_DEVICE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // Neutral keeps colors bright and rich (the old filmic look made the grass muddy).
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = DAY.exposure;
    host.appendChild(this.renderer.domElement);
    // A soft dark edge around the screen, like a movie.
    const vignette = document.createElement("div");
    Object.assign(vignette.style, {
      position: "absolute", inset: "0", pointerEvents: "none",
      background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(30,12,0,0.6) 100%)",
    });
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(vignette);
    Game.showUpdatePopup();
    this.input = new Input(this.renderer.domElement);
    initHud(this.renderer.domElement);

    this.fade = document.createElement("div");
    Object.assign(this.fade.style, { position: "fixed", inset: "0", background: "#000", opacity: "1", pointerEvents: "none", transition: "opacity 250ms", zIndex: "99999" });
    document.body.appendChild(this.fade);
    this.floatLayer = document.createElement("div");
    Object.assign(this.floatLayer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "99998", fontFamily: "monospace" });
    document.body.appendChild(this.floatLayer);

    // Load the save before building anything that depends on it.
    const saved = loadSavedGame(this.registry);
    this.knownSaveAt = savedAt();
    this.saveStatus = saved.status;
    const savedIndex = this.registry.get("selectedItemIndex");
    this.selectedItemIndex = typeof savedIndex === "number" ? savedIndex : 1;
    this.registry.set("selectedItemIndex", this.selectedItemIndex);
    this.grantStarterItems();
    this.giveComebackPack();
    this.legendSwordFix();
    this.beltAndGemGift();
    this.armorReturn();

    this.collision = new Collision({ minX: 0, minZ: 0, maxX: WORLD_COLS, maxZ: WORLD_ROWS }, (x, z) => {
      // While the player moves (and isn't on the horse) they can swim, so water doesn't stop them.
      // Everyone else (villagers, monsters) still stays on land.
      if (this.swimOK) return false;
      const tx = Math.floor(x);
      const tz = Math.floor(z);
      return isWaterTile(tx, tz) || isPondWater(tx, tz);
    });
    // Out at sea in the boat, it's the other way round: land and bridges are what you bump into.
    // The boat needs open water all around it (not just under its middle), so it never sits on the land.
    this.seaCollision = new Collision({ minX: 0, minZ: 0, maxX: WORLD_COLS, maxZ: WORLD_ROWS }, (x, z) => !Game.waterAround(x, z, 0.6));
    // Your level (from quests you've finished) decides how tough the monsters are.
    this.shownLevel = playerLevel();
    this.shownSwordLevel = swordLevel();
    setMonsterLevel(this.shownLevel);
    this.buildOverworld();

    this.player = new Player(getMaxHp(), saved.player && saved.player.hp > 0 ? saved.player.hp : undefined);
    this.applyUpgrades();
    // Phones and tablets: a thumb stick and buttons, above the item bar (you can also tap the ground to walk there).
    this.touch = addTouchControls({
      stick: "wasd",
      lift: inventoryBarClearance(),
      topY: 44,
      buttons: [
        { label: "⚔️<br>USE", code: "Space", color: "rgba(230,80,80,.55)" },
        { label: "TALK<br>OPEN", code: "KeyE", color: "rgba(80,200,120,.55)" },
        { label: "🛡<br>SHIELD", code: "KeyC" },
        { label: "🌀<br>WARP", code: "KeyJ", color: "rgba(150,90,230,.5)" },
      ],
      top: [
        { label: "🎒 BAG", code: "KeyP" },
        { label: "🗺 MAP", code: "KeyO" },
        { label: "⛵ BOAT", code: "KeyB" },
        { label: "💾 SAVE", code: "KeyK" },
        { label: "✖ CLOSE", code: "Escape" },
      ],
    });
    this.kills = saved.player?.kills ?? 0;
    this.farm.load(getSavedCrops());
    // Start where you were when the game last saved (Greenmeadow, a far island...).
    // A brand-new game, or a save from before the islands moved, starts in the Starter Village.
    let spawnX = DEFAULT_SPAWN.x;
    let spawnZ = DEFAULT_SPAWN.y;
    const shift = saved.player ? oldMapShift(saved.mapVersion) : undefined;
    if (saved.player && shift) {
      // Saves from before the world grew: slide the spot over to where it is now.
      const x = saved.player.x / SAVE_SCALE + shift.x;
      const z = saved.player.y / SAVE_SCALE + shift.y;
      const tx = Math.floor(x);
      const tz = Math.floor(z);
      const ground = isBridgeTile(tx, tz) || (isIslandTile(tx, tz) && !isWaterTile(tx, tz));
      if (ground && !this.collision.hits(x, z, 0.45)) {
        spawnX = x;
        spawnZ = z;
      }
    }
    this.lastSafePos = { x: spawnX, z: spawnZ };
    this.player.setPosition(spawnX, spawnZ);
    this.worldScene.add(this.player.rig.root);
    this.applyEquipment();

    setInventorySelectHandler((index) => this.selectInventoryItem(index));
    // Save when the tab is closed or hidden, so progress isn't lost.
    const saveOnLeave = () => {
      if (!this.player.isDead) this.saveCurrentGame(true);
    };
    window.addEventListener("pagehide", saveOnLeave);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") saveOnLeave();
    });
    setBirdNoteHandler((id, text) => setBirdNote(id, text));
    setInventoryPageHandler((page) => (this.inventoryPage = page));
    setGearHandler((key) => this.useGear(key));
    setItemUseHandler((id) => this.usePotion(id));
    setNotebookHandler(() => {
      if (!this.busy && !this.birdCard && !this.binoculars) this.toggleNotebook();
    });
    setInventoryModalHandlers(
      () => this.saveCurrentGame(),
      () => this.closeInventory(),
    );
    this.refreshInventoryModal(false);

    this.minimap = drawMinimap(false);
    this.bigMap = drawMinimap(true);
    this.markCarnivalOnMaps();
    this.minimapWrap = document.createElement("div");
    Object.assign(this.minimapWrap.style, { position: "fixed", zIndex: "99997", background: "#2a7fa3", border: "2px solid #263b32", borderRadius: "6px", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,.4)", lineHeight: "0" });
    for (const canvas of [this.minimap, this.bigMap]) {
      Object.assign(canvas.style, { width: "100%", height: "100%", imageRendering: "pixelated", opacity: "1" });
      this.minimapWrap.appendChild(canvas);
    }
    this.minimapMarker = document.createElement("div");
    Object.assign(this.minimapMarker.style, { position: "absolute", width: "6px", height: "6px", marginLeft: "-3px", marginTop: "-3px", background: "#ff4d4d", border: "1px solid #fff", borderRadius: "50%" });
    this.minimapWrap.appendChild(this.minimapMarker);
    document.body.appendChild(this.minimapWrap);
    this.buildCompass();
    this.setMapMode("small");

    window.addEventListener("resize", () => this.resize());
    this.resize();
    this.snapCamera();
    this.addVignette();
    this.showTitle();
    requestAnimationFrame(() => (this.fade.style.opacity = "0"));
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // --- The title screen: the camera flies slowly round your island until you press a key ---

  private titleEl?: HTMLDivElement;
  private titleAngle = 0;

  private showTitle() {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", inset: "0", zIndex: "99999", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff6d8", textAlign: "center", cursor: "pointer", transition: "opacity .8s",
      background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(10,14,10,.55) 100%)",
    });
    el.innerHTML = `
      <div style="font-size:min(13vw,110px);font-weight:900;letter-spacing:4px;line-height:1;
        background:linear-gradient(180deg,#fff6c8 0%,#ffd86a 45%,#e8902a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
        filter:drop-shadow(0 4px 0 #5a3214) drop-shadow(0 10px 18px rgba(0,0,0,.55))">GREENMEADOW</div>
      <div style="font-size:min(4vw,24px);margin-top:12px;letter-spacing:6px;color:#d8f0c0;text-shadow:0 2px 6px #000">🌿 AN ISLAND ADVENTURE 🌿</div>
      <div data-gm-news style="display:none;margin-top:min(4vh,26px);max-width:min(560px,88vw);max-height:30vh;overflow:auto;text-align:left;
        background:rgba(20,30,24,.78);border:2px solid #ffe08a;border-radius:12px;padding:10px 16px;font-size:min(3.4vw,15px);line-height:1.5;color:#fff6d8"></div>
      <div class="gm-start" style="margin-top:min(6vh,40px);font-size:min(4.5vw,26px);font-weight:900;color:#fff;text-shadow:0 2px 8px #000">▶ PRESS ANY KEY TO PLAY ◀</div>
      <button data-gm-trailer style="margin-top:16px;padding:9px 22px;font-size:min(3.6vw,18px);font-weight:900;cursor:pointer;border-radius:12px;
        border:2px solid #ffe08a;background:rgba(30,20,10,.7);color:#ffe08a;font-family:inherit">🎬 WATCH THE TRAILER</button>
      <style>.gm-start{animation:gmPulse 1.6s ease-in-out infinite}@keyframes gmPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.45;transform:scale(.96)}}</style>`;
    el.dataset.gmTitle = "1";
    // What's new: shown right here on the title screen (not as a box that covers the game afterwards).
    const card = document.querySelector<HTMLDivElement>("[data-gm-update]");
    const news = el.querySelector<HTMLDivElement>("[data-gm-news]")!;
    if (card) {
      const list = card.cloneNode(true) as HTMLDivElement;
      list.querySelectorAll("button").forEach((b) => b.parentElement?.remove());
      const heading = list.firstElementChild as HTMLElement | null;
      if (heading) heading.outerHTML = `<div style="font-weight:900;color:#ffe08a;text-align:center;margin-bottom:4px">🎉 NEW IN THIS UPDATE 🎉</div>`;
      news.innerHTML = list.innerHTML;
      news.style.display = "block";
      // Scrolling the list (or tapping it) shouldn't start the game.
      news.addEventListener("pointerdown", (e) => e.stopPropagation(), true);
    }
    document.body.appendChild(el);
    this.titleEl = el;
    const start = (e: Event) => {
      // The trailer button plays the trailer instead of starting the game.
      if ((e.target as HTMLElement | null)?.closest?.("[data-gm-trailer]")) {
        e.preventDefault();
        e.stopPropagation();
        this.startTrailer();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      this.stopTrailer();
      window.removeEventListener("keydown", start, true);
      el.removeEventListener("pointerdown", start, true);
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
      delete el.dataset.gmTitle;
      // You've seen what's new on the title screen: close the update box too.
      document.querySelector<HTMLButtonElement>("[data-gm-update] button")?.click();
      window.setTimeout(() => el.remove(), 900);
      this.titleEl = undefined;
      playQuestComplete();
      this.snapCamera();
    };
    window.addEventListener("keydown", start, true);
    el.addEventListener("pointerdown", start, true);
  }

  // --- The trailer: a little movie of Greenmeadow, flying over the islands ---

  private trailer?: { start: number; el: HTMLDivElement; text: HTMLDivElement; shot: number; clock: { day: number; minutes: number } };

  /** The shots: where the camera flies, the time of day, the weather, and the words on screen. */
  private trailerShots() {
    const s = DEFAULT_SPAWN;
    const isl = (i: number) => ISLANDS[Math.min(ISLANDS.length - 1, i)];
    const a = isl(3);
    const b = isl(6);
    const c = isl(9);
    const cave = this.world.dungeonDoors.find((d) => d.spot.id === Game.ENDLESS_ID) ?? this.world.dungeonDoors[0];
    type Shot = { big: string; small: string; mins: number; rain?: boolean; storm?: boolean; from: number[]; to: number[]; look: number[]; lookTo?: number[]; ms: number };
    const shots: Shot[] = [
      { big: "", small: "", mins: 6 * 60 + 20, from: [s.x - 30, 26, s.y + 30], to: [s.x + 10, 18, s.y + 24], look: [s.x, 0, s.y], ms: 3500 },
      { big: "GREENMEADOW", small: "AN ISLAND ADVENTURE", mins: 6 * 60 + 40, from: [s.x + 10, 18, s.y + 24], to: [s.x + 26, 12, s.y - 4], look: [s.x, 1, s.y], ms: 6000 },
      { big: "A WORLD OF ISLANDS", small: "waiting to be explored", mins: 12 * 60, from: [a.x - a.radiusX * 1.4, 34, a.y + a.radiusY * 1.6], to: [a.x + a.radiusX * 1.4, 30, a.y + a.radiusY * 0.6], look: [a.x, 0, a.y], ms: 6000 },
      { big: "SAIL THE OPEN SEA", small: "with dolphins at your side", mins: 17 * 60 + 40, from: [b.x + b.radiusX + 22, 3, b.y + 14], to: [b.x + b.radiusX + 4, 2.5, b.y + 2], look: [b.x, 1, b.y], ms: 6000 },
      { big: "BRAVE THE STORMS", small: "", mins: 15 * 60, rain: true, storm: true, from: [s.x - 12, 7, s.y + 14], to: [s.x + 8, 6, s.y + 12], look: [s.x, 2, s.y], ms: 5500 },
      { big: "UNDER A SKY FULL OF STARS", small: "make a wish", mins: 23 * 60, from: [c.x, 5, c.y + c.radiusY + 6], to: [c.x + 10, 6, c.y + c.radiusY + 4], look: [c.x, 30, c.y - 60], ms: 6000 },
      { big: "FIGHT. DIVE. DISCOVER.", small: "how deep can you go?", mins: 10 * 60, from: [cave.x - 9, 6, cave.z + 10], to: [cave.x + 9, 5, cave.z + 8], look: [cave.x, 1.5, cave.z - 1], ms: 6000 },
      { big: "GREENMEADOW", small: "▶ PRESS ANY KEY TO PLAY", mins: 18 * 60 + 30, from: [s.x + 30, 30, s.y + 30], to: [s.x - 20, 38, s.y + 40], look: [s.x, 0, s.y], ms: 8000 },
    ];
    return shots;
  }

  private startTrailer() {
    if (this.trailer || !this.titleEl) return;
    this.titleEl.style.opacity = "0";
    const el = document.createElement("div");
    Object.assign(el.style, { position: "fixed", inset: "0", zIndex: "99998", pointerEvents: "none", fontFamily: "'Trebuchet MS', system-ui, sans-serif" });
    // Black bars top and bottom, like at the movies.
    el.innerHTML = `<div style="position:absolute;left:0;right:0;top:0;height:11vh;background:#000"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:11vh;background:#000"></div>
      <div style="position:absolute;right:16px;bottom:3vh;color:#aaa;font-size:13px">press any key to play</div>`;
    const text = document.createElement("div");
    Object.assign(text.style, { position: "absolute", left: "0", right: "0", top: "50%", transform: "translateY(-50%)", textAlign: "center", transition: "opacity .8s", opacity: "0" });
    el.appendChild(text);
    document.body.appendChild(el);
    this.trailer = { start: this.now, el, text, shot: -1, clock: getClock() };
    startMusic();
  }

  private stopTrailer() {
    const t = this.trailer;
    if (!t) return;
    t.el.remove();
    restoreClock(t.clock.day, t.clock.minutes);
    this.ambient.forceWeather(undefined);
    this.trailer = undefined;
  }

  private updateTrailer(dt: number) {
    const t = this.trailer!;
    const shots = this.trailerShots();
    let at = this.now - t.start;
    let i = 0;
    while (i < shots.length && at > shots[i].ms) at -= shots[i++].ms;
    if (i >= shots.length) {
      // The end: back to the title screen.
      this.stopTrailer();
      if (this.titleEl) this.titleEl.style.opacity = "1";
      return;
    }
    const shot = shots[i];
    if (i !== t.shot) {
      t.shot = i;
      setTimeOfDay(shot.mins);
      this.ambient.forceWeather(!!shot.rain, !!shot.storm);
      t.text.style.opacity = "0";
      if (shot.big) {
        window.setTimeout(() => {
          if (this.trailer !== t) return;
          const gold = shot.big === "GREENMEADOW";
          t.text.innerHTML = `<div style="font-size:${gold ? "min(13vw,110px)" : "min(8vw,64px)"};font-weight:900;letter-spacing:4px;line-height:1.05;
            ${gold ? "background:linear-gradient(180deg,#fff6c8 0%,#ffd86a 45%,#e8902a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 0 #5a3214) drop-shadow(0 10px 18px rgba(0,0,0,.6))" : "color:#fff;text-shadow:0 4px 0 #2a1a0a, 0 8px 22px rgba(0,0,0,.8)"}">${shot.big}</div>
            <div style="margin-top:14px;font-size:min(4vw,24px);letter-spacing:6px;color:#ffe8b0;text-shadow:0 2px 8px #000">${shot.small}</div>`;
          t.text.style.opacity = "1";
        }, 700);
        // Fade the words out before the next shot (the last one stays).
        if (i < shots.length - 1) window.setTimeout(() => this.trailer === t && t.shot === i && (t.text.style.opacity = "0"), shot.ms - 900);
      }
      if (shot.storm) window.setTimeout(() => this.trailer === t && (this.nextBoltAt = 0), 1200);
    }
    // Fly the camera smoothly from one spot to the next.
    const k = at / shot.ms;
    const e = k * k * (3 - 2 * k);
    const lerp = (a: number[], b: number[]) => a.map((v, j) => v + (b[j] - v) * e);
    const [cx, cy, cz] = lerp(shot.from, shot.to);
    const [lx, ly, lz] = lerp(shot.look, shot.lookTo ?? shot.look);
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(lx, ly, lz);
    // The world keeps living: rain, fireflies, stars, lightning.
    this.ambient.update(dt, this.now, cx, cz, getNightAmount(), true);
    this.updateLighting();
    this.updateStorm(dt);
  }

  /** While the title is up: circle the camera round the player, high up, looking down at the island. */
  private updateTitleCamera(dt: number) {
    this.titleAngle += dt * 0.12;
    const p = this.player.pos;
    const r = 17;
    this.camera.position.set(p.x + Math.sin(this.titleAngle) * r, 9, p.z + Math.cos(this.titleAngle) * r);
    this.camera.lookAt(p.x, 0.5, p.z);
  }

  /** A soft dark edge round the screen, like a painting (it draws your eye to the middle). */
  private addVignette() {
    const v = document.createElement("div");
    Object.assign(v.style, {
      position: "fixed", inset: "0", pointerEvents: "none", zIndex: "5",
      background: "radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 55%, rgba(20,12,4,.38) 100%)",
    });
    document.body.appendChild(v);
  }

  // --- Setup --------------------------------------------------------------------

  /** The compass in the corner: N E S W, turning with the camera so N always points north. */
  private buildCompass() {
    const wrap = document.createElement("div");
    Object.assign(wrap.style, {
      position: "fixed",
      right: "10px",
      top: "240px",
      width: "78px",
      height: "78px",
      zIndex: "99997",
      borderRadius: "50%",
      background: "radial-gradient(circle, #f4ecd2 0 55%, #d9c99a 56% 100%)",
      border: "3px solid #6b4a2a",
      boxShadow: "0 2px 8px rgba(0,0,0,.45)",
      pointerEvents: "none",
      fontFamily: "monospace",
    });
    const dial = document.createElement("div");
    Object.assign(dial.style, { position: "absolute", inset: "0" });
    const letters: HTMLDivElement[] = [];
    const marks: Array<[string, number, string]> = [["N", 0, "#d42a2a"], ["E", 90, "#2a2a2a"], ["S", 180, "#2a2a2a"], ["W", 270, "#2a2a2a"]];
    for (const [text, deg, color] of marks) {
      const arm = document.createElement("div");
      Object.assign(arm.style, { position: "absolute", left: "50%", top: "50%", width: "0", height: "0", transform: `rotate(${deg}deg)` });
      const letter = document.createElement("div");
      letter.textContent = text;
      Object.assign(letter.style, {
        position: "absolute",
        left: "-8px",
        top: "-37px",
        width: "16px",
        textAlign: "center",
        fontSize: text === "N" ? "16px" : "13px",
        fontWeight: "bold",
        color,
      });
      letter.dataset.deg = String(deg);
      arm.appendChild(letter);
      dial.appendChild(arm);
      letters.push(letter);
    }
    // The needle: red half points north.
    const needle = document.createElement("div");
    Object.assign(needle.style, {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: "8px",
      height: "40px",
      marginLeft: "-4px",
      marginTop: "-20px",
      background: "linear-gradient(#d42a2a 0 50%, #e8e2cc 50% 100%)",
      clipPath: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)",
    });
    dial.appendChild(needle);
    const pin = document.createElement("div");
    Object.assign(pin.style, { position: "absolute", left: "50%", top: "50%", width: "6px", height: "6px", margin: "-3px 0 0 -3px", borderRadius: "50%", background: "#6b4a2a" });
    // Your arrow: which way you're facing (it lights up green while you're moving that way).
    const arrow = document.createElement("div");
    Object.assign(arrow.style, { position: "absolute", left: "50%", top: "50%", width: "0", height: "0" });
    const head = document.createElement("div");
    Object.assign(head.style, {
      position: "absolute", left: "-9px", top: "-34px", width: "18px", height: "26px",
      background: "#3a8ad8", clipPath: "polygon(50% 0, 100% 75%, 62% 62%, 62% 100%, 38% 100%, 38% 62%, 0 75%)",
      filter: "drop-shadow(0 0 2px #fff)", transition: "background .2s",
    });
    arrow.appendChild(head);
    dial.appendChild(arrow);
    // Below the compass: the way you're heading, in words.
    const label = document.createElement("div");
    Object.assign(label.style, {
      position: "absolute", left: "50%", top: "84px", transform: "translateX(-50%)", whiteSpace: "nowrap",
      background: "rgba(40,28,16,.75)", color: "#fff6d8", borderRadius: "6px", padding: "1px 6px", fontSize: "11px", fontWeight: "bold", fontFamily: "'Trebuchet MS', sans-serif",
    });
    wrap.append(dial, pin, label);
    document.body.appendChild(wrap);
    this.compass = { wrap, dial, letters, arrow, head, label };
  }

  private updateCompass() {
    const c = this.compass;
    if (!c) return;
    // Hidden behind menus and the big map, so it never covers them.
    const show = this.mapMode !== "big" && !this.inventoryOpen && !this.shop && !this.chestScreen && !this.birdCard && !this.binoculars;
    c.wrap.style.display = show ? "block" : "none";
    if (!show) return;
    c.wrap.style.top = this.mapMode === "small" && this.minimapWrap.style.visibility !== "hidden" ? `${48 + this.smallMapWidth() * (this.mapRegion.h / this.mapRegion.w)}px` : "40px";
    const deg = (this.activeYaw * 180) / Math.PI;
    // Your arrow: the way you face, measured from north (north is -z on the map, east is +x).
    const p = this.player;
    const face = (Math.atan2(p.facing.x, -p.facing.z) * 180) / Math.PI;
    c.arrow.style.transform = `rotate(${face}deg)`;
    const moved = Math.hypot(p.pos.x - this.compassLast.x, p.pos.z - this.compassLast.z) > 0.005;
    this.compassLast.x = p.pos.x;
    this.compassLast.z = p.pos.z;
    c.head.style.background = moved ? "#3ac85a" : "#3a8ad8";
    const dir = Game.DIRECTIONS[(Math.round(face / 45) + 8) % 8];
    const text = `${moved ? "Going" : "Facing"} ${dir}`;
    if (text !== this.compassLast.text) {
      this.compassLast.text = text;
      c.label.textContent = text;
    }
    const key = deg.toFixed(1);
    if (c.dial.dataset.deg === key) return;
    c.dial.dataset.deg = key;
    c.dial.style.transform = `rotate(${deg}deg)`;
    // Keep the letters standing upright while the dial turns.
    for (const letter of c.letters) letter.style.transform = `rotate(${-deg - Number(letter.dataset.deg)}deg)`;
  }

  /** Which map a spot is on: the home islands, or the second islands. */
  private regionAt(x: number, z: number): MapRegion | undefined {
    const island = islandAt(x, z);
    if (!island) return undefined;
    return island.id === "carnival" || island.id === "derby" ? CARNIVAL_REGION : NORTH_SET.has(island.id) ? NORTH_REGION : WEST_SET.has(island.id) ? WEST_REGION : AWAY_ISLANDS.has(island.id) ? AWAY_REGION : HOME_REGION;
  }


  /** M cycles: small corner map, big world map with names, then hidden. */
  /** Width of the corner map: bigger for the second islands. */
  private smallMapWidth(): number {
    return 260;
  }

  private setMapMode(mode: "small" | "big" | "hidden") {
    this.mapMode = mode;
    const wrap = this.minimapWrap.style;
    wrap.display = mode === "hidden" ? "none" : "block";
    const big = mode === "big";
    // Keep the map's shape: it shows just the place you're in.
    const region = this.mapRegion;
    const aspect = region.h / region.w;
    const bigW = Math.min(window.innerWidth * 0.92, (window.innerHeight * 0.8) / aspect);
    const w = big ? bigW : this.smallMapWidth();
    const width = `${w}px`;
    const height = `${w * aspect}px`;
    Object.assign(wrap, big
      ? { right: "auto", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width, height }
      : { right: "10px", top: "40px", left: "auto", transform: "none", width, height });
    // Show just the region's part of the world picture.
    for (const canvas of [this.minimap, this.bigMap]) {
      Object.assign(canvas.style, {
        position: "absolute",
        width: `${(WORLD_COLS / region.w) * 100}%`,
        height: `${(WORLD_ROWS / region.h) * 100}%`,
        left: `${(-region.x / region.w) * 100}%`,
        top: `${(-region.y / region.h) * 100}%`,
      });
    }
    // Cover up the home islands' corner on the second islands' map.
    if (!this.mapMask) {
      this.mapMask = document.createElement("div");
      Object.assign(this.mapMask.style, { position: "absolute", background: "#2a7fa3", pointerEvents: "none" });
      this.minimapWrap.insertBefore(this.mapMask, this.minimapMarker);
    }
    Object.assign(this.mapMask.style, region.key === "away"
      ? {
          display: "block",
          left: `${((AWAY_HIDE.x - region.x) / region.w) * 100}%`,
          top: `${((AWAY_HIDE.y - region.y) / region.h) * 100}%`,
          width: `${(AWAY_HIDE.w / region.w) * 100}%`,
          height: `${(AWAY_HIDE.h / region.h) * 100}%`,
        }
      : { display: "none" });
    this.minimap.style.display = big ? "none" : "block";
    this.bigMap.style.display = big ? "block" : "none";
    Object.assign(this.minimapMarker.style, big
      ? { width: "10px", height: "10px", marginLeft: "-5px", marginTop: "-5px" }
      : { width: "6px", height: "6px", marginLeft: "-3px", marginTop: "-3px" });
  }

  private grantStarterItems() {
    const r = this.registry;
    let inventory = readInventory(r.get("inventory"));
    if (r.get("starterToolsGranted") !== true) {
      inventory = addInventoryItem(addInventoryItem(inventory, "axe"), "fishingRod");
      r.set("starterToolsGranted", true);
    }
    if (r.get("starterSwordGranted") !== true) {
      inventory = addInventoryItem(inventory, "sword");
      r.set("starterSwordGranted", true);
    }
    if (r.get("starterShieldGranted") !== true) {
      if (inventory.shield === 0) inventory = addInventoryItem(inventory, "shield");
      r.set("starterShieldGranted", true);
    }
    if (r.get("starterWandGranted") !== true) {
      if (inventory.bow === 0 && INVENTORY_ITEMS[this.selectedItemIndex].id !== "bow") inventory = addInventoryItem(inventory, "bow");
      r.set("starterWandGranted", true);
    }
    if (!isPickaxeGranted()) {
      inventory = addInventoryItem(inventory, "pickaxe");
      markPickaxeGranted();
    }
    if (r.get("equipmentInventoryMigrated") !== true) {
      const selected = INVENTORY_ITEMS[this.selectedItemIndex].id;
      if (isHandEquipment(selected) && inventory[selected] > 0) inventory = removeInventoryItem(inventory, selected);
      if (r.get("armorEquipped") === true && inventory.armor > 0) inventory = removeInventoryItem(inventory, "armor");
      r.set("equipmentInventoryMigrated", true);
    }
    r.set("inventory", inventory);
  }

  private applyEquipment() {
    const inventory = this.inventory;
    const selected = INVENTORY_ITEMS[this.selectedItemIndex].id;
    this.player.setHeldItem(selected);
    // One armor at a time: an old save wearing both gets the plain armor put back in the bag.
    if (wornSuit() && this.registry.get("armorEquipped") === true) {
      this.inventory = addInventoryItem(this.inventory, "armor");
      this.registry.set("armorEquipped", false);
    }
    const armor = this.registry.get("armorEquipped") === true;
    this.player.setWearingArmor(armor || !!wornSuit(), wornSuit());
    this.registry.set("armorEquipped", armor);
    const shield = this.registry.get("shieldRaised") === true && (inventory.shield > 0 || selected === "shield");
    this.player.setShieldRaised(shield);
    this.registry.set("shieldRaised", shield);
  }

  private addSkyLights(scene: THREE.Scene, shadowSize: number) {
    const hemi = new THREE.HemisphereLight(0xffdcae, 0x3a2a1a, DAY.hemi);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffc98a, DAY.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 120 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    return { hemi, sun };
  }

  private buildOverworld() {
    const scene = this.worldScene;
    scene.background = DAY.sky.clone();
    scene.fog = new THREE.Fog(DAY.sky.clone(), 45, 130);
    scene.add(this.worldGroup);
    this.world = buildWorld(this.worldGroup, this.collision);
    this.placeEndlessCave();
    this.placeGriffinPerch();
    this.placeFestival();
    this.markCarnivalOnMaps();
    this.placeSkyCastle();
    this.placeVolcano();
    this.placeBoatRace();
    this.placeFishDerby();
    this.placeStage();
    this.placeWaterPark();
    this.placeMoreFun();
    this.placeNewStage();
    this.decorateForSeason();
    const { hemi, sun } = this.addSkyLights(scene, SHADOW_SIZE);
    this.hemi = hemi;
    this.sun = sun;
    for (let i = 0; i < LIGHT_POOL; i++) {
      const light = new THREE.PointLight(0xffb060, 0, 8, 1.6);
      scene.add(light);
      this.lightPool.push(light);
    }
    this.playerLight = new THREE.PointLight(0xffe0b0, 0, 7, 1.4);
    scene.add(this.playerLight);

    for (let i = 0; i < this.inventory.bonfire; i++) this.addBonfire(i);
    this.placeBoulders();
    this.placeDummies();
    // A house that ended up in the sea (from an older, smaller map) isn't built: it's left out of the world.
    getPlayerHouses().forEach((h, i) => {
      // Crown Isle only keeps its own house in the middle: houses built there are taken away.
      if (islandAt(h.x + BUILDING_WIDTH / 2, h.y + BUILDING_DEPTH / 2)?.id === "crown") removePlayerHouse(i);
      if (!this.houseInWater(h.x, h.y)) this.raisePlayerHouse(h.x, h.y, i, h.wood === true);
    });
    for (const def of NPCS) this.npcs.push(new Npc(def, this.worldGroup, 0, (npc) => this.floatText("Caught one!", npc.pos.x, 2.1, npc.pos.z, "#fff6c8", 600)));
    this.addMorePeople();
    this.addResidents();
    this.spawnEnemies();
    this.placeBirds();
    // Fetch the birds' real photos in the background so their cards show them instantly.
    preloadBirdPhotos(BIRDS.map((b) => b.wiki));
    this.nextFishBubblesAt = randomBetween(2500, 4500);
  }

  // --- Seasons ---------------------------------------------------------------------

  /** In the corner of the Starter Village square, clear of the warp stone and the bakery stall. */
  private static readonly SQUARE_CORNER = { x: DEFAULT_SPAWN.x + 5, z: DEFAULT_SPAWN.y - 10 };
  private static readonly GIFT_KEY = "greenmeadow-christmas-gift";
  private static readonly GIFTS: Array<Array<[InventoryItemId, number]>> = [
    [["goldenApple", 1], ["apple", 4]],
    [["diamond", 1]],
    [["healPotion", 2], ["speedPotion", 1]],
    [["iceGem", 2], ["starShard", 1]],
    [["emerald", 2], ["gold", 3]],
    [["strengthPotion", 1], ["food", 4]],
  ];

  private decorateForSeason() {
    const { x, z } = Game.SQUARE_CORNER;
    if (isSeason("christmas")) this.christmasTree = buildChristmasTree(this.worldGroup, this.collision, this.world.lights, x, z);
    // Halloween: a ring of jack-o'-lanterns around the warp stone.
    const stone = WARP_STONES.find((w) => w.island === "starter");
    if (isSeason("halloween") && stone) buildPumpkins(this.worldGroup, this.world.lights, stone.x, stone.y, 4.2);
  }

  private giftOpenedToday() {
    try {
      return window.localStorage.getItem(Game.GIFT_KEY) === todayKey();
    } catch {
      return false;
    }
  }

  /** One present a day from under the tree (a bigger one on Christmas Day). */
  private openChristmasGift() {
    if (this.giftOpenedToday()) return;
    try {
      window.localStorage.setItem(Game.GIFT_KEY, todayKey());
    } catch {
      /* no storage: still give the present */
    }
    const today = new Date();
    const christmasDay = today.getMonth() === 11 && today.getDate() === 25;
    const gift = Game.GIFTS[Math.floor(Math.random() * Game.GIFTS.length)];
    const coins = christmasDay ? 100 : 25;
    let inventory = this.inventory;
    for (const [id, count] of christmasDay ? [...gift, ["goldenApple", 2] as [InventoryItemId, number]] : gift) {
      for (let i = 0; i < count; i++) inventory = addInventoryItem(inventory, id);
    }
    this.inventory = inventory;
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    const items = gift.map(([id, n]) => `${n} ${INVENTORY_ITEMS.find((it) => it.id === id)?.label ?? id}`).join(", ");
    playChestOpen();
    this.toast(`🎁 ${christmasDay ? "MERRY CHRISTMAS! A big present: " : "A present! "}${coins} coins, ${items}${christmasDay ? " and 2 golden apples" : ""}!`, 4000, "#ffe08a");
    const t = this.christmasTree!;
    this.floatText(`+${coins} 🪙`, t.x, 3, t.z + 2, "#ffe08a");
  }

  // --- Birdwatching ----------------------------------------------------------------

  /** Perch each bird on top of a tree: six around the balcony, one on each outer island. */
  private placeBirds() {
    // A new random seed every game, so the birds are somewhere different each time.
    const rng = new Rng(`birds-${Date.now()}-${Math.random()}`);
    const used = new Set<number>();
    const tall = this.world.trees.filter((t) => t.kind !== "bush");
    const perch = (info: BirdInfo, candidates: typeof tall, extra = false) => {
      const free = candidates.filter((t) => !used.has(t.index) && [...used].every((i) => {
        const other = this.world.trees.find((o) => o.index === i);
        return !other || distance(other.x, other.z, t.x, t.z) > 4;
      }));
      // Extra birds of a kind only go where there's a free tree, so they never pile up.
      if (extra && !free.length) return;
      const tree = free.length ? rng.pick(free) : candidates[0];
      let x: number;
      let y: number;
      let z: number;
      if (tree) {
        used.add(tree.index);
        tree.birdId = info.id;
        // Tucked onto the ledge below the top leaves, often on the far side, so it's half hidden.
        const angle = rng.float(0, Math.PI * 2);
        const ledge = 0.5 * tree.size;
        x = tree.x + Math.cos(angle) * ledge;
        y = 2.6 * tree.size;
        z = tree.z + Math.sin(angle) * ledge;
      } else {
        // No tree free: perch on the balcony's front rail, or on the ground near the island's middle.
        const island = ISLANDS.find((i) => i.id === info.home);
        const spare = this.birds.length;
        x = island ? island.x + 2 : BALCONY.x - 1.8 + (spare % 4) * 1.2;
        y = island ? 0 : 2.3;
        z = island ? island.y + 2 : BALCONY.y + 1.5;
      }
      const model = buildBird(info.look);
      model.root.position.set(x, y, z);
      model.root.rotation.y = rng.float(-0.6, 0.6);
      this.worldGroup.add(model.root);
      this.birds.push({ info, model, x, y, z, phase: rng.float(0, 10) });
    };
    // Birds are common: every kind shows up a few times (pond and pier birds once, they have one spot).
    for (let copy = 0; copy < BIRD_COPIES; copy++) for (const info of BIRDS) {
      const habitat = info.habitat ?? "tree";
      const extra = copy > 0;
      if (extra && (habitat === "pond" || habitat === "pier")) continue;
      if (habitat !== "tree") {
        const spot = this.waterBirdSpot(info, rng);
        const model = buildBird(info.look);
        model.root.position.set(spot.x, spot.y, spot.z);
        model.root.rotation.y = rng.float(0, Math.PI * 2);
        this.worldGroup.add(model.root);
        this.birds.push({ info, model, ...spot, phase: rng.float(0, 10) });
      } else if (info.home === "balcony") {
        perch(info, tall.filter((t) => {
          const d = distance(t.x, t.z, BALCONY.x, BALCONY.y);
          return d > 8 && d < BALCONY_BIRD_RANGE - 2;
        }), extra);
      } else {
        perch(info, tall.filter((t) => islandAt(t.x, t.z)?.id === info.home), extra);
      }
    }
  }

  /** Where a water or shore bird sits: on the pond, just off an island's coast, on its beach, or on the pier. */
  private waterBirdSpot(info: BirdInfo, rng: Rng): { x: number; y: number; z: number } {
    const habitat = info.habitat;
    if (habitat === "pond") {
      const side = this.birds.filter((b) => b.info.habitat === "pond").length ? 1 : -1;
      return { x: POND_CENTER.x + side * 1.6, y: -0.18, z: POND_CENTER.y + 0.3 };
    }
    if (habitat === "pier") {
      const pier = PIER;
      return { x: pier.x + pier.width - 0.6, y: 0, z: pier.y + 0.4 };
    }
    const island = ISLANDS.find((i) => i.id === info.home)!;
    const nearLand = (x: number, z: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !isWaterTile(x + dx, z + dz));
    const nearSea = (x: number, z: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => isWaterTile(x + dx, z + dz));
    const candidates: Array<{ x: number; z: number }> = [];
    for (let z = Math.floor(island.y - island.radiusY - 3); z <= island.y + island.radiusY + 3; z++) {
      for (let x = Math.floor(island.x - island.radiusX - 3); x <= island.x + island.radiusX + 3; x++) {
        if (isBridgeTile(x, z) || distance(x, z, island.x, island.y) > Math.max(island.radiusX, island.radiusY) + 4) continue;
        // Swimmers float one tile out from the beach; shore birds stand on the sand at the water's edge.
        if (habitat === "sea" ? isWaterTile(x, z) && nearLand(x, z) : isCoastTile(x, z) && nearSea(x, z) && !this.collision.hits(x + 0.5, z + 0.5, 0.3)) {
          candidates.push({ x, z });
        }
      }
    }
    const tile = candidates.length ? rng.pick(candidates) : { x: Math.floor(island.x), z: Math.floor(island.y) };
    return { x: tile.x + 0.5, y: habitat === "sea" ? -0.32 : 0, z: tile.z + 0.5 };
  }

  private updateBirds(dt: number) {
    for (const bird of this.birds) {
      bird.phase += dt;
      const { model, info } = bird;
      // Look around now and then, and hop a little.
      model.head.rotation.y = Math.sin(bird.phase * 0.9) > 0.6 ? 0.6 : Math.sin(bird.phase * 0.9) < -0.6 ? -0.6 : 0;
      const swims = info.look.swims === true;
      const hop = !swims && Math.max(0, Math.sin(bird.phase * 2.3)) > 0.97 ? 0.06 : 0;
      // Swimmers bob on the water and slowly turn.
      model.root.position.y = bird.y + hop + (swims ? Math.sin(bird.phase * 1.7) * 0.02 : 0);
      if (swims) model.root.rotation.y += dt * 0.15;
      const flutter = info.id === "hummingbird" ? Math.sin(bird.phase * 60) * 0.9 : hop ? 0.5 : 0;
      model.wings.forEach((wing, i) => (wing.rotation.z = (i ? -1 : 1) * flutter));
    }
  }

  /** While birdwatching: the bird on screen nearest the middle of the view, if any. */
  private birdOnScreen(): BirdSpot | undefined {
    const v = new THREE.Vector3();
    let best: { bird: BirdSpot; d: number } | undefined;
    for (const bird of this.birds) {
      if (distance(this.camTarget.x, this.camTarget.z, bird.x, bird.z) > 20) continue;
      v.set(bird.x, bird.y + 0.15, bird.z).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 0.92 || Math.abs(v.y) > 0.9) continue;
      const d = Math.hypot(v.x, v.y);
      if (!best || d < best.d) best = { bird, d };
    }
    return best?.bird;
  }

  /** The closest bird within spotting range of the player, if any (unknown birds first). */
  private get nearbyBird(): BirdSpot | undefined {
    const p = this.player.pos;
    return this.birds
      .map((b) => ({ b, d: distance(p.x, p.z, b.x, b.z) + (isBirdFound(b.info.id) ? 100 : 0) }))
      .filter(({ b }) => distance(p.x, p.z, b.x, b.z) < BIRD_SPOT_RANGE)
      .sort((a, b) => a.d - b.d)[0]?.b;
  }

  private openBirdCard(bird: BirdSpot, heading: string) {
    const info = bird.info;
    // Seeing its picture and facts counts as finding it.
    const isNew = !isBirdFound(info.id);
    if (isNew) this.onBirdFound(bird);
    const found = isBirdRewarded(info.id);
    const hasFood = this.inventory.food > 0;
    const choices: Array<{ code: string; key: string; label: string; disabled?: boolean; needsNote?: boolean; pick: () => void }> = found
      ? [{ code: "KeyB", key: "B", label: "Close", pick: () => this.closeBirdCard() }]
      : [
          { code: "Digit1", key: "1", label: `Write it in my Bird Journal (+${JOURNAL_REWARD} coins)`, needsNote: true, pick: () => this.recordBird(bird, false) },
          {
            code: "Digit2", key: "2",
            label: hasFood ? `Toss it a crumb, then write it down (uses 1 food, +${FEED_REWARD} coins)` : "Toss it a crumb (you have no food)",
            disabled: !hasFood,
            needsNote: true,
            pick: () => this.recordBird(bird, true),
          },
          { code: "KeyB", key: "B", label: "Close (leave it be for now)", pick: () => this.closeBirdCard() },
        ];
    this.birdCard = { bird, choices: choices.map((c) => ({ ...c, disabled: c.disabled })) };
    this.player.clearAttackRequest();
    showBirdCard(
      info,
      found ? `In your Bird Journal (${foundBirdCount()}/${BIRDS.length})` : isNew ? `${heading} New bird found! (${foundBirdCount()}/${BIRDS.length})` : heading,
      choices.map((c) => ({ key: c.key, label: c.label, disabled: c.disabled, needsNote: c.needsNote, onPick: c.pick })),
      found ? "" : `Bird Journal: ${foundBirdCount()}/${BIRDS.length} found. Write a note about it for bonus coins!`,
      getBirdNote(info.id),
      (text) => setBirdNote(info.id, text),
    );
  }

  private closeBirdCard() {
    this.birdCard = undefined;
    hideBirdCard();
  }

  private recordBird(bird: BirdSpot, fed: boolean) {
    // Coins only for real birdwatching: something has to be written in the notebook.
    if (getBirdNote(bird.info.id).trim().length < MIN_NOTE_LENGTH) return;
    if (fed) this.inventory = removeInventoryItem(this.inventory, "food");
    markBirdRewarded(bird.info.id);
    const coins = fed ? FEED_REWARD : JOURNAL_REWARD;
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.floatText(`+${coins} coins`, bird.x, bird.y + 0.6, bird.z, "#ffe08a");
    playChestOpen();
    this.closeBirdCard();
    if (foundBirdCount() < BIRDS.length) {
      this.say(`${fed ? `The ${bird.info.name} hops closer and sings for you! ` : ""}Written in your Bird Journal. +${coins} coins!`, 3500);
    }
  }

  /** A bird you'd never seen: it goes in the Bird Journal (and finding them all makes you a Bird Expert). */
  private onBirdFound(bird: BirdSpot) {
    markBirdFound(bird.info.id);
    const count = foundBirdCount();
    if (count === BIRDS.length) {
      addBonusMaxHp(BIRD_EXPERT_HEARTS);
      this.player.maxHp += BIRD_EXPERT_HEARTS;
      this.player.heal(BIRD_EXPERT_HEARTS);
      playQuestComplete();
      this.say(`Bird Expert! You found all ${BIRDS.length} birds. (+${BIRD_EXPERT_HEARTS} max heart)`, 6000);
    } else {
      this.toast(`🐦 New bird: ${bird.info.name}! (${count}/${BIRDS.length} found)`, 3500);
    }
  }

  /** While a bird card is open the game waits; returns true if it is open. */
  private updateBirdCard(): boolean {
    const card = this.birdCard;
    if (!card) return false;
    const written = getBirdNote(card.bird.info.id).trim().length >= MIN_NOTE_LENGTH;
    for (const choice of card.choices) {
      if (!choice.disabled && (!choice.needsNote || written) && this.input.justPressed(choice.code)) {
        choice.pick();
        return true;
      }
    }
    if (this.input.justPressed("KeyB") || this.input.justPressed("KeyX") || this.input.justPressed("Escape")) {
      this.closeBirdCard();
    }
    return true;
  }

  private get onBinocularDeck(): boolean {
    const p = this.player.pos;
    return this.area === "world" && distance(p.x, p.z, BALCONY.x, BALCONY.y) < 4.6;
  }

  private startBinoculars() {
    // Start out looking south over the trees in front of the balcony.
    this.binoculars = { x: BALCONY.x, z: BALCONY.y + 8, since: this.now };
    this.player.clearAttackRequest();
  }

  private stopBinoculars() {
    // A quick fade hides the jump from wherever you were looking back to you on the balcony.
    this.transition(() => {
      this.binoculars = undefined;
      setBinocularView(false);
      this.player.clearAttackRequest();
    }, 200);
  }

  /**
   * Looking through the balcony binoculars: arrow keys (or WASD) move the view,
   * Hold the view on a bird and press SPACE (or E) to look at it.
   * The game waits meanwhile; returns true while looking.
   */
  private updateBinoculars(dt: number): boolean {
    const view = this.binoculars;
    if (!view) return false;
    const input = this.input;
    if (this.birdCard) return true;
    if (input.justPressed("KeyB") || input.justPressed("Escape")) {
      this.stopBinoculars();
      return true;
    }
    const inRange = this.birds.filter((b) => distance(b.x, b.z, view.x, view.z) < BINOCULAR_NEARBY);
    let mx = 0;
    let mz = 0;
    if (input.isDown("ArrowLeft", "KeyA")) mx -= 1;
    if (input.isDown("ArrowRight", "KeyD")) mx += 1;
    if (input.isDown("ArrowUp", "KeyW")) mz -= 1;
    if (input.isDown("ArrowDown", "KeyS")) mz += 1;
    // Hold SHIFT to sweep across faster.
    const speed = input.isDown("ShiftLeft", "ShiftRight") ? 30 : 12;
    view.x += mx * speed * dt;
    view.z += mz * speed * dt;
    // Look anywhere over the islands and the sea, just not off the edge of the world.
    view.x = clamp(view.x, 2, WORLD_COLS - 2);
    view.z = clamp(view.z, 2, WORLD_ROWS - 2);
    // Any bird you can see in the binoculars (the one nearest the middle) can be looked at.
    const centered = this.birdOnScreen();
    if (centered !== view.target) {
      view.target = centered;
      view.since = this.now;
    }
    const found = centered && isBirdFound(centered.info.id);
    const caption = centered
      ? found ? `${centered.info.name} is in view · SPACE look again` : "A bird is in view! Press SPACE to see what it is"
      : `${inRange.filter((b) => !isBirdFound(b.info.id)).length} unknown birds nearby. Look around the tree tops!`;
    setBinocularView(true, `${caption}\n← ↑ → ↓ look around · SHIFT faster · B stop birdwatching`);
    if (centered && (input.justPressed("KeyE") || input.justPressed("Space"))) this.openBirdCard(centered, found ? "Through the binoculars" : "Spotted through the binoculars!");
    return true;
  }

  private readBalconySign() {
    this.say(
      "BIRDWATCH BALCONY: Walk up the stairs, or stand close by, and press E to look through the binoculars. " +
        "Use the arrow keys to look around the tree tops. Birds hide in the leaves, so look carefully! " +
        "When a bird is on screen, press SPACE to see its photo and facts and add it to your Bird Journal. Press B to close a bird card, and B again to stop birdwatching.",
      9000,
    );
  }

  /** Bird Journal page for the inventory screen. */
  private birdJournal(): BirdJournal {
    return {
      header: `Found ${foundBirdCount()} of ${BIRDS.length}. Walk up to birds in the trees, or use the binoculars on the Birdwatch Balcony by the market. Press A (or ←) to see the notes you've written.`,
      entries: BIRDS.map((b) => {
        const found = isBirdFound(b.id);
        return {
          id: b.id,
          found,
          title: found ? `${b.name} (${b.scientific})` : "???",
          detail: found ? b.facts.map((f) => `• ${f}`).join("\n") : `Hint: ${b.hint}`,
          note: getBirdNote(b.id),
        };
      }),
    };
  }

  private addBonfire(index: number) {
    const { x, z } = bonfirePosition(index);
    this.flames.push(...buildBonfire(this.world.bonfireGroup, x, z));
    this.world.lights.push({ x, y: 1, z, color: 0xff9a40, intensity: 14, range: 9, flicker: true });
    this.collision.add(x, z, 0.8, 0.8);
  }

  private spawnEnemies() {
    for (const enemy of this.enemies) this.worldGroup.remove(enemy.root);
    this.enemies = [];
    this.burnedSkeletons = 0;
    const rng = new Rng("enemy-seed");
    this.spawnEnemyBatch(rng, BASIC_KINDS, 34);
    if (getElderQuest().completed) this.spawnEliteEnemies();
  }

  /** The giant bosses: one for each group of islands. Beat one and it stays beaten. */
  private static readonly WORLD_BOSSES: Array<{ id: string; name: string; dungeon: string; kind: EnemyKind; hp: number; reward: Array<[InventoryItemId, number]> }> = [
    // Every boss lives deep in a dungeon, with two little helpers.
    { id: "boss-goblinKing", name: "👑 Goblin King", dungeon: "goblin-throne", kind: "goblin", hp: 150, reward: [["goldenApple", 3], ["diamond", 2], ["iron", 8]] },
    { id: "boss-orcWarlord", name: "🐉 Orc Warlord", dungeon: "dragon-lair", kind: "orc", hp: 200, reward: [["goldenApple", 2], ["diamond", 2], ["emerald", 3]] },
    { id: "boss-volcanoWraith", name: "🌋 Volcano Wraith", dungeon: "magma-depths", kind: "wraith", hp: 220, reward: [["goldenApple", 3], ["diamond", 2], ["crystal", 5]] },
    { id: "boss-frostGiant", name: "❄️ Frost Giant", dungeon: "frozen-tomb", kind: "orc", hp: 200, reward: [["goldenApple", 3], ["diamond", 3], ["starShard", 3], ["iceGem", 5]] },
  ];

  /** Things that fall from the sky on some islands, matching their names (not every island has one). */
  private snow?: THREE.Points;
  private snowKind = "";
  /** At Christmas, gentle snow falls everywhere that has nothing else falling. */
  private static readonly CHRISTMAS_SNOW = { what: "snow", colors: [0xffffff, 0xeef6ff], size: 0.14, speed: 1.0, drift: 0.5 };
  private static readonly FALLING: Record<string, { what: string; colors: number[]; size: number; speed: number; drift: number; floor?: number }> = {
    glacier: { what: "snow", colors: [0xffffff, 0xeef6ff], size: 0.18, speed: 1.4, drift: 0.4 },
    frost: { what: "snow", colors: [0xffffff, 0xeef6ff], size: 0.16, speed: 1.2, drift: 0.5 },
    frostfire: { what: "snow and embers", colors: [0xffffff, 0xffffff, 0xff8a3a, 0xffc04a], size: 0.16, speed: 1.3, drift: 0.5 },
    starfall: { what: "falling stars", colors: [0xffe84a, 0xfff6b0, 0xffffff], size: 0.24, speed: 2.2, drift: 0.2, floor: 5 }, // high up in the sky: they never touch the ground
    meteor: { what: "tiny meteors", colors: [0xff6a2a, 0xffa03a, 0xffd04a], size: 0.22, speed: 6, drift: 1.5 },
    comet: { what: "comet sparkles", colors: [0x9fe6ff, 0xffffff, 0x6ab8ff], size: 0.2, speed: 4.5, drift: 2 },
    aurora: { what: "aurora sparkles", colors: [0x4ad9a0, 0xa07aff, 0xbfefff], size: 0.18, speed: 0.6, drift: 0.8 },
    cloud: { what: "rain", colors: [0x9fc8ff, 0xc8e0ff], size: 0.12, speed: 9, drift: 0.2 },
    candy: { what: "candy sprinkles", colors: [0xff6ab0, 0x6ad0ff, 0xffe84a, 0x8aff8a, 0xffffff], size: 0.2, speed: 1.6, drift: 0.6 },
    rainbow: { what: "rainbow confetti", colors: [0xff4a4a, 0xff9a3a, 0xffe84a, 0x4ad96a, 0x4aa0ff, 0xa06aff], size: 0.2, speed: 1.4, drift: 0.9 },
    volcano: { what: "ash", colors: [0x6a6a6a, 0x8a8a8a, 0xff7a2a], size: 0.16, speed: 1.1, drift: 0.7 },
    desert: { what: "blowing sand", colors: [0xe8d090, 0xd8bd7f], size: 0.12, speed: 1, drift: 5 },
    marsh: { what: "mushroom spores", colors: [0xc8ff8a, 0xe8ffb0], size: 0.14, speed: 0.4, drift: 0.6 },
    moon: { what: "moon dust", colors: [0xe8eeff, 0xc8d0ff], size: 0.14, speed: 0.8, drift: 0.4 },
  };

  // --- The weather box at the top of the screen: what's coming, and what's happening now ---

  private weatherEl?: HTMLDivElement;

  private updateWeatherBox() {
    if (!this.weatherEl) {
      // The treasure map hunt is gone: clear any old one.
      localStorage.removeItem(Game.TREASURE_KEY);
      this.weatherEl = document.createElement("div");
      Object.assign(this.weatherEl.style, {
        position: "fixed", left: "50%", top: "8px", transform: "translateX(-50%)", zIndex: "35", pointerEvents: "none", display: "none",
        background: "rgba(30,50,80,.88)", border: "2px solid #bcd8ff", borderRadius: "12px", padding: "6px 16px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#eaf4ff", fontWeight: "900", fontSize: "16px", textAlign: "center",
        boxShadow: "0 3px 10px rgba(0,0,0,.35)",
      });
      document.body.appendChild(this.weatherEl);
    }
    const a = this.ambient;
    const outside = this.area === "world";
    const coming = outside ? a.forecast(this.now) : undefined;
    const p = this.player;
    const fall = outside ? Game.FALLING[islandAt(p.pos.x, p.pos.z)?.id ?? ""] : undefined;
    // Night and morning: a warning before, and news when it happens.
    const { day, minutes: m } = getClock();
    const order: SeasonName[] = ["spring", "summer", "fall", "winter"];
    const nextSeason = order[Math.floor(day / SEASON_DAYS) % 4];
    let time = "";
    if (m >= 17 * 60 && m < 18 * 60) time = "🌇 Night is coming soon!";
    else if (m >= 18 * 60 && m < 20 * 60) time = "🌙 The sun is going down... night is coming!";
    else if (m >= 20 * 60 && m < 20 * 60 + 40) time = "🌙 It's NIGHT! Monsters are out. Stay safe!";
    else if (m >= 4 * 60 && m < 5 * 60) time = "🌅 Morning is coming soon!";
    else if (m >= 5 * 60 && m < 7 * 60) time = "🌅 The sun is coming up!";
    else if (m >= 7 * 60 && m < 7 * 60 + 40) time = `☀️ Good morning! It's day ${day}`;
    if (m >= 21 * 60 && nextSeason !== getSeason()) time = `${SEASON_EMOJI[nextSeason]} ${nextSeason.toUpperCase()} starts tomorrow!`;
    let text = "";
    if (!outside) text = "";
    else if (coming && coming.inMs < 25_000) {
      const secs = Math.ceil(coming.inMs / 1000);
      text = coming.raining
        ? coming.stormy ? `⛈️ A THUNDERSTORM is coming in ${secs} seconds!` : `🌧️ Rain is coming in ${secs} seconds!`
        : `🌤️ The rain will stop in ${secs} seconds`;
    } else if (a.rainAmount > 0.3) text = a.stormy ? "⛈️ THUNDERSTORM! Lightning and rain!" : "🌧️ It's raining!";
    else if (getSeason() === "winter" && !fall) text = "❄️ It's snowing!";
    else if (fall && fall.what === "snow") text = "❄️ It's snowing!";
    const ny = newYearNow();
    if (ny === "eve") {
      const d = new Date();
      const left = Math.max(0, Math.floor((new Date(d.getFullYear() + 1, 0, 1).getTime() - d.getTime()) / 1000));
      const h = Math.floor(left / 3600);
      const mm = Math.floor((left % 3600) / 60);
      time = left <= 10 ? `🎆 ${left}... 🎆` : left < 60 ? `🎆 ${left} SECONDS TO THE NEW YEAR! 🎆` : `🎆 New Year's Eve! ${d.getFullYear() + 1} starts in ${h ? `${h}h ` : ""}${mm}m${time ? ` · ${time}` : ""}`;
    } else if (ny === "day") time = `🎉 HAPPY NEW YEAR ${new Date().getFullYear()}! 🎉${time ? ` · ${time}` : ""}`;
    const flying = outside && p.isFlying ? (this.landFits(p.pos.x, p.pos.z) || islandAt(p.pos.x, p.pos.z) ? "🦅 Press E to land and get off" : "🦅 Fly over land, then press E to get off") : "";
    text = [flying, time, text].filter(Boolean).join("   ·   ");
    if (this.weatherEl.textContent !== text) this.weatherEl.textContent = text;
    const show = text ? "block" : "none";
    if (this.weatherEl.style.display !== show) this.weatherEl.style.display = show;
  }

  // --- Seasons: spring, summer, fall and winter go round every few game days ---

  private seasonNow?: SeasonName;
  /** What falls from the sky in each season (where the island has nothing of its own). */
  private static readonly SEASON_FALL: Record<SeasonName, { what: string; colors: number[]; size: number; speed: number; drift: number } | undefined> = {
    spring: { what: "blossom petals", colors: [0xf8c8dc, 0xf4a6c8, 0xffffff], size: 0.15, speed: 0.55, drift: 1.3 },
    summer: undefined,
    fall: { what: "falling leaves", colors: [0xd9772b, 0xc8442a, 0xe0b23a, 0xa0522d], size: 0.2, speed: 0.75, drift: 1.5 },
    winter: { what: "snow", colors: [0xffffff, 0xeef6ff], size: 0.15, speed: 1.0, drift: 0.5 },
  };
  /** The grass color of each season, and how strongly it shows. */
  private static readonly SEASON_GRASS: Record<SeasonName, [number, number]> = {
    spring: [0x74c44e, 0.55],
    summer: [0x5a8f3c, 0],
    fall: [0xa8883a, 0.6],
    winter: [0xe8eef4, 0.85],
  };
  private static readonly SEASON_HELLO: Record<SeasonName, string> = {
    spring: "🌸 SPRING is here! Flowers are blooming and the trees are pink with blossoms!",
    summer: "☀️ SUMMER is here! Sunny days and green trees everywhere!",
    fall: "🍂 FALL is here! The leaves are turning orange, red and gold!",
    winter: "❄️ WINTER is here! Snow is falling and covering the islands!",
  };

  /** When the season changes, the grass and trees change color and a message pops up. */
  private updateSeason() {
    const season = getSeason();
    if (season === this.seasonNow) return;
    const first = this.seasonNow === undefined;
    this.seasonNow = season;
    this.world.treeField.setSeason(season);
    const [color, mix] = Game.SEASON_GRASS[season];
    seasonGround.color.value.setHex(color);
    seasonGround.mix.value = mix;
    if (!first) {
      this.toast(Game.SEASON_HELLO[season], 4000, "#fff2c8");
      playPop();
    }
  }

  private updateSnow(dt: number) {
    const p = this.player;
    const kind = islandAt(p.pos.x, p.pos.z)?.id ?? "";
    const fall = Game.FALLING[kind] ?? (isSeason("christmas") ? Game.CHRISTMAS_SNOW : Game.SEASON_FALL[getSeason()]);
    const fallKey = `${kind}|${Game.FALLING[kind] ? "" : getSeason()}`;
    if (!fall) {
      if (this.snow) this.snow.visible = false;
      return;
    }
    const W = 40;
    const H = 16;
    const count = 900;
    const floor = fall.floor ?? 0;
    if (!this.snow) {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * W;
        pos[i * 3 + 1] = Math.random() * H;
        pos[i * 3 + 2] = (Math.random() - 0.5) * W;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      // Soft round flakes (not squares).
      const flake = document.createElement("canvas");
      flake.width = flake.height = 32;
      const fx = flake.getContext("2d")!;
      const grad = fx.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.45, "rgba(255,255,255,0.9)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      fx.fillStyle = grad;
      fx.fillRect(0, 0, 32, 32);
      const mat = new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(flake), vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false });
      this.snow = new THREE.Points(geo, mat);
      this.snow.frustumCulled = false;
      this.worldScene.add(this.snow);
    }
    // A different island: color the pieces for what falls here.
    if (this.snowKind !== fallKey) {
      this.snowKind = fallKey;
      const colors = this.snow.geometry.getAttribute("color") as THREE.BufferAttribute;
      const c = new THREE.Color();
      for (let i = 0; i < count; i++) {
        c.setHex(fall.colors[i % fall.colors.length]);
        colors.setXYZ(i, c.r, c.g, c.b);
      }
      colors.needsUpdate = true;
      (this.snow.material as THREE.PointsMaterial).size = fall.size;
      // Start everything at a height that fits (stars stay up in the sky).
      const pos = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) pos.setY(i, floor + Math.random() * H);
    }
    this.snow.visible = true;
    // The flakes stay put in the world (they don't move with you). Ones you walk away from
    // wrap around to the far side of the area around you, so it's always falling where you are.
    this.snow.position.set(0, 0, 0);
    const attr = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    const t = this.now / 1000;
    const px = p.pos.x;
    const pz = p.pos.z;
    const wrap = (v: number, c: number) => c + ((((v - c + W / 2) % W) + W) % W) - W / 2;
    for (let i = 0; i < a.length; i += 3) {
      a[i + 1] -= dt * fall.speed * (0.85 + (i % 7) * 0.05);
      a[i] += (Math.sin(t + i) * 0.4 + (fall.drift > 2 ? 1 : 0)) * dt * fall.drift;
      a[i] = wrap(a[i], px);
      a[i + 2] = wrap(a[i + 2], pz);
      const floor = fall.floor ?? 0;
      if (a[i + 1] < floor) {
        a[i + 1] = H + floor - Math.random() * 2;
        a[i] = px + (Math.random() - 0.5) * W;
        a[i + 2] = pz + (Math.random() - 0.5) * W;
      }
    }
    attr.needsUpdate = true;
  }

  /** A boss was beaten: big rewards, an extra heart, and it never comes back. */
  private onWorldBossBeaten(enemy: Enemy) {
    const b = [...Game.WORLD_BOSSES, Game.SKY_BOSS].find((x) => x.id === enemy.worldBoss);
    if (!b) return;
    this.registry.set("claimedChests", [...readClaimedChests(this.registry.get("claimedChests")), b.id]);
    const coins = 300 * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    let inv = this.inventory;
    for (const [id, n] of b.reward) for (let i = 0; i < n; i++) inv = addInventoryItem(inv, id);
    this.inventory = inv;
    addBonusMaxHp(1);
    this.player.maxHp += 1;
    this.player.heal(this.player.maxHp);
    playQuestComplete();
    this.floatText(`+${coins} coins`, enemy.pos.x, 3, enemy.pos.z, "#ffe08a");
    const loot = b.reward.map(([id, n]) => `${n} ${this.itemLabel(id)}`).join(", ");
    this.toast(`🏆 You beat the ${b.name}! +1 ❤️ heart, ${coins} coins, ${loot}!`, 6000);
  }

  /** "BOSS!" when you first get close to a giant boss. */
  private bossWarned = new Set<string>();

  /** Orc brutes and wraiths: unlocked by finishing the Elder's quest. */
  private spawnEliteEnemies() {
    if (this.enemies.some((e) => e.elite)) return;
    this.spawnEnemyBatch(new Rng("elite-seed"), ELITE_KINDS, 14);
  }

  private spawnEnemyBatch(rng: Rng, kinds: EnemyKind[], count: number) {
    for (let i = 0; i < count; i++) {
      let tx = 0;
      let tz = 0;
      let ok = false;
      for (let attempt = 0; attempt < 100 && !ok; attempt++) {
        tx = rng.between(4, WORLD_COLS - 4);
        tz = rng.between(4, WORLD_ROWS - 4);
        ok =
          !isWaterTile(tx, tz) &&
          !isBridgeTile(tx, tz) &&
          !this.collision.hits(tx + 0.5, tz + 0.5, 0.3) &&
          // Keep the start (in front of the market) and Training Isle safe.
          distance(tx + 0.5, tz + 0.5, DEFAULT_SPAWN.x, DEFAULT_SPAWN.y) > SPAWN_SAFE_RADIUS &&
          distance(tx + 0.5, tz + 0.5, HOME_SPAWN.x, HOME_SPAWN.y) > SPAWN_SAFE_RADIUS &&
          islandAt(tx + 0.5, tz + 0.5)?.id !== "training";
      }
      if (!ok) continue;
      const enemy = new Enemy(tx + 0.5, tz + 0.5, rng.pick(kinds));
      this.enemies.push(enemy);
      this.worldGroup.add(enemy.root);
    }
  }

  // --- Helpers ------------------------------------------------------------------

  private get inventory(): Inventory {
    return readInventory(this.registry.get("inventory"));
  }

  private set inventory(value: Inventory) {
    this.registry.set("inventory", value);
  }

  private get selectedItem(): InventoryItemId {
    return INVENTORY_ITEMS[this.selectedItemIndex].id;
  }

  private get scene(): THREE.Scene {
    return this.area === "interior" && this.interior ? this.interior.scene : this.worldScene;
  }

  private get activeCollision(): Collision {
    if (this.area === "world" && this.player?.isSailing) return this.seaCollision;
    if (this.area === "world" && this.player?.isFlying) return this.skyCollision;
    return this.area === "interior" && this.interior ? this.interior.room.collision : this.collision;
  }

  private setMessage(text: string, ms = 2200) {
    // Quick hints you're standing next to (like "press F") stay at the bottom.
    // Everything else is news: it goes to the TOP, so it never covers "E Talk to..." and you never wait.
    if (ms > 500) {
      this.toast(text, ms);
      return;
    }
    if (this.onRide) return; // no "press F" hints for things you're flying over
    this.message = text;
    this.messageUntil = this.now + ms;
  }

  private get showingMessage() {
    return this.now < this.messageUntil;
  }

  private say(text: string, ms = 4200) {
    setHudLine("dialogue", text, DIALOGUE);
    this.dialogueUntil = this.now + ms;
  }

  /** News about what's happening: it shows at the TOP of the screen, under the weather and time box. */
  private toast(text: string, ms = 1800, color = "#fff2b3") {
    if (!this.newsEl) {
      this.newsEl = document.createElement("div");
      Object.assign(this.newsEl.style, {
        position: "fixed", left: "50%", top: "52px", transform: "translateX(-50%)", zIndex: "36", pointerEvents: "none",
        display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", width: "min(94vw, 720px)",
      });
      document.body.appendChild(this.newsEl);
    }
    // The same news again just stays up longer.
    const same = [...this.newsEl.children].find((c) => (c as HTMLElement).dataset.text === text) as HTMLElement | undefined;
    const item = same ?? document.createElement("div");
    if (!same) {
      item.dataset.text = text;
      item.textContent = text;
      Object.assign(item.style, {
        background: "rgba(29,41,36,.9)", color, border: "2px solid rgba(255,255,255,.25)", borderRadius: "10px", padding: "5px 14px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", fontWeight: "800", fontSize: "15px", textAlign: "center",
        boxShadow: "0 2px 8px rgba(0,0,0,.35)", transition: "opacity .3s", maxWidth: "100%",
      });
      this.newsEl.appendChild(item);
      // Only the newest 3 at once.
      while (this.newsEl.children.length > 3) this.newsEl.firstElementChild?.remove();
    }
    window.clearTimeout(Number(item.dataset.timer ?? 0));
    item.style.opacity = "1";
    const life = Math.max(ms, 2200);
    item.dataset.timer = String(window.setTimeout(() => {
      item.style.opacity = "0";
      window.setTimeout(() => item.remove(), 320);
    }, life));
    this.toastUntil = this.now + ms;
  }
  private newsEl?: HTMLDivElement;

  private floatText(text: string, x: number, y: number, z: number, color: string, delay = 0, size = 14): FloatText {
    const el = document.createElement("div");
    el.textContent = text;
    Object.assign(el.style, { position: "absolute", transform: "translate(-50%,-50%)", color, fontSize: `${size}px`, fontWeight: "bold", textShadow: "0 0 3px #202018, 1px 1px 0 #202018", whiteSpace: "nowrap", opacity: "0" });
    this.floatLayer.appendChild(el);
    const f: FloatText = { el, world: new THREE.Vector3(x, y, z), born: this.now + delay, life: 1500, scene: this.scene };
    this.floats.push(f);
    return f;
  }

  private resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private pickGround = (ndc: { x: number; y: number }) => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? { x: hit.x, z: hit.z } : null;
  };

  // --- Main loop ----------------------------------------------------------------

  /**
   * Keep an eye on the frame rate the whole time: every few seconds under ~40 fps,
   * step down to a lighter look (simpler shadows, then a lower resolution, then no shadows).
   */
  private watchFrameRate(rawDt: number) {
    if (this.qualityStep >= 4) return;
    // A long pause (a tab in the background, a menu loading) isn't the game being slow.
    if (rawDt > 0.5) return;
    this.perfTime += rawDt;
    this.perfFrames++;
    if (this.perfTime < 3) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfTime = 0;
    this.perfFrames = 0;
    if (fps < 40) this.lowerQuality();
  }

  private lowerQuality() {
    this.qualityStep++;
    const r = this.renderer;
    const shadowSize = (size: number) => {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    };
    if (this.qualityStep === 1) {
      r.shadowMap.type = THREE.PCFShadowMap;
      shadowSize(1024);
    } else if (this.qualityStep === 2) {
      r.setPixelRatio(0.8);
      shadowSize(512);
    } else if (this.qualityStep === 3) {
      r.setPixelRatio(0.65);
    } else {
      // Last step: no shadows at all.
      r.shadowMap.enabled = false;
      this.sun.castShadow = false;
    }
    this.resize();
  }

  private frame() {
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    this.watchFrameRate(rawDt);
    this.now += dt * 1000;
    windTime.value = this.now / 1000;
    const input = this.input;

    if (this.titleEl) {
      // The title screen: the world lives (sky, water, trees) but you don't play yet.
      if (this.trailer) this.updateTrailer(dt);
      else {
        this.updateLighting();
        this.updateTitleCamera(dt);
      }
      this.renderer.render(this.scene, this.camera);
      input.endFrame();
      return;
    }
    if (input.wheel) this.zoom = clamp(this.zoom + input.wheel * 0.1, 0.45, 2.2);
    // M on the quest page shows (or hides) the quests you've finished; anywhere else it's the map.
    if (input.justPressed("KeyM") && this.inventoryOpen && this.inventoryPage === "quests") {
      this.showDoneQuests = !this.showDoneQuests;
      this.refreshInventoryModal(true);
    } else if (input.justPressed("KeyM")) this.setMapMode(this.mapMode === "small" ? "big" : this.mapMode === "big" ? "hidden" : "small");

    input.mouseLook = settings.camera === "mouse" && this.area === "world";
    // The phone controls step aside while the screen fades between places.
    this.touch?.show(!this.busy);
    if (this.now >= this.nextMoodCheck) {
      this.nextMoodCheck = this.now + 800;
      setMusicMood(this.musicMood());
    }
    // A big hit freezes the action for a split second (the sparks and camera keep going).
    const frozen = this.juice.frozen(dt * 1000);
    if (frozen) this.player.clearAttackRequest();
    else if (!this.busy && !this.updateAppleArcade(dt) && !this.updateRhythm(dt) && !this.updatePetBattle() && !this.updateTrainMenu() && !this.updateWarpMenu() && !this.updateShop() && !this.updateChestScreen() && !this.updateBirdCard() && !this.updateBinoculars(dt) && !this.updateInventoryScreen() && !this.updateWorldMap()) this.update(dt);
    else this.player.clearAttackRequest();

    this.juice.update(dt);
    this.updateFlames(dt);
    this.updateLighting();
    this.updateCamera(dt);
    this.applyUnderwater();
    this.camera.position.add(this.juice.shakeOffset(this.shakeVec));
    this.updateCompass();
    this.updateChat();
    updateOcclusion(this.camera, this.player.pos.x, this.player.pos.z, true, this.player.elevation + this.player.jumpY);
    this.updateOverlays();
    this.renderer.render(this.scene, this.camera);
    input.endFrame();
  }

  /** Which tune to play: the fight tune when a monster is after you, else day or night. */
  private musicMood(): "day" | "night" | "fight" | "concert" {
    const p = this.player;
    const fighting = !p.isDead && this.fightEnemies.some((e) => !e.dead && !e.asleep && distance(e.pos.x, e.pos.z, p.pos.x, p.pos.z) < (e.boss || e.worldBoss ? 12 : 6));
    if (fighting) return "fight";
    if (this.area === "world" && this.stage && this.concertTime() && distance(p.pos.x, p.pos.z, this.stage.x, this.stage.z) < 32) return "concert";
    return this.area === "world" && getNightAmount() > 0.5 ? "night" : "day";
  }

  /** Riding the balloon, a water slide, the twisty slide or the zip line. */
  private get onRide(): boolean {
    return !!(this.balloonRide || this.slideRide || this.playRide);
  }

  private update(dt: number) {
    const now = this.now;
    const input = this.input;
    // Busy on a ride (or sitting at the concert)? Then no starting other things: no horse on the bleachers, no slide from up in the balloon.
    if (!this.player.isDead) {
      if (this.onRide) for (const code of ["KeyF", "KeyE", "KeyL", "KeyR", "KeyB", "KeyJ", "KeyU"]) input.consume(code);
      else if (this.sitting) for (const code of ["KeyF", "KeyL", "KeyR", "KeyU"]) input.consume(code);
    }
    // The griffin: E by its perch to fly; E in the sky to land.
    if (this.area === "world" && input.justPressed("KeyE") && this.updateGriffinKey()) input.consume("KeyE");
    // On your boat, Space fires the cannon (at the Kraken if it's there).
    // In a snowball fight, Space throws a snowball (instead of swinging your sword).
    if (this.snowFight && input.justPressed("Space")) {
      input.consume("Space");
      this.snowThrow = true;
    }
    // On the griffin, Space shoots a fireball (at the sky raiders).
    if (this.player.isFlying && this.area === "world" && input.justPressed("Space")) {
      input.consume("Space");
      this.skyShoot();
    }
    if (this.player.isSailing && input.justPressed("Space")) {
      input.consume("Space");
      this.fireCannon();
    }
    // Under water, Z swings your net (and doesn't drink a healing potion).
    if (this.dive && input.justPressed("KeyZ")) {
      input.consume("KeyZ");
      this.swingNet();
    }
    // With the ocarina out, its letter keys play notes (and don't do their usual thing).
    if (this.ocarinaEl && this.ocarinaEl.style.display !== "none") {
      OCARINA_NOTES.forEach((note, i) => {
        if (!input.justPressed(note.code)) return;
        input.consume(note.code);
        this.playOcarina(i);
        const btn = this.ocarinaEl?.querySelectorAll("[data-notes] button")[i] as HTMLButtonElement | undefined;
        if (btn) {
          btn.style.transform = "scale(0.88)";
          window.setTimeout(() => (btn.style.transform = ""), 140);
        }
      });
    }
    // N turns the music on and off; V switches the camera view.
    if (input.justPressed("KeyN")) this.toast(toggleMusic() ? "🎵 Music on (N to turn off)" : "🔇 Music off (N to turn on)", 1800);
    if (input.justPressed("KeyV")) {
      const view = nextCameraView();
      this.toast(`${CAMERA_VIEW_NAMES[view]}${this.area === "interior" ? " (for outside)" : ""}  ·  V to switch`, 1800);
    }
    advanceClock(dt * 1000);
    // Feather Armor: a feather floats off every 30 to 60 seconds.
    if (wornSuit()?.id === "featherSuit" && !this.player.isDead) {
      if (this.nextFeatherAt === 0) this.nextFeatherAt = now + randomBetween(30, 60) * 1000;
      else if (now >= this.nextFeatherAt) {
        this.dropFeather();
        this.nextFeatherAt = now + randomBetween(30, 60) * 1000;
      }
    } else {
      this.nextFeatherAt = 0;
    }
    // The Healing Ring: a heart back every 20 seconds.
    if (upgradeActive("healingRing") && !this.player.isDead && this.player.hp < this.player.maxHp) {
      if (now >= this.nextRingHeal) {
        if (this.nextRingHeal > 0) {
          this.player.heal(1);
          this.floatText("+1 ❤", this.player.pos.x, 2.2, this.player.pos.z, "#ff8a9a", 900);
        }
        this.nextRingHeal = now + 20_000;
      }
    } else {
      this.nextRingHeal = 0;
    }

    // Height under the player (stairs, balconies, lofts), applied when the model is placed this frame.
    const before = { x: this.player.pos.x, z: this.player.pos.z };
    // Hold Shift to run (outside); a quick tap jumps instead.
    this.player.sprint = this.area === "world" && this.player.isRunHeld(now) ? 1.6 : 1;
    if (this.player.isFlying) {
      // High in the sky on the griffin (gliding down when you land).
      const want = this.griffinLanding ? this.heightAt(before.x, before.z, 0) : Game.FLY_HEIGHT;
      this.flyHeight += (want - this.flyHeight) * Math.min(1, dt * 1.6);
      this.player.elevation = this.flyHeight;
    } else this.player.elevation = this.player.isSailing ? 0 : this.heightAt(before.x, before.z, this.player.elevation);
    // In the sea or the pond (and not in the boat): swimming.
    const wet = (x: number, z: number) => isWaterTile(Math.floor(x), Math.floor(z)) || isPondWater(Math.floor(x), Math.floor(z));
    this.player.swimming = this.area === "world" && !this.player.isSailing && !this.player.isFlying && !this.balloonRide && wet(this.player.pos.x, this.player.pos.z);
    this.swimOK = this.area === "world" && !this.player.isRiding;
    const { attacking, spin, rolled } = this.player.update(dt, now, input, this.activeCollision, this.pickGround);
    this.swimOK = false;
    this.updateDive();
    if (this.player.swimming) {
      this.updateSwim();
      this.daily("swimSeconds", dt);
    }
    if (this.player.isSailing && this.player.sailPace > 0.2) this.daily("sailSeconds", dt);
    if (rolled) {
      this.daily("rolls");
      // A puff of dust where you dive.
      const pp = this.player.pos;
      this.juice.burst(this.scene, pp.x, 0.25, pp.z, [0xe8dcc0, 0xc8b898, 0xffffff], 10, 2.2, 0.26, 1);
      playSwing();
    }
    if (attacking && this.selectedItem === "bow" && !this.player.isDead) this.shootBow();
    this.updateShots(dt);
    this.updatePets(dt);
    if (this.beltToast && !this.comebackToast && !this.legendToast) {
      this.beltToast = false;
      this.toast("🎁 You got the 🧪 Potion Belt (potions last twice as long) and 🔮 Gem Sense (find diamonds 3 times as often)!", 7000);
      this.saveCurrentGame();
    }
    if (this.armorToast && !this.comebackToast && !this.legendToast && !this.beltToast) {
      this.armorToast = false;
      this.toast("🛡️ Your armor is back! Leather, Feather, Chainmail, Gold, Crystal, Dragon Scale, Pirate Coat and Rainbow. Wear them on the GEAR page (P).", 8000);
      this.saveCurrentGame();
    }
    if (this.legendToast && !this.comebackToast) {
      this.legendToast = false;
      this.toast("🗡️ Your Legendary Blade is back! (The Diamond Sword was a mix-up.)", 6000);
      this.saveCurrentGame();
    }
    if (this.comebackToast) {
      this.comebackToast = false;
      this.toast("🎁 COMEBACK PACK! Horse (whistle with L), every upgrade, +5 hearts, the Legendary Blade, Starlight Armor and 2000 coins!", 9000);
      this.saveCurrentGame();
    }
    this.keepOnLevel(before);
    if (this.area === "world" && !this.player.isSailing && !this.player.isRiding) this.rememberDryLand();
    else if (this.area === "world" && this.player.isRiding) this.keepOutOfWater();
    if (this.area === "world") this.updateBoat();
    SLOT_KEYS.forEach((code, index) => {
      if (input.justPressed(code)) this.selectInventoryItem(index);
    });
    if (input.justPressed("KeyC")) this.toggleShield();
    if (input.justPressed(Game.OCARINA_KEY)) this.toggleOcarina();

    this.updatePotions();
    if (spin && (this.area === "world" || this.interior?.dungeonLevel)) this.spinAttack();
    else if (spin) { this.fireSwing = { start: this.now, spin: true }; playSpin(); }
    this.updateDecor();
    if (this.area === "world") this.updateWorld(dt, attacking);
    else this.updateInterior(attacking, dt);

    if (this.player.isDead && input.justPressed("KeyR")) this.retry();
    if (input.justPressed("KeyK")) this.toast(this.player.isDead ? "You can't save while defeated." : this.saveCurrentGame());
    if (now >= this.nextAutosaveAt) {
      this.nextAutosaveAt = now + AUTOSAVE_MS;
      if (!this.player.isDead) this.saveCurrentGame(true);
    }
    // Save within a couple of seconds whenever items, coins or progress change (a fish caught, a bird found...).
    if (now >= this.nextChangeCheck) {
      this.nextChangeCheck = now + 2000;
      if (!this.player.isDead && this.progressFingerprint() !== this.savedFingerprint) this.saveCurrentGame(true);
    }

    const night = getNightAmount();
    updateHud({ hp: this.player.hp, maxHp: this.player.maxHp, kills: this.kills, level: playerLevel(), swordLevel: swordLevel(), coins: getCoins(this.registry.get("coins")), clock: formatClock(), night: night >= 0.5 });
    updateInventoryBar(this.selectedItemIndex, this.inventory);
    setHudLine("treasure", `Treasure: ${treasureFound()}/${BUILDING_COUNT}`, { x: 6, y: 30, fontSize: 10, color: "#fff2b3" });
    // The controls show for your first minute, then tuck away (? brings them back) so the screen stays clean.
    if (input.justPressed("Slash")) this.helpShown = !this.helpShown;
    if (this.helpShown === undefined) this.helpShown = true;
    if (this.helpShown && now > HELP_AUTO_HIDE_MS && !this.helpPinned) {
      this.helpShown = false;
      this.helpPinned = true;
    }
    setHudLine(
      "hint",
      this.player.isDead
        ? "You died... Press R to retry"
        : !this.helpShown
          ? "? controls"
          : "? hide · WASD/click move · Shift tap jump, hold run · 1-0/- select · SPACE use (hold to charge sword spin) · E interact · C shield · Q dodge roll · B boat · P inventory · K save · M map · O world map · V camera · N music · wheel zoom",
      { x: 6, y: 42, fontSize: 8, color: this.player.isDead ? "#ff6666" : "#cccccc" },
    );
    if (now > this.dialogueUntil) setHudLineVisible("dialogue", false);
    if (now > this.toastUntil) setHudLineVisible("toast", false);
  }

  /** Ground height at a spot for the current area (the world, or a room with a loft). */
  private heightAt(x: number, z: number, current: number): number {
    if (this.area === "world") {
      const st = this.stage;
      if (st && Math.abs(x - st.x) < 5 && z > st.z - 3.4 && z < st.z + 0.6) return st.y + 0.5;
      return groundHeightAt(x, z, current);
    }
    return this.interior?.room.heightAt(x, z, current) ?? 0;
  }

  /**
   * No stepping off a balcony or loft edge, and no hopping up onto one from below:
   * a step that changes your height too much is undone (sliding along the edge if it can).
   */
  private keepOnLevel(before: { x: number; z: number }) {
    const p = this.player.pos;
    const elev = this.player.elevation;
    if (Math.hypot(p.x - before.x, p.z - before.z) > 1.5) return; // teleported (door, respawn)
    const ok = (x: number, z: number) => Math.abs(this.heightAt(x, z, elev) - elev) <= 0.8;
    if (ok(p.x, p.z)) return;
    if (ok(p.x, before.z)) p.z = before.z;
    else if (ok(before.x, p.z)) p.x = before.x;
    else {
      p.x = before.x;
      p.z = before.z;
    }
  }

  /** Remember the last dry spot you stood on (you come back there if you're defeated while out swimming, or save at sea). */
  private rememberDryLand() {
    const p = this.player.pos;
    const tx = Math.floor(p.x);
    const tz = Math.floor(p.z);
    if (!isWaterTile(tx, tz) && !isPondWater(tx, tz)) {
      this.lastSafePos.x = p.x;
      this.lastSafePos.z = p.z;
    }
  }

  /** Splashes and ripples while you swim. */
  // --- Diving: press Y while swimming to dive down and search the sea floor for treasure ---

  private dive?: { start: number };
  private nextDiveAt = 0;
  private diveEl?: HTMLDivElement;
  private airEl?: HTMLDivElement;
  private diveSink = 0;
  /** How long your breath lasts under water. */
  private static readonly AIR_MS = 12_000;

  private updateDive() {
    const p = this.player;
    if (!this.diveEl) {
      this.diveEl = document.createElement("div");
      Object.assign(this.diveEl.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "6", opacity: "0", background: "radial-gradient(ellipse at center, rgba(40,120,170,.3), rgba(10,40,80,.85))" });
      document.body.appendChild(this.diveEl);
      this.airEl = document.createElement("div");
      Object.assign(this.airEl.style, {
        position: "fixed", left: "50%", top: "110px", transform: "translateX(-50%)", zIndex: "30", pointerEvents: "none", display: "none",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#e8f6ff", fontWeight: "900", fontSize: "15px", textAlign: "center", textShadow: "0 0 4px #003",
      });
      document.body.appendChild(this.airEl);
    }
    const air = this.airEl!;
    const y = this.input.justPressed("KeyY");
    if (!this.dive && p.swimming && y) {
      if (this.now < this.nextDiveAt) this.setMessage("Catch your breath first!", 900);
      else {
        this.dive = { start: this.now };
        this.underwater ??= new Underwater(this.worldScene);
        this.underwater.build(p.pos.x, p.pos.z);
        this.juice.burst(this.worldScene, p.pos.x, -0.2, p.pos.z, [0xffffff, 0xcfeeff], 10, 2, 0.22, 4);
        playPop();
        this.setMessage("🤿 You dive under! Swim up to the glowing things and press Z to catch them with your net. Y or Space swims back up.", 3500);
      }
    } else if (this.dive && (y || this.input.justPressed("Space"))) {
      this.surface(false);
      return;
    }
    const d = this.dive;
    this.diveSink += ((d ? 1 : 0) - this.diveSink) * Math.min(1, 0.12);
    p.diveDepth = this.diveSink;
    // A light blue tint going down; once you're under, you see the sea floor itself.
    this.diveEl.style.opacity = String(this.area !== "world" ? 0 : this.diveSink > 0.5 ? 0.22 : this.diveSink * 1.4);
    if (!d) {
      air.style.display = "none";
      return;
    }
    if (!p.swimming) {
      // Swam up onto the shore.
      this.surface(false);
      return;
    }
    // Your air runs down: shown as bubbles.
    const left = Math.max(0, 1 - (this.now - d.start) / Game.AIR_MS);
    const bubbles = Math.ceil(left * 10);
    air.style.display = "block";
    air.innerHTML = `AIR<br><span style="font-size:20px;letter-spacing:2px">${"🫧".repeat(bubbles)}<span style="opacity:.25">${"🫧".repeat(10 - bubbles)}</span></span>`;
    air.style.color = left < 0.3 ? "#ff8a8a" : "#e8f6ff";
    if (Math.random() < 0.12) this.juice.burst(this.worldScene, p.pos.x, -0.15, p.pos.z, [0xe8f6ff], 1, 0.6, 0.12, -2);
    this.updateNet();
    // Show what's in reach of the net.
    const near = this.underwater?.nearest(p.pos.x, p.pos.z, Game.NET_REACH);
    if (near && this.now >= this.netUntil + 1800) this.setMessage(`Press Z to catch it with your net! (${Game.CATCH_NAMES[near.kind]})`, 300);
    if (left <= 0) this.surface(true);
  }

  private underwater?: Underwater;
  private static readonly UNDER_FOG = new THREE.Color(0x1e6a8a);

  /** Under water: hide the land and show the sea floor, with the camera down beside you. */
  private applyUnderwater() {
    const under = this.area === "world" && this.diveSink > 0.5;
    if (this.worldGroup.visible === under) this.worldGroup.visible = !under;
    const uw = this.underwater;
    if (uw) uw.group.visible = under;
    const fog = this.worldScene.fog as THREE.Fog | null;
    if (!under) {
      if (fog && fog.near !== 45) {
        fog.near = 45;
        fog.far = 130;
      }
      return;
    }
    if (fog) {
      fog.near = 2;
      fog.far = 24;
      fog.color.copy(Game.UNDER_FOG);
    }
    (this.worldScene.background as THREE.Color).copy(Game.UNDER_FOG);
    uw?.update(this.now / 1000);
    // Camera: just behind you and a little above, looking at you swimming along.
    const p = this.player.pos;
    const ox = this.camOffset.x;
    const oz = this.camOffset.z;
    const l = Math.hypot(ox, oz) || 1;
    this.camera.position.set(p.x + (ox / l) * 4.2, -1.55, p.z + (oz / l) * 4.2);
    this.camera.lookAt(p.x, -2.35, p.z);
  }

  private static readonly NET_REACH = 1.9;
  private static readonly CATCH_NAMES: Record<CatchKind, string> = { chest: "a treasure chest!", coins: "a pile of coins", shell: "a seashell", fish: "a fish", junk: "something metal", boot: "something brown..." };
  private net?: THREE.Group;
  private netUntil = 0;
  private netStart = 0;

  /** A long-handled net with a hoop and a mesh bag. */
  private buildNet(): THREE.Group {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 6), mat(0x8a5a32));
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.5;
    g.add(handle);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 6, 20), mat(0xc8c8d0, { metalness: 0.5 }));
    hoop.position.z = 1.3;
    g.add(hoop);
    const bag = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.5, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf0f0e8, wireframe: true, transparent: true, opacity: 0.8 }),
    );
    bag.rotation.x = Math.PI / 2;
    bag.position.z = 1.05;
    g.add(bag);
    return g;
  }

  /** Y under water: swoop the net in front of you and catch whatever's closest. */
  private swingNet() {
    if (this.now < this.netUntil) return;
    const p = this.player;
    this.net ??= this.buildNet();
    if (!this.net.parent) this.worldScene.add(this.net);
    this.netStart = this.now;
    this.netUntil = this.now + 450;
    playSwing();
    // Reach a little in front of you.
    const fx = p.pos.x + p.facing.x * 0.6;
    const fz = p.pos.z + p.facing.z * 0.6;
    const it = this.underwater?.nearest(fx, fz, Game.NET_REACH);
    if (!it) {
      this.setMessage("Swoosh! The net caught only water. Get closer to something glowing.", 1500);
      return;
    }
    this.underwater!.take(it);
    this.juice.burst(this.worldScene, it.x, -2.6, it.z, [0xffffff, 0xcfeeff], 12, 1.5, 0.18, -1);
    this.diveFind(it.kind, it.x, it.z);
  }

  private updateNet() {
    const net = this.net;
    if (!net) return;
    const p = this.player;
    const k = (this.now - this.netStart) / 450;
    net.visible = this.dive !== undefined && k < 1;
    if (!net.visible) return;
    // Swing from your side across the front.
    const yaw = Math.atan2(p.facing.x, p.facing.z) + (0.9 - k * 1.8);
    net.position.set(p.pos.x, -2.0, p.pos.z);
    net.rotation.set(0.25, yaw, 0);
  }

  /** Back up to the surface for air. */
  private surface(outOfAir: boolean) {
    const p = this.player;
    this.dive = undefined;
    this.nextDiveAt = this.now + (outOfAir ? 3000 : 1200);
    if (this.airEl) this.airEl.style.display = "none";
    if (this.net) this.net.visible = false;
    this.juice.burst(this.worldScene, p.pos.x, 0, p.pos.z, [0xffffff, 0xcfeeff], 14, 2.5, 0.24, 5);
    if (outOfAir) this.setMessage("😮‍💨 Out of air! You swim up, gasping. Wait a moment before diving again.", 3000);
  }

  /** What you caught in your net. */
  private diveFind(kind: CatchKind, x: number, z: number) {
    if (kind === "chest") {
      const coins = randomBetween(60, 150) * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      const got = this.gainMaterials([["gold", 0.9, 1, 4], ["emerald", 0.6, 1, 2], ["crystal", 0.4, 1, 2], ["diamond", 0.12, 1, 1], ["starShard", 0.08, 1, 1]], x, z);
      this.juice.shake(0.35);
      playQuestComplete();
      this.toast(`💰 You netted a SUNKEN TREASURE CHEST! +${coins} coins${got.length ? `, ${got.join(", ")}` : ""}!`, 5000, "#ffe08a");
    } else if (kind === "coins") {
      const coins = randomBetween(8, 30) * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      playPop(true);
      this.setMessage(`🪙 You netted old coins! +${coins}`, 2500);
    } else if (kind === "shell") {
      const got = this.gainMaterials([["shell", 1, 1, 2]], x, z);
      this.setMessage(`🐚 You netted ${got.join(", ") || "a seashell"}!`, 2500);
    } else if (kind === "fish") {
      this.inventory = addInventoryItem(this.inventory, "fish");
      addStat("fish", 1);
      this.daily("fish");
      this.setMessage("🐟 You caught a fish in your net!", 2500);
    } else if (kind === "junk") {
      const got = this.gainMaterials([["iron", 0.7, 1, 2], ["copper", 0.6, 1, 3]], x, z);
      this.setMessage(got.length ? `⚓ Shipwreck metal: ${got.join(", ")}!` : "⚓ Just a rusty old anchor. Too heavy!", 2500);
    } else {
      this.setMessage("👢 An old boot... you let it sink back down.", 2500);
    }
  }

  private updateSwim() {
    const p = this.player;
    if (!this.swimTip) {
      this.swimTip = true;
      this.toast("🏊 Splash! You're swimming. Press Y to DIVE and catch treasure with your net! Swim back to shore any time, or press B to get in your boat.", 5500, "#bfe6ff");
    }
    if (this.now < this.nextSplashAt || !p.isMovingInWater) return;
    this.nextSplashAt = this.now + 180;
    this.juice.burst(this.worldScene, p.pos.x - p.facing.x * 0.3, -0.25, p.pos.z - p.facing.z * 0.3, [0xffffff, 0xcfeeff], 3, 1.2, 0.2, 4);
  }

  /** On the horse you can't go in the water: if anything pushes you in, back to land. */
  private keepOutOfWater() {
    const p = this.player.pos;
    const tx = Math.floor(p.x);
    const tz = Math.floor(p.z);
    if (isWaterTile(tx, tz) || isPondWater(tx, tz)) {
      this.player.setPosition(this.lastSafePos.x, this.lastSafePos.z);
    } else {
      this.lastSafePos.x = p.x;
      this.lastSafePos.z = p.z;
    }
  }

  /** F: pick a ripe carrot next to you, or plant a seed on the grass in front of you. */
  private useFarm() {
    const p = this.player;
    const crop = this.farm.nearest(p.pos.x, p.pos.z);
    if (crop) {
      if (!this.farm.isRipe(crop)) {
        const pct = Math.floor((crop.grown / GROW_SECONDS) * 100);
        this.setMessage(`This carrot is still growing (${pct}%). Rain makes it grow twice as fast!`);
        return;
      }
      this.farm.harvest(crop);
      const carrots = 2 + (Math.random() < 0.4 ? 1 : 0);
      const seeds = Math.random() < 0.5 ? 1 : 0;
      this.inventory = { ...this.inventory, carrot: this.inventory.carrot + carrots, seeds: this.inventory.seeds + seeds };
      addStat("crops");
      setSavedCrops(this.farm.save());
      playPop();
      this.floatText(`+${carrots} carrots${seeds ? " +1 seed" : ""}`, crop.x + 0.5, 1, crop.z + 0.5, "#ffb050", 1400);
      this.setMessage(`Harvested ${carrots} carrots!${seeds ? " You found a seed too." : ""} Sell them at a shop.`);
      return;
    }
    if (this.inventory.seeds <= 0) {
      this.setMessage("You need carrot seeds to farm. Buy them at the market, then press F on open grass.");
      return;
    }
    const tx = Math.floor(p.pos.x + p.facing.x * 0.9);
    const tz = Math.floor(p.pos.z + p.facing.z * 0.9);
    const blocked =
      !isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || isBridgeTile(tx, tz) || this.collision.hits(tx + 0.5, tz + 0.5, 0.4) ||
      this.world.doors.some((d) => Math.abs(d.x - (tx + 0.5)) < 1.5 && Math.abs(d.z - (tz + 0.5)) < 1.5);
    if (blocked || this.farm.at(tx, tz)) {
      this.setMessage("You can't plant there. Face some open grass and press F.");
      return;
    }
    if (this.farm.count >= MAX_CROPS) {
      this.setMessage(`Your farm is full (${MAX_CROPS} carrots). Pick some before planting more!`);
      return;
    }
    this.inventory = { ...this.inventory, seeds: this.inventory.seeds - 1 };
    this.farm.plant(tx, tz);
    setSavedCrops(this.farm.save());
    playPop();
    this.setMessage(`Planted a carrot! It will be ripe in about ${Math.round(GROW_SECONDS / 60)} minutes (faster in rain). ${this.inventory.seeds} seeds left.`);
  }

  /** A big "what's new" card the first time you play after an update. */
  private static showUpdatePopup() {
    const KEY = "greenmeadowUpdateSeen";
    const VERSION = "2026-12-30k";
    // Turned off: no big list of news pops up when you start the game.
    if (VERSION || localStorage.getItem(KEY) === VERSION) return;
    const card = document.createElement("div");
    Object.assign(card.style, {
      position: "fixed", left: "50%", top: "46%", transform: "translate(-50%,-50%)", zIndex: "99998",
      background: "linear-gradient(160deg,#2c4a3a,#1d2924)", color: "#fff6d8", border: "4px solid #ffe08a", borderRadius: "16px",
      padding: "18px 26px", fontFamily: "'Trebuchet MS',system-ui,sans-serif", fontSize: "15px", lineHeight: "1.45",
      boxShadow: "0 10px 40px rgba(0,0,0,.6)", maxWidth: "min(560px,90vw)", maxHeight: "78vh", overflow: "auto", textAlign: "left",
    });
    card.innerHTML = `<div style="font-size:26px;font-weight:900;color:#ffe08a;text-align:center">🎉 NEW UPDATE! 🎉</div>
      🌸☀️🍂❄️ <b>SEASONS!</b> Every 2 days the season changes: pink blossoms in spring, orange and red leaves in fall, and SNOW covering everything in winter. Look at the clock to see the season<br>
      🏠 <b>DECORATE YOUR HOUSE!</b> Go inside a house you built and press U: buy chairs, sofas, lamps, a TV, rugs, a teddy bear and more, and put them anywhere<br>
      🎪 <b>NEW CARNIVAL GAMES!</b> 🐹 Whack-a-Mole, 🍎 Apple Catch and the 🔔 Strongman bell. 5 coins a ticket<br>
      🗨️ <b>Talk back!</b> Some people now ASK you things: click the answer you want to say and they'll answer you. Others just chat<br>
      🌦️ <b>Weather boxes!</b> A box at the top of the screen tells you when rain or a storm is coming, and while it's happening<br>
      💬 <b>New talking boxes!</b> Every time someone says something new, the old box slides away and a brand new one pops up. Press B for the next one<br>
      🍎 <b>NEW APPLE CATCH!</b> It's a 2D game now: move your basket with the arrow keys or the mouse, catch 20 apples to win 20 tickets, and watch out for the moldy ones (3 lives!)<br>
      🎟️ <b>CARNIVAL TICKETS!</b> The carnival games (and the horse race) give you 1, 5, 10 or 20 tickets: the better you do, the more you get! Trade them for prizes and fireworks at the 🎁 PRIZE COUNTER<br>
      🎪 <b>TENT GAMES!</b> All 30 carnival tents are games now: bowling, hoops, ring toss, tug of war, dance off, quick draw, golden egg hunt and lots more. 10 tickets to play, and you win prizes like golden apples, diamonds and potions<br>
      🎪 <b>Carnival in the MIDDLE of the island</b>, and every tent says its game on the front. NEW tent games: 🧠 Memory Game (copy the colors) and ⚡ Quick Draw (press F when the light turns green)!<br>
      🎁 <b>LOTS more prizes</b> at the Prize Counter: gems, star shards, mithril, mystery furniture and MEGA fireworks. The mini map hides while you shop<br>
      🗺️ <b>Carnival games on the map!</b> Press M or O to see every game, the prize counter and the horse race<br>
      🌉 <b>Bridge</b> from Carnival Isle to Derby Downs! Fans now cheer from up on the bleachers, and the hay fences are smaller<br>
      🛋️ <b>WIN FURNITURE!</b> Do REALLY well (get 20 tickets) in a carnival game or the horse race and you win a free piece of furniture for your house<br>
      🐎 <b>DERBY DOWNS!</b> The horse race has its OWN island now (warp with J, 🐎 stone)! The track is HUGE, the fences keep you on it, and the 🌾 hay fences slow your horse right down. Go round them!<br>
      💬 <b>Talking bar!</b> What people say types out in a bar at the bottom. Press B to make them talk faster, and B again for what they say next<br>
      🤿 <b>DIVING!</b> While swimming, press Y to dive. Under water, swim up to glowing things and press Z to catch them with your net. Y or Space swims back up. Watch your air!<br>
      💬 <b>People chat more!</b> Talking pops up 3-4 speech bubbles with news and tips<br>
      😲 <b>People react!</b> Swing your sword near someone and they flinch... keep doing it and they run away screaming<br>
      🦅 <b>Griffin:</b> a message now shows when you're close enough to press E and fly<br>
      🙂 <b>More real-looking people</b> (you too!): faces with real eyes, eyebrows, noses and smiles, rounded bodies, hands and shoes, and villagers with all different skin and hair colors<br>
      🎡 <b>CARNIVAL ISLE!</b> A whole new island (warp with J!): 32 tents selling treats, a Ferris wheel, a big crowd, and the 🐎 HORSE RACE: 2 laps, dodge the hay bales, beat the clock<br>
      🧑‍🤝‍🧑 <b>Livelier people!</b> More villagers who wave, hop and twirl. Starfall folk are now regular people<br>
      🌋 <b>A REAL VOLCANO on Volcano Isle!</b> It smokes and glows... and ERUPTS: dodge the lava bombs, grab the glowing lava gems, beat the fire imps<br>
      ☁️🏰 <b>THE SKY CASTLE!</b> Floating high over the sea near the start. Fly there on your griffin, press E to go in, and beat the ⚡ STORM KNIGHT<br>
      🎪 <b>THE FESTIVAL!</b> Balloon Pop (pop balloons with your sword!) and Ring Race. Press F at a booth to play<br>
      📥 <b>TAKE EVERYTHING</b> button in chests<br>
      🧭 <b>Compass arrow:</b> shows the way you're facing (blue) and going (green)<br>
      👹 <b>MONSTERS ARE WAY BETTER!</b> All-new detailed looks, a red ❗ when they spot you, and new moves: they wind up and LUNGE (roll away with Q!), spiders POUNCE, wraiths TELEPORT behind you<br>
      🦅 <b>RIDE A GRIFFIN!</b> Find its perch near the Starter Village and press E to fly high over the islands. Press E over dry land to land<br>
      💣 <b>Boat cannon:</b> press Space on your boat to fire a cannonball any time<br>
      🐙 <b>THE KRAKEN!</b> A giant sea monster rises at night while you sail. Press SPACE to fire your cannon, and dodge the red rings!<br>
      🕳 <b>THE ENDLESS CAVE!</b> Near the Starter Village. Beat every monster on a floor, then take the stairs down. It gets harder every floor. How deep can you go?<br>
      ⚡ <b>Lightning</b> strikes trees and buildings in thunderstorms (houses and lighthouses have lightning rods, and nothing gets destroyed), and the rain is faster and more real<br>
      🎵 <b>OCARINA!</b> Press I to play music. The Song of Dawn makes it morning and the Song of Dusk makes it night<br>
      🏡 <b>Cozier houses</b>: shutters, flower boxes, doorsteps and plants outside; paintings, clocks, books and plants inside<br>
      🐠 <b>Aquarium</b> in houses you build: press F by the tank to put your fish in<br>
      🏆 <b>Daily challenges</b>: three new goals every day (top left), with prizes, and a big bonus for all three<br>
      🗺 <b>TREASURE HUNTS!</b> A red ✖ on your map marks buried treasure. Follow the golden beam of light and walk onto the ✖ to dig it up<br>
      🌠 <b>Shooting stars</b> at night: they're very rare! Tap the MAKE A WISH button fast to get 4 coins, 🌈 <b>rainbows</b> after the rain, and 🐬 <b>dolphins</b> that jump beside your boat<br>
      🏊 <b>Swimming!</b> Walk into the sea and swim. Press <b>B</b> in the water and your boat comes to you<br>
      💰 <b>Treasure at sea</b>: sail into floating barrels, messages in bottles and rare sunken chests<br>
      🍄 <b>The fantasy folk are real creatures now</b>: walking mushrooms, living fire, crystal beings, rock golems, cloud folk, moon spirits and fish folk<br>
      🌧 <b>Rain makes the world darker</b> (storms even darker), and the lamps and windows glow<br>
      🎬 <b>A title screen</b>, soft round snow, and a cleaner screen (press <b>?</b> for the controls)<br>
      ⛵ <b>Your own BOAT!</b> Stand on a beach and press <b>B</b> to sail between the islands (<b>B</b> at a beach to hop out)<br>
      🗺 <b>Warp map</b>: press <b>J</b> to see every island, with rings where fantasy folk live<br>
      🌿 <b>Smoother graphics</b>: round beaches, soft blended grass, smooth edges and softer shadows<br>
      💥 <b>Fights hit HARD</b>: damage numbers, sparks, camera shake<br>
      ⭐ <b>Critical hits</b>: sometimes your sword does DOUBLE damage<br>
      ⚡ <b>Combos</b>: keep hitting fast, and every 5 hits in a row pays coins<br>
      🎵 <b>Music!</b> A sunny day tune, a dreamy night tune and a fight tune (<b>N</b> turns it on/off)<br>
      🎥 <b>Camera views</b>: press <b>V</b> for Classic, Close-up, Bird's-eye and Wide<br>
      🌀 <b>Dodge roll</b>: press <b>Q</b> to dive past attacks (monsters can't hit you mid-roll!)<br>
      👑 <b>Boss health bars</b> at the top of the screen<br>
      ⛈ <b>Thunderstorms</b>: lightning flashes and thunder rumbles<br>
      ✨ <b>Sparkles</b> on coins, hearts and level ups<br>
      <div style="text-align:center;margin-top:12px"><button style="font-size:20px;font-weight:900;padding:10px 26px;border-radius:10px;border:3px solid #fff;background:#4b8b3c;color:#fff;cursor:pointer">OK, LET'S PLAY!</button></div>`;
    const close = () => {
      localStorage.setItem(KEY, VERSION);
      card.remove();
      window.removeEventListener("keydown", onKey, true);
    };
    const onKey = (e: KeyboardEvent) => {
      // The key that starts the game from the title screen shouldn't also close this card.
      if (document.querySelector("[data-gm-title]")) return;
      if (e.code === "Enter" || e.code === "Escape" || e.code === "Space") close();
    };
    card.querySelector("button")!.addEventListener("click", close);
    window.addEventListener("keydown", onKey, true);
    card.dataset.gmUpdate = "1";
    // It waits hidden behind the title screen; the title shows what's new instead.
    card.style.display = "none";
    document.body.appendChild(card);
  }

  /** How many of the 4 Guardian bosses (the dungeon bosses) you've beaten. */
  private guardiansBeaten(): number {
    const claimed = readClaimedChests(this.registry.get("claimedChests"));
    return Game.WORLD_BOSSES.filter((b) => claimed.includes(b.id)).length;
  }

  private shadowKing?: Enemy;
  private nextShadowCheck = 0;
  private nextMinionsAt = 0;
  private gianted = false;

  /**
   * The story's ending: with all 4 Guardians gone, the seal breaks and the Shadow King
   * rises at night near you. He calls shadow minions to fight for him.
   * Also: when night falls, a few monsters grow into Giants.
   */
  private updateStory(night: number) {
    const now = this.now;
    const p = this.player;
    // Giants: once each night.
    if (night >= 0.6 && !this.gianted) {
      this.gianted = true;
      const awake = this.enemies.filter((e) => !e.dead && !e.boss && !e.worldBoss && !e.giant);
      for (let i = 0; i < 3 && awake.length; i++) {
        const e = awake.splice(Math.floor(Math.random() * awake.length), 1)[0];
        e.makeGiant();
      }
      if (awake.length) this.toast("🌙 Night falls... some monsters have grown into GIANTS! (big loot)", 3000, "#c8b0ff");
    } else if (night < 0.2) this.gianted = false;

    if (now < this.nextShadowCheck) return;
    this.nextShadowCheck = now + 1500;
    const king = this.shadowKing;
    if (king && !king.dead) {
      // Shadow minions, a couple at a time.
      if (now >= this.nextMinionsAt) {
        this.nextMinionsAt = now + 10_000;
        const minions = this.enemies.filter((e) => !e.dead && e.shadow).length;
        for (let i = 0; i < 2 && minions + i < 6; i++) {
          const a = Math.random() * Math.PI * 2;
          const x = king.pos.x + Math.cos(a) * 2.5;
          const z = king.pos.z + Math.sin(a) * 2.5;
          if (!isIslandTile(Math.floor(x), Math.floor(z)) || isWaterTile(Math.floor(x), Math.floor(z))) continue;
          const m = new Enemy(x, z, i % 2 ? "skeleton" : "wraith");
          m.shadow = true;
          m.shadowify();
          m.hp *= 2;
          this.enemies.push(m);
          this.worldGroup.add(m.root);
        }
        this.floatText("🌑 Rise, my shadows!", king.pos.x, 5.5, king.pos.z, "#c8a0ff", 1800);
      }
      if (distance(p.pos.x, p.pos.z, king.pos.x, king.pos.z) < 18) this.setMessage(`🌑 SHADOW KING: ${Math.max(0, Math.ceil(king.hp))} health left`);
      return;
    }
    if (isShadowKingBeaten() || this.guardiansBeaten() < 4 || night < 0.6 || p.isDead) return;
    // Find open ground a little way from you.
    for (let tries = 0; tries < 30; tries++) {
      const a = Math.random() * Math.PI * 2;
      const x = p.pos.x + Math.cos(a) * 9;
      const z = p.pos.z + Math.sin(a) * 9;
      const tx = Math.floor(x);
      const tz = Math.floor(z);
      if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || isBridgeTile(tx, tz) || this.collision.hits(x, z, 0.6)) continue;
      const boss = new Enemy(x, z, "wraith");
      boss.makeWorldBoss("boss-shadowKing", "🌑 Shadow King", Math.round(600 * (1 + 0.2 * (playerLevel() - 1))));
      boss.damage += 1;
      boss.root.scale.setScalar(3.4);
      boss.reach = 2.2;
      boss.shadowify();
      this.shadowKing = boss;
      this.enemies.push(boss);
      this.worldGroup.add(boss.root);
      this.nextMinionsAt = now + 6000;
      playQuestComplete();
      this.toast("🌑 The 4 Guardians kept him sealed away... now the SHADOW KING is free! Defeat him to save the islands!", 7000, "#d0a8ff");
      return;
    }
  }

  private onShadowKingBeaten(king: Enemy) {
    markShadowKingBeaten();
    this.shadowKing = undefined;
    // His shadows fade away with him.
    for (const e of this.enemies) if (e.shadow && !e.dead) e.takeDamage(9999, king.pos.x, king.pos.z, this.now);
    const coins = 1500 * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.inventory = { ...this.inventory, diamond: this.inventory.diamond + 5, goldenApple: this.inventory.goldenApple + 5, starShard: this.inventory.starShard + 5 };
    addBonusMaxHp(2);
    this.player.maxHp += 2;
    this.player.heal(this.player.maxHp);
    playQuestComplete();
    this.floatText(`+${coins} coins`, king.pos.x, 4, king.pos.z, "#ffe08a", 3000);
    this.toast(`🌟 YOU DEFEATED THE SHADOW KING! The islands are saved! +2 ❤️, ${coins} coins, 5 diamonds, 5 golden apples, 5 star shards!`, 9000, "#ffe08a");
  }

  private trophyFacts(): TrophyFacts {
    return {
      kills: this.kills,
      treasure: treasureFound(),
      treasureTotal: BUILDING_COUNT,
      quests: trophyQuests(),
      birds: trophyBirdCount(),
      coins: getCoins(this.registry.get("coins")),
      level: playerLevel(),
      bossesBeaten: getBossesBeaten(),
      guardians: this.guardiansBeaten(),
      shadowKing: isShadowKingBeaten(),
    };
  }

  private updateWorld(dt: number, attacking: boolean) {
    const now = this.now;
    const p = this.player;
    this.updateSeason();
    this.updateSnow(dt);
    // Butterflies, fireflies and rain showers (no rain where snow or embers already fall).
    const fallsHere = !!Game.FALLING[islandAt(p.pos.x, p.pos.z)?.id ?? ""] || isSeason("christmas") || getSeason() === "winter";
    this.ambient.update(dt, now, p.pos.x, p.pos.z, getNightAmount(), !fallsHere);
    this.updateStorm(dt);
    this.updateTreasure();
    this.updateFestival(attacking);
    this.updateFollower();
    this.updateNewYear();
    this.updateInvasion();
    this.updateFishDerby();
    this.updateLavaDodge();
    this.updateConcert();
    this.updateSkyBattle();
    this.updateRent();
    this.updateWaterPark();
    this.updateMoreFun();
    this.updateSkyCastle();
    this.griffinHint();
    this.updateVolcano(dt);
    // Rainbows after the rain, shooting stars at night, dolphins by the boat.
    this.skyShow ??= new SkyShow(this.worldScene);
    const show = this.skyShow.update(now, p.pos.x, p.pos.z, getNightAmount(), this.ambient.rainAmount, p.isSailing, p.sailPace, p.facing, (x, z) => Game.waterAround(x, z, 1.5));
    if (show === "rainbow") this.toast("🌈 The rain stopped... look, a RAINBOW!", 3500, "#ffe8f8");
    else if (show === "star") this.showWishButton();
    if (this.ambient.rainAmount > 0.8) addStat("rainWalks", dt);
    this.farm.update(dt, this.ambient.rainAmount > 0.5);
    this.updateStory(getNightAmount());
    if (this.input.justPressed("KeyF") && !p.isDead && p.elevation < 0.5) this.useFarm();
    // Trophies: check a couple of times a second and pay out anything new.
    if (now >= this.nextTrophyCheck) {
      this.nextTrophyCheck = now + 500;
      for (const t of checkTrophies(this.trophyFacts())) {
        this.registry.set("coins", changeCoins(this.registry.get("coins"), t.reward));
        playQuestComplete();
        this.toast(`🏆 TROPHY: ${t.emoji} ${t.name}! +${t.reward} coins`, 3500, "#ffd84a");
      }
    }
    if (this.christmasTree) animateChristmasTree(this.christmasTree, now / 1000);
    if (SEASON && !this.seasonGreeted) {
      this.seasonGreeted = true;
      // Only once a real day (not every time the game loads).
      const key = "greenmeadowSeasonHello";
      if (localStorage.getItem(key) !== todayKey()) {
        localStorage.setItem(key, todayKey());
        this.toast(`${SEASON.name} is here! Everyone dressed up for it.${isSeason("christmas") && !this.giftOpenedToday() ? " Open a present under the tree in the Starter Village!" : ""}`, 4500, "#ffe08a");
      }
    }

    // Skeletons burn up in daylight and rise again after dark.
    const night = getNightAmount();
    const day = night < 0.25;
    if (night >= 0.6 && this.burnedSkeletons > 0) {
      this.spawnEnemyBatch(new Rng(`skeletons-${Math.floor(now)}`), ["skeleton"], this.burnedSkeletons);
      this.burnedSkeletons = 0;
    }
    for (const enemy of this.enemies) {
      // Under a tree, a roof or an awning, the sun can't reach them.
      const shaded = enemy.burnsInDaylight && !enemy.dead && isShaded(enemy.pos.x, enemy.pos.z, this.world.trees);
      enemy.sunlight(day && !shaded, now);
      // No monsters in the daytime: they hide until night. (Skeletons caught out in the sun burn up first.)
      const sleeping = day && !enemy.dead && !enemy.worldBoss && !enemy.invader && !enemy.fiery && !(enemy.burnsInDaylight && !shaded);
      if (sleeping !== enemy.asleep) {
        enemy.asleep = sleeping;
        enemy.root.visible = !sleeping;
      }
      if (enemy.asleep) continue;
      enemy.update(dt, now, p.isDead ? -999 : p.pos.x, p.isDead ? -999 : p.pos.z, this.collision);
      if (enemy.worldBoss && !enemy.dead) {
        const near = distance(p.pos.x, p.pos.z, enemy.pos.x, enemy.pos.z) < 14;
        if (near && !this.bossWarned.has(enemy.worldBoss)) {
          this.bossWarned.add(enemy.worldBoss);
          this.toast(`⚠️ BOSS: the ${enemy.bossName}! Beat it for a big reward and an extra heart!`, 4500, "#ff9a8a");
        }
        if (near && Math.floor(now / 1500) !== Math.floor((now - dt * 1000) / 1500)) this.setMessage(`${enemy.bossName}: ${Math.max(0, enemy.hp)} health left`);
      }
      if (enemy.dead || p.isDead || p.isInvulnerable(now)) continue;
      if (distance(p.pos.x, p.pos.z, enemy.pos.x, enemy.pos.z) < enemy.reach) {
        if (p.isShieldRaised) {
          if (p.blockDamage(enemy.pos.x, enemy.pos.z, now)) this.setMessage("You blocked the hit with your shield!");
        } else {
          this.hurtPlayer(enemy.damage, enemy.pos.x, enemy.pos.z);
        }
      }
    }
    this.enemies = this.enemies.filter((enemy) => {
      if (!enemy.gone) return true;
      if (enemy.burnedUp) this.burnedSkeletons++;
      this.worldGroup.remove(enemy.root);
      return false;
    });

    if (attacking && !p.isDead) {
      const item = this.selectedItem;
      if (item === "food") this.eatFood();
      else if (item === "sword" && hasPerk("jumpSlash") && p.canSlam) p.startSlam(now);
      else if (item === "sword") this.swingSword();
      else if (item === "axe") this.chopTree();
      else if (item === "rock") this.throwRock();
      else if (item === "pickaxe") this.mineBoulder();
      else if (item === "fishingRod" || item === "shield") p.swing(now);
    }

    if (p.takeSlamLanding()) this.jumpSlashLand();
    this.updateHorse();
    for (const npc of this.npcs) npc.update(dt, now, this.collision);
    this.updateBoulders();
    this.updateDummies();
    if (this.input.justPressed("KeyU") && !p.isDead) this.buildHouse();
    this.updateFishBubbles();
    this.updateSeaLine();
    this.updateBirds(dt);
    this.updatePickups();
    this.updateRocks(dt);
    this.updateWorldAnimation(dt);
    this.updateConversation();
    this.updateQuestMarkers();
    this.updateDoors();
    if (this.area === "world" && !this.busy) this.updateBalconyDoor();
  }

  // --- Items and combat ---------------------------------------------------------

  private selectInventoryItem(index: number) {
    if (index === this.selectedItemIndex || this.player.isDead) return;
    const current = this.selectedItem;
    const next = INVENTORY_ITEMS[index].id;
    let inventory = this.inventory;
    if (next === "armor" && this.registry.get("armorEquipped") !== true && inventory.armor === 0) {
      this.toast("You don't have armor to equip.");
      return;
    }
    const updated = swapEquippedItem(inventory, current, next);
    if (!updated) {
      this.toast(`You don't have a ${INVENTORY_ITEMS[index].label} to equip.`);
      return;
    }
    inventory = updated;
    if (next === "armor" && this.registry.get("armorEquipped") !== true) {
      // Only one armor at a time: putting on plain armor takes off an armor set.
      const suit = wornSuit();
      if (suit) {
        wearSuit("");
        this.toast(`You took off your ${suit.label} to wear plain armor (one armor at a time).`, 2500);
      }
      inventory = removeInventoryItem(inventory, "armor");
      this.player.setWearingArmor(true);
      this.registry.set("armorEquipped", true);
    }
    if (current === "shield" && next !== "shield") {
      this.player.setShieldRaised(false);
      this.registry.set("shieldRaised", false);
    }
    this.inventory = inventory;
    this.selectedItemIndex = index;
    this.registry.set("selectedItemIndex", index);
    this.player.setHeldItem(next);
  }

  private toggleShield() {
    const hasShield = this.inventory.shield > 0 || this.selectedItem === "shield";
    if (this.player.isShieldRaised) {
      this.player.setShieldRaised(false);
      this.registry.set("shieldRaised", false);
    } else if (hasShield) {
      this.player.setShieldRaised(true);
      this.registry.set("shieldRaised", true);
    }
  }

  private eatFood() {
    const inventory = this.inventory;
    if (inventory.food <= 0) {
      this.setMessage("You have no food. Buy some at the market (5 coins).");
      return;
    }
    if (this.player.hp >= this.player.maxHp) {
      this.setMessage("You're already at full health.");
      return;
    }
    this.inventory = removeInventoryItem(inventory, "food");
    this.player.heal(1);
    playHeal();
    this.setMessage("Yum! You ate some food and got back 1 heart.");
  }

  /** The Boss Slayer Medal: double damage to bosses. */
  private bossBoost(enemy: Enemy): number {
    return enemy.boss && upgradeActive("bossBane") ? 2 : 1;
  }

  /**
   * The player (or a pet) hits a monster. Every hit shows its number and throws sparks;
   * sword hits can be CRITICAL (double damage), and quick hits in a row build a COMBO.
   */
  private strike(enemy: Enemy, damage: number, fromX: number, fromZ: number, how: "sword" | "heavy" | "shot" | "pet" = "sword"): boolean {
    const crit = (how === "sword" || how === "heavy") && Math.random() < (upgradeActive("bossBane") ? 0.18 : 0.12);
    const dmg = crit ? damage * 2 : damage;
    // Remember a big monster's full health before the first hit, for its health bar.
    if (enemy.boss || enemy.giant || enemy.worldBoss) this.bossMaxHp.set(enemy, Math.max(this.bossMaxHp.get(enemy) ?? 0, enemy.hp));
    if (!enemy.takeDamage(dmg, fromX, fromZ, this.now)) return false;
    const { x, z } = enemy.pos;
    const y = enemy.boss || enemy.giant || enemy.worldBoss ? 1.6 : 1;
    const shown = Math.round(dmg * 10) / 10;
    const big = enemy.boss || !!enemy.giant || !!enemy.worldBoss;
    if (crit) {
      this.floatText(`💥 CRIT ${shown}!`, x, y + 0.9, z, "#ffd23a", 0, 22);
      this.juice.burst(this.scene, x, y, z, [0xfff2a0, 0xffc030, 0xff7a20], 16, 4.2, 0.28);
      this.juice.shake(0.42);
      this.juice.hitStop(75);
    } else {
      this.floatText(`${shown}`, x + (Math.random() - 0.5) * 0.4, y + 0.7, z, how === "pet" ? "#ffcf8a" : "#ffffff", 0, 16);
      this.juice.burst(this.scene, x, y, z, how === "shot" ? [0xa0e0ff, 0xffffff] : [0xffffff, 0xffe08a], 7, 2.8, 0.2);
      this.juice.shake(big ? 0.25 : 0.14);
      if (how === "heavy") this.juice.hitStop(45);
    }
    if (how !== "pet") this.addCombo(x, z);
    if (enemy.dead) {
      // A pop of light when a monster goes down.
      this.juice.burst(this.scene, x, y, z, [0xffffff, 0xd8b0ff, 0x9fd8ff, 0xffe08a], big ? 40 : 20, big ? 5.5 : 3.6, big ? 0.36 : 0.26);
      this.juice.shake(big ? 0.8 : 0.22);
      this.juice.hitStop(big ? 160 : 55);
      this.onEnemyKilled(enemy);
    }
    return true;
  }

  /** Hits within 2 seconds of each other build a combo. Every 5 in a row pays coins. */
  private addCombo(x: number, z: number) {
    this.combo = this.now < this.comboUntil ? this.combo + 1 : 1;
    this.comboUntil = this.now + 2000;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    if (this.combo === 10) this.daily("combo10");
    if (this.combo < 3) return;
    const hot = this.combo >= 10;
    // Only the newest combo count shows (the old one disappears).
    if (this.comboFloat) this.comboFloat.life = 0;
    this.comboFloat = this.floatText(`${hot ? "🔥" : "⚡"} ${this.combo} COMBO`, x, 2.6, z, hot ? "#ff8a3a" : "#8fe0ff", 0, hot ? 20 : 17);
    if (this.combo % 5 === 0) {
      const bonus = this.combo * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), bonus));
      this.toast(`${hot ? "🔥" : "⚡"} ${this.combo}-hit combo! +${bonus} coins`, 2000, "#8fe0ff");
      this.juice.twinkle(this.scene, this.player.pos.x, 1.2, this.player.pos.z, 0xffe08a, 14);
      playPop(true);
    }
  }

  private swingSword() {
    const p = this.player;
    if (!p.canSlash(this.now)) return;
    p.slash(this.now);
    playSwing();
    this.fireSwing = { start: this.now, spin: false };
    for (const enemy of this.fightEnemies) {
      if (enemy.dead) continue;
      const dx = enemy.pos.x - p.pos.x;
      const dz = enemy.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d >= SLASH_RADIUS) continue;
      if (d > 0.3 && (dx * p.facing.x + dz * p.facing.z) / d < SLASH_ARC_COS) continue;
      this.strike(enemy, this.swordBoost() * this.bossBoost(enemy), p.pos.x, p.pos.z);
    }
    this.hitDummies(false, this.swordBoost());
    this.spookPeople(false);
  }

  private static readonly SPOOK_LINES = [
    ["Hey! Watch it!", "Whoa! Careful with that thing!", "Yikes!", "Eek!", "Hey, what was that for?!", "Oof! Not cool!"],
    ["Stop that!", "I said WATCH IT!", "Are you crazy?!", "Put that sword away!", "Hey! Quit it!"],
    ["AAAAH! HELP!", "Run for it!", "MOMMY!", "Somebody stop them!", "I'm outta here!"],
  ];

  /** Swinging your sword near people: they flinch, get cross, and run away if you keep at it. */
  private spookPeople(spin: boolean) {
    if (this.area !== "world") return;
    const p = this.player;
    for (const npc of this.npcs) {
      const dx = npc.pos.x - p.pos.x;
      const dz = npc.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > SLASH_RADIUS + 0.7) continue;
      if (!spin && d > 0.3 && (dx * p.facing.x + dz * p.facing.z) / d < 0.2) continue;
      const times = npc.react(p.pos.x, p.pos.z, this.now);
      const lines = Game.SPOOK_LINES[Math.min(2, times - 1)];
      this.floatText(lines[Math.floor(Math.random() * lines.length)], npc.pos.x, 2.3, npc.pos.z, times >= 3 ? "#ff8a8a" : "#ffffff", 1100);
    }
  }

  // --- Fire that follows your sword ------------------------------------------------

  private fireSwing?: { start: number; spin: boolean };
  private swordFlames: { s: THREE.Sprite; parent: THREE.Object3D; vx: number; vy: number; vz: number; life: number; max: number; size: number }[] = [];
  private static flameTex?: THREE.Texture;
  private static readonly FLAME_COLORS = [0xfff4a0, 0xffc030, 0xff8a1a, 0xff5a10, 0xe0300a];

  private flameTexture(): THREE.Texture {
    if (Game.flameTex) return Game.flameTex;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    if (x) {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.45, "rgba(255,255,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    }
    Game.flameTex = new THREE.CanvasTexture(c);
    return Game.flameTex;
  }

  /** While you swing or spin, flames pour out along the sword's path and drift up. */
  private updateFlames(dt: number) {
    const p = this.player;
    const f = this.fireSwing;
    if (f) {
      const dur = f.spin ? 480 : 280;
      const t = (this.now - f.start) / dur;
      if (t > 1) this.fireSwing = undefined;
      else {
        const parent = this.scene;
        const face = Math.atan2(p.facing.x, p.facing.z);
        const y = p.elevation + p.jumpY + 0.85;
        const count = f.spin ? 16 : 10;
        for (let i = 0; i < count; i++) {
          // A slash sweeps from your right to your left; a spin goes all the way around.
          const k = Math.min(1, t + (i / count) * (dt * 1000) / dur);
          const a = f.spin ? face + k * Math.PI * 2 : face - 1.4 + k * 2.8;
          const r = (f.spin ? SPIN_RADIUS : SLASH_RADIUS) * (0.35 + Math.random() * 0.65);
          const mat = new THREE.SpriteMaterial({
            map: this.flameTexture(),
            color: Game.FLAME_COLORS[Math.floor(Math.random() * Game.FLAME_COLORS.length)],
            transparent: true,
            depthWrite: false,
            fog: false,
          });
          const s = new THREE.Sprite(mat);
          s.renderOrder = 5;
          s.position.set(p.pos.x + Math.sin(a) * r, y + (Math.random() - 0.5) * 0.5, p.pos.z + Math.cos(a) * r);
          const size = 0.45 + Math.random() * 0.4;
          s.scale.setScalar(size);
          parent.add(s);
          const life = 0.35 + Math.random() * 0.35;
          this.swordFlames.push({ s, parent, vx: Math.sin(a) * 1.0, vy: 1.6 + Math.random() * 1.4, vz: Math.cos(a) * 1.0, life, max: life, size });
        }
      }
    }
    for (let i = this.swordFlames.length - 1; i >= 0; i--) {
      const fl = this.swordFlames[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        fl.parent.remove(fl.s);
        fl.s.material.dispose();
        this.swordFlames.splice(i, 1);
        continue;
      }
      const k = fl.life / fl.max;
      fl.s.position.x += fl.vx * dt; fl.s.position.y += fl.vy * dt; fl.s.position.z += fl.vz * dt;
      fl.s.scale.setScalar(fl.size * (0.4 + 0.6 * k));
      fl.s.material.opacity = Math.min(1, k * 1.6);
    }
  }

  // --- Training Isle -------------------------------------------------------------

  private placeDummies() {
    for (const d of TRAINING_DUMMIES) {
      const root = new THREE.Group();
      const body = new THREE.Group();
      body.add(boxMesh(0.16, 1.0, 0.16, 0x6b4a2a, 0, 0, 0)); // post
      body.add(boxMesh(0.62, 0.7, 0.4, 0xd8b968, 0, 0.75, 0)); // straw body
      body.add(boxMesh(0.66, 0.08, 0.44, 0x8a5a32, 0, 1.0, 0)); // rope belt
      body.add(boxMesh(0.9, 0.14, 0.14, 0xc9a957, 0, 1.25, 0)); // arms
      body.add(boxMesh(0.42, 0.42, 0.38, 0xe2c77a, 0, 1.45, 0)); // head
      body.add(boxMesh(0.3, 0.3, 0.04, 0xd42a2a, 0, 0.82, 0.21)); // target
      body.add(boxMesh(0.14, 0.14, 0.05, 0xffffff, 0, 0.9, 0.22));
      root.add(body);
      root.add(boxMesh(0.6, 0.1, 0.6, 0x8a6a42, 0, 0, 0)); // stand
      root.position.set(d.x, 0, d.y);
      this.worldGroup.add(root);
      this.collision.add(d.x, d.y, 0.5, 0.5);
      this.dummies.push({ x: d.x, z: d.y, body, wobbleAt: -1e9, hits: 0 });
    }
  }

  /** Swing at the dummies in front of you (or all around, for a spin). Returns how many got hit. */
  private hitDummies(spin: boolean, damage: number): number {
    if (this.area !== "world") return 0;
    const p = this.player;
    let hit = 0;
    for (const d of this.dummies) {
      const dx = d.x - p.pos.x;
      const dz = d.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= (spin ? SPIN_RADIUS : SLASH_RADIUS + 0.3)) continue;
      if (!spin && dist > 0.3 && (dx * p.facing.x + dz * p.facing.z) / dist < SLASH_ARC_COS) continue;
      d.hits++;
      d.wobbleAt = this.now;
      d.wobbleX = dx / (dist || 1);
      d.wobbleZ = dz / (dist || 1);
      this.floatText(spin ? `SPIN! ${damage}` : `Hit! ${damage}`, d.x, 2.1, d.z, spin ? "#9fe6ff" : "#ffe08a", 700);
      hit++;
    }
    return hit;
  }

  private updateDummies() {
    for (const d of this.dummies) {
      const t = (this.now - d.wobbleAt) / 1000;
      // Rocks back and forth after a hit, then settles.
      const k = t < 1.2 ? Math.sin(t * 18) * Math.exp(-t * 4) * 0.35 : 0;
      d.body.rotation.x = k * (d.wobbleZ ?? 0);
      d.body.rotation.z = -k * (d.wobbleX ?? 0);
    }
  }

  // --- Dungeons -------------------------------------------------------------------

  /** The monsters you're fighting: the world's, or the dungeon's when you're in one. */
  private get fightEnemies(): Enemy[] {
    return this.area === "world" ? this.enemies : this.dungeonEnemies;
  }

  private spawnDungeonMonsters(level: number, room: InteriorRoom, rng: Rng) {
    this.dungeonEnemies = [];
    if (!level) return;
    // Skeletons are the most common dungeon monster (they show up in the list many times).
    const kinds: EnemyKind[][] = [
      [],
      ["skeleton", "skeleton", "goblin", "spider"],
      ["skeleton", "skeleton", "skeleton", "spider", "goblin"],
      ["skeleton", "skeleton", "skeleton", "wraith", "orc"],
      ["skeleton", "skeleton", "skeleton", "orc", "wraith", "orc"],
    ];
    // Dungeons are HARD: lots of monsters, each with three times the health (more as you level up),
    // and they hit harder too.
    const count = Math.min(room.monsterSpots.length - 1, 7 + level * 3);
    // Every floor of the Endless Cave is tougher than the one before.
    const deeper = this.inEndless ? 1 + 0.3 * (this.endlessFloor - 1) : 1;
    const tough = 3 * (1 + 0.15 * (playerLevel() - 1)) * deeper;
    const spots = [...room.monsterSpots];
    for (let i = 0; i < count; i++) {
      const at = spots.splice(rng.between(0, spots.length - 1), 1)[0];
      const enemy = new Enemy(at.x, at.z, rng.pick(kinds[level]));
      enemy.hp = Math.ceil(enemy.hp * tough);
      enemy.damage = enemy.damage * 1.5 + 0.5;
      this.dungeonEnemies.push(enemy);
      room.group.add(enemy.root);
    }
    // The boss guards the treasure: a big orc that takes a LOT of hits and hits hard.
    const boss = new Enemy(room.cols / 2, 3.2, "orc");
    boss.makeBoss(Math.round((20 + level * 15) * (1 + 0.25 * (playerLevel() - 1)) * deeper));
    boss.damage += 1;
    this.dungeonEnemies.push(boss);
    room.group.add(boss.root);
  }

  /**
   * A boss's dungeon: the giant boss and two little helpers. Returns false if this dungeon has no boss,
   * or its boss is already beaten (then it's an ordinary dungeon; the Goblin King's throne keeps just the two goblins).
   */
  private spawnBossRoom(dungeonId: string, room: InteriorRoom): boolean {
    const b = [...Game.WORLD_BOSSES, Game.SKY_BOSS].find((x) => x.dungeon === dungeonId);
    if (!b) return false;
    const beaten = readClaimedChests(this.registry.get("claimedChests")).includes(b.id);
    if (beaten && dungeonId !== "goblin-throne") return false;
    this.dungeonEnemies = [];
    for (const [dx, dz] of [[-3, 5.5], [3, 5.5], [-5, 8], [5, 8]]) {
      const helper = new Enemy(room.cols / 2 + dx, dz, b.kind);
      helper.hp = Math.ceil(helper.hp * 2);
      helper.root.scale.setScalar(0.75);
      this.dungeonEnemies.push(helper);
      room.group.add(helper.root);
    }
    if (beaten) return true;
    const boss = new Enemy(room.cols / 2, 3.2, b.kind);
    boss.makeWorldBoss(b.id, b.name, Math.round(b.hp * 1.5 * (1 + 0.2 * (playerLevel() - 1))));
    boss.damage += 0.5;
    boss.root.scale.setScalar(b.kind === "goblin" ? 2.4 : 2.1);
    boss.reach = 1.8;
    this.dungeonEnemies.push(boss);
    room.group.add(boss.root);
    this.toast(`⚠️ BOSS: the ${b.name}! Beat it for a big reward and an extra heart!`, 4500, "#ff9a8a");
    return true;
  }

  private updateDungeonMonsters(dt: number) {
    const p = this.player;
    const room = this.interior!.room;
    const now = this.now;
    for (const enemy of this.dungeonEnemies) {
      enemy.update(dt, now, p.isDead ? -999 : p.pos.x, p.isDead ? -999 : p.pos.z, room.collision);
      if (enemy.worldBoss && !enemy.dead && Math.floor(now / 1500) !== Math.floor((now - dt * 1000) / 1500)) this.setMessage(`${enemy.bossName}: ${Math.max(0, enemy.hp)} health left`);
      if (enemy.dead || p.isDead || p.isInvulnerable(now)) continue;
      if (distance(p.pos.x, p.pos.z, enemy.pos.x, enemy.pos.z) < enemy.reach) {
        if (p.isShieldRaised) {
          if (p.blockDamage(enemy.pos.x, enemy.pos.z, now)) this.setMessage("You blocked the hit with your shield!");
        } else {
          this.hurtPlayer(enemy.damage, enemy.pos.x, enemy.pos.z);
        }
      }
    }
    for (const enemy of this.dungeonEnemies) if (enemy.gone && enemy.root.parent) enemy.root.parent.remove(enemy.root);
  }

  // --- Potions ---------------------------------------------------------------------

  /** Sword damage multiplier: the Sword Sharpener, and a Strength Potion (or Golden Apple) while it lasts. */
  private swordBoost(): number {
    // Your sword's level (from quests) adds 10% per level on top of everything else.
    return (1 + 0.1 * (swordLevel() - 1)) * (upgradeActive("diamondBlade") ? 8 : upgradeActive("legendBlade") ? 5 : upgradeActive("dragonBlade") ? 3 : upgradeActive("sharpSword") ? 2 : 1) * (this.now < this.strengthUntil ? 2 : 1);
  }

  /** Drink a potion (or eat a Golden Apple). */
  private usePotion(id: InventoryItemId) {
    const info = POTIONS[id];
    if (!info || this.player.isDead) return;
    if (this.inventory[id] < 1) {
      this.toast(`You don't have a ${this.itemLabel(id)}. The island shops sell them.`, 2500);
      return;
    }
    this.inventory = removeInventoryItem(this.inventory, id);
    playHeal();
    const p = this.player;
    if (id === "healPotion") p.heal(p.maxHp);
    if (id === "goldenApple") {
      p.heal(3);
      this.strengthUntil = Math.max(this.strengthUntil, this.now + 20000);
    }
    const lasts = upgradeActive("potionBelt") ? 90000 : 45000;
    if (id === "speedPotion") this.speedUntil = this.now + lasts;
    if (id === "strengthPotion") this.strengthUntil = this.now + lasts;
    this.applyUpgrades();
    this.floatText(`${this.itemLabel(id)}!`, p.pos.x, 2.4, p.pos.z, "#9fe6ff", 1200);
    this.toast(`${this.itemLabel(id)}: ${info.what}.`, 3000);
  }

  private updatePotions() {
    for (const [id, info] of Object.entries(POTIONS) as Array<[InventoryItemId, { code: string }]>) {
      if (this.input.justPressed(info.code)) this.usePotion(id);
    }
    // A speed potion wearing off: back to normal speed.
    if (this.speedUntil && this.now >= this.speedUntil) {
      this.speedUntil = 0;
      this.applyUpgrades();
      this.toast("Your Speed Potion wore off.", 2000);
    }
    if (this.strengthUntil && this.now >= this.strengthUntil) {
      this.strengthUntil = 0;
      this.toast("Your strength boost wore off.", 2000);
    }
  }

  /** An axe or pickaxe swing also whacks a monster right in front of you (1 damage). */
  private toolHitsEnemy(): boolean {
    if (this.area !== "world" && !this.interior?.dungeonLevel) return false;
    const p = this.player;
    let hit = false;
    for (const enemy of this.fightEnemies) {
      if (enemy.dead) continue;
      const dx = enemy.pos.x - p.pos.x;
      const dz = enemy.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d >= SLASH_RADIUS) continue;
      if (d > 0.3 && (dx * p.facing.x + dz * p.facing.z) / d < SLASH_ARC_COS) continue;
      this.strike(enemy, 1, p.pos.x, p.pos.z);
      hit = true;
    }
    if (this.hitDummies(false, 1)) hit = true;
    if (hit) playSwing();
    return hit;
  }

  // --- The horse -----------------------------------------------------------------

  /** Enough quests done: you earn a horse. */
  // --- The world map (O): the whole world, and how far along you are in each part ---

  private worldMapEl?: HTMLDivElement;
  private worldMapOpen = false;

  /** The island groups, for the world map's progress cards. */
  private static readonly REGIONS: Array<{ title: string; color: string; ids: string[] }> = [
    { title: "🌿 MEADOWLANDS", color: "#c8f5b0", ids: ["main", "village", "lighthouseNorth", "farm", "fisher", "forest", "lighthouseSouth", "crown", "training"] },
    { title: "🏘 STARTER ISLE", color: "#e8d0ff", ids: ["starter"] },
    { title: "🐉 DRAGONVALE", color: "#bfe8ff", ids: ["frost", "whale", "sunstone", "marsh", "reef", "lantern", "pebble", "dragon", "rainbow"] },
    { title: "🌅 SUNSET ISLES", color: "#ffd6f0", ids: ["sunset", ...WEST_IDS] },
    { title: "⭐ STARFALL ISLES", color: "#d6e4ff", ids: ["starfall", ...NORTH_IDS] },
    { title: "🎡 CARNIVAL ISLE", color: "#ffe0a8", ids: ["carnival", "derby"] },
    { title: "🌊 SPLASH ISLE", color: "#bfefff", ids: ["splash", "play"] },
  ];

  /** O opens and closes the world map; Esc or B closes it too. While it's open the game waits. */
  private updateWorldMap(): boolean {
    const input = this.input;
    if (!this.worldMapOpen) {
      if (!input.justPressed("KeyO") || this.player.isDead) return false;
      this.openWorldMap();
      return true;
    }
    if (input.justPressed("KeyO") || input.justPressed("Escape") || input.justPressed("KeyB")) {
      this.worldMapOpen = false;
      if (this.worldMapEl) this.worldMapEl.style.display = "none";
    }
    this.player.clearAttackRequest();
    return true;
  }

  private openWorldMap() {
    this.worldMapOpen = true;
    if (!this.worldMapEl) {
      const el = document.createElement("div");
      Object.assign(el.style, {
        position: "fixed", inset: "0", zIndex: "9999", background: "rgba(8, 24, 34, 0.94)", display: "flex", flexDirection: "column",
        alignItems: "center", gap: "8px", padding: "10px", boxSizing: "border-box", fontFamily: "monospace", color: "#fff6d8", overflow: "auto",
      });
      el.addEventListener("click", (e) => {
        if (e.target === el) {
          this.worldMapOpen = false;
          el.style.display = "none";
        }
      });
      document.body.appendChild(el);
      this.worldMapEl = el;
    }
    const el = this.worldMapEl;
    el.replaceChildren();
    el.style.display = "flex";
    const title = document.createElement("div");
    title.textContent = "🗺 THE WHOLE WORLD";
    Object.assign(title.style, { fontSize: "20px", fontWeight: "bold", color: "#ffe08a" });
    el.appendChild(title);

    // The map picture, with a red dot where you are.
    const canvas = document.createElement("canvas");
    const w = Math.min(1600, this.bigMap.width);
    canvas.width = w;
    canvas.height = Math.round((this.bigMap.height / this.bigMap.width) * w);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(this.bigMap, 0, 0, canvas.width, canvas.height);
    const k = canvas.width / WORLD_COLS;
    if (this.area === "world") {
      const px = this.player.pos.x * k;
      const pz = this.player.pos.z * k;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, pz, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e8342b";
      ctx.beginPath();
      ctx.arc(px, pz, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#1d1d1d";
      ctx.strokeText("YOU", px, pz - 13);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("YOU", px, pz - 13);
    }
    Object.assign(canvas.style, { maxWidth: "100%", maxHeight: "62vh", borderRadius: "8px", border: "3px solid #ffe08a", background: "#2a7fa3" });
    el.appendChild(canvas);

    // Progress cards: quests, treasure chests and dungeons in each part of the world.
    const cards = document.createElement("div");
    Object.assign(cards.style, { display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center" });
    const claimed = readClaimedChests(this.registry.get("claimedChests"));
    const hereId = this.area === "world" ? islandAt(this.player.pos.x, this.player.pos.z)?.id : undefined;
    const hereRegion = Game.REGIONS.find((r) => r.ids.includes(hereId ?? ""));
    for (const region of Game.REGIONS) {
      const inRegion = (x: number, y: number) => region.ids.includes(islandAt(x, y)?.id ?? "");
      let questTotal = 0;
      let questDone = 0;
      for (const npc of this.npcs) {
        if (!npc.questId || !inRegion(npc.pos.x, npc.pos.z)) continue;
        questTotal++;
        if (getSideQuest(npc.questId).completed) questDone++;
      }
      if (region.ids.includes("main")) {
        questTotal++;
        if (getElderQuest().completed) questDone++;
      }
      let chestTotal = 0;
      let chestDone = 0;
      ALL_BUILDINGS.forEach((spot, id) => {
        if (spot.variant === "shop" || !inRegion(spot.x + 4.5, spot.y + 3)) return;
        chestTotal++;
        if (isChestClaimed(id) || claimed.some((key) => chestBase(key) === spot.id)) chestDone++;
      });
      const dungeons = DUNGEONS.filter((d) => inRegion(d.x, d.y));
      const islands = ISLANDS.filter((i) => region.ids.includes(i.id)).length;
      const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 100);
      const bar = (a: number, b: number) => {
        const filled = b ? Math.round((a / b) * 10) : 10;
        return "🟩".repeat(filled) + "⬜".repeat(10 - filled);
      };
      const all = questDone === questTotal && chestDone === chestTotal;
      const card = document.createElement("div");
      Object.assign(card.style, {
        background: "rgba(255,255,255,0.08)", border: `2px solid ${region.color}`, borderRadius: "8px", padding: "8px 10px",
        minWidth: "230px", fontSize: "13px", lineHeight: "1.6", whiteSpace: "pre",
      });
      if (region === hereRegion) Object.assign(card.style, { border: `4px solid #ffe08a`, background: "rgba(255,224,138,0.15)" });
      card.textContent =
        `${region === hereRegion ? "📍 YOU ARE HERE\n" : ""}${region.title}${all ? "  ⭐ ALL DONE!" : ""}\n` +
        `🏝 ${islands} island${islands === 1 ? "" : "s"} · 💀 ${dungeons.length} dungeon${dungeons.length === 1 ? "" : "s"}\n` +
        `📜 Quests:   ${questDone}/${questTotal} (${pct(questDone, questTotal)}%)\n   ${bar(questDone, questTotal)}\n` +
        `💰 Treasure: ${chestDone}/${chestTotal} (${pct(chestDone, chestTotal)}%)\n   ${bar(chestDone, chestTotal)}`;
      card.style.color = "#fff6d8";
      cards.appendChild(card);
    }
    el.appendChild(cards);

    // ONLY the quests you still have left on the island you're standing on.
    const hereIsland = ISLANDS.find((i) => i.id === hereId);
    if (hereIsland) {
      const left: string[] = [];
      const inHere = (x: number, y: number) => islandAt(x, y)?.id === hereIsland.id;
      const elder = getElderQuest();
      if (hereIsland.id === "main" && !elder.completed) {
        left.push(elder.given
          ? `• Greenmeadow · Elder Moss: defeat ${QUEST_KILL_TARGET} monsters (${Math.min(this.kills, QUEST_KILL_TARGET)}/${QUEST_KILL_TARGET})`
          : "• Greenmeadow · Elder Moss: ❗ talk to him to start it");
      }
      for (const npc of this.npcs) {
        if (!npc.questId || !inHere(npc.pos.x, npc.pos.z)) continue;
        const state = getSideQuest(npc.questId);
        if (state.completed) continue;
        const q = SIDE_QUESTS[npc.questId];
        const island = islandAt(npc.pos.x, npc.pos.z)?.name ?? "";
        if (!state.given && q.secret) {
          left.push(`• ${island} · ${npc.name}: 🤫 a secret quest (someone will tell you about it)`);
          continue;
        }
        const item = this.itemLabel(q.item).toLowerCase();
        left.push(state.given
          ? `• ${island} · ${npc.name}: bring ${q.needed} ${item} (${Math.min(this.inventory[q.item], q.needed)}/${q.needed}) for ${q.reward} coins`
          : `• ${island} · ${npc.name}: ❗ talk to them to start it`);
      }
      const box = document.createElement("div");
      Object.assign(box.style, {
        border: "3px solid #ffe08a", borderRadius: "8px", padding: "8px 12px", background: "rgba(255,224,138,0.1)",
        fontSize: "13px", lineHeight: "1.6", whiteSpace: "pre-wrap", maxWidth: "900px", width: "100%", boxSizing: "border-box",
      });
      box.textContent = left.length
        ? `📍 YOU'RE ON ${hereIsland.name.toUpperCase()} · QUESTS LEFT HERE (${left.length})\n${left.join("\n")}`
        : `📍 YOU'RE ON ${hereIsland.name.toUpperCase()} · ⭐ No quests left on this island. You did them all!`;
      // What's still left on the other islands in this part of the world (quests and treasure chests).
      if (hereRegion) {
        const others: string[] = [];
        for (const island of ISLANDS.filter((i) => hereRegion.ids.includes(i.id) && i.id !== hereIsland.id)) {
          const onIt = (x: number, y: number) => islandAt(x, y)?.id === island.id;
          const quests = this.npcs.filter((n) => n.questId && onIt(n.pos.x, n.pos.z) && !getSideQuest(n.questId).completed).length
            + (island.id === "main" && !getElderQuest().completed ? 1 : 0);
          let chests = 0;
          ALL_BUILDINGS.forEach((spot, id) => {
            if (spot.variant === "shop" || !onIt(spot.x + 4.5, spot.y + 3)) return;
            if (!isChestClaimed(id) && !claimed.some((key) => chestBase(key) === spot.id)) chests++;
          });
          const bits = [quests ? `📜 ${quests} quest${quests === 1 ? "" : "s"}` : "", chests ? `💰 ${chests} chest${chests === 1 ? "" : "s"} not opened` : ""].filter(Boolean);
          if (bits.length) others.push(`• ${island.name}: ${bits.join(", ")}`);
        }
        // Chests here too.
        let hereChests = 0;
        ALL_BUILDINGS.forEach((spot, id) => {
          if (spot.variant === "shop" || islandAt(spot.x + 4.5, spot.y + 3)?.id !== hereIsland.id) return;
          if (!isChestClaimed(id) && !claimed.some((key) => chestBase(key) === spot.id)) hereChests++;
        });
        if (hereChests) box.textContent += `\n💰 ${hereChests} treasure chest${hereChests === 1 ? "" : "s"} on ${hereIsland.name} not opened yet (go inside the houses!)`;
        const name = hereRegion.title.replace(/^\S+ /, "");
        box.textContent += others.length
          ? `\n\n🗺 STILL LEFT IN THE REST OF ${name}:\n${others.join("\n")}`
          : `\n\n🗺 Nothing left on the other islands of ${name}!`;
      }
      el.appendChild(box);
    }
    const foot = document.createElement("div");
    foot.textContent = `⭐ Level ${playerLevel()} · Press O, Esc or B to close`;
    Object.assign(foot.style, { fontSize: "13px", color: "#cfe8ef" });
    el.appendChild(foot);
  }

  /** Your level when we last looked: finishing quests can push it up. */
  private shownLevel = 1;
  private shownSwordLevel = 1;

  /** After a quest: level up if you've finished enough (+1 heart, and stronger monsters), and maybe your sword too. */
  private checkLevelUp() {
    const sword = swordLevel();
    if (sword > this.shownSwordLevel) {
      this.shownSwordLevel = sword;
      this.floatText(`🗡 SWORD LEVEL ${sword}!`, this.player.pos.x, 2.6, this.player.pos.z, "#9fe8ff", 2500);
      if (playerLevel() <= this.shownLevel) this.toast(`🗡 Your sword leveled up to level ${sword}! It hits ${Math.round((sword - 1) * 10)}% harder now.`, 4000);
    }
    const level = playerLevel();
    setMonsterLevel(level);
    if (level <= this.shownLevel) return;
    const gained = level - this.shownLevel;
    this.shownLevel = level;
    this.player.maxHp = getMaxHp();
    this.player.heal(this.player.maxHp);
    // The monsters out there come back stronger too.
    this.spawnEnemies();
    // A fountain of golden light.
    const pp = this.player.pos;
    this.juice.burst(this.scene, pp.x, 0.6, pp.z, [0xffe08a, 0xffffff, 0x9fe8ff], 36, 3.4, 0.3, 2);
    this.juice.twinkle(this.scene, pp.x, 1, pp.z, 0xffe08a, 20);
    this.toast(`⭐ LEVEL UP! You're level ${level}: +${gained} heart${gained > 1 ? "s" : ""}! But beware, the monsters are stronger now.`, 5000);
  }

  private questsDone(): number {
    return SIDE_QUEST_IDS.filter((id) => getSideQuest(id).completed).length;
  }

  /** The horse is yours once you've finished enough side quests, or if you were given one (like in the comeback pack). */
  private hasHorse(): boolean {
    return this.questsDone() >= HORSE_QUESTS || hasPerk("horse");
  }

  /** Just finished the quest that earns the horse: tell you about it. */
  private checkHorse() {
    if (this.questsDone() !== HORSE_QUESTS) return;
    playQuestComplete();
    this.toast("🐴 You've helped so many people that you earned a HORSE! Whistle with L to call it.", 7000);
  }

  private updateHorse() {
    const p = this.player;
    // Off the horse for doors, upstairs, or when you're knocked out.
    if (p.isRiding && (p.isDead || this.area !== "world")) {
      p.setRiding(false);
      this.applyUpgrades();
      return;
    }
    // L whistles: your horse comes running, if you have one. R also hops on and off.
    const whistle = this.input.justPressed("KeyL");
    if (whistle && !p.isDead) {
      playWhistle();
      this.floatText("♪ ♫", p.pos.x, 2.4, p.pos.z, "#ffffff", 900);
    }
    if (!(whistle || this.input.justPressed("KeyR")) || p.isDead || this.area !== "world") return;
    if (!this.hasHorse()) {
      if (whistle) return; // Just a whistle: no horse to come yet.
      const done = this.questsDone();
      this.toast(`🐴 Finish ${HORSE_QUESTS} side quests to earn a horse (you've done ${done}).`, 3000);
      return;
    }
    if (whistle && p.isRiding) return; // Already on your horse.
    if (!p.isRiding && p.elevation > 0.5) {
      this.toast("Go back down to the ground to get on your horse.", 2500);
      return;
    }
    p.setRiding(!p.isRiding);
    this.applyUpgrades();
  }

  /** A Jump Slash hits the ground: 2 damage (4 with the Sword Sharpener) to everything close by. */
  private jumpSlashLand() {
    const p = this.player;
    const damage = 2 * this.swordBoost();
    this.fireSwing = { start: this.now, spin: true };
    playSpin();
    this.floatText("SLAM!", p.pos.x, 2.2, p.pos.z, "#ffb347", 700);
    for (const enemy of this.fightEnemies) {
      if (enemy.dead || distance(p.pos.x, p.pos.z, enemy.pos.x, enemy.pos.z) >= SPIN_RADIUS) continue;
      this.strike(enemy, damage * this.bossBoost(enemy), p.pos.x, p.pos.z, "heavy");
    }
    this.hitDummies(true, damage);
  }

  /** Released a full sword charge: hit everything around the player. */
  private spinAttack() {
    this.fireSwing = { start: this.now, spin: true };
    const p = this.player;
    playSpin();
    for (const enemy of this.fightEnemies) {
      if (enemy.dead || distance(p.pos.x, p.pos.z, enemy.pos.x, enemy.pos.z) >= SPIN_RADIUS) continue;
      this.strike(enemy, SPIN_DAMAGE * this.swordBoost() * this.bossBoost(enemy), p.pos.x, p.pos.z, "heavy");
    }
    this.hitDummies(true, SPIN_DAMAGE * this.swordBoost());
    this.spookPeople(true);
  }

  /** Roll for some materials: [what, chance, least, most]. Adds them and shows "+1 coal". Returns what you got, in words. */
  private gainMaterials(drops: Array<[InventoryItemId, number, number, number]>, x: number, z: number): string[] {
    const got: string[] = [];
    let height = 1.6;
    for (const [id, chance, min, max] of drops) {
      if (Math.random() >= chance) continue;
      const n = min + Math.floor(Math.random() * (max - min + 1));
      this.inventory = { ...this.inventory, [id]: this.inventory[id] + n };
      const name = this.itemLabel(id).toLowerCase();
      got.push(`${n} ${name}`);
      this.floatText(`+${n} ${name}`, x, height, z, id === "crystal" ? "#9fd8ff" : "#e8d8b0", 1500);
      height += 0.4;
    }
    return got;
  }

  /** Coins from monsters: ×3 with the Star Purse, ×2 with the Coin Pouch. */
  private coinBoost(): number {
    return upgradeActive("starPurse") ? 3 : upgradeActive("coinPouch") ? 2 : 1;
  }

  private onEnemyKilled(enemy: Enemy) {
    this.kills++;
    this.daily("monsters");
    if (enemy.worldBoss || enemy.boss) addBossBeaten();
    if (enemy.worldBoss === "boss-shadowKing") this.onShadowKingBeaten(enemy);
    if (enemy.giant) {
      const bonus = 15 * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), bonus));
      this.floatText(`GIANT! +${bonus} coins`, enemy.pos.x, 2.6, enemy.pos.z, "#ffe08a", 1500);
    }
    if (enemy.worldBoss) this.onWorldBossBeaten(enemy);
    // The Vampire Fang: sometimes a defeated monster heals you.
    if (upgradeActive("vampireFang") && !this.player.isDead && this.player.hp < this.player.maxHp && Math.random() < 0.3) {
      this.player.heal(1);
      this.floatText("+1 ❤️", this.player.pos.x, 2, this.player.pos.z, "#ff8a9a");
    }
    // Monsters drop materials too.
    const drops: Record<string, Array<[InventoryItemId, number, number, number]>> = {
      skeleton: [["bone", 0.8, 1, 2]],
      spider: [["silk", 0.7, 1, 2]],
      goblin: [["coal", 0.1, 1, 1], ["copper", 0.2, 1, 1], ["apple", 0.2, 1, 1]],
      orc: [["iron", 0.6, 1, 2], ["bone", 0.4, 1, 1]],
      wraith: [["crystal", 0.25, 1, 1], ["silk", 0.4, 1, 1]],
    };
    this.gainMaterials(drops[enemy.kind] ?? [], enemy.pos.x, enemy.pos.z);
    // Monsters up north sometimes drop the northern materials.
    if (this.area === "world" && NORTH_SET.has(islandAt(enemy.pos.x, enemy.pos.z)?.id ?? "")) {
      this.gainMaterials([["meteorite", 0.15, 1, 1], ["iceGem", 0.12, 1, 1], ["starShard", 0.03, 1, 1]], enemy.pos.x, enemy.pos.z);
    }
    if (this.area !== "world") {
      // Down in a dungeon: the coins go straight to you (no healing: dungeons are meant to be tough).
      const coins = randomBetween(2, 6) * (enemy.boss ? 5 : 1) * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      this.floatText(`+${coins} coins`, enemy.pos.x, 1.8, enemy.pos.z, "#ffe08a");
      if (this.dungeonEnemies.every((m) => m.dead)) {
        playQuestComplete();
        this.toast(this.inEndless ? `🏆 Floor ${this.endlessFloor} cleared! Grab the treasure, then take the glowing STAIRS DOWN to go deeper!` : "🏆 Dungeon cleared! The treasure chest is open for you.", 4500);
      }
      return;
    }
    if (Math.random() < HEART_DROP_CHANCE) this.spawnPickup("heart", enemy.pos.x + 0.3, enemy.pos.z, 1);
    this.spawnPickup("coin", enemy.pos.x - 0.3, enemy.pos.z, randomBetween(2, 6) * this.coinBoost());
  }

  private chopTree() {
    const p = this.player;
    p.swing(this.now);
    if (this.toolHitsEnemy()) return;
    const tree = this.world.trees
      .map((t) => {
        const dx = t.x - p.pos.x;
        const dz = t.z - p.pos.z;
        const forward = dx * p.facing.x + dz * p.facing.z;
        const sideways = Math.abs(dx * p.facing.z - dz * p.facing.x);
        return { t, d: Math.hypot(dx, dz), forward, sideways };
      })
      .filter(({ forward, sideways }) => forward >= -0.25 && forward <= 1.75 && sideways <= 1.05)
      .sort((a, b) => a.d - b.d)[0]?.t;
    if (!tree) return;
    if (tree.birdId) {
      this.setMessage("A bird is nesting in this tree. Let's leave it be!");
      return;
    }
    tree.hits++;
    playSwing();
    if (tree.hits < (upgradeActive("sharpAxe") ? 2 : 3)) {
      tree.shakeUntil = this.now + 300;
      this.world.treeField.tint(tree.index, tree.hits === 1 ? 0xc3b879 : 0xdbc987);
      return;
    }
    this.world.treeField.remove(tree.index);
    tree.solid.enabled = false;
    this.world.trees = this.world.trees.filter((t) => t !== tree);
    const stump = new THREE.Group();
    stump.add(boxMesh(0.42, 0.3, 0.42, 0x75492d, 0, 0, 0));
    stump.add(boxMesh(0.36, 0.03, 0.36, 0xb7864f, 0, 0.3, 0));
    stump.position.set(tree.x, 0, tree.z);
    this.world.stumps.add(stump);
    const woodCount = upgradeActive("lumberGloves") ? 5 : 3;
    for (let i = 0; i < woodCount; i++) this.spawnPickup("wood", tree.x + (i - (woodCount - 1) / 2) * 0.5, tree.z + 0.6 + (i % 2) * 0.25, 1);
    const extra = this.gainMaterials([["apple", upgradeActive("appleBasket") ? 1 : 0.4, 1, 2], ["feather", 0.25, 1, 1]], tree.x, tree.z);
    addStat("trees");
    this.daily("trees");
    this.setMessage(`Tree chopped! Pick up the ${woodCount} wood nearby.${extra.length ? ` You also got ${extra.join(" and ")}!` : ""}`);
  }

  // --- Mining and building --------------------------------------------------------

  /** Big grey boulders: a cluster outside the old mine, and more scattered over every island. */
  private placeBoulders() {
    const rng = new Rng("boulders");
    const exclusions = getOpenGroundExclusions();
    const spots: Array<{ x: number; z: number }> = [];
    // Never on (or right beside) a road or path, or on the mine's rails.
    const paths = getVillagePaths();
    const onPath = (x: number, z: number) =>
      paths.some((r) => x > r.x - 1.2 && x < r.x + r.width + 1.2 && z > r.y - 1.2 && z < r.y + r.height + 1.2) ||
      MINES.some((m) => Math.abs(x - m.x) < 2.2 && z > m.y - 1 && z < m.y + 5);
    const free = (x: number, z: number) =>
      !onPath(x, z) &&
      !isWaterTile(Math.floor(x), Math.floor(z)) &&
      !isBridgeTile(Math.floor(x), Math.floor(z)) &&
      !this.collision.hits(x, z, 0.8) &&
      // None around where you start (same as monsters).
      distance(x, z, DEFAULT_SPAWN.x, DEFAULT_SPAWN.y) > SPAWN_SAFE_RADIUS &&
      distance(x, z, HOME_SPAWN.x, HOME_SPAWN.y) > SPAWN_SAFE_RADIUS &&
      spots.every((s) => distance(s.x, s.z, x, z) > 2.2);
    // In the yard in front of each mine.
    for (const [k, m] of MINES.entries()) {
      const want = spots.length + (k === 0 ? 12 : 8);
      for (let i = 0; i < 400 && spots.length < want; i++) {
        const x = m.x + rng.float(-11, 11);
        const z = m.y + rng.float(1.5, 8);
        if (free(x, z) && isIslandTile(Math.floor(x), Math.floor(z))) spots.push({ x, z });
      }
    }
    for (let i = 0; i < 4000 && spots.length < 50; i++) {
      const tx = rng.between(2, WORLD_COLS - 2);
      const tz = rng.between(2, WORLD_ROWS - 2);
      if (isOpenGround(tx, tz, exclusions) && free(tx + 0.5, tz + 0.5)) spots.push({ x: tx + 0.5, z: tz + 0.5 });
    }
    for (const { x, z } of spots) this.boulders.push(this.makeBoulder(rng, x, z, this.worldGroup, this.collision));
  }

  private makeBoulder(rng: Rng, x: number, z: number, parent: THREE.Object3D, collision: Collision): Boulder {
    const mesh = new THREE.Group();
    const greys = [0x7b8180, 0x8c8a86, 0x6f7473];
    mesh.add(boxMesh(1.1, 0.75, 0.95, greys[rng.between(0, 2)], 0, 0, 0));
    mesh.add(boxMesh(0.75, 0.45, 0.7, greys[rng.between(0, 2)], rng.float(-0.15, 0.15), 0.7, rng.float(-0.1, 0.1)));
    mesh.add(boxMesh(0.45, 0.35, 0.4, greys[rng.between(0, 2)], 0.45, 0, 0.4));
    // Little sparkly flecks so they stand out from the decoration rocks.
    for (let k = 0; k < 3; k++) mesh.add(boxMesh(0.1, 0.1, 0.04, 0xd8dde0, rng.float(-0.35, 0.35), rng.float(0.2, 0.6), 0.49));
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rng.float(-0.4, 0.4);
    mesh.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    parent.add(mesh);
    return { x, z, mesh, solid: collision.add(x, z, 1.0, 0.9), hits: 0, respawnAt: 0 };
  }

  /** Boulders where the player is: out in the world, or down in the cave. */
  private get activeBoulders(): Boulder[] {
    return this.area === "world" ? this.boulders : this.caveBoulders;
  }

  private mineBoulder() {
    const p = this.player;
    p.swing(this.now);
    if (this.toolHitsEnemy()) return;
    const boulder = this.activeBoulders
      .filter((b) => !b.respawnAt)
      .map((b) => {
        const dx = b.x - p.pos.x;
        const dz = b.z - p.pos.z;
        return { b, d: Math.hypot(dx, dz), forward: dx * p.facing.x + dz * p.facing.z, sideways: Math.abs(dx * p.facing.z - dz * p.facing.x) };
      })
      .filter(({ d, forward, sideways }) => d < 1.9 && forward >= -0.25 && sideways <= 1.2)
      .sort((a, b) => a.d - b.d)[0]?.b;
    if (!boulder) return;
    playPickaxe();
    boulder.hits++;
    if (boulder.hits < (upgradeActive("mithrilPick") ? 1 : upgradeActive("strongPickaxe") ? 2 : BOULDER_HITS)) {
      // Chips fly and the boulder shrinks a little with each hit.
      boulder.mesh.scale.setScalar(1 - boulder.hits * 0.15);
      this.floatText("*clink*", boulder.x, 1.3, boulder.z, "#d8dde0", 500);
      return;
    }
    boulder.hits = 0;
    boulder.respawnAt = this.now + BOULDER_RESPAWN_MS;
    boulder.mesh.visible = false;
    boulder.solid.enabled = false;
    let inventory = this.inventory;
    const got = BOULDER_ROCKS[Math.floor(Math.random() * BOULDER_ROCKS.length)] + (upgradeActive("rockHammer") ? 2 : 0);
    for (let i = 0; i < got; i++) inventory = addInventoryItem(inventory, "rock");
    addStat("rocks");
    // Every so often there's something shiny inside.
    const luck = (this.area === "world" ? 1 : 2) * (upgradeActive("luck") ? 2 : 1);
    const roll = Math.random();
    const find =
      roll < EMERALD_CHANCE * luck ? "emerald"
      : roll < (EMERALD_CHANCE + GOLD_CHANCE) * luck ? "gold"
      : roll < (EMERALD_CHANCE + GOLD_CHANCE) * luck + FOOLS_GOLD_CHANCE ? "foolsGold"
      : undefined;
    if (find) inventory = addInventoryItem(inventory, find);
    this.inventory = inventory;
    this.floatText(got ? `+${got} rock${got > 1 ? "s" : ""}` : "just dust...", boulder.x, 1.2, boulder.z, "#d8dde0");
    if (find === "foolsGold") {
      playChestOpen();
      this.floatText("✨ gold...?", boulder.x, 2.0, boulder.z, "#d9c66a", 1800);
      this.setMessage(`Something shiny! Oh... it's FOOL'S GOLD. The market only pays ${GEM_PRICES.foolsGold} coins for it.`);
      return;
    }
    if (find) {
      playQuestComplete();
      this.floatText(find === "emerald" ? "💎 EMERALD!" : "✨ GOLD!", boulder.x, 2.0, boulder.z, find === "emerald" ? "#5cf09a" : "#ffd84a", 2200);
      this.setMessage(find === "emerald" ? `WOW, a rare EMERALD! The market pays ${GEM_PRICES.emerald} coins for it.` : `You found GOLD! The market pays ${GEM_PRICES.gold} coins for it.`);
      return;
    }
    // Ores inside: copper is the most common, coal is fairly rare, crystal very rare (more of everything down in the mine).
    const deep = this.area === "world" ? 1 : 1.6;
    const coal: [InventoryItemId, number, number, number] = upgradeActive("coalBracelet") ? ["coal", 0.9, 2, 3] : ["coal", 0.18 * deep, 1, 1];
    // Up north (the Starfall Isles) boulders hold the new materials: each island is best for one of them.
    const isle = this.area === "world" ? islandAt(boulder.x, boulder.z)?.id ?? "" : "";
    const north = NORTH_SET.has(isle);
    const northMats: Array<[InventoryItemId, number, number, number]> = north
      ? [
          ["mithril", isle === "mithril" ? 0.45 : 0.18, 1, 2],
          ["meteorite", isle === "meteor" ? 0.35 : 0.08, 1, 1],
          ["iceGem", isle === "glacier" || isle === "aurora" || isle === "frostfire" ? 0.25 : 0.06, 1, 1],
          ["starShard", (isle === "starpeak" ? 0.15 : 0.04) * (upgradeActive("luck") ? 2 : 1), 1, 1],
        ]
      : [];
    // Diamonds: the rarest ore of all, in any boulder (a bit more often up north).
    const diamond: [InventoryItemId, number, number, number] = ["diamond", (north ? 0.025 : 0.008) * luck * (upgradeActive("gemSense") ? 3 : 1), 1, 1];
    this.gainMaterials([coal, ["copper", 0.25 * deep, 1, 2], ["iron", 0.15 * deep, 1, 1], ["crystal", 0.03 * luck, 1, 1], ...northMats, diamond], boulder.x, boulder.z);
    inventory = this.inventory;
    this.daily("rocks");
    const rocks = inventory.rock;
    if (!got) this.setMessage("The boulder crumbled to dust. Nothing in this one!");
    else this.setMessage(rocks >= HOUSE_ROCKS ? `You have ${rocks} rocks! Press U to build a house right here.` : `+${got} rock${got > 1 ? "s" : ""} (${rocks}/${HOUSE_ROCKS} to build a house).`);
  }

  /** Mined boulders grow back after a while (once nobody is standing in the way). */
  private updateBoulders() {
    for (const b of this.activeBoulders) {
      if (!b.respawnAt || this.now < b.respawnAt) continue;
      if (distance(this.player.pos.x, this.player.pos.z, b.x, b.z) < 1.5) continue;
      b.respawnAt = 0;
      b.mesh.visible = true;
      b.mesh.scale.setScalar(1);
      b.solid.enabled = true;
    }
  }

  /** U with enough rocks: build a stone house just north of you, with its door where you stand. */
  private buildHouse() {
    if (this.area !== "world" || this.player.elevation > 0.5) return;
    const inventory = this.inventory;
    // Stone if you have the rocks, otherwise wood.
    const stone = inventory.rock >= HOUSE_ROCKS;
    if (!stone && inventory.wood < HOUSE_WOOD) {
      this.setMessage(`To build a house you need ${HOUSE_ROCKS} rocks or ${HOUSE_WOOD} wood (you have ${inventory.rock} rocks and ${inventory.wood} wood).`);
      return;
    }
    const p = this.player.pos;
    const x = Math.floor(p.x) - 4;
    const y = Math.floor(p.z) - BUILDING_DEPTH - 1;
    // The whole plot (plus a step in front of the door) has to be clear, dry land.
    // Two floors: the balcony stairs on the east side and the deck in front need room too.
    for (let ty = y; ty <= y + BUILDING_DEPTH + 1; ty++) {
      for (let tx = x; tx < x + BUILDING_WIDTH + 2; tx++) {
        const blocked =
          !isIslandTile(tx, ty) || isWaterTile(tx, ty) || isPondWater(tx, ty) || isBridgeTile(tx, ty) || this.collision.hits(tx + 0.5, ty + 0.5, 0.45);
        if (blocked) {
          this.setMessage("Not enough room here. Find a clear spot with open ground to the north (11 wide, 8 deep).");
          return;
        }
      }
    }
    if (islandAt(x + BUILDING_WIDTH / 2, y + BUILDING_DEPTH / 2)?.id === "crown") {
      this.setMessage("Crown Isle belongs to the king: no building here. Try another island!");
      return;
    }
    if (this.world.doors.some((d) => Math.abs(d.x - (x + 4.5)) < 9 && Math.abs(d.z - (y + 5.5)) < 7)) {
      this.setMessage("Too close to another house. Try a little farther away.");
      return;
    }
    this.inventory = stone ? { ...inventory, rock: inventory.rock - HOUSE_ROCKS } : { ...inventory, wood: inventory.wood - HOUSE_WOOD };
    addPlayerHouse(x, y, !stone);
    this.raisePlayerHouse(x, y, getPlayerHouses().length - 1, !stone);
    this.moveIn(getPlayerHouses().length - 1, true);
    playBuild();
    this.floatText("New house!", x + 4.5, 3.5, y + 6, "#fff2b3", 1500);
    this.setMessage(`You built a ${stone ? "stone" : "wooden"} house! Walk up to the door and press E to go inside.`);
  }

  /** True if more than a quarter of a house's ground is water. */
  private houseInWater(x: number, y: number): boolean {
    let water = 0;
    for (let ty = y; ty < y + BUILDING_DEPTH; ty++) for (let tx = x; tx < x + BUILDING_WIDTH; tx++) if (!isIslandTile(tx, ty)) water++;
    return water > (BUILDING_WIDTH * BUILDING_DEPTH) / 4;
  }

  private raisePlayerHouse(x: number, y: number, index: number, wood = false) {
    const spot: BuildingSpot = { id: `player-house-${index}`, x, y, variant: wood ? "wood" : "stone" };
    const door = buildPlayerHouse(this.worldGroup, this.collision, spot, ALL_BUILDINGS.length + 10 + index, this.world.windowMaterial, this.world.lights);
    this.world.doors.push(door);
  }

  private throwRock() {
    const inventory = this.inventory;
    if (inventory.rock === 0) {
      this.setMessage("Pick up a rock first.");
      return;
    }
    const p = this.player;
    p.swing(this.now);
    const start = p.ahead(0.7);
    const mesh = buildRock(start.x, start.z);
    mesh.scale.setScalar(0.7);
    this.worldGroup.add(mesh);
    this.flyingRocks.push({ mesh, pos: start, vx: p.facing.x * 12, vz: p.facing.z * 12, until: this.now + 700 });
    this.inventory = removeInventoryItem(inventory, "rock");
    this.setMessage("Rock thrown! You can pick it up again after it lands.");
  }

  private updateRocks(dt: number) {
    this.flyingRocks = this.flyingRocks.filter((rock) => {
      const blocked = this.collision.move(rock.pos, rock.vx * dt, rock.vz * dt, 0.15);
      const t = 1 - Math.max(0, rock.until - this.now) / 700;
      rock.mesh.position.set(rock.pos.x, 0.9 * Math.sin(Math.min(1, t) * Math.PI) * 0.8, rock.pos.z);
      rock.mesh.rotation.x += dt * 12;
      for (const enemy of this.enemies) {
        if (!enemy.dead && distance(rock.pos.x, rock.pos.z, enemy.pos.x, enemy.pos.z) < 0.6) {
          this.strike(enemy, 1, rock.pos.x - rock.vx, rock.pos.z - rock.vz, "shot");
          rock.until = 0;
        }
      }
      if (!blocked && this.now < rock.until) return true;
      rock.mesh.position.y = 0;
      rock.mesh.rotation.x = 0;
      const landed: RockResource = { mesh: rock.mesh, x: rock.pos.x, z: rock.pos.z, thrown: false, vx: 0, vz: 0, flyUntil: 0 };
      this.world.rocks.push(landed);
      return false;
    });
  }

  private spawnPickup(kind: Pickup["kind"], x: number, z: number, amount: number) {
    const mesh = new THREE.Group();
    if (kind === "heart") {
      const red = 0xe8434b;
      for (const [w, h, y] of [[0.5, 0.15, 0.3], [0.38, 0.12, 0.18], [0.22, 0.1, 0.08], [0.08, 0.08, 0]] as const) mesh.add(boxMesh(w, h, 0.14, red, 0, y, 0));
      mesh.add(boxMesh(0.2, 0.12, 0.14, red, -0.14, 0.45, 0));
      mesh.add(boxMesh(0.2, 0.12, 0.14, red, 0.14, 0.45, 0));
    } else if (kind === "coin") {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xd6a832, metalness: 0.7, roughness: 0.3, emissive: 0x3a2a00 }));
      coin.rotation.x = Math.PI / 2;
      coin.position.y = 0.25;
      coin.castShadow = true;
      mesh.add(coin);
    } else {
      const log = boxMesh(0.6, 0.18, 0.18, 0x885230, 0, 0, 0);
      mesh.add(log);
      mesh.add(boxMesh(0.04, 0.16, 0.16, 0xc28b52, 0.3, 0.01, 0));
    }
    mesh.position.set(x, 0.2, z);
    this.worldGroup.add(mesh);
    this.pickups.push({ kind, mesh, x, z, amount, born: this.now });
  }

  private updatePickups() {
    const p = this.player;
    this.pickups = this.pickups.filter((pickup) => {
      const t = (this.now - pickup.born) / 1000;
      pickup.mesh.position.y = (pickup.kind === "wood" ? 0.05 : 0.25) + (pickup.kind === "wood" ? 0 : Math.sin(t * 3) * 0.1);
      if (pickup.kind !== "wood") pickup.mesh.rotation.y = t * 2;
      const reach = (pickup.kind === "wood" ? 0.75 : 0.85) * (upgradeActive("magnet") ? 3 : 1);
      if (p.isDead || distance(p.pos.x, p.pos.z, pickup.x, pickup.z) >= reach) return true;
      if (pickup.kind === "heart") {
        if (p.hp >= p.maxHp) return true;
        p.heal(1);
        playHeal();
        this.floatText("+1 heart", pickup.x, 1.2, pickup.z, "#ff8a8f");
        this.juice.twinkle(this.scene, pickup.x, 0.5, pickup.z, 0xff8a9a, 10);
      } else if (pickup.kind === "coin") {
        this.registry.set("coins", changeCoins(this.registry.get("coins"), pickup.amount));
        this.toast(`+${pickup.amount} coins`, 1400, "#ffe08a");
        this.floatText(`+${pickup.amount}`, pickup.x, 1.2, pickup.z, "#ffe08a");
        this.juice.twinkle(this.scene, pickup.x, 0.5, pickup.z, 0xffd23a, 10);
        playPop();
      } else {
        this.inventory = addInventoryItem(this.inventory, "wood");
        const wood = this.inventory.wood;
        this.setMessage(wood === HOUSE_WOOD ? `You have ${wood} wood! Press U to build a wooden house.` : `Picked up 1 wood (${wood}).`);
      }
      this.worldGroup.remove(pickup.mesh);
      return false;
    });
  }

  // --- Fishing ------------------------------------------------------------------

  private updateFishBubbles() {
    if (this.fishSpot) {
      const t = this.now / 1000;
      this.fishBubbles.forEach((b, i) => {
        const k = (t * (1.3 + i * 0.3) + i * 0.4) % 1;
        b.position.y = -0.15 + k * 0.45;
        (b.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      });
      if (this.now < this.fishBubblesUntil) return;
      this.clearFishBubbles();
      this.nextFishBubblesAt = this.now + randomBetween(2500, 5000);
      return;
    }
    if (this.now < Math.max(this.nextFishAt, this.nextFishBubblesAt)) return;
    const a = randomFloat(0, Math.PI * 2);
    const r = Math.sqrt(Math.random());
    const spot = { x: POND_CENTER.x + Math.cos(a) * POND.width * 0.3 * r, z: POND_CENTER.y + Math.sin(a) * POND.height * 0.28 * r };
    this.fishSpot = spot;
    this.fishBubbles = [[-0.3, 0.05], [0.12, -0.2], [0.42, 0.25]].map(([dx, dz]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb9f1f1, transparent: true, opacity: 0.85 }));
      b.position.set(spot.x + dx, -0.15, spot.z + dz);
      this.worldGroup.add(b);
      return b;
    });
    this.fishBubblesUntil = this.now + 6000;
  }

  private clearFishBubbles() {
    for (const b of this.fishBubbles) this.worldGroup.remove(b);
    this.fishBubbles = [];
    this.fishSpot = undefined;
  }

  private fishAtPond() {
    if (!this.fishSpot) {
      this.setMessage("Wait for bubbles; they mean fish are biting.");
      return;
    }
    this.player.swing(this.now);
    const pondFish = upgradeActive("fishNet") ? 2 : 1;
    for (let i = 0; i < pondFish; i++) this.inventory = addInventoryItem(this.inventory, "fish");
    addStat("fish", pondFish);
    this.derbyCatch(pondFish, false);
    this.daily("fish", pondFish);
    this.floatText(`+${pondFish} fish`, this.fishSpot.x, 0.6, this.fishSpot.z, "#b9f1f1");
    this.nextFishAt = this.now + 1800;
    this.clearFishBubbles();
    this.nextFishBubblesAt = this.nextFishAt + randomBetween(2000, 4500);
    this.setMessage("You caught a fish!");
  }

  /** The sea tile next to the player that best matches where they are facing. */
  private nearestSeaWater(): { x: number; z: number } | undefined {
    const p = this.player;
    let best: { x: number; z: number; score: number } | undefined;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = Math.floor(p.pos.x) + dx;
        const tz = Math.floor(p.pos.z) + dz;
        if (!isWaterTile(tx, tz)) continue;
        const cx = tx + 0.5 - p.pos.x;
        const cz = tz + 0.5 - p.pos.z;
        const d = Math.hypot(cx, cz);
        if (d > 2.2) continue;
        const score = d - (cx * p.facing.x + cz * p.facing.z) / (d || 1);
        if (!best || score < best.score) best = { x: tx + 0.5, z: tz + 0.5, score };
      }
    }
    return best && { x: best.x, z: best.z };
  }

  /**
   * Where the cast lands: out past the white shore foam, in open water
   * (no land on any side), as far as about 4 tiles in the way you face.
   */
  private seaCastSpot(near: { x: number; z: number }): { x: number; z: number } {
    const p = this.player;
    const openWater = (tx: number, tz: number) => {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!isWaterTile(tx + dx, tz + dz)) return false;
      return true;
    };
    // Aim the way the player faces, or straight from them toward the water if they face land.
    let ax = p.facing.x;
    let az = p.facing.z;
    const tx0 = near.x - p.pos.x;
    const tz0 = near.z - p.pos.z;
    if (ax * tx0 + az * tz0 <= 0) {
      const len = Math.hypot(tx0, tz0) || 1;
      ax = tx0 / len;
      az = tz0 / len;
    }
    let best: { x: number; z: number; score: number } | undefined;
    for (let dz = -5; dz <= 5; dz++) {
      for (let dx = -5; dx <= 5; dx++) {
        const tx = Math.floor(p.pos.x) + dx;
        const tz = Math.floor(p.pos.z) + dz;
        if (!openWater(tx, tz)) continue;
        const cx = tx + 0.5 - p.pos.x;
        const cz = tz + 0.5 - p.pos.z;
        const d = Math.hypot(cx, cz);
        if (d < 1.5 || d > 4.6) continue;
        // Prefer straight ahead, about 3.5 tiles out.
        const off = 1 - (cx * ax + cz * az) / d;
        const score = off * 4 + Math.abs(d - 3.5);
        if (!best || score < best.score) best = { x: tx + 0.5, z: tz + 0.5, score };
      }
    }
    if (best) return { x: best.x, z: best.z };
    // Nowhere open (a narrow channel): at least go past the shore tile.
    return { x: near.x + ax * 1.2, z: near.z + az * 1.2 };
  }

  /** E with the rod by the sea: cast, or reel in (catching a fish only if one is biting). */
  private useSeaLine() {
    const line = this.seaLine;
    this.player.swing(this.now);
    if (!line) {
      const near = this.nearestSeaWater();
      if (!near) return;
      const spot = this.seaCastSpot(near);
      const bobber = new THREE.Group();
      bobber.add(boxMesh(0.16, 0.12, 0.16, 0xe8402a, 0, 0, 0));
      bobber.add(boxMesh(0.16, 0.08, 0.16, 0xffffff, 0, 0.12, 0));
      bobber.position.set(spot.x, -0.34, spot.z);
      this.worldGroup.add(bobber);
      const biteAt = this.now + randomBetween(2200, 6000) * (upgradeActive("bait") ? 0.5 : 1);
      this.seaLine = { ...spot, bobber, biteAt, biteUntil: biteAt + 1500 };
      return;
    }
    const biting = this.now >= line.biteAt && this.now < line.biteUntil;
    this.reelInSeaLine();
    if (!biting) {
      this.setMessage(this.now < line.biteAt ? "Nothing yet. Wait for the bobber to dip!" : "Too slow, the fish got away.");
      return;
    }
    // Sea fish are bigger than pond fish: sometimes you land two.
    const count = (Math.random() < 0.2 ? 2 : 1) + (upgradeActive("fishNet") ? 1 : 0);
    for (let i = 0; i < count; i++) this.inventory = addInventoryItem(this.inventory, "fish");
    addStat("fish", count);
    this.daily("fish", count);
    this.derbyCatch(count, true);
    this.floatText(`+${count} fish`, line.x, 0.6, line.z, "#b9f1f1");
    const shell = this.gainMaterials([["shell", 0.3, 1, 1]], line.x, line.z);
    this.setMessage((count >= 2 ? `Great catch! ${count} fish.` : "You caught a sea fish!") + (shell.length ? " A seashell came up with it!" : ""));
  }

  private reelInSeaLine() {
    if (!this.seaLine) return;
    this.worldGroup.remove(this.seaLine.bobber);
    this.seaLine = undefined;
  }

  /** Bob the sea bobber; it dips hard while a fish is biting. Walking away or switching items reels it in. */
  private updateSeaLine() {
    const line = this.seaLine;
    if (!line) return;
    const p = this.player.pos;
    if (this.selectedItem !== "fishingRod" || distance(p.x, p.z, line.x, line.z) > 6) {
      this.reelInSeaLine();
      return;
    }
    const biting = this.now >= line.biteAt && this.now < line.biteUntil;
    line.bobber.position.y = biting ? -0.5 + Math.sin(this.now / 60) * 0.08 : -0.34 + Math.sin(this.now / 400) * 0.04;
    if (this.now >= line.biteUntil) {
      // Missed it: another fish will come along.
      line.biteAt = this.now + randomBetween(2500, 6000) * (upgradeActive("bait") ? 0.5 : 1);
      line.biteUntil = line.biteAt + 1500;
    }
  }

  private craftBonfire() {
    let inventory = this.inventory;
    if (inventory.wood < 3) {
      this.setMessage("You need 3 wood to craft a bonfire.");
      return;
    }
    for (let i = 0; i < 3; i++) inventory = removeInventoryItem(inventory, "wood");
    const index = inventory.bonfire;
    this.inventory = addInventoryItem(inventory, "bonfire");
    this.addBonfire(index);
    this.setMessage("Bonfire crafted!");
  }

  // --- Talking and interacting ---------------------------------------------------

  private updateConversation() {
    const p = this.player;
    const e = this.input.justPressed("KeyE") && !p.isDead;

    // J warps from anywhere outdoors (no need to walk to a stone).
    if (this.input.justPressed("KeyJ") && !p.isDead && p.elevation < 0.5) {
      const here = islandAt(p.pos.x, p.pos.z)?.id;
      this.warpFrom = WARP_STONES.find((w) => w.island === here) ?? [...WARP_STONES].sort((a, b) => distance(p.pos.x, p.pos.z, a.x, a.y) - distance(p.pos.x, p.pos.z, b.x, b.y))[0];
      this.player.clearAttackRequest();
      playWhistle();
      return;
    }
    // Standing by a warp stone: E opens the warp menu.
    const stone = WARP_STONES.find((w) => distance(p.pos.x, p.pos.z, w.x, w.y) < 1.9);
    if (stone && p.elevation < 0.5) {
      setHudLine("prompt", "E  Use the warp stone 🌀", PROMPT);
      if (e) {
        this.warpFrom = stone;
        this.player.clearAttackRequest();
        playWhistle();
      }
      return;
    }

    // People come first: someone right next to you always gets your E (not a bird in the tree behind them).
    let nearest: Npc | undefined;
    let nearestDist = 1.9;
    for (const npc of this.npcs) {
      const d = distance(p.pos.x, p.pos.z, npc.pos.x, npc.pos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = npc;
      }
    }

    const doorHit = this.world.doors
      .filter(() => p.elevation < 0.5) // not from up on a balcony
      .map((d) => ({ d, dist: distance(p.pos.x, p.pos.z, d.x, d.z + 0.5) }))
      .filter(({ dist }) => dist < 1.6)
      .sort((a, b) => a.dist - b.dist)[0];
    const door = doorHit && (!nearest || doorHit.dist < nearestDist) ? doorHit.d : undefined;
    if (nearest && !door) {
      this.talkTo(nearest, e);
      return;
    }
    if (door) {
      setHudLine("prompt", door.open ? (door.label ? "Walk up the ladder to climb in" : "Door is open — walk in") : (door.label ?? "E  Open door"), PROMPT);
      if (!door.open && e) {
        door.open = true;
        door.solid.enabled = false;
        playDoorOpen();
      }
      return;
    }

    const bird = this.nearbyBird;
    if (bird) {
      const known = isBirdFound(bird.info.id);
      const where = (bird.info.habitat ?? "tree") === "tree" ? "in the tree" : bird.info.look.swims ? "on the water" : "over there";
      setHudLine("prompt", this.showingMessage ? this.message : known ? `E  Look at the ${bird.info.name}` : `E  Look at the bird ${where}`, PROMPT);
      if (!this.showingMessage && e) this.openBirdCard(bird, known ? "In your Bird Journal" : "You spotted a bird!");
      return;
    }

    const xmasTree = this.christmasTree;
    if (xmasTree && p.elevation < 0.5 && distance(p.pos.x, p.pos.z, xmasTree.x, xmasTree.z) < 2.8) {
      const opened = this.giftOpenedToday();
      setHudLine("prompt", this.showingMessage ? this.message : opened ? "🎄 You opened today's present. Come back tomorrow for another!" : "E  Open a present 🎁", PROMPT);
      if (!this.showingMessage && !opened && e) this.openChristmasGift();
      return;
    }

    if (distance(p.pos.x, p.pos.z, BALCONY_SIGN.x, BALCONY_SIGN.y) < 1.5) {
      setHudLine("prompt", "E  Read the sign", PROMPT);
      if (e) this.readBalconySign();
      return;
    }

    if (this.onBinocularDeck) {
      setHudLine("prompt", this.showingMessage ? this.message : `E  Look through the binoculars (Bird Journal ${foundBirdCount()}/${BIRDS.length})`, PROMPT);
      if (!this.showingMessage && e) this.startBinoculars();
      return;
    }

    if (distance(p.pos.x, p.pos.z, CRAFTING_TABLE.x, CRAFTING_TABLE.y) < 2) {
      const wood = this.inventory.wood;
      setHudLine("prompt", this.showingMessage ? this.message : `E  Craft bonfire (3 wood; you have ${wood})`, PROMPT);
      if (!this.showingMessage && e) this.craftBonfire();
      return;
    }

    const nx = clamp(p.pos.x, POND.x, POND.x + POND.width);
    const nz = clamp(p.pos.z, POND.y, POND.y + POND.height);
    if (distance(p.pos.x, p.pos.z, nx, nz) < 1.6) {
      const rodSelected = this.selectedItem === "fishingRod";
      const hasRod = this.inventory.fishingRod > 0 || rodSelected;
      setHudLine(
        "prompt",
        this.showingMessage
          ? this.message
          : !hasRod
            ? "You need a fishing rod to fish"
            : !rodSelected
              ? `Press ${this.keyFor("fishingRod")} for your fishing rod, then E to fish`
              : this.fishSpot
                ? "Bubbles! Press E to catch a fish"
                : "Wait for bubbles to fish",
        PROMPT,
      );
      if (!this.showingMessage && rodSelected && e) this.fishAtPond();
      return;
    }

    if (this.selectedItem === "fishingRod" && (this.seaLine || this.nearestSeaWater())) {
      const line = this.seaLine;
      const biting = line && this.now >= line.biteAt && this.now < line.biteUntil;
      setHudLine(
        "prompt",
        this.showingMessage ? this.message : !line ? "E  Cast your line into the sea" : biting ? "A bite! Press E to reel it in!" : "Waiting for a bite... (E to reel in)",
        PROMPT,
      );
      if (!this.showingMessage && e) this.useSeaLine();
      return;
    }

    const rock = this.world.rocks.find((r) => distance(p.pos.x, p.pos.z, r.x, r.z) < 1.3);
    if (rock) {
      setHudLine("prompt", "E  Pick up rock", PROMPT);
      if (e) {
        this.world.rocks = this.world.rocks.filter((r) => r !== rock);
        this.worldGroup.remove(rock.mesh);
        if (rock.solid) rock.solid.enabled = false;
        this.inventory = addInventoryItem(this.inventory, "rock");
        this.setMessage("Rock picked up! Select Rock with - and press SPACE to throw it.");
      }
      return;
    }

    if (this.showingMessage) {
      setHudLine("prompt", this.message, PROMPT);
      return;
    }

    const boulder = this.boulders.find((b) => !b.respawnAt && distance(p.pos.x, p.pos.z, b.x, b.z) < 1.7);
    if (boulder) {
      const selected = this.selectedItem === "pickaxe";
      setHudLine("prompt", selected ? "SPACE / click  Mine rock" : this.inventory.pickaxe > 0 ? `Press ${this.keyFor("pickaxe")} for your pickaxe, then SPACE to mine this rock` : "You need a pickaxe to mine rocks (buy one at a shop)", PROMPT);
      return;
    }

    const tree = this.world.trees.find((t) => distance(p.pos.x, p.pos.z, t.x, t.z) < 1.6);
    if (tree) {
      const axeSelected = this.selectedItem === "axe";
      const hasAxe = this.inventory.axe > 0 || axeSelected;
      setHudLine("prompt", !hasAxe ? "You need an axe to chop trees (buy one at a shop)" : axeSelected ? "SPACE / click  Chop tree" : `Press ${this.keyFor("axe")} for your axe, then SPACE to chop this tree`, PROMPT);
      return;
    }

    // Training dummies: how to practice
    const dummy = this.dummies.find((d) => distance(p.pos.x, p.pos.z, d.x, d.z) < 2.2);
    if (dummy) {
      setHudLine("prompt", this.selectedItem === "sword" ? "SPACE / click  Swing your sword (hold SPACE for a spin attack)" : `Press ${this.keyFor("sword")} for your sword, then SPACE to hit the dummy`, PROMPT);
      return;
    }
    // Near a shore with your rod out: how to fish in the sea (the rod check above handles casting)
    if (this.selectedItem !== "fishingRod" && this.inventory.fishingRod > 0 && this.nearestSeaWater()) {
      setHudLine("prompt", `Press ${this.keyFor("fishingRod")} for your fishing rod, then E to fish in the sea`, PROMPT);
      return;
    }
    setHudLineVisible("prompt", false);
  }

  /** The key that picks up an item in your hand, e.g. "4" for the axe. */
  private keyFor(id: InventoryItemId): string {
    const index = INVENTORY_ITEMS.findIndex((i) => i.id === id);
    const code = SLOT_KEYS[index];
    return code ? code.replace("Digit", "").replace("Minus", "-").replace("Key", "") : "P";
  }

  /** Standing next to someone: E talks to them (or opens their shop). */
  private talkTo(nearest: Npc, e: boolean) {
    const p = this.player;
    nearest.faceTowards(p.pos.x, p.pos.z);
    if (e && (this.deliverMail(nearest) || this.foundHider(nearest))) return;

    if (nearest.activity === "shopkeeper") {
      const coins = getCoins(this.registry.get("coins"));
      setHudLine("prompt", STORES[nearest.name] ? `E  Shop with ${nearest.name} (you have ${coins} coins)` : `E  Shop at the market (you have ${coins} coins)`, PROMPT);
      if (e) this.openShop(nearest.name);
      return;
    }

    // A message still shows for a moment, but E works right away.
    // While you're chatting, only the talking boxes show (no dark box underneath).
    const chatting = !!this.chat;
    setHudLine("prompt", chatting ? "" : this.showingMessage ? this.message : `E  Talk to ${nearest.name}`, PROMPT);
    if (e && !chatting) {
      const line = nearest.questId
        ? this.sideQuestLine(nearest.questId)
        : nearest.name === "Elder Moss"
          ? this.elderLine()
          : nearest.lines[Math.floor(Math.random() * nearest.lines.length)];
      this.startChat(nearest, line);
    }
  }

  // --- Chatting: talking to someone pops up 3 or 4 speech bubbles, one after another ---

  private chat?: {
    npc: Npc;
    lines: Array<{ you: boolean; text: string }>;
    idx: number; typed: number; lastAt: number; doneAt: number; start: number;
    el: HTMLDivElement; box?: HTMLDivElement; boxFor: number; nameEl?: HTMLDivElement; textEl?: HTMLDivElement; hintEl?: HTMLDivElement;
    /** Some people ask you something: you pick your answer from the buttons. */
    question?: { q: string; answers: Array<[string, string, (() => void)?]> };
    optionsEl?: HTMLDivElement; answered?: boolean;
  };
  private static readonly CHAT_HELLO = ["Oh, hi there!", "Hello, traveler!", "Hey! Good to see you!", "Well hello!", "Hi hi hi!", "Oh! You startled me. Hello!"];
  private static readonly CHAT_BYE = ["See you around!", "Take care out there!", "Bye for now!", "Come back and chat again soon!", "Have a great adventure!", "Off you go, hero!"];
  private static readonly CHAT_TIPS = [
    "Did you know there's a griffin near the Starter Village? Press E by its perch to FLY!",
    "They say a castle floats over the sea... only a griffin can get you there.",
    "Have you been to Derby Downs? Press J and warp to the 🐎 stone. The horse race is SO fun!",
    "The volcano on Volcano Isle erupts sometimes. Run out of the red circles!",
    "You can dive under the sea with Y, and catch treasure with your net (Z)!",
    "If you play the ocarina (I), you can turn night into morning!",
    "Out on the boat at night, watch out for the Kraken. Fire your cannon with Space!",
    "When a monster's eyes start glowing, it's about to LUNGE. Roll away with Q!",
    "Make a wish when you see a shooting star!",
    "The Endless Cave goes down, and down, and down... how deep can you go?",
    "Every carnival tent has a game! 10 tickets to play, and you win a prize!",
    "Chests have a TAKE EVERYTHING button now. So handy!",
  ];

  /** Questions people ask you. Each answer is [what you say, what they say back]. */
  private static readonly CHAT_QUESTIONS: Array<{ q: string; answers: Array<[string, string]> }> = [
    { q: "Do you like living on the islands?", answers: [["I love it here!", "Me too! There's nowhere better."], ["It's okay.", "Just okay? Go explore more, you'll love it!"], ["I miss home sometimes.", "Aww. Well, you have friends here now!"]] },
    { q: "Have you fought any monsters today?", answers: [["Yes, LOTS!", "Wow! You're so brave!"], ["Not yet.", "Be careful when you do. Bring potions!"], ["I run away from them!", "Ha ha! Smart. Rolling with Q helps too!"]] },
    { q: "What's your favorite thing to do?", answers: [["Fishing 🎣", "Fishing is so relaxing. Try putting fish in an aquarium!"], ["Exploring 🗺", "There are SO many islands. Have you found them all?"], ["Fighting ⚔️", "A real warrior! The Endless Cave is the place for you."]] },
    { q: "Have you been to Carnival Isle?", answers: [["Yes, it's awesome!", "I know! Did you ring the Strongman bell?"], ["Not yet.", "You have to go! Press J to warp there."], ["What's that?", "A whole island of games and treats! Press J to warp there."]] },
    { q: "Want to hear a joke?", answers: [["Yes please!", "Why did the skeleton not fight the goblin? He didn't have the GUTS! Ha ha!"], ["Sure!", "What do you call a sleeping dinosaur? A dino-SNORE! Hee hee!"], ["No thanks.", "Okay, okay. Maybe next time!"]] },
    { q: "Which season do you like best?", answers: [["Spring 🌸", "Me too! The pink trees are so pretty."], ["Summer ☀️", "Sunny days are the best!"], ["Fall 🍂", "The orange leaves are lovely."], ["Winter ❄️", "I love the snow! Brrr!"]] },
    { q: "Are you a real hero?", answers: [["Yes, I am!", "I knew it! Everyone's talking about you."], ["I'm trying to be!", "Keep going, you're doing great!"], ["Maybe...", "Well, I think you are!"]] },
    { q: "What should I have for dinner?", answers: [["Pizza 🍕", "Ooh, good idea! The carnival has some."], ["Fish 🐟", "Fresh from the sea! Yum."], ["Golden apples 🍏", "Ha! Those are too fancy for dinner!"]] },
    { q: "Do you like my outfit?", answers: [["It looks great!", "Aww, thank you! You're so kind."], ["So colorful!", "Thanks! Colorful is my favorite."], ["I like mine better.", "Ha ha, yours IS pretty cool."]] },
    { q: "Is it scary out at night?", answers: [["Not for me!", "Wow, you're so brave!"], ["A little bit.", "Me too. Stay near the lights!"], ["I play the ocarina to make it morning!", "Ooh, clever! I wish I could do that."]] },
    { q: "Have you ever flown on the griffin?", answers: [["Yes! It's amazing!", "I'm too scared to try. You're so cool!"], ["Not yet.", "Its perch is near the Starter Village. Press E by it!"], ["There's a griffin?!", "Yes! Near the Starter Village. Go find it!"]] },
    { q: "What's your favorite animal?", answers: [["Horses 🐎", "Horses are great! Try the horse race!"], ["Fish 🐠", "So pretty! Did you know you can dive with Y?"], ["Dragons 🐉", "Dragons?! I hope I never meet one!"]] },
  ];

  private startChat(npc: Npc, first: string) {
    const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
    const night = getNightAmount() > 0.5;
    const ny = newYearNow();
    const hello = ny === "eve"
      ? pick(["Happy New Year's Eve! Are you staying up for midnight?", "It's New Year's Eve! Watch the sky tonight for FIREWORKS!", "Only a little longer until the new year! I'm so excited!"])
      : ny === "day"
        ? pick([`HAPPY NEW YEAR! Welcome to ${new Date().getFullYear()}!`, "Happy New Year, friend! Did you see the fireworks?", "A brand new year! I wonder what adventures we'll have!"])
        : `${pick(Game.CHAT_HELLO)} ${night ? "It's dark out... be careful, monsters are about." : "What a lovely day, isn't it?"}`;
    const more = npc.lines.filter((l) => l !== first);
    const lines = [hello, first];
    // Friends can hang out with you; most other people ask you something; the rest just talk.
    this.makeFriends(npc, 1);
    this.daily("talk");
    const canHang = npc.activity === "wander" && !npc.festive && this.friendHearts(npc) >= 3;
    let question: NonNullable<Game["chat"]>["question"] = !npc.questId && Math.random() < 0.65 ? pick(Game.CHAT_QUESTIONS) : undefined;
    if (question && ny && Math.random() < 0.5) {
      question = { q: "What's your wish for the new year?", answers: [["To be the best hero!", "You already are, if you ask me!"], ["To make lots of friends!", "Well, you've got one right here!"], ["To find ALL the treasure!", "Ooh, I hope you find it! Share some with me?"], ["To win the horse race!", "Practice on Derby Downs and you'll get that gold medal!"]] };
    }
    if (canHang && this.follower === npc) {
      question = { q: "This is fun! Should I go home now?", answers: [["Yes, see you later!", "Okay! Bye, friend! That was fun!", () => this.stopHangingOut()], ["No, stay with me!", "Yay! Let's keep going!"]] };
    } else if (canHang && Math.random() < 0.6) {
      question = { q: "Hey friend! Want to hang out? I'll come with you!", answers: [["Yes! Come with me!", "Yay! Let's go on an adventure!", () => this.startHangingOut(npc)], ["Not right now.", "Okay, maybe later!"]] };
    }
    if (question) lines.push(question.q);
    else {
      if (more.length && !npc.questId && Math.random() < 0.6) lines.push(pick(more));
      lines.push(pick(Game.CHAT_TIPS));
      if (lines.length < 4) lines.push(pick(Game.CHAT_BYE));
    }
    if (this.chat) this.chat.npc.talking = false;
    this.chat?.el.remove();
    setHudLineVisible("dialogue", false);
    npc.talking = true;
    this.dialogueUntil = 0;
    this.messageUntil = 0;
    // One talking bar at the bottom of the screen: the words type out, B goes faster, then on to the next.
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", left: "50%", bottom: "120px", transform: "translateX(-50%)", zIndex: "40", width: "min(92vw, 600px)",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    document.body.appendChild(el);
    this.chat = { npc, lines: lines.map((text) => ({ you: false, text })), idx: 0, typed: 0, lastAt: this.now, doneAt: 0, start: this.now, el, boxFor: -1, question };
  }

  // --- Friends: talk to people and answer their questions to fill up their friendship hearts ---

  private static readonly FRIENDS_KEY = "greenmeadowFriends";
  /** 2 points make a heart; 5 hearts is best friends. */
  private static readonly FRIEND_MAX = 10;
  private friendCooldown = new Map<string, number>();
  private follower?: Npc;
  private friendsBtn?: HTMLButtonElement;
  private friendsEl?: HTMLDivElement;

  private friendPoints(): Record<string, number> {
    try {
      const v = JSON.parse(localStorage.getItem(Game.FRIENDS_KEY) ?? "{}");
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  }

  private friendHearts(npc: Npc): number {
    return Math.floor((this.friendPoints()[npc.id] ?? 0) / 2);
  }

  private heartsText(npc: Npc): string {
    const h = this.friendHearts(npc);
    return "💖".repeat(h) + "🤍".repeat(5 - h);
  }

  /** A little more friendly. Chatting counts once a minute per person; answering their question always counts. */
  private makeFriends(npc: Npc, by: number, answered = false) {
    if (!answered) {
      const last = this.friendCooldown.get(npc.id) ?? -Infinity;
      if (this.now - last < 60_000) return;
      this.friendCooldown.set(npc.id, this.now);
    }
    const all = this.friendPoints();
    const before = Math.floor((all[npc.id] ?? 0) / 2);
    all[npc.id] = Math.min(Game.FRIEND_MAX, (all[npc.id] ?? 0) + by);
    localStorage.setItem(Game.FRIENDS_KEY, JSON.stringify(all));
    const after = Math.floor(all[npc.id] / 2);
    if (after <= before) return;
    this.daily("hearts");
    playPop(true);
    this.juice.twinkle(this.worldScene, npc.pos.x, 2.2, npc.pos.z, 0xff8ac8, 12);
    this.floatText("💖", npc.pos.x, 2.6, npc.pos.z, "#ff8ac8", 1500);
    if (after === 5) this.toast(`💖 You and ${npc.name} are now BEST FRIENDS! 💖💖💖💖💖`, 5000, "#ffc8e8");
    else if (after === 3) this.toast(`👫 You and ${npc.name} are now FRIENDS! Talk to them and ask them to hang out!`, 5000, "#ffc8e8");
    else this.toast(`💖 ${npc.name} likes you more! ${this.heartsText(npc)}`, 2600, "#ffd8ec");
    this.refreshFriendsButton();
  }

  private startHangingOut(npc: Npc) {
    if (this.follower && this.follower !== npc) this.stopHangingOut(false);
    this.follower = npc;
    this.toast(`👫 ${npc.name} is hanging out with you! Talk to them again when you want them to go home.`, 4000, "#ffc8e8");
  }

  private stopHangingOut(say = true) {
    const npc = this.follower;
    if (!npc) return;
    npc.follow = undefined;
    this.follower = undefined;
    if (say) this.toast(`👋 ${npc.name} went home.`, 2500, "#ffd8ec");
  }

  /** Your friend walks along with you (and catches up if you get far ahead, like after a warp). */
  private updateFollower() {
    const npc = this.follower;
    const p = this.player;
    this.friendsBtn ??= this.buildFriendsButton();
    if (!npc) return;
    if (p.isSailing || p.isFlying || p.isDead) {
      npc.follow = undefined;
      return;
    }
    const behind = { x: p.pos.x - p.facing.x * 1.6, z: p.pos.z - p.facing.z * 1.6 };
    if (distance(npc.pos.x, npc.pos.z, p.pos.x, p.pos.z) > 18 && !this.collision.hits(behind.x, behind.z, 0.3) && !isWaterTile(Math.floor(behind.x), Math.floor(behind.z))) {
      npc.pos.x = behind.x;
      npc.pos.z = behind.z;
    }
    npc.follow = { x: behind.x, z: behind.z, speed: Math.max(3, p.speed * p.sprint * 1.05) };
  }

  private buildFriendsButton(): HTMLButtonElement {
    const b = document.createElement("button");
    Object.assign(b.style, {
      position: "fixed", left: "8px", top: "50%", zIndex: "30", padding: "6px 10px", borderRadius: "12px", border: "2px solid #ff8ac8",
      background: "rgba(80,30,60,.85)", color: "#ffe8f4", fontWeight: "900", fontSize: "14px", cursor: "pointer", fontFamily: "'Trebuchet MS', system-ui, sans-serif",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "pointerup"]) b.addEventListener(ev, (e) => e.stopPropagation());
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleFriendsList();
    });
    document.body.appendChild(b);
    this.friendsBtn = b;
    this.refreshFriendsButton();
    return b;
  }

  private refreshFriendsButton() {
    if (!this.friendsBtn) return;
    const all = this.friendPoints();
    const friends = Object.values(all).filter((v) => v >= 6).length;
    this.friendsBtn.textContent = `👫 Friends: ${friends}`;
    if (this.friendsEl && this.friendsEl.style.display !== "none") this.fillFriendsList();
  }

  private toggleFriendsList() {
    if (!this.friendsEl) {
      const el = document.createElement("div");
      Object.assign(el.style, {
        position: "fixed", left: "8px", top: "calc(50% + 40px)", zIndex: "30", display: "none", width: "260px", maxHeight: "40vh", overflowY: "auto",
        background: "rgba(80,30,60,.92)", border: "2px solid #ff8ac8", borderRadius: "12px", padding: "8px 10px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#ffe8f4", fontSize: "13px",
      });
      for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
      document.body.appendChild(el);
      this.friendsEl = el;
    }
    const open = this.friendsEl.style.display === "none";
    this.friendsEl.style.display = open ? "block" : "none";
    if (open) this.fillFriendsList();
  }

  private fillFriendsList() {
    const el = this.friendsEl!;
    const all = this.friendPoints();
    const people = this.npcs
      .filter((n) => (all[n.id] ?? 0) >= 2)
      .sort((a, b) => (all[b.id] ?? 0) - (all[a.id] ?? 0));
    const row = (n: Npc) => {
      const h = Math.floor((all[n.id] ?? 0) / 2);
      const tag = h >= 5 ? "BEST FRIEND" : h >= 3 ? "Friend" : "Getting to know";
      const where = islandAt(n.pos.x, n.pos.z)?.name ?? "";
      return `<div style="padding:3px 0;border-bottom:1px solid rgba(255,255,255,.15)"><b>${n.name}</b>${this.follower === n ? " 🚶 (with you)" : ""}<br>${"💖".repeat(h)}${"🤍".repeat(5 - h)} <span style="opacity:.8">${tag}${where ? ` · ${where}` : ""}</span></div>`;
    };
    el.innerHTML = `<div style="font-weight:900;font-size:15px;margin-bottom:4px">👫 YOUR FRIENDS</div>` +
      (people.length ? people.map(row).join("") : `<div style="opacity:.85">No friends yet! Talk to people (E) and answer their questions to fill their 💖 hearts. 3 hearts = friends!</div>`);
  }

  /** A brand new box of words for each thing they say: the old one slides away, the new one pops in. */
  private newChatBox(c: NonNullable<Game["chat"]>, you: boolean) {
    // The old box is gone straight away.
    c.box?.remove();
    const box = document.createElement("div");
    Object.assign(box.style, {
      background: you ? "rgba(225,240,255,.97)" : "rgba(255,250,235,.97)", color: "#2a1a0a", border: `4px solid ${you ? "#3a6ab8" : "#6b4a2a"}`, borderRadius: "14px",
      padding: "10px 16px 8px", boxShadow: "0 4px 14px rgba(0,0,0,.4)", minHeight: "64px",
      transition: "opacity .25s, transform .25s", opacity: "0", transform: "translateY(24px) scale(.9)",
      marginLeft: you ? "60px" : "0", marginRight: you ? "0" : "60px",
    });
    const nameEl = document.createElement("div");
    Object.assign(nameEl.style, { fontWeight: "900", fontSize: "15px", marginBottom: "3px", color: you ? "#2a5a9a" : "#b8741a" });
    nameEl.textContent = you ? "You" : `${c.npc.name}  ${this.heartsText(c.npc)}`;
    const textEl = document.createElement("div");
    Object.assign(textEl.style, { fontSize: "17px", lineHeight: "1.35", minHeight: "24px" });
    const hintEl = document.createElement("div");
    Object.assign(hintEl.style, { textAlign: "right", fontSize: "12px", fontWeight: "700", color: "#8a6a4a", marginTop: "4px" });
    box.append(nameEl, textEl, hintEl);
    c.el.appendChild(box);
    requestAnimationFrame(() => {
      box.style.opacity = "1";
      box.style.transform = "none";
    });
    Object.assign(c, { box, nameEl, textEl, hintEl, boxFor: c.idx });
  }

  /** The answer buttons, just above the talking bar. */
  private showChatOptions(c: NonNullable<Game["chat"]>) {
    const q = c.question!;
    const bar = document.createElement("div");
    Object.assign(bar.style, { display: "flex", flexWrap: "wrap", gap: "6px", justifyContent: "flex-end", marginBottom: "6px" });
    const hint = document.createElement("div");
    hint.textContent = "Click what you want to say:";
    Object.assign(hint.style, { width: "100%", textAlign: "right", color: "#fff", fontSize: "13px", fontWeight: "700", textShadow: "0 1px 3px #000" });
    bar.appendChild(hint);
    for (const [say, reply, action] of q.answers) {
      const b = document.createElement("button");
      b.textContent = say;
      Object.assign(b.style, {
        padding: "7px 12px", borderRadius: "12px", border: "2px solid #3a6ab8", background: "#e1f0ff", color: "#1a2a4a",
        fontWeight: "700", fontSize: "14px", cursor: "pointer", fontFamily: "inherit",
      });
      b.addEventListener("click", () => {
        if (this.chat !== c || c.answered) return;
        c.answered = true;
        bar.remove();
        c.optionsEl = undefined;
        c.lines.push({ you: true, text: say }, { you: false, text: reply });
        this.makeFriends(c.npc, 1, true);
        action?.();
        c.idx++;
        c.typed = say.length; // what you say shows at once
        c.doneAt = this.now;
        playPop();
      });
      bar.appendChild(b);
    }
    c.el.prepend(bar);
    c.optionsEl = bar;
  }

  private closeChat() {
    if (this.chat) this.chat.npc.talking = false;
    this.chat?.el.remove();
    this.chat = undefined;
  }

  /** Types out what they say. B: show it all at once, and B again for the next thing they say. */
  private updateChat() {
    const c = this.chat;
    if (!c) return;
    const p = this.player;
    const dt = Math.min(0.1, (this.now - c.lastAt) / 1000);
    c.lastAt = this.now;
    const line = c.lines[c.idx];
    const before = c.typed;
    if (c.typed < line.text.length) c.typed = Math.min(line.text.length, c.typed + dt * 28);
    const done = c.typed >= line.text.length;
    if (done && before < line.text.length) c.doneAt = this.now;
    const last = c.idx >= c.lines.length - 1;
    const waiting = last && !!c.question && !c.answered;
    const next = () => {
      if (!last) {
        c.idx++;
        c.typed = 0;
        c.doneAt = 0;
        playPop();
      } else if (!waiting) this.closeChat();
    };
    if (this.input.justPressed("KeyB")) {
      if (!done) {
        c.typed = line.text.length;
        c.doneAt = this.now;
      } else next();
    } else if (done && !waiting && this.now - c.doneAt > 5000) next();
    if (!this.chat) return;
    if (waiting && done && !c.optionsEl) this.showChatOptions(c);
    const cur = c.lines[c.idx];
    if (c.boxFor !== c.idx) this.newChatBox(c, cur.you);
    c.textEl!.textContent = cur.text.slice(0, Math.floor(c.typed));
    c.hintEl!.textContent = !done ? "B ▶▶ faster" : waiting ? "Pick an answer ⬆" : c.idx >= c.lines.length - 1 ? "B ✖ done" : "B ▶ next";
    const away = distance(p.pos.x, p.pos.z, c.npc.pos.x, c.npc.pos.z) > 3.2 || this.area !== "world";
    if (away || this.now - c.start > 90_000) this.closeChat();
    else c.npc.faceTowards(p.pos.x, p.pos.z);
  }

  // --- The market shop ------------------------------------------------------------

  private openShop(store = "") {
    this.shop = { message: "", page: 0, store: STORES[store] ? store : "" };
    this.player.clearAttackRequest();
  }

  /** What the open shop sells. */
  private storeStock() {
    return STORES[this.shop?.store ?? ""]?.stock ?? SHOP_STOCK;
  }

  /** Every shop has BUY, SELL, UPGRADES and HATS; the Grand Bazaar adds ARMOR (and has every hat). */
  private shopPages(): ShopPage[] {
    const store = STORES[this.shop?.store ?? ""];
    return store ? (store.pages ?? SHOP_PAGES) : SHOP_PAGES;
  }

  /** Who's talking in the shop's messages. */
  private shopkeeper(): string {
    return STORES[this.shop?.store ?? ""] ? this.shop!.store : "Market Keeper";
  }

  private closeShop() {
    this.shop = undefined;
    this.endTryOn();
    hideShop();
  }

  // --- Trying things on in a shop ------------------------------------------------

  /** What you're trying on right now (it goes back when you leave the shop, unless you buy it). */
  private tryOn?: { hat?: HatId; suit?: SuitId };

  private isTrying(hat?: HatId, suit?: SuitId): boolean {
    return !!this.tryOn && this.tryOn.hat === hat && this.tryOn.suit === suit;
  }

  /** Put something on just to see how it looks. */
  private startTryOn(hat?: HatId, suit?: SuitId) {
    this.tryOn = { hat, suit };
    this.player.setHat(hat ?? wornHat());
    if (suit) this.player.setWearingArmor(true, SUITS.find((x) => x.id === suit));
    else this.applyEquipment();
  }

  /** Take off whatever you were trying on and put your own things back on. */
  private endTryOn() {
    if (!this.tryOn) return;
    this.tryOn = undefined;
    this.player.setHat(wornHat());
    this.applyEquipment();
  }

  /** How many of an item you have, counting the one in your hand and armor you're wearing. */
  private ownedCount(id: InventoryItemId): number {
    const inv = this.inventory;
    let n = inv[id];
    if (isHandEquipment(id) && this.selectedItem === id) n++;
    if (id === "armor" && this.registry.get("armorEquipped") === true) n++;
    return n;
  }

  private itemLabel(id: InventoryItemId): string {
    return INVENTORY_ITEMS.find((i) => i.id === id)!.label;
  }

  private shopView(): ShopView {
    const coins = getCoins(this.registry.get("coins"));
    const inv = this.inventory;
    const goods: ShopSlot[] = this.storeStock().map((g, i) => ({
      key: i < 9 ? String(i + 1) : "",
      label: g.count > 1 ? `${this.itemLabel(g.id)} ×${g.count}` : this.itemLabel(g.id),
      icon: getItemIconUrl(g.id),
      price: `${g.price} coins`,
      note: `You have ${this.ownedCount(g.id)}`,
      disabled: coins < g.price,
      onPick: () => this.shopBuy(g.id, g.price, g.count),
    }));
    // The Grand Bazaar's own upgrades come first there; other shops sell the classic ones.
    // The Dragon Village shop's own upgrades come first there.
    const bazaarShop = this.shopkeeper() === "Trader Tobias";
    const dragonShop = this.shopkeeper() === "Dragon Trader Drake";
    const classic = UPGRADES.filter((u) => !u.bazaar && !u.dragon && !u.star);
    const outfitter = this.shopkeeper() === "Outfitter Olivia";
    const starShop = this.shopkeeper() === "Star Smith Nova";
    const upgradeList = starShop ? [...UPGRADES.filter((u) => u.star), ...classic] : outfitter ? [...UPGRADES.filter((u) => u.star), ...UPGRADES.filter((u) => u.dragon), ...UPGRADES.filter((u) => u.bazaar), ...classic] : bazaarShop ? [...UPGRADES.filter((u) => u.bazaar), ...classic] : dragonShop ? [...UPGRADES.filter((u) => u.dragon), ...classic] : classic;
    const upgrades: ShopSlot[] = upgradeList.map((u) => {
      const have = upgradeCount(u.id);
      const full = have >= u.max;
      return {
        key: "",
        label: u.label,
        emoji: u.emoji,
        price: full ? "Owned ✓" : `${u.price} coins${this.matsText(u.mats)}`,
        note: (u.max > 1 ? `${u.what} · ${have}/${u.max}` : u.what) + (full ? "" : this.matsHave(u.mats)),
        disabled: full || coins < u.price,
        active: full,
        onPick: () => this.buyUpgrade(u),
      };
    });
    const bazaar = this.shopkeeper() === "Trader Tobias";
    const dragonStore = this.shopkeeper() === "Dragon Trader Drake";
    // The Dragon Village shop has its new armor first, then the rest; the Grand Bazaar has the classic armor.
    const suitList = this.shopkeeper() === "Outfitter Olivia" ? SUITS : starShop ? [...SUITS.filter((x) => x.star), ...SUITS.filter((x) => !x.dragon && !x.star)] : dragonStore ? [...SUITS.filter((x) => x.dragon), ...SUITS.filter((x) => !x.dragon && !x.star)] : SUITS.filter((x) => !x.dragon && !x.star);
    const setNote = (id: SuitId | HatId) => {
      const set = setFor(id);
      if (!set) return "";
      const other = set.suit === id ? HATS.find((h) => h.id === set.hat)! : SUITS.find((x) => x.id === set.suit)!;
      return ` · ${set.name}: wear with ${other.emoji} ${other.label}`;
    };
    const suits: ShopSlot[] = suitList.map((x) => {
      const own = ownsSuit(x.id);
      const on = wornSuit()?.id === x.id;
      return {
        key: "",
        label: x.label,
        emoji: x.emoji,
        price: on ? "Wearing ✓" : own ? "Tap to wear" : this.isTrying(undefined, x.id) ? `👀 Tap to buy: ${x.price}${this.matsText(x.mats)}` : `${x.price} coins${this.matsText(x.mats)}`,
        note: `Hits hurt ${Math.round(x.block * 100)}% less${x.what ? ` · ${x.what}` : ""}${setNote(x.id)}${own ? "" : " · tap to try on" + this.matsHave(x.mats)}`,
        disabled: false,
        active: on,
        onPick: () => this.buyOrWearSuit(x),
      };
    });
    // The Grand Bazaar has every hat; the other shops have the classic ones.
    const hatList = this.shopkeeper() === "Outfitter Olivia" ? HATS : starShop ? [...HATS.filter((h) => h.star), ...HATS.filter((h) => !h.dragon && !h.star && !h.bazaar)] : dragonStore ? [...HATS.filter((h) => h.dragon), ...HATS.filter((h) => !h.dragon && !h.star)] : HATS.filter((h) => !h.dragon && !h.star && (bazaar || !h.bazaar));
    const hats: ShopSlot[] = hatList.map((h) => {
      const own = ownsHat(h.id);
      const on = wornHat() === h.id;
      return {
        key: "",
        label: h.label,
        emoji: h.emoji,
        price: on ? "Wearing ✓" : own ? "Tap to wear" : this.isTrying(h.id, undefined) ? `👀 Tap to buy: ${h.price}${this.matsText(h.mats)}` : `${h.price} coins${this.matsText(h.mats)}`,
        note: (on ? "Tap to take it off" : own ? "You own this" : "Tap to try it on" + this.matsHave(h.mats)) + setNote(h.id),
        disabled: false,
        active: on,
        onPick: () => this.buyOrWearHat(h),
      };
    });
    // Matching sets: the armor and its hat together, 15% off when you buy both at once.
    const sets: ShopSlot[] = ARMOR_SETS.map((set) => {
      const suit = SUITS.find((x) => x.id === set.suit)!;
      const hat = HATS.find((h) => h.id === set.hat)!;
      const cost = this.setPrice(set);
      const on = activeSet() === set;
      return {
        key: "",
        label: set.name,
        emoji: `${suit.emoji}${hat.emoji}`,
        price: on ? "Wearing ✓" : cost === 0 ? "Tap to wear" : this.isTrying(set.hat, set.suit) ? `👀 Tap to buy: ${cost}${this.matsText(this.setMats(set))}` : `${cost} coins${this.matsText(this.setMats(set))}`,
        note: `${suit.label} + ${hat.label} · hits hurt ${Math.round(Math.min(0.85, suit.block + SET_BONUS_BLOCK) * 100)}% less${cost > 0 ? " · tap to try on" : ""}`,
        disabled: false,
        active: on,
        onPick: () => this.buyOrWearSet(set),
      };
    });
    const sell: ShopSlot[] = SHOP_BUYS.map((g, i) => ({
      key: SELL_KEYS[i]?.replace("Key", "") ?? "",
      label: this.itemLabel(g.id),
      icon: getItemIconUrl(g.id),
      price: `+${g.price} coins`,
      note: `You have ${inv[g.id]}`,
      disabled: inv[g.id] < 1,
      onPick: () => this.startSelling(g.id, g.price),
    }));
    const pages: Record<ShopPage, ShopSection> = {
      BUY: { title: "BUY", slots: goods },
      SELL: { title: "SELL", slots: sell, color: "#9fe6a0" },
      UPGRADES: { title: "UPGRADES", slots: upgrades },
      HATS: { title: "HATS", slots: hats },
      ARMOR: { title: "ARMOR (wear one at a time; monster hits hurt you less)", slots: suits },
      SETS: { title: "MATCHING SETS (armor + hat: hits hurt 15% less on top!)", slots: sets, color: "#ffd6f0" },
    };
    const page = this.shop?.page ?? 0;
    const store = STORES[this.shop?.store ?? ""];
    return {
      title: store ? store.title : "🛒 GREENMEADOW MARKET",
      coins,
      message: this.shop?.message || (store ? store.greeting : "Market Keeper: Welcome! Take a look at what I've got."),
      sections: [pages[this.shopPages()[page] ?? "BUY"]],
      tabs: {
        titles: this.shopPages(),
        current: page,
        onPick: (i) => {
          if (this.shop) this.shop.page = i;
        },
      },
      popup: this.sellPopup(),
      peek: !!this.tryOn,
      note: this.shopPages()[page] === "SELL" ? "The tool in your hand and armor you're wearing aren't counted for selling. Switch to another item first if you want to sell it." : undefined,
      footer: "→ next box · ← back · tap a slot (or press its key) · B or Esc to leave the shop",
    };
  }

  private shopBuy(id: InventoryItemId, price: number, count = 1) {
    const coins = getCoins(this.registry.get("coins"));
    const name = this.itemLabel(id);
    if (coins < price) {
      this.shop!.message = `${this.shopkeeper()}: That costs ${price} coins. Come back when you have a few more!`;
      return;
    }
    this.registry.set("coins", changeCoins(coins, -price));
    let inventory = this.inventory;
    for (let i = 0; i < count; i++) inventory = addInventoryItem(inventory, id);
    this.inventory = inventory;
    playChestOpen();
    this.shop!.message = count > 1 ? `${this.shopkeeper()}: ${count} ${name}, here you go! (-${price} coins)` : `${this.shopkeeper()}: One ${name}, here you go! (-${price} coins)`;
  }

  private buyUpgrade(u: UpgradeInfo) {
    const coins = getCoins(this.registry.get("coins"));
    if (upgradeCount(u.id) >= u.max) return;
    if (coins < u.price) {
      this.shop!.message = `${this.shopkeeper()}: The ${u.label} costs ${u.price} coins.`;
      return;
    }
    if (!this.hasMats(u.mats)) {
      this.shop!.message = `${this.shopkeeper()}: The ${u.label} needs${this.matsText(u.mats).replace(" +", "")} too.${this.matsHave(u.mats)}`;
      return;
    }
    this.takeMats(u.mats);
    this.registry.set("coins", changeCoins(coins, -u.price));
    addUpgrade(u.id);
    if (u.id === "magicWand") {
      if (this.ownedCount("bow") === 0) this.inventory = addInventoryItem(this.inventory, "bow");
    }
    if (u.id.startsWith("pet")) this.refreshPets();
    if (u.id === "heart" || u.id === "heartLocket") {
      const hearts = u.id === "heartLocket" ? 2 : 1;
      addBonusMaxHp(hearts);
      this.player.maxHp += hearts;
      this.player.heal(this.player.maxHp);
    }
    this.applyUpgrades();
    playQuestComplete();
    this.shop!.message = `${this.shopkeeper()}: ${u.emoji} ${u.label}! ${u.what}. Enjoy!`;
  }

  private buyOrWearSuit(x: SuitInfo) {
    const who = this.shopkeeper();
    if (ownsSuit(x.id)) {
      this.wearArmorSuit(wornSuit()?.id === x.id ? "" : x.id);
      this.shop!.message = (wornSuit() ? `${who}: The ${x.label} fits you perfectly!` : `${who}: Armor off. Tap it again to put it back on.`) + this.setCheer();
      return;
    }
    // First tap: try it on. Second tap: buy it.
    if (!this.isTrying(undefined, x.id)) {
      this.startTryOn(undefined, x.id);
      this.shop!.message = `${who}: Ooh, the ${x.label} looks great on you! Tap it again to buy it for ${x.price} coins.`;
      return;
    }
    const coins = getCoins(this.registry.get("coins"));
    if (coins < x.price) {
      this.shop!.message = `${who}: The ${x.label} costs ${x.price} coins. You have ${coins}.`;
      return;
    }
    if (!this.hasMats(x.mats)) {
      this.shop!.message = `${who}: The ${x.label} needs${this.matsText(x.mats).replace(" +", "")} too.${this.matsHave(x.mats)}`;
      return;
    }
    this.takeMats(x.mats);
    this.tryOn = undefined;
    this.registry.set("coins", changeCoins(coins, -x.price));
    addSuit(x.id);
    this.wearArmorSuit(x.id);
    playQuestComplete();
    this.shop!.message = `${who}: ${x.emoji} ${x.label}! You're wearing it now. Hits hurt ${Math.round(x.block * 100)}% less.${x.what ? ` ${x.what}!` : ""}` + this.setCheer();
  }

  private buyOrWearHat(h: HatInfo) {
    if (ownsHat(h.id)) {
      wearHat(wornHat() === h.id ? "" : h.id);
      this.player.setHat(wornHat());
      this.shop!.message = (wornHat() ? `${this.shopkeeper()}: Ooh, the ${h.label} looks great on you!` : `${this.shopkeeper()}: Hat off! Tap any hat you own to wear it again.`) + this.setCheer();
      return;
    }
    // First tap: try it on. Second tap: buy it.
    if (!this.isTrying(h.id, undefined)) {
      this.startTryOn(h.id, undefined);
      this.shop!.message = `${this.shopkeeper()}: The ${h.label} suits you! Tap it again to buy it for ${h.price} coins.`;
      return;
    }
    const coins = getCoins(this.registry.get("coins"));
    if (coins < h.price) {
      this.shop!.message = `${this.shopkeeper()}: The ${h.label} costs ${h.price} coins. You have ${coins}.`;
      return;
    }
    if (!this.hasMats(h.mats)) {
      this.shop!.message = `${this.shopkeeper()}: The ${h.label} needs${this.matsText(h.mats).replace(" +", "")} too.${this.matsHave(h.mats)}`;
      return;
    }
    this.takeMats(h.mats);
    this.tryOn = undefined;
    this.registry.set("coins", changeCoins(coins, -h.price));
    addHat(h.id);
    wearHat(h.id);
    this.player.setHat(h.id);
    playChestOpen();
    this.shop!.message = `${this.shopkeeper()}: A ${h.label}! You're wearing it now.` + this.setCheer();
  }

  /** The materials a set still needs: those of the pieces you don't own yet. */
  private setMats(set: ArmorSet): Partial<Record<InventoryItemId, number>> {
    const out: Partial<Record<InventoryItemId, number>> = {};
    const add = (m?: Partial<Record<InventoryItemId, number>>) => {
      for (const [id, n] of Object.entries(m ?? {}) as Array<[InventoryItemId, number]>) out[id] = (out[id] ?? 0) + n;
    };
    if (!ownsSuit(set.suit)) add(SUITS.find((x) => x.id === set.suit)!.mats);
    if (!ownsHat(set.hat)) add(HATS.find((h) => h.id === set.hat)!.mats);
    return out;
  }

  /** " + 8 Mithril" for things that cost materials too. */
  private matsText(mats?: Partial<Record<InventoryItemId, number>>): string {
    const parts = Object.entries(mats ?? {}).map(([id, n]) => `${n} ${this.itemLabel(id as InventoryItemId)}`);
    return parts.length ? ` + ${parts.join(" + ")}` : "";
  }

  /** " · you have 3/8 Mithril" so you know how many more you need. */
  private matsHave(mats?: Partial<Record<InventoryItemId, number>>): string {
    const parts = Object.entries(mats ?? {}).map(([id, n]) => `${Math.min(this.inventory[id as InventoryItemId], n as number)}/${n} ${this.itemLabel(id as InventoryItemId)}`);
    return parts.length ? ` · you have ${parts.join(", ")}` : "";
  }

  private hasMats(mats?: Partial<Record<InventoryItemId, number>>): boolean {
    return Object.entries(mats ?? {}).every(([id, n]) => this.inventory[id as InventoryItemId] >= (n as number));
  }

  private takeMats(mats?: Partial<Record<InventoryItemId, number>>) {
    let inv = this.inventory;
    for (const [id, n] of Object.entries(mats ?? {}) as Array<[InventoryItemId, number]>) for (let i = 0; i < n; i++) inv = removeInventoryItem(inv, id);
    this.inventory = inv;
  }

  /** What a set costs you: the pieces you don't own yet, 15% off if you need both. */
  private setPrice(set: ArmorSet): number {
    const suit = SUITS.find((x) => x.id === set.suit)!;
    const hat = HATS.find((h) => h.id === set.hat)!;
    const needSuit = !ownsSuit(set.suit);
    const needHat = !ownsHat(set.hat);
    const total = (needSuit ? suit.price : 0) + (needHat ? hat.price : 0);
    return needSuit && needHat ? Math.round(total * 0.85) : total;
  }

  /** Buy whatever's missing from a set, then put the whole set on. */
  private buyOrWearSet(set: ArmorSet) {
    const who = this.shopkeeper();
    const cost = this.setPrice(set);
    // First tap on a set you don't have: try the whole thing on. Second tap: buy it.
    if (cost > 0 && !this.isTrying(set.hat, set.suit)) {
      this.startTryOn(set.hat, set.suit);
      this.shop!.message = `${who}: The whole ${set.name}! You look amazing. Tap it again to buy it for ${cost} coins.`;
      return;
    }
    const coins = getCoins(this.registry.get("coins"));
    if (cost > coins) {
      this.shop!.message = `${who}: The ${set.name} costs ${cost} coins. You have ${coins}.`;
      return;
    }
    const mats = this.setMats(set);
    if (!this.hasMats(mats)) {
      this.shop!.message = `${who}: The ${set.name} needs${this.matsText(mats).replace(" +", "")} too.${this.matsHave(mats)}`;
      return;
    }
    if (cost > 0) this.takeMats(mats);
    this.tryOn = undefined;
    if (cost > 0) {
      this.registry.set("coins", changeCoins(coins, -cost));
      if (!ownsSuit(set.suit)) addSuit(set.suit);
      if (!ownsHat(set.hat)) addHat(set.hat);
      playQuestComplete();
    }
    this.wearArmorSuit(set.suit);
    wearHat(set.hat);
    this.player.setHat(set.hat);
    this.shop!.message = `${who}: ${cost > 0 ? `The ${set.name} is yours!` : `Looking sharp in the ${set.name}!`}` + this.setCheer();
  }

  /** " ✨ FULL SET!" when the hat and armor you're wearing match. */
  private setCheer(): string {
    const set = activeSet();
    return set ? ` ✨ FULL ${set.name.toUpperCase()}! Hits hurt ${Math.round(SET_BONUS_BLOCK * 100)}% less on top.` : "";
  }

  /** Put on an armor set (plain armor goes back in your bag), or take it off. */
  private wearArmorSuit(id: SuitId | "") {
    if (id && this.registry.get("armorEquipped") === true) {
      this.inventory = addInventoryItem(this.inventory, "armor");
      this.registry.set("armorEquipped", false);
    }
    wearSuit(id);
    this.applyUpgrades();
  }

  /** What you can wear, for the inventory's Gear page. */
  private gearView(): GearView {
    const wearingArmor = this.registry.get("armorEquipped") === true;
    const upgrade = (id: UpgradeId) => UPGRADES.find((u) => u.id === id)!;
    const hats: GearItem[] = HATS.filter((h) => ownsHat(h.id)).map((h) => ({ key: `hat:${h.id}`, label: h.label, emoji: h.emoji, on: wornHat() === h.id, note: "Hat" }));
    const shoes: GearItem[] = SHOES.filter((id) => upgradeCount(id) > 0).map((id) => ({ key: `shoes:${id}`, label: upgrade(id).label, emoji: upgrade(id).emoji, on: wornShoes() === id, note: upgrade(id).what }));
    const armor: GearItem[] = [];
    if (wearingArmor || this.inventory.armor > 0) {
      armor.push({ key: "armor", label: "Armor", icon: getItemIconUrl("armor"), on: wearingArmor && !wornSuit(), note: `Hits hurt ${Math.round(PLAIN_ARMOR_BLOCK * 100)}% less` });
    }
    for (const x of SUITS) if (ownsSuit(x.id)) armor.push({ key: `suit:${x.id}`, label: x.label, emoji: x.emoji, on: wornSuit()?.id === x.id, note: `Hits hurt ${Math.round(x.block * 100)}% less${x.what ? ` · ${x.what}` : ""}` });
    const pets: GearItem[] = PETS.filter((id) => hasUpgrade(id)).map((id) => ({
      key: `pet:${id}`,
      label: upgrade(id).label,
      emoji: upgrade(id).emoji,
      on: petOut(id),
      note: petOut(id) ? "Following you · tap to put it away in your gear" : "Waiting in your gear · tap to have it follow you",
    }));
    const trinkets: GearItem[] = TRINKETS.filter((id) => upgradeCount(id) > 0).map((id) => ({ key: `trinket:${id}`, label: upgrade(id).label, emoji: upgrade(id).emoji, on: isTrinketOn(id), note: upgrade(id).what }));
    return {
      sections: [
        { title: "🎩 HEAD (1 at a time)", items: hats, empty: "No hats yet. Buy one at the market!" },
        { title: "👟 FEET (1 at a time)", items: shoes, empty: "No special shoes yet. Swift Boots and Spring Shoes are at the market." },
        { title: "🛡 BODY ARMOR (1 at a time)", items: armor, empty: "No armor. You can buy armor at the market or find it in chests." },
        { title: `🐾 PETS (${MAX_PETS_OUT} out at a time)`, items: pets, empty: "No pets yet. Buy one on the UPGRADES tab at any shop!" },
        { title: "✨ TRINKETS", items: trinkets, empty: "No trinkets yet. The Lucky Charm, Lantern and Coin Magnet are at the market." },
        {
          title: "⭐ UPGRADES (always working)",
          items: UPGRADES.filter((u) => upgradeCount(u.id) > 0 && !SHOES.includes(u.id) && !TRINKETS.includes(u.id) && !PETS.includes(u.id)).map((u) => ({
            key: `upgrade:${u.id}`,
            label: u.max > 1 ? `${u.label} ×${upgradeCount(u.id)}` : u.label,
            emoji: u.emoji,
            on: true,
            note: u.what,
          })),
          empty: "No upgrades yet. Buy them on the UPGRADES tab at any shop!",
        },
        {
          title: "🏅 QUEST REWARDS",
          items: (Object.keys(PERKS) as PerkId[]).filter((id) => (id === "horse" ? this.hasHorse() : hasPerk(id))).map((id) => ({
            key: `perk:${id}`,
            label: PERKS[id].label,
            emoji: PERKS[id].emoji,
            on: id === "windCape" ? perkActive(id) : true,
            note: PERKS[id].what,
          })),
          empty: "Finish quests to earn new moves and a Wind Cape for traveling fast!",
        },
      ],
    };
  }

  /** Tapped something on the Gear page: put it on or take it off. */
  private useGear(key: string) {
    const [kind, id] = key.split(":");
    if (kind === "hat") {
      wearHat(wornHat() === id ? "" : (id as HatId));
    } else if (kind === "shoes") {
      wearShoes(wornShoes() === id ? "" : (id as UpgradeId));
    } else if (kind === "trinket") {
      toggleTrinket(id as UpgradeId);
    } else if (kind === "pet") {
      if (!togglePet(id as UpgradeId)) this.toast(`Only ${MAX_PETS_OUT} pets can be out at a time. Tap one that is following you to put it away first.`, 3500);
      this.refreshPets();
    } else if (kind === "perk" && id === "windCape") {
      // The cape can come off; moves you've learned are always yours.
      togglePerk("windCape");
    } else if (kind === "suit") {
      this.wearArmorSuit(wornSuit()?.id === id ? "" : (id as SuitId));
    } else if (kind === "armor") {
      wearSuit("");
      const wearing = this.registry.get("armorEquipped") === true;
      if (wearing) {
        this.inventory = addInventoryItem(this.inventory, "armor");
        this.registry.set("armorEquipped", false);
        this.player.setWearingArmor(false);
      } else if (this.inventory.armor > 0) {
        this.inventory = removeInventoryItem(this.inventory, "armor");
        this.registry.set("armorEquipped", true);
        this.player.setWearingArmor(true);
      }
    }
    this.applyUpgrades();
  }

  /** Feather Armor sheds a feather into your bag. */
  private dropFeather() {
    this.inventory = addInventoryItem(this.inventory, "feather");
    this.floatText("+1 🪶 feather", this.player.pos.x, 2.3, this.player.pos.z, "#f4f1e8");
  }

  /** A monster hit you: armor never stops a hit, but it makes it hurt less. */
  private hurtPlayer(damage: number, fromX: number, fromZ: number, inTheSky = false) {
    const p = this.player;
    // Up in the sky on the griffin (or in the balloon), monsters can't reach you. Sky raiders can!
    if ((p.isFlying && !inTheSky) || this.balloonRide) return;
    const suit = wornSuit();
    // How much less a hit hurts: from your armor, the Dragon Scale Charm, and a full matching set.
    const less = this.armorProtection();
    const hurt = Math.max(0.05, Math.round(damage * (1 - less) * 20) / 20);
    const hpBefore = p.hp;
    const took = p.takeDamage(hurt, fromX, fromZ, this.now);
    if (took && p.hp < hpBefore) {
      this.juice.shake(Math.min(0.7, 0.3 + hurt * 0.15));
      this.juice.burst(this.scene, p.pos.x, 1, p.pos.z, [0xff5050, 0xff9090], 8, 2.6, 0.2);
      this.combo = 0;
    }
    if (took && less > 0) {
      // Feather Armor loses a feather when it takes a hit.
      if (suit?.id === "featherSuit" && Math.random() < 0.5) this.dropFeather();
      this.floatText(`🛡 -${Math.round(less * 100)}%`, p.pos.x, 2.4, p.pos.z, "#cfe8ff", 700);
    }
  }

  /** How much less monster hits hurt you (0 to 0.85). */
  private armorProtection(): number {
    const suit = wornSuit();
    const armor = suit ? suit.block : this.registry.get("armorEquipped") === true ? PLAIN_ARMOR_BLOCK : 0;
    return Math.min(0.85, armor + (upgradeActive("dragonScale") ? 0.15 : 0) + (upgradeActive("frostWard") ? 0.1 : 0) + (activeSet() ? SET_BONUS_BLOCK : 0));
  }

  /** Turn on what the upgrades you own do. */
  private applyUpgrades() {
    this.player.speed = 5.6 * (upgradeActive("cometCharm") ? 1.2 : 1) * (upgradeActive("boots") ? 1.25 : 1) * (perkActive("windCape") ? 1.35 : 1) * (this.player.isRiding ? (upgradeActive("racingSaddle") ? 1.7 : 1.4) : 1) * (this.speedUntil > this.now ? 1.5 : 1);
    this.player.canDoubleJump = hasPerk("doubleJump");
    this.player.jumpBoost = upgradeActive("springs") ? 1.45 : 1;
    this.player.setHat(wornHat());
    this.player.setWearingArmor(this.registry.get("armorEquipped") === true || !!wornSuit(), wornSuit());
  }

  /** Tapped something to sell: open the "how many?" box. */
  private startSelling(id: InventoryItemId, price: number) {
    if (!this.shop) return;
    if (this.inventory[id] < 1) {
      this.shop.message = `${this.shopkeeper()}: You don't have any ${this.itemLabel(id)} to sell.`;
      return;
    }
    this.shop.selling = { id, price, typed: "1", fresh: true };
  }

  private sellAmount(): number {
    const s = this.shop?.selling;
    if (!s) return 0;
    return clamp(Number(s.typed) || 0, 0, this.inventory[s.id]);
  }

  private setSellAmount(n: number) {
    const s = this.shop?.selling;
    if (!s) return;
    s.typed = String(clamp(Math.floor(n), 0, this.inventory[s.id]));
    s.fresh = false;
  }

  private sellPopup(): ShopPopup | undefined {
    const s = this.shop?.selling;
    if (!s) return undefined;
    const have = this.inventory[s.id];
    const n = this.sellAmount();
    return {
      title: `Sell ${this.itemLabel(s.id)}`,
      icon: getItemIconUrl(s.id),
      amount: s.typed === "" ? "0" : String(n),
      lines: [
        `You have ${have} · ${s.price} coins each`,
        n > 0 ? `You'll get ${n * s.price} coins` : "Type how many to sell",
        "Number keys type it · ↑ ↓ one more / less · ENTER sell · ESC cancel",
      ],
      buttons: [
        { label: "−", disabled: n <= 1, onPick: () => this.setSellAmount(n - 1) },
        { label: "+", disabled: n >= have, onPick: () => this.setSellAmount(n + 1) },
        { label: `All (${have})`, onPick: () => this.setSellAmount(have) },
        { label: "Cancel", onPick: () => this.shop && (this.shop.selling = undefined) },
        { label: `Sell ${n}`, primary: true, disabled: n < 1, onPick: () => this.confirmSell() },
      ],
    };
  }

  private confirmSell() {
    const s = this.shop?.selling;
    if (!s) return;
    const n = this.sellAmount();
    if (n < 1) return;
    this.shop!.selling = undefined;
    this.shopSell(s.id, s.price, n);
  }

  private shopSell(id: InventoryItemId, price: number, count = 1) {
    const name = this.itemLabel(id);
    if (this.inventory[id] < 1) {
      this.shop!.message = `${this.shopkeeper()}: You don't have any ${name} to sell.`;
      return;
    }
    count = Math.min(count, this.inventory[id]);
    for (let k = 0; k < count; k++) this.inventory = removeInventoryItem(this.inventory, id);
    const total = price * count;
    this.registry.set("coins", changeCoins(this.registry.get("coins"), total));
    playHeal();
    const spare = this.inventory[id];
    const what = count > 1 ? `${count} ${name}` : `the ${name}`;
    this.shop!.message =
      isHandEquipment(id) && spare === 0 && this.selectedItem !== id ? `${this.shopkeeper()}: Sold! That was your last ${name}, so you'll have to buy another to use one. (+${total} coins)`
      : id === "foolsGold" ? `${this.shopkeeper()}: Hmm, that's fool's gold, dear. I'll give you ${total} coins for ${count > 1 ? "them" : "it"}.`
      : id === "emerald" ? `${this.shopkeeper()}: ${count > 1 ? "Emeralds" : "An emerald"}! What a beauty. Here are ${total} coins!`
      : `${this.shopkeeper()}: Thank you! Here are ${total} coins for ${what}.`;
  }

  /** The "how many?" box is open: number keys type the amount. */
  private updateSellPopup() {
    const s = this.shop!.selling!;
    const input = this.input;
    if (input.justPressed("Escape") || input.justPressed("KeyB")) {
      this.shop!.selling = undefined;
      return;
    }
    for (let d = 0; d <= 9; d++) {
      if (input.justPressed(`Digit${d}`) || input.justPressed(`Numpad${d}`)) {
        const typed = (s.fresh ? "" : s.typed) + d;
        s.typed = String(Math.min(Number(typed), this.inventory[s.id]));
        s.fresh = false;
      }
    }
    if (input.justPressed("Backspace")) {
      s.typed = s.fresh ? "" : s.typed.slice(0, -1);
      s.fresh = false;
    }
    if (input.justPressed("ArrowUp") || input.justPressed("ArrowRight")) this.setSellAmount(this.sellAmount() + 1);
    if (input.justPressed("ArrowDown") || input.justPressed("ArrowLeft")) this.setSellAmount(Math.max(1, this.sellAmount() - 1));
    if (input.justPressed("Enter") || input.justPressed("NumpadEnter") || input.justPressed("Space")) this.confirmSell();
  }

  /** While the shop is open the game waits; returns true so the rest of the frame is skipped. */
  private updateShop(): boolean {
    if (!this.shop) return false;
    const input = this.input;
    if (this.shop.selling) {
      this.updateSellPopup();
      setHudLineVisible("prompt", false);
      showShop(this.shopView());
      return true;
    }
    if (input.justPressed("KeyB") || input.justPressed("Escape")) {
      this.closeShop();
      return true;
    }
    const n = this.shopPages().length;
    if (input.justPressed("ArrowRight") || input.justPressed("KeyD")) this.shop.page = (this.shop.page + 1) % n;
    if (input.justPressed("ArrowLeft") || input.justPressed("KeyA")) this.shop.page = (this.shop.page + n - 1) % n;
    if (this.shop.page === 0) {
      this.storeStock().forEach((g, i) => {
        if (i < 9 && input.justPressed(`Digit${i + 1}`)) this.shopBuy(g.id, g.price, g.count);
      });
    } else if (this.shop.page === 1) {
      SHOP_BUYS.forEach((g, i) => {
        if (SELL_KEYS[i] && input.justPressed(SELL_KEYS[i])) this.startSelling(g.id, g.price);
      });
    }
    setHudLineVisible("prompt", false);
    showShop(this.shopView());
    return true;
  }

  // --- The chest screen ----------------------------------------------------------

  private openChestScreen(message = "") {
    this.chestScreen = { message };
    this.player.clearAttackRequest();
  }

  private chestView(): ChestView {
    const state = this.interior!;
    const inv = this.inventory;
    const label = (id: InventoryItemId) => this.itemLabel(id);
    return {
      message: this.chestScreen?.message || "Tap an item, then tap an empty chest slot to put it in. Tap a chest item, then your stuff, to take it.",
      bag: INVENTORY_ITEMS.filter((i) => i.id !== "bonfire" && inv[i.id] > 0).map((i) => ({ id: i.id, label: i.label, count: inv[i.id], icon: getItemIconUrl(i.id) })),
      chest: state.storage.map((slot) => (slot ? { id: slot.id, label: label(slot.id), count: slot.count, icon: getItemIconUrl(slot.id) } : null)),
      picked: this.chestScreen?.picked,
    };
  }

  /** Tapped something in your stuff (or an empty spot there). */
  private chestTapBag(id: InventoryItemId | undefined) {
    const screen = this.chestScreen!;
    const state = this.interior!;
    const picked = screen.picked;
    if (picked?.from === "chest") {
      // Take the whole stack out of that chest slot.
      const slot = state.storage[picked.index];
      if (slot) {
        this.inventory = { ...this.inventory, [slot.id]: this.inventory[slot.id] + slot.count };
        state.storage[picked.index] = null;
        screen.message = `Took ${slot.count} ${this.itemLabel(slot.id)}.`;
        this.saveStorage();
      }
      screen.picked = undefined;
      return;
    }
    if (!id) {
      screen.picked = undefined;
      return;
    }
    screen.picked = picked?.from === "bag" && picked.id === id ? undefined : { from: "bag", id };
    if (screen.picked) screen.message = `Picked up ${this.itemLabel(id)}. Now tap an empty slot in the chest.`;
  }

  /** TAKE EVERYTHING: empty the whole chest into your stuff. */
  private chestTakeAll() {
    const screen = this.chestScreen;
    const state = this.interior;
    if (!screen || !state) return;
    let kinds = 0;
    let total = 0;
    const inv = { ...this.inventory };
    state.storage.forEach((slot, i) => {
      if (!slot) return;
      inv[slot.id] += slot.count;
      total += slot.count;
      kinds++;
      state.storage[i] = null;
    });
    if (!kinds) return;
    this.inventory = inv;
    screen.picked = undefined;
    screen.message = `Took everything: ${total} item${total === 1 ? "" : "s"}!`;
    this.saveStorage();
    playPop(true);
  }

  /** Tapped one of the chest's slots. */
  private chestTapSlot(index: number) {
    const screen = this.chestScreen!;
    const state = this.interior!;
    const picked = screen.picked;
    const target = state.storage[index];
    if (picked?.from === "bag") {
      const count = this.inventory[picked.id];
      if (target && target.id !== picked.id) {
        screen.message = "That slot already has something in it. Pick an empty slot.";
        return;
      }
      if (count > 0) {
        state.storage[index] = { id: picked.id, count: (target?.count ?? 0) + count };
        this.inventory = { ...this.inventory, [picked.id]: 0 };
        screen.message = `Put ${count} ${this.itemLabel(picked.id)} in the chest.`;
        this.saveStorage();
      }
      screen.picked = undefined;
      return;
    }
    if (picked?.from === "chest") {
      const from = state.storage[picked.index];
      if (picked.index !== index && from) {
        // Move, stack together, or swap two chest slots.
        if (target && target.id === from.id) {
          state.storage[index] = { id: from.id, count: target.count + from.count };
          state.storage[picked.index] = null;
        } else {
          state.storage[index] = from;
          state.storage[picked.index] = target;
        }
        this.saveStorage();
        screen.message = "Moved it.";
      }
      screen.picked = undefined;
      return;
    }
    if (target) {
      screen.picked = { from: "chest", index };
      screen.message = `Picked up ${this.itemLabel(target.id)}. Tap your stuff to take it, or another chest slot to move it.`;
    }
  }

  /** The chest screen pauses the game like the shop; returns true while it's open. */
  private updateChestScreen(): boolean {
    if (!this.chestScreen) return false;
    const input = this.input;
    if (input.justPressed("KeyB") || input.justPressed("Escape") || input.justPressed("KeyE")) {
      this.chestScreen = undefined;
      hideChest();
      return true;
    }
    setHudLineVisible("prompt", false);
    setHudLineVisible("storage", false);
    showChest(this.chestView(), { bag: (id) => this.chestTapBag(id), chest: (i) => this.chestTapSlot(i), takeAll: () => this.chestTakeAll() });
    return true;
  }

  /** The "!" floating over someone: yellow means "I have a quest for you", green means "you've got what I need". */
  private questMarkerState(npc: Npc): "" | "new" | "ready" {
    if (npc.questId) {
      const q = SIDE_QUESTS[npc.questId];
      const state = getSideQuest(npc.questId);
      // Secret quests stay secret: no "!" until the elder has told you about it.
      if (state.completed || (q.secret && !state.given)) return "";
      return state.given && this.inventory[q.item] >= q.needed ? "ready" : "new";
    }
    if (npc.name === "Elder Moss") {
      const q = getElderQuest();
      if (q.completed) return "";
      return q.given && this.kills >= QUEST_KILL_TARGET ? "ready" : "new";
    }
    return "";
  }

  private questMarkerTexture(color: string): THREE.Texture {
    const cached = this.questMarkerTextures.get(color);
    if (cached) return cached;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.font = "bold 112px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#2a1a08";
    ctx.strokeText("!", 32, 66);
    ctx.fillStyle = color;
    ctx.fillText("!", 32, 66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.questMarkerTextures.set(color, texture);
    return texture;
  }

  private updateQuestMarkers() {
    for (const npc of this.npcs) {
      const state = this.questMarkerState(npc);
      let marker = this.questMarkers.get(npc);
      if (!state) {
        if (marker) marker.visible = false;
        continue;
      }
      if (!marker) {
        marker = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
        marker.scale.set(0.45, 0.9, 1);
        marker.userData.occSkip = true;
        npc.rig.root.add(marker);
        this.questMarkers.set(npc, marker);
      }
      const material = marker.material as THREE.SpriteMaterial;
      const texture = this.questMarkerTexture(state === "ready" ? "#7dff7a" : "#ffd84a");
      if (material.map !== texture) {
        material.map = texture;
        material.needsUpdate = true;
      }
      marker.visible = true;
      // Bobs gently up and down over their head.
      marker.position.set(0, 2.55 + Math.sin(this.now / 300) * 0.08, 0);
    }
  }

  private elderLine(): string {
    const quest = getElderQuest();
    if (quest.completed) return "Thanks again for clearing those pests, traveler.";
    if (!quest.given) {
      markElderQuestGiven();
      return `Creatures have been bothering the green. Clear out ${QUEST_KILL_TARGET} of them and I'll reward you.`;
    }
    if (this.kills >= QUEST_KILL_TARGET) {
      markElderQuestCompleted();
      addBonusMaxHp(1);
      this.player.maxHp += 1;
      this.player.heal(1);
      this.checkLevelUp();
      playQuestComplete();
      this.spawnEliteEnemies();
      return "Wonderful, you've done it! Take this (+1 max HP). But beware: orc brutes and wraiths have come out of hiding. Charge your sword (hold SPACE) to fight them.";
    }
    return `You've cleared ${this.kills} of ${QUEST_KILL_TARGET} so far. Keep at it!`;
  }

  private sideQuestLine(id: SideQuestId): string {
    const quest = getSideQuest(id);
    const q = SIDE_QUESTS[id];
    if (quest.completed) return q.completed;
    const inventory = this.inventory;
    const count = inventory[q.item];
    if (!quest.given) {
      markSideQuestGiven(id);
      return q.given;
    }
    if (count < q.needed) return q.waiting(count);
    this.inventory = { ...inventory, [q.item]: count - q.needed };
    this.registry.set("coins", changeCoins(this.registry.get("coins"), q.reward));
    markSideQuestCompleted(id);
    playQuestComplete();
    this.checkLevelUp();
    const extras: string[] = [];
    for (const [item, n] of Object.entries(q.bonus?.items ?? {}) as Array<[InventoryItemId, number]>) {
      this.inventory = { ...this.inventory, [item]: this.inventory[item] + n };
      extras.push(`${n} ${this.itemLabel(item).toLowerCase()}`);
    }
    let learned = "";
    if (q.bonus?.perk) {
      const perk = PERKS[q.bonus.perk];
      addPerk(q.bonus.perk);
      this.applyUpgrades();
      learned = ` You got: ${perk.emoji} ${perk.label}! ${perk.what}.`;
      this.toast(`${perk.emoji} New: ${perk.label}!`, 5000);
    }
    this.checkHorse();
    return `Wonderful! Here are ${q.reward} coins${extras.length ? ` and ${extras.join(", ")}` : ""} for your help.${learned}`;
  }

  // --- Houses -------------------------------------------------------------------

  private updateDoors() {
    const p = this.player;
    for (const door of this.world.doors) {
      // Doors swing open on their hinge.
      const target = door.open ? -1.9 : 0;
      door.mesh.rotation.y += (target - door.mesh.rotation.y) * 0.2;
      const z = door.zone;
      if (door.open && !p.isDead && p.elevation < 0.5 && p.pos.x > z.minX && p.pos.x < z.maxX && p.pos.z > z.minZ && p.pos.z < z.maxZ && p.facing.z < 0) {
        this.enterBuilding(door);
        return;
      }
    }
    // Walk into a dungeon doorway (heading north) to go down to its monsters.
    for (const door of this.world.dungeonDoors) {
      const dz = door.zone;
      if (!p.isDead && p.elevation < 0.5 && p.facing.z < 0 && p.pos.x > dz.minX && p.pos.x < dz.maxX && p.pos.z > dz.minZ && p.pos.z < dz.maxZ) {
        this.enterBuilding(door);
        this.toast(`You enter the ${door.label}! Beat every monster to open the treasure. Walk back out the bottom to leave.`, 5000);
        return;
      }
    }
    // Walk into the dark mine mouth (heading north) to go down into the cave.
    for (const mine of this.world.mineDoors) {
      const z = mine.zone;
      if (!p.isDead && p.elevation < 0.5 && p.facing.z < 0 && p.pos.x > z.minX && p.pos.x < z.maxX && p.pos.z > z.minZ && p.pos.z < z.maxZ) {
        this.enterBuilding(mine);
        this.toast(`You climb down into the ${mine.label ?? "mine"}. Walk back out the bottom to leave.`);
        return;
      }
    }
  }

  private transition(action: () => void, outMs = 250, holdMs = 0) {
    this.busy = true;
    this.fade.style.transition = `opacity ${outMs}ms`;
    this.fade.style.opacity = "1";
    window.setTimeout(() => {
      action();
      this.snapCamera();
      window.setTimeout(() => {
        this.fade.style.opacity = "0";
        this.busy = false;
      }, holdMs);
    }, outMs);
  }

  private enterBuilding(door: Door, fromBalcony = false) {
    this.transition(() => {
      const spot = door.spot;
      const room = buildInterior(spot.variant, spot.id, isTwoStory(spot));
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b0910);
      scene.add(room.group);
      const { hemi, sun } = this.addSkyLights(scene, 12);
      // The cave is lit only by torches; houses get a little daylight.
      hemi.intensity = room.dark ? 0.22 : 0.6;
      sun.intensity = room.dark ? 0.25 : 1.1;
      if (spot.id === Game.SKY_ID) {
        // Up in the clouds: bright sky all around.
        scene.background = new THREE.Color(0x9fd4ff);
        hemi.intensity = 1.0;
        sun.intensity = 1.4;
      }
      const caveRng = new Rng(`cave-${Math.floor(this.now)}`);
      this.caveBoulders = room.boulders.map((b) => this.makeBoulder(caveRng, b.x, b.z, room.group, room.collision));
      sun.position.set(room.cols / 2 - 6, 14, room.rows + 8);
      sun.target.position.set(room.cols / 2, 0, room.rows / 2);
      for (const l of room.lights) {
        const light = new THREE.PointLight(l.color, l.intensity, l.range, 1.4);
        light.position.set(l.x, l.y, l.z);
        light.userData.flicker = l.flicker;
        light.userData.base = l.intensity;
        scene.add(light);
      }
      scene.add(this.player.rig.root);

      // The Endless Cave: walking in from outside starts at floor 1; the stairs take you one floor deeper.
      const endless = spot.id === Game.ENDLESS_ID;
      if (endless && this.area === "world") {
        this.endlessFloor = 1;
        this.endlessRun = Date.now();
      }
      this.inEndless = endless;
      const sky = spot.id === Game.SKY_ID;
      const level = sky ? 4 : endless
        ? Math.min(4, 1 + Math.floor((this.endlessFloor - 1) / 2))
        : spot.variant === "dungeon" ? (DUNGEONS.find((d) => `dungeon-${d.id}` === spot.id)?.level ?? 1) : 0;
      // Every chest fills up with new treasure every 3 minutes, so you can come back for more
      // (a house you built just stores your things).
      const ownHouse = spot.id.startsWith("player-house");
      const chestKey = ownHouse ? spot.id : endless ? `endless-${this.endlessRun}-f${this.endlessFloor}` : `${spot.id}-r${Math.floor(Date.now() / CHEST_REFILL_MS)}`;
      const rng = new Rng(chestKey);
      // A random mix in random slots: different things and different amounts every time it refills.
      const loot: ChestSlot[] = Array.from({ length: CHEST_SLOTS }, () => null);
      const pool: Array<[InventoryItemId, number, number]> = level
        ? [
            // Dungeon treasure: the good stuff (they're hard!), lots more of it the harder the dungeon.
            ["iron", 2 * level, 4 * level], ["copper", 2 * level, 5 * level], ["coal", 1, level + 1], ["crystal", level, 2 * level],
            ["emerald", 1, level + 1], ["food", 3, 6], ["silk", level, 3 * level], ["bone", level, 3 * level],
            ["healPotion", 1, 2], ["strengthPotion", 1, 2], ["speedPotion", 1, 2], ["goldenApple", 1, Math.max(1, level - 1)],
            ["diamond", 1, 1],
            // The northern dungeons have the Starfall materials too.
            ...(NORTH_SET.has(islandAt(door.x, door.z)?.id ?? "")
              ? ([["mithril", 2, 6], ["meteorite", 1, 4], ["iceGem", 1, 4], ["starShard", 1, 2]] as Array<[InventoryItemId, number, number]>)
              : []),
          ]
        : [
            // House chests: a different mix every refill, from all sorts of things.
            ["food", 1, 4], ["wood", 2, 8], ["rock", 2, 8], ["fish", 1, 4], ["apple", 1, 5], ["feather", 1, 4], ["shell", 1, 3],
            ["coal", 1, 1], ["copper", 1, 3], ["iron", 1, 2], ["silk", 1, 3], ["bone", 1, 3], ["healPotion", 1, 1], ["speedPotion", 1, 1],
            ["sword", 1, 1], ["bow", 1, 1], ["axe", 1, 1], ["pickaxe", 1, 1], ["fishingRod", 1, 1], ["shield", 1, 1], ["armor", 1, 1],
          ];
      const stacks = level ? 5 + level + (upgradeActive("treasureCompass") ? 2 : 0) : rng.pick([3, 4, 4, 5, 5, 6]);
      // Sometimes a house chest has something rare in it too.
      if (!level && rng.frac() < 0.4) {
        const [id, min, max] = rng.pick<[InventoryItemId, number, number]>([["emerald", 1, 1], ["crystal", 1, 2], ["goldenApple", 1, 1], ["strengthPotion", 1, 1]]);
        loot[rng.between(0, CHEST_SLOTS - 1)] = { id, count: rng.between(min, max) };
      }
      // Gold is rare: only some chests have any (dungeon chests more often), and just a little.
      const goldBoost = upgradeActive("goldFinder") ? 2 : 1;
      if (rng.frac() < (level ? 0.35 : 0.1)) {
        let slot = rng.between(0, CHEST_SLOTS - 1);
        while (loot[slot]) slot = (slot + 1) % CHEST_SLOTS;
        loot[slot] = { id: "gold", count: (level ? rng.between(1, Math.max(1, level - 1)) : 1) * goldBoost };
      }
      for (let k = 0; k < stacks && pool.length; k++) {
        const [id, min, max] = pool.splice(rng.between(0, pool.length - 1), 1)[0];
        let slot = rng.between(0, CHEST_SLOTS - 1);
        while (loot[slot]) slot = (slot + 1) % CHEST_SLOTS;
        loot[slot] = { id, count: rng.between(min, max) };
      }
      // A house you built has an empty chest for storing your things, not loot.
      const claimed = level
        ? readClaimedChests(this.registry.get("claimedChests")).includes(chestKey)
        : ownHouse || readClaimedChests(this.registry.get("claimedChests")).includes(chestKey);
      this.interior = {
        room,
        scene,
        door,
        houseId: chestKey,
        buildingId: door.buildingId,
        chestOpen: claimed,
        chestClaimed: claimed,
        storage: this.chestStorage(spot.id, chestKey),
        loot,
        lootCoins: level ? Math.round(rng.between(50 * level, 90 * level) * (1 + 0.1 * (playerLevel() - 1))) : rng.between(6, 14),
        dungeonLevel: level || undefined,
      };
      if (!this.spawnBossRoom(spot.id.replace(/^dungeon-/, ""), room)) this.spawnDungeonMonsters(level, room, rng);
      this.aquarium = ownHouse ? this.buildAquarium(room) : undefined;
      this.trophyShelf = ownHouse ? this.buildTrophyShelf(room) : undefined;
      this.decor = ownHouse ? this.loadDecor(room, spot.id) : undefined;
      if (ownHouse) window.setTimeout(() => this.toast("🏠 Your house! Press U to decorate it with furniture.", 3500, "#fff2c8"), 400);
      this.endlessStairs = endless ? this.buildStairsDown(room) : undefined;
      if (sky) window.setTimeout(() => this.toast("☁️🏰 THE SKY CASTLE! Beat the Storm Knight's guards... and the STORM KNIGHT himself!", 4500, "#bfe6ff"), 300);
      if (endless) {
        const best = Math.max(this.endlessFloor, Number(localStorage.getItem(Game.ENDLESS_BEST_KEY) ?? "0"));
        localStorage.setItem(Game.ENDLESS_BEST_KEY, String(best));
        window.setTimeout(() => this.toast(`🕳 ENDLESS CAVE · FLOOR ${this.endlessFloor}  (your deepest: ${best})  Beat every monster and the stairs down appear!`, 4500, "#c8b8ff"), 300);
      }
      if (claimed) room.chest.lid.rotation.x = -1.2;
      this.area = "interior";
      if (fromBalcony && room.balconyDoor) {
        // Came in the balcony door: you're up on the loft.
        this.player.setPosition(room.balconyDoor.x, room.balconyDoor.z + 0.6);
        this.player.elevation = room.heightAt(room.balconyDoor.x, room.balconyDoor.z + 0.6, 1.5);
        this.player.facing = { x: 0, z: 1 };
      } else {
        this.player.setPosition(room.spawn.x, room.spawn.z);
        this.player.elevation = 0;
        this.player.facing = { x: 0, z: -1 };
      }
      this.player.syncModel();
      resetTransientHudLines();
      this.minimapWrap.style.visibility = "hidden";
    });
  }

  private exitBuilding() {
    const state = this.interior!;
    this.transition(() => {
      state.door.open = false;
      state.door.solid.enabled = true;
      state.door.mesh.rotation.y = 0;
      this.dungeonEnemies = [];
      this.worldScene.add(this.player.rig.root);
      this.area = "world";
      this.interior = undefined;
      this.player.setPosition(state.door.returnX, state.door.returnZ);
      this.player.facing = { x: 0, z: 1 };
      if (state.door.spot.id === Game.SKY_ID) {
        // Out of the Sky Castle: your griffin is waiting to fly you away.
        this.player.setFlying(true);
        this.flyHeight = Game.FLY_HEIGHT;
        this.player.elevation = Game.FLY_HEIGHT;
        this.griffinLanding = false;
        this.toast("🦅 Your griffin was waiting for you! Press E over dry land to land.", 3500, "#ffe8b0");
      }
      this.player.syncModel();
      resetTransientHudLines();
      this.minimapWrap.style.visibility = "visible";
    });
  }

  /** Out the loft door onto the balcony of a two-story house. */
  private exitToBalcony() {
    const state = this.interior!;
    const spot = state.door.spot;
    this.transition(() => {
      this.worldScene.add(this.player.rig.root);
      this.area = "world";
      this.interior = undefined;
      this.player.setPosition(spot.x + BUILDING_DOOR_COL + 0.5, spot.y + BUILDING_DEPTH + 0.7);
      this.player.elevation = UPPER_Y;
      this.player.facing = { x: 0, z: 1 };
      this.player.syncModel();
      resetTransientHudLines();
      this.minimapWrap.style.visibility = "visible";
    });
  }

  /** Up on a balcony, next to the upper door of a two-story house: E goes in. */
  private updateBalconyDoor(): boolean {
    const p = this.player;
    if (p.isDead || p.elevation < 2) return false;
    const door = this.world.doors.find(
      (d) => isTwoStory(d.spot) && distance(p.pos.x, p.pos.z, d.spot.x + BUILDING_DOOR_COL + 0.5, d.spot.y + BUILDING_DEPTH + 0.5) < 1.2,
    );
    if (!door) return false;
    setHudLine("prompt", this.showingMessage ? this.message : "E  Go inside", PROMPT);
    if (this.input.justPressed("KeyE")) {
      this.input.consume("KeyE");
      this.enterBuilding(door, true);
    }
    return true;
  }

  private updateInterior(attacking: boolean, dt: number) {
    const state = this.interior!;
    const { room } = state;
    const p = this.player;
    this.updateAquarium(dt);
    this.updateTrophyShelf();
    if (this.updateEndlessStairs()) return;
    if (attacking) {
      if (this.selectedItem === "food") this.eatFood();
      else if (this.selectedItem === "sword" && state.dungeonLevel && hasPerk("jumpSlash") && p.canSlam) p.startSlam(this.now);
      else if (this.selectedItem === "sword" && state.dungeonLevel) this.swingSword();
      else if (this.selectedItem === "sword") p.slash(this.now);
      else if (this.selectedItem === "pickaxe") this.mineBoulder();
      else if (this.selectedItem !== "bow") p.swing(this.now);
    }
    this.updateBoulders();
    if (state.dungeonLevel) {
      if (p.takeSlamLanding()) this.jumpSlashLand();
      this.updateDungeonMonsters(dt);
    }
    const lidTarget = state.chestOpen ? -1.2 : 0;
    room.chest.lid.rotation.x += (lidTarget - room.chest.lid.rotation.x) * 0.15;
    for (const child of state.scene.children) {
      if (child instanceof THREE.PointLight && child.userData.flicker) child.intensity = child.userData.base * (0.85 + Math.sin(this.now / 70) * 0.1 + Math.random() * 0.08);
    }

    if (p.pos.z > room.exit.minZ && p.pos.x > room.exit.minX && p.pos.x < room.exit.maxX) {
      this.exitBuilding();
      return;
    }

    const caveRock = this.caveBoulders.find((b) => !b.respawnAt && distance(p.pos.x, p.pos.z, b.x, b.z) < 1.7);
    if (caveRock) {
      setHudLineVisible("storage", false);
      const selected = this.selectedItem === "pickaxe";
      setHudLine("prompt", this.showingMessage ? this.message : selected ? "SPACE / click  Mine rock" : `Press ${this.keyFor("pickaxe")} for your pickaxe, then SPACE to mine this rock`, PROMPT);
      return;
    }

    const e = this.input.justPressed("KeyE");
    if (room.balconyDoor && p.elevation > 1 && distance(p.pos.x, p.pos.z, room.balconyDoor.x, room.balconyDoor.z) < 1.2) {
      setHudLine("prompt", this.showingMessage ? this.message : "E  Go out to the balcony", PROMPT);
      if (e) this.exitToBalcony();
      return;
    }
    if (room.shopkeeper && distance(p.pos.x, p.pos.z, room.shopkeeper.x, room.shopkeeper.z) < 3) {
      const coins = getCoins(this.registry.get("coins"));
      setHudLine("prompt", this.showingMessage ? this.message : `E  Shop with ${room.shopkeeper.name} (you have ${coins} coins)`, PROMPT);
      if (e) this.openShop(room.shopkeeper.name);
      return;
    }
    if (distance(p.pos.x, p.pos.z, room.chest.x, room.chest.z) < 1.7) {
      const left = this.dungeonEnemies.filter((m) => !m.dead).length;
      if (state.dungeonLevel && left > 0 && !state.chestOpen) {
        setHudLine("prompt", this.showingMessage ? this.message : `🔒 Beat every monster to open the treasure (${left} left)`, PROMPT);
        return;
      }
      if (!state.chestOpen) {
        setHudLine("prompt", this.showingMessage ? this.message : state.chestClaimed ? "Chest already opened" : "E  Open chest", PROMPT);
        if (e) this.openChest();
      } else {
        setHudLine("prompt", this.showingMessage ? this.message : "E  Open the chest", PROMPT);
        if (e) {
          this.openChestScreen();
          return;
        }
      }
      return;
    }
    setHudLineVisible("storage", false);

    if (distance(p.pos.x, p.pos.z, room.bed.x, room.bed.z) < 1.9) {
      setHudLine("prompt", this.showingMessage ? this.message : "E  Sleep in bed", PROMPT);
      if (!this.showingMessage && e) {
        if (canSleepNow()) this.sleepInBed();
        else this.setMessage("It's still daytime. Come back to sleep after dark.", 2500);
      }
      return;
    }
    if (this.showingMessage) setHudLine("prompt", this.message, PROMPT);
    else setHudLineVisible("prompt", false);
  }

  private sleepInBed() {
    setHudLine("prompt", "Zzz...", PROMPT);
    this.transition(
      () => {
        sleepUntilMorning();
        this.player.rest(this.now);
        this.setMessage(`Good morning! It's day ${getClock().day}. You feel rested.`, 3500);
      },
      800,
      700,
    );
  }

  private openChest() {
    const state = this.interior!;
    state.chestOpen = true;
    if (!state.chestClaimed) {
      state.chestClaimed = true;
      if (!state.dungeonLevel) claimChest(state.buildingId);
      this.player.heal(this.player.maxHp);
      playChestOpen();
      // The loot goes into the chest's slots (any empty ones).
      state.loot.forEach((slot, i) => {
        if (slot && !state.storage[i]) state.storage[i] = { ...slot };
      });
      this.registry.set("coins", changeCoins(this.registry.get("coins"), state.lootCoins));
      // Remember this refill was opened (and forget older ones of the same chest).
      const base = chestBase(state.houseId);
      this.registry.set("claimedChests", [...readClaimedChests(this.registry.get("claimedChests")).filter((key) => chestBase(key) !== base), state.houseId]);
      this.saveStorage();
      this.floatText(`+${state.lootCoins} coins`, state.room.chest.x, 1.4, state.room.chest.z, "#ffe08a");
      this.openChestScreen(`Treasure! You found ${state.lootCoins} coins, and there's more in the chest. Tap an item, then tap your stuff to take it.`);
    } else {
      this.openChestScreen();
    }
  }

  private saveStorage() {
    const state = this.interior!;
    const map = readStorageMap(this.registry.get("houseStorage"));
    // Only the newest refill of a chest is kept (so the save doesn't fill up with old ones).
    const base = chestBase(state.houseId);
    for (const key of Object.keys(map)) if (key !== state.houseId && chestBase(key) === base) delete map[key];
    map[state.houseId] = state.storage;
    this.registry.set("houseStorage", map);
  }

  /** What's in a chest: anything you left in it before the last refill stays in it. */
  private chestStorage(spotId: string, chestKey: string): ChestSlot[] {
    const map = readStorageMap(this.registry.get("houseStorage"));
    if (map[chestKey]) return map[chestKey];
    const old = Object.keys(map).find((key) => chestBase(key) === spotId);
    return old ? map[old].map((slot) => (slot ? { ...slot } : null)) : Array.from({ length: CHEST_SLOTS }, () => null);
  }

  // --- Inventory screen, saving, retry -------------------------------------------

  private refreshInventoryModal(visible: boolean) {
    updateInventoryModal({
      visible,
      page: this.inventoryPage,
      inventory: this.inventory,
      coins: getCoins(this.registry.get("coins")),
      selectedIndex: this.selectedItemIndex,
      armorEquipped: this.registry.get("armorEquipped") === true,
      shieldRaised: this.player?.isShieldRaised ?? false,
      saveStatus: this.saveStatus,
      quests: this.questLines(),
      trophies: trophyLines(this.trophyFacts()),
      birdJournal: this.birdJournal(),
      gear: this.gearView(),
    });
  }

  /** Quest log for the inventory screen. */
  private questLines(): string[] {
    // Only quests you're still working on; finished ones just add to the count at the bottom
    // (press M on this page to see them listed too).
    const lines: string[] = [];
    const done: string[] = [];
    let finished = 0;
    // The main story, always on top.
    const g = this.guardiansBeaten();
    lines.push(
      isShadowKingBeaten()
        ? "🌟 STORY COMPLETE: You defeated the Shadow King and saved the islands! You're a true hero."
        : g < 4
          ? `📖 STORY: The Shadow King\n   Long ago, 4 Guardians sealed the Shadow King away. But they've turned wild and guard their dungeons now.\n   Beat all 4 Guardian bosses (${g}/4): the Goblin King, the Orc Warlord, the Volcano Wraith and the Frost Giant.\n   But beware... when the last one falls, the seal breaks!`
          : "📖 STORY: The seal is broken! The SHADOW KING rises at NIGHT, close to wherever you are. Defeat him to save the islands!\n   Watch out: he keeps calling shadow minions to help him.",
    );
    const elder = getElderQuest();
    const kills = Math.min(this.kills, QUEST_KILL_TARGET);
    if (elder.completed) {
      finished++;
      done.push("   ✓ Elder Moss (Greenmeadow): clear the pests");
    }
    else if (elder.given) lines.push(`★ MAIN: Defeat ${QUEST_KILL_TARGET} monsters (${kills}/${QUEST_KILL_TARGET}), then return to Elder Moss.\n   📍 ${this.whereIs("Elder Moss")}\n   Finish it to unlock tougher monsters.`);
    const givers = Object.fromEntries(this.npcs.filter((n) => n.questId).map((n) => [n.questId!, n.name])) as Record<SideQuestId, string>;
    // Which island each quest is on (where the person who gives it lives).
    const islandOf = (name: string) => {
      const npc = this.npcs.find((n) => n.name === name);
      return (npc && islandAt(npc.pos.x, npc.pos.z)?.name) ?? "Out by the water";
    };
    const progress = new Map<string, { done: number; total: number }>();
    const count = (name: string, isDone: boolean) => {
      const island = islandOf(name);
      const row = progress.get(island) ?? { done: 0, total: 0 };
      row.total++;
      if (isDone) row.done++;
      progress.set(island, row);
    };
    count("Elder Moss", elder.completed);
    for (const id of Object.keys(SIDE_QUESTS) as SideQuestId[]) {
      const q = SIDE_QUESTS[id];
      const state = getSideQuest(id);
      if (givers[id]) count(givers[id], state.completed);
      if (!state.given) continue;
      if (state.completed) {
        finished++;
        done.push(`   ✓ ${givers[id]} (${islandOf(givers[id])}): ${q.needed} ${this.itemLabel(q.item).toLowerCase()}`);
        continue;
      }
      const who = givers[id];
      const item = this.itemLabel(q.item).toLowerCase();
      lines.push(
        `• 🏝 ${islandOf(who).toUpperCase()} · ${who}: bring ${q.needed} ${item} (${Math.min(this.inventory[q.item], q.needed)}/${q.needed}) for ${q.reward} coins.\n   📍 ${this.whereIs(who)}`,
      );
    }
    if (!lines.length) lines.push(finished ? "No quests right now. Find someone with a yellow ! for a new one." : "You don't have any quests yet.");
    // People with a quest you haven't picked up yet (the ones with a yellow ! over them).
    const waiting: string[] = [];
    if (!elder.given) waiting.push(`   • Elder Moss: ${this.whereIs("Elder Moss")}`);
    for (const id of Object.keys(SIDE_QUESTS) as SideQuestId[]) {
      const state = getSideQuest(id);
      if (!state.given && !SIDE_QUESTS[id].secret) waiting.push(`   • 🏝 ${islandOf(givers[id])} · ${givers[id]}: ${this.whereIs(givers[id])}`);
    }
    if (waiting.length) lines.push(`❗ PEOPLE WITH A QUEST FOR YOU (look for the yellow !)\n${waiting.join("\n")}`);
    if (finished) {
      lines.push(
        this.showDoneQuests
          ? `✓ FINISHED QUESTS (${finished}) · press M to hide them\n${done.join("\n")}`
          : `✓ You've finished ${finished} quest${finished === 1 ? "" : "s"}. Great job! Press M to see them.`,
      );
    }
    // How far along you are on every island, in map order.
    const rows: string[] = [];
    for (const island of ISLANDS) {
      const row = progress.get(island.name);
      if (!row) continue;
      const bar = "🟩".repeat(row.done) + "⬜".repeat(row.total - row.done);
      rows.push(`   ${row.done === row.total ? "⭐" : "  "} ${island.name}: ${row.done}/${row.total} ${bar}`);
    }
    if (rows.length) lines.push(`🗺 QUESTS DONE ON EACH ISLAND\n${rows.join("\n")}`);
    return lines;
  }

  /** Where someone is, in words: which island, which part of it, and which way to go from here. */
  private whereIs(name: string): string {
    const npc = this.npcs.find((n) => n.name === name);
    if (!npc) return "somewhere on the islands";
    const { x, z } = npc.pos;
    const island = islandAt(x, z);
    const compass = (dx: number, dz: number) => {
      const ns = dz < -0.35 * Math.hypot(dx, dz) ? "north" : dz > 0.35 * Math.hypot(dx, dz) ? "south" : "";
      const ew = dx > 0.35 * Math.hypot(dx, dz) ? "east" : dx < -0.35 * Math.hypot(dx, dz) ? "west" : "";
      return ns + ew;
    };
    let place = island ? island.name : "out by the water";
    if (island) {
      const part = compass(x - island.x, z - island.y);
      const near = Math.hypot((x - island.x) / island.radiusX, (z - island.y) / island.radiusY) < 0.3;
      place = near || !part ? `the middle of ${island.name}` : `the ${part} side of ${island.name}`;
    }
    if (this.area !== "world") return `On ${place}.`;
    const p = this.player.pos;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 12) return `On ${place}. They're right near you!`;
    const way = compass(x - p.x, z - p.z) || "nearby";
    return `On ${place}, about ${Math.round(d)} steps ${way} of you.`;
  }

  /** G (or the bar's notebook slot): open the Bird Journal notebook, or put it away. */
  private toggleNotebook() {
    if (this.inventoryOpen && (this.inventoryPage === "birds" || this.inventoryPage === "notes")) {
      this.closeInventory();
      return;
    }
    this.inventoryOpen = true;
    this.inventoryPage = "birds";
    this.player.clearAttackRequest();
  }

  private updateInventoryScreen(): boolean {
    const input = this.input;
    // G takes items out of an open chest, so it only opens the notebook elsewhere.
    const atOpenChest = this.interior?.chestOpen && distance(this.player.pos.x, this.player.pos.z, this.interior.room.chest.x, this.interior.room.chest.z) < 1.7;
    if (input.justPressed("KeyG") && (this.inventoryOpen || !atOpenChest)) this.toggleNotebook();
    if (input.justPressed("KeyP")) {
      if (this.inventoryOpen) this.closeInventory();
      else {
        this.inventoryOpen = true;
        this.inventoryPage = "equipment";
        this.player.clearAttackRequest();
      }
    }
    if (!this.inventoryOpen) return false;
    if (input.justPressed("Escape") || input.justPressed("KeyB")) {
      this.closeInventory();
      return true;
    }
    const pageIndex = INVENTORY_PAGES.indexOf(this.inventoryPage);
    if (this.inventoryPage === "save" && input.justPressed("Enter")) {
      this.saveStatus = this.player.isDead ? "You can't save while defeated." : this.saveCurrentGame();
      setSaveStatusText(this.saveStatus);
    }
    // Arrow keys flip pages. In the Bird Journal, A (or ←) opens MY NOTES, and D (or →) on MY NOTES goes back.
    if (this.inventoryPage === "birds" && (input.justPressed("KeyA") || input.justPressed("ArrowLeft"))) this.inventoryPage = "notes";
    else if (this.inventoryPage === "notes" && (input.justPressed("KeyD") || input.justPressed("ArrowRight"))) this.inventoryPage = "birds";
    else {
      if (input.justPressed("ArrowLeft")) this.inventoryPage = INVENTORY_PAGES[Math.max(0, pageIndex - 1)];
      if (input.justPressed("ArrowRight")) this.inventoryPage = INVENTORY_PAGES[Math.min(INVENTORY_PAGES.length - 1, pageIndex + 1)];
    }
    this.refreshInventoryModal(true);
    return true;
  }

  private closeInventory() {
    if (!this.inventoryOpen) return;
    this.inventoryOpen = false;
    this.player.clearAttackRequest();
    this.refreshInventoryModal(false);
  }

  /** Everything worth saving except the clock and position, to notice when something changed. */
  private progressFingerprint(): string {
    const { clock: _clock, crops: _crops, ...progress } = getGameProgressSnapshot();
    return JSON.stringify([this.inventory, this.registry.get("coins"), this.selectedItemIndex, this.registry.get("armorEquipped"), this.registry.get("houseStorage"), this.kills, this.player.maxHp, progress]);
  }

  /**
   * Save the game. Automatic saves (auto = true) never overwrite a newer save
   * made in another tab, so an old tab can't wipe out new progress; pressing
   * K or SAVE GAME always saves.
   */
  private saveCurrentGame(auto = false): string {
    setSavedCrops(this.farm.save());
    if (auto && savedAt() > this.knownSaveAt) {
      if (!this.warnedOtherTab) {
        this.warnedOtherTab = true;
        this.toast("This game was saved in another tab. Not autosaving here (press K to save this one).", 5000);
      }
      return this.saveStatus;
    }
    const inside = this.area === "interior" && this.interior;
    const atSea = !inside && (this.player.isSailing || this.player.swimming || this.player.isFlying);
    const x = inside ? this.interior!.door.returnX : atSea ? this.lastSafePos.x : this.player.pos.x;
    const z = inside ? this.interior!.door.returnZ : atSea ? this.lastSafePos.z : this.player.pos.z;
    this.saveStatus = saveGame(this.registry, { x: x * SAVE_SCALE, y: z * SAVE_SCALE, hp: this.player.hp, kills: this.kills });
    this.knownSaveAt = savedAt();
    this.savedFingerprint = this.progressFingerprint();
    this.warnedOtherTab = false;
    return this.saveStatus;
  }

  private retry() {
    this.transition(() => {
      this.player.setSailing(false);
      if (this.area === "interior") {
        this.dungeonEnemies = [];
        this.worldScene.add(this.player.rig.root);
        this.area = "world";
        this.interior = undefined;
        this.minimapWrap.style.visibility = "visible";
      }
      this.player.maxHp = getMaxHp();
      this.player.rest(this.now);
      this.player.rig.body.rotation.z = 0;
      this.player.setPosition(DEFAULT_SPAWN.x, DEFAULT_SPAWN.y);
      this.lastSafePos = { x: DEFAULT_SPAWN.x, z: DEFAULT_SPAWN.y };
      this.kills = 0;
      for (const pickup of this.pickups) this.worldGroup.remove(pickup.mesh);
      this.pickups = [];
      this.spawnEnemies();
      resetTransientHudLines();
    });
  }

  // --- Look and feel ------------------------------------------------------------

  // --- Warp stones -----------------------------------------------------------------

  /** The warp menu is open: pick an island to go to. Returns true while it's open (the game waits). */
  private updateWarpMenu(): boolean {
    const from = this.warpFrom;
    if (!from) return false;
    const input = this.input;
    if (input.justPressed("Escape") || input.justPressed("KeyB") || input.justPressed("KeyE")) {
      this.warpFrom = undefined;
      hideShop();
      return true;
    }
    // The middle village (Greenmeadow's village): land on the path in front of the market.
    const middleVillage = { island: "main" as const, emoji: "🏡", x: HOME_SPAWN.x, y: HOME_SPAWN.y - 1.8, village: true };
    // Every island is always on the list, even the one you're on or right next to (it takes you to its warp stone).
    const destinations: WarpSpot[] = [middleVillage, ...WARP_STONES];
    const hereId = islandAt(this.player.pos.x, this.player.pos.z)?.id;
    // Dragonvale: the far islands out east (Dragon's Rest and friends, and Rainbow Isle).
    const far = new Set(["whale", "frost", "sunstone", "marsh", "dragon", "reef", "lantern", "pebble", "rainbow"]);
    // The Sunset Isles: the far, far, FAR away west islands.
    const sunsetIsles = (id: string) => WEST_SET.has(id);
    const starfallIsles = (id: string) => NORTH_SET.has(id);
    // Tell the player which islands have a dungeon (and a mine) on them.
    const islandNote = (id: string): string => {
      const parts: string[] = [];
      for (const d of DUNGEONS) if (islandAt(d.x, d.y)?.id === id) parts.push(`💀 DUNGEON HERE: ${d.name} ${"★".repeat(d.level)}`);
      for (const m of MINES) if (islandAt(m.x, m.y)?.id === id) parts.push(`⛏ ${m.sign} here`);
      if (parts.length) return parts.join(" · ");
      return id === "starter" ? "The big village on Starter Isle" : id === "sunset" ? "The village of the Sunset Isles" : id === "starfall" ? "The village of the Starfall Isles (Star Forge!)" : starfallIsles(id) ? "Starfall Isles" : sunsetIsles(id) ? "Sunset Isles" : far.has(id) ? "Dragonvale" : "Meadowlands";
    };
    // How many quests you still haven't done on each island (so you know where to go next).
    const questsLeft = (id: string): number =>
      this.npcs.filter((n) => n.questId && islandAt(n.pos.x, n.pos.z)?.id === id && !getSideQuest(n.questId).completed).length +
      (id === "main" && !getElderQuest().completed ? 1 : 0);
    const todoNote = (w: WarpSpot): string => {
      const n = questsLeft(w.village ? "main" : w.island);
      return n ? `📜 ${n} QUEST${n === 1 ? "" : "S"} LEFT · ` : "✅ All quests done · ";
    };
    const folkOf = (w: WarpSpot) => (w.village ? undefined : (ISLAND_SPECIES[w.island] as Exclude<Species, "human"> | undefined));
    const slot = (w: WarpSpot, i: number): ShopSlot => ({
      key: i < 9 ? String(i + 1) : "",
      label: (folkOf(w) ? "✨ " : "") + (questsLeft(w.village ? "main" : w.island) ? "📜 " : "") + (w.village ? "Middle Village" : w.island === "starter" ? "Starter Village" : w.island === "sunset" ? "Sunset Village" : w.island === "starfall" ? "Starfall Village" : w.island === "dragon" ? "Dragon Village" : ISLANDS.find((isl) => isl.id === w.island)!.name),
      emoji: w.emoji,
      price: "Warp! 🌀",
      note: (!w.village && w.island === hereId ? "📍 You're here · " : "") + (folkOf(w) ? `✨ ${FOLK_BADGE[folkOf(w)!].toUpperCase()} LIVE HERE · ` : "") + todoNote(w) + (w.village ? "The village in the middle of Greenmeadow" : islandNote(w.island)),
      disabled: false,
      onPick: () => this.warpTo(w),
    });
    // The Starter Village always comes first.
    const middle = destinations.filter((w) => w.village);
    const villageIds = ["starter", "dragon", "sunset", "starfall", "carnival", "derby", "splash", "play"];
    const starter = destinations.filter((w) => villageIds.includes(w.island)).sort((a, b) => villageIds.indexOf(a.island) - villageIds.indexOf(b.island));
    const near = destinations.filter((w) => !w.village && !far.has(w.island) && !sunsetIsles(w.island) && !starfallIsles(w.island) && !villageIds.includes(w.island));
    const away = destinations.filter((w) => far.has(w.island) && w.island !== "dragon");
    const west = destinations.filter((w) => sunsetIsles(w.island) && w.island !== "sunset");
    const north = destinations.filter((w) => starfallIsles(w.island) && w.island !== "starfall");
    const all: WarpSpot[] = [...middle, ...starter, ...near, ...away, ...west, ...north];
    all.forEach((w, i) => {
      if (i < 9 && input.justPressed(`Digit${i + 1}`)) this.warpTo(w);
    });
    if (!this.warpFrom) return true;
    const here = ISLANDS.find((isl) => isl.id === hereId)?.name;
    // Where to go next: every island that still has quests for you (the Middle Village counts for Greenmeadow).
    const todo = all.filter((w) => questsLeft(w.village ? "main" : w.island) > 0 && !(w.island === "main" && !w.village && middle.length));
    const totalLeft = todo.reduce((t, w) => t + questsLeft(w.village ? "main" : w.island), 0);
    showShop({
      title: "🌀 WARP STONE",
      coins: getCoins(this.registry.get("coins")),
      message: `${here ? `You're on ${here}.` : "You're out by the water."} ${todo.length ? `📜 You have ${totalLeft} quest${totalLeft === 1 ? "" : "s"} left on ${todo.length} island${todo.length === 1 ? "" : "s"}: look for 📜.` : "⭐ You've done every quest in the world!"}`,
      sections: [
        { title: "🏡 MIDDLE VILLAGE", slots: middle.map((w) => slot(w, all.indexOf(w))), color: "#9fe8a0" },
        ...(starter.length ? [{ title: "🏘 VILLAGES", slots: starter.map((w) => slot(w, all.indexOf(w))), color: "#c8a0ff" }] : []),
        { title: "🌿 MEADOWLANDS", slots: near.map((w) => slot(w, all.indexOf(w))), color: "#c8a0ff" },
        { title: "🐉 DRAGONVALE", slots: away.map((w) => slot(w, all.indexOf(w))), color: "#c8a0ff" },
        { title: "🌅 SUNSET ISLES", slots: west.map((w) => slot(w, all.indexOf(w))), color: "#ffb0e0" },
        { title: "⭐ STARFALL ISLES", slots: north.map((w) => slot(w, all.indexOf(w))), color: "#b0c8ff" },
      ],
      // Full-size cards (what's on each island, who lives there) with a scroll bar, instead of tiny tiles.
      compact: false,
      map: this.warpMap(all, folkOf, (w) => questsLeft(w.village ? "main" : w.island) > 0),
      mapLegend: "📍 You · ✖ = buried treasure · 🧝🧔🍄🔥💎🪨☁️🌙🧜🍓 = fantasy folk live there · 📜 = quests left · numbers = press that key to warp",
      footer: "✨ = fantasy folk live there (not people) · 📜 = quests left · Scroll down for more islands · Tap an island (or press its number) to warp there · B or Esc to cancel",
    });
    setHudLineVisible("prompt", false);
    return true;
  }

  /** The warp stone's map: every island, with who lives there and where you are. Drawn once each time the menu opens. */
  private warpMapCache?: { from: string; canvas: HTMLCanvasElement };
  private warpMap(all: WarpSpot[], folkOf: (w: WarpSpot) => Exclude<Species, "human"> | undefined, hasQuests: (w: WarpSpot) => boolean): HTMLCanvasElement {
    const where = `${Math.round(this.player.pos.x)},${Math.round(this.player.pos.z)},${this.area}`;
    if (this.warpMapCache && this.warpMapCache.from === where) return this.warpMapCache.canvas;
    // Fit the map to where the islands are (not all the empty sea around them).
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const isl of ISLANDS) {
      x0 = Math.min(x0, isl.x - isl.radiusX - 6);
      y0 = Math.min(y0, isl.y - isl.radiusY - 6);
      x1 = Math.max(x1, isl.x + isl.radiusX + 6);
      y1 = Math.max(y1, isl.y + isl.radiusY + 6);
    }
    const W = 860;
    const k = W / (x1 - x0);
    const H = Math.round((y1 - y0) * k);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = true;
    // The minimap picture is 2 pixels for every tile.
    g.drawImage(this.minimap, x0 * 2, y0 * 2, (x1 - x0) * 2, (y1 - y0) * 2, 0, 0, W, H);
    const at = (x: number, y: number) => [(x - x0) * k, (y - y0) * k] as const;
    const FOLK_EMOJI: Record<Exclude<Species, "human">, string> = { elf: "🧝", dwarf: "🧔", mushroom: "🍄", ember: "🔥", crystal: "💎", stone: "🪨", sky: "☁️", moon: "🌙", sea: "🧜", gnome: "🍓" };
    g.textAlign = "center";
    g.textBaseline = "middle";
    all.forEach((w, i) => {
      const [px, py] = at(w.x, w.y);
      const folk = folkOf(w);
      if (folk) {
        // A glowing ring and the folk's picture, so you can spot their islands right away.
        g.fillStyle = "rgba(255,224,138,0.35)";
        g.beginPath();
        g.arc(px, py, 19, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#ffe08a";
        g.lineWidth = 2.5;
        g.stroke();
        g.font = "22px system-ui, 'Noto Color Emoji', sans-serif";
        g.fillText(FOLK_EMOJI[folk], px, py + 1);
      } else {
        g.fillStyle = "#fff6d8";
        g.strokeStyle = "#1d2924";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(px, py, 5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      if (hasQuests(w)) {
        g.font = "15px system-ui, 'Noto Color Emoji', sans-serif";
        g.fillText("📜", px + 17, py - 15);
      }
      if (i < 9) {
        // The number key that warps there.
        g.fillStyle = "#1d2924";
        g.beginPath();
        g.arc(px - 17, py - 15, 9, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffe08a";
        g.font = "bold 13px 'Trebuchet MS', sans-serif";
        g.fillText(String(i + 1), px - 17, py - 14);
      }
    });
    // The buried treasure.
    if (this.treasure) {
      const [tx, ty] = at(this.treasure.x, this.treasure.z);
      g.font = "bold 30px 'Trebuchet MS', sans-serif";
      g.lineWidth = 5;
      g.strokeStyle = "#ffffff";
      g.strokeText("✖", tx, ty);
      g.fillStyle = "#e0202a";
      g.fillText("✖", tx, ty);
    }
    // You are here.
    if (this.area === "world") {
      const [px, py] = at(this.player.pos.x, this.player.pos.z);
      g.fillStyle = "rgba(255,80,80,0.35)";
      g.beginPath();
      g.arc(px, py, 14, 0, Math.PI * 2);
      g.fill();
      g.font = "26px system-ui, 'Noto Color Emoji', sans-serif";
      g.fillText("📍", px, py - 10);
    }
    this.warpMapCache = { from: where, canvas: c };
    return c;
  }

  private warpTo(w: WarpSpot) {
    this.warpFrom = undefined;
    hideShop();
    playSpin();
    this.transition(() => {
      // Land just south of that island's warp stone.
      this.player.setSailing(false);
      this.player.setPosition(w.x, w.y + 1.8);
      this.player.elevation = 0;
      this.player.facing = { x: 0, z: 1 };
      this.lastSafePos = { x: w.x, z: w.y + 1.8 };
      this.player.syncModel();
      const name = w.village ? "the Middle Village" : ISLANDS.find((isl) => isl.id === w.island)!.name;
      this.toast(`🌀 Whoosh! Welcome to ${name}.`, 3000);
    }, 350, 200);
  }

  private updateWorldAnimation(dt: number) {
    // Warp stone crystals spin and bob.
    this.warpCrystals ??= (() => {
      const found: THREE.Object3D[] = [];
      this.worldGroup.traverse((o) => {
        if (o.userData.warpCrystal) found.push(o);
      });
      return found;
    })();
    for (const c of this.warpCrystals) {
      c.rotation.y += dt * 1.5;
      c.position.y = 1.25 + Math.sin(this.now / 500) * 0.12;
    }
    const now = this.now;
    const w = this.world;
    w.windmillSails.rotation.z -= dt * 0.9;
    for (const beam of w.beams) beam.rotation.y += dt * 0.8;
    for (const tree of w.trees) {
      if (tree.shakeUntil > now) w.treeField.place(tree.index, Math.sin(now / 25) * 0.08);
      else if (tree.shakeUntil) {
        w.treeField.place(tree.index, 0);
        tree.shakeUntil = 0;
      }
    }
    for (const flame of this.flames) {
      const ph = flame.userData.phase as number;
      flame.scale.set(1 + Math.sin(now / 90 + ph) * 0.1, 1 + Math.sin(now / 70 + ph * 2) * 0.18, 1 + Math.cos(now / 90 + ph) * 0.1);
    }
    w.glints.forEach((g, i) => {
      (g.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.sin(now / 900 + i * 2.1)) * 0.75;
    });
    w.water.position.y = -0.32 + Math.sin(now / 1400) * 0.012;
    for (const animal of w.animals) {
      if (now >= animal.waitUntil && Math.hypot(animal.tx - animal.x, animal.tz - animal.z) < 0.1) {
        animal.tx = animal.bounds.x + Math.random() * animal.bounds.width;
        animal.tz = animal.bounds.y + Math.random() * animal.bounds.height;
        animal.waitUntil = now + randomBetween(1500, 5000);
      }
      const dx = animal.tx - animal.x;
      const dz = animal.tz - animal.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1 && now >= animal.waitUntil - 1200) {
        const step = Math.min(d, animal.speed * dt);
        animal.x += (dx / d) * step;
        animal.z += (dz / d) * step;
        animal.root.rotation.y = Math.atan2(dx, dz);
        animal.root.position.y = Math.abs(Math.sin(now / 90)) * 0.05;
      } else {
        animal.head.rotation.x = Math.max(0, Math.sin(now / 600 + animal.x)) * 0.6;
      }
      animal.root.position.x = animal.x;
      animal.root.position.z = animal.z;
    }
    for (const cloud of this.clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > WORLD_COLS + 20) cloud.position.x = -20;
    }
  }

  private updateLighting() {
    const night = getNightAmount();
    const r = this.renderer;
    if (this.area === "interior") {
      r.toneMappingExposure = 1.1;
      return;
    }
    // Sunrise and sunset: the sky and the light go golden-orange while it gets dark (or light).
    const golden = Math.sin(night * Math.PI) * (1 - this.ambient.rainAmount * 0.8);
    // Rain darkens everything: a heavy grey sky, dim light. A thunderstorm is darker still.
    const rain = this.ambient.rainAmount;
    const gloom = rain * (this.ambient.stormy ? 1 : 0.7);
    const sky = DAY.sky.clone().lerp(NIGHT.sky, night).lerp(SUNSET_SKY, golden * 0.85).lerp(this.ambient.stormy ? STORM_SKY : RAIN_SKY, rain * (1 - night) * 0.9);
    (this.worldScene.background as THREE.Color).copy(sky);
    this.worldScene.fog!.color.copy(sky);
    this.sun.intensity = (DAY.sun + (NIGHT.sun - DAY.sun) * night) * (1 - gloom * 0.7);
    this.sun.color.set(0xffc98a).lerp(new THREE.Color(0x9fb4ff), night).lerp(SUNSET_LIGHT, golden);
    this.hemi.intensity = (DAY.hemi + (NIGHT.hemi - DAY.hemi) * night) * (1 - gloom * 0.35);
    r.toneMappingExposure = (DAY.exposure + (NIGHT.exposure - DAY.exposure) * night) * (1 - gloom * 0.28);
    // A lightning flash lights up the whole world for a moment.
    if (this.lightning > 0.01) {
      this.hemi.intensity += this.lightning * 2.5;
      r.toneMappingExposure += this.lightning * 0.9;
      (this.worldScene.background as THREE.Color).lerp(LIGHTNING_SKY, this.lightning * 0.8);
    }
    this.world.windowMaterial.emissiveIntensity = 0.4 + Math.max(night, gloom * 0.6) * 2.2;
    for (const cloud of this.clouds) cloud.visible = night < 0.6;
    for (const beam of this.world.beams) beam.visible = night > 0.25;

    // Sun follows the player so shadows stay crisp nearby.
    const p = this.player.pos;
    const texel = (SHADOW_SIZE * 2) / this.sun.shadow.mapSize.x;
    const ground = new THREE.Vector3(p.x, 0, p.z);
    const snapped = new THREE.Vector3()
      .addScaledVector(SUN_RIGHT, Math.round(ground.dot(SUN_RIGHT) / texel) * texel)
      .addScaledVector(SUN_UP, Math.round(ground.dot(SUN_UP) / texel) * texel)
      .addScaledVector(SUN_DIR, ground.dot(SUN_DIR));
    this.sun.target.position.copy(snapped);
    this.sun.position.copy(snapped).add(SUN_OFFSET);

    // Hand the closest lamps and fires the real point lights.
    // Lamps come on at night, and on dark rainy days too.
    const lit = night > 0.05 || gloom > 0.4;
    const sources: LightSource[] = lit
      ? this.world.lights
          .map((l) => ({ l, d: (l.x - p.x) ** 2 + (l.z - p.z) ** 2 }))
          .filter(({ d }) => d < 30 * 30)
          .sort((a, b) => a.d - b.d)
          .slice(0, LIGHT_POOL)
          .map(({ l }) => l)
      : [];
    // Bonfires glow in the day too.
    this.lightPool.forEach((light, i) => {
      const s = sources[i];
      if (!s) {
        light.intensity = 0;
        return;
      }
      light.position.set(s.x, s.y, s.z);
      light.color.setHex(s.color);
      light.distance = s.range;
      const flicker = s.flicker ? 0.85 + Math.sin(this.now / 70 + i) * 0.1 + Math.random() * 0.08 : 1;
      light.intensity = s.intensity * Math.max(night, gloom * 0.6) * flicker;
    });
    this.playerLight.position.set(p.x, 2.2, p.z);
    // The Lantern trinket lights up much more around you at night.
    const lantern = upgradeActive("lantern");
    this.playerLight.intensity = night * (lantern ? 12 : 4);
    this.playerLight.distance = lantern ? 14 : 7;
  }

  private cameraOffset() {
    const inside = this.area === "interior";
    const z = this.zoom * (inside ? 0.7 : 1);
    const yaw = this.activeYaw;
    // Indoors the camera stays high (rooms are built to be seen from the front).
    // Outdoors it sits lower and behind you, so you can see far across the island.
    if (inside) return new THREE.Vector3(Math.sin(yaw) * 14 * z, 17 * z, Math.cos(yaw) * 14 * z);
    const [back, up] = Game.VIEW_SPOTS[settings.view].offset;
    // Out at sea the camera pulls back so you can see where you're going.
    const sea = this.player.isSailing ? 1.35 : 1;
    return new THREE.Vector3(Math.sin(yaw) * back * z * sea, up * z * sea, Math.cos(yaw) * back * z * sea);
  }

  /** The camera views (V): how far back and how high the camera sits, and how far ahead it looks. */
  private static readonly VIEW_SPOTS = {
    classic: { offset: [10.5, 7.5], ahead: 3, lift: 1.2 },
    close: { offset: [6, 3.8], ahead: 2.6, lift: 1.3 },
    high: { offset: [3.2, 15], ahead: 0.6, lift: 0.4 },
    wide: { offset: [17, 12.5], ahead: 4, lift: 1 },
  } as const;

  /** Where the camera looks: a little ahead of you outdoors, so more of the world is in view. */
  private lookPoint(): THREE.Vector3 {
    if (this.area === "interior") return this.camTarget;
    const yaw = this.activeYaw;
    const { ahead, lift } = Game.VIEW_SPOTS[settings.view];
    // Sailing: look out the way the boat is going.
    if (this.player.isSailing) {
      const f = this.player.facing;
      this.seaLook.x += (f.x * 4 - this.seaLook.x) * 0.04;
      this.seaLook.z += (f.z * 4 - this.seaLook.z) * 0.04;
      return this.camTarget.clone().add(new THREE.Vector3(this.seaLook.x, lift, this.seaLook.z));
    }
    this.seaLook.x = -Math.sin(yaw) * ahead;
    this.seaLook.z = -Math.cos(yaw) * ahead;
    return this.camTarget.clone().add(new THREE.Vector3(-Math.sin(yaw) * ahead, lift, -Math.cos(yaw) * ahead));
  }

  /**
   * A one-time gift for players whose progress went missing: the horse and every move,
   * every upgrade (not pets or the Diamond Sword), all the extra hearts, the Legendary Blade, Starlight Armor and lots of coins.
   */
  private giveComebackPack() {
    const KEY = "greenmeadow-comeback-pack";
    try {
      if (localStorage.getItem(KEY)) return;
      localStorage.setItem(KEY, String(Date.now()));
    } catch { return; }
    for (const id of ["horse", "windCape", "doubleJump", "jumpSlash"] as const) addPerk(id);
    for (const u of UPGRADES) {
      if (u.id.startsWith("pet") || u.id === "diamondBlade") continue;
      while (upgradeCount(u.id) < u.max) addUpgrade(u.id);
    }
    addBonusMaxHp(5); // 3 Heart Containers and the Heart Locket
    addSuit("starSuit");
    addSuit("dragonSuit");
    wearSuit("starSuit");
    this.registry.set("coins", changeCoins(this.registry.get("coins"), 2000));
    let inv = this.inventory;
    for (let i = 0; i < 30; i++) inv = addInventoryItem(addInventoryItem(inv, "wood"), "rock");
    for (let i = 0; i < 5; i++) inv = addInventoryItem(inv, "food");
    this.inventory = inv;
    this.comebackToast = true;
  }
  private comebackToast = false;

  /**
   * One time only: the comeback pack used to give the Diamond Sword, but the sword you really had
   * was the Legendary Blade. Swap it back.
   */
  private legendSwordFix() {
    const KEY = "greenmeadow-legend-sword-fix";
    try {
      if (localStorage.getItem(KEY) || !localStorage.getItem("greenmeadow-comeback-pack")) return;
      localStorage.setItem(KEY, String(Date.now()));
    } catch { return; }
    const hadDiamond = hasUpgrade("diamondBlade");
    removeUpgrade("diamondBlade");
    if (!hasUpgrade("legendBlade")) addUpgrade("legendBlade");
    this.legendToast = hadDiamond;
  }
  private legendToast = false;

  /** One time only: give back the armor that went missing (everything but Lava, Shadow, Mithril, Frost, Aurora and Starlight, which you didn't have). */
  private armorReturn() {
    const KEY = "greenmeadow-armor-return";
    try {
      if (localStorage.getItem(KEY)) return;
      localStorage.setItem(KEY, String(Date.now()));
    } catch { return; }
    const back: SuitId[] = ["leather", "featherSuit", "chainmail", "goldSuit", "crystalSuit", "dragonSuit", "pirateSuit", "rainbowSuit"];
    let n = 0;
    for (const id of back) if (!ownsSuit(id)) { addSuit(id); n++; }
    this.armorToast = n > 0;
  }
  private armorToast = false;

  /** One time only: hand over the Potion Belt and Gem Sense, which went missing. */
  private beltAndGemGift() {
    const KEY = "greenmeadow-belt-gem-gift";
    try {
      if (localStorage.getItem(KEY)) return;
      localStorage.setItem(KEY, String(Date.now()));
    } catch { return; }
    const missing = (["potionBelt", "gemSense"] as const).filter((id) => !hasUpgrade(id));
    for (const id of missing) addUpgrade(id);
    this.beltToast = missing.length > 0;
  }
  private beltToast = false;

  // --- Bow and Magic Wand ---
  private shootBow() {
    const p = this.player;
    if (this.now - this.shootAt < 420) return;
    this.shootAt = this.now;
    p.swing(this.now);
    const magic = true;
    const start = p.ahead(0.6);
    const superWand = hasUpgrade("magicWand");
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(superWand ? 0.26 : 0.2), new THREE.MeshBasicMaterial({ color: superWand ? 0xffe07a : 0xe0a8ff })));
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(superWand ? 0.42 : 0.32, 8, 6), new THREE.MeshBasicMaterial({ color: superWand ? 0xffb03a : 0xb86aff, transparent: true, opacity: 0.4 })));
    const y = p.elevation + 0.9;
    mesh.position.set(start.x, y, start.z);
    mesh.rotation.y = Math.atan2(p.facing.x, p.facing.z);
    this.activeGroup.add(mesh);
    const base = (1 + 0.1 * (swordLevel() - 1)) * (this.now < this.strengthUntil ? 2 : 1);
    const speed = magic ? 13 : 16;
    this.shots.push({ mesh, pos: { x: start.x, z: start.z }, y, vx: p.facing.x * speed, vz: p.facing.z * speed, until: this.now + 900, dmg: superWand ? base * 3 : base * 1.5, magic });
    playPop(true);
  }

  private get activeGroup(): THREE.Object3D {
    return this.area === "world" ? this.worldGroup : (this.interior?.room.group ?? this.worldGroup);
  }

  private updateShots(dt: number) {
    this.shots = this.shots.filter((s) => {
      // Magic bolts curve toward the closest monster.
      if (s.magic) {
        let best: Enemy | undefined, bd = 7;
        for (const e of this.fightEnemies) {
          if (e.dead || e.asleep) continue;
          const d = distance(s.pos.x, s.pos.z, e.pos.x, e.pos.z);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const sp = Math.hypot(s.vx, s.vz), dx = best.pos.x - s.pos.x, dz = best.pos.z - s.pos.z, d = Math.hypot(dx, dz) || 1;
          const k = Math.min(1, dt * 6);
          s.vx += ((dx / d) * sp - s.vx) * k;
          s.vz += ((dz / d) * sp - s.vz) * k;
        }
        s.mesh.rotation.x += dt * 8;
        s.mesh.rotation.y += dt * 6;
      }
      const blocked = this.activeCollision.move(s.pos, s.vx * dt, s.vz * dt, 0.1);
      s.mesh.position.set(s.pos.x, s.y, s.pos.z);
      if (!s.magic) s.mesh.rotation.y = Math.atan2(s.vx, s.vz);
      let hit = false;
      for (const enemy of this.fightEnemies) {
        if (enemy.dead || enemy.asleep || distance(s.pos.x, s.pos.z, enemy.pos.x, enemy.pos.z) > 0.75) continue;
        this.strike(enemy, s.dmg * this.bossBoost(enemy), s.pos.x - s.vx, s.pos.z - s.vz, "shot");
        hit = true;
        break;
      }
      if (!hit && !blocked && this.now < s.until) return true;
      if (s.magic) this.floatText("✨", s.pos.x, s.y + 0.3, s.pos.z, "#e0a8ff", 400);
      s.mesh.removeFromParent();
      return false;
    });
  }

  // --- Pets ---
  private refreshPets() {
    const want = petsOut();
    // Pets put in your bag go away.
    this.pets = this.pets.filter((pt) => {
      if (want.includes(pt.id as UpgradeId)) return true;
      pt.root.removeFromParent();
      return false;
    });
    for (const id of want) {
      if (this.pets.some((pt) => pt.id === id)) continue;
      const root = this.buildPet(id);
      const p = this.player;
      root.position.set(p.pos.x, 0, p.pos.z);
      this.worldGroup.add(root);
      this.pets.push({ id, root, x: p.pos.x - 1, z: p.pos.z + 1, y: 0, hop: Math.random() * 6, nextBite: 0 });
    }
  }

  private buildPet(id: string): THREE.Group {
    const g = new THREE.Group();
    const add = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => { const m = boxMesh(w, h, d, c, x, y, z); g.add(m); return m; };
    const eyes = (y: number, z: number, gap: number) => { add(0.06, 0.06, 0.03, 0x111111, -gap, y, z); add(0.06, 0.06, 0.03, 0x111111, gap, y, z); };
    if (id === "petPuppy" || id === "petFox") {
      const fur = id === "petFox" ? 0xe8742a : 0xc8955a, light = id === "petFox" ? 0xffffff : 0xf0d8b0;
      add(0.34, 0.26, 0.55, fur, 0, 0.3, 0);
      add(0.3, 0.28, 0.3, fur, 0, 0.5, 0.33);
      add(0.16, 0.12, 0.14, light, 0, 0.44, 0.52);
      add(0.06, 0.05, 0.04, 0x111111, 0, 0.48, 0.6);
      eyes(0.56, 0.48, 0.08);
      for (const x of [-0.11, 0.11]) {
        add(0.08, id === "petFox" ? 0.18 : 0.12, 0.06, id === "petFox" ? fur : 0x8a5a32, x, id === "petFox" ? 0.72 : 0.62, 0.3);
        for (const z of [-0.18, 0.18]) add(0.08, 0.2, 0.08, fur, x, 0.1, z);
      }
      const tail = add(id === "petFox" ? 0.14 : 0.07, id === "petFox" ? 0.14 : 0.07, 0.3, fur, 0, 0.42, -0.36);
      tail.rotation.x = 0.6;
      if (id === "petFox") add(0.12, 0.12, 0.1, 0xffffff, 0, 0.5, -0.5);
    } else if (id === "petKitten") {
      const fur = 0x8a8a92;
      add(0.28, 0.22, 0.42, fur, 0, 0.26, 0);
      add(0.28, 0.26, 0.26, fur, 0, 0.46, 0.25);
      add(0.08, 0.05, 0.03, 0xff9ab0, 0, 0.42, 0.39);
      eyes(0.5, 0.39, 0.07);
      for (const x of [-0.09, 0.09]) {
        add(0.07, 0.1, 0.05, fur, x, 0.62, 0.24).rotation.z = x > 0 ? -0.3 : 0.3;
        for (const z of [-0.14, 0.14]) add(0.07, 0.16, 0.07, fur, x, 0.08, z);
      }
      add(0.05, 0.05, 0.4, fur, 0, 0.45, -0.3).rotation.x = -0.9;
    } else {
      const scale = 0x3aa84a;
      add(0.3, 0.3, 0.5, scale, 0, 0.3, 0);
      add(0.26, 0.24, 0.3, scale, 0, 0.45, 0.35);
      add(0.2, 0.12, 0.14, 0x9ad86a, 0, 0.38, 0.52);
      eyes(0.52, 0.5, 0.07);
      for (const x of [-0.08, 0.08]) add(0.05, 0.14, 0.05, 0xffe0a0, x, 0.63, 0.3);
      for (const s of [-1, 1]) {
        const wing = new THREE.Group();
        wing.name = "wing";
        wing.position.set(s * 0.15, 0.42, 0);
        wing.add(boxMesh(0.45, 0.03, 0.3, 0x5ac85a, s * 0.24, 0, 0));
        wing.userData.side = s;
        g.add(wing);
      }
      add(0.1, 0.1, 0.35, scale, 0, 0.28, -0.38);
    }
    return g;
  }

  private updatePets(dt: number) {
    if (this.pets.length !== petsOut().length) this.refreshPets();
    const p = this.player;
    const outside = this.area === "world";
    // Pets come with you into dungeons to help fight, but wait outside shops and houses.
    const dungeonRoom = this.area === "interior" && this.interior?.dungeonLevel ? this.interior.room : undefined;
    const along = outside || !!dungeonRoom;
    const now = this.now;
    this.pets.forEach((pet, i) => {
      pet.root.visible = along;
      if (!along) return;
      const home = dungeonRoom ? dungeonRoom.group : this.worldGroup;
      if (pet.root.parent !== home) {
        // Just came through a door: appear right beside you.
        home.add(pet.root);
        pet.x = p.pos.x + (i ? 0.8 : -0.8);
        pet.z = p.pos.z + 0.8;
        pet.target = undefined;
      }
      const flyer = pet.id === "petDragon";
      // Chase a nearby monster, or follow along behind you.
      if (pet.target && (pet.target.dead || pet.target.asleep || distance(pet.target.pos.x, pet.target.pos.z, p.pos.x, p.pos.z) > 9)) pet.target = undefined;
      if (!pet.target) {
        for (const e of this.fightEnemies) {
          if (!e.dead && !e.asleep && distance(e.pos.x, e.pos.z, pet.x, pet.z) < 5 && distance(e.pos.x, e.pos.z, p.pos.x, p.pos.z) < 8) { pet.target = e; break; }
        }
      }
      let tx: number, tz: number;
      if (pet.target) {
        tx = pet.target.pos.x;
        tz = pet.target.pos.z;
      } else {
        const a = Math.atan2(p.facing.x, p.facing.z) + Math.PI + (i - (this.pets.length - 1) / 2) * 0.7;
        tx = p.pos.x + Math.sin(a) * 1.6;
        tz = p.pos.z + Math.cos(a) * 1.6;
      }
      const dx = tx - pet.x, dz = tz - pet.z, d = Math.hypot(dx, dz);
      // Too far behind (like after a warp): pop right next to you.
      if (distance(pet.x, pet.z, p.pos.x, p.pos.z) > 25) { pet.x = p.pos.x - 1; pet.z = p.pos.z + 1; }
      const reach = pet.target ? (flyer ? 3.2 : 0.8) : 0.3;
      const fast = pet.id === "petFox" ? 1.5 : 1.25;
      if (d > reach) {
        const sp = Math.min(d * 3, p.speed * p.sprint * fast);
        pet.x += (dx / d) * sp * dt;
        pet.z += (dz / d) * sp * dt;
        pet.hop += dt * 12;
      }
      // Bite (or breathe fire)!
      if (pet.target && d <= reach + 0.3 && now >= pet.nextBite) {
        pet.nextBite = now + (pet.id === "petFox" ? 800 : 1100);
        const dmg = pet.id === "petDragon" ? 2 : pet.id === "petFox" ? 1.5 : 1;
        this.floatText(flyer ? "🔥" : pet.id === "petKitten" ? "💢" : "💥", pet.target.pos.x, 1.6, pet.target.pos.z, "#ffb03a", 500);
        this.strike(pet.target, dmg, pet.x, pet.z, "pet");
        if (pet.target.dead) pet.target = undefined;
      }
      const ground = dungeonRoom ? dungeonRoom.heightAt(pet.x, pet.z, 0) : groundHeightAt(pet.x, pet.z, 0);
      pet.y = flyer ? ground + 1.4 + Math.sin(now / 300 + i) * 0.15 : ground + Math.abs(Math.sin(pet.hop)) * 0.12;
      pet.root.position.set(pet.x, pet.y, pet.z);
      const face = Math.atan2(tx - pet.x, tz - pet.z);
      if (d > 0.05) pet.root.rotation.y = face;
      if (flyer) pet.root.children.forEach((c) => { if (c.name === "wing") c.rotation.z = Math.sin(now / 90) * 0.5 * (c.userData.side as number); });
    });
  }

  /** Camera turn: only with the mouse option on, and only outdoors (rooms are built to be seen from the front). */
  private get activeYaw(): number {
    return settings.camera === "mouse" && this.area === "world" ? this.cameraYaw : 0;
  }

  private snapCamera() {
    const p = this.player.pos;
    this.camTarget.set(p.x, 0.6 + this.player.elevation, p.z);
    this.camOffset.copy(this.cameraOffset());
    this.camera.position.copy(this.camTarget).add(this.camOffset);
    this.camera.lookAt(this.lookPoint());
  }

  private updateCamera(dt: number) {
    const view = this.binoculars;
    if (view) {
      const k = 1 - Math.exp(-dt * 6);
      const lookY = view.target ? view.target.y + 0.2 : 2.6;
      this.camTarget.x += (view.x - this.camTarget.x) * k;
      this.camTarget.z += (view.z - this.camTarget.z) * k;
      this.camTarget.y += (lookY - this.camTarget.y) * k;
      const close = new THREE.Vector3(0, 3.2, 3.8);
      this.camera.position.lerp(this.camTarget.clone().add(close), 1 - Math.exp(-dt * 6));
      this.camera.lookAt(this.camTarget);
      return;
    }
    // With the mouse option on, just moving the mouse turns the camera (no button needed),
    // and resting it near the left or right edge keeps turning.
    let turned = false;
    if (settings.camera === "mouse" && this.area === "world" && !this.busy) {
      if (this.input.lookDX) {
        this.cameraYaw -= this.input.lookDX * 0.006;
        turned = true;
      }
      const mx = this.input.mouseX;
      if (mx >= 0 && (mx < 0.06 || mx > 0.94)) {
        this.cameraYaw += (mx < 0.5 ? 1 : -1) * 1.8 * dt;
        turned = true;
      }
    }
    this.player.cameraYaw = this.activeYaw;
    // Locked onto the player sideways, so uneven frame times can't make the view shake.
    // Only height (stairs, balconies) and zoom ease in.
    const p = this.player.pos;
    this.camTarget.x = p.x;
    this.camTarget.z = p.z;
    this.camTarget.y += (0.6 + this.player.elevation - this.camTarget.y) * (1 - Math.exp(-dt * 10));
    // Turning snaps the offset straight to the new angle; zoom still eases in.
    const wanted = this.cameraOffset();
    if (turned) this.camOffset.copy(wanted);
    else this.camOffset.lerp(wanted, 1 - Math.exp(-dt * 10));
    this.camera.position.copy(this.camTarget).add(this.camOffset);
    this.camera.lookAt(this.lookPoint());
  }

  /** Is there sea under this spot and all around it? */
  private static waterAround(x: number, z: number, r: number): boolean {
    for (const [dx, dz] of Game.AROUND) if (!isWaterTile(Math.floor(x + dx * r), Math.floor(z + dz * r))) return false;
    return true;
  }
  private static readonly AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

  // --- Boss health bar: across the top of the screen when a big monster is near ---

  private bossBar?: { wrap: HTMLDivElement; name: HTMLDivElement; fill: HTMLDivElement; lag: HTMLDivElement };
  private bossMaxHp = new WeakMap<Enemy, number>();
  private bossShown = 0;

  // --- The boat (B): sail between the islands ----------------------------------

  /** Is this a spot of open sea big enough for the boat? */
  private boatFits(x: number, z: number): boolean {
    return !this.seaCollision.hits(x, z, 0.7);
  }

  /** Is this a spot of dry land you can stand on? */
  private landFits(x: number, z: number): boolean {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    const ground = isBridgeTile(tx, tz) || (isIslandTile(tx, tz) && !isWaterTile(tx, tz) && !isPondWater(tx, tz));
    return ground && !this.collision.hits(x, z, 0.45) && groundHeightAt(x, z, 0) < 0.5;
  }

  /** The closest good spot near you, trying the way you face first. */
  private findSpot(fits: (x: number, z: number) => boolean, near: number, far: number): { x: number; z: number } | undefined {
    const p = this.player;
    const face = Math.atan2(p.facing.x, p.facing.z);
    let best: { x: number; z: number } | undefined;
    let bestScore = Infinity;
    for (let r = near; r <= far; r += 0.35) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const x = p.pos.x + Math.sin(a) * r;
        const z = p.pos.z + Math.cos(a) * r;
        if (!fits(x, z)) continue;
        let off = Math.abs(a - face) % (Math.PI * 2);
        if (off > Math.PI) off = Math.PI * 2 - off;
        const score = r + off * 0.8;
        if (score < bestScore) {
          bestScore = score;
          best = { x, z };
        }
      }
    }
    return best;
  }

  private updateBoat() {
    const p = this.player;
    if (p.isSailing && p.isDead) return;
    this.updateKraken();
    if (this.kraken === undefined) this.updateCannonballs();
    this.updateGriffinLanding();
    if (p.isSailing) {
      // White foam behind the boat when it's moving.
      const pace = p.sailPace;
      this.updateSeaTreasure();
      if (pace > 0.2 && this.now >= this.nextWakeAt) {
        this.nextWakeAt = this.now + 70;
        const bx = p.pos.x - p.facing.x * 1.1;
        const bz = p.pos.z - p.facing.z * 1.1;
        this.juice.burst(this.worldScene, bx, -0.2, bz, [0xffffff, 0xd8f0ff], 2, 0.9 + pace, 0.24, 3);
      }
    }
    if (!this.input.justPressed("KeyB") || p.isDead || this.chat) return;
    if (p.isFlying) {
      this.toast("Land your griffin first (E over dry land).", 2000);
      return;
    }
    if (p.isSailing) {
      const land = this.findSpot((x, z) => this.landFits(x, z), 0.9, 2.6);
      if (!land) {
        this.toast("⛵ Sail right up to a beach, then press B to hop out.", 2600);
        return;
      }
      p.setSailing(false);
      p.facing = { x: land.x - p.pos.x, z: land.z - p.pos.z };
      const l = Math.hypot(p.facing.x, p.facing.z) || 1;
      p.facing = { x: p.facing.x / l, z: p.facing.z / l };
      p.setPosition(land.x, land.z);
      this.lastSafePos = { x: land.x, z: land.z };
      p.syncModel();
      this.applyUpgrades();
      playPop();
      const isl = islandAt(land.x, land.z);
      this.toast(isl ? `🏝 Ahoy! You landed on ${isl.name}.` : "🏝 Back on dry land!", 2400);
      return;
    }
    // Swimming: your boat comes to you, right where you are.
    if (p.swimming && this.boatFits(p.pos.x, p.pos.z)) {
      p.swimming = false;
      p.setSailing(true);
      p.syncModel();
      playSpin();
      this.juice.burst(this.worldScene, p.pos.x, -0.2, p.pos.z, [0xffffff, 0xbfe6ff], 18, 3, 0.3, 6);
      this.toast("⛵ You climbed into your boat!", 2000);
      return;
    }
    if (p.elevation > 0.5 || p.isRiding) {
      this.toast(p.isRiding ? "Hop off your horse (R) first, then press B at the beach." : "Go down to the beach to launch your boat.", 2400);
      return;
    }
    const sea = this.findSpot((x, z) => this.boatFits(x, z), 1, 3.2);
    if (!sea) {
      this.toast("⛵ Walk to the edge of the beach, by the sea, and press B to launch your boat.", 3200);
      return;
    }
    p.setPosition(sea.x, sea.z);
    // Point the boat out to sea.
    const dx = sea.x - this.lastSafePos.x;
    const dz = sea.z - this.lastSafePos.z;
    const l = Math.hypot(dx, dz) || 1;
    p.facing = { x: dx / l, z: dz / l };
    p.setSailing(true);
    p.syncModel();
    playSpin();
    this.juice.burst(this.worldScene, sea.x, -0.2, sea.z, [0xffffff, 0xbfe6ff], 18, 3, 0.3, 6);
    this.toast(this.sailTip ? "⛵ Off you go!" : "⛵ Ahoy! Steer with WASD (or the arrow keys). Sail up to a beach and press B to get out. M shows the map.", this.sailTip ? 1500 : 6000);
    this.sailTip = true;
  }

  // --- The Festival: two game booths near the Starter Village. Balloon Pop and Ring Race ---

  private festival?: { x: number; z: number; balloonBooth: { x: number; z: number }; raceBooth: { x: number; z: number } };
  private festGame?:
    | { kind: "balloons"; until: number; score: number; balloons: Array<{ mesh: THREE.Group; x: number; z: number; gold: boolean; born: number }>; nextAt: number }
    | { kind: "race"; until: number; start: number; rings: Array<{ mesh: THREE.Mesh; x: number; z: number }>; next: number };
  private festHud?: HTMLDivElement;

  /** The 30 tent games: name, tent color, and which kind of game it is. Only one is an eating game! */
  private static readonly TENT_NAMES: Array<[string, number, "aim" | "mash" | "pick" | "simon" | "quick"]> = [
    ["🎯 DARTS", 0x3a7ae8, "aim"], ["💪 TUG OF WAR", 0xc84a2a, "mash"], ["🔮 FORTUNE TELLER", 0x7a2a8a, "pick"], ["🎵 MUSIC MEMORY", 0x8a5ad8, "simon"], ["🤠 QUICK DRAW", 0xc8843a, "quick"],
    ["🏹 ARCHERY", 0x5aa84a, "aim"], ["🎈 BALLOON PUMP", 0xff8ae8, "mash"], ["🎲 LUCKY DICE", 0x4a4ad8, "pick"], ["💃 DANCE OFF", 0xff5ab0, "simon"], ["🐸 FROG HOP", 0x5ad85a, "quick"],
    ["🥥 COCONUT SHY", 0x8a6a3a, "aim"], ["🚴 BIKE RACE", 0x3ab8e8, "mash"], ["🎁 MYSTERY BOX", 0xe8c83a, "pick"], ["🥁 DRUMS", 0xa83a5a, "simon"], ["🐟 FISH GRAB", 0x3a9ae8, "quick"],
    ["🎳 BOWLING", 0x2a2a6a, "aim"], ["🍕 PIZZA EATING", 0xe8843a, "mash"], ["🎩 MAGIC SHOW", 0x3a2a5a, "pick"], ["🎹 PIANO", 0x6a6a7a, "simon"], ["🏁 RACE START", 0xe8403a, "quick"],
    ["🏀 HOOPS", 0xe8783a, "aim"], ["🔨 HAMMER SMASH", 0x8a5a32, "mash"], ["🥚 GOLDEN EGG HUNT", 0xf0d050, "pick"], ["🎨 COLOR MATCH", 0xffa83a, "simon"], ["⚡ LIGHTNING TAP", 0xe8d83a, "quick"],
    ["⚽ PENALTY KICK", 0x4ab84a, "aim"], ["🪃 RING TOSS", 0xd88ae8, "aim"], ["🥏 FRISBEE THROW", 0x3ad8a8, "aim"], ["🧠 BRAIN GAME", 0xb05aff, "simon"], ["🐇 BUNNY CATCH", 0xf4b0c8, "quick"],
  ];

  /** The carnival is on its own island: Carnival Isle (warp there with the 🎡 stone). */
  private placeFestival() {
    const isl = ISLANDS.find((i) => i.id === "carnival");
    if (!isl) return;
    const cx = isl.x;
    const cz = isl.y;
    const land = (x: number, z: number) => isIslandTile(Math.floor(x), Math.floor(z)) && !isWaterTile(Math.floor(x), Math.floor(z));
    const roomFor = (x: number, z: number) => {
      for (let dz = -1.5; dz <= 2.5; dz += 1) for (let dx = -1.5; dx <= 1.5; dx += 1) if (!land(x + dx, z + dz) || this.collision.hits(x + dx, z + dz, 0.3)) return false;
      return true;
    };
    // 30 tents in three long rows, plus the 2 game booths: 32 in all.
    let k = 0;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 10; col++) {
        // In the middle of the island, with a wide path down the center (where the bridge comes in).
        const x = col < 5 ? cx - 25.3 + col * 4.6 : cx + 6.9 + (col - 5) * 4.6;
        const z = cz - 18 + row * 7;
        const [label, color, kind] = Game.TENT_NAMES[k++ % Game.TENT_NAMES.length];
        if (!roomFor(x, z)) continue;
        this.buildBooth(x, z, label, color);
        // What game it is, on the front of the counter.
        const what = textSign(Game.TENT_GAME_NAMES[kind], 1.9, 0.3, "#ffe08a", "#2a1a0a");
        what.position.set(x, 0.55, z + 0.79);
        this.worldGroup.add(what);
        this.carnivalTents.push({ x, z: z + 1.6, label, kind });
      }
    }
    // The plaza: Balloon Pop and Ring Race.
    const fx = cx;
    const fz = cz + 9;
    const left = { x: fx - 4, z: fz };
    const right = { x: fx + 4, z: fz };
    this.buildBooth(left.x, left.z, "🎈 BALLOON POP", 0xe8403a);
    this.buildBooth(right.x, right.z, "🏁 RING RACE", 0x3a7ae8);
    // Bunting strung all along the plaza.
    const flags = [0xff4a4a, 0xffd23a, 0x4ab8ff, 0x5ad85a, 0xff8ae8];
    for (let i = 0; i < 17; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 3), mat(flags[i % flags.length]));
      f.rotation.x = Math.PI;
      f.position.set(fx - 4 + i * 0.5, 2.55 - Math.sin((i / 16) * Math.PI) * 0.4, fz + 0.6);
      this.worldGroup.add(f);
    }
    const sign = textSign("🎪 CARNIVAL ISLE 🎪", 4.2, 0.7, "#7a2a8a", "#ffe08a");
    sign.position.set(fx, 3.4, fz + 0.6);
    this.worldGroup.add(sign);
    this.festival = { x: fx, z: fz, balloonBooth: { x: left.x, z: left.z + 1.6 }, raceBooth: { x: right.x, z: right.z + 1.6 } };
    this.placeMiniGames(fx, fz);
    if (isIslandTile(Math.floor(fx - 12), Math.floor(fz + 9)) && !isWaterTile(Math.floor(fx - 12), Math.floor(fz + 9))) {
      this.buildBooth(fx - 12, fz + 9, "🎁 PRIZE COUNTER", 0xe8c83a);
      this.prizeBooth = { x: fx - 12, z: fz + 10.6 };
    }
    this.buildFerrisWheel(cx + 38, cz - 4);
    const derby = ISLANDS.find((i) => i.id === "derby");
    if (derby) this.buildRaceTrack(derby.x, derby.y - 2);
  }

  /** A big Ferris wheel that slowly turns. */
  private ferrisWheel?: THREE.Group;
  private buildFerrisWheel(x: number, z: number) {
    const base = new THREE.Group();
    base.position.set(x, 0, z);
    const steel = mat(0xe8e8f0, { metalness: 0.4, roughness: 0.4 });
    for (const s of [-1, 1]) for (const lean of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.6), steel);
      leg.position.set(lean * 1.5, 3.1, s * 0.7);
      leg.rotation.z = -lean * 0.45;
      base.add(leg);
    }
    const wheel = new THREE.Group();
    wheel.position.y = 6;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.12, 8, 40), steel);
    wheel.add(rim);
    const colors = [0xff4a4a, 0xffd23a, 0x4ab8ff, 0x5ad85a, 0xff8ae8, 0xb05aff, 0xffa83a, 0x3ad8a8];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6), steel);
      spoke.position.set(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0);
      spoke.rotation.z = a - Math.PI / 2;
      wheel.add(spoke);
      const cart = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), mat(colors[i], { emissive: colors[i], emissiveIntensity: 0.25 }));
      cart.position.set(Math.cos(a) * 4.6, Math.sin(a) * 4.6 - 0.5, 0);
      cart.name = "cart";
      wheel.add(cart);
    }
    base.add(wheel);
    this.worldGroup.add(base);
    this.collision.add(x, z, 3.6, 1.8);
    this.ferrisWheel = wheel;
  }

  // --- The Horse Race on Carnival Isle: 2 laps round a track full of hay bales, against the clock ---

  private carnivalTents: Array<{ x: number; z: number; label: string; kind: "aim" | "mash" | "pick" | "simon" | "quick" }> = [];
  private track?: {
    x: number; z: number; a: number; b: number; width: number; stable: { x: number; z: number }; standsZ: number;
    /** Hay fences across part of the track: where they are round the oval (angle), and which side they block. */
    fences: Array<{ th: number; side: number }>;
  };
  private horseRace?: { start: number; go: number; until: number; gate: number; lap: number; lent: boolean; penalty: number; bonkUntil: number };
  private static readonly RACE_GATES = 16;
  private static readonly RACE_LAPS = 2;
  private static readonly RACE_LIMIT = 100_000;
  private static readonly RACE_GOLD = 45_000;
  private static readonly RACE_SILVER = 60_000;
  private static readonly RACE_BEST_KEY = "greenmeadowHorseRaceBest";

  private trackPoint(t: number) {
    const tr = this.track!;
    // Starts at the south of the track and goes round to the west, north, east and back.
    const a = Math.PI / 2 + t;
    return { x: tr.x + Math.cos(a) * tr.a, z: tr.z + Math.sin(a) * tr.b };
  }

  /** Where you are on the track: the angle round the oval, and how far from the middle of the track (+ outside, - inside). */
  private trackPos(px: number, pz: number) {
    const tr = this.track!;
    const th = Math.atan2((pz - tr.z) / tr.b, (px - tr.x) / tr.a);
    const cx = tr.x + Math.cos(th) * tr.a;
    const cz = tr.z + Math.sin(th) * tr.b;
    let nx = Math.cos(th) / tr.a;
    let nz = Math.sin(th) / tr.b;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    return { th, off: (px - cx) * nx + (pz - cz) * nz, nx, nz };
  }

  /** A big oval race track that fills Derby Downs, with white fences, hay fences, stands and a stable. */
  private buildRaceTrack(x: number, z: number) {
    const a = 40;
    const b = 22;
    const width = 7;
    const fences: Array<{ th: number; side: number }> = [];
    this.track = { x, z, a, b, width, stable: { x, z: z + b + width / 2 + 4.5 }, standsZ: z - b - width / 2 - 3, fences };
    // The dirt track: an oval ring.
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, a + width / 2, b + width / 2, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, a - width / 2, b - width / 2, 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    const dirt = new THREE.Mesh(new THREE.ShapeGeometry(shape, 120), new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 1 }));
    dirt.rotation.x = Math.PI / 2;
    dirt.position.set(x, 0.04, z);
    dirt.receiveShadow = true;
    this.worldGroup.add(dirt);
    // White fences on both sides: posts and two rails (instanced, so hundreds cost almost nothing).
    const white = mat(0xf4f0e8);
    const posts: THREE.Matrix4[] = [];
    const rails: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (const r of [-1, 1]) {
      const ra = a + r * (width / 2 + 0.2);
      const rb = b + r * (width / 2 + 0.2);
      const n = r > 0 ? 130 : 90;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const t2 = ((i + 1) / n) * Math.PI * 2;
        // A gap in the outside fence at the south, to ride in and out.
        const gap = (u: number) => r > 0 && Math.abs(u - Math.PI / 2) < 0.07;
        const px = x + Math.cos(t) * ra;
        const pz = z + Math.sin(t) * rb;
        const qx = x + Math.cos(t2) * ra;
        const qz = z + Math.sin(t2) * rb;
        if (!gap(t)) posts.push(new THREE.Matrix4().makeTranslation(px, 0.45, pz));
        if (gap(t) || gap(t2)) continue;
        const len = Math.hypot(qx - px, qz - pz);
        q.setFromAxisAngle(up, Math.atan2(qx - px, qz - pz));
        for (const y of [0.35, 0.7]) rails.push(new THREE.Matrix4().compose(new THREE.Vector3((px + qx) / 2, y, (pz + qz) / 2), q, new THREE.Vector3(1, 1, len)));
      }
    }
    const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), white, posts.length);
    posts.forEach((m, i) => postMesh.setMatrixAt(i, m));
    const railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), white, rails.length);
    rails.forEach((m, i) => railMesh.setMatrixAt(i, m));
    for (const m of [postMesh, railMesh]) {
      m.castShadow = true;
      m.computeBoundingSphere();
      this.worldGroup.add(m);
    }
    // Hay fences: a row of hay bales across part of the track (one side, then the other). Hit one and your horse slows right down!
    const hay = mat(0xd8b44a, { roughness: 1 });
    const stripe = mat(0xa8842a, { roughness: 1 });
    const count = 12;
    for (let i = 0; i < count; i++) {
      const th = Math.PI / 2 + ((i + 0.5) / count) * Math.PI * 2;
      const side = i % 2 ? 1 : -1;
      fences.push({ th, side });
      const cx = x + Math.cos(th) * a;
      const cz = z + Math.sin(th) * b;
      let nx = Math.cos(th) / a;
      let nz = Math.sin(th) / b;
      const l = Math.hypot(nx, nz);
      nx /= l;
      nz /= l;
      // Bales from the edge of the track to just past the middle.
      for (let k = 0; k < 4; k++) {
        const off = side * (width / 2 - 0.4 - k * 0.78);
        const bale = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.55), hay);
        bale.position.set(cx + nx * off, 0.25, cz + nz * off);
        bale.rotation.y = Math.atan2(nx, nz);
        bale.castShadow = true;
        this.worldGroup.add(bale);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.07, 0.57), stripe);
        band.position.set(bale.position.x, 0.28, bale.position.z);
        band.rotation.y = bale.rotation.y;
        this.worldGroup.add(band);
      }
    }
    // The start and finish line: a checkered banner over the south of the track.
    const sp = { x, z: z + b };
    for (const s of [-1, 1]) this.worldGroup.add(boxMesh(0.16, 3.6, 0.16, white, sp.x, 0, sp.z + s * (width / 2 + 0.3)));
    const flag = textSign("🏁 START · FINISH 🏁", width + 0.6, 0.7, "#111111", "#ffffff");
    flag.position.set(sp.x, 3.6, sp.z);
    flag.rotation.y = Math.PI / 2;
    this.worldGroup.add(flag);
    for (let i = 0; i < 14; i++) this.worldGroup.add(boxMesh(0.6, 0.02, 0.5, i % 2 ? 0x111111 : 0xffffff, sp.x, 0.05, sp.z - width / 2 + 0.25 + i * 0.5));
    // The stable, where the race starts.
    this.buildBooth(this.track.stable.x, this.track.stable.z - 1.6, "🐎 HORSE RACE", 0x8a5a32);
    const sign = textSign("🐎 DERBY DOWNS 🐎", 5, 0.8, "#8a5a32", "#ffe08a");
    sign.position.set(x, 3.6, this.track.stable.z - 1.6 + 0.6);
    this.worldGroup.add(sign);
    // Big stands for the crowd on the north side.
    for (let i = 0; i < 4; i++) this.worldGroup.add(boxMesh(24, 0.4 + i * 0.4, 0.9, i % 2 ? 0x9a7a5a : 0x8a6a4a, x, 0, this.track.standsZ - i * 0.9));
    this.collision.add(x, this.track.standsZ - 1.35, 24, 3.6);
  }

  private updateHorseRace(): boolean {
    const tr = this.track;
    if (!tr) return false;
    const p = this.player;
    const now = this.now;
    if (this.ferrisWheel) {
      this.ferrisWheel.rotation.z = now / 9000;
      for (const c of this.ferrisWheel.children) if (c.name === "cart") c.rotation.z = -this.ferrisWheel.rotation.z;
    }
    const race = this.horseRace;
    for (const fan of this.raceFans) fan.cheering = !!race;
    if (!race) {
      p.mud = 1;
      if (this.festGame || this.miniGame || this.tentGame || p.isDead || p.isSailing || p.isFlying || distance(p.pos.x, p.pos.z, tr.stable.x, tr.stable.z) > 1.8) return false;
      const best = Number(localStorage.getItem(Game.RACE_BEST_KEY) ?? "0");
      this.setMessage(`🐎 HORSE RACE: ride 2 laps round the big track! Go round the 🌾 hay fences (they slow you down). Hold Shift to gallop! Finish in under ${Game.RACE_LIMIT / 1000} seconds! Press F to race.${best ? ` (Best: ${(best / 1000).toFixed(1)}s)` : ""}`, 300);
      if (!this.input.justPressed("KeyF")) return true;
      this.input.consume("KeyF");
      // No horse of your own? The stable lends you one.
      const lent = !p.isRiding;
      if (lent) {
        p.setRiding(true);
        this.applyUpgrades();
      }
      const sp = this.trackPoint(0);
      p.setPosition(sp.x, sp.z);
      p.facing = { x: -1, z: 0 };
      p.syncModel();
      this.horseRace = { start: now, go: now + 3000, until: now + 3000 + Game.RACE_LIMIT, gate: 1, lap: 0, lent, penalty: 0, bonkUntil: 0 };
      playQuestComplete();
      return true;
    }
    // The fences keep you on the track: you can't ride off it during the race.
    {
      const at = this.trackPos(p.pos.x, p.pos.z);
      const max = tr.width / 2 - 0.45;
      if (Math.abs(at.off) > max) {
        const push = at.off - Math.sign(at.off) * max;
        p.setPosition(p.pos.x - at.nx * push, p.pos.z - at.nz * push);
      }
    }
    // 3, 2, 1... hold still on the start line.
    if (now < race.go) {
      const sp = this.trackPoint(0);
      p.setPosition(sp.x, sp.z);
      this.festHudText(`🐎 HORSE RACE · ${Math.ceil((race.go - now) / 1000)}...`);
      return true;
    }
    if (now - race.go < 900) this.festHudText("🐎 GO GO GO! 🐎");
    // Through the gates in order, all the way round, twice.
    const g = this.trackPoint((race.gate / Game.RACE_GATES) * Math.PI * 2);
    if (distance(p.pos.x, p.pos.z, g.x, g.z) < tr.width / 2 + 1.2) {
      if (race.gate === Game.RACE_GATES) {
        race.lap++;
        race.gate = 1;
        if (race.lap < Game.RACE_LAPS) {
          playPop(true);
          this.toast("🐎 LAP 1 DONE! One more lap!", 1800, "#ffe08a");
        }
      } else race.gate++;
    }
    // Hay fences: ride into one and your horse slows right down.
    {
      const at = this.trackPos(p.pos.x, p.pos.z);
      const speedHere = Math.hypot(tr.a * Math.sin(at.th), tr.b * Math.cos(at.th));
      const inHay = tr.fences.some((f) => {
        let d = Math.abs(at.th - f.th) % (Math.PI * 2);
        if (d > Math.PI) d = Math.PI * 2 - d;
        return d * speedHere < 0.55 && at.off * f.side > 0.55;
      });
      p.mud = inHay ? 0.3 : 1;
      if (inHay && now >= race.bonkUntil) {
        race.bonkUntil = now + 1500;
        playHit();
        this.juice.shake(0.15);
        this.juice.burst(this.worldScene, p.pos.x, 0.8, p.pos.z, [0xd8b44a, 0xf0d070], 10, 2.5, 0.16, 2);
        this.floatText("🌾 HAY! Slowww...", p.pos.x, 2.6, p.pos.z, "#ffd88a");
      }
    }
    const time = now - race.go + race.penalty;
    const done = race.lap >= Game.RACE_LAPS;
    if (now - race.go >= 900 && !done) this.festHudText(`🐎 HORSE RACE · Lap ${race.lap + 1}/${Game.RACE_LAPS} · ⏱ ${(time / 1000).toFixed(1)}s (limit ${Game.RACE_LIMIT / 1000}s)`);
    const fell = !p.isRiding;
    if (!done && time < Game.RACE_LIMIT && !p.isDead && !fell) return true;
    this.horseRace = undefined;
    p.mud = 1;
    this.festHudText(undefined);
    if (race.lent && p.isRiding) {
      p.setRiding(false);
      this.applyUpgrades();
    }
    if (!done) {
      this.toast(fell ? "🐎 You got off your horse! Race over. Try again at the stable." : "🐎 Out of time! Go round the whole track (follow the white fences) twice. Try again!", 4500);
      return true;
    }
    this.daily("horseRace");
    const best = Number(localStorage.getItem(Game.RACE_BEST_KEY) ?? "0");
    const record = !best || time < best;
    if (record) localStorage.setItem(Game.RACE_BEST_KEY, String(time));
    const medal = time < Game.RACE_GOLD ? "🥇 GOLD" : time < Game.RACE_SILVER ? "🥈 SILVER" : "🥉 BRONZE";
    const tokens = time < Game.RACE_GOLD ? 20 : time < Game.RACE_SILVER ? 10 : 5;
    this.giveTokens(tokens);
    playQuestComplete();
    this.juice.burst(this.worldScene, p.pos.x, 2, p.pos.z, [0xffd23a, 0xff4a4a, 0x4ab8ff, 0x5ad85a], 30, 4, 0.22, 3);
    this.toast(`🐎 FINISHED in ${(time / 1000).toFixed(1)} seconds! ${medal} MEDAL! +${tokens} 🎟️ TICKETS!${record ? " 🏆 NEW RECORD!" : ""}`, 6000, "#ffe08a");
    return true;
  }

  // --- More fun: pet battles, the train, pirates, snowball fights, the haunted house, soccer, the hedge maze,
  // --- the hot air balloon, hide and seek, and the post office. ---

  /** Somewhere open (a rectangle of open ground, nothing in the way) near a spot. */
  private openSpotNear(cx: number, cz: number, hw: number, hd: number, rMin: number, rMax: number, anyLand = false): { x: number; z: number } | undefined {
    const exclusions = getOpenGroundExclusions();
    const ok = (tx: number, tz: number) => anyLand
      ? isIslandTile(tx, tz) && !isWaterTile(tx, tz) && !isPondWater(tx, tz) && !isBridgeTile(tx, tz) && !WARP_STONES.some((w) => Math.abs(w.x - tx) < 3 && Math.abs(w.y - tz) < 3)
      : isOpenGround(tx, tz, exclusions);
    const clear = (x: number, z: number) => {
      for (let tz = Math.floor(z - hd); tz <= Math.floor(z + hd); tz++) for (let tx = Math.floor(x - hw); tx <= Math.floor(x + hw); tx++) if (!ok(tx, tz)) return false;
      for (let dz = -hd; dz <= hd; dz += 1) for (let dx = -hw; dx <= hw; dx += 1) if (this.collision.hits(x + dx, z + dz, 0.45)) return false;
      if (this.taken.some((t) => Math.abs(t.x - x) < t.hw + hw + 1 && Math.abs(t.z - z) < t.hd + hd + 1)) return false;
      return true;
    };
    for (let r = rMin; r <= rMax; r += 2) {
      for (let k = 0; k < 32; k++) {
        const a = (k / 32) * Math.PI * 2 + r * 0.37;
        const x = Math.floor(cx + Math.cos(a) * r) + 0.5;
        const z = Math.floor(cz + Math.sin(a) * r) + 0.5;
        if (!clear(x, z)) continue;
        this.taken.push({ x, z, hw, hd });
        return { x, z };
      }
    }
    return undefined;
  }
  private taken: Array<{ x: number; z: number; hw: number; hd: number }> = [];

  /** A little booth with a sign: the start of a game. */
  private booth(x: number, z: number, label: string, color: number) {
    const y = groundHeightAt(x, z, 0);
    const g = new THREE.Group();
    g.add(Game.placed(boxMesh(2, 0.9, 0.9, 0x9a6438), x, y, z));
    for (const sx of [-0.95, 0.95]) g.add(Game.placed(boxMesh(0.12, 2.3, 0.12, 0x5e3a1e), x + sx, y, z));
    g.add(Game.placed(boxMesh(2.3, 0.4, 1.2, color), x, y + 2.3, z));
    const sign = textSign(label, 3.2, 0.5, "#1a1a2a", "#ffffff");
    sign.position.set(x, y + 3.1, z + 0.62);
    g.add(sign);
    this.worldGroup.add(g);
    this.collision.add(x, z, 2, 0.9);
  }

  private funSpots: Partial<Record<"pets" | "snow" | "haunted" | "soccer" | "maze" | "balloon" | "hide" | "post", { x: number; z: number }>> = {};
  private stations: Array<{ name: string; x: number; z: number }> = [];

  private placeMoreFun() {
    const S = DEFAULT_SPAWN;
    const at = (_key: keyof Game["funSpots"], hw: number, hd: number, rMin: number, rMax: number, build: (x: number, z: number) => void, near = { x: S.x, z: S.y }) => {
      const spot = this.openSpotNear(near.x, near.z, hw, hd, rMin, rMax);
      if (!spot) return;
      build(spot.x, spot.z);
    };
    // 🐾 The Pet Arena, 🎈 the balloon, 🙈 hide and seek and 📮 the post office: around the Starter Village.
    at("pets", 2, 1.5, 12, 70, (x, z) => {
      this.booth(x, z, "🐾 PET ARENA · F", 0xd84a8a);
      this.funSpots.pets = { x, z: z + 1.3 };
    });
    at("post", 2, 1.5, 12, 70, (x, z) => {
      this.booth(x, z, "📮 POST OFFICE · F", 0xe84a3a);
      this.funSpots.post = { x, z: z + 1.3 };
    });
    at("hide", 2, 1.5, 12, 70, (x, z) => {
      this.booth(x, z, "🙈 HIDE AND SEEK · F", 0x5ad85a);
      this.funSpots.hide = { x, z: z + 1.3 };
    });
    at("balloon", 2.5, 2.5, 14, 80, (x, z) => {
      const y = groundHeightAt(x, z, 0);
      const g = this.buildBalloon();
      g.position.set(x, y, z);
      this.worldGroup.add(g);
      this.balloonHome = { x, z, model: g };
      this.collision.add(x, z, 1.6, 1.6);
      const sign = textSign("🎈 BALLOON RIDE · F (15 coins)", 3.4, 0.5, "#5a1a3a", "#ffffff");
      sign.position.set(x, y + 1.9, z + 1.2);
      this.worldGroup.add(sign);
      this.funSpots.balloon = { x, z: z + 1.8 };
    });
    // ⚽ The soccer field, 🌿 the hedge maze, ❄️ the snow fort and 👻 the haunted house need more room.
    // Soccer and the maze have a whole island: Playground Isle.
    const play = ISLANDS.find((i) => i.id === "play");
    if (play) {
      this.buildSoccer(play.x - 20, play.y);
      this.buildMaze(play.x + 25, play.y);
      this.buildPlayground(play.x, play.y);
    }
    at("snow", 7, 7, 20, 120, (x, z) => this.buildSnowFort(x, z));
    at("haunted", 5, 5, 25, 140, (x, z) => this.buildHauntedHouse(x, z));
    // 🚂 Train stations: next to the warp stones of the big villages.
    for (const [id, name] of [["starter", "Starter Village"], ["carnival", "Carnival Isle"], ["splash", "Splash Isle"], ["derby", "Derby Downs"], ["dragon", "Dragon Village"], ["sunset", "Sunset Village"], ["starfall", "Starfall Village"]] as const) {
      const w = WARP_STONES.find((ws) => ws.island === id);
      if (!w) continue;
      const spot = this.openSpotNear(w.x, w.y, 2, 1.5, 5, id === "derby" ? 9 : 30, true);
      if (!spot) continue;
      const y = groundHeightAt(spot.x, spot.z, 0);
      const g = new THREE.Group();
      g.add(Game.placed(boxMesh(4, 0.3, 2, 0x8a8a8a), spot.x, y, spot.z));
      g.add(Game.placed(boxMesh(4.2, 0.25, 2.2, 0xc83a3a), spot.x, y + 2.6, spot.z));
      for (const sx of [-1.9, 1.9]) g.add(Game.placed(boxMesh(0.15, 2.6, 0.15, 0x3a3a3e), spot.x + sx, y, spot.z));
      g.add(Game.placed(boxMesh(1.2, 0.9, 0.5, 0x3a3a3e), spot.x - 1, y + 0.3, spot.z - 0.6));
      const sign = textSign(`🚂 ${name.toUpperCase()} STATION · F`, 3.6, 0.5, "#3a1a1a", "#ffe8b0");
      sign.position.set(spot.x, y + 3.2, spot.z + 1.12);
      g.add(sign);
      this.worldGroup.add(g);
      this.stations.push({ name, x: spot.x, z: spot.z + 1 });
    }
  }

  private funMarks(): Array<{ emoji: string; name: string; x: number; z: number }> {
    const f = this.funSpots;
    const out: Array<{ emoji: string; name: string; x: number; z: number }> = [];
    const add = (emoji: string, name: string, s?: { x: number; z: number }) => s && out.push({ emoji, name, x: s.x, z: s.z });
    add("🐾", "PET ARENA", f.pets);
    add("📮", "POST OFFICE", f.post);
    add("🙈", "HIDE & SEEK", f.hide);
    add("🎈", "BALLOON RIDE", f.balloon);
    add("⚽", "SOCCER", f.soccer);
    add("🌿", "HEDGE MAZE", f.maze);
    add("❄️", "SNOW FORT", f.snow);
    add("👻", "HAUNTED HOUSE", f.haunted);
    for (const st of this.stations) add("🚂", "TRAIN", st);
    const mp = this.morePlay;
    add("🌀", "TWISTY SLIDE", mp.slide?.base);
    add("🚡", "ZIP LINE", mp.zip?.base);
    add("🏃", "TAG", mp.tag);
    add("🍦", "ICE CREAM", mp.iceCream);
    return out;
  }

  private updateMoreFun() {
    this.updateMail();
    this.updateHideSeek();
    this.updateBalloon();
    this.updateSoccer();
    this.updateMaze();
    this.updateSnowball();
    this.updateHaunted();
    this.updatePirates();
    this.updatePlayground();
    const p = this.player;
    if (this.area !== "world" || p.isDead || p.isSailing || p.isFlying || this.balloonRide || this.playRide) return;
    const near = (s?: { x: number; z: number }) => !!s && distance(p.pos.x, p.pos.z, s.x, s.z) < 1.8;
    const f = this.input.justPressed("KeyF");
    // The Pet Arena.
    if (near(this.funSpots.pets)) {
      this.setMessage(`🐾 PET ARENA: your pet battles 3 wild animals in a row! ${Game.PET_PRICE} coins · Press F`, 300);
      if (f) {
        this.input.consume("KeyF");
        this.startPetBattle();
      }
      return;
    }
    // The train.
    const st = this.stations.find((x) => near(x));
    if (st) {
      this.setMessage(`🚂 ${st.name} Station: ride the train to another village! ${Game.TRAIN_PRICE} coins · Press F`, 300);
      if (f) {
        this.input.consume("KeyF");
        this.openTrainMenu(st);
      }
    }
  }

  // 🛝 The playground on Playground Isle: swings, trampolines, a merry-go-round, a seesaw, a sandbox, a climbing dome, and kids!
  private playground?: {
    swings: THREE.Object3D[]; merry?: THREE.Group; seesaw?: THREE.Object3D;
    trampolines: Array<{ x: number; z: number; pad: THREE.Mesh }>; kids: Npc[];
  };

  private buildPlayground(cx: number, cz: number) {
    const land = (x: number, z: number, hw: number, hd: number) => {
      for (let tz = Math.floor(z - hd); tz <= Math.floor(z + hd); tz++) for (let tx = Math.floor(x - hw); tx <= Math.floor(x + hw); tx++) {
        if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isBridgeTile(tx, tz)) return false;
      }
      for (let dz = -hd; dz <= hd; dz++) for (let dx = -hw; dx <= hw; dx++) if (this.collision.hits(x + dx, z + dz, 0.4)) return false;
      return !WARP_STONES.some((w) => distance(w.x, w.y, x, z) < hw + 3);
    };
    /** The first of these spots that has room. */
    const place = (spots: Array<[number, number]>, hw: number, hd: number) => {
      for (const [ox, oz] of spots) if (land(cx + ox, cz + oz, hw, hd)) return { x: cx + ox, z: cz + oz };
      return undefined;
    };
    const g = new THREE.Group();
    const y0 = (x: number, z: number) => groundHeightAt(x, z, 0);
    const pg: NonNullable<Game["playground"]> = { swings: [], trampolines: [], kids: [] };
    const colors = [0xff5a5a, 0xffd23a, 0x5ac8ff, 0x5ad85a, 0xff8ae8];
    // Swings.
    const sw = place([[-24, 18], [-14, 19], [-30, 14], [-8, 20]], 3.5, 1.5);
    if (sw) {
      const y = y0(sw.x, sw.z);
      for (const sx of [-3, 3]) for (const sz of [-0.8, 0.8]) g.add(Game.placed(boxMesh(0.15, 3, 0.15, 0xe84a3a), sw.x + sx, y, sw.z + sz));
      g.add(Game.placed(boxMesh(6.3, 0.15, 0.15, 0xe84a3a), sw.x, y + 3, sw.z));
      for (let i = 0; i < 3; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(sw.x - 2 + i * 2, y + 3, sw.z);
        for (const rx of [-0.3, 0.3]) pivot.add(Game.placed(boxMesh(0.04, 2.3, 0.04, 0x8a8a8a), rx, -2.35, 0));
        pivot.add(Game.placed(boxMesh(0.75, 0.08, 0.4, colors[i]), 0, -2.4, 0));
        g.add(pivot);
        pg.swings.push(pivot);
      }
      this.collision.add(sw.x - 3, sw.z, 0.4, 2);
      this.collision.add(sw.x + 3, sw.z, 0.4, 2);
    }
    // Trampolines: step on and BOING!
    for (const spots of [[[-6, 22], [-18, 24], [10, 22]], [[12, 21], [20, 22], [-26, 22]]] as Array<Array<[number, number]>>) {
      const tr = place(spots, 1.6, 1.6);
      if (!tr) continue;
      const y = y0(tr.x, tr.z);
      const frame = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.5, 16), mat(0x3a7ae8));
      frame.position.set(tr.x, y + 0.25, tr.z);
      g.add(frame);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.06, 16), mat(0x1a1a1a));
      pad.position.set(tr.x, y + 0.52, tr.z);
      g.add(pad);
      pg.trampolines.push({ x: tr.x, z: tr.z, pad });
      this.taken.push({ x: tr.x, z: tr.z, hw: 1.6, hd: 1.6 });
    }
    // The merry-go-round.
    const mg = place([[0, -22], [-8, -22], [8, -23], [0, -18]], 2.5, 2.5);
    if (mg) {
      const y = y0(mg.x, mg.z);
      const merry = new THREE.Group();
      merry.position.set(mg.x, y, mg.z);
      for (let i = 0; i < 6; i++) {
        const slice = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 12, 1, false, (i / 6) * Math.PI * 2, Math.PI / 3), mat(colors[i % colors.length]));
        slice.position.y = 0.35;
        merry.add(slice);
      }
      merry.add(Game.placed(boxMesh(0.15, 1.2, 0.15, 0xe8e8e8), 0, 0.4, 0));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        merry.add(Game.placed(boxMesh(0.08, 0.9, 0.08, 0xe8e8e8), Math.cos(a) * 1.8, 0.45, Math.sin(a) * 1.8));
      }
      g.add(merry);
      pg.merry = merry;
      this.collision.add(mg.x, mg.z, 3.6, 3.6);
    }
    // The seesaw.
    const ss = place([[-20, -20], [-28, -16], [-12, -22], [14, -21]], 3, 1);
    if (ss) {
      const y = y0(ss.x, ss.z);
      g.add(Game.placed(boxMesh(0.5, 0.6, 0.5, 0xffd23a), ss.x, y, ss.z));
      const board = new THREE.Group();
      board.position.set(ss.x, y + 0.6, ss.z);
      board.add(Game.placed(boxMesh(5, 0.12, 0.45, 0xff5a5a), 0, 0, 0));
      for (const bx of [-2.3, 2.3]) board.add(Game.placed(boxMesh(0.08, 0.4, 0.4, 0x3a3a3a), bx, 0.1, 0));
      g.add(board);
      pg.seesaw = board;
      this.collision.add(ss.x, ss.z, 5, 0.5);
    }
    // The sandbox, with a sandcastle.
    const sb = place([[20, -22], [26, -18], [-34, -6], [30, 20]], 2.5, 2.5);
    if (sb) {
      const y = y0(sb.x, sb.z);
      for (const [w, d, ox, oz] of [[5, 0.3, 0, -2.4], [5, 0.3, 0, 2.4], [0.3, 5, -2.4, 0], [0.3, 5, 2.4, 0]] as const) g.add(Game.placed(boxMesh(w, 0.35, d, 0x9a6438), sb.x + ox, y, sb.z + oz));
      g.add(Game.placed(boxMesh(4.5, 0.12, 4.5, 0xf0d898), sb.x, y + 0.05, sb.z));
      g.add(Game.placed(boxMesh(0.9, 0.6, 0.9, 0xe8c878), sb.x + 0.8, y + 0.15, sb.z - 0.5));
      g.add(Game.placed(boxMesh(0.35, 0.4, 0.35, 0xe8c878), sb.x + 0.8, y + 0.75, sb.z - 0.5));
      g.add(Game.placed(boxMesh(0.3, 0.3, 0.3, 0xff5a5a), sb.x - 1, y + 0.15, sb.z + 0.7));
    }
    // A climbing dome.
    const cd = place([[-34, 6], [-36, -4], [34, -10], [-32, 16]], 2.2, 2.2);
    if (cd) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5ad85a, wireframe: true }));
      dome.position.set(cd.x, y0(cd.x, cd.z), cd.z);
      g.add(dome);
      this.collision.add(cd.x, cd.z, 3, 3);
    }
    const sign = textSign("🛝 PLAYGROUND · step on a trampoline!", 3.8, 0.5, "#1a3a5a", "#ffffff");
    const sp = place([[-2, 26], [4, 26], [-10, 26]], 0.5, 0.5);
    if (sp) {
      sign.position.set(sp.x, y0(sp.x, sp.z) + 2, sp.z);
      g.add(sign, Game.placed(boxMesh(0.12, 1.8, 0.12, 0x5e3a1e), sp.x, y0(sp.x, sp.z), sp.z));
    }
    // Even more to play on: only where there's still room (never on top of what's already here).
    const used: Array<[number, number, number, number]> = [
      [cx - 20, cz, 13.5, 8], // the soccer field
      [cx + 0.5, cz + 22, 2, 8], // the way in from the bridge
      [cx + 15, cz + 13.5, 1.5, 2], // the maze's way in
    ];
    for (const [o, hw, hd] of [[sw, 3.5, 1.5], [mg, 2.5, 2.5], [ss, 3, 1], [sb, 2.6, 2.6], [cd, 2.2, 2.2], [sp, 1.9, 0.5]] as const) if (o) used.push([o.x, o.z, hw, hd]);
    for (const tr of pg.trampolines) used.push([tr.x, tr.z, 1.6, 1.6]);
    this.buildMorePlayground(g, (spots, hw, hd) => {
      for (const [ox, oz] of spots) {
        const x = cx + ox;
        const z = cz + oz;
        if (!land(x, z, hw, hd) || used.some(([ux, uz, uw, ud]) => Math.abs(ux - x) < uw + hw + 0.3 && Math.abs(uz - z) < ud + hd + 0.3)) continue;
        used.push([x, z, hw, hd]);
        return { x, z };
      }
      return undefined;
    });
    this.worldGroup.add(g);
    // Kids! Running around, and bouncing on the trampolines.
    const names = ["Timmy", "Lulu", "Bobby", "Zoe", "Pip", "Mia", "Sammy", "Coco", "Jojo", "Kit"];
    const kidLines = [
      ["Wanna play tag? You're IT!", "Hehe, you can't catch me!"],
      ["The trampolines are SO bouncy! Try them!", "I can bounce higher than a house!"],
      ["I'm building the biggest sandcastle ever.", "Don't step on it, okay?"],
      ["The maze is too hard for me...", "Can YOU find the gold chest?"],
      ["Soccer is my favorite! I scored 3 goals once!", "Well, it was 2. Almost 3."],
      ["When I grow up I want to be a hero like you!", "Do you have a sword? Cool!"],
    ];
    const looks: Array<"villagerA" | "villagerB" | "girl"> = ["girl", "villagerA", "villagerB"];
    for (let i = 0; i < 10; i++) {
      const tr = pg.trampolines[i % 4];
      const bouncing = i < 2 && !!tr;
      const a = (i / 10) * Math.PI * 2;
      let x = bouncing ? tr.x + 0.4 : cx + Math.cos(a) * 8;
      let z = bouncing ? tr.z : cz + 22 + Math.sin(a) * 3;
      if (!bouncing && !land(x, z, 0.5, 0.5)) {
        x = cx + (i % 2 ? 1 : -1) * 2;
        z = cz + 21 + (i % 3);
      }
      const npc = new Npc({ x, y: z, look: looks[i % 3], name: names[i], activity: bouncing ? "idle" : "wander", lines: kidLines[i % kidLines.length] }, this.worldGroup, 0, () => {});
      npc.rig.root.scale.setScalar(0.62);
      if (bouncing) npc.cheering = true;
      this.npcs.push(npc);
      pg.kids.push(npc);
    }
    this.playground = pg;
  }

  // 🌀 More on Playground Isle: a twisty slide, a zip line, a bouncy castle, a ball pit, musical hopscotch, tag, and ice cream!
  private morePlay: {
    slide?: { base: { x: number; z: number }; path: THREE.Vector3[] };
    zip?: { base: { x: number; z: number }; path: THREE.Vector3[]; handle: THREE.Object3D };
    castle?: { x: number; z: number; floor: THREE.Object3D };
    balls?: { x: number; z: number; y: number; mesh: THREE.InstancedMesh; spots: Array<{ x: number; z: number; y: number }>; nextPop: number };
    hop?: { x: number; z: number; tiles: THREE.Mesh[]; next: number; on: number };
    tag?: { x: number; z: number };
    iceCream?: { x: number; z: number };
    riders: THREE.Object3D[];
  } = { riders: [] };
  private playRide?: { zip: boolean; path: THREE.Vector3[]; length: number; start: number; dur: number };
  private tagGame?: { until: number; left: Npc[]; total: number };
  private static readonly ICE_CREAM_PRICE = 5;
  private static readonly HOP_NOTES = [262, 294, 330, 349, 392, 440, 494, 523];

  /** Like placed(), but y is where the bottom of the box goes (so it stands on the ground). */
  private static standing(mesh: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh {
    return Game.placed(mesh, x, y + mesh.scale.y / 2, z);
  }

  private buildMorePlayground(g: THREE.Group, place: (spots: Array<[number, number]>, hw: number, hd: number) => { x: number; z: number } | undefined) {
    const mp = this.morePlay;
    const y0 = (x: number, z: number) => groundHeightAt(x, z, 0);
    const colors = [0xff5a5a, 0xffd23a, 0x5ac8ff, 0x5ad85a, 0xff8ae8];
    const label = (text: string, x: number, y: number, z: number, w = 3.4) => {
      const sign = textSign(text, w, 0.5, "#1a3a5a", "#ffffff");
      sign.position.set(x, y, z);
      g.add(sign);
    };
    // The twisty slide: round and round a tall tower.
    const sl = place([[4, -9], [3, -7], [4, 2], [2, 4]], 5, 4.5);
    if (sl) {
      const y = y0(sl.x, sl.z);
      const top = 7;
      g.add(Game.standing(boxMesh(2, top, 2, 0xffd23a), sl.x, y, sl.z));
      g.add(Game.standing(boxMesh(2.8, 0.25, 2.8, 0x3a7ae8), sl.x, y + top, sl.z));
      for (const sx of [-1.2, 1.2]) for (const sz of [-1.2, 1.2]) g.add(Game.standing(boxMesh(0.12, 2, 0.12, 0xffffff), sl.x + sx, y + top, sl.z + sz));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.4, 4), mat(0xe84a3a));
      roof.rotation.y = Math.PI / 4;
      roof.position.set(sl.x, y + top + 2.7, sl.z);
      g.add(roof);
      for (let k = 0; k < top; k++) g.add(Game.standing(boxMesh(1, 0.1, 0.3, 0x9a9a9a), sl.x, y + 0.4 + k, sl.z + 1.1));
      const path: THREE.Vector3[] = [];
      const steps = 36;
      const high = y + top + 0.3;
      const low = y + 0.8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = -Math.PI / 2 + t * Math.PI * 4;
        path.push(new THREE.Vector3(sl.x + Math.cos(a) * 2.5, high + (low - high) * t, sl.z + Math.sin(a) * 2.5));
      }
      for (let i = 1; i <= 4; i++) path.push(new THREE.Vector3(sl.x + i * 1.1, low + (y + 0.2 - low) * (i / 4), sl.z - 2.5));
      g.add(this.buildChute(path, 0xff5ab8));
      this.collision.add(sl.x, sl.z, 6, 6);
      mp.slide = { base: { x: sl.x, z: sl.z + 3.7 }, path };
      label("🌀 TWISTY SLIDE · F", sl.x, y + 1.9, sl.z + 3.15);
    }
    // The zip line: from a high tower, over the grass, down to a post.
    const za = place([[-31, -12], [-29, -13], [-27, -12]], 1.3, 1.6);
    const zb = za && place([[-5, -15], [-7, -14], [-6, -12]], 0.8, 0.8);
    if (za && zb) {
      const ya = y0(za.x, za.z);
      const yb = y0(zb.x, zb.z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(Game.standing(boxMesh(0.2, 5, 0.2, 0x9a6438), za.x + sx, ya, za.z + sz));
      g.add(Game.standing(boxMesh(2.4, 0.2, 2.4, 0xc88a4a), za.x, ya + 4.4, za.z));
      for (let k = 0; k < 5; k++) g.add(Game.standing(boxMesh(0.9, 0.1, 0.2, 0x5e3a1e), za.x, ya + 0.3 + k * 0.9, za.z + 1.1));
      g.add(Game.standing(boxMesh(0.25, 7, 0.25, 0x5e3a1e), za.x, ya, za.z));
      g.add(Game.standing(boxMesh(0.25, 2.6, 0.25, 0x5e3a1e), zb.x, yb, zb.z));
      const from = new THREE.Vector3(za.x, ya + 6.8, za.z);
      const to = new THREE.Vector3(zb.x, yb + 2.4, zb.z);
      const rope = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, from.distanceTo(to)), mat(0x3a3a3a));
      rope.position.copy(from).add(to).multiplyScalar(0.5);
      rope.lookAt(to);
      g.add(rope);
      const handle = new THREE.Group();
      handle.add(Game.standing(boxMesh(0.08, 0.35, 0.08, 0x8a8a8a), 0, -0.35, 0));
      handle.add(Game.standing(boxMesh(0.7, 0.08, 0.08, 0xe84a3a), 0, -0.4, 0));
      handle.position.copy(from);
      g.add(handle);
      this.collision.add(za.x, za.z, 2.4, 2.4);
      this.collision.add(zb.x, zb.z, 0.3, 0.3);
      // Your feet hang below the rope, and you hop off just before the post.
      const path: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) path.push(from.clone().lerp(to, 0.04 + (i / 12) * 0.9));
      mp.zip = { base: { x: za.x, z: za.z + 1.9 }, path, handle };
      label("🚡 ZIP LINE · F", za.x, ya + 2, za.z + 1.25, 3);
    }
    // The bouncy castle: walk in the front and bounce!
    const bc = place([[-15, 20], [-15, 17], [7, 18], [26, 20]], 3, 3);
    if (bc) {
      const y = y0(bc.x, bc.z);
      const floor = Game.standing(boxMesh(5.6, 0.35, 5.6, 0xff8ae8), bc.x, y, bc.z);
      g.add(floor);
      for (const [w, d, ox, oz] of [[5.6, 0.6, 0, -2.6], [0.6, 5.6, -2.6, 0], [0.6, 5.6, 2.6, 0]] as const) {
        g.add(Game.standing(boxMesh(w, 1.6, d, 0x5ac8ff), bc.x + ox, y, bc.z + oz));
        this.collision.add(bc.x + ox, bc.z + oz, w, d);
      }
      for (const sx of [-2.6, 2.6]) for (const sz of [-2.6, 2.6]) {
        g.add(Game.standing(boxMesh(0.9, 2.6, 0.9, 0xffd23a), bc.x + sx, y, bc.z + sz));
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1, 8), mat(0xe84a3a));
        cone.position.set(bc.x + sx, y + 3.1, bc.z + sz);
        g.add(cone);
      }
      mp.castle = { x: bc.x, z: bc.z, floor };
      label("🏰 BOUNCY CASTLE", bc.x, y + 2, bc.z - 2.25, 3.6);
    }
    // The ball pit: wade in and the balls jump.
    const bp = place([[-9.5, -21.5], [-10, -20], [12, -17], [8, 18]], 2.5, 2.5);
    if (bp) {
      const y = y0(bp.x, bp.z);
      for (const [w, d, ox, oz] of [[5, 0.3, 0, -2.35], [5, 0.3, 0, 2.35], [0.3, 5, -2.35, 0], [0.3, 5, 2.35, 0]] as const) g.add(Game.standing(boxMesh(w, 0.5, d, 0x3a7ae8), bp.x + ox, y, bp.z + oz));
      const rng = new Rng("ball-pit");
      const n = 169;
      const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.21, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), n);
      const spots: Array<{ x: number; z: number; y: number }> = [];
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        const spot = { x: bp.x - 2 + (i % 13) * 0.333, z: bp.z - 2 + Math.floor(i / 13) * 0.333, y: y + 0.2 + rng.pick([0, 0.06, 0.12, 0.18]) };
        spots.push(spot);
        mesh.setMatrixAt(i, m4.makeTranslation(spot.x, spot.y, spot.z));
        mesh.setColorAt(i, new THREE.Color(rng.pick(colors)));
      }
      mesh.frustumCulled = false; // the balls sit far from the mesh's own middle
      g.add(mesh);
      mp.balls = { x: bp.x, z: bp.z, y, mesh, spots, nextPop: 0 };
      label("🔴 BALL PIT", bp.x, y + 1.3, bp.z - 2.4, 2.4);
    }
    // Hopscotch: every square plays a note.
    const hs = place([[24, 18.5], [23, 17], [22, 20], [-24, 12]], 5.2, 0.9);
    if (hs) {
      const tiles: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const x = hs.x - 4.55 + i * 1.3;
        const y = y0(x, hs.z);
        const tile = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 1.4), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], emissive: colors[i % colors.length], emissiveIntensity: 0 }));
        tile.position.set(x, y + 0.05, hs.z);
        g.add(tile);
        tiles.push(tile);
        const num = textSign(String(i + 1), 0.7, 0.7, "#ffffff", "#1a1a2a");
        num.rotation.x = -Math.PI / 2;
        num.position.set(x, y + 0.11, hs.z);
        g.add(num);
      }
      mp.hop = { x: hs.x, z: hs.z, tiles, next: 0, on: -1 };
      label("🎵 HOPSCOTCH", hs.x, y0(hs.x, hs.z) + 1.4, hs.z - 1, 3);
    }
    // Tag: a flag to start at.
    const tg = place([[-5, 14], [-6, 16], [-8, 13], [6, 14]], 0.8, 0.8);
    if (tg) {
      const y = y0(tg.x, tg.z);
      g.add(Game.standing(boxMesh(0.12, 2.6, 0.12, 0xffffff), tg.x, y, tg.z));
      g.add(Game.standing(boxMesh(1, 0.6, 0.06, 0xff8a3a), tg.x + 0.55, y + 2, tg.z));
      this.collision.add(tg.x, tg.z, 0.3, 0.3);
      label("🏃 PLAY TAG · F", tg.x, y + 1.4, tg.z + 0.1, 2.6);
      mp.tag = { x: tg.x, z: tg.z + 0.8 };
    }
    // The ice cream cart.
    const ic = place([[6, 17], [7, 15], [5, 13], [28, 14]], 1.5, 1.2);
    if (ic) {
      const y = y0(ic.x, ic.z);
      g.add(Game.standing(boxMesh(2, 1, 1, 0xffc8e0), ic.x, y + 0.25, ic.z));
      g.add(Game.standing(boxMesh(2.1, 0.12, 1.1, 0xffffff), ic.x, y + 1.25, ic.z));
      for (const sx of [-0.7, 0.7]) g.add(Game.standing(boxMesh(0.5, 0.5, 1.15, 0x3a3a3a), ic.x + sx, y, ic.z));
      for (const sx of [-0.9, 0.9]) g.add(Game.standing(boxMesh(0.08, 1.4, 0.08, 0xffffff), ic.x + sx, y + 1.3, ic.z));
      for (let i = 0; i < 5; i++) g.add(Game.standing(boxMesh(0.5, 0.18, 1.5, i % 2 ? 0xffffff : 0xff5a8a), ic.x - 1 + i * 0.5, y + 2.7, ic.z));
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 8), mat(0xd8a050));
      cone.rotation.x = Math.PI;
      cone.position.set(ic.x, y + 3.3, ic.z);
      g.add(cone);
      [0xff8ab8, 0xfff0d0, 0x8a5a3a].forEach((c, i) => {
        const scoop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 - i * 0.05, 1), mat(c));
        scoop.position.set(ic.x, y + 3.85 + i * 0.36, ic.z);
        g.add(scoop);
      });
      this.collision.add(ic.x, ic.z, 2, 1.1);
      label("🍦 ICE CREAM · F", ic.x, y + 2.3, ic.z + 0.8, 3);
      mp.iceCream = { x: ic.x, z: ic.z + 1.3 };
    }
    // Spring riders: a duck, a whale and a frog that rock back and forth.
    const sr = place([[9.5, -20], [10, -18], [28, -16]], 3, 0.9);
    if (sr) {
      [[0xffd23a, 0xff8a3a], [0x3a9ae8, 0xffffff], [0x5ad85a, 0x2f8a2f]].forEach(([body, trim], i) => {
        const x = sr.x - 2 + i * 2;
        const rider = new THREE.Group();
        rider.position.set(x, y0(x, sr.z), sr.z);
        rider.add(Game.standing(boxMesh(0.25, 0.5, 0.25, 0x8a8a8a), 0, 0, 0));
        rider.add(Game.standing(boxMesh(0.6, 0.5, 1.1, body), 0, 0.5, 0));
        rider.add(Game.standing(boxMesh(0.5, 0.5, 0.5, body), 0, 0.95, 0.45));
        rider.add(Game.standing(boxMesh(0.35, 0.15, 0.25, trim), 0, 1.05, 0.8));
        for (const sx of [-0.26, 0.26]) rider.add(Game.standing(boxMesh(0.04, 0.12, 0.12, 0x1a1a1a), sx, 1.2, 0.55));
        g.add(rider);
        mp.riders.push(rider);
        this.collision.add(x, sr.z, 0.7, 1.1);
      });
    }
    // Picnic tables with a little umbrella.
    for (const spots of [[[20, 23.5], [18, 24]], [[-28, 12], [-30, 11]]] as Array<Array<[number, number]>>) {
      const pt = place(spots, 1.6, 1.3);
      if (!pt) continue;
      const y = y0(pt.x, pt.z);
      g.add(Game.standing(boxMesh(2.2, 0.12, 0.9, 0xc88a4a), pt.x, y + 0.75, pt.z));
      g.add(Game.standing(boxMesh(0.3, 0.75, 0.6, 0x9a6438), pt.x, y, pt.z));
      for (const oz of [-0.85, 0.85]) g.add(Game.standing(boxMesh(2.2, 0.4, 0.35, 0x9a6438), pt.x, y, pt.z + oz));
      g.add(Game.standing(boxMesh(0.08, 1.7, 0.08, 0xffffff), pt.x, y + 0.85, pt.z));
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 8), mat(0xff5a5a));
      top.position.set(pt.x, y + 2.7, pt.z);
      g.add(top);
      this.collision.add(pt.x, pt.z, 2.2, 2);
    }
  }

  private startPlayRide(path: THREE.Vector3[], zip: boolean) {
    let length = 0;
    for (let i = 1; i < path.length; i++) length += path[i].distanceTo(path[i - 1]);
    this.playRide = { zip, path, length, start: this.now, dur: Math.max(2200, length * (zip ? 110 : 130)) };
    playWhistle();
  }

  /** Whooshing down the twisty slide or the zip line. */
  private updatePlayRide() {
    const ride = this.playRide;
    if (!ride) return;
    const p = this.player;
    if (p.isDead || this.area !== "world") {
      this.playRide = undefined;
      return;
    }
    const t = Math.min(1, (this.now - ride.start) / ride.dur);
    const want = ride.length * (t * t * 0.4 + t * 0.6);
    let i = 1;
    let acc = 0;
    while (i < ride.path.length - 1 && acc + ride.path[i].distanceTo(ride.path[i - 1]) < want) {
      acc += ride.path[i].distanceTo(ride.path[i - 1]);
      i++;
    }
    const a = ride.path[i - 1];
    const b = ride.path[i];
    const at = a.clone().lerp(b, Math.min(1, (want - acc) / (a.distanceTo(b) || 1)));
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.setPosition(at.x, at.z);
    p.facing = { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
    p.elevation = Math.max(groundHeightAt(at.x, at.z, 0), at.y + (ride.zip ? -2.1 : 0.1));
    p.syncModel();
    if (ride.zip) {
      // Hanging on with both hands.
      p.rig.armL.rotation.x = -2.9;
      p.rig.armR.rotation.x = -2.9;
      this.morePlay.zip?.handle.position.copy(at);
    }
    if (t < 1) return;
    this.playRide = undefined;
    if (ride.zip) this.morePlay.zip?.handle.position.copy(ride.path[0]);
    p.elevation = groundHeightAt(at.x, at.z, 0);
    p.syncModel();
    playPop(true);
    this.juice.burst(this.worldScene, at.x, p.elevation + 0.5, at.z, [0xffd23a, 0xff8ae8, 0x5ac8ff], 20, 3, 0.15, 1.5);
    this.toast(ride.zip ? "🚡 WHEEEE! What a zip line!" : "🌀 WHOOOSH! Round and round and down!", 2500, "#ffe8f8");
  }

  private stopTag(message: string) {
    const game = this.tagGame;
    if (!game) return;
    for (const kid of game.left) kid.follow = undefined;
    this.tagGame = undefined;
    this.invasionText(undefined);
    this.toast(message, 4500, "#ffe0a0");
  }

  private updateTag() {
    const game = this.tagGame;
    if (!game) return;
    const p = this.player;
    const isl = ISLANDS.find((i) => i.id === "play");
    if (!isl || p.isDead || this.area !== "world" || distance(p.pos.x, p.pos.z, isl.x, isl.y) > 60) {
      this.stopTag("🏃 The game of tag is over: you left!");
      return;
    }
    const caught = game.total - game.left.length;
    if (this.now >= game.until) {
      this.stopTag(`🏃 Time's up! You tagged ${caught} of ${game.total} kids. Play again?`);
      return;
    }
    for (const kid of [...game.left]) {
      const dx = kid.pos.x - p.pos.x;
      const dz = kid.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < 1.2 && p.jumpY < 1.5) {
        game.left.splice(game.left.indexOf(kid), 1);
        kid.follow = undefined;
        this.registry.set("coins", changeCoins(this.registry.get("coins"), 5 * this.coinBoost()));
        this.daily("tag");
        playPop(true);
        this.floatText("🏃 TAGGED!", kid.pos.x, 2.2, kid.pos.z, "#ffe08a", 1500);
        continue;
      }
      if (d > 9) {
        kid.follow = undefined;
        continue;
      }
      // Run away, but stay on the grass by the playground (and slip sideways, so nobody gets stuck).
      const side = Math.sin(this.now / 900 + kid.name.length * 2) * 0.7;
      const x = kid.pos.x + ((dx - dz * side) / d) * 5;
      const z = kid.pos.z + ((dz + dx * side) / d) * 5;
      kid.follow = { x: Math.min(isl.x + 28, Math.max(isl.x - 28, x)), z: Math.min(isl.y + 25, Math.max(isl.y + 10, z)), speed: 4.2 };
    }
    if (!game.left.length) {
      const coins = 40 * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      playQuestComplete();
      this.stopTag(`🏃 YOU TAGGED EVERYONE! +${coins} bonus coins! "You're so fast!"`);
      return;
    }
    this.invasionText(`🏃 TAG · ${game.total - game.left.length} / ${game.total} tagged · ⏱ ${Math.ceil((game.until - this.now) / 1000)}s`);
  }

  private updateMorePlayground() {
    this.updatePlayRide();
    this.updateTag();
    if (this.playRide) return;
    const mp = this.morePlay;
    const p = this.player;
    const now = this.now;
    const isl = ISLANDS.find((i) => i.id === "play");
    if (!isl || this.area !== "world" || distance(p.pos.x, p.pos.z, isl.x, isl.y) > 80) return;
    mp.riders.forEach((r, i) => (r.rotation.x = Math.sin(now / 300 + i * 1.3) * 0.16));
    if (p.isDead || p.isSailing || p.isFlying) return;
    // Boing! in the bouncy castle.
    const bc = mp.castle;
    if (bc) {
      const inside = Math.abs(p.pos.x - bc.x) < 2.3 && p.pos.z > bc.z - 2.3 && p.pos.z < bc.z + 2.8;
      bc.floor.scale.y = inside && p.jumpY < 0.4 ? 0.2 : 0.35; // squish!
      if (inside) p.bounce(1.3);
    }
    // Balls hop out of your way.
    const bp = mp.balls;
    if (bp && distance(p.pos.x, p.pos.z, bp.x, bp.z) < 5) {
      const m4 = new THREE.Matrix4();
      bp.spots.forEach((s, i) => {
        const push = Math.max(0, 1 - distance(p.pos.x, p.pos.z, s.x, s.z) / 1.1);
        bp.mesh.setMatrixAt(i, m4.makeTranslation(s.x, s.y + push * (0.3 + Math.abs(Math.sin(now / 130 + i)) * 0.35), s.z));
      });
      bp.mesh.instanceMatrix.needsUpdate = true;
      if (now >= bp.nextPop && Math.abs(p.pos.x - bp.x) < 2.2 && Math.abs(p.pos.z - bp.z) < 2.2) {
        bp.nextPop = now + 450;
        this.juice.burst(this.worldScene, p.pos.x, bp.y + 0.5, p.pos.z, [0xff5a5a, 0xffd23a, 0x5ac8ff, 0x5ad85a, 0xff8ae8], 6, 2.5, 0.2, 1.4);
      }
    }
    this.updateHopscotch();
    if (p.isRiding || this.balloonRide) return;
    const near = (s?: { x: number; z: number }) => !!s && distance(p.pos.x, p.pos.z, s.x, s.z) < 1.6;
    const pressed = () => {
      if (!this.input.justPressed("KeyF")) return false;
      this.input.consume("KeyF");
      return true;
    };
    if (mp.slide && near(mp.slide.base)) {
      this.setMessage("🌀 TWISTY SLIDE: climb up and slide round and round! Press F", 300);
      if (pressed()) this.startPlayRide(mp.slide.path, false);
    } else if (mp.zip && near(mp.zip.base)) {
      this.setMessage("🚡 ZIP LINE: hold on tight and fly! Press F", 300);
      if (pressed()) this.startPlayRide(mp.zip.path, true);
    } else if (near(mp.iceCream)) {
      this.setMessage(`🍦 ICE CREAM: yum, it gives you hearts! ${Game.ICE_CREAM_PRICE} coins · Press F`, 300);
      if (!pressed()) return;
      if (getCoins(this.registry.get("coins")) < Game.ICE_CREAM_PRICE) {
        this.toast(`🍦 You need ${Game.ICE_CREAM_PRICE} coins for an ice cream.`, 2500);
        return;
      }
      this.registry.set("coins", changeCoins(this.registry.get("coins"), -Game.ICE_CREAM_PRICE));
      p.heal(2);
      playHeal();
      const flavors = ["strawberry", "chocolate", "vanilla", "mint", "rainbow", "bubblegum"];
      this.toast(`🍦 Mmm, ${flavors[Math.floor(Math.random() * flavors.length)]} ice cream! Yummy!`, 2500, "#ffd8f0");
    } else if (near(mp.tag) && !this.tagGame && !this.invasion && !this.mazeRun && !this.soccerGame) {
      this.setMessage("🏃 TAG: you're IT! Tag all the kids in 60 seconds! Press F", 300);
      if (!pressed()) return;
      const kids = (this.playground?.kids ?? []).filter((k) => k.activity === "wander");
      this.tagGame = { until: now + 60_000, left: kids, total: kids.length };
      playWhistle();
      this.toast(`🏃 You're IT! Run up to the kids to tag them! There are ${kids.length}.`, 3500, "#ffe08a");
    }
  }

  private updateHopscotch() {
    const hop = this.morePlay.hop;
    if (!hop) return;
    const p = this.player;
    const on = Math.abs(p.pos.z - hop.z) < 0.9 && p.jumpY < 0.3 ? hop.tiles.findIndex((t) => Math.abs(p.pos.x - t.position.x) < 0.6) : -1;
    hop.tiles.forEach((t, i) => ((t.material as THREE.MeshStandardMaterial).emissiveIntensity = i === on ? 0.9 : 0));
    if (on === hop.on) return;
    hop.on = on;
    if (on < 0) return;
    playNote(Game.HOP_NOTES[on]);
    if (on === 0) hop.next = 1;
    else if (on === hop.next) hop.next++;
    else hop.next = 0;
    if (hop.next < hop.tiles.length) return;
    hop.next = 0;
    // All eight in order! Coins once a day.
    const day = getClock().day;
    const paid = Number(localStorage.getItem("greenmeadowHopscotchDay") ?? "-1") === day;
    const coins = 25 * this.coinBoost();
    if (!paid) {
      localStorage.setItem("greenmeadowHopscotchDay", String(day));
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    }
    playQuestComplete();
    this.juice.burst(this.worldScene, p.pos.x, 1, p.pos.z, [0xffd23a, 0xff8ae8, 0x5ac8ff], 25, 4, 0.18, 2);
    this.toast(`🎵 PERFECT HOPSCOTCH! 1 to 8!${paid ? " (Coins again tomorrow.)" : ` +${coins} coins!`}`, 3500, "#ffe8f8");
  }


  private updatePlayground() {
    this.updateMorePlayground();
    const pg = this.playground;
    if (!pg) return;
    const p = this.player;
    const now = this.now;
    if (distance(p.pos.x, p.pos.z, ISLANDS.find((i) => i.id === "play")?.x ?? 0, ISLANDS.find((i) => i.id === "play")?.y ?? 0) > 80) return;
    pg.swings.forEach((s2, i) => (s2.rotation.x = Math.sin(now / 700 + i * 1.7) * 0.6));
    if (pg.merry) pg.merry.rotation.y = now / 1400;
    if (pg.seesaw) pg.seesaw.rotation.z = Math.sin(now / 900) * 0.25;
    for (const tr of pg.trampolines) {
      tr.pad.scale.y = 1;
      if (this.area === "world" && distance(p.pos.x, p.pos.z, tr.x, tr.z) < 1.2) {
        p.bounce(1.9);
        tr.pad.position.y = groundHeightAt(tr.x, tr.z, 0) + 0.45;
      } else tr.pad.position.y = groundHeightAt(tr.x, tr.z, 0) + 0.52;
    }
  }

  // 🐾 Pet battles: a 2D battle screen. Your pet against three wild animals, one after another.
  private static readonly PET_PRICE = 10;
  private petBattle?: {
    el: HTMLDivElement; pet: { name: string; emoji: string; hp: number; max: number; power: number; heals: number };
    foe: { name: string; emoji: string; hp: number; max: number; power: number }; round: number; log: string; busyUntil: number; over?: boolean;
  };
  private static readonly PET_FOES = [
    { name: "Wild Bunny", emoji: "🐰", max: 30, power: 4 },
    { name: "Grumpy Goat", emoji: "🐐", max: 45, power: 6 },
    { name: "Shadow Wolf", emoji: "🐺", max: 65, power: 8 },
  ];

  private startPetBattle() {
    const out = petsOut();
    if (!out.length) {
      this.toast("🐾 You need a pet out to battle! Get a pet at the shop and take it out of your bag.", 4500);
      return;
    }
    if (getCoins(this.registry.get("coins")) < Game.PET_PRICE) {
      this.toast(`🐾 You need ${Game.PET_PRICE} coins to battle.`, 2500);
      return;
    }
    this.registry.set("coins", changeCoins(this.registry.get("coins"), -Game.PET_PRICE));
    const stats: Record<string, { name: string; emoji: string; max: number; power: number }> = {
      petPuppy: { name: "Puppy", emoji: "🐶", max: 60, power: 7 },
      petKitten: { name: "Kitten", emoji: "🐱", max: 55, power: 8 },
      petFox: { name: "Fox", emoji: "🦊", max: 65, power: 9 },
      petDragon: { name: "Dragon", emoji: "🐉", max: 80, power: 11 },
    };
    const best = out.map((id) => stats[id]).filter(Boolean).sort((a, b) => b.max - a.max)[0] ?? stats.petPuppy;
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", inset: "0", zIndex: "100000", background: "linear-gradient(#5ab8e8, #9ae88a 60%, #6ac85a)",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#1a1a1a", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    document.body.appendChild(el);
    const f = Game.PET_FOES[0];
    this.petBattle = { el, pet: { ...best, hp: best.max, heals: 2 }, foe: { ...f, hp: f.max }, round: 0, log: `A ${f.name} wants to battle!`, busyUntil: 0 };
    this.player.clearAttackRequest();
    playQuestComplete();
    this.drawPetBattle();
  }

  private drawPetBattle() {
    const b = this.petBattle;
    if (!b) return;
    const bar = (hp: number, max: number, color: string) => `<div style="width:220px;height:16px;background:#3a3a3a;border-radius:8px;overflow:hidden;border:2px solid #fff"><div style="width:${Math.max(0, (hp / max) * 100)}%;height:100%;background:${color}"></div></div><div style="font-weight:900">${Math.max(0, Math.ceil(hp))} / ${max}</div>`;
    const btn = (id: string, text: string, color: string, off = false) => `<button data-move="${id}" ${off ? "disabled" : ""} style="margin:6px;padding:12px 18px;font-size:18px;font-weight:900;border-radius:12px;border:3px solid #fff;background:${off ? "#888" : color};color:#fff;cursor:pointer">${text}</button>`;
    const busy = this.now < b.busyUntil || b.over;
    b.el.innerHTML = `
      <div style="font-size:26px;font-weight:900;color:#fff;text-shadow:0 2px 0 #000">🐾 PET ARENA · Battle ${b.round + 1} of 3</div>
      <div style="display:flex;gap:80px;margin:20px 0;align-items:flex-end">
        <div style="text-align:center"><div style="font-size:120px">${b.pet.emoji}</div><div style="font-weight:900;font-size:20px">Your ${b.pet.name}</div>${bar(b.pet.hp, b.pet.max, "#4ad84a")}</div>
        <div style="font-size:40px;font-weight:900;color:#fff;text-shadow:0 2px 0 #000">VS</div>
        <div style="text-align:center"><div style="font-size:120px;transform:scaleX(-1)">${b.foe.emoji}</div><div style="font-weight:900;font-size:20px">${b.foe.name}</div>${bar(b.foe.hp, b.foe.max, "#e84a4a")}</div>
      </div>
      <div style="background:rgba(255,255,255,.85);padding:10px 18px;border-radius:12px;font-size:18px;min-width:420px;text-align:center;font-weight:700">${b.log}</div>
      <div style="margin-top:10px">
        ${b.over ? btn("leave", "OK!", "#3a7ae8") : btn("attack", "⚔️ Attack (1)", "#e8743a", busy) + btn("super", "💥 Super (2)", "#b04ae8", busy) + btn("heal", `💖 Heal x${b.pet.heals} (3)`, "#3aa85a", busy || !b.pet.heals) + btn("run", "🏃 Run (Esc)", "#6a6a6a", busy)}
      </div>`;
    b.el.querySelectorAll("button").forEach((x) => x.addEventListener("click", () => this.petMove((x as HTMLButtonElement).dataset.move!)));
  }

  private petMove(move: string) {
    const b = this.petBattle;
    if (!b) return;
    if (move === "leave" || (move === "run" && !b.over)) {
      b.el.remove();
      this.petBattle = undefined;
      if (move === "run") this.toast("🐾 You ran away from the battle.", 2500);
      return;
    }
    if (b.over || this.now < b.busyUntil) return;
    let text = "";
    if (move === "attack") {
      const dmg = Math.round(b.pet.power * (0.8 + Math.random() * 0.5));
      b.foe.hp -= dmg;
      text = `Your ${b.pet.name} attacks! -${dmg}`;
      playHit();
    } else if (move === "super") {
      if (Math.random() < 0.55) {
        const dmg = Math.round(b.pet.power * (1.8 + Math.random() * 0.8));
        b.foe.hp -= dmg;
        text = `💥 SUPER ATTACK! -${dmg}!`;
        playHit();
        this.juice.shake(0.2);
      } else text = "💥 Super attack... MISSED!";
    } else if (move === "heal") {
      if (!b.pet.heals) return;
      b.pet.heals--;
      b.pet.hp = Math.min(b.pet.max, b.pet.hp + 25);
      text = `💖 Your ${b.pet.name} feels better! +25`;
      playHeal();
    } else return;
    if (b.foe.hp <= 0) {
      const coins = 25 * (b.round + 1) * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      b.round++;
      if (b.round >= Game.PET_FOES.length) {
        b.over = true;
        const wins = Number(localStorage.getItem("greenmeadowPetChamp") ?? "0") + 1;
        localStorage.setItem("greenmeadowPetChamp", String(wins));
        this.daily("petBattle");
        playQuestComplete();
        b.log = `🏆 ${text} YOUR ${b.pet.name.toUpperCase()} IS THE CHAMPION! +${coins} coins!`;
      } else {
        const f = Game.PET_FOES[b.round];
        b.foe = { ...f, hp: f.max };
        b.pet.hp = Math.min(b.pet.max, b.pet.hp + 15);
        playPop(true);
        b.log = `${text} You won! +${coins} coins. Next up: ${f.name}!`;
      }
      this.drawPetBattle();
      return;
    }
    // The wild animal hits back.
    b.busyUntil = this.now + 700;
    b.log = text;
    this.drawPetBattle();
    window.setTimeout(() => {
      if (this.petBattle !== b) return;
      const dmg = Math.round(b.foe.power * (0.7 + Math.random() * 0.6));
      b.pet.hp -= dmg;
      b.log = `${text} · The ${b.foe.name} hits back! -${dmg}`;
      if (b.pet.hp <= 0) {
        b.over = true;
        b.log = `😢 Your ${b.pet.name} is too tired to go on. Try again!`;
      }
      b.busyUntil = 0;
      this.drawPetBattle();
    }, 700);
  }

  private updatePetBattle(): boolean {
    const b = this.petBattle;
    if (!b) return false;
    const input = this.input;
    if (input.justPressed("Escape")) this.petMove(b.over ? "leave" : "run");
    else if (input.justPressed("Digit1")) this.petMove(b.over ? "leave" : "attack");
    else if (input.justPressed("Digit2")) this.petMove("super");
    else if (input.justPressed("Digit3")) this.petMove("heal");
    else if (b.over && (input.justPressed("KeyF") || input.justPressed("Enter"))) this.petMove("leave");
    for (const c of ["Escape", "Digit1", "Digit2", "Digit3", "KeyF", "Enter"]) input.consume(c);
    return true;
  }

  // 🚂 The train: pick a station and ride there.
  private static readonly TRAIN_PRICE = 5;
  private trainMenu?: { el: HTMLDivElement; from: { name: string; x: number; z: number }; riding?: { to: { name: string; x: number; z: number }; start: number; canvas: HTMLCanvasElement } };

  private openTrainMenu(from: { name: string; x: number; z: number }) {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", left: "50%", top: "50%", transform: "translate(-50%,-50%)", zIndex: "100000", background: "rgba(60,20,20,.95)", border: "3px solid #ffe8b0",
      borderRadius: "16px", padding: "16px 20px", fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#ffe8b0", textAlign: "center", minWidth: "320px",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    const others = this.stations.filter((s2) => s2 !== from);
    el.innerHTML = `<div style="font-size:22px;font-weight:900;margin-bottom:8px">🚂 WHERE TO? (${Game.TRAIN_PRICE} coins)</div>` +
      others.map((s2, i) => `<button data-i="${i}" style="display:block;width:100%;margin:5px 0;padding:10px;font-size:16px;font-weight:900;border-radius:10px;border:2px solid #ffe8b0;background:#a83a2a;color:#fff;cursor:pointer">${i + 1}. ${s2.name}</button>`).join("") +
      `<div style="margin-top:6px;opacity:.8">Click a station (or press its number) · Esc to cancel</div>`;
    document.body.appendChild(el);
    el.querySelectorAll("button").forEach((x) => x.addEventListener("click", () => this.rideTrain(others[Number((x as HTMLButtonElement).dataset.i)])));
    this.trainMenu = { el, from };
  }

  private rideTrain(to: { name: string; x: number; z: number }) {
    const m = this.trainMenu;
    if (!m || m.riding) return;
    if (getCoins(this.registry.get("coins")) < Game.TRAIN_PRICE) {
      this.toast(`🚂 You need ${Game.TRAIN_PRICE} coins for a ticket.`, 2500);
      return;
    }
    this.registry.set("coins", changeCoins(this.registry.get("coins"), -Game.TRAIN_PRICE));
    m.el.remove();
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", zIndex: "100000" });
    canvas.width = Math.round(window.innerWidth);
    canvas.height = Math.round(window.innerHeight);
    document.body.appendChild(canvas);
    m.riding = { to, start: this.now, canvas };
    playWhistle();
  }

  private updateTrainMenu(): boolean {
    const m = this.trainMenu;
    if (!m) return false;
    const input = this.input;
    if (!m.riding) {
      const others = this.stations.filter((s2) => s2 !== m.from);
      others.forEach((s2, i) => {
        if (input.justPressed(`Digit${i + 1}`)) this.rideTrain(s2);
      });
      if (!m.riding && (input.justPressed("Escape") || input.justPressed("KeyB"))) {
        m.el.remove();
        this.trainMenu = undefined;
      }
      for (const c of ["Escape", "KeyB", "KeyF"]) input.consume(c);
      return true;
    }
    // Chugga chugga choo choo!
    const r = m.riding;
    const t = (this.now - r.start) / 3200;
    const ctx = r.canvas.getContext("2d")!;
    const W = r.canvas.width;
    const H = r.canvas.height;
    ctx.fillStyle = "#8ad0f0";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#5ab84a";
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    for (let i = 0; i < 12; i++) {
      const hx = ((i * 260 - t * 1400) % (W + 300) + W + 300) % (W + 300) - 150;
      ctx.font = `${Math.round(H * 0.12)}px sans-serif`;
      ctx.fillText(i % 3 ? "🌳" : "🏠", hx, H * 0.6);
    }
    ctx.fillStyle = "#6a4a2a";
    ctx.fillRect(0, H * 0.7, W, H * 0.03);
    // The train chugs forward across the screen (the emoji faces left, so it's flipped to face the way it goes).
    ctx.font = `${Math.round(H * 0.16)}px sans-serif`;
    const trainW = ctx.measureText("🚂🚃🚃🚃").width;
    const tx = -trainW + t * (W + trainW * 1.2);
    ctx.save();
    ctx.translate(tx + trainW, 0);
    ctx.scale(-1, 1);
    ctx.fillText("🚂🚃🚃🚃", 0, H * 0.72 + Math.sin(this.now / 60) * 3);
    ctx.restore();
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = `rgba(240,240,240,${0.7 - k * 0.15})`;
      ctx.beginPath();
      ctx.arc(tx + trainW - H * 0.03 - k * H * 0.05, H * 0.5 - k * H * 0.04 + Math.sin(this.now / 200 + k) * 5, H * (0.025 + k * 0.012), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(H * 0.05)}px 'Trebuchet MS', sans-serif`;
    ctx.fillText(`Next stop: ${r.to.name}!`, W * 0.3, H * 0.25);
    for (const c of ["Escape", "KeyB", "KeyF"]) input.consume(c);
    if (t < 1) return true;
    r.canvas.remove();
    this.trainMenu = undefined;
    const p = this.player;
    p.setPosition(r.to.x, r.to.z + 0.8);
    p.elevation = this.heightAt(r.to.x, r.to.z + 0.8, 0);
    this.lastSafePos = { x: p.pos.x, z: p.pos.z };
    p.syncModel();
    if (this.follower) this.follower.pos.x = p.pos.x, this.follower.pos.z = p.pos.z + 1;
    this.daily("train");
    this.toast(`🚂 Welcome to ${r.to.name}!`, 2500, "#ffe8b0");
    return true;
  }

  // 🏴‍☠️ Pirates: now and then, out at sea, a pirate ship comes after your boat. Fire your cannon (Space)!
  private pirate?: { g: THREE.Group; x: number; z: number; hp: number; nextShot: number; heading: number; balls: Array<{ x: number; z: number; at: number; from: number; fx: number; fz: number; ring: THREE.Mesh; ball: THREE.Mesh }> };
  private nextPirateAt = 4 * 60_000;

  private buildPirateShip(): THREE.Group {
    const g = new THREE.Group();
    g.add(Game.placed(boxMesh(2.4, 1, 5.5, 0x4a2a1a), 0, -0.8, 0));
    g.add(Game.placed(boxMesh(2.6, 0.3, 5.8, 0x2a1a0a), 0, 0.15, 0));
    g.add(Game.placed(boxMesh(2, 0.8, 1.4, 0x5a3a22), 0, 0.4, -2));
    g.add(Game.placed(boxMesh(0.2, 5, 0.2, 0x3a2414), 0, 0.3, 0.4));
    g.add(Game.placed(boxMesh(2.6, 2.2, 0.08, 0x1a1a1a), 0, 2.4, 0.5));
    const flag = textSign("☠️", 0.8, 0.6, "#000000", "#ffffff");
    flag.position.set(0.5, 5.2, 0.4);
    g.add(flag);
    for (const sx of [-1.25, 1.25]) for (const zz of [-1, 0.6, 2]) g.add(Game.placed(boxMesh(0.5, 0.25, 0.25, 0x1a1a1a), sx, -0.2, zz));
    return g;
  }

  private pirateHit() {
    const pir = this.pirate;
    if (!pir || pir.hp <= 0) return;
    pir.hp--;
    this.juice.burst(this.worldScene, pir.x, 1.5, pir.z, [0xffc040, 0xff5a3a, 0x4a2a1a], 18, 4, 0.3, 2);
    this.floatText(`-1 ☠️ ${pir.hp} left`, pir.x, 4, pir.z, "#ffb0b0");
    playHit();
    if (pir.hp > 0) return;
    const coins = 220 * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.inventory = { ...this.inventory, emerald: this.inventory.emerald + 2 };
    localStorage.setItem("greenmeadowPirates", String(Number(localStorage.getItem("greenmeadowPirates") ?? "0") + 1));
    this.daily("pirates");
    playQuestComplete();
    this.toast(`🏴‍☠️ YOU SANK THE PIRATE SHIP! Their treasure is yours: +${coins} coins and 2 💚 emeralds!`, 6000, "#ffe08a");
  }

  private updatePirates() {
    const p = this.player;
    const now = this.now;
    const pir = this.pirate;
    if (!pir) {
      if (!p.isSailing || this.area !== "world" || now < this.nextPirateAt || this.kraken || this.boatRace) return;
      this.nextPirateAt = now + 30_000;
      if (islandAt(p.pos.x, p.pos.z)) return;
      const a = Math.random() * Math.PI * 2;
      const x = p.pos.x + Math.cos(a) * 34;
      const z = p.pos.z + Math.sin(a) * 34;
      if (!isWaterTile(Math.floor(x), Math.floor(z))) return;
      const g = this.buildPirateShip();
      this.worldGroup.add(g);
      this.pirate = { g, x, z, hp: 6, nextShot: now + 4000, heading: 0, balls: [] };
      this.nextPirateAt = now + (5 + Math.random() * 4) * 60_000;
      this.toast("🏴‍☠️ PIRATES! A pirate ship is coming for your boat! Point at it and fire your CANNON with SPACE!", 6000, "#ffd0a0");
      return;
    }
    const dt = 1 / 60;
    const d = distance(pir.x, pir.z, p.pos.x, p.pos.z);
    // Sail toward you (but stay a little way off), and sink when beaten.
    if (pir.hp > 0) {
      const want = Math.atan2(p.pos.x - pir.x, p.pos.z - pir.z);
      pir.heading = want;
      if (d > 12) {
        const nx = pir.x + Math.sin(want) * 6.5 * dt;
        const nz = pir.z + Math.cos(want) * 6.5 * dt;
        if (isWaterTile(Math.floor(nx), Math.floor(nz))) {
          pir.x = nx;
          pir.z = nz;
        }
      }
      // Cannonballs: a red circle shows where they'll land. Sail out of it!
      if (now >= pir.nextShot && d < 30 && p.isSailing) {
        pir.nextShot = now + 2600;
        const lead = 1.1;
        const tx = p.pos.x + (Math.random() - 0.5) * 3 + p.facing.x * p.sailPace * p.sailSpeed * lead * 0.6;
        const tz = p.pos.z + (Math.random() - 0.5) * 3 + p.facing.z * p.sailPace * p.sailSpeed * lead * 0.6;
        this.lavaRingGeo ??= new THREE.RingGeometry(0.75, 1.15, 20);
        const ring = new THREE.Mesh(this.lavaRingGeo, new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        ring.scale.setScalar(1.6);
        ring.position.set(tx, -0.3, tz);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0x1a1a1a));
        this.worldGroup.add(ring, ball);
        pir.balls.push({ x: tx, z: tz, at: now + 1600, from: now, fx: pir.x, fz: pir.z, ring, ball });
        this.juice.burst(this.worldScene, pir.x, 0.8, pir.z, [0xffc040, 0x8a8a8a], 10, 3, 0.2, 1);
      }
    } else {
      pir.g.position.y -= dt * 0.8;
      pir.g.rotation.z += dt * 0.3;
    }
    pir.balls = pir.balls.filter((b) => {
      const t = Math.min(1, (now - b.from) / (b.at - b.from));
      b.ball.position.set(b.fx + (b.x - b.fx) * t, 1 + Math.sin(t * Math.PI) * 6, b.fz + (b.z - b.fz) * t);
      if (now < b.at) return true;
      this.worldGroup.remove(b.ring, b.ball);
      (b.ring.material as THREE.Material).dispose();
      this.juice.burst(this.worldScene, b.x, 0, b.z, [0xffffff, 0xcfeeff], 14, 3.5, 0.26, 3);
      if (distance(p.pos.x, p.pos.z, b.x, b.z) < 1.9) {
        this.hurtPlayer(1, b.x, b.z);
        this.floatText("💥 BOOM!", p.pos.x, 2.6, p.pos.z, "#ffb0b0");
      }
      return false;
    });
    if (pir.hp > 0) {
      pir.g.position.set(pir.x, Math.sin(now / 500) * 0.1, pir.z);
      pir.g.rotation.y = pir.heading;
      if (p.isSailing) this.invasionText(`🏴‍☠️ PIRATE SHIP · ☠️ ${pir.hp} hits left · SPACE = fire cannon`);
    }
    const gone = pir.hp <= 0 ? pir.g.position.y < -4 : d > 70 || !p.isSailing && d > 40;
    if (gone) {
      for (const b of pir.balls) this.worldGroup.remove(b.ring, b.ball);
      this.worldGroup.remove(pir.g);
      if (pir.hp > 0) this.toast("🏴‍☠️ You got away from the pirates!", 3000);
      this.pirate = undefined;
    }
  }

  // 🎈 The hot air balloon: a ride high over the islands, and back.
  private balloonHome?: { x: number; z: number; model: THREE.Group };
  private balloonRide?: {
    start: number; path: THREE.Vector3[]; dur: number;
    /** Getting off early (Esc): floating down from here to there. */
    landing?: { from: THREE.Vector3; to: THREE.Vector3; off: { x: number; z: number }; start: number; dur: number };
  };
  /** The empty balloon floating away after you got off early. */
  private balloonLeaving?: { model: THREE.Group; start: number; y: number };

  /** The closest dry, open spot under the balloon (and a spot next to it to step off), or undefined: only water down there. */
  private balloonLandingSpot(x: number, z: number): { x: number; z: number; off: { x: number; z: number } } | undefined {
    const dry = (ax: number, az: number, radius: number) => {
      for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tx = Math.floor(ax + ox * radius);
        const tz = Math.floor(az + oz * radius);
        if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || isBridgeTile(tx, tz)) return false;
      }
      return !this.collision.hits(ax, az, radius, true);
    };
    // Over the water? Then no landing, even if there's a beach close by.
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz)) return undefined;
    for (let d = 0; d <= 14; d++) {
      const n = d ? 16 : 1;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const ax = x + Math.cos(a) * d;
        const az = z + Math.sin(a) * d;
        if (!dry(ax, az, 1.1)) continue;
        const off = [[0, 1.7], [1.7, 0], [-1.7, 0], [0, -1.7]].map(([ox, oz]) => ({ x: ax + ox, z: az + oz })).find((o) => dry(o.x, o.z, 0.4));
        if (off) return { x: ax, z: az, off };
      }
    }
    return undefined;
  }

  /** Floating down after Esc, then stepping off onto the grass. */
  private updateBalloonLanding(land: NonNullable<NonNullable<Game["balloonRide"]>["landing"]>) {
    const p = this.player;
    const t = Math.min(1, (this.now - land.start) / land.dur);
    const k = t * t * (3 - 2 * t);
    const at = land.from.clone().lerp(land.to, k);
    p.setPosition(at.x, at.z);
    p.elevation = at.y;
    p.syncModel();
    // A gentle sway on the way down.
    const model = this.balloonOnRide;
    model?.position.set(at.x, at.y - 0.85, at.z);
    if (model) model.rotation.z = Math.sin(this.now / 500) * 0.05 * (1 - t);
    if (t < 1) {
      this.invasionText("🎈 Coming in to land...");
      return;
    }
    // Touchdown! Step off, and the balloon floats away home.
    this.balloonRide = undefined;
    this.balloonOnRide = undefined;
    this.invasionText(undefined);
    const y = at.y - 0.85;
    if (model) this.balloonLeaving = { model, start: this.now + 1200, y };
    p.setPosition(land.off.x, land.off.z);
    p.elevation = this.heightAt(land.off.x, land.off.z, 0);
    p.syncModel();
    this.juice.burst(this.worldScene, at.x, p.elevation + 0.2, at.z, [0xe8d8a8, 0xffffff], 16, 2.5, 0.15, 0.8);
    playPop(true);
    this.daily("balloon");
    const isl = islandAt(land.off.x, land.off.z);
    this.toast(`🎈 Touchdown! You landed${isl ? ` on ${isl.name}` : ""}.`, 3500, "#ffd8f0");
  }

  private updateBalloonLeaving() {
    const b = this.balloonLeaving;
    if (!b) return;
    const t = Math.max(0, (this.now - b.start) / 7000);
    b.model.position.y = b.y + t * t * 40;
    if (t < 1) return;
    this.worldGroup.remove(b.model);
    this.balloonLeaving = undefined;
    if (this.balloonHome && !this.balloonRide) this.balloonHome.model.visible = true;
  }
  private balloonOnRide?: THREE.Group;

  private buildBalloon(): THREE.Group {
    const g = new THREE.Group();
    g.add(Game.placed(boxMesh(1.4, 0.9, 1.4, 0x9a6438), 0, 0, 0));
    for (const [sx, sz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) g.add(Game.placed(boxMesh(0.05, 2, 0.05, 0x5e3a1e), sx, 0.9, sz));
    const stripes = [0xff4a4a, 0xffd23a, 0x4ab8ff, 0x5ad85a, 0xff8ae8, 0xffa83a];
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10, (i / 6) * Math.PI * 2, Math.PI / 3), mat(stripes[i], { roughness: 0.6 }));
      seg.position.y = 4.6;
      seg.scale.y = 1.2;
      g.add(seg);
    }
    return g;
  }

  private updateBalloon() {
    const home = this.balloonHome;
    if (!home) return;
    const p = this.player;
    const now = this.now;
    this.updateBalloonLeaving();
    const ride = this.balloonRide;
    if (ride?.landing) {
      this.updateBalloonLanding(ride.landing);
      return;
    }
    if (ride) {
      const t = Math.min(1, (now - ride.start) / ride.dur);
      const f = t * (ride.path.length - 1);
      const i = Math.min(ride.path.length - 2, Math.floor(f));
      const k = f - i;
      const a = ride.path[i];
      const b = ride.path[i + 1];
      const s2 = k * k * (3 - 2 * k);
      const x = a.x + (b.x - a.x) * s2;
      const z = a.z + (b.z - a.z) * s2;
      p.setPosition(x, z);
      p.elevation = a.y + (b.y - a.y) * s2;
      p.syncModel();
      this.balloonOnRide?.position.set(x, p.elevation - 0.85, z);
      if (t < 1) {
        const isl = islandAt(x, z);
        this.invasionText(`🎈 BALLOON RIDE · ${isl ? `Flying over ${isl.name}! · Press Esc to land` : "Over the sea... (you can't land on water)"}`);
        if (this.input.justPressed("Escape")) {
          this.input.consume("Escape");
          const spot = this.balloonLandingSpot(x, z);
          if (spot) {
            const from = new THREE.Vector3(x, p.elevation, z);
            const to = new THREE.Vector3(spot.x, groundHeightAt(spot.x, spot.z, 0) + 1.3, spot.z);
            ride.landing = { from, to, off: spot.off, start: now, dur: Math.max(1500, from.distanceTo(to) * 220) };
            playWhistle();
          } else this.toast("🌊 You can't land on water! Wait until you're over an island.", 2500, "#bfefff");
        }
        return;
      }
      this.balloonRide = undefined;
      if (this.balloonOnRide) this.worldGroup.remove(this.balloonOnRide);
      this.balloonOnRide = undefined;
      home.model.visible = true;
      p.setPosition(home.x, home.z + 2);
      p.elevation = this.heightAt(home.x, home.z + 2, 0);
      p.syncModel();
      this.daily("balloon");
      this.toast("🎈 What a view! You floated over the islands and landed back home.", 4000, "#ffd8f0");
      return;
    }
    if (this.area !== "world" || p.isDead || p.isSailing || p.isFlying || p.isRiding || distance(p.pos.x, p.pos.z, home.x, home.z + 1.8) > 1.8) return;
    this.setMessage("🎈 HOT AIR BALLOON: float high over the islands and back! 15 coins · Press F", 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    if (getCoins(this.registry.get("coins")) < 15) {
      this.toast("🎈 You need 15 coins for a balloon ride.", 2500);
      return;
    }
    this.registry.set("coins", changeCoins(this.registry.get("coins"), -15));
    // Up, over a few islands near home, and back down.
    const sights = ["starter", "splash", "carnival", "derby", "main"].map((id) => ISLANDS.find((i) => i.id === id)).filter((i) => i && distance(i.x, i.y, home.x, home.z) < 260) as Array<(typeof ISLANDS)[number]>;
    const path = [new THREE.Vector3(home.x, groundHeightAt(home.x, home.z, 0) + 0.9, home.z), new THREE.Vector3(home.x, 18, home.z)];
    for (const isl of sights.slice(0, 4)) path.push(new THREE.Vector3(isl.x, 22, isl.y));
    path.push(new THREE.Vector3(home.x, 18, home.z), new THREE.Vector3(home.x, groundHeightAt(home.x, home.z, 0) + 0.9, home.z));
    let len = 0;
    for (let i = 1; i < path.length; i++) len += path[i].distanceTo(path[i - 1]);
    this.balloonRide = { start: now, path, dur: Math.max(25_000, len * 90) };
    this.toast("🎈 Up we go! Press Esc over an island to land and get off.", 4500, "#ffd8f0");
    home.model.visible = false;
    this.balloonOnRide = this.buildBalloon();
    this.worldGroup.add(this.balloonOnRide);
    playWhistle();
  }

  // 📮 The post office: take a letter to someone on another island.
  private mail?: { to: Npc; until: number };

  private updateMail() {
    const p = this.player;
    const spot = this.funSpots.post;
    const m = this.mail;
    if (m) {
      const secs = Math.max(0, Math.ceil((m.until - this.now) / 1000));
      const where = islandAt(m.to.pos.x, m.to.pos.z)?.name ?? "somewhere";
      if (!this.invasion && !this.balloonRide) this.invasionText(`📮 Take the letter to <b>${m.to.name}</b> on ${where} · talk to them (E) · ⏱ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`);
      if (secs <= 0) {
        this.mail = undefined;
        this.toast("📮 Too slow! The letter is late. Get a new one at the post office.", 4000);
      }
      return;
    }
    if (!spot || this.area !== "world" || p.isDead || distance(p.pos.x, p.pos.z, spot.x, spot.z) > 1.8) return;
    this.setMessage("📮 POST OFFICE: deliver a letter to someone on another island before time runs out! Press F", 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    const far = this.npcs.filter((n) => n.activity === "wander" && !n.questId && !n.festive && distance(n.pos.x, n.pos.z, p.pos.x, p.pos.z) > 60 && distance(n.pos.x, n.pos.z, p.pos.x, p.pos.z) < 300 && islandAt(n.pos.x, n.pos.z));
    const to = far[Math.floor(Math.random() * far.length)];
    if (!to) return;
    this.mail = { to, until: this.now + 5 * 60_000 };
    playPop(true);
    this.toast(`📮 A letter for ${to.name} on ${islandAt(to.pos.x, to.pos.z)?.name}! You have 5 minutes. (Warp stones and the 🚂 train help!)`, 6000, "#ffd8c8");
  }

  private deliverMail(npc: Npc): boolean {
    const m = this.mail;
    if (!m || m.to !== npc) return false;
    this.mail = undefined;
    this.invasionText(undefined);
    const coins = 90 * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.makeFriends(npc, 2, true);
    this.daily("mail");
    playQuestComplete();
    this.floatText("💌", npc.pos.x, 2.6, npc.pos.z, "#ffd8c8", 2000);
    this.toast(`💌 "A letter for ME? Thank you so much!" ${npc.name} is happy! +${coins} coins`, 5000, "#ffd8c8");
    return true;
  }

  // 🙈 Hide and seek: a villager hides somewhere close by. Find them!
  private hide?: { npc: Npc; until: number; countUntil: number; home: { x: number; z: number } };

  private updateHideSeek() {
    const p = this.player;
    const spot = this.funSpots.hide;
    const h = this.hide;
    const now = this.now;
    if (h) {
      if (now < h.countUntil) {
        this.invasionText(`🙈 Counting... ${Math.ceil((h.countUntil - now) / 1000)}! (no peeking!)`);
        return;
      }
      const d = distance(p.pos.x, p.pos.z, h.npc.pos.x, h.npc.pos.z);
      const hint = d < 6 ? "🔥🔥 SUPER HOT!" : d < 12 ? "🔥 Hot!" : d < 20 ? "🙂 Warm" : d < 30 ? "❄️ Cold" : "🧊 FREEZING";
      const secs = Math.max(0, Math.ceil((h.until - now) / 1000));
      this.invasionText(`🙈 HIDE AND SEEK · find ${h.npc.name}! ${hint} · ⏱ ${secs}s<br><span style="font-size:12px">Walk up and press E when you find them</span>`);
      if (secs > 0) return;
      h.npc.talking = false;
      this.hide = undefined;
      this.invasionText(undefined);
      this.toast(`🙈 Time's up! ${h.npc.name} was hiding there all along. Try again!`, 4000);
      return;
    }
    if (!spot || this.area !== "world" || p.isDead || distance(p.pos.x, p.pos.z, spot.x, spot.z) > 1.8) return;
    this.setMessage("🙈 HIDE AND SEEK: a villager hides, you find them in 90 seconds! Press F", 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    const who = this.npcs.filter((n) => n.activity === "wander" && !n.questId && !n.festive && n !== this.follower && distance(n.pos.x, n.pos.z, p.pos.x, p.pos.z) < 40);
    const npc = who[Math.floor(Math.random() * who.length)];
    if (!npc) {
      this.toast("🙈 Nobody's around to play. Come back when villagers are close by!", 3000);
      return;
    }
    // Find a hiding place: open ground behind something, 15 to 35 steps away.
    for (let tries = 0; tries < 200; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 15 + Math.random() * 20;
      const x = p.pos.x + Math.cos(a) * r;
      const z = p.pos.z + Math.sin(a) * r;
      const tx = Math.floor(x);
      const tz = Math.floor(z);
      if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || this.collision.hits(x, z, 0.5)) continue;
      const cover = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => this.collision.hits(x + dx * 1.2, z + dz * 1.2, 0.4));
      if (!cover && tries < 150) continue;
      npc.pos.x = x;
      npc.pos.z = z;
      npc.talking = true;
      this.hide = { npc, until: now + 5000 + 90_000, countUntil: now + 5000, home: { x, z } };
      playPop(true);
      return;
    }
  }

  private foundHider(npc: Npc): boolean {
    const h = this.hide;
    if (!h || h.npc !== npc || this.now < h.countUntil) return false;
    npc.talking = false;
    this.hide = undefined;
    this.invasionText(undefined);
    const secs = Math.ceil((h.until - this.now) / 1000);
    const coins = (40 + secs) * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.makeFriends(npc, 2, true);
    this.daily("hide");
    playQuestComplete();
    this.floatText("🙈 Found me!", npc.pos.x, 2.6, npc.pos.z, "#bfffbf", 2000);
    this.toast(`🙈 "Aww, you found me!" You found ${npc.name} with ${secs} seconds left! +${coins} coins`, 5000, "#c8ffc8");
    return true;
  }

  // ⚽ Soccer: score as many goals as you can in 60 seconds past the goalie!
  private soccer?: { x: number; z: number; ball: THREE.Mesh; goalie: THREE.Group; bx: number; bz: number; vx: number; vz: number; gz: number };
  private soccerGame?: { until: number; goals: number; resetAt: number };

  private buildSoccer(x: number, z: number) {
    const y = groundHeightAt(x, z, 0);
    const g = new THREE.Group();
    const field = new THREE.Mesh(new THREE.BoxGeometry(24, 0.04, 14), mat(0x4aa83a));
    field.position.set(x, y + 0.03, z);
    g.add(field);
    for (const [w, d, ox, oz] of [[24, 0.15, 0, -7], [24, 0.15, 0, 7], [0.15, 14, -12, 0], [0.15, 14, 12, 0], [0.15, 14, 0, 0]] as const) g.add(Game.placed(boxMesh(w, 0.05, d, 0xffffff), x + ox, y + 0.04, z + oz));
    // The goal (east end).
    for (const oz of [-2.5, 2.5]) g.add(Game.placed(boxMesh(0.15, 2, 0.15, 0xffffff), x + 12, y, z + oz));
    g.add(Game.placed(boxMesh(0.15, 0.15, 5.2, 0xffffff), x + 12, y + 2, z));
    g.add(Game.placed(boxMesh(1.2, 2, 5.2, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })), x + 12.7, y, z));
    const goalie = new THREE.Group();
    goalie.add(Game.placed(boxMesh(0.6, 0.8, 0.4, 0xff8a3a), 0, 0.5, 0));
    goalie.add(Game.placed(boxMesh(0.45, 0.45, 0.45, 0xf0c8a0), 0, 1.3, 0));
    goalie.add(Game.placed(boxMesh(1.4, 0.15, 0.15, 0xf0c8a0), 0, 1.1, 0));
    goalie.position.set(x + 11.3, y, z);
    g.add(goalie);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, flatShading: true }));
    ball.position.set(x, y + 0.3, z);
    g.add(ball);
    const sign = textSign("⚽ SOCCER · F at the ball to play", 3.6, 0.5, "#1a3a1a", "#ffffff");
    sign.position.set(x - 12.5, y + 2.2, z - 7.4);
    g.add(sign);
    this.worldGroup.add(g);
    this.soccer = { x, z, ball, goalie, bx: x, bz: z, vx: 0, vz: 0, gz: z };
    this.funSpots.soccer = { x, z };
  }

  private updateSoccer() {
    const sc = this.soccer;
    if (!sc) return;
    const p = this.player;
    const now = this.now;
    const dt = 1 / 60;
    const game = this.soccerGame;
    const y = groundHeightAt(sc.x, sc.z, 0);
    // Kick the ball by running into it.
    const d = distance(p.pos.x, p.pos.z, sc.bx, sc.bz);
    if (d < 0.85 && this.area === "world" && (!game || now > game.resetAt)) {
      const kick = 9 + (p.sprint > 1 ? 5 : 0);
      sc.vx = (p.facing.x * 0.7 + (sc.bx - p.pos.x) / (d || 1) * 0.3) * kick;
      sc.vz = (p.facing.z * 0.7 + (sc.bz - p.pos.z) / (d || 1) * 0.3) * kick;
      if (game) playPop();
    }
    sc.bx += sc.vx * dt;
    sc.bz += sc.vz * dt;
    const fr = Math.exp(-dt * 1.4);
    sc.vx *= fr;
    sc.vz *= fr;
    // Bounce off the sides.
    if (Math.abs(sc.bz - sc.z) > 6.8) {
      sc.bz = sc.z + Math.sign(sc.bz - sc.z) * 6.8;
      sc.vz *= -0.7;
    }
    const inGoalMouth = Math.abs(sc.bz - sc.z) < 2.4;
    if (sc.bx < sc.x - 11.8) {
      sc.bx = sc.x - 11.8;
      sc.vx *= -0.7;
    }
    if (sc.bx > sc.x + 11.8 && !inGoalMouth) {
      sc.bx = sc.x + 11.8;
      sc.vx *= -0.7;
    }
    // The goalie slides along the goal line after the ball.
    const want = clamp(sc.bz, sc.z - 2.2, sc.z + 2.2);
    sc.gz += clamp(want - sc.gz, -3.2 * dt, 3.2 * dt);
    sc.goalie.position.set(sc.x + 11.3, y, sc.gz);
    if (Math.abs(sc.bx - (sc.x + 11.3)) < 0.5 && Math.abs(sc.bz - sc.gz) < 0.9 && sc.vx > 0) {
      sc.vx = -Math.abs(sc.vx) * 0.8;
      sc.vz += (Math.random() - 0.5) * 6;
      if (game) this.floatText("🧤 SAVED!", sc.x + 11, 2.4, sc.gz, "#ffd8a0");
    }
    if (sc.bx > sc.x + 12.2 && inGoalMouth) {
      if (game) {
        game.goals++;
        game.resetAt = now + 1200;
        playQuestComplete();
        this.juice.burst(this.worldScene, sc.x + 12.4, 1.2, sc.bz, [0xffd23a, 0xffffff, 0x4ad84a], 24, 4, 0.2, 2);
        this.toast(`⚽ GOOOOAL! That's ${game.goals}!`, 1800, "#c8ffc8");
      }
      sc.bx = sc.x;
      sc.bz = sc.z;
      sc.vx = 0;
      sc.vz = 0;
    }
    sc.ball.position.set(sc.bx, y + 0.3, sc.bz);
    sc.ball.rotation.x += sc.vz * dt * 3;
    sc.ball.rotation.z -= sc.vx * dt * 3;
    if (game) {
      const secs = Math.max(0, Math.ceil((game.until - now) / 1000));
      this.invasionText(`⚽ SOCCER · Goals: ${game.goals} · ⏱ ${secs}s<br><span style="font-size:12px">Run into the ball to kick it (hold Shift to kick harder). Score past the goalie!</span>`);
      if (secs > 0 && distance(p.pos.x, p.pos.z, sc.x, sc.z) < 30) return;
      this.soccerGame = undefined;
      this.invasionText(undefined);
      const coins = game.goals * 25 * this.coinBoost();
      if (coins) this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      const best = Number(localStorage.getItem("greenmeadowSoccerBest") ?? "0");
      if (game.goals > best) localStorage.setItem("greenmeadowSoccerBest", String(game.goals));
      if (game.goals) this.daily("soccer");
      this.toast(`⚽ FULL TIME! You scored ${game.goals} goal${game.goals === 1 ? "" : "s"}! +${coins} coins${game.goals > best ? " 🏆 NEW RECORD!" : ""}`, 5000, "#c8ffc8");
      return;
    }
    if (this.area !== "world" || p.isDead || d > 2.2) return;
    this.setMessage("⚽ SOCCER: score goals past the goalie in 60 seconds! 5 coins · Press F", 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    if (getCoins(this.registry.get("coins")) < 5) return;
    this.registry.set("coins", changeCoins(this.registry.get("coins"), -5));
    sc.bx = sc.x;
    sc.bz = sc.z;
    sc.vx = sc.vz = 0;
    this.soccerGame = { until: now + 60_000, goals: 0, resetAt: now + 500 };
    playWhistle();
  }

  // 🌿 The hedge maze: find your way to the golden chest in the corner!
  private maze?: { x0: number; z0: number; n: number; cell: number; goal: { x: number; z: number }; start: { x: number; z: number }; chest: THREE.Group };
  private mazeRun?: { start: number };

  private buildMaze(cx: number, cz: number) {
    const n = 11;
    const cell = 2;
    const x0 = cx - (n * cell) / 2;
    const z0 = cz - (n * cell) / 2;
    // Carve a maze (the same one every time).
    const rng = new Rng("hedge-maze");
    const seen = new Set<number>();
    const walls = new Set<string>(); // "x,z,h" (h: wall below the cell) or "x,z,v" (wall to the right)
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      walls.add(`${x},${z},h`);
      walls.add(`${x},${z},v`);
    }
    const stack = [[0, n - 1]];
    seen.add((n - 1) * n);
    while (stack.length) {
      const [x, z] = stack[stack.length - 1];
      const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [x + dx, z + dz, dx, dz]).filter(([nx, nz]) => nx >= 0 && nz >= 0 && nx < n && nz < n && !seen.has(nz * n + nx));
      if (!next.length) {
        stack.pop();
        continue;
      }
      const [nx, nz, dx, dz] = rng.pick(next);
      if (dx === 1) walls.delete(`${x},${z},v`);
      if (dx === -1) walls.delete(`${nx},${nz},v`);
      if (dz === 1) walls.delete(`${x},${z},h`);
      if (dz === -1) walls.delete(`${nx},${nz},h`);
      seen.add(nz * n + nx);
      stack.push([nx, nz]);
    }
    walls.delete(`0,${n - 1},h`); // the way in, bottom left
    const y = groundHeightAt(cx, cz, 0);
    const hedge = mat(0x2f7a2f, { roughness: 0.95 });
    const boxes: Array<[number, number, number, number]> = [];
    for (let x = 0; x < n; x++) boxes.push([x0 + x * cell + cell / 2, z0, cell + 0.4, 0.4]);
    for (let z = 0; z < n; z++) boxes.push([x0, z0 + z * cell + cell / 2, 0.4, cell + 0.4]);
    for (const w of walls) {
      const [x, z, k] = w.split(",");
      const X = Number(x);
      const Z = Number(z);
      if (k === "h") boxes.push([x0 + X * cell + cell / 2, z0 + (Z + 1) * cell, cell + 0.4, 0.4]);
      else boxes.push([x0 + (X + 1) * cell, z0 + Z * cell + cell / 2, 0.4, cell + 0.4]);
    }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 2.2, 1), hedge, boxes.length);
    const m4 = new THREE.Matrix4();
    boxes.forEach(([bx, bz, w, d], i) => {
      m4.makeScale(w, 1, d).setPosition(bx, y + 1.1, bz);
      inst.setMatrixAt(i, m4);
      this.collision.add(bx, bz, w, d);
    });
    inst.castShadow = true;
    this.worldGroup.add(inst);
    const goal = { x: x0 + (n - 1) * cell + cell / 2, z: z0 + cell / 2 };
    const chest = new THREE.Group();
    chest.add(Game.placed(boxMesh(0.9, 0.55, 0.6, 0x8a5a32), 0, 0, 0));
    chest.add(Game.placed(boxMesh(0.92, 0.12, 0.62, 0xffd23a), 0, 0.55, 0));
    chest.position.set(goal.x, y, goal.z);
    this.worldGroup.add(chest);
    const start = { x: x0 + cell / 2, z: z0 + n * cell + 1 };
    const sign = textSign("🌿 HEDGE MAZE · find the gold chest!", 3.6, 0.5, "#1a3a1a", "#ffffff");
    sign.position.set(start.x + 2.5, y + 1.6, start.z + 0.6);
    this.worldGroup.add(sign);
    this.maze = { x0, z0, n, cell, goal, start, chest };
    this.funSpots.maze = start;
  }

  private updateMaze() {
    const mz = this.maze;
    if (!mz) return;
    const p = this.player;
    const now = this.now;
    const inside = p.pos.x > mz.x0 && p.pos.x < mz.x0 + mz.n * mz.cell && p.pos.z > mz.z0 && p.pos.z < mz.z0 + mz.n * mz.cell && this.area === "world";
    mz.chest.rotation.y = Math.sin(now / 600) * 0.1;
    if (inside && !this.mazeRun) this.mazeRun = { start: now };
    const run = this.mazeRun;
    if (!run) return;
    if (!inside) {
      this.mazeRun = undefined;
      return;
    }
    const secs = (now - run.start) / 1000;
    this.invasionText(`🌿 HEDGE MAZE · ⏱ ${secs.toFixed(0)}s · find the gold chest!`);
    if (distance(p.pos.x, p.pos.z, mz.goal.x, mz.goal.z) > 1.4) return;
    this.mazeRun = undefined;
    this.invasionText(undefined);
    const day = getClock().day;
    const best = Number(localStorage.getItem("greenmeadowMazeBest") ?? "0");
    const record = !best || secs < best;
    if (record) localStorage.setItem("greenmeadowMazeBest", String(Math.round(secs)));
    const paid = Number(localStorage.getItem("greenmeadowMazeDay") ?? "-1") === day;
    const coins = paid ? 0 : Math.max(40, 160 - Math.round(secs)) * this.coinBoost();
    if (!paid) {
      localStorage.setItem("greenmeadowMazeDay", String(day));
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    }
    this.daily("maze");
    playQuestComplete();
    this.juice.burst(this.worldScene, mz.goal.x, 1, mz.goal.z, [0xffd23a, 0x4ad84a, 0xffffff], 30, 4, 0.2, 2);
    this.toast(`🌿 YOU FOUND THE CHEST in ${secs.toFixed(0)} seconds!${coins ? ` +${coins} coins!` : " (The chest fills up again tomorrow.)"}${record ? " 🏆 FASTEST EVER!" : ""}`, 5000, "#c8ffc8");
    // Out you pop at the entrance.
    p.setPosition(mz.start.x, mz.start.z + 1);
    p.syncModel();
  }

  // ❄️ Snowball fight (winter only): four villagers in the snow fort throw snowballs at you. Space throws back!
  private snowThrow = false;
  private snowFort?: { x: number; z: number; group: THREE.Group; throwers: Array<{ g: THREE.Group; x: number; z: number }> };
  private snowFight?: { until: number; mine: number; theirs: number; nextThrow: number; balls: Array<{ fx: number; fz: number; x: number; z: number; from: number; at: number; mesh: THREE.Mesh; ring?: THREE.Mesh; fromMe: boolean; target?: number }> };

  private buildSnowFort(x: number, z: number) {
    const y = groundHeightAt(x, z, 0);
    const group = new THREE.Group();
    const snow = mat(0xf4f8ff, { roughness: 0.9 });
    group.add(Game.placed(boxMesh(14, 0.05, 14, snow), x, y + 0.02, z));
    for (const [ox, oz, w, d] of [[-4, -5, 3, 0.7], [3, -5.5, 3, 0.7], [-5.5, 2, 0.7, 3], [5, 3, 0.7, 3]] as const) {
      group.add(Game.placed(boxMesh(w, 1, d, snow), x + ox, y, z + oz));
      this.collision.add(x + ox, z + oz, w, d);
    }
    const throwers: Array<{ g: THREE.Group; x: number; z: number }> = [];
    for (const [ox, oz, c] of [[-4, -6.2, 0x3a7ae8], [3, -6.7, 0xe84a3a], [-6.7, 2, 0x5ad85a], [6.2, 3, 0xb04ae8]] as const) {
      const g = new THREE.Group();
      g.add(Game.placed(boxMesh(0.6, 0.8, 0.4, c), 0, 0.4, 0));
      g.add(Game.placed(boxMesh(0.45, 0.45, 0.45, 0xf0c8a0), 0, 1.2, 0));
      g.add(Game.placed(boxMesh(0.5, 0.2, 0.5, c), 0, 1.5, 0));
      g.position.set(x + ox, y, z + oz);
      group.add(g);
      throwers.push({ g, x: x + ox, z: z + oz });
    }
    const man = new THREE.Group();
    man.add(Game.placed(boxMesh(1, 1, 1, snow), 0, 0, 0), Game.placed(boxMesh(0.7, 0.7, 0.7, snow), 0, 1, 0), Game.placed(boxMesh(0.1, 0.1, 0.4, 0xff8a3a), 0, 1.35, 0.4));
    man.position.set(x, y, z + 6);
    group.add(man);
    const sign = textSign("❄️ SNOWBALL FIGHT · F (winter)", 3.4, 0.5, "#1a2a4a", "#ffffff");
    sign.position.set(x, y + 2.6, z + 6.5);
    group.add(sign);
    this.worldGroup.add(group);
    this.collision.add(x, z + 6, 1, 1);
    this.snowFort = { x, z, group, throwers };
    this.funSpots.snow = { x, z: z + 7.4 };
  }

  private updateSnowball() {
    const fort = this.snowFort;
    if (!fort) return;
    const p = this.player;
    const now = this.now;
    const winter = getSeason() === "winter";
    fort.group.visible = this.area === "world";
    for (const t of fort.throwers) t.g.visible = winter;
    const fight = this.snowFight;
    if (!fight) {
      const s2 = this.funSpots.snow!;
      if (this.area !== "world" || p.isDead || distance(p.pos.x, p.pos.z, s2.x, s2.z) > 1.8) return;
      if (!winter) {
        this.setMessage("❄️ The snow fort opens in WINTER. Come back when it snows!", 300);
        return;
      }
      this.setMessage("❄️ SNOWBALL FIGHT! 4 villagers vs YOU. Press SPACE to throw snowballs, dodge theirs! Press F", 300);
      if (!this.input.justPressed("KeyF")) return;
      this.input.consume("KeyF");
      this.snowFight = { until: now + 60_000, mine: 0, theirs: 0, nextThrow: now + 2000, balls: [] };
      p.setPosition(fort.x, fort.z + 1);
      playWhistle();
      return;
    }
    // Your snowballs: Space, at the closest villager in front of you.
    if (this.snowThrow) {
      this.snowThrow = false;
      let best = -1;
      let bestScore = -Infinity;
      fort.throwers.forEach((t, i) => {
        const dx = t.x - p.pos.x;
        const dz = t.z - p.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        const score = (dx * p.facing.x + dz * p.facing.z) / d - d * 0.02;
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      });
      const aimed = bestScore > 0.6;
      const t = fort.throwers[best];
      const tx = aimed ? t.x : p.pos.x + p.facing.x * 8;
      const tz = aimed ? t.z : p.pos.z + p.facing.z * 8;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(0xffffff));
      this.worldGroup.add(mesh);
      fight.balls.push({ fx: p.pos.x, fz: p.pos.z, x: tx, z: tz, from: now, at: now + 450, mesh, fromMe: true, target: aimed ? best : undefined });
      playSwing();
    }
    // Their snowballs: a shadow shows where each one lands.
    if (now >= fight.nextThrow && now < fight.until) {
      fight.nextThrow = now + 900 + Math.random() * 700;
      const t = fort.throwers[Math.floor(Math.random() * 4)];
      const x = p.pos.x + (Math.random() - 0.5) * 2.5;
      const z = p.pos.z + (Math.random() - 0.5) * 2.5;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(0xffffff));
      this.lavaRingGeo ??= new THREE.RingGeometry(0.75, 1.15, 20);
      const ring = new THREE.Mesh(this.lavaRingGeo, new THREE.MeshBasicMaterial({ color: 0x5a8aff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.scale.setScalar(0.7);
      ring.position.set(x, groundHeightAt(x, z, 0) + 0.06, z);
      this.worldGroup.add(mesh, ring);
      fight.balls.push({ fx: t.x, fz: t.z, x, z, from: now, at: now + 1000, mesh, ring, fromMe: false });
    }
    fight.balls = fight.balls.filter((b) => {
      const k = Math.min(1, (now - b.from) / (b.at - b.from));
      b.mesh.position.set(b.fx + (b.x - b.fx) * k, groundHeightAt(b.x, b.z, 0) + 1.2 + Math.sin(k * Math.PI) * 2.5 - k * 0.8, b.fz + (b.z - b.fz) * k);
      if (now < b.at) return true;
      this.worldGroup.remove(b.mesh);
      if (b.ring) this.worldGroup.remove(b.ring), (b.ring.material as THREE.Material).dispose();
      this.juice.burst(this.worldScene, b.x, 0.8, b.z, [0xffffff, 0xdfefff], 10, 2.5, 0.14, 1.4);
      if (b.fromMe && b.target !== undefined) {
        fight.mine++;
        this.floatText("❄️ HIT!", b.x, 2.4, b.z, "#bfefff");
        playPop();
      } else if (!b.fromMe && distance(p.pos.x, p.pos.z, b.x, b.z) < 0.9) {
        fight.theirs++;
        this.floatText("❄️ BRRR!", p.pos.x, 2.4, p.pos.z, "#bfefff");
        this.juice.shake(0.08);
      }
      return false;
    });
    const secs = Math.max(0, Math.ceil((fight.until - now) / 1000));
    this.invasionText(`❄️ SNOWBALL FIGHT · ⏱ ${secs}s<br>You hit them: <b>${fight.mine}</b> · They hit you: <b>${fight.theirs}</b> · SPACE = throw`);
    if (secs > 0 && distance(p.pos.x, p.pos.z, fort.x, fort.z) < 14 && !p.isDead) return;
    for (const b of fight.balls) {
      this.worldGroup.remove(b.mesh);
      if (b.ring) this.worldGroup.remove(b.ring);
    }
    this.snowFight = undefined;
    this.invasionText(undefined);
    const won = fight.mine > fight.theirs;
    const coins = (won ? 100 : 20) * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    if (won) this.daily("snowball");
    playQuestComplete();
    this.toast(won ? `❄️ YOU WIN THE SNOWBALL FIGHT! ${fight.mine} to ${fight.theirs}! +${coins} coins` : `❄️ They won this time, ${fight.theirs} to ${fight.mine}. +${coins} coins for trying!`, 5000, "#dfefff");
  }

  // 👻 The haunted house: at night, ghosts guard its treasure.
  private haunted?: { x: number; z: number; door: { x: number; z: number }; windows: THREE.Mesh[]; ghosts: Enemy[]; active: boolean; doneDay: number };

  private buildHauntedHouse(x: number, z: number) {
    const y = groundHeightAt(x, z, 0);
    const g = new THREE.Group();
    const wall = mat(0x4a4258, { roughness: 1 });
    g.add(Game.placed(boxMesh(7, 4, 6, wall), x, y, z - 1));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3, 4), mat(0x2a2232));
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, y + 5.5, z - 1);
    g.add(roof);
    g.add(Game.placed(boxMesh(1.6, 5.5, 1.6, wall), x + 3, y, z - 3));
    const tower = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2, 4), mat(0x2a2232));
    tower.position.set(x + 3, y + 6.5, z - 3);
    g.add(tower);
    g.add(Game.placed(boxMesh(1.3, 2.2, 0.1, 0x2a1a0a), x, y, z + 2.02));
    const windows: THREE.Mesh[] = [];
    for (const [wx, wy] of [[-2.3, 2.4], [2.3, 2.4], [-2.3, 0.9], [2.3, 0.9]]) {
      const w = boxMesh(0.9, 0.9, 0.1, new THREE.MeshStandardMaterial({ color: 0x6a3a8a, emissive: 0x8a4aff, emissiveIntensity: 0.4 }), x + wx, y + wy, z + 2.03);
      windows.push(w);
      g.add(w);
    }
    for (let i = 0; i < 6; i++) g.add(Game.placed(boxMesh(0.5, 0.8, 0.15, 0x7a7a80), x - 5 + i * 2, y, z + 5 + (i % 2)));
    const sign = textSign("👻 HAUNTED HOUSE · come at night...", 3.6, 0.5, "#1a0a2a", "#e0c8ff");
    sign.position.set(x, y + 4.4, z + 2.1);
    g.add(sign);
    this.worldGroup.add(g);
    this.collision.add(x, z - 1, 7, 6);
    this.collision.add(x + 3, z - 3, 1.6, 1.6);
    this.haunted = { x, z, door: { x, z: z + 2.8 }, windows, ghosts: [], active: false, doneDay: -1 };
    this.funSpots.haunted = { x, z: z + 2.8 };
  }

  private updateHaunted() {
    const h = this.haunted;
    if (!h) return;
    const p = this.player;
    const now = this.now;
    const night = getNightAmount() > 0.5;
    h.windows.forEach((w, i) => {
      (w.material as THREE.MeshStandardMaterial).emissiveIntensity = night ? (Math.sin(now / 130 + i * 2) > 0.6 ? 0.2 : 1.3) : 0.3;
    });
    if (h.active) {
      const left = h.ghosts.filter((e) => !e.dead).length;
      this.invasionText(`👻 HAUNTED HOUSE · ${left} ghost${left === 1 ? "" : "s"} left!`);
      if (left > 0 && !p.isDead && distance(p.pos.x, p.pos.z, h.x, h.z) < 40) return;
      h.active = false;
      this.invasionText(undefined);
      if (left > 0) {
        this.toast("👻 The ghosts chased you away! Come back and try again.", 4000);
        return;
      }
      h.doneDay = getClock().day;
      const coins = 250 * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      this.giveFurniture();
      localStorage.setItem("greenmeadowGhostHunter", String(Number(localStorage.getItem("greenmeadowGhostHunter") ?? "0") + 1));
      this.daily("haunted");
      playQuestComplete();
      this.toast(`👻 YOU CLEARED THE HAUNTED HOUSE! The ghost treasure is yours: +${coins} coins and a piece of 🪑 FURNITURE!`, 6000, "#e0c8ff");
      return;
    }
    if (this.area !== "world" || p.isDead || distance(p.pos.x, p.pos.z, h.door.x, h.door.z) > 1.8) return;
    if (!night) {
      this.setMessage("👻 It's very quiet... too quiet. Come back at NIGHT.", 300);
      return;
    }
    if (h.doneDay === getClock().day) {
      this.setMessage("👻 No more ghosts tonight. Come back tomorrow night!", 300);
      return;
    }
    this.setMessage("👻 Knock on the door of the HAUNTED HOUSE? Ghosts will come out! Press F", 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    h.ghosts = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const gx = h.x + Math.cos(a) * 7;
      const gz = h.z + 2 + Math.sin(a) * 5;
      const tx = Math.floor(gx);
      const tz = Math.floor(gz);
      if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || this.collision.hits(gx, gz, 0.5)) continue;
      const e = new Enemy(gx, gz, "wraith");
      e.enrage();
      if (i === 0) {
        e.hp *= 4;
        e.root.scale.setScalar(2);
      }
      this.enemies.push(e);
      this.worldGroup.add(e.root);
      h.ghosts.push(e);
    }
    h.active = true;
    playThunder(0.2);
    this.juice.shake(0.3);
    this.toast("👻 BOOO! The ghosts are awake! Beat them all to win the ghost treasure!", 5000, "#e0c8ff");
  }

  // --- Splash Isle: the water park north of the Starter Village. Two giant water slides that shoot you into the sea! ---

  private park?: {
    slides: Array<{ name: string; base: { x: number; z: number }; path: THREE.Vector3[]; length: number }>;
    jets: Array<{ x: number; z: number; y: number }>;
    nextJet: number;
  };
  private slideRide?: { slide: { name: string; path: THREE.Vector3[]; length: number }; start: number; dur: number };

  /** A slide's track: a U-shaped chute along the path, held up on poles. */
  private buildChute(path: THREE.Vector3[], color: number): THREE.Group {
    const g = new THREE.Group();
    const m = mat(color, { roughness: 0.35 });
    const pole = mat(0xe8e8e8);
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const len = a.distanceTo(b) + 0.05;
      const seg = new THREE.Group();
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      const floor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, len), m);
      floor.castShadow = true;
      seg.add(floor);
      for (const sx of [-0.55, 0.55]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, len), m);
        side.position.set(sx, 0.2, 0);
        seg.add(side);
      }
      seg.lookAt(b);
      g.add(seg);
      if (i % 3 === 0 && a.y > 0.8) {
        const gy = groundHeightAt(a.x, a.z, 0);
        if (isIslandTile(Math.floor(a.x), Math.floor(a.z)) || a.y > 1.5) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, a.y - Math.max(gy, -0.5), 6), pole);
          post.position.set(a.x, (a.y + Math.max(gy, -0.5)) / 2 - 0.1, a.z);
          g.add(post);
        }
      }
    }
    return g;
  }

  private placeWaterPark() {
    const isl = ISLANDS.find((i) => i.id === "splash");
    if (!isl) return;
    const cx = isl.x;
    const cz = isl.y;
    const g = new THREE.Group();
    const y0 = (x: number, z: number) => groundHeightAt(x, z, 0);
    const land = (x: number, z: number) => isIslandTile(Math.floor(x), Math.floor(z)) && !isWaterTile(Math.floor(x), Math.floor(z));
    /** From a spot, go the way given until the sea, then a few steps more. */
    const toSea = (x: number, z: number, dx: number, dz: number) => {
      let k = 0;
      while (k < 80 && land(x + dx * k, z + dz * k)) k++;
      return { x: x + dx * (k + 5), z: z + dz * (k + 5) };
    };
    const TOP = 9;
    const slides: NonNullable<Game["park"]>["slides"] = [];
    // 1. THE SUPER DROP: a tall tower and a long straight chute east into the sea.
    {
      const tx = cx + 20;
      const tz = cz - 4;
      g.add(Game.placed(boxMesh(3, TOP, 3, 0xf4f4f4), tx, y0(tx, tz), tz));
      g.add(Game.placed(boxMesh(3.6, 0.3, 3.6, 0xff8a3a), tx, y0(tx, tz) + TOP, tz));
      for (let k = 0; k < 9; k++) g.add(Game.placed(boxMesh(1, 0.1, 0.3, 0x9a9a9a), tx - 1.6, y0(tx, tz) + 0.4 + k, tz));
      const end = toSea(tx + 1.5, tz, 1, 0);
      const path: THREE.Vector3[] = [];
      const n = 24;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = tx + 1.5 + (end.x - tx - 1.5) * t;
        path.push(new THREE.Vector3(x, (TOP + y0(tx, tz) + 0.4) * Math.pow(1 - t, 1.6) - 0.3 * t, tz));
      }
      g.add(this.buildChute(path, 0xff8a3a));
      slides.push({ name: "🛝 SUPER DROP", base: { x: tx - 2.4, z: tz }, path, length: 0 });
    }
    // 2. THE TWISTER: round and round the tower, then out west into the sea.
    {
      const tx = cx - 20;
      const tz = cz - 4;
      g.add(Game.placed(boxMesh(2.4, TOP + 1, 2.4, 0xf4f4f4), tx, y0(tx, tz), tz));
      g.add(Game.placed(boxMesh(3.2, 0.3, 3.2, 0x3a9ae8), tx, y0(tx, tz) + TOP + 1, tz));
      for (let k = 0; k < 10; k++) g.add(Game.placed(boxMesh(0.3, 0.1, 1, 0x9a9a9a), tx + 1.35, y0(tx, tz) + 0.4 + k, tz));
      const path: THREE.Vector3[] = [];
      const turns = 2;
      const steps = 40;
      const topY = TOP + 1 + y0(tx, tz) + 0.4;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = -Math.PI / 2 + t * turns * Math.PI * 2;
        path.push(new THREE.Vector3(tx + Math.cos(a) * 3.2, topY - t * (topY - 3), tz + Math.sin(a) * 3.2));
      }
      const last = path[path.length - 1];
      const end = toSea(last.x, last.z, -1, 0);
      const n = 14;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        path.push(new THREE.Vector3(last.x + (end.x - last.x) * t, 3 * (1 - t) - 0.3 * t, last.z));
      }
      g.add(this.buildChute(path, 0x3a9ae8));
      slides.push({ name: "🌀 TWISTER", base: { x: tx, z: tz + 2.6 }, path, length: 0 });
    }
    for (const sl of slides) {
      let len = 0;
      for (let i = 1; i < sl.path.length; i++) len += sl.path[i].distanceTo(sl.path[i - 1]);
      sl.length = len;
      this.collision.add(sl.base.x + (sl.name.includes("SUPER") ? 2.4 : 0), sl.base.z - (sl.name.includes("SUPER") ? 0 : 2.6), 3, 3);
    }
    // Pools to splash in (shallow: you can walk through them).
    const water = new THREE.MeshStandardMaterial({ color: 0x3ac8f0, transparent: true, opacity: 0.75, roughness: 0.1, emissive: 0x0a4a6a, emissiveIntensity: 0.4 });
    for (const [px, pz, w, d] of [[cx, cz + 8, 12, 7], [cx - 9, cz - 10, 6, 5], [cx + 9, cz - 12, 6, 5]] as const) {
      const yy = y0(px, pz);
      g.add(Game.placed(boxMesh(w + 0.8, 0.25, d + 0.8, 0xf4f4f4), px, yy, pz));
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), water);
      top.position.set(px, yy + 0.27, pz);
      top.userData.noOcclusion = true;
      g.add(top);
    }
    // Umbrellas and deck chairs round the big pool.
    const colors = [0xff5a5a, 0xffd23a, 0x5ad85a, 0x5ac8ff, 0xff8ae8];
    for (let i = 0; i < 8; i++) {
      const ux = cx - 14 + i * 4;
      const uz = cz + 16 + (i % 2) * 2;
      if (!land(ux, uz) || WARP_STONES.some((w) => distance(w.x, w.y, ux, uz) < 4)) continue;
      const yy = y0(ux, uz);
      g.add(Game.placed(boxMesh(0.08, 2, 0.08, 0xf4f4f4), ux, yy, uz));
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.6, 8), mat(colors[i % colors.length]));
      cone.position.set(ux, yy + 2.1, uz);
      g.add(cone);
      g.add(Game.placed(boxMesh(0.7, 0.2, 1.6, colors[(i + 2) % colors.length]), ux + 0.9, yy + 0.2, uz + 0.3));
    }
    const sign = textSign("🌊 SPLASH ISLE WATER PARK 🌊", 6, 0.8, "#0a4a6a", "#ffffff");
    sign.position.set(cx, y0(cx, cz + 22) + 3, cz + 22);
    g.add(sign);
    for (const sx of [-3, 3]) g.add(Game.placed(boxMesh(0.2, 3.4, 0.2, 0x3a9ae8), cx + sx, y0(cx, cz + 22), cz + 22));
    this.worldGroup.add(g);
    this.park = { slides, jets: [[cx - 3, cz + 8], [cx + 3, cz + 8], [cx, cz + 6], [cx, cz + 10]].map(([x, z]) => ({ x, z, y: y0(x, z) + 0.3 })), nextJet: 0 };
  }

  private updateWaterPark() {
    const park = this.park;
    if (!park) return;
    const p = this.player;
    const now = this.now;
    // Fountains in the big pool.
    if (now >= park.nextJet && this.area === "world" && distance(p.pos.x, p.pos.z, park.jets[0].x, park.jets[0].z) < 40) {
      park.nextJet = now + 350;
      const j = park.jets[Math.floor(Math.random() * park.jets.length)];
      this.juice.burst(this.worldScene, j.x, j.y, j.z, [0xbfefff, 0xffffff, 0x5ac8ff], 8, 2.5, 0.12, 1.4);
    }
    const ride = this.slideRide;
    if (ride) {
      // Whoosh down the slide!
      const t = Math.min(1, (now - ride.start) / ride.dur);
      const want = ride.slide.length * (t * t * 0.4 + t * 0.6);
      let i = 1;
      let acc = 0;
      while (i < ride.slide.path.length - 1 && acc + ride.slide.path[i].distanceTo(ride.slide.path[i - 1]) < want) {
        acc += ride.slide.path[i].distanceTo(ride.slide.path[i - 1]);
        i++;
      }
      const a = ride.slide.path[i - 1];
      const b = ride.slide.path[i];
      const f = Math.min(1, (want - acc) / (a.distanceTo(b) || 1));
      const x = a.x + (b.x - a.x) * f;
      const z = a.z + (b.z - a.z) * f;
      p.setPosition(x, z);
      p.elevation = a.y + (b.y - a.y) * f + 0.1;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz) || 1;
      p.facing = { x: dx / d, z: dz / d };
      p.syncModel();
      if (Math.random() < 0.3) this.juice.burst(this.worldScene, x, p.elevation + 0.2, z, [0xbfefff, 0xffffff], 3, 1.5, 0.08, 0.6);
      if (t < 1) return;
      this.slideRide = undefined;
      playPop(true);
      this.juice.burst(this.worldScene, x, 0, z, [0xbfefff, 0xffffff, 0x5ac8ff], 30, 4, 0.2, 2);
      this.juice.shake(0.12);
      this.daily("slides");
      const rides = Number(localStorage.getItem("greenmeadowSlideRides") ?? "0") + 1;
      localStorage.setItem("greenmeadowSlideRides", String(rides));
      this.toast(`💦 SPLAAASH! That was the ${ride.slide.name}! (${rides} ride${rides === 1 ? "" : "s"}) Swim back to the beach for another go!`, 3500, "#bfefff");
      return;
    }
    if (this.area !== "world" || p.isDead || p.isSailing || p.isFlying || p.isRiding) return;
    const slide = park.slides.find((sl) => distance(p.pos.x, p.pos.z, sl.base.x, sl.base.z) < 1.8);
    if (!slide) return;
    this.setMessage(`${slide.name}: climb up and slide down into the sea! Press F`, 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    this.slideRide = { slide, start: now, dur: Math.max(2500, slide.length * 160) };
    playWhistle();
  }

  // --- Town Building: every house you build after your first, a new villager moves in. They pay rent each morning! ---

  private static readonly RESIDENT_NAMES = ["Annie", "Bruno", "Cleo", "Dex", "Ellie", "Frankie", "Georgia", "Harvey", "Iris", "Jack", "Kiki", "Louie", "Maisie", "Noah", "Olive", "Percy", "Quinn", "Ruby", "Stan", "Trixie"];
  private static readonly RESIDENT_RENT = 10;
  private residents: Npc[] = [];

  private static townName(n: number): string {
    return n >= 10 ? "🏙 CITY" : n >= 7 ? "🏘 TOWN" : n >= 4 ? "🏡 VILLAGE" : "🛖 HAMLET";
  }

  private addResidents() {
    getPlayerHouses().forEach((h, i) => {
      if (islandAt(h.x + BUILDING_WIDTH / 2, h.y + BUILDING_DEPTH / 2)?.id === "crown" || this.houseInWater(h.x, h.y)) return;
      this.moveIn(i, false);
    });
  }

  /** Someone moves into the house you built (your first house is your own home). */
  private moveIn(index: number, isNew: boolean) {
    if (index < 1) return;
    const h = getPlayerHouses()[index];
    if (!h) return;
    const name = Game.RESIDENT_NAMES[(index - 1) % Game.RESIDENT_NAMES.length];
    const x = h.x + BUILDING_WIDTH / 2;
    const z = h.y + BUILDING_DEPTH + 1.6;
    const looks: Array<"villagerA" | "villagerB" | "girl"> = ["villagerA", "villagerB", "girl"];
    const lines = [
      [`I love my new house! Thank you for building it, Mayor!`, `This town is getting bigger every day.`],
      [`Hi, Mayor! Living here is wonderful.`, `I pay my rent every morning, don't worry!`],
      [`Our town is the best on the islands!`, `Build more houses and more friends will move in!`],
    ][index % 3];
    const npc = new Npc({ x, y: z, look: looks[index % 3], name, activity: "wander", lines }, this.worldGroup, 0, () => {});
    this.npcs.push(npc);
    this.residents.push(npc);
    if (!isNew) return;
    const n = this.residents.length;
    const before = Game.townName(n - 1);
    this.juice.twinkle(this.worldScene, x, 1.5, z, 0xffe08a, 16);
    this.toast(`🏠 ${name} moved into your new house! Your town has ${n} resident${n === 1 ? "" : "s"}. They pay ${Game.RESIDENT_RENT} coins rent every morning!`, 6000, "#fff2b3");
    if (n > 1 && Game.townName(n) !== before) this.toast(`🎉 Your town grew into a ${Game.townName(n)}!`, 5000, "#ffe08a");
  }

  /** Each morning, your residents pay rent. */
  private updateRent() {
    if (!this.residents.length) return;
    const c = getClock();
    if (c.minutes < 7 * 60) return;
    const paid = Number(localStorage.getItem("greenmeadowRentDay") ?? "-1");
    if (paid >= c.day) return;
    localStorage.setItem("greenmeadowRentDay", String(c.day));
    if (paid < 0) return; // the first day, rent starts tomorrow
    const coins = this.residents.length * Game.RESIDENT_RENT;
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    playPop(true);
    this.toast(`🏘 Good morning, Mayor! Your ${this.residents.length} resident${this.residents.length === 1 ? "" : "s"} paid rent: +${coins} coins!`, 4500, "#fff2b3");
  }

  // --- Sky Battles: fly your griffin and sky raiders come after you. Space shoots fireballs! ---

  private static readonly SKY_KILLS_KEY = "greenmeadowSkyKills";
  private skyFoes: Array<{ g: THREE.Group; wingL: THREE.Object3D; wingR: THREE.Object3D; x: number; z: number; y: number; hp: number; phase: number; diving: boolean; nextDive: number }> = [];
  private skyShots: Array<{ mesh: THREE.Mesh; x: number; z: number; y: number; vx: number; vz: number; until: number }> = [];
  private nextSkyWave = 0;
  private skyLastNow = 0;
  private nextSkyShot = 0;

  private buildRaider(): { g: THREE.Group; wingL: THREE.Object3D; wingR: THREE.Object3D } {
    const g = new THREE.Group();
    g.add(Game.placed(boxMesh(0.6, 0.5, 1.1, 0x5a2a7a), 0, -0.25, 0));
    g.add(Game.placed(boxMesh(0.45, 0.42, 0.45, 0x6a3a8a), 0, 0.05, 0.6));
    g.add(Game.placed(boxMesh(0.12, 0.08, 0.05, new THREE.MeshBasicMaterial({ color: 0xff2a2a })), -0.11, 0.2, 0.84));
    g.add(Game.placed(boxMesh(0.12, 0.08, 0.05, new THREE.MeshBasicMaterial({ color: 0xff2a2a })), 0.11, 0.2, 0.84));
    g.add(Game.placed(boxMesh(0.16, 0.12, 0.3, 0xe8b03a), 0, 0.02, 0.92));
    const wingL = new THREE.Group();
    wingL.add(Game.placed(boxMesh(1.4, 0.08, 0.7, 0x3a1a5a), -0.7, -0.04, 0));
    wingL.position.set(-0.3, 0, 0);
    const wingR = new THREE.Group();
    wingR.add(Game.placed(boxMesh(1.4, 0.08, 0.7, 0x3a1a5a), 0.7, -0.04, 0));
    wingR.position.set(0.3, 0, 0);
    g.add(wingL, wingR);
    g.scale.setScalar(1.3);
    return { g, wingL, wingR };
  }

  private skyShoot() {
    const p = this.player;
    const now = this.now;
    if (now < this.nextSkyShot) return;
    this.nextSkyShot = now + 320;
    // Aim helps a little: fire at the closest raider in front of you.
    let dir = { x: p.facing.x, z: p.facing.z };
    let bestD = 26;
    for (const f of this.skyFoes) {
      const dx = f.x - p.pos.x;
      const dz = f.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD && (dx * p.facing.x + dz * p.facing.z) / (d || 1) > 0.5) {
        bestD = d;
        dir = { x: dx / d, z: dz / d };
      }
    }
    const mesh = new THREE.Mesh(this.lavaBallGeo ??= new THREE.SphereGeometry(0.4, 8, 6), mat(0xffa83a, { emissive: 0xff6a0a, emissiveIntensity: 1.4 }));
    const y = p.elevation + 1.2;
    mesh.position.set(p.pos.x, y, p.pos.z);
    this.worldGroup.add(mesh);
    this.skyShots.push({ mesh, x: p.pos.x, z: p.pos.z, y, vx: dir.x * 30, vz: dir.z * 30, until: now + 1100 });
    playSwing();
  }

  private clearSky() {
    for (const f of this.skyFoes) this.worldGroup.remove(f.g);
    for (const s of this.skyShots) this.worldGroup.remove(s.mesh);
    this.skyFoes = [];
    this.skyShots = [];
  }

  private updateSkyBattle() {
    const p = this.player;
    const now = this.now;
    const dt = Math.min(0.05, Math.max(0, (now - (this.skyLastNow || now)) / 1000));
    this.skyLastNow = now;
    if (!p.isFlying || this.area !== "world" || p.isDead || this.griffinLanding) {
      if (this.skyFoes.length || this.skyShots.length) this.clearSky();
      this.nextSkyWave = now + 20_000;
      return;
    }
    // A new wave of raiders now and then.
    if (!this.skyFoes.length && now >= this.nextSkyWave) {
      const n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random();
        const r = this.buildRaider();
        const f = { ...r, x: p.pos.x + Math.cos(a) * 26, z: p.pos.z + Math.sin(a) * 26, y: Game.FLY_HEIGHT + 1, hp: 2, phase: a, diving: false, nextDive: now + 3000 + Math.random() * 3000 };
        this.worldGroup.add(f.g);
        this.skyFoes.push(f);
      }
      this.toast(`🦅⚔️ SKY RAIDERS! ${n} of them! Press SPACE to shoot fireballs!`, 4000, "#e0c8ff");
    }
    // Fireballs.
    this.skyShots = this.skyShots.filter((s) => {
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z);
      const hit = this.skyFoes.find((f) => distance(f.x, f.z, s.x, s.z) < 1.8);
      if (hit) {
        hit.hp--;
        this.juice.burst(this.worldScene, s.x, s.y, s.z, [0xffa83a, 0xff4a0a, 0xffe08a], 12, 3, 0.18, 1.2);
        playHit();
        if (hit.hp <= 0) {
          this.worldGroup.remove(hit.g);
          this.skyFoes = this.skyFoes.filter((f) => f !== hit);
          const coins = 15 * this.coinBoost();
          this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
          localStorage.setItem(Game.SKY_KILLS_KEY, String(Number(localStorage.getItem(Game.SKY_KILLS_KEY) ?? "0") + 1));
          this.daily("skyKills");
          playEnemyDeath();
          this.juice.burst(this.worldScene, hit.x, hit.y, hit.z, [0x5a2a7a, 0x3a1a5a, 0xffffff], 22, 4, 0.22, 2);
          this.floatText(`+${coins} coins`, hit.x, hit.y + 1, hit.z, "#ffe08a");
          if (!this.skyFoes.length) {
            const bonus = 40 * this.coinBoost();
            this.registry.set("coins", changeCoins(this.registry.get("coins"), bonus));
            playQuestComplete();
            this.toast(`🦅 You beat all the sky raiders! +${bonus} bonus coins!`, 3500, "#e0c8ff");
            this.nextSkyWave = now + 45_000 + Math.random() * 30_000;
          }
        }
      }
      if (hit || now > s.until) {
        this.worldGroup.remove(s.mesh);
        return false;
      }
      return true;
    });
    // Raiders circle round you, then swoop in to attack.
    for (const f of this.skyFoes) {
      f.phase += dt * 0.7;
      let tx = p.pos.x + Math.cos(f.phase) * 9;
      let tz = p.pos.z + Math.sin(f.phase) * 9;
      let speed = 10;
      if (!f.diving && now >= f.nextDive) f.diving = true;
      if (f.diving) {
        tx = p.pos.x;
        tz = p.pos.z;
        speed = 13;
        if (distance(f.x, f.z, p.pos.x, p.pos.z) < 1.6) {
          this.hurtPlayer(1, f.x, f.z, true);
          f.diving = false;
          f.nextDive = now + 3500 + Math.random() * 3000;
          f.phase += Math.PI;
        }
      }
      const dx = tx - f.x;
      const dz = tz - f.z;
      const d = Math.hypot(dx, dz) || 1;
      const step = Math.min(d, speed * dt);
      f.x += (dx / d) * step;
      f.z += (dz / d) * step;
      f.y += (p.elevation + 0.6 - f.y) * Math.min(1, dt * 2);
      f.g.position.set(f.x, f.y + Math.sin(now / 300 + f.phase) * 0.3, f.z);
      f.g.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(now / 90 + f.phase) * 0.7;
      f.wingL.rotation.z = flap;
      f.wingR.rotation.z = -flap;
    }
    if (this.skyFoes.length) this.invasionText(`🦅 SKY BATTLE · ${this.skyFoes.length} raider${this.skyFoes.length === 1 ? "" : "s"} left · SPACE = fireball`);
  }

  // --- Concert Night: every night from 7 PM a concert at the stage. Villagers come to dance, and YOU play the show! ---

  private static readonly SHOW_BEST_KEY = "greenmeadowShowBest";
  private stage?: {
    x: number; z: number; y: number; lights: THREE.Mesh[]; beams: THREE.Mesh[]; band: PersonRig[]; guitar: THREE.Group;
    seats: Array<{ x: number; y: number; z: number; npc?: Npc }>;
  };
  private concertFans: Npc[] = [];
  private showPlayedDay = -1;
  private rhythm?: {
    canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; start: number;
    notes: Array<{ lane: number; t: number; hit?: "perfect" | "good" | "miss" }>;
    score: number; combo: number; best: number; flash: string; flashAt: number; endAt?: number; pressedAt: number[];
  };

  private static showGrade(pct: number): string {
    return pct >= 90 ? "S ⭐" : pct >= 75 ? "A" : pct >= 55 ? "B" : "C";
  }

  private concertTime(): boolean {
    const m = getClock().minutes;
    return m >= 19 * 60 || m < 5 * 60; // all night long
  }
  /** Which night it is (after midnight still counts as the night before). */
  private static concertNight(): number {
    const c = getClock();
    return c.minutes < 5 * 60 ? c.day - 1 : c.day;
  }

  private placeStage() {
    const exclusions = getOpenGroundExclusions();
    const S = DEFAULT_SPAWN;
    const clear = (cx: number, cz: number) => {
      for (let tz = Math.floor(cz) - 4; tz <= Math.floor(cz) + 5; tz++) for (let tx = Math.floor(cx) - 5; tx <= Math.floor(cx) + 5; tx++) if (!isOpenGround(tx, tz, exclusions)) return false;
      for (let dz = -4; dz <= 5; dz += 1) for (let dx = -5; dx <= 5; dx += 1) if (this.collision.hits(cx + dx, cz + dz, 0.4)) return false;
      return true;
    };
    for (let r = 14; r <= 70; r += 2) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const x = Math.floor(S.x + Math.cos(a) * r) + 0.5;
        const z = Math.floor(S.y + Math.sin(a) * r) + 0.5;
        if (this.griffinHome && distance(x, z, this.griffinHome.x, this.griffinHome.z) < 9) continue;
        if (!clear(x, z)) continue;
        // Keep this spot free while the booths and games find theirs (so they all stay where they've always been).
        this.oldStageSpot = [this.collision.add(x, z - 3.2, 7.2, 0.4), ...[-3.42, 3.42].map((sx) => this.collision.add(x + sx, z - 0.4, 0.9, 0.8))];
        return;
      }
    }
  }
  /** Where the concert was before it moved. */
  private oldStageSpot: Solid[] = [];

  /** The concert field: a big stage with a band, room to dance, and bleachers full of people. */
  private placeNewStage() {
    for (const solid of this.oldStageSpot) solid.enabled = false;
    const S = DEFAULT_SPAWN;
    const spot = this.openSpotNear(S.x, S.y, 8, 6.5, 36, 90) ?? this.openSpotNear(S.x, S.y, 8, 6.5, 20, 90, true);
    if (!spot) return;
    const x = spot.x;
    const z = spot.z - 3;
    const y = groundHeightAt(x, z, 0);
    const g = new THREE.Group();
    const put = (w: number, h: number, d: number, color: number | THREE.Material, ox: number, oy: number, oz: number) => g.add(boxMesh(w, h, d, color, x + ox, y + oy, z + oz));
    // The stage.
    put(10, 0.5, 4, 0x5a3a22, 0, 0, -1.4);
    put(10.2, 4.4, 0.3, 0x2a1a3a, 0, 0, -3.5);
    put(10.6, 0.3, 0.3, 0x3a3a3e, 0, 4.7, -3.2);
    for (const sx of [-5.1, 5.1]) {
      put(0.3, 4.8, 0.3, 0x3a3a3e, sx, 0, -3.2);
      for (const h of [0.5, 1.7]) {
        put(1, 1.1, 0.8, 0x1a1a1a, sx * 0.9, h, -0.2);
        put(0.6, 0.6, 0.06, 0x5a5a5a, sx * 0.9, h + 0.25, 0.22);
      }
    }
    const lights: THREE.Mesh[] = [];
    const beams: THREE.Mesh[] = [];
    [0xff4a8a, 0x4ac8ff, 0xffd23a, 0x8aff6a, 0xc87aff].forEach((c, i) => {
      const l = boxMesh(0.45, 0.4, 0.45, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 }), x - 3.8 + i * 1.9, y + 4.3, z - 2.9);
      lights.push(l);
      g.add(l);
      if (i % 2) return;
      // A soft beam of light, hanging from its lamp.
      const geo = new THREE.ConeGeometry(0.9, 4, 12, 1, true);
      geo.translate(0, -2, 0);
      const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.copy(l.position);
      beam.userData.noOcclusion = true;
      beam.visible = false;
      beams.push(beam);
      g.add(beam);
    });
    const sign = textSign("🎤 CONCERT · every night at 7 PM", 5, 0.55, "#2a1a3a", "#ffd8f8");
    sign.position.set(x, y + 3.8, z - 3.3);
    g.add(sign);
    put(0.08, 1.2, 0.08, 0x9a9a9a, 0, 0.5, 0.1);
    put(0.16, 0.16, 0.16, 0x1a1a1a, 0, 1.7, 0.1);
    // The band: guitar, drums and keyboard.
    const band = [["villagerA", -2.6], ["villagerB", 0], ["girl", 2.6]].map(([look, ox]) => {
      const rig = buildPerson(look as "villagerA" | "villagerB" | "girl");
      rig.root.position.set(x + (ox as number), y + 0.5, z - 2.5);
      g.add(rig.root);
      return rig;
    });
    const guitar = new THREE.Group();
    guitar.add(boxMesh(0.5, 0.35, 0.12, 0xe84a3a), boxMesh(0.7, 0.1, 0.08, 0x3a2a1a, 0.5, 0.12, 0));
    guitar.position.set(x - 2.6, y + 1.05, z - 2.15);
    guitar.rotation.z = 0.35;
    g.add(guitar);
    for (const [ox, h, c] of [[-0.55, 0.45, 0xffd23a], [0.55, 0.45, 0xffd23a], [0, 0.6, 0xe84a3a]] as const) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, h, 12), mat(c));
      drum.position.set(x + ox, y + 0.5 + h / 2, z - 1.9);
      g.add(drum);
    }
    put(1.3, 0.12, 0.45, 0x1a1a1a, 2.6, 1.3, -1.95);
    put(1.1, 0.03, 0.2, 0xffffff, 2.6, 1.42, -1.85);
    for (const ox of [2.1, 3.1]) put(0.08, 0.8, 0.08, 0x5a5a5a, ox, 0.5, -1.95);
    this.collision.add(x, z - 2.5, 10.2, 2);
    for (const sx of [-4.6, 4.6]) this.collision.add(x + sx, z - 0.2, 1, 0.9);
    // The bleachers, facing the stage: three rows, with people in most of the seats.
    const seats: Array<{ x: number; y: number; z: number; npc?: Npc }> = [];
    const rng = new Rng("concert-crowd");
    for (let row = 0; row < 3; row++) {
      const top = 0.45 + row * 0.45;
      put(13, top, 0.95, row % 2 ? 0x9a7a5a : 0x8a6a4a, 0, 0, 6 + row * 0.95);
      put(13, 0.06, 0.4, [0xe84a8a, 0x4ab8e8, 0xffd23a][row], 0, top, 6.15 + row * 0.95);
      for (let i = 0; i < 9; i++) seats.push({ x: x - 5.6 + i * 1.4, y: y + top + 0.06, z: z + 6.1 + row * 0.95 });
    }
    this.collision.add(x, z + 6.95, 13, 2.85);
    const looks: Array<"villagerA" | "villagerB" | "girl"> = ["villagerA", "villagerB", "girl"];
    const lines = [
      ["I love this band!", "Press . to sit down with us!"],
      ["Best seats on the whole island!", "You can hear the music all night."],
      ["Are YOU going to play tonight?", "Walk up on the stage and press F!"],
      ["Shhh, this is my favorite song!", "La la laaa!"],
    ];
    seats.forEach((seat, i) => {
      if (i % 9 === 4 || (i * 7) % 5 < 2) return; // empty: one of these could be yours
      const npc = new Npc({ x: seat.x, y: seat.z, look: rng.pick(looks), name: Game.EXTRA_NAMES[(i * 5) % Game.EXTRA_NAMES.length], activity: "idle", lines: rng.pick(lines) }, this.worldGroup, 0, () => {});
      npc.seatY = seat.y - Game.SIT_DROP;
      npc.faceTowards(seat.x, z);
      seat.npc = npc;
      this.npcs.push(npc);
    });
    this.worldGroup.add(g);
    this.stage = { x, z, y, lights, beams, band, guitar, seats };
  }

  /** How far your feet go down when you sit (your legs stick out in front). */
  private static readonly SIT_DROP = 0.4;
  private sitting?: { seat: { x: number; y: number; z: number }; hp: number; back: { x: number; z: number } };

  /** Sitting on the concert bleachers: the . key sits you down, and . or walking gets you up. */
  private updateSitting() {
    const st = this.stage;
    if (!st) return;
    const p = this.player;
    const sit = this.sitting;
    const dot = this.input.justPressed("Period");
    if (sit) {
      const up = dot || this.input.isDown("KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space");
      const moved = distance(p.pos.x, p.pos.z, sit.seat.x, sit.seat.z) > 3; // warped away
      if (up || moved || p.isDead || p.hp < sit.hp || this.area !== "world") {
        this.sitting = undefined;
        p.rig.legL.rotation.x = 0;
        p.rig.legR.rotation.x = 0;
        this.input.consume("Period");
        if (!moved && this.area === "world") {
          p.setPosition(sit.back.x, sit.back.z);
          p.elevation = this.heightAt(sit.back.x, sit.back.z, 0);
          p.syncModel();
        }
        return;
      }
      sit.hp = p.hp;
      p.setPosition(sit.seat.x, sit.seat.z);
      p.elevation = sit.seat.y - Game.SIT_DROP;
      p.facing = { x: 0, z: -1 };
      p.syncModel();
      Game.sitPose(p.rig);
      this.setMessage(this.concertTime() ? "🎵 Enjoy the show! Press . (the dot key) or walk to get up" : "🎵 The music starts at 7 PM! Press . (the dot key) or walk to get up", 300);
      return;
    }
    if (this.area !== "world" || p.isDead || p.isSailing || p.isFlying || p.isRiding || p.jumpY > 0.1 || this.balloonRide || this.playRide) return;
    // Next to the bleachers: the closest empty seat.
    if (Math.abs(p.pos.x - st.x) > 7.8 || p.pos.z < st.z + 4 || p.pos.z > st.z + 10) return;
    const free = st.seats.filter((s) => !s.npc).sort((a, b) => distance(a.x, a.z, p.pos.x, p.pos.z) - distance(b.x, b.z, p.pos.x, p.pos.z))[0];
    if (!free) return;
    this.setMessage("💺 Press . (the dot key) to sit on the bleachers!", 300);
    if (!dot) return;
    this.input.consume("Period");
    this.sitting = { seat: free, hp: p.hp, back: { ...p.pos } };
    playPop();
  }

  private static sitPose(rig: PersonRig) {
    rig.legL.rotation.x = -1.45;
    rig.legR.rotation.x = -1.45;
    rig.body.position.y = 0;
  }

  /** The band plays and the crowd on the bleachers sways (only worked out when you're close enough to see). */
  private updateBand(on: boolean) {
    const st = this.stage;
    if (!st || distance(this.player.pos.x, this.player.pos.z, st.x, st.z) > 45) return;
    const now = this.now;
    st.beams.forEach((b, i) => {
      b.visible = on;
      b.rotation.set(-0.35 + Math.sin(now / 900 + i) * 0.15, 0, Math.sin(now / 700 + i * 2) * 0.45);
    });
    const beat = now / 250;
    st.band.forEach((rig, i) => {
      rig.root.position.y = st.y + 0.5 + (on ? Math.abs(Math.sin(beat / 2 + i)) * 0.08 : 0);
      rig.armL.rotation.x = on ? -1.1 + Math.sin(beat * (i === 1 ? 2 : 1)) * 0.35 : -0.9;
      rig.armR.rotation.x = on ? -1.1 - Math.sin(beat * (i === 1 ? 2 : 1)) * 0.35 : -0.9;
    });
    st.guitar.rotation.z = 0.35 + (on ? Math.sin(beat) * 0.06 : 0);
    st.seats.forEach((seat, i) => {
      if (!seat.npc) return;
      seat.npc.cheering = on && Math.sin(now / 1700 + i * 2.1) > 0.55;
      Game.sitPose(seat.npc.rig);
      seat.npc.rig.body.rotation.z = on ? Math.sin(beat / 2 + i * 0.3) * 0.07 : 0;
    });
  }

  private updateConcert() {
    const st = this.stage;
    if (!st) return;
    const p = this.player;
    const now = this.now;
    const on = this.concertTime() && this.area === "world";
    this.updateBand(on);
    this.updateSitting();
    // The lights flash during the concert.
    st.lights.forEach((l, i) => {
      ((l.material as THREE.MeshStandardMaterial)).emissiveIntensity = on ? 0.6 + Math.max(0, Math.sin(now / 180 + i * 1.3)) * 1.6 : 0.2;
    });
    // Villagers nearby come to watch and dance.
    if (on && !this.concertFans.length) {
      this.concertFans = this.npcs.filter((n) => n !== this.follower && n.activity === "wander" && !n.questId && !n.festive && distance(n.pos.x, n.pos.z, st.x, st.z) < 45).slice(0, 7);
      this.concertFans.forEach((n, i) => {
        // Dancing on the grass between the stage and the bleachers.
        n.follow = { x: st.x - 4.5 + i * 1.5, z: st.z + 2 + (i % 2) * 1.2, speed: 2.4 };
      });
    }
    for (const n of this.concertFans) {
      if (!on) break;
      if (n.follow && distance(n.pos.x, n.pos.z, n.follow.x, n.follow.z) < 2) n.cheering = !!this.rhythm || Math.sin(now / 600 + n.pos.x) > -0.3;
    }
    if (!on && this.concertFans.length) {
      for (const n of this.concertFans) {
        if (n !== this.follower) n.follow = undefined;
        n.cheering = false;
      }
      this.concertFans = [];
    }
    // Walk onto the stage to play the show!
    if (this.rhythm || p.isDead || p.isSailing || p.isFlying || this.sitting || Math.abs(p.pos.x - st.x) > 4 || Math.abs(p.pos.z - st.z) > 1.5) return;
    if (!on) {
      this.setMessage("🎤 The CONCERT starts at 7 PM! Come back tonight to play the show.", 300);
      return;
    }
    if (this.showPlayedDay === Game.concertNight()) {
      this.setMessage("🎤 What a show! Come back tomorrow night to play again.", 300);
      return;
    }
    this.setMessage("🎤 CONCERT NIGHT! Everyone's waiting for YOU. Press F to play the show!", 300);
    if (!this.input.justPressed("KeyF")) return;
    this.input.consume("KeyF");
    this.startRhythm();
  }

  private startRhythm() {
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", zIndex: "100000" });
    canvas.width = Math.round(window.innerWidth * Math.min(2, window.devicePixelRatio || 1));
    canvas.height = Math.round(window.innerHeight * Math.min(2, window.devicePixelRatio || 1));
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) canvas.addEventListener(ev, (e) => e.stopPropagation());
    document.body.appendChild(canvas);
    // The song: 56 notes on the beat, with a few quick pairs.
    const notes: Array<{ lane: number; t: number }> = [];
    let t = 2.2;
    let lane = 0;
    for (let i = 0; i < 56; i++) {
      lane = (lane + 1 + Math.floor(Math.random() * 3)) % 4;
      notes.push({ lane, t });
      t += i > 20 && i % 5 === 0 ? 0.25 : i > 40 && i % 3 === 0 ? 0.25 : 0.5;
    }
    this.rhythm = { canvas, ctx: canvas.getContext("2d")!, start: this.now, notes, score: 0, combo: 0, best: 0, flash: "", flashAt: 0, pressedAt: [0, 0, 0, 0] };
    this.player.clearAttackRequest();
  }

  /** Runs the concert rhythm game while it's on (the rest of the game waits). */
  private updateRhythm(_dt: number): boolean {
    const g = this.rhythm;
    if (!g) return false;
    const now = this.now;
    const input = this.input;
    const { canvas, ctx } = g;
    const W = canvas.width;
    const H = canvas.height;
    const t = (now - g.start) / 1000;
    const TRAVEL = 1.6;
    const lineY = H * 0.82;
    const keys = [["ArrowLeft", "KeyA"], ["ArrowDown", "KeyS"], ["ArrowUp", "KeyW"], ["ArrowRight", "KeyD"]];
    const freqs = [OCARINA_NOTES[0].freq, OCARINA_NOTES[2].freq, OCARINA_NOTES[4].freq, OCARINA_NOTES[5].freq];
    const colors = ["#ff5a8a", "#5ac8ff", "#8aff6a", "#ffd23a"];
    const arrows = ["⬅", "⬇", "⬆", "➡"];
    if (!g.endAt) {
      if (input.justPressed("Escape")) {
        input.consume("Escape");
        g.endAt = now;
      }
      keys.forEach((codes, lane) => {
        if (!codes.some((c) => input.justPressed(c))) return;
        for (const c of codes) input.consume(c);
        g.pressedAt[lane] = now;
        const n = g.notes.find((x) => !x.hit && x.lane === lane && Math.abs(x.t - t) < 0.22);
        if (!n) return;
        const off = Math.abs(n.t - t);
        n.hit = off < 0.09 ? "perfect" : "good";
        g.score += n.hit === "perfect" ? 100 : 50;
        g.combo++;
        g.best = Math.max(g.best, g.combo);
        g.flash = n.hit === "perfect" ? "PERFECT!" : "GOOD";
        g.flashAt = now;
        playOcarinaNote(freqs[lane], 0, 0.3);
      });
      for (const n of g.notes) if (!n.hit && t - n.t > 0.22) {
        n.hit = "miss";
        g.combo = 0;
        g.flash = "MISS";
        g.flashAt = now;
      }
      if (g.notes.every((n) => n.hit) && t > g.notes[g.notes.length - 1].t + 0.6) g.endAt = now;
      // The crowd claps along.
      if (Math.floor(t / 0.5) !== Math.floor((t - _dt) / 0.5) && t > 2) for (const f of this.concertFans) if (Math.random() < 0.3) f.cheering = true;
    }
    // Draw it.
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#1a0a2a");
    grad.addColorStop(1, "#3a1a4a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = `hsla(${(now / 20 + i * 45) % 360},90%,60%,0.12)`;
      ctx.beginPath();
      ctx.moveTo(W * (0.1 + i * 0.11), 0);
      ctx.lineTo(W * (0.05 + i * 0.11) + Math.sin(now / 700 + i) * W * 0.08, H);
      ctx.lineTo(W * (0.15 + i * 0.11) + Math.sin(now / 700 + i) * W * 0.08, H);
      ctx.fill();
    }
    const laneW = Math.min(W * 0.12, H * 0.16);
    const x0 = W / 2 - laneW * 2;
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x0 + l * laneW + 4, 0, laneW - 8, H);
      const lit = now - g.pressedAt[l] < 120;
      ctx.fillStyle = lit ? colors[l] : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.arc(x0 + l * laneW + laneW / 2, lineY, laneW * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.round(laneW * 0.35)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(arrows[l], x0 + l * laneW + laneW / 2, lineY);
    }
    for (const n of g.notes) {
      if (n.hit && n.hit !== "miss") continue;
      const y = lineY - ((n.t - t) / TRAVEL) * lineY;
      if (y < -laneW || y > H + laneW) continue;
      ctx.fillStyle = n.hit === "miss" ? "rgba(120,120,120,0.5)" : colors[n.lane];
      ctx.beginPath();
      ctx.arc(x0 + n.lane * laneW + laneW / 2, y, laneW * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(arrows[n.lane], x0 + n.lane * laneW + laneW / 2, y);
    }
    const total = g.notes.length * 100;
    const pct = Math.round((g.score / total) * 100);
    ctx.textAlign = "left";
    ctx.font = `bold ${Math.round(H * 0.035)}px 'Trebuchet MS', sans-serif`;
    ctx.fillStyle = "#ffe8ff";
    ctx.fillText(`🎤 CONCERT NIGHT · Score ${g.score} · Combo ${g.combo}`, W * 0.03, H * 0.06);
    ctx.font = `${Math.round(H * 0.024)}px 'Trebuchet MS', sans-serif`;
    ctx.fillText("Press the ARROW KEYS (or A S W D) when the notes reach the circles! · Esc to stop", W * 0.03, H * 0.11);
    if (t < 2) {
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.round(H * 0.08)}px 'Trebuchet MS', sans-serif`;
      ctx.fillText(t < 1 ? "READY..." : "ROCK ON! 🎸", W / 2, H * 0.4);
    }
    if (now - g.flashAt < 450 && g.flash) {
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.round(H * 0.06)}px 'Trebuchet MS', sans-serif`;
      ctx.fillStyle = g.flash === "MISS" ? "#ff8a8a" : g.flash === "GOOD" ? "#bfefff" : "#ffe08a";
      ctx.fillText(g.flash, W / 2, lineY - H * 0.2);
    }
    if (!g.endAt) return true;
    if (now - g.endAt < 2500) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, H * 0.3, W, H * 0.3);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffe08a";
      ctx.font = `bold ${Math.round(H * 0.07)}px 'Trebuchet MS', sans-serif`;
      ctx.fillText(`SHOW OVER! ${pct}% · GRADE ${Game.showGrade(pct)}`, W / 2, H * 0.42);
      ctx.font = `${Math.round(H * 0.035)}px 'Trebuchet MS', sans-serif`;
      ctx.fillText(`Best combo: ${g.best}`, W / 2, H * 0.52);
      return true;
    }
    canvas.remove();
    this.rhythm = undefined;
    const played = g.notes.some((n) => n.hit && n.hit !== "miss");
    if (!played) return true;
    this.showPlayedDay = Game.concertNight();
    const best = Number(localStorage.getItem(Game.SHOW_BEST_KEY) ?? "0");
    if (pct > best) localStorage.setItem(Game.SHOW_BEST_KEY, String(pct));
    const prize = (pct >= 90 ? 200 : pct >= 75 ? 120 : pct >= 55 ? 70 : 30) * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), prize));
    this.daily("concert");
    playQuestComplete();
    const st = this.stage;
    if (st && pct >= 75) for (let k = 0; k < 16; k++) this.fireworks.push({ at: this.now + k * 220, x: st.x + (Math.random() - 0.5) * 16, y: 9 + Math.random() * 6, z: st.z - 4 + (Math.random() - 0.5) * 8 });
    for (const f of this.concertFans) {
      f.cheering = true;
      if (pct >= 75) this.makeFriends(f, 1, true);
    }
    this.toast(`🎤 WHAT A SHOW! ${pct}% · Grade ${Game.showGrade(pct)}! The crowd goes wild! +${prize} coins${pct > best ? " 🏆 NEW BEST!" : ""}`, 6000, "#ffd8f8");
    return true;
  }

  // --- Volcano Escape: lava bombs rain down from the volcano. Dodge them for 60 seconds! ---

  private static readonly LAVA_TIME = 60_000;
  /** Fewest hits when you survived, plus one (so 0 means never done). */
  private static readonly LAVA_BEST_KEY = "greenmeadowLavaBest";
  private lavaGame?: { go: number; until: number; hits: number; nextBomb: number; bombs: Array<{ x: number; z: number; at: number; from: number; ring: THREE.Mesh; ball: THREE.Mesh }> };
  private lavaRingGeo?: THREE.RingGeometry;
  private lavaBallGeo?: THREE.SphereGeometry;

  private lavaSpot?: { x: number; z: number };
  private lavaStart(): { x: number; z: number } | undefined {
    return this.lavaSpot;
  }

  private updateLavaDodge() {
    const v = this.volcano;
    const start = this.lavaStart();
    if (!v || !start) return;
    const p = this.player;
    const now = this.now;
    const g = this.lavaGame;
    if (!g) {
      if (this.area !== "world" || this.invasion || this.fishDerby || p.isDead || p.isSailing || p.isFlying || distance(p.pos.x, p.pos.z, start.x, start.z) > 2) return;
      this.setMessage("🌋 VOLCANO ESCAPE: lava bombs will rain down! Watch for the red circles and RUN out of them. Survive 60 seconds! Press F", 300);
      if (!this.input.justPressed("KeyF")) return;
      this.input.consume("KeyF");
      this.lavaGame = { go: now + 3000, until: now + 3000 + Game.LAVA_TIME, hits: 0, nextBomb: now + 3000, bombs: [] };
      playQuestComplete();
      return;
    }
    const secs = Math.max(0, Math.ceil((g.until - now) / 1000));
    if (now < g.go) this.invasionText(`🌋 VOLCANO ESCAPE<br>Get ready... ${Math.ceil((g.go - now) / 1000)}`);
    else this.invasionText(`🌋 VOLCANO ESCAPE · ⏱ ${secs}s<br>💥 Hits: ${g.hits} · Stay out of the red circles!`);
    // Drop bombs: faster and faster, many aimed right at you.
    if (now >= g.go && now < g.until && now >= g.nextBomb) {
      const part = (now - g.go) / Game.LAVA_TIME;
      g.nextBomb = now + 850 - part * 520;
      const count = part > 0.6 ? 2 : 1;
      this.lavaRingGeo ??= new THREE.RingGeometry(0.75, 1.15, 20);
      this.lavaBallGeo ??= new THREE.SphereGeometry(0.4, 8, 6);
      for (let i = 0; i < count; i++) {
        const aimed = Math.random() < 0.55;
        const a = Math.random() * Math.PI * 2;
        const r = aimed ? Math.random() * 1.5 : 2 + Math.random() * 7;
        const x = p.pos.x + Math.cos(a) * r;
        const z = p.pos.z + Math.sin(a) * r;
        const ring = new THREE.Mesh(this.lavaRingGeo, new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, groundHeightAt(x, z, 0) + 0.06, z);
        const ball = new THREE.Mesh(this.lavaBallGeo, mat(0xff6a1a, { emissive: 0xff4a0a, emissiveIntensity: 1.2 }));
        this.worldGroup.add(ring, ball);
        g.bombs.push({ x, z, at: now + 1200, from: now, ring, ball });
      }
    }
    // Bombs fly in an arc from the crater, then SPLASH.
    g.bombs = g.bombs.filter((b) => {
      const t = Math.min(1, (now - b.from) / (b.at - b.from));
      b.ball.position.set(v.x + (b.x - v.x) * t, v.topY + (groundHeightAt(b.x, b.z, 0) - v.topY) * t + Math.sin(t * Math.PI) * 6, v.z + (b.z - v.z) * t);
      (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.5 * Math.abs(Math.sin(now / 90));
      b.ring.scale.setScalar(0.6 + t * 0.4);
      if (now < b.at) return true;
      this.worldGroup.remove(b.ring, b.ball);
      (b.ring.material as THREE.Material).dispose();
      this.juice.burst(this.worldScene, b.x, 0.4, b.z, [0xff4a0a, 0xffa83a, 0x3a302c], 14, 3, 0.2, 1.6);
      if (!p.isDead && distance(p.pos.x, p.pos.z, b.x, b.z) < 1.15) {
        g.hits++;
        this.hurtPlayer(1, b.x, b.z);
        this.floatText("🔥 OUCH!", p.pos.x, 2.6, p.pos.z, "#ff8a5a");
      }
      return false;
    });
    const ranAway = distance(p.pos.x, p.pos.z, v.x, v.z) > 22 || p.isSailing || p.isFlying || this.area !== "world";
    if (now < g.until && !p.isDead && !ranAway) return;
    if (now < g.until + 1300 && !p.isDead && !ranAway) return; // let the last bombs land
    for (const b of g.bombs) this.worldGroup.remove(b.ring, b.ball);
    this.lavaGame = undefined;
    this.invasionText(undefined);
    if (p.isDead || ranAway) {
      this.toast(ranAway ? "🌋 You ran away from the volcano! Try again." : "🌋 The lava got you! Try again.", 4000);
      return;
    }
    const best = Number(localStorage.getItem(Game.LAVA_BEST_KEY) ?? "0");
    if (!best || g.hits + 1 < best) localStorage.setItem(Game.LAVA_BEST_KEY, String(g.hits + 1));
    const prize = Math.max(20, 160 - g.hits * 20) * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), prize));
    if (g.hits === 0) this.giveFurniture();
    this.daily("lava");
    playQuestComplete();
    this.toast(`🌋 YOU ESCAPED THE VOLCANO! ${g.hits === 0 ? "🥇 NOT ONE HIT! " : `${g.hits} hit${g.hits === 1 ? "" : "s"}. `}+${prize} coins${g.hits === 0 ? " + a piece of 🪑 FURNITURE!" : ""}`, 6000, "#ffc8a0");
  }

  // --- The Fishing Tournament: 3 minutes to catch the BIGGEST fish, against 3 villagers ---

  private static readonly DERBY_TIME = 180_000;
  private static readonly DERBY_PRICE = 10;
  private static readonly DERBY_BEST_KEY = "greenmeadowBiggestFish";
  private derbyBooth?: { x: number; z: number };
  private fishDerby?: { start: number; until: number; best: number; bestName: string; caught: number; rivals: Array<{ name: string; best: number; goal: number; nextAt: number }> };

  private placeFishDerby() {
    const exclusions = getOpenGroundExclusions();
    const S = DEFAULT_SPAWN;
    const nearWater = (x: number, z: number) => {
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (isWaterTile(Math.floor(x) + dx, Math.floor(z) + dz)) return true;
      return false;
    };
    const clear = (cx: number, cz: number) => {
      for (let tz = Math.floor(cz) - 1; tz <= Math.floor(cz) + 2; tz++) for (let tx = Math.floor(cx) - 1; tx <= Math.floor(cx) + 1; tx++) {
        if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || isBridgeTile(tx, tz)) return false;
      }
      if (!isOpenGround(Math.floor(cx), Math.floor(cz), exclusions) && groundHeightAt(cx, cz, 0) > 0.5) return false;
      for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 1; dx++) if (this.collision.hits(cx + dx, cz + dz, 0.4)) return false;
      return true;
    };
    for (let r = 8; r <= 70; r += 2) {
      for (let k = 0; k < 32; k++) {
        const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 16);
        const x = Math.floor(S.x + Math.cos(a) * r) + 0.5;
        const z = Math.floor(S.y + Math.sin(a) * r) + 0.5;
        if (!nearWater(x, z) || !clear(x, z)) continue;
        const g = new THREE.Group();
        g.add(Game.placed(boxMesh(2.2, 0.9, 1, 0x9a6438), x, 0, z));
        g.add(Game.placed(boxMesh(2.4, 0.12, 1.2, 0x5e3a1e), x, 0.9, z));
        for (const sx of [-1, 1]) g.add(Game.placed(boxMesh(0.14, 2.4, 0.14, 0x5e3a1e), x + sx * 1.1, 0, z));
        g.add(Game.placed(boxMesh(2.6, 0.5, 1.4, 0x3a9ae8), x, 2.3, z));
        g.add(Game.placed(boxMesh(0.7, 0.7, 0.7, 0x7a5a32), x + 1.6, 0, z + 0.3));
        g.add(Game.placed(boxMesh(0.5, 0.18, 0.2, 0x8ad8e8), x + 1.6, 0.72, z + 0.3));
        const sign = textSign("🎣 FISHING TOURNAMENT · F", 3.2, 0.5, "#1a3a5a", "#ffffff");
        sign.position.set(x, 3.2, z + 0.72);
        g.add(sign);
        this.worldGroup.add(g);
        this.collision.add(x, z, 2.2, 1);
        this.derbyBooth = { x, z: z + 1.1 };
        return;
      }
    }
  }

  private static fishName(cm: number): string {
    return cm >= 90 ? "🐋 GIANT MARLIN" : cm >= 70 ? "🐟 Tuna" : cm >= 50 ? "🐠 Salmon" : cm >= 30 ? "🐡 Trout" : "🐟 Minnow";
  }

  /** You caught fish: in a tournament, each one gets measured. Sea fish grow bigger! */
  private derbyCatch(count: number, sea: boolean) {
    const d = this.fishDerby;
    if (!d) return;
    for (let i = 0; i < count; i++) {
      const cm = Math.round(8 + Math.pow(Math.random(), 1.6) * (sea ? 92 : 62) + (sea ? 6 : 0));
      d.caught++;
      const p = this.player;
      this.floatText(`📏 ${cm} cm ${Game.fishName(cm)}`, p.pos.x, 2.8, p.pos.z, "#bfefff", 2200);
      if (cm > d.best) {
        d.best = cm;
        d.bestName = Game.fishName(cm);
        this.toast(`🎣 NEW BEST: a ${cm} cm ${d.bestName}!`, 2500, "#bfefff");
      }
    }
  }

  private updateFishDerby() {
    const booth = this.derbyBooth;
    if (!booth) return;
    const p = this.player;
    const now = this.now;
    const d = this.fishDerby;
    if (!d) {
      if (this.area !== "world" || this.invasion || p.isDead || p.isSailing || p.isFlying || distance(p.pos.x, p.pos.z, booth.x, booth.z) > 1.8) return;
      const record = Number(localStorage.getItem(Game.DERBY_BEST_KEY) ?? "0");
      this.setMessage(`🎣 FISHING TOURNAMENT: catch the BIGGEST fish in 3 minutes! Beat 3 villagers. Sea fish grow bigger! ${Game.DERBY_PRICE} coins · Press F${record ? ` (Your biggest ever: ${record} cm)` : ""}`, 300);
      if (!this.input.justPressed("KeyF")) return;
      this.input.consume("KeyF");
      if (getCoins(this.registry.get("coins")) < Game.DERBY_PRICE) {
        this.toast(`🎣 You need ${Game.DERBY_PRICE} coins to enter.`, 2500);
        return;
      }
      this.registry.set("coins", changeCoins(this.registry.get("coins"), -Game.DERBY_PRICE));
      const names = ["Old Finn", "Marina", "Gill"];
      const rivals = names.map((name, i) => ({ name, best: 0, goal: Math.round(35 + Math.random() * 30 + i * 8), nextAt: now + 8000 + Math.random() * 15000 }));
      this.fishDerby = { start: now, until: now + Game.DERBY_TIME, best: 0, bestName: "", caught: 0, rivals };
      playQuestComplete();
      this.toast("🎣 THE TOURNAMENT STARTS NOW! Fish in ponds or the sea (sea fish are bigger). Biggest fish wins!", 5000, "#bfefff");
      return;
    }
    // The villagers catch fish too, and get bigger ones as time goes on.
    for (const r of d.rivals) {
      if (now < r.nextAt) continue;
      r.nextAt = now + 12000 + Math.random() * 18000;
      const part = Math.min(1, (now - d.start) / Game.DERBY_TIME);
      const cm = Math.round(r.goal * (0.4 + 0.6 * part) * (0.85 + Math.random() * 0.15));
      if (cm > r.best) {
        r.best = cm;
        this.toast(`🎣 ${r.name} caught a ${cm} cm fish!`, 2200, "#d8f0ff");
      }
    }
    const table = [{ name: "You", best: d.best }, ...d.rivals].sort((a, b) => b.best - a.best);
    const secs = Math.max(0, Math.ceil((d.until - now) / 1000));
    if (now < d.until) {
      this.invasionText(`🎣 FISHING TOURNAMENT · ⏱ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}<br><span style="font-size:13px">${table.map((t, i) => `${i + 1}. ${t.name === "You" ? "<b style='color:#ffe08a'>You</b>" : t.name}: ${t.best} cm`).join(" · ")}</span>`);
      return;
    }
    // Time's up!
    this.fishDerby = undefined;
    this.invasionText(undefined);
    const place = table.findIndex((t) => t.name === "You") + 1;
    if (d.best === 0) {
      this.toast("🎣 Time's up! You didn't catch any fish this time. Find bubbles in a pond, or cast into the sea!", 5000);
      return;
    }
    const record = Number(localStorage.getItem(Game.DERBY_BEST_KEY) ?? "0");
    if (d.best > record) localStorage.setItem(Game.DERBY_BEST_KEY, String(d.best));
    const prize = [200, 100, 50, 10][place - 1] * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), prize));
    if (place === 1) this.giveFurniture();
    this.daily("fishDerby");
    playQuestComplete();
    this.juice.burst(this.worldScene, p.pos.x, 2, p.pos.z, [0x3a9ae8, 0xffffff, 0xffd23a], 30, 4, 0.22, 3);
    this.toast(`🎣 TOURNAMENT OVER! Your biggest: ${d.best} cm ${d.bestName}. You came ${["1st 🥇", "2nd 🥈", "3rd 🥉", "4th"][place - 1]}! +${prize} coins${place === 1 ? " + a piece of 🪑 FURNITURE!" : ""}${d.best > record ? " 🏆 YOUR BIGGEST FISH EVER!" : ""}`, 7000, "#bfefff");
  }

  // --- Monster Invasions: now and then monsters attack the village you're in. Beat 3 waves to save it! ---

  private static readonly INVASION_LIMIT = 240_000;
  private nextInvasionAt = 6 * 60_000;
  private invasion?: { name: string; x: number; z: number; wave: number; nextWaveAt: number; until: number; foes: Enemy[]; folk: Npc[] };
  private invasionEl?: HTMLDivElement;
  private cheerUntil = 0;
  private cheerers: Npc[] = [];

  private invasionText(html?: string) {
    if (!this.invasionEl) {
      const el = document.createElement("div");
      Object.assign(el.style, {
        position: "fixed", top: "150px", left: "50%", transform: "translateX(-50%)", zIndex: "25", pointerEvents: "none",
        background: "rgba(90,15,15,.85)", border: "2px solid #ff6a5a", borderRadius: "10px", padding: "5px 14px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", fontWeight: "900", fontSize: "15px", color: "#fff0e8", textAlign: "center",
      });
      document.body.appendChild(el);
      this.invasionEl = el;
    }
    this.invasionEl.style.display = html ? "block" : "none";
    if (html && this.invasionEl.innerHTML !== html) this.invasionEl.innerHTML = html;
  }

  private spawnInvaders(inv: NonNullable<Game["invasion"]>) {
    const count = [4, 6, 8][inv.wave - 1];
    const kinds: EnemyKind[] = inv.wave === 3 ? ["goblin", "spider", "orc"] : ["goblin", "spider"];
    for (let i = 0, tries = 0; i < count && tries < 200; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 11 + Math.random() * 6;
      const x = inv.x + Math.cos(a) * r;
      const z = inv.z + Math.sin(a) * r;
      const tx = Math.floor(x);
      const tz = Math.floor(z);
      if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || isBridgeTile(tx, tz) || this.collision.hits(x, z, 0.6)) continue;
      const e = new Enemy(x, z, kinds[i % kinds.length]);
      e.enrage();
      this.enemies.push(e);
      this.worldGroup.add(e.root);
      inv.foes.push(e);
      this.juice.burst(this.worldScene, x, 0.6, z, [0x6a2a8a, 0x2a2a2a], 10, 2.5, 0.18, 1.5);
      i++;
    }
  }

  private updateInvasion() {
    const p = this.player;
    const now = this.now;
    if (this.cheerers.length && now > this.cheerUntil) {
      for (const n of this.cheerers) n.cheering = false;
      this.cheerers = [];
    }
    const inv = this.invasion;
    if (!inv) {
      this.invasionText(undefined);
      if (now < this.nextInvasionAt || this.area !== "world" || p.isDead || p.isSailing || p.isFlying || this.chat || this.boatRace || this.fishDerby || this.lavaGame || this.horseRace || this.tentGame || this.festGame || this.miniGame) return;
      this.nextInvasionAt = now + 60_000;
      const isl = islandAt(p.pos.x, p.pos.z);
      const folk = this.npcs.filter((n) => distance(n.pos.x, n.pos.z, p.pos.x, p.pos.z) < 25);
      if (!isl || folk.length < 3) return;
      this.nextInvasionAt = now + (12 + Math.random() * 8) * 60_000;
      const x = folk.reduce((t, n) => t + n.pos.x, 0) / folk.length;
      const z = folk.reduce((t, n) => t + n.pos.z, 0) / folk.length;
      this.invasion = { name: isl.name, x, z, wave: 0, nextWaveAt: now + 4000, until: now + Game.INVASION_LIMIT, foes: [], folk };
      playHit();
      this.juice.shake(0.3);
      this.toast(`⚠️⚔️ MONSTER INVASION! Monsters are attacking ${isl.name}! Beat all 3 waves to save the village!`, 6000, "#ffb0a0");
      return;
    }
    const left = inv.foes.filter((e) => !e.dead).length;
    const secs = Math.max(0, Math.ceil((inv.until - now) / 1000));
    if (p.isDead || now > inv.until) {
      this.invasion = undefined;
      for (const e of inv.foes) if (!e.dead) e.invader = false;
      this.invasionText(undefined);
      this.toast(`😢 The monsters took over ${inv.name}'s fields... They'll be back. Be ready next time!`, 5000);
      return;
    }
    if (inv.wave === 0 || (left === 0 && inv.wave < 3)) {
      if (inv.wave > 0 && inv.nextWaveAt < now) {
        inv.nextWaveAt = now + 3000;
        playPop(true);
        this.toast(`⚔️ Wave ${inv.wave} beaten! Here comes wave ${inv.wave + 1}...`, 2500, "#ffd8a0");
      }
      if (now >= inv.nextWaveAt) {
        inv.wave++;
        this.spawnInvaders(inv);
        inv.nextWaveAt = Infinity;
      }
      this.invasionText(`⚔️ MONSTER INVASION · ${inv.name}<br>Get ready! Wave ${inv.wave + 1} of 3 coming... · ⏱ ${secs}s`);
      return;
    }
    if (left > 0) {
      this.invasionText(`⚔️ MONSTER INVASION · ${inv.name}<br>Wave ${inv.wave}/3 · 👹 ${left} monster${left === 1 ? "" : "s"} left · ⏱ ${secs}s`);
      return;
    }
    // All 3 waves beaten: the village is saved!
    this.invasion = undefined;
    this.invasionText(undefined);
    const prize = 150 * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), prize));
    this.inventory = { ...this.inventory, goldenApple: this.inventory.goldenApple + 1 };
    this.daily("invasion");
    localStorage.setItem("greenmeadowInvasionsSaved", String(Number(localStorage.getItem("greenmeadowInvasionsSaved") ?? "0") + 1));
    playQuestComplete();
    for (let k = 0; k < 12; k++) this.fireworks.push({ at: now + k * 250, x: inv.x + (Math.random() - 0.5) * 24, y: 9 + Math.random() * 6, z: inv.z + (Math.random() - 0.5) * 24 });
    for (const n of inv.folk) {
      n.cheering = true;
      this.makeFriends(n, 2, true);
      this.floatText("🎉", n.pos.x, 2.4, n.pos.z, "#ffe08a", 2500);
    }
    this.cheerers = inv.folk;
    this.cheerUntil = now + 6000;
    this.toast(`🏆 YOU SAVED ${inv.name.toUpperCase()}! The villagers cheer! +${prize} coins and a 🍏 golden apple. Everyone likes you more! 💖`, 7000, "#ffe08a");
  }

  // --- The Boat Race: out on the sea south of the Starter Village. Sail through the buoy gates, 2 laps, against 3 rival boats! ---

  private static readonly BOAT_GATES = 12;
  private static readonly BOAT_LAPS = 2;
  private static readonly BOAT_LIMIT = 150_000;
  private static readonly BOAT_PRICE = 10;
  private static readonly BOAT_BEST_KEY = "greenmeadowBoatRaceBest";
  private boatCourse?: {
    cx: number; cz: number; a: number; b: number;
    start: { x: number; z: number };
    marker: THREE.Mesh;
    rivals: Array<{ group: THREE.Group; name: string; lane: number; speed: number; prog: number; finished: number }>;
  };
  private boatLastNow = 0;
  private boatRace?: { go: number; gate: number; lap: number; finishedAt?: number };

  private boatPoint(t: number, lane = 0) {
    const c = this.boatCourse!;
    return { x: c.cx + Math.cos(t) * (c.a + lane), z: c.cz + Math.sin(t) * (c.b + lane) };
  }

  private placeBoatRace() {
    const cx = 771, cz = 907, a = 45, b = 26;
    const group = new THREE.Group();
    const buoyMat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: 0.25 });
    const red = buoyMat(0xe8403a), white = buoyMat(0xf4f4f4), gold = buoyMat(0xffd23a);
    const body = new THREE.CylinderGeometry(0.45, 0.6, 1.2, 8);
    const top = new THREE.SphereGeometry(0.32, 8, 6);
    this.boatCourse = { cx, cz, a, b, start: { x: cx + a + 9, z: cz }, marker: new THREE.Mesh(), rivals: [] };
    for (let k = 0; k < Game.BOAT_GATES; k++) {
      const t = (k / Game.BOAT_GATES) * Math.PI * 2;
      for (const side of [-5, 5]) {
        const pt = this.boatPoint(t, side);
        const m = new THREE.Mesh(body, k === 0 ? gold : side < 0 ? red : white);
        m.position.set(pt.x, -0.3, pt.z);
        group.add(m);
        const cap = new THREE.Mesh(top, k === 0 ? white : gold);
        cap.position.set(pt.x, 0.4, pt.z);
        group.add(cap);
      }
    }
    // The start line banner between the two gold buoys.
    const s0 = this.boatPoint(0, 0);
    const banner = textSign("🏁 START / FINISH 🏁", 9, 0.9, "#1a1a1a", "#ffe08a");
    banner.position.set(s0.x, 3.2, s0.z);
    banner.rotation.y = Math.PI / 2;
    group.add(banner);
    for (const side of [-5, 5]) group.add(Game.placed(boxMesh(0.25, 3.8, 0.25, 0xf4f4f4), s0.x + side, -0.4, s0.z));
    // The raft where the race starts: sail up to it and press F.
    const st = this.boatCourse.start;
    group.add(Game.placed(boxMesh(3.2, 0.35, 3.2, 0x9a6438), st.x, -0.45, st.z));
    group.add(Game.placed(boxMesh(0.2, 3.4, 0.2, 0x5e3a1e), st.x, -0.1, st.z));
    group.add(Game.placed(boxMesh(1.4, 0.8, 0.08, 0x3a9ae8), st.x + 0.75, 2.3, st.z));
    const sign = textSign("⛵ BOAT RACE · sail here, press F", 4.2, 0.55, "#1a3a5a", "#ffffff");
    sign.position.set(st.x, 3.6, st.z);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);
    this.collision.add(st.x, st.z, 3.2, 3.2);
    // The glowing ring that shows which gate is next.
    const marker = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.25, 8, 28), new THREE.MeshBasicMaterial({ color: 0x5affd8, transparent: true, opacity: 0.8 }));
    marker.visible = false;
    group.add(marker);
    this.boatCourse.marker = marker;
    // Three rival sailors.
    const rivals: Array<[string, number]> = [["Captain Coral", 0xe8403a], ["Sailor Sam", 0x3a7ae8], ["Speedy Pip", 0x5ad85a]];
    rivals.forEach(([name, color], i) => {
      const g = new THREE.Group();
      g.add(buildBoat().root);
      g.add(Game.placed(boxMesh(0.55, 0.6, 0.4, color), 0, -0.2, -0.85));
      g.add(Game.placed(boxMesh(0.42, 0.42, 0.42, 0xf0c8a0), 0, 0.42, -0.85));
      const tag = textSign(name, 2.4, 0.4, "#000000", "#ffffff");
      tag.position.set(0, 1.6, -0.85);
      g.add(tag);
      g.visible = false;
      group.add(g);
      this.boatCourse!.rivals.push({ group: g, name, lane: [-2.5, 0, 2.5][i], speed: [0.8, 0.86, 0.92][i], prog: 0, finished: 0 });
    });
    this.worldGroup.add(group);
  }

  private updateBoatRace(): boolean {
    const c = this.boatCourse;
    if (!c) return false;
    const p = this.player;
    const now = this.now;
    const race = this.boatRace;
    const full = Game.BOAT_LAPS * Math.PI * 2;
    if (!race) {
      if (!p.isSailing || this.area !== "world" || distance(p.pos.x, p.pos.z, c.start.x, c.start.z) > 6) return false;
      const best = Number(localStorage.getItem(Game.BOAT_BEST_KEY) ?? "0");
      this.setMessage(`⛵ BOAT RACE! Race 3 sailors 2 laps round the buoys. Sail through every gate (follow the glowing ring)! Costs ${Game.BOAT_PRICE} coins. Press F!${best ? ` (Best: ${(best / 1000).toFixed(1)}s)` : ""}`, 300);
      if (!this.input.justPressed("KeyF")) return true;
      this.input.consume("KeyF");
      const coins = getCoins(this.registry.get("coins"));
      if (coins < Game.BOAT_PRICE) {
        this.toast(`⛵ You need ${Game.BOAT_PRICE} coins to race.`, 2500);
        return true;
      }
      this.registry.set("coins", changeCoins(this.registry.get("coins"), -Game.BOAT_PRICE));
      this.boatRace = { go: now + 3000, gate: 1, lap: 0 };
      this.boatLastNow = now;
      for (const r of c.rivals) {
        r.prog = -0.04;
        r.finished = 0;
        r.group.visible = true;
      }
      playQuestComplete();
      return true;
    }
    // Everyone lines up, 3, 2, 1...
    const going = now >= race.go;
    if (!going) {
      const sp = this.boatPoint(-0.04, 0);
      p.setPosition(sp.x, sp.z);
      p.facing = { x: 0, z: 1 };
      this.festHudText(`⛵ BOAT RACE · ${Math.ceil((race.go - now) / 1000)}...`);
    } else if (now - race.go < 900) this.festHudText("⛵ GO GO GO! ⛵");
    // The rivals sail round (a little faster or slower now and then, so it's a real race).
    const dt = Math.min(0.05, Math.max(0, (now - (this.boatLastNow || now)) / 1000));
    this.boatLastNow = now;
    for (const r of c.rivals) {
      if (going && r.prog < full) {
        const t = r.prog;
        const along = Math.hypot((c.a + r.lane) * Math.sin(t), (c.b + r.lane) * Math.cos(t));
        const v = p.sailSpeed * r.speed * (1 + Math.sin(now / 1700 + r.lane) * 0.06);
        r.prog = Math.min(full, r.prog + (v * dt) / along);
        if (r.prog >= full && !r.finished) r.finished = now;
      }
      const pt = this.boatPoint(r.prog, r.lane);
      const ahead = this.boatPoint(r.prog + 0.05, r.lane);
      r.group.position.set(pt.x, Math.sin(now / 400 + r.lane) * 0.05, pt.z);
      r.group.rotation.y = Math.atan2(ahead.x - pt.x, ahead.z - pt.z);
    }
    // Your gates, in order.
    const gt = (race.gate % Game.BOAT_GATES) / Game.BOAT_GATES * Math.PI * 2;
    const g = this.boatPoint(gt, 0);
    c.marker.visible = true;
    c.marker.position.set(g.x, 1.2 + Math.sin(now / 250) * 0.2, g.z);
    c.marker.rotation.y = Math.atan2(-c.a * Math.sin(gt), c.b * Math.cos(gt));
    if (going && distance(p.pos.x, p.pos.z, g.x, g.z) < 6.5) {
      playPop(true);
      if (race.gate % Game.BOAT_GATES === 0) {
        race.lap++;
        if (race.lap < Game.BOAT_LAPS) this.toast("⛵ LAP 1 DONE! One more lap!", 1800, "#bfefff");
      }
      race.gate++;
    }
    // Where you are in the race.
    const ang = Math.atan2((p.pos.z - c.cz) / c.b, (p.pos.x - c.cx) / c.a);
    const lastGate = ((race.gate - 1) / Game.BOAT_GATES) * Math.PI * 2;
    let d = ang - (lastGate % (Math.PI * 2));
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const mine = lastGate + Math.max(-0.3, Math.min((Math.PI * 2) / Game.BOAT_GATES + 0.3, d));
    const done = race.lap >= Game.BOAT_LAPS;
    const place = 1 + c.rivals.filter((r) => (done ? r.finished && r.finished < (race.finishedAt ?? now) : r.prog > mine)).length;
    const time = now - race.go;
    const nth = ["1st 🥇", "2nd 🥈", "3rd 🥉", "4th"][place - 1];
    if (going && now - race.go >= 900 && !done) this.festHudText(`⛵ BOAT RACE · Lap ${Math.min(race.lap + 1, Game.BOAT_LAPS)}/${Game.BOAT_LAPS} · You're ${nth} · ⏱ ${(time / 1000).toFixed(1)}s`);
    const outOfBoat = !p.isSailing;
    if (!done && time < Game.BOAT_LIMIT && !outOfBoat && !p.isDead) return true;
    // Race over.
    this.boatRace = undefined;
    c.marker.visible = false;
    for (const r of c.rivals) r.group.visible = false;
    this.festHudText(undefined);
    if (!done) {
      this.toast(outOfBoat ? "⛵ You got out of your boat! Race over." : "⛵ Out of time! Follow the glowing ring through every gate. Try again!", 4500);
      return false;
    }
    race.finishedAt = now;
    const best = Number(localStorage.getItem(Game.BOAT_BEST_KEY) ?? "0");
    const record = !best || time < best;
    if (record) localStorage.setItem(Game.BOAT_BEST_KEY, String(time));
    const bestPlace = Number(localStorage.getItem("greenmeadowBoatBestPlace") ?? "9");
    if (place < bestPlace) localStorage.setItem("greenmeadowBoatBestPlace", String(place));
    const prize = [200, 100, 50, 20][place - 1] * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), prize));
    if (place === 1) this.giveFurniture();
    this.daily("boatRace");
    playQuestComplete();
    this.juice.burst(this.worldScene, p.pos.x, 2, p.pos.z, [0xffd23a, 0x4ab8ff, 0xffffff], 30, 4, 0.22, 3);
    this.toast(`⛵ You came ${nth}! +${prize} coins${place === 1 ? " + a piece of 🪑 FURNITURE!" : ""} · ${(time / 1000).toFixed(1)}s${record ? " 🏆 NEW RECORD!" : ""}`, 6000, "#bfefff");
    return true;
  }

  // --- Tent games: every carnival tent is a little game. 10 tickets to play, and you win a prize ---

  private static readonly TENT_PRICE = 10;
  private tentGame?: {
    tent: { x: number; z: number; label: string; kind: "aim" | "mash" | "pick" | "simon" | "quick" };
    kind: "aim" | "mash" | "pick" | "simon" | "quick";
    start: number;
    /** simon: the colors to copy, how many you've copied, and which round. quick: when the light goes green, and your best time. */
    seq: number[]; copied: number; round: number; showing: boolean; greenAt: number; best: number; tries: number;
    /** aim: throws left, points, and when this throw's marker started moving. */
    throws: number; points: number; throwStart: number; flash: string;
    /** mash: how many times you pressed F. */
    presses: number;
    el?: HTMLDivElement;
  };

  /** What each kind of tent game is called (shown on the front of the counter). */
  private static readonly TENT_GAME_NAMES = { aim: "🎯 AIM GAME", mash: "💪 TAP FAST", pick: "🎁 PICK A BOX", simon: "🧠 MEMORY GAME", quick: "⚡ QUICK DRAW" } as const;
  private static readonly SIMON_COLORS = [["🟥", "#e8403a"], ["🟦", "#3a7ae8"], ["🟩", "#3aa85a"], ["🟨", "#e8c83a"]] as const;

  private static readonly TENT_PRIZES: Record<"great" | "good" | "ok" | "none", Array<{ name: string; item?: InventoryItemId; coins?: number }>> = {
    great: [{ name: "a GOLDEN APPLE 🍏", item: "goldenApple" }, { name: "a DIAMOND 💎", item: "diamond" }, { name: "a bag of 40 coins 💰", coins: 40 }, { name: "a STRENGTH POTION 💪", item: "strengthPotion" }],
    good: [{ name: "a heal potion ❤️", item: "healPotion" }, { name: "a speed potion ⚡", item: "speedPotion" }, { name: "20 coins 🪙", coins: 20 }],
    ok: [{ name: "a yummy treat 🍬", item: "food" }, { name: "a candy apple 🍎", item: "apple" }, { name: "8 coins 🪙", coins: 8 }],
    none: [{ name: "a little lollipop 🍭 (better luck next time!)", item: "food" }],
  };

  private tentPrize(tier: "great" | "good" | "ok" | "none") {
    this.daily("tents");
    const list = Game.TENT_PRIZES[tier];
    const prize = list[Math.floor(Math.random() * list.length)];
    if (prize.item) this.inventory = addInventoryItem(this.inventory, prize.item);
    if (prize.coins) this.registry.set("coins", changeCoins(this.registry.get("coins"), prize.coins));
    const p = this.player;
    if (tier === "great") {
      playQuestComplete();
      this.juice.burst(this.worldScene, p.pos.x, 2.4, p.pos.z, [0xffd23a, 0xff8ae8, 0x4ab8ff], 28, 4, 0.22, 2);
    } else playPop(tier === "good");
    const title = tier === "great" ? "🏆 AMAZING!" : tier === "good" ? "⭐ Nice job!" : tier === "ok" ? "🙂 Not bad!" : "😅 Oops!";
    this.toast(`${title} You won ${prize.name}!`, 4000, "#ffe08a");
    this.tentGame?.el?.remove();
    this.tentGame = undefined;
    this.festHudText(undefined);
  }

  /** The tents: F to pay 10 toks and play. True while a tent game is going (or you're at a tent). */
  private updateTents(): boolean {
    const p = this.player;
    const now = this.now;
    const g = this.tentGame;
    if (g) {
      if (distance(p.pos.x, p.pos.z, g.tent.x, g.tent.z) > 3.5 || p.isDead || this.area !== "world") {
        g.el?.remove();
        this.tentGame = undefined;
        this.festHudText(undefined);
        this.toast("You walked away from the tent game. Game over!", 2500);
        return false;
      }
      const f = this.input.justPressed("KeyF");
      if (f) this.input.consume("KeyF");
      if (g.kind === "aim") {
        // A marker slides back and forth: press F when it's in the middle. 3 throws, faster each time.
        const speed = 1 + (3 - g.throws) * 0.35;
        const t = (((now - g.throwStart) / 1000) * speed) % 2;
        const pos = t < 1 ? t : 2 - t;
        const cells = 25;
        const at = Math.min(cells - 1, Math.floor(pos * cells));
        let bar = "";
        for (let i = 0; i < cells; i++) {
          const mid = Math.abs(i - 12);
          const color = mid === 0 ? "#ff4a3a" : mid <= 3 ? "#ffd23a" : "#5a8a5a";
          bar += `<span style="color:${i === at ? "#ffffff" : color}">${i === at ? "▼" : "█"}</span>`;
        }
        this.festHudText(`${g.tent.label} · Throws left: ${g.throws} · Points: ${g.points}<br><span style="letter-spacing:-1px">${bar}</span><br><span style="font-size:12px">${g.flash || "Press F when the ▼ is on the RED middle!"}</span>`);
        if (f) {
          const off = Math.abs(at - 12);
          const pts = off === 0 ? 2 : off <= 3 ? 1 : 0;
          g.points += pts;
          g.flash = pts === 2 ? "🎯 BULLSEYE! +2" : pts === 1 ? "👍 Close! +1" : "❌ Missed!";
          if (pts) playPop(pts === 2);
          else playHit();
          g.throws--;
          g.throwStart = now;
          if (g.throws <= 0) this.tentPrize(g.points >= 5 ? "great" : g.points >= 3 ? "good" : g.points >= 1 ? "ok" : "none");
        }
        return true;
      }
      if (g.kind === "mash") {
        // Tap fast (tug of war, balloon pump...): press F as fast as you can for 5 seconds!
        if (now < g.start) {
          this.festHudText(`${g.tent.label}: tap F as fast as you can!<br>Get ready... ${Math.ceil((g.start - now) / 1000)}`);
          return true;
        }
        if (f) {
          g.presses++;
          if (g.presses % 3 === 0) playPop();
        }
        const left = Math.max(0, 5 - (now - g.start) / 1000);
        this.festHudText(`${g.tent.label} · ⏱ ${left.toFixed(1)}s<br>💪 Taps: ${g.presses}<br><span style="font-size:12px">Press F as FAST as you can!</span>`);
        if (left <= 0) this.tentPrize(g.presses >= 32 ? "great" : g.presses >= 22 ? "good" : g.presses >= 10 ? "ok" : "none");
        return true;
      }
      if (g.kind === "quick") {
        // Quick Draw: wait for the light to turn GREEN, then press F as fast as you can. 3 tries.
        if (!g.greenAt) g.greenAt = now + 1500 + Math.random() * 2500;
        const green = now >= g.greenAt;
        const light = green ? "🟢🟢🟢 GO! PRESS F! 🟢🟢🟢" : "🔴🔴🔴 wait for green... 🔴🔴🔴";
        this.festHudText(`${g.tent.label} ⚡ QUICK DRAW · Try ${4 - g.tries}/3${g.best < Infinity ? ` · Best: ${g.best} ms` : ""}<br><span style="font-size:22px">${light}</span><br><span style="font-size:12px">${g.flash || "Don't press too soon!"}</span>`);
        if (green && now - g.greenAt > 1500) {
          g.flash = "😴 Too slow!";
          g.tries--;
          g.greenAt = 0;
        } else if (f) {
          if (!green) {
            g.flash = "❌ TOO SOON! Wait for green.";
            playHit();
          } else {
            const ms = Math.round(now - g.greenAt);
            g.best = Math.min(g.best, ms);
            g.flash = `⚡ ${ms} milliseconds!`;
            playPop(ms < 350);
          }
          g.tries--;
          g.greenAt = 0;
        }
        if (g.tries <= 0) this.tentPrize(g.best < 320 ? "great" : g.best < 450 ? "good" : g.best < 700 ? "ok" : "none");
        return true;
      }
      if (g.kind === "simon" && g.showing) {
        // Show the colors one by one; then it's your turn to click them in the same order.
        const step = Math.floor((now - g.start) / 750);
        const box = g.el?.querySelector("[data-show]") as HTMLElement | null;
        if (step < 0) {
          // A moment to get ready.
        } else if (step < g.seq.length) {
          const [emoji] = Game.SIMON_COLORS[g.seq[step]];
          if (box) box.textContent = (now - g.start) % 750 < 550 ? emoji : "⬜";
        } else {
          g.showing = false;
          if (box) box.textContent = "Your turn! Click them in order";
        }
      }
      return true; // pick and memory: the buttons do the work
    }
    if (this.festGame || this.horseRace || this.miniGame || p.isDead || p.isSailing || p.isFlying || p.isRiding) return false;
    const tent = this.carnivalTents.find((t) => distance(p.pos.x, p.pos.z, t.x, t.z) < 1.5);
    if (!tent) return false;
    const kind = tent.kind;
    const toks = this.getTokens();
    const what = kind === "mash" ? "TAP FAST: press F super fast" : kind === "pick" ? "PICK A BOX: one has a big prize" : kind === "simon" ? "MEMORY GAME: copy the colors in order" : kind === "quick" ? "QUICK DRAW: press F the moment the light turns green" : "AIM: press F when the marker is in the middle";
    this.setMessage(`${tent.label} · ${what}! ${Game.TENT_PRICE} 🎟️ tickets to play, win a prize! Press F (you have ${toks} tickets).`, 300);
    if (!this.input.justPressed("KeyF")) return true;
    this.input.consume("KeyF");
    if (toks < Game.TENT_PRICE) {
      this.setMessage(`You need ${Game.TENT_PRICE} 🎟️ tickets to play. Win tickets at the Balloon Pop, Ring Race, Whack-a-Mole, Apple Catch, Strongman and Horse Race!`, 3500);
      return true;
    }
    localStorage.setItem(Game.TOKEN_KEY, String(toks - Game.TENT_PRICE));
    playPop(true);
    this.tentGame = { tent, kind, start: now + (kind === "mash" ? 2000 : kind === "simon" ? 800 : 0), throws: 3, points: 0, throwStart: now, flash: "", presses: 0, seq: [], copied: 0, round: 0, showing: false, greenAt: 0, best: Infinity, tries: 3 };
    if (kind === "pick") this.tentGame.el = this.buildPickBoxes();
    if (kind === "simon") {
      this.tentGame.el = this.buildSimon();
      this.nextSimonRound();
    }
    return true;
  }

  /** Memory game: watch the colors light up, then click them in the same order. 3 rounds, longer each time. */
  private buildSimon(): HTMLDivElement {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", left: "50%", top: "40%", transform: "translate(-50%,-50%)", zIndex: "45",
      background: "rgba(40,30,70,.94)", border: "3px solid #ffe08a", borderRadius: "16px", padding: "14px 18px",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff6d8", textAlign: "center", minWidth: "280px",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    el.innerHTML = `<div data-title style="font-weight:900;font-size:18px">🧠 MEMORY GAME</div>
      <div data-show style="font-size:44px;min-height:60px;line-height:60px">👀</div>
      <div data-row style="display:grid;grid-template-columns:1fr 1fr;gap:8px"></div>`;
    const row = el.querySelector("[data-row]") as HTMLDivElement;
    Game.SIMON_COLORS.forEach(([emoji, color], i) => {
      const b = document.createElement("button");
      b.textContent = emoji;
      Object.assign(b.style, { fontSize: "30px", padding: "8px", borderRadius: "12px", border: "3px solid #fff", background: color, cursor: "pointer" });
      b.addEventListener("click", () => this.simonPress(i));
      row.appendChild(b);
    });
    document.body.appendChild(el);
    return el;
  }

  private nextSimonRound() {
    const g = this.tentGame;
    if (!g) return;
    g.round++;
    g.seq = Array.from({ length: 2 + g.round }, () => Math.floor(Math.random() * 4));
    g.copied = 0;
    g.showing = true;
    g.start = this.now + 700;
    const title = g.el?.querySelector("[data-title]");
    if (title) title.textContent = `🧠 MEMORY GAME · Round ${g.round}/3 (${g.seq.length} colors)`;
    const box = g.el?.querySelector("[data-show]") as HTMLElement | null;
    if (box) box.textContent = "👀 Watch!";
  }

  private simonPress(i: number) {
    const g = this.tentGame;
    if (!g || g.kind !== "simon" || g.showing) return;
    const box = g.el?.querySelector("[data-show]") as HTMLElement | null;
    if (g.seq[g.copied] !== i) {
      playHit();
      // Wrong color: the game ends, and the rounds you finished count.
      const done = g.round - 1;
      this.tentPrize(done >= 3 ? "great" : done === 2 ? "good" : done === 1 ? "ok" : "none");
      return;
    }
    g.copied++;
    playPop();
    if (box) box.textContent = `${Game.SIMON_COLORS[i][0]} ✔ (${g.copied}/${g.seq.length})`;
    if (g.copied < g.seq.length) return;
    if (g.round >= 3) this.tentPrize("great");
    else this.nextSimonRound();
  }

  /** Pick-a-box: three boxes, one big prize, one small, one tiny. Click one! */
  private buildPickBoxes(): HTMLDivElement {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", left: "50%", top: "40%", transform: "translate(-50%,-50%)", zIndex: "45",
      background: "rgba(60,20,70,.92)", border: "3px solid #ffe08a", borderRadius: "16px", padding: "14px 18px",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff6d8", textAlign: "center",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    el.innerHTML = `<div style="font-weight:900;font-size:18px;margin-bottom:8px">🎁 PICK A BOX!</div><div data-row style="display:flex;gap:12px;justify-content:center"></div>`;
    const tiers: Array<"great" | "good" | "ok"> = ["great", "good", "ok"].sort(() => Math.random() - 0.5) as Array<"great" | "good" | "ok">;
    const row = el.querySelector("[data-row]") as HTMLDivElement;
    tiers.forEach((tier, i) => {
      const b = document.createElement("button");
      b.innerHTML = `<span style="font-size:40px">🎁</span><br>Box ${i + 1}`;
      Object.assign(b.style, { padding: "8px 14px", borderRadius: "12px", border: "2px solid #ffe08a", background: ["#d8403a", "#3a7ae8", "#3aa85a"][i], color: "#fff", fontWeight: "900", cursor: "pointer", fontSize: "14px" });
      b.addEventListener("click", () => {
        if (!this.tentGame || this.tentGame.el !== el) return;
        this.tentPrize(tier);
      });
      row.appendChild(b);
    });
    document.body.appendChild(el);
    return el;
  }

  private static readonly FAN_LINES = [
    ["Go, go, GO! Look at that horse run!", "Go to the stable at the south and press F to race!"],
    ["WOOOO! Faster, faster!", "Watch out for the hay fences, they slow you right down!"],
    ["I've got the best seat in the house!", "Get a gold medal and you might win some furniture!"],
    ["Hold Shift to make your horse gallop!", "Go round the hay, not through it!"],
  ];
  /** The fans on the bleachers: they cheer and jump when you're racing. */
  private raceFans: Npc[] = [];
  private static readonly EXTRA_NAMES = ["Benny", "Clara", "Otto", "Poppy", "Finn", "Hazel", "Milo", "Rosie", "Theo", "Lily", "Jasper", "Nell", "Ozzy", "Bea", "Felix", "Ivy", "Rufus", "Daisy", "Leo", "Mae", "Archie", "Willow", "Gus", "June", "Toby", "Elsie", "Ned", "Fern", "Ollie", "Penny", "Sam", "Tilly", "Hugo", "Wren", "Max", "Isla"];
  private static readonly EXTRA_LINES = [
    ["Lovely day for a walk!", "Have you been to the festival? The balloons are so fun!"],
    ["I heard there's a castle up in the clouds...", "Only a griffin could get you there!"],
    ["My grandma says the volcano erupts when it's grumpy.", "Watch out for those lava bombs!"],
    ["I love living on the islands.", "Every day there's something new to see."],
    ["Don't go out at night without a sword!", "The monsters got scarier lately."],
    ["Hi there, hero!", "Everyone in the village is talking about you."],
  ];
  private static readonly FESTIVAL_LINES = [
    ["Wheee! I love the festival!", "Try the Balloon Pop: the gold ones are worth 5!"],
    ["I did the Ring Race in 30 seconds!", "...well, almost 30."],
    ["The bunting is so pretty this year!", "Press F at a booth to play a game."],
    ["Yay! Festival day!", "Can you beat my balloon score?"],
  ];

  /** More people: a crowd at the festival, and friends walking around with the villagers. */
  private addMorePeople() {
    const rng = new Rng("more-people");
    let n = 0;
    const looks: Array<"villagerA" | "villagerB" | "girl"> = ["villagerA", "villagerB", "girl"];
    const free = (x: number, z: number) => isIslandTile(Math.floor(x), Math.floor(z)) && !isWaterTile(Math.floor(x), Math.floor(z)) && !isPondWater(Math.floor(x), Math.floor(z)) && !this.collision.hits(x, z, 0.4);
    const add = (x: number, z: number, lines: string[]) => {
      const npc = new Npc({ x, y: z, look: rng.pick(looks), name: Game.EXTRA_NAMES[n % Game.EXTRA_NAMES.length], activity: "wander", lines }, this.worldGroup, 0, () => {});
      n++;
      this.npcs.push(npc);
      return npc;
    };
    // A big crowd all over Carnival Isle.
    const isl = ISLANDS.find((i) => i.id === "carnival");
    if (isl) {
      for (let i = 0, tries = 0; i < 30 && tries < 400; tries++) {
        const x = isl.x + rng.float(-34, 34);
        const z = isl.y + rng.float(-22, 24);
        if (!free(x, z)) continue;
        add(x, z, rng.pick(Game.FESTIVAL_LINES)).festive = true;
        i++;
      }
      // Fans watching the horse race from by the track.
      const tr = this.track;
      if (tr) {
        // Up on the bleachers: they stay in their seats and never walk onto the track.
        for (let i = 0; i < 16; i++) {
          const tier = 1 + (i % 3);
          const x = tr.x - 10.5 + Math.floor(i / 3) * 3.8 + (i % 3) * 1.1 + rng.float(-0.3, 0.3);
          const z = tr.standsZ - tier * 0.9;
          const npc = new Npc({ x, y: z, look: rng.pick(looks), name: Game.EXTRA_NAMES[n % Game.EXTRA_NAMES.length], activity: "idle", lines: rng.pick(Game.FAN_LINES) }, this.worldGroup, 0, () => {});
          n++;
          npc.seatY = 0.4 + tier * 0.4;
          npc.faceTowards(tr.x, tr.z);
          this.npcs.push(npc);
          this.raceFans.push(npc);
        }
      }
    }
    // A friend next to some of the villagers who walk around.
    for (const def of NPCS) {
      if ((def.activity ?? "wander") !== "wander") continue;
      for (let tries = 0; tries < 6; tries++) {
        const x = def.x + rng.float(-2.5, 2.5);
        const z = def.y + rng.float(-2.5, 2.5);
        if (!free(x, z)) continue;
        add(x, z, rng.pick(Game.EXTRA_LINES));
        break;
      }
    }
  }

  /** Every so often, someone at the carnival wanders over to another tent, the plaza, or the race track. */
  private nextFestivalTrip = 4000;
  private sendToFestival() {
    const f = this.festival;
    if (!f || this.now < this.nextFestivalTrip) return;
    this.nextFestivalTrip = this.now + 2500;
    const folk = this.npcs.filter((n) => n.festive && !n.visiting);
    if (!folk.length) return;
    const npc = folk[Math.floor(Math.random() * folk.length)];
    const spots = [...this.carnivalTents, { x: f.x, z: f.z + 3 }];
    const to = spots[Math.floor(Math.random() * spots.length)];
    npc.goVisit(to.x + randomFloat(-1.5, 1.5), to.z + randomFloat(0.5, 2), this.now + 30_000 + Math.random() * 40_000);
  }

  /** A little striped tent with a counter. */
  /** Every carnival game marked on the maps (once the maps and the carnival are both built). */
  private carnivalMarked = false;
  private markCarnivalOnMaps() {
    if (this.carnivalMarked || !this.minimap || !this.bigMap || !this.festival) return;
    this.carnivalMarked = true;
    const f = this.festival;
    const split = (label: string) => {
      const i = label.indexOf(" ");
      return { emoji: label.slice(0, i), name: label.slice(i + 1) };
    };
    const marks: Array<{ emoji: string; name: string; x: number; z: number }> = [
      { emoji: "🎈", name: "BALLOON POP", x: f.balloonBooth.x, z: f.balloonBooth.z - 1.6 },
      { emoji: "🏁", name: "RING RACE", x: f.raceBooth.x, z: f.raceBooth.z - 1.6 },
      ...this.miniBooths.map((b) => ({ ...split(Game.MINI_INFO[b.kind].label), x: b.x, z: b.z - 1.6 })),
      // The 30 tent games are close together: just their emoji, and one name over them all.
      ...this.carnivalTents.map((t) => ({ emoji: split(t.label).emoji, name: "", x: t.x, z: t.z - 1.6 })),
    ];
    if (this.carnivalTents.length) {
      const xs = this.carnivalTents.map((t) => t.x);
      const zs = this.carnivalTents.map((t) => t.z);
      marks.push({ emoji: "", name: "🎪 TENT GAMES (10 tickets)", x: (Math.min(...xs) + Math.max(...xs)) / 2, z: Math.min(...zs) - 6.5 });
    }
    if (this.prizeBooth) marks.push({ emoji: "🎁", name: "PRIZES", x: this.prizeBooth.x, z: this.prizeBooth.z - 1.6 });
    if (this.track) marks.push({ emoji: "🐎", name: "HORSE RACE", x: this.track.stable.x, z: this.track.stable.z - 1.6 }, { emoji: "🏟️", name: "", x: this.track.x, z: this.track.z });
    marks.push(...this.funMarks());
    if (this.park) for (const sl of this.park.slides) marks.push({ emoji: "🛝", name: sl.name, x: sl.base.x, z: sl.base.z });
    if (this.stage) marks.push({ emoji: "🎤", name: "CONCERT STAGE", x: this.stage.x, z: this.stage.z });
    if (this.volcano) marks.push({ emoji: "🌋", name: "VOLCANO ESCAPE", x: this.volcano.x, z: this.volcano.z });
    if (this.derbyBooth) marks.push({ emoji: "🎣", name: "FISHING TOURNAMENT", x: this.derbyBooth.x, z: this.derbyBooth.z });
    if (this.boatCourse) marks.push({ emoji: "⛵", name: "BOAT RACE", x: this.boatCourse.start.x, z: this.boatCourse.start.z });
    if (this.griffinHome) marks.push({ emoji: "🦅", name: "GRIFFIN", x: this.griffinHome.x, z: this.griffinHome.z });
    if (this.ferrisWheel) marks.push({ emoji: "🎡", name: "FERRIS WHEEL", x: this.ferrisWheel.parent?.position.x ?? 0, z: this.ferrisWheel.parent?.position.z ?? 0 });
    drawMapMarks(this.minimap, marks, false);
    drawMapMarks(this.bigMap, marks, true);
  }

  private buildBooth(x: number, z: number, label: string, color: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(boxMesh(2.2, 0.9, 0.7, 0x8a5a32, 0, 0, 0.4)); // counter
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxMesh(0.1, 2.2, 0.1, 0x6b4226, sx * 1.05, 0, sz * 0.8));
    for (let i = 0; i < 6; i++) {
      const stripe = boxMesh(0.4, 0.08, 2.0, i % 2 ? 0xffffff : color, -1.0 + i * 0.4, 2.2, 0);
      stripe.rotation.x = 0;
      g.add(stripe);
    }
    const peak = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.8, 4), mat(color));
    peak.rotation.y = Math.PI / 4;
    peak.position.y = 2.65;
    g.add(peak);
    const sign = textSign(label, 2.0, 0.36, "#2a1a0a", "#ffffff");
    sign.position.set(0, 1.25, 0.8);
    g.add(sign);
    this.worldGroup.add(g);
    this.collision.add(x, z + 0.1, 2.3, 1.7);
  }

  private festHudText(html: string | undefined) {
    if (!this.festHud) {
      this.festHud = document.createElement("div");
      Object.assign(this.festHud.style, {
        position: "fixed", left: "50%", top: "100px", transform: "translateX(-50%)", zIndex: "30", pointerEvents: "none",
        background: "rgba(60,20,70,.8)", border: "2px solid #ffe08a", borderRadius: "10px", padding: "6px 16px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff6d8", fontWeight: "900", fontSize: "17px", textAlign: "center",
      });
      document.body.appendChild(this.festHud);
    }
    this.festHud.style.display = html ? "block" : "none";
    if (html && this.festHud.innerHTML !== html) this.festHud.innerHTML = html;
  }

  private updateFestival(attacking: boolean) {
    const f = this.festival;
    const p = this.player;
    const now = this.now;
    if (!f) return;
    this.sendToFestival();
    if (this.updateBoatRace()) return;
    if (this.updateHorseRace()) return;
    if (this.updateTents()) return;
    if (!this.festGame && this.updateMiniGames(attacking)) return;
    const g = this.festGame;
    if (!g) {
      this.festHudText(undefined);
      if (p.isDead || p.isSailing || p.isFlying || p.isRiding) return;
      const atBalloons = distance(p.pos.x, p.pos.z, f.balloonBooth.x, f.balloonBooth.z) < 1.6;
      const atRace = distance(p.pos.x, p.pos.z, f.raceBooth.x, f.raceBooth.z) < 1.6;
      if (!atBalloons && !atRace) return;
      const best = Number(localStorage.getItem(atBalloons ? "greenmeadowBalloonBest" : "greenmeadowRaceBest") ?? "0");
      this.setMessage(atBalloons
        ? `🎈 BALLOON POP: pop balloons with your sword for 40 seconds! Press F to play.${best ? ` (Best: ${best})` : ""}`
        : `🏁 RING RACE: run through all 8 glowing rings in order! Press F to play.${best ? ` (Best: ${(best / 1000).toFixed(1)}s)` : ""}`, 300);
      if (!this.input.justPressed("KeyF")) return;
      this.input.consume("KeyF");
      if (atBalloons) this.festGame = { kind: "balloons", until: now + 40_000, score: 0, balloons: [], nextAt: now };
      else this.startRace();
      playQuestComplete();
      return;
    }
    if (g.kind === "balloons") {
      // Balloons float up around the booth; swing your sword near one to pop it.
      if (now >= g.nextAt && g.balloons.length < 7) {
        g.nextAt = now + 650;
        for (let tries = 0; tries < 10; tries++) {
          const a = Math.random() * Math.PI * 2;
          const r = 2.5 + Math.random() * 5.5;
          const x = f.x + Math.cos(a) * r;
          const z = f.z + 3 + Math.sin(a) * r;
          if (this.collision.hits(x, z, 0.4) || isWaterTile(Math.floor(x), Math.floor(z))) continue;
          const gold = Math.random() < 0.12;
          const mesh = new THREE.Group();
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), mat(gold ? 0xffd23a : [0xff4a4a, 0x4ab8ff, 0x5ad85a, 0xff8ae8, 0xb05aff][Math.floor(Math.random() * 5)], { roughness: 0.25, emissive: gold ? 0x806010 : 0x000000 }));
          ball.scale.y = 1.15;
          ball.position.y = 1.5;
          mesh.add(ball);
          const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 4), mat(0xffffff));
          string.position.y = 0.75;
          mesh.add(string);
          mesh.position.set(x, 0, z);
          this.worldGroup.add(mesh);
          g.balloons.push({ mesh, x, z, gold, born: now });
          break;
        }
      }
      for (const b of g.balloons) b.mesh.position.y = Math.sin((now - b.born) / 500) * 0.15;
      if (attacking) {
        const hitX = p.pos.x + p.facing.x * 0.7;
        const hitZ = p.pos.z + p.facing.z * 0.7;
        g.balloons = g.balloons.filter((b) => {
          if (distance(hitX, hitZ, b.x, b.z) > 1.3) return true;
          this.worldGroup.remove(b.mesh);
          g.score += b.gold ? 5 : 1;
          this.juice.burst(this.worldScene, b.x, 1.5, b.z, b.gold ? [0xffd23a, 0xffffff] : [0xffffff, 0xff8ae8, 0x4ab8ff], 12, 3, 0.2, 2);
          this.floatText(b.gold ? "+5!" : "+1", b.x, 2.2, b.z, b.gold ? "#ffe08a" : "#ffffff");
          playPop(b.gold);
          return false;
        });
      }
      const left = Math.max(0, Math.ceil((g.until - now) / 1000));
      this.festHudText(`🎈 BALLOON POP · ⏱ ${left}s · Score: ${g.score}`);
      if (now >= g.until || p.isDead) {
        for (const b of g.balloons) this.worldGroup.remove(b.mesh);
        const best = Number(localStorage.getItem("greenmeadowBalloonBest") ?? "0");
        const record = g.score > best;
        if (record) localStorage.setItem("greenmeadowBalloonBest", String(g.score));
        const tokens = Game.tokenTier(g.score, 10, 20, 35);
        this.giveTokens(tokens);
        this.festGame = undefined;
        this.festHudText(undefined);
        playQuestComplete();
        this.toast(`🎈 Time's up! You popped ${g.score} points of balloons: +${tokens} 🎟️ tickets!${record ? " 🏆 NEW RECORD!" : ""}`, 5000, "#ffe08a");
      }
      return;
    }
    // Ring Race: the glowing ring is the next one; the rest wait, dim.
    g.rings.forEach((r, i) => {
      const m = r.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = i === g.next ? 0.9 : i > g.next ? 0.25 : 0;
      r.mesh.rotation.y = now / 600;
      r.mesh.scale.setScalar(i === g.next ? 1 + Math.sin(now / 150) * 0.08 : 1);
    });
    const ring = g.rings[g.next];
    if (ring && distance(p.pos.x, p.pos.z, ring.x, ring.z) < 1.3) {
      g.next++;
      playPop(g.next === g.rings.length);
      this.juice.burst(this.worldScene, ring.x, 1.2, ring.z, [0x4ab8ff, 0xffffff, 0xffd23a], 14, 3, 0.22, 2);
    }
    const time = (now - g.start) / 1000;
    this.festHudText(`🏁 RING RACE · Ring ${Math.min(g.next + 1, g.rings.length)}/${g.rings.length} · ⏱ ${time.toFixed(1)}s (limit 45s)`);
    const done = g.next >= g.rings.length;
    if (done || now >= g.until || p.isDead) {
      for (const r of g.rings) this.worldGroup.remove(r.mesh);
      this.festGame = undefined;
      this.festHudText(undefined);
      if (!done) {
        this.toast("🏁 Out of time! Try again: the rings go around the festival in a big loop.", 4000);
        return;
      }
      const ms = Math.round(now - g.start);
      const best = Number(localStorage.getItem("greenmeadowRaceBest") ?? "0");
      const record = !best || ms < best;
      if (record) localStorage.setItem("greenmeadowRaceBest", String(ms));
      const sec = ms / 1000;
      const tokens = sec < 20 ? 20 : sec < 28 ? 10 : sec < 36 ? 5 : 1;
      this.giveTokens(tokens);
      playQuestComplete();
      this.toast(`🏁 FINISHED in ${sec.toFixed(1)} seconds! +${tokens} 🎟️ tickets!${record ? " 🏆 NEW RECORD!" : ""}`, 5000, "#ffe08a");
    }
  }

  // --- More carnival games: Whack-a-Mole, Apple Catch and the Strongman bell (5 coins a ticket) ---

  private static readonly MINI_PRICE = 5;
  private miniBooths: Array<{ kind: "moles" | "apples" | "strong"; x: number; z: number }> = [];
  private moleHoles: Array<{ x: number; z: number; mole: THREE.Group }> = [];
  private strongTower?: { x: number; z: number; puck: THREE.Mesh; bell: THREE.Mesh };
  private miniGame?:
    | { kind: "moles"; until: number; score: number; up: Map<number, { until: number; gold: boolean }>; nextAt: number }
    | { kind: "apples"; until: number; score: number; nextAt: number; apples: Array<{ ball: THREE.Mesh; ring: THREE.Mesh; x: number; z: number; start: number; type: "red" | "gold" | "rotten" }> }
    | { kind: "strong"; tries: number; best: number; aimStart: number; flyStart: number; power: number; dinged: boolean };

  private static readonly MINI_INFO = {
    moles: { label: "🐹 WHACK-A-MOLE", color: 0x8a5a32, best: "greenmeadowMoleBest", what: "whack the moles with your sword (SPACE) for 30 seconds" },
    apples: { label: "🍎 APPLE CATCH", color: 0xd8302a, best: "greenmeadowAppleBest", what: "hold the basket and catch 20 falling apples. You have 3 lives, and moldy apples take one away" },
    strong: { label: "🔔 STRONGMAN", color: 0xc84a2a, best: "greenmeadowStrongBest", what: "press F when the power bar is FULL to ring the bell (3 tries)" },
  } as const;

  private placeMiniGames(fx: number, fz: number) {
    const spots: Array<["moles" | "apples" | "strong", number, number]> = [["moles", fx - 12, fz], ["apples", fx + 12, fz], ["strong", fx, fz + 9]];
    for (const [kind, x, z] of spots) {
      if (!isIslandTile(Math.floor(x), Math.floor(z)) || isWaterTile(Math.floor(x), Math.floor(z))) continue;
      const info = Game.MINI_INFO[kind];
      this.buildBooth(x, z, info.label, info.color);
      this.miniBooths.push({ kind, x, z: z + 1.6 });
      if (kind === "moles") {
        // 9 holes in front of the booth, each with a mole hiding inside.
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          const hx = x + (c - 1) * 1.4;
          const hz = z + 3.4 + r * 1.4;
          const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.06, 16), mat(0x2a1a0e));
          hole.position.set(hx, 0.03, hz);
          this.worldGroup.add(hole);
          const dirt = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 6, 16), mat(0x6b4a2e));
          dirt.rotation.x = Math.PI / 2;
          dirt.position.set(hx, 0.05, hz);
          this.worldGroup.add(dirt);
          const mole = new THREE.Group();
          const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), mat(0x7a5236));
          body.scale.y = 1.3;
          mole.add(body);
          const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xff8aa0));
          nose.position.set(0, 0.12, 0.28);
          mole.add(nose);
          for (const ex of [-0.1, 0.1]) {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0x111111));
            eye.position.set(ex, 0.24, 0.25);
            mole.add(eye);
          }
          mole.position.set(hx, -0.5, hz);
          mole.visible = false;
          this.worldGroup.add(mole);
          this.moleHoles.push({ x: hx, z: hz, mole });
        }
      } else if (kind === "strong") {
        // A tall tower with a bell on top, and a puck that flies up it.
        const tx = x + 2.1;
        const tz = z + 0.9;
        this.worldGroup.add(Game.placed(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.9), mat(0x6b4226)), tx, 0.1, tz));
        this.worldGroup.add(Game.placed(new THREE.Mesh(new THREE.BoxGeometry(0.28, 5, 0.18), mat(0xf4f0e8)), tx, 2.6, tz));
        const marks = [0x5ad85a, 0x9ae84a, 0xe8d83a, 0xffa83a, 0xff4a3a];
        marks.forEach((c, i) => this.worldGroup.add(Game.placed(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.04), mat(c)), tx, 0.7 + i * 0.95, tz + 0.1)));
        const bell = Game.placed(new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.6), mat(0xffc83a, { metalness: 0.7, roughness: 0.3 })), tx, 5.45, tz);
        this.worldGroup.add(bell);
        const puck = Game.placed(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.3), mat(0xe8302a)), tx, 0.35, tz + 0.14);
        this.worldGroup.add(puck);
        this.collision.add(tx, tz, 0.9, 0.9);
        this.strongTower = { x: tx, z: tz, puck, bell };
      }
    }
  }

  // --- Carnival tokens: won at the carnival games (1, 5, 10 or 20), traded for prizes at the Prize Counter ---

  private static readonly TOKEN_KEY = "greenmeadowTokens";
  private prizeBooth?: { x: number; z: number };
  private prizeEl?: HTMLDivElement;
  private fireworks: Array<{ at: number; x: number; y: number; z: number }> = [];

  private static readonly PRIZES: Array<{ emoji: string; name: string; cost: number; item?: InventoryItemId; coins?: number; fireworks?: boolean; furniture?: boolean; mega?: boolean }> = [
    { emoji: "🐟", name: "Fish", cost: 2, item: "fish" },
    { emoji: "🥕", name: "Carrot", cost: 2, item: "carrot" },
    { emoji: "🌱", name: "Seeds", cost: 2, item: "seeds" },
    { emoji: "🍎", name: "Apple", cost: 2, item: "apple" },
    { emoji: "❤️", name: "Heal potion", cost: 3, item: "healPotion" },
    { emoji: "⚡", name: "Speed potion", cost: 3, item: "speedPotion" },
    { emoji: "🪙", name: "25 coins", cost: 5, coins: 25 },
    { emoji: "💪", name: "Strength potion", cost: 5, item: "strengthPotion" },
    { emoji: "🎆", name: "Fireworks show", cost: 10, fireworks: true },
    { emoji: "🔮", name: "Crystal", cost: 6, item: "crystal" },
    { emoji: "💚", name: "Emerald", cost: 8, item: "emerald" },
    { emoji: "❄️", name: "Ice gem", cost: 10, item: "iceGem" },
    { emoji: "⭐", name: "Star shard", cost: 12, item: "starShard" },
    { emoji: "☄️", name: "Meteorite", cost: 14, item: "meteorite" },
    { emoji: "💎", name: "Diamond", cost: 15, item: "diamond" },
    { emoji: "⛓️", name: "Mithril", cost: 18, item: "mithril" },
    { emoji: "🍏", name: "Golden apple", cost: 20, item: "goldenApple" },
    { emoji: "💰", name: "150 coins", cost: 25, coins: 150 },
    { emoji: "🛋️", name: "Mystery furniture", cost: 30, furniture: true },
    { emoji: "🎇", name: "MEGA fireworks", cost: 35, fireworks: true, mega: true },
  ];

  /** 1, 5, 10 or 20 tokens, depending on how well you did (0 if you didn't score at all). */
  private static tokenTier(score: number, five: number, ten: number, twenty: number): number {
    return score >= twenty ? 20 : score >= ten ? 10 : score >= five ? 5 : score > 0 ? 1 : 0;
  }

  private getTokens(): number {
    return Math.max(0, Math.floor(Number(localStorage.getItem(Game.TOKEN_KEY) ?? "0") || 0));
  }

  private giveTokens(n: number) {
    if (n <= 0) return;
    this.daily("carnival");
    if (n >= 20) this.giveFurniture();
    localStorage.setItem(Game.TOKEN_KEY, String(this.getTokens() + n));
    const p = this.player;
    this.floatText(`+${n} 🎟️`, p.pos.x, 2.8, p.pos.z, n >= 20 ? "#ffd23a" : "#ffe8a8", 2200);
    if (n >= 10) this.juice.burst(this.worldScene, p.pos.x, 2.4, p.pos.z, [0xffd23a, 0xff8ae8, 0x4ab8ff], n >= 20 ? 28 : 16, 3.5, 0.2, 2);
    window.setTimeout(() => this.toast(`🎟️ You have ${this.getTokens()} tickets! Trade them at the 🎁 PRIZE COUNTER.`, 3500, "#ffe8a8"), 5200);
  }

  /** The Prize Counter: F opens a list of prizes you can click to buy with tokens. True while you're there. */
  private updatePrizeCounter(): boolean {
    const b = this.prizeBooth;
    const p = this.player;
    if (!b) return false;
    const d = distance(p.pos.x, p.pos.z, b.x, b.z);
    if (this.prizeEl && this.prizeEl.style.display !== "none" && (d > 3 || p.isDead || this.area !== "world")) this.prizeEl.style.display = "none";
    if (d >= 1.6 || this.miniGame || p.isDead || p.isSailing || p.isFlying || p.isRiding) return false;
    this.setMessage(`🎁 PRIZE COUNTER: you have ${this.getTokens()} 🎟️ tickets. Press F to see the prizes!`, 300);
    if (this.input.justPressed("KeyF")) {
      this.input.consume("KeyF");
      this.prizeEl ??= this.buildPrizePanel();
      const open = this.prizeEl.style.display === "none";
      this.prizeEl.style.display = open ? "block" : "none";
      if (open) this.refreshPrizePanel();
    }
    return true;
  }

  private buildPrizePanel(): HTMLDivElement {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", right: "14px", top: "50%", transform: "translateY(-50%)", zIndex: "45", display: "none", width: "340px",
      maxHeight: "86vh", overflowY: "auto", background: "rgba(60,20,70,.92)", border: "2px solid #ffe08a", borderRadius: "14px", padding: "10px 12px",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff6d8", textAlign: "center", boxShadow: "0 0 20px rgba(0,0,0,.5)",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    el.innerHTML = `<div style="font-weight:900;font-size:16px">🎁 PRIZE COUNTER</div>
      <div data-tokens style="font-size:14px;font-weight:700;color:#ffe08a;margin:3px 0 6px"></div>
      <div data-list style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px"></div>
      <div style="font-size:11px;opacity:.75;margin-top:6px">Win tickets at the carnival games! Press F to close</div>`;
    const list = el.querySelector("[data-list]") as HTMLDivElement;
    Game.PRIZES.forEach((prize, i) => {
      const btn = document.createElement("button");
      btn.dataset.prize = String(i);
      Object.assign(btn.style, { padding: "5px 2px", borderRadius: "8px", border: "1px solid #ffe08a", background: "#7a2a8a", color: "#fff6d8", cursor: "pointer", fontSize: "12px" });
      btn.innerHTML = `<span style="font-size:18px">${prize.emoji}</span><br>${prize.name}<br><b style="color:#ffe08a">${prize.cost} 🎟️</b>`;
      btn.addEventListener("click", () => this.buyPrize(i));
      list.appendChild(btn);
    });
    document.body.appendChild(el);
    return el;
  }

  private refreshPrizePanel() {
    const el = this.prizeEl;
    if (!el) return;
    const tokens = this.getTokens();
    (el.querySelector("[data-tokens]") as HTMLElement).textContent = `You have ${tokens} 🎟️ tickets`;
    el.querySelectorAll<HTMLButtonElement>("[data-prize]").forEach((b) => {
      b.style.opacity = tokens >= Game.PRIZES[Number(b.dataset.prize)].cost ? "1" : "0.45";
    });
  }

  private buyPrize(i: number) {
    const prize = Game.PRIZES[i];
    const tokens = this.getTokens();
    if (tokens < prize.cost) {
      this.toast(`You need ${prize.cost} 🎟️ tickets for that (you have ${tokens}). Play the carnival games to win more!`, 2500);
      return;
    }
    localStorage.setItem(Game.TOKEN_KEY, String(tokens - prize.cost));
    if (prize.item) this.inventory = addInventoryItem(this.inventory, prize.item);
    if (prize.coins) this.registry.set("coins", changeCoins(this.registry.get("coins"), prize.coins));
    if (prize.furniture) this.giveFurniture();
    if (prize.fireworks) {
      const f = this.festival!;
      for (let k = 0; k < (prize.mega ? 45 : 14); k++) this.fireworks.push({ at: this.now + 400 + k * 450, x: f.x + (Math.random() - 0.5) * 24, y: 10 + Math.random() * 6, z: f.z - 6 + (Math.random() - 0.5) * 14 });
    }
    playPop(true);
    const p = this.player;
    this.juice.twinkle(this.worldScene, p.pos.x, 1.6, p.pos.z, 0xffe08a, 12);
    this.toast(`${prize.emoji} You got: ${prize.name}! (-${prize.cost} 🎟️)`, 2200, "#ffe8a8");
    this.refreshPrizePanel();
  }

  private nextNewYearBurst = 0;
  private newYearRang = false;

  /** New Year's: fireworks fill the night sky, and at midnight there's a HUGE show. */
  private updateNewYear() {
    const ny = newYearNow();
    this.updateFireworks();
    if (!ny) return;
    const p = this.player;
    const now = this.now;
    // Midnight! (real time)
    const d = new Date();
    if (ny === "day" && !this.newYearRang && d.getHours() === 0 && d.getMinutes() < 5 && localStorage.getItem("greenmeadowNewYear") !== String(d.getFullYear())) {
      this.newYearRang = true;
      localStorage.setItem("greenmeadowNewYear", String(d.getFullYear()));
      for (let k = 0; k < 70; k++) this.fireworks.push({ at: now + 200 + k * 220, x: p.pos.x + (Math.random() - 0.5) * 40, y: 10 + Math.random() * 10, z: p.pos.z - 8 + (Math.random() - 0.5) * 24 });
      playQuestComplete();
      this.toast(`🎉🎆 HAPPY NEW YEAR ${d.getFullYear()}! 🎆🎉`, 8000, "#ffe08a");
      for (const npc of this.npcs) if (distance(npc.pos.x, npc.pos.z, p.pos.x, p.pos.z) < 25) this.floatText("🎉", npc.pos.x, 2.4, npc.pos.z, "#ffe08a", 3000);
    }
    // Every night of the party: fireworks now and then wherever you are.
    if (this.area === "world" && getNightAmount() > 0.5 && now >= this.nextNewYearBurst) {
      this.nextNewYearBurst = now + 900 + Math.random() * 1600;
      this.fireworks.push({ at: now, x: p.pos.x + (Math.random() - 0.5) * 36, y: 11 + Math.random() * 8, z: p.pos.z - 10 + (Math.random() - 0.5) * 20 });
    }
  }

  private updateFireworks() {
    if (!this.fireworks.length) return;
    const colors = [[0xff4a4a, 0xffd23a], [0x4ab8ff, 0xffffff], [0x5ad85a, 0xffe84a], [0xff8ae8, 0xb05aff]];
    this.fireworks = this.fireworks.filter((fw) => {
      if (this.now < fw.at) return true;
      this.juice.burst(this.worldScene, fw.x, fw.y, fw.z, colors[Math.floor(Math.random() * colors.length)], 40, 7, 0.3, 2.2);
      if (Math.random() < 0.5) playPop(true);
      return false;
    });
  }

  // --- Apple Catch is a 2D game: you hold a basket at the bottom of the screen and catch the falling apples ---

  private static readonly ARCADE_GOAL = 20;
  private arcade?: {
    canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
    basketX: number; mouseX?: number; lives: number; caught: number;
    apples: Array<{ x: number; y: number; speed: number; type: "red" | "gold" | "moldy"; spin: number }>;
    nextAt: number; start: number; endAt?: number; won?: boolean; flash: number; flashText: string; hurtAt: number;
  };

  private startAppleArcade() {
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", zIndex: "100000", cursor: "none" });
    canvas.width = Math.round(window.innerWidth * Math.min(2, window.devicePixelRatio || 1));
    canvas.height = Math.round(window.innerHeight * Math.min(2, window.devicePixelRatio || 1));
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) canvas.addEventListener(ev, (e) => e.stopPropagation());
    const onMove = (e: PointerEvent) => {
      if (this.arcade) this.arcade.mouseX = e.clientX / window.innerWidth;
    };
    canvas.addEventListener("pointermove", onMove);
    document.body.appendChild(canvas);
    this.arcade = { canvas, ctx: canvas.getContext("2d")!, basketX: 0.5, lives: 3, caught: 0, apples: [], nextAt: this.now + 1200, start: this.now, flash: 0, flashText: "", hurtAt: 0 };
    this.player.clearAttackRequest();
    playQuestComplete();
  }

  /** Runs the 2D Apple Catch while it's on (the rest of the game waits). */
  private updateAppleArcade(dt: number): boolean {
    const g = this.arcade;
    if (!g) return false;
    const now = this.now;
    const input = this.input;
    const { canvas, ctx } = g;
    const W = canvas.width;
    const H = canvas.height;
    const playing = !g.endAt;
    if (playing) {
      // Move the basket: arrow keys or A/D, or the mouse.
      const keys = (input.isDown("ArrowRight", "KeyD") ? 1 : 0) - (input.isDown("ArrowLeft", "KeyA") ? 1 : 0);
      if (keys) {
        g.basketX += keys * dt * 0.75;
        g.mouseX = undefined;
      } else if (g.mouseX !== undefined) g.basketX += (g.mouseX - g.basketX) * Math.min(1, dt * 14);
      g.basketX = clamp(g.basketX, 0.07, 0.93);
      if (input.justPressed("Escape")) {
        g.lives = 0;
        g.endAt = now + 1500;
        g.won = false;
      }
      // New apples: slow at first, a little faster as you catch more.
      if (now >= g.nextAt) {
        g.nextAt = now + Math.max(650, 1300 - g.caught * 30);
        const roll = Math.random();
        const type = roll < 0.25 ? "moldy" : roll < 0.33 ? "gold" : "red";
        g.apples.push({ x: 0.06 + Math.random() * 0.88, y: -0.05, speed: 0.13 + g.caught * 0.004 + Math.random() * 0.03, type, spin: Math.random() * 6 });
      }
      const basketTop = 0.86;
      g.apples = g.apples.filter((a) => {
        a.y += a.speed * dt;
        a.spin += dt * 2;
        if (a.y >= basketTop && a.y < basketTop + 0.05 && Math.abs(a.x - g.basketX) < 0.075) {
          if (a.type === "moldy") {
            g.lives--;
            g.hurtAt = now;
            g.flashText = "🤢 YUCK! A moldy apple!";
            playHit();
          } else {
            g.caught = Math.min(Game.ARCADE_GOAL, g.caught + (a.type === "gold" ? 2 : 1));
            g.flashText = a.type === "gold" ? "✨ GOLDEN APPLE! +2" : "";
            playPop(a.type === "gold");
          }
          g.flash = now;
          return false;
        }
        return a.y < 1.05;
      });
      if (g.lives <= 0 && !g.endAt) {
        g.endAt = now + 2200;
        g.won = false;
      } else if (g.caught >= Game.ARCADE_GOAL && !g.endAt) {
        g.endAt = now + 2200;
        g.won = true;
        playQuestComplete();
      }
    }

    // Draw it: sky, an orchard of trees, grass, the apples, and your basket.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#7ec8f0");
    sky.addColorStop(1, "#d8f0ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 0.31 + now / 90000) % 1.2) * W - 0.1 * W;
      const cy = (0.1 + (i % 2) * 0.08) * H;
      for (const [dx, r] of [[0, 0.05], [0.05, 0.04], [-0.05, 0.035]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * W, cy, r * H, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 6; i++) {
      const tx = (i + 0.5) / 6 * W;
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(tx - 0.012 * W, 0.62 * H, 0.024 * W, 0.3 * H);
      ctx.fillStyle = i % 2 ? "#3f9a45" : "#4aaa4e";
      ctx.beginPath();
      ctx.arc(tx, 0.6 * H, 0.09 * H, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#5ab84a";
    ctx.fillRect(0, 0.9 * H, W, 0.1 * H);
    const r = Math.min(W, H) * 0.028;
    for (const a of g.apples) {
      const x = a.x * W;
      const y = a.y * H;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(a.spin) * 0.3);
      ctx.fillStyle = a.type === "moldy" ? "#7a8a3a" : a.type === "gold" ? "#ffd23a" : "#e8302a";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      if (a.type === "moldy") {
        ctx.fillStyle = "#4a5a2a";
        for (const [sx, sy, sr] of [[-0.4, -0.2, 0.25], [0.35, 0.3, 0.2], [0.1, -0.5, 0.15]]) {
          ctx.beginPath();
          ctx.arc(sx * r, sy * r, sr * r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = "rgba(255,255,255,.45)";
        ctx.beginPath();
        ctx.arc(-0.35 * r, -0.35 * r, 0.28 * r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#5a3a1a";
      ctx.fillRect(-0.08 * r, -1.35 * r, 0.16 * r, 0.5 * r);
      ctx.fillStyle = "#4ab84a";
      ctx.beginPath();
      ctx.ellipse(0.3 * r, -1.1 * r, 0.35 * r, 0.16 * r, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // The basket (you're holding it, just off the bottom of the screen).
    const bx = g.basketX * W;
    const bw = 0.15 * W;
    const by = 0.86 * H;
    const bh = 0.08 * H;
    const shake = now - g.hurtAt < 300 ? Math.sin(now / 20) * 6 : 0;
    ctx.save();
    ctx.translate(bx + shake, by);
    ctx.fillStyle = "#b8793a";
    ctx.beginPath();
    ctx.moveTo(-bw / 2, 0);
    ctx.lineTo(bw / 2, 0);
    ctx.lineTo(bw * 0.4, bh);
    ctx.lineTo(-bw * 0.4, bh);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8a5426";
    ctx.lineWidth = Math.max(2, H * 0.004);
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-bw / 2 + (bw * 0.1 * i) / 4, (bh * i) / 4);
      ctx.lineTo(bw / 2 - (bw * 0.1 * i) / 4, (bh * i) / 4);
      ctx.stroke();
    }
    ctx.fillStyle = "#d8a05a";
    ctx.fillRect(-bw / 2 - 4, -H * 0.008, bw + 8, H * 0.016);
    ctx.restore();
    // Lives, apples caught, and messages.
    const font = (px: number) => `900 ${Math.round(px)}px 'Trebuchet MS', system-ui, sans-serif`;
    ctx.textBaseline = "top";
    ctx.font = font(H * 0.05);
    ctx.textAlign = "left";
    ctx.fillText("❤️".repeat(Math.max(0, g.lives)) + "🖤".repeat(3 - Math.max(0, g.lives)), W * 0.02, H * 0.02);
    ctx.textAlign = "right";
    ctx.fillStyle = "#2a1a0a";
    ctx.fillText(`🍎 ${g.caught} / ${Game.ARCADE_GOAL}`, W * 0.98, H * 0.02);
    ctx.textAlign = "center";
    ctx.font = font(H * 0.03);
    ctx.fillStyle = "#2a3a4a";
    ctx.fillText(playing ? "Catch the apples! Don't catch the 🤢 moldy ones! (← → or A D or the mouse · Esc to quit)" : "", W / 2, H * 0.03);
    if (g.flashText && now - g.flash < 1100) {
      ctx.font = font(H * 0.05);
      ctx.fillStyle = g.flashText.startsWith("🤢") ? "#c8302a" : "#c89a1a";
      ctx.fillText(g.flashText, W / 2, H * 0.4);
    }
    if (now - g.start < 2000 && playing) {
      ctx.font = font(H * 0.08);
      ctx.fillStyle = "#c8302a";
      ctx.fillText("🍎 APPLE CATCH! 🍎", W / 2, H * 0.3);
    }
    if (g.endAt) {
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.fillRect(0, 0, W, H);
      ctx.font = font(H * 0.1);
      ctx.fillStyle = g.won ? "#ffe08a" : "#ffffff";
      ctx.fillText(g.won ? "🏆 YOU WIN! 🏆" : "💔 GAME OVER", W / 2, H * 0.35);
      ctx.font = font(H * 0.045);
      ctx.fillText(g.won ? "+20 🎟️ TICKETS!" : `You caught ${g.caught} apples`, W / 2, H * 0.5);
      if (now >= g.endAt) {
        canvas.remove();
        this.arcade = undefined;
        const tickets = g.won ? 20 : g.caught >= 14 ? 10 : g.caught >= 8 ? 5 : g.caught >= 3 ? 1 : 0;
        this.finishMiniGame("apples", g.caught, tickets, g.won ? "YOU WON! " : "Game over! ");
      }
    }
    this.player.clearAttackRequest();
    return true;
  }

  /** Runs the new carnival games. True while one is going (or you're standing at one of their booths). */
  private updateMiniGames(attacking: boolean): boolean {
    const p = this.player;
    const now = this.now;
    this.updateFireworks();
    if (this.updatePrizeCounter()) return true;
    const g = this.miniGame;
    if (!g) {
      if (p.isDead || p.isSailing || p.isFlying || p.isRiding) return false;
      const booth = this.miniBooths.find((b) => distance(p.pos.x, p.pos.z, b.x, b.z) < 1.6);
      if (!booth) return false;
      const info = Game.MINI_INFO[booth.kind];
      const best = Number(localStorage.getItem(info.best) ?? "0");
      const coins = getCoins(this.registry.get("coins"));
      this.setMessage(`${info.label}: ${info.what}! It costs ${Game.MINI_PRICE} coins. Win 1, 5, 10 or 20 🎟️ tickets (the better you do, the more you get)! Press F (you have ${coins} coins).${best ? ` Best: ${best}` : ""}`, 300);
      if (!this.input.justPressed("KeyF")) return true;
      this.input.consume("KeyF");
      if (coins < Game.MINI_PRICE) {
        this.setMessage(`You need ${Game.MINI_PRICE} coins to play.`, 2000);
        return true;
      }
      this.registry.set("coins", changeCoins(this.registry.get("coins"), -Game.MINI_PRICE));
      playQuestComplete();
      if (booth.kind === "moles") this.miniGame = { kind: "moles", until: now + 30_000, score: 0, up: new Map(), nextAt: now + 800 };
      else if (booth.kind === "apples") {
        this.startAppleArcade();
        return true;
      }
      else this.miniGame = { kind: "strong", tries: 3, best: 0, aimStart: now, flyStart: 0, power: 0, dinged: false };
      this.toast(booth.kind === "moles" ? "🐹 GO! Whack the moles when they pop up!" : "🔔 Watch the power bar and press F when it's FULL!", 2500, "#ffe08a");
      return true;
    }
    if (g.kind === "moles") this.updateMoles(g, attacking);
    else if (g.kind === "apples") this.updateApples(g);
    else this.updateStrongman(g);
    return true;
  }

  private finishMiniGame(kind: "moles" | "apples" | "strong", score: number, tokens: number, extra = "") {
    const info = Game.MINI_INFO[kind];
    const best = Number(localStorage.getItem(info.best) ?? "0");
    const record = score > best;
    if (record) localStorage.setItem(info.best, String(score));
    this.giveTokens(tokens);
    this.miniGame = undefined;
    this.festHudText(undefined);
    playQuestComplete();
    this.toast(`${info.label}: ${extra}score ${score}! +${tokens} 🎟️ tickets!${record ? " 🏆 NEW RECORD!" : ""}`, 5000, "#ffe08a");
  }

  private updateMoles(g: Extract<NonNullable<Game["miniGame"]>, { kind: "moles" }>, attacking: boolean) {
    const now = this.now;
    const p = this.player;
    // Pop a new mole up in an empty hole every so often (faster near the end).
    if (now >= g.nextAt) {
      g.nextAt = now + (g.until - now < 10_000 ? 420 : 620);
      const free = this.moleHoles.map((_, i) => i).filter((i) => !g.up.has(i));
      if (free.length) g.up.set(free[Math.floor(Math.random() * free.length)], { until: now + 800 + Math.random() * 400, gold: Math.random() < 0.12 });
    }
    this.moleHoles.forEach((h, i) => {
      const up = g.up.get(i);
      if (up && now > up.until) g.up.delete(i);
      const target = g.up.has(i) ? 0.1 : -0.5;
      h.mole.position.y += (target - h.mole.position.y) * 0.35;
      h.mole.visible = h.mole.position.y > -0.45;
      const body = h.mole.children[0] as THREE.Mesh;
      body.material = mat(up?.gold ? 0xffd23a : 0x7a5236, up?.gold ? { emissive: 0x806010 } : {});
    });
    if (attacking) {
      const hx = p.pos.x + p.facing.x * 0.8;
      const hz = p.pos.z + p.facing.z * 0.8;
      for (const [i, up] of [...g.up]) {
        const h = this.moleHoles[i];
        if (distance(hx, hz, h.x, h.z) > 1.0) continue;
        g.up.delete(i);
        g.score += up.gold ? 3 : 1;
        this.juice.burst(this.worldScene, h.x, 0.5, h.z, up.gold ? [0xffd23a, 0xffffff] : [0x7a5236, 0xffffff], 10, 2.5, 0.18, 2);
        this.floatText(up.gold ? "+3!" : "BONK! +1", h.x, 1.4, h.z, up.gold ? "#ffe08a" : "#ffffff");
        playHit();
      }
    }
    const left = Math.max(0, Math.ceil((g.until - now) / 1000));
    this.festHudText(`🐹 WHACK-A-MOLE · ⏱ ${left}s · Score: ${g.score}`);
    if (now >= g.until || p.isDead) {
      g.up.clear();
      for (const h of this.moleHoles) {
        h.mole.position.y = -0.5;
        h.mole.visible = false;
      }
      this.finishMiniGame("moles", g.score, Game.tokenTier(g.score, 8, 16, 25));
    }
  }

  private updateApples(g: Extract<NonNullable<Game["miniGame"]>, { kind: "apples" }>) {
    const now = this.now;
    const p = this.player;
    const booth = this.miniBooths.find((b) => b.kind === "apples")!;
    const cx = booth.x;
    const cz = booth.z + 3.8;
    const FALL = 1500;
    if (now >= g.nextAt && now < g.until - FALL) {
      g.nextAt = now + (g.until - now < 12_000 ? 380 : 520);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 4;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const roll = Math.random();
      const type = roll < 0.12 ? "gold" : roll < 0.3 ? "rotten" : "red";
      const color = type === "gold" ? 0xffd23a : type === "rotten" ? 0x6a4a2a : 0xe8302a;
      const ball = Game.placed(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat(color, type === "gold" ? { emissive: 0x806010 } : {})), x, 9, z);
      const ring = Game.placed(new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })), x, 0.06, z);
      ring.rotation.x = -Math.PI / 2;
      this.worldGroup.add(ball, ring);
      g.apples.push({ ball, ring, x, z, start: now, type });
    }
    g.apples = g.apples.filter((a) => {
      const t = (now - a.start) / FALL;
      a.ball.position.y = 9 * (1 - t * t) + 0.2;
      a.ring.scale.setScalar(1.4 - t * 0.6);
      if (t < 1) return true;
      this.worldGroup.remove(a.ball, a.ring);
      if (distance(p.pos.x, p.pos.z, a.x, a.z) < 0.95) {
        const pts = a.type === "gold" ? 3 : a.type === "rotten" ? -2 : 1;
        g.score = Math.max(0, g.score + pts);
        this.floatText(pts > 0 ? `+${pts}` : "Yuck! -2", a.x, 2, a.z, pts > 0 ? "#ffe08a" : "#c89a6a");
        if (pts > 0) playPop(a.type === "gold");
        else playHit();
        this.juice.burst(this.worldScene, a.x, 1, a.z, pts > 0 ? [0xe8302a, 0xffffff] : [0x6a4a2a], 8, 2, 0.15, 2);
      }
      return false;
    });
    const left = Math.max(0, Math.ceil((g.until - now) / 1000));
    this.festHudText(`🍎 APPLE CATCH · ⏱ ${left}s · Score: ${g.score}`);
    if (now >= g.until || p.isDead) {
      for (const a of g.apples) this.worldGroup.remove(a.ball, a.ring);
      g.apples = [];
      this.finishMiniGame("apples", g.score, Game.tokenTier(g.score, 8, 15, 25));
    }
  }

  private updateStrongman(g: Extract<NonNullable<Game["miniGame"]>, { kind: "strong" }>) {
    const now = this.now;
    const tower = this.strongTower;
    if (!tower) {
      this.miniGame = undefined;
      return;
    }
    const TOP = 5.0;
    if (!g.flyStart) {
      // The power bar goes up and down: press F at the top!
      const t = ((now - g.aimStart) / 900) % 2;
      const power = t < 1 ? t : 2 - t;
      const bars = Math.round(power * 20);
      const color = power > 0.93 ? "#ff4a3a" : power > 0.7 ? "#ffa83a" : "#5ad85a";
      this.festHudText(`🔔 STRONGMAN · Tries left: ${g.tries} · Best: ${Math.round(g.best * 100)}<br><span style="color:${color};letter-spacing:-1px">${"█".repeat(bars)}</span><span style="opacity:.3">${"█".repeat(20 - bars)}</span><br><span style="font-size:12px">Press F when it's FULL!</span>`);
      if (this.input.justPressed("KeyF")) {
        this.input.consume("KeyF");
        g.power = power;
        g.flyStart = now;
        g.dinged = false;
        playHit();
      }
      return;
    }
    // The puck flies up the tower, then slides back down.
    const height = g.power * TOP;
    const t = (now - g.flyStart) / 1000;
    const up = Math.min(1, t / 0.55);
    const y = t < 0.85 ? height * (1 - (1 - up) * (1 - up)) : height * Math.max(0, 1 - (t - 0.85) / 0.6);
    tower.puck.position.y = 0.35 + y;
    if (t >= 0.55 && !g.dinged) {
      g.dinged = true;
      if (g.power > 0.93) {
        playQuestComplete();
        this.juice.burst(this.worldScene, tower.x, 5.6, tower.z, [0xffd23a, 0xffffff, 0xff4a3a], 20, 4, 0.22, 2);
        this.floatText("🔔 DING DING!", tower.x, 6.3, tower.z, "#ffe08a", 1500);
      } else this.floatText(`${Math.round(g.power * 100)}!`, tower.x, 0.6 + height, tower.z, "#ffffff");
    }
    tower.bell.rotation.z = g.power > 0.93 && t > 0.55 && t < 1.5 ? Math.sin(t * 30) * 0.3 : 0;
    if (t < 1.5) return;
    g.best = Math.max(g.best, g.power);
    g.tries--;
    g.flyStart = 0;
    g.aimStart = now;
    tower.puck.position.y = 0.35;
    if (g.tries > 0) return;
    const score = Math.round(g.best * 100);
    const rang = g.best > 0.93;
    this.finishMiniGame("strong", score, rang ? 20 : g.best >= 0.8 ? 10 : g.best >= 0.6 ? 5 : 1, rang ? "You RANG THE BELL! " : "");
  }

  /** Lay out 8 rings in a big loop around the festival, on open ground. */
  private startRace() {
    const f = this.festival!;
    const rings: Array<{ mesh: THREE.Mesh; x: number; z: number }> = [];
    for (let i = 0; i < 8; i++) {
      let placed = false;
      for (const r of [14, 11, 17, 8, 20]) {
        const a = (i / 8) * Math.PI * 2;
        const x = f.x + Math.cos(a) * r;
        const z = f.z + 2 + Math.sin(a) * r * 0.8;
        if (!isIslandTile(Math.floor(x), Math.floor(z)) || isWaterTile(Math.floor(x), Math.floor(z)) || this.collision.hits(x, z, 0.6)) continue;
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 8, 28), new THREE.MeshBasicMaterial({ color: 0x4ab8ff, transparent: true, opacity: 0.25, depthWrite: false }));
        mesh.position.set(x, 1.0, z);
        this.worldGroup.add(mesh);
        rings.push({ mesh, x, z });
        placed = true;
        break;
      }
      if (!placed) continue;
    }
    this.festGame = { kind: "race", until: this.now + 45_000, start: this.now, rings, next: 0 };
    this.toast("🏁 GO! Run through the glowing ring, then the next one lights up!", 2500, "#bfe6ff");
  }

  // --- The Volcano on Volcano Isle: it smokes, glows, and ERUPTS: dodge the lava bombs! ---

  private volcano?: { x: number; z: number; topY: number; crater: THREE.Mesh; light: THREE.PointLight; smoke: THREE.Mesh[] };
  private nextEruptAt = 20_000;
  private eruptUntil = 0;
  private nextBombAt = 0;
  private lavaBombs: Array<{ ring: THREE.Mesh; ball: THREE.Mesh; x: number; z: number; land: number; start: number }> = [];
  private lavaGems: Array<{ mesh: THREE.Mesh; x: number; z: number }> = [];
  private fireImps: Enemy[] = [];

  private placeVolcano() {
    const isl = ISLANDS.find((i) => i.id === "volcano");
    if (!isl) return;
    const exclusions = getOpenGroundExclusions();
    const clear = (cx: number, cz: number) => {
      for (let tz = Math.floor(cz) - 6; tz <= Math.floor(cz) + 6; tz++) for (let tx = Math.floor(cx) - 6; tx <= Math.floor(cx) + 6; tx++) if (!isOpenGround(tx, tz, exclusions)) return false;
      for (let dz = -6; dz <= 6; dz += 1.5) for (let dx = -6; dx <= 6; dx += 1.5) if (this.collision.hits(cx + dx, cz + dz, 0.4)) return false;
      return true;
    };
    for (let r = 8; r <= 30; r += 2) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const x = Math.floor(isl.x + Math.cos(a) * r) + 0.5;
        const z = Math.floor(isl.y + Math.sin(a) * r * 0.75) + 0.5;
        if (!clear(x, z)) continue;
        this.buildVolcano(x, z);
        // The Volcano Escape sign, on open ground at the foot of the volcano.
        for (let j = 0; j < 16; j++) {
          const b = Math.PI / 2 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * (Math.PI / 8);
          const sx = x + Math.cos(b) * 7.6;
          const sz = z + Math.sin(b) * 7.6;
          const tx = Math.floor(sx);
          const tz = Math.floor(sz);
          if (!isIslandTile(tx, tz) || isWaterTile(tx, tz) || isPondWater(tx, tz) || this.collision.hits(sx, sz, 0.6)) continue;
          this.lavaSpot = { x: sx, z: sz };
          const post = Game.placed(boxMesh(0.16, 2, 0.16, 0x3a302c), sx, groundHeightAt(sx, sz, 0), sz);
          const sign = textSign("🌋 VOLCANO ESCAPE · F", 2.6, 0.45, "#5a1a0a", "#ffd8a0");
          sign.position.set(sx, groundHeightAt(sx, sz, 0) + 2.2, sz);
          sign.rotation.y = Math.atan2(sx - x, sz - z);
          this.worldGroup.add(post, sign);
          break;
        }
        return;
      }
    }
  }

  private buildVolcano(x: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a302c, roughness: 1, flatShading: true });
    const H = 9;
    const mountain = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 6.2, H, 18, 4), rockMat);
    // Lumpy sides.
    const pos = mountain.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (Math.abs(y) > H / 2 - 0.01) continue;
      const f = 1 + Math.sin(i * 12.9898) * 0.08;
      pos.setX(i, pos.getX(i) * f);
      pos.setZ(i, pos.getZ(i) * f);
    }
    mountain.geometry.computeVertexNormals();
    mountain.position.y = H / 2;
    mountain.castShadow = true;
    g.add(mountain);
    // The crater, full of bubbling lava.
    const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff4a00, emissiveIntensity: 1.6 });
    const crater = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.15, 18), lavaMat);
    crater.position.y = H - 0.15;
    g.add(crater);
    // Glowing lava streams running down the sides.
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + 0.4;
      const stream = new THREE.Mesh(new THREE.BoxGeometry(0.35, H * 1.1, 0.12), lavaMat);
      const mid = (1.6 + 6.2) / 2 + 0.1;
      // Lean the top in toward the crater, lying along the slope.
      stream.rotation.set(0, -a + Math.PI / 2, 0);
      stream.rotateX(-Math.atan2(6.2 - 1.6, H));
      stream.position.set(Math.cos(a) * mid, H / 2, Math.sin(a) * mid);
      g.add(stream);
    }
    const light = new THREE.PointLight(0xff6a2a, 3, 22, 1.4);
    light.position.y = H + 1;
    g.add(light);
    // Smoke puffs rising out of the top.
    const smoke: THREE.Mesh[] = [];
    const smokeMat = new THREE.MeshStandardMaterial({ color: 0x6a6460, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), smokeMat);
      puff.userData.t = i / 8;
      smoke.push(puff);
      g.add(puff);
    }
    const sign = textSign("🌋 THE VOLCANO · watch out when it erupts!", 4.4, 0.55, "#5a1a0a", "#ffd8a0");
    sign.position.set(0, 2.2, 6.6);
    g.add(sign);
    this.worldGroup.add(g);
    this.collision.add(x, z, 10, 10);
    this.volcano = { x, z, topY: H, crater, light, smoke };
  }

  private updateVolcano(dt: number) {
    const v = this.volcano;
    if (!v) return;
    const now = this.now;
    const t = now / 1000;
    const erupting = now < this.eruptUntil;
    // Smoke drifts up (thick and fast during an eruption).
    for (const puff of v.smoke) {
      puff.userData.t = (puff.userData.t + dt * (erupting ? 0.5 : 0.12)) % 1;
      const k = puff.userData.t;
      puff.position.set(Math.sin(k * 7 + puff.id) * 0.8 * k, v.topY + 0.5 + k * (erupting ? 9 : 6), Math.cos(k * 5 + puff.id) * 0.8 * k);
      puff.scale.setScalar(0.5 + k * (erupting ? 2.6 : 1.6));
      (puff.material as THREE.MeshStandardMaterial).color.setHex(erupting ? 0x3a3230 : 0x6a6460);
    }
    v.crater.position.y = v.topY - 0.15 + Math.sin(t * 2) * 0.05;
    v.light.intensity = erupting ? 6 + Math.random() * 3 : 2.5 + Math.sin(t * 3) * 0.5;

    const p = this.player;
    const onIsle = islandAt(p.pos.x, p.pos.z)?.id === "volcano" && !p.isFlying;
    const near = distance(p.pos.x, p.pos.z, v.x, v.z) < 34;
    // Every so often while you're nearby, it erupts!
    if (onIsle && near && !erupting && now >= this.nextEruptAt && !p.isDead) {
      this.eruptUntil = now + 8000;
      this.nextEruptAt = now + 45_000 + Math.random() * 30_000;
      this.nextBombAt = now + 800;
      this.juice.shake(0.5);
      playThunder();
      this.toast("🌋 THE VOLCANO IS ERUPTING! Dodge the lava bombs (red circles)! Fire imps are coming out!", 4500, "#ffb080");
      // Fire imps climb out of the lava (at most 4 at once).
      this.fireImps = this.fireImps.filter((e) => !e.gone && !e.dead);
      for (let i = this.fireImps.length; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const ix = v.x + Math.cos(a) * 6.8;
        const iz = v.z + Math.sin(a) * 6.8;
        if (this.collision.hits(ix, iz, 0.4)) continue;
        const imp = new Enemy(ix, iz, Math.random() < 0.3 ? "wraith" : "goblin");
        imp.makeFiery();
        this.fireImps.push(imp);
        this.enemies.push(imp);
        this.worldGroup.add(imp.root);
        this.juice.burst(this.worldScene, ix, 0.5, iz, [0xff6a1a, 0xffd23a, 0x3a3230], 14, 3, 0.25, 4);
      }
    }
    // Lava bombs: a red warning circle, then a glowing rock comes flying down out of the crater.
    if (erupting && now >= this.nextBombAt && onIsle) {
      this.nextBombAt = now + 550 + Math.random() * 400;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 3.5;
      const tx = p.pos.x + Math.cos(a) * r;
      const tz = p.pos.z + Math.sin(a) * r;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 24), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(tx, this.heightAt(tx, tz, 0) + 0.06, tz);
      this.worldGroup.add(ring);
      const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff3a00, emissiveIntensity: 2 }));
      ball.position.set(v.x, v.topY, v.z);
      this.worldGroup.add(ball);
      this.lavaBombs.push({ ring, ball, x: tx, z: tz, start: now, land: now + 1400 });
    }
    this.lavaBombs = this.lavaBombs.filter((b) => {
      const k = Math.min(1, (now - b.start) / (b.land - b.start));
      b.ball.position.set(v.x + (b.x - v.x) * k, v.topY + Math.sin(k * Math.PI) * 8 * (1 - k * 0.3) + (0 - v.topY) * k, v.z + (b.z - v.z) * k);
      b.ball.rotation.x += dt * 6;
      (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.5 * Math.abs(Math.sin(now / 90));
      b.ring.scale.setScalar(1.15 - k * 0.3);
      if (k < 1) return true;
      this.worldGroup.remove(b.ring, b.ball);
      this.juice.burst(this.worldScene, b.x, 0.3, b.z, [0xff6a1a, 0xffd23a, 0x3a3230], 16, 4, 0.24, 7);
      this.juice.shake(0.12);
      if (!p.isDead && !p.isInvulnerable(now) && distance(p.pos.x, p.pos.z, b.x, b.z) < 1.25) this.hurtPlayer(1, b.x, b.z);
      // Sometimes it leaves a glowing lava gem behind: walk over it to grab it.
      if (Math.random() < 0.35 && !isWaterTile(Math.floor(b.x), Math.floor(b.z))) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xff5a00, emissiveIntensity: 1.4 }));
        gem.position.set(b.x, this.heightAt(b.x, b.z, 0) + 0.35, b.z);
        this.worldGroup.add(gem);
        this.lavaGems.push({ mesh: gem, x: b.x, z: b.z });
      }
      return false;
    });
    this.lavaGems = this.lavaGems.filter((gem) => {
      gem.mesh.rotation.y += dt * 2;
      if (p.isDead || distance(p.pos.x, p.pos.z, gem.x, gem.z) > 0.9) return true;
      this.worldGroup.remove(gem.mesh);
      const roll = Math.random();
      const [id, label] = roll < 0.08 ? (["diamond", "a DIAMOND"] as const) : roll < 0.35 ? (["crystal", "a crystal"] as const) : (["coal", "coal"] as const);
      this.inventory = addInventoryItem(this.inventory, id);
      const coins = 5 * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      playPop(id !== "coal");
      this.floatText(`🔥 +${coins} coins, ${label}!`, gem.x, 1.6, gem.z, "#ffb060");
      return false;
    });
    // Leaving the island: the eruption calms down and leftover bombs fizzle out.
    if (!onIsle && this.lavaBombs.length) {
      for (const b of this.lavaBombs) this.worldGroup.remove(b.ring, b.ball);
      this.lavaBombs = [];
    }
  }

  // --- The Sky Castle: floating high above the sea. Only reachable on the griffin! ---

  private static readonly SKY_ID = "dungeon-skycastle";
  private static readonly SKY_BOSS: { id: string; name: string; dungeon: string; kind: EnemyKind; hp: number; reward: Array<[InventoryItemId, number]> } = {
    id: "boss-stormKnight", name: "⚡ Storm Knight", dungeon: "skycastle", kind: "orc", hp: 260, reward: [["goldenApple", 3], ["diamond", 3], ["starShard", 4], ["emerald", 4]],
  };
  private skyCastle?: { x: number; z: number; door: Door; group: THREE.Group; clouds: THREE.Mesh[] };

  /** A mesh moved to (x, y, z): three.js doesn't let you swap out .position itself. */
  private static placed(mesh: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh {
    mesh.position.set(x, y, z);
    return mesh;
  }

  private placeSkyCastle() {
    // Out over open sea, not too far from the Starter Village.
    for (let r = 26; r <= 90; r += 3) {
      for (let k = 0; k < 32; k++) {
        const a = (k / 32) * Math.PI * 2;
        const x = Math.floor(DEFAULT_SPAWN.x + Math.cos(a) * r) + 0.5;
        const z = Math.floor(DEFAULT_SPAWN.y + Math.sin(a) * r) + 0.5;
        if (!Game.waterAround(x, z, 3) || !Game.waterAround(x, z, 7)) continue;
        this.buildSkyCastle(x, z);
        return;
      }
    }
  }

  private buildSkyCastle(x: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, 2.2, z);
    g.scale.setScalar(0.75);
    const rock = mat(0x7a6a5a, { roughness: 1 });
    const stone = mat(0xd8d4cc, { roughness: 0.8 });
    const roof = mat(0x3a5ad8, { roughness: 0.6 });
    // The floating island: grass on top, rock hanging underneath.
    const top = new THREE.Mesh(new THREE.CylinderGeometry(6, 5.5, 0.8, 20), mat(0x5aa84a));
    g.add(top);
    const under = new THREE.Mesh(new THREE.ConeGeometry(5.5, 2.0, 20), rock);
    under.rotation.x = Math.PI;
    under.position.y = -1.4;
    g.add(under);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + (i % 3) * 0.25, 0), rock);
      chunk.position.set(Math.cos(a) * 6.8, -0.6 - (i % 2) * 0.6, Math.sin(a) * 6.8);
      chunk.name = "floaty";
      g.add(chunk);
    }
    // The castle: a keep in the middle and four towers with pointed blue roofs.
    const keep = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), stone);
    keep.position.y = 1.9;
    g.add(keep);
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) {
      g.add(Game.placed(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), stone), i * 1.4, 3.7, s * 1.7));
      g.add(Game.placed(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), stone), s * 1.7, 3.7, i * 1.4));
    }
    for (const [tx, tz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1, 4, 14), stone);
      tower.position.set(tx, 2.4, tz);
      g.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.4, 14), roof);
      cap.position.set(tx, 5.6, tz);
      g.add(cap);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.04), mat(0xffd23a, { emissive: 0x806010, emissiveIntensity: 0.3 }));
      flag.position.set(tx + 0.4, 7.2, tz);
      flag.name = "flag";
      g.add(flag);
      g.add(Game.placed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2), mat(0x5a3a22)), tx, 7.0, tz));
    }
    // A big glowing gate so you can see where to fly.
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.1), new THREE.MeshBasicMaterial({ color: 0x8ad8ff }));
    gate.position.set(0, 1.5, 2.05);
    g.add(gate);
    const sign = textSign("☁ SKY CASTLE ☁ · fly close & press E", 4.2, 0.6, "#1a3a6a", "#ffffff");
    sign.position.set(0, 4.6, 3.4);
    g.add(sign);
    // Puffy clouds drifting around it.
    const clouds: THREE.Mesh[] = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(1.2 + Math.random(), 10, 8), cloudMat);
      c.scale.set(1.8, 0.7, 1.2);
      const a = (i / 10) * Math.PI * 2;
      c.userData.a = a;
      c.userData.r = 8 + Math.random() * 3;
      c.userData.y = -0.5 + Math.random() * 1.5;
      clouds.push(c);
      g.add(c);
    }
    this.worldGroup.add(g);
    const door = {
      spot: { id: Game.SKY_ID, x: Math.floor(x), y: Math.floor(z), variant: "dungeon" },
      buildingId: ALL_BUILDINGS.length + 95,
      x, z, open: false,
      mesh: new THREE.Object3D(),
      solid: { minX: 0, minZ: 0, maxX: 0, maxZ: 0, enabled: false },
      zone: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
      returnX: x, returnZ: z,
    } as unknown as Door;
    this.skyCastle = { x, z, door, group: g, clouds };
  }

  private updateSkyCastle() {
    const c = this.skyCastle;
    if (!c) return;
    const t = this.now / 1000;
    c.group.position.y = 2.2 + Math.sin(t * 0.5) * 0.2;
    for (const cl of c.clouds) {
      const a = cl.userData.a + t * 0.05;
      cl.position.set(Math.cos(a) * cl.userData.r, cl.userData.y, Math.sin(a) * cl.userData.r);
    }
    for (const o of c.group.children) if (o.name === "flag") o.rotation.y = Math.sin(t * 3 + o.position.x) * 0.4;
    const p = this.player;
    if (p.isFlying && !this.griffinLanding && distance(p.pos.x, p.pos.z, c.x, c.z) < 6) this.setMessage("☁️🏰 Press E to fly into the SKY CASTLE!", 300);
  }

  // --- The griffin: a flying friend on a perch near the Starter Village. E to fly, E to land ---

  private static readonly FLY_HEIGHT = 7;
  private skyCollision = new Collision({ minX: 0, minZ: 0, maxX: WORLD_COLS, maxZ: WORLD_ROWS });
  private griffinHome?: { x: number; z: number; model: THREE.Group };
  private griffinLanding = false;
  private flyHeight = 0;

  /** Its perch: a rock on open grass near the village (the same spot every time). */
  private placeGriffinPerch() {
    const exclusions = getOpenGroundExclusions();
    const clear = (cx: number, cz: number) => {
      for (let tz = Math.floor(cz) - 2; tz <= Math.floor(cz) + 2; tz++) for (let tx = Math.floor(cx) - 2; tx <= Math.floor(cx) + 2; tx++) if (!isOpenGround(tx, tz, exclusions)) return false;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (this.collision.hits(cx + dx, cz + dz, 0.4)) return false;
      return true;
    };
    for (let r = 10; r <= 50; r += 2) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2 + Math.PI;
        const x = Math.floor(DEFAULT_SPAWN.x + Math.cos(a) * r) + 0.5;
        const z = Math.floor(DEFAULT_SPAWN.y + Math.sin(a) * r) + 0.5;
        if (!clear(x, z)) continue;
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0x8a8a86, flatShading: true, roughness: 0.9 }));
        rock.scale.set(1.4, 0.45, 1.2);
        rock.position.y = 0.3;
        g.add(rock);
        const griffin = buildGriffin();
        griffin.root.position.y = 0.55;
        griffin.wingL.rotation.z = 0.9;
        griffin.wingR.rotation.z = -0.9;
        g.add(griffin.root);
        const sign = textSign("GRIFFIN · press E to fly", 2.6, 0.4, "#5a3a1a", "#ffe8b0");
        sign.position.set(0, 2.6, 0.6);
        g.add(sign);
        this.worldGroup.add(g);
        this.collision.add(x, z, 1.6, 1.4);
        this.griffinHome = { x, z, model: g };
        return;
      }
    }
  }

  /** E pressed outdoors: get on the griffin by its perch, or land it. True if E was used here. */
  private updateGriffinKey(): boolean {
    const p = this.player;
    const home = this.griffinHome;
    if (p.isDead) return false;
    if (p.isFlying) {
      if (this.griffinLanding) return true;
      const castle = this.skyCastle;
      if (castle && distance(p.pos.x, p.pos.z, castle.x, castle.z) < 6) {
        p.setFlying(false);
        playDoorOpen();
        this.enterBuilding(castle.door);
        return true;
      }
      if (!this.landFits(p.pos.x, p.pos.z)) {
        // Over a tree or a roof? Land on the nearest open ground close by instead.
        const spot = this.findSpot((x, z) => this.landFits(x, z), 0.5, 8);
        if (!spot) {
          this.setMessage("🦅 You can only land over an island. Fly over land and press E again!", 2500);
          return true;
        }
        p.setPosition(spot.x, spot.z);
      }
      this.griffinLanding = true;
      this.setMessage("Gliding down...", 1500);
      return true;
    }
    if (!home || distance(p.pos.x, p.pos.z, home.x, home.z) > 4.2) return false;
    if (p.isSailing || p.swimming) {
      this.setMessage("🦅 Get out of the water first, then press E by the griffin!", 2500);
      return true;
    }
    if (p.isRiding) {
      // Hop off your horse and onto the griffin.
      p.setRiding(false);
      this.applyUpgrades();
    }
    p.setFlying(true);
    this.flyHeight = p.elevation;
    this.griffinLanding = false;
    home.model.children[1].visible = false;
    playWhistle();
    this.juice.burst(this.worldScene, p.pos.x, 1, p.pos.z, [0xf4eee0, 0xc8964a, 0xffe08a], 22, 3, 0.26, 2);
    this.toast("🦅 Up, up and away! Fly with WASD or the ARROW KEYS. To get OFF: fly over land and press E.", 6000, "#ffe8b0");
    return true;
  }

  /** Near the perch: tell you how to fly. */
  private griffinHint() {
    const home = this.griffinHome;
    const p = this.player;
    if (!home || p.isFlying || p.isDead || this.area !== "world") return;
    if (distance(p.pos.x, p.pos.z, home.x, home.z) < 4.2) this.setMessage("🦅 Press E to climb on the griffin and FLY! (Press E again over land to get off)", 300);
  }

  /** Finished gliding down: hop off, and the griffin flies home to its perch. */
  private updateGriffinLanding() {
    const p = this.player;
    if (!p.isFlying || !this.griffinLanding || this.flyHeight - this.heightAt(p.pos.x, p.pos.z, 0) > 0.15) return;
    p.setFlying(false);
    this.griffinLanding = false;
    p.elevation = this.heightAt(p.pos.x, p.pos.z, 0);
    this.lastSafePos = { x: p.pos.x, z: p.pos.z };
    p.syncModel();
    if (this.griffinHome) this.griffinHome.model.children[1].visible = true;
    playPop();
    const isl = islandAt(p.pos.x, p.pos.z);
    this.toast(isl ? `🦅 You landed on ${isl.name}! Your griffin flies home to its perch.` : "🦅 You landed! Your griffin flies home.", 3000, "#ffe8b0");
  }

  // --- The Kraken: a giant sea monster that rises at night while you sail. Space fires the cannon! ---

  private kraken?: Kraken;
  private nextKrakenCheck = 30_000;
  private nextSlamAt = 0;
  private nextShotAt = 0;
  private krakenBeatenDay = -1;
  private krakenTip = false;
  private cannonballs: Array<{ mesh: THREE.Mesh; fx: number; fz: number; tx: number; tz: number; kraken: boolean; born: number; pirate?: boolean }> = [];
  private krakenBar?: { wrap: HTMLDivElement; fill: HTMLDivElement };

  /** Cannonballs fly in an arc: onto the Kraken's head, or out to sea with a splash. */
  private updateCannonballs() {
    const now = this.now;
    this.cannonballs = this.cannonballs.filter((b) => {
      const t = (now - b.born) / 650;
      if (t >= 1) {
        this.worldScene.remove(b.mesh);
        const k = this.kraken;
        if (b.kraken && k && !k.sinking) this.cannonHit(k);
        else if (b.pirate) this.pirateHit();
        else if (!b.kraken) this.juice.burst(this.worldScene, b.tx, 0.1, b.tz, [0xffffff, 0xcfeeff], 14, 3.5, 0.26, 6);
        return false;
      }
      b.mesh.position.set(b.fx + (b.tx - b.fx) * t, 1 + Math.sin(t * Math.PI) * (b.kraken ? 5 : 3) + (b.kraken ? t * 3 : -t), b.fz + (b.tz - b.fz) * t);
      return true;
    });
  }

  private updateKraken() {
    const p = this.player;
    const now = this.now;
    this.updateCannonballs();
    const night = getNightAmount();
    const k = this.kraken;
    if (!k) {
      if (this.krakenBar) this.krakenBar.wrap.style.display = "none";
      // It only comes at night, out in the open sea, and once a night at most after you beat it.
      if (!p.isSailing || night < 0.6 || now < this.nextKrakenCheck || this.area !== "world" || getClock().day === this.krakenBeatenDay) return;
      this.nextKrakenCheck = now + 8000;
      if (Math.random() > 0.2) return;
      const kx = p.pos.x + p.facing.x * 16;
      const kz = p.pos.z + p.facing.z * 16;
      if (!Game.waterAround(kx, kz, 7) || !Game.waterAround(p.pos.x, p.pos.z, 4)) return;
      const hp = Math.round(30 * (1 + 0.2 * (playerLevel() - 1)));
      this.kraken = new Kraken(this.worldScene, kx, kz, hp);
      this.nextSlamAt = now + 4500;
      this.juice.shake(0.6);
      playThunder(0.1);
      this.toast(this.krakenTip
        ? "🐙 THE KRAKEN RISES AGAIN!"
        : "🐙 THE KRAKEN RISES FROM THE DEEP! Press SPACE to fire your cannon! Steer away from the RED RINGS, that's where its tentacles will slam down!", this.krakenTip ? 3000 : 7500, "#e8b8ff");
      this.krakenTip = true;
      return;
    }
    // It sinks away if you leave, get off your boat, or the sun comes up.
    const far = distance(p.pos.x, p.pos.z, k.x, k.z) > 55;
    if (!k.sinking && (far || !p.isSailing || night < 0.3 || p.isDead || this.area !== "world")) {
      k.sinking = true;
      if (k.hp > 0) this.toast("🐙 The Kraken sinks back into the deep... for now.", 3000, "#e8b8ff");
    }
    const landed = k.update(now, this.worldScene);
    for (const s of landed) {
      this.juice.burst(this.worldScene, s.x, 0.2, s.z, [0xffffff, 0xcfeeff, 0x9ad8ff], 26, 5, 0.32, 6);
      this.juice.shake(0.35);
      playThunder(0.6);
      if (p.isSailing && distance(p.pos.x, p.pos.z, s.x, s.z) < 2.1) this.hurtPlayer(2, s.x, s.z);
    }
    if (k.sinking) {
      if (k.rise < 0.04) {
        k.remove(this.worldScene);
        this.kraken = undefined;
        for (const b of this.cannonballs) this.worldScene.remove(b.mesh);
        this.cannonballs = [];
      }
    } else if (k.rise > 0.8 && now >= this.nextSlamAt) {
      // Aim a little ahead of the boat. When it's hurt, it gets angry: two at once!
      const angry = k.hp < k.maxHp / 2;
      this.nextSlamAt = now + (angry ? 2300 : 3200) + Math.random() * 800;
      const lead = p.sailPace * 2.5;
      k.startSlam(this.worldScene, p.pos.x + p.facing.x * lead, p.pos.z + p.facing.z * lead, now, 1400);
      if (angry) {
        const a = Math.random() * Math.PI * 2;
        k.startSlam(this.worldScene, p.pos.x + Math.cos(a) * 3, p.pos.z + Math.sin(a) * 3, now, 1700);
      }
    }
    this.updateKrakenBar(k);
  }

  private fireCannon() {
    const k = this.kraken;
    const p = this.player;
    if (this.now < this.nextShotAt) return;
    this.nextShotAt = this.now + 700;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat(0x2a2a2e, { metalness: 0.6 }));
    ball.position.set(p.pos.x, 1, p.pos.z);
    this.worldScene.add(ball);
    // At the Kraken if it's up and close enough; otherwise straight ahead, splashing into the sea.
    const atKraken = !!k && !k.sinking && k.rise > 0.6 && distance(p.pos.x, p.pos.z, k.x, k.z) < 32;
    const pir = this.pirate;
    const atPirate = !atKraken && !!pir && pir.hp > 0 && distance(p.pos.x, p.pos.z, pir.x, pir.z) < 30;
    const tx = atKraken ? k!.x : atPirate ? pir!.x : p.pos.x + p.facing.x * 14;
    const tz = atKraken ? k!.z : atPirate ? pir!.z : p.pos.z + p.facing.z * 14;
    this.cannonballs.push({ mesh: ball, fx: p.pos.x, fz: p.pos.z, tx, tz, kraken: atKraken, born: this.now, pirate: atPirate });
    this.juice.burst(this.worldScene, p.pos.x + p.facing.x * 0.8, 0.9, p.pos.z + p.facing.z * 0.8, [0xffc040, 0xff7a2a, 0x8a8a8a], 12, 3, 0.26, 1);
    this.juice.shake(0.15);
    playHit();
  }

  private cannonHit(k: Kraken) {
    const dmg = 1 + Math.floor(swordLevel() / 3);
    k.hp = Math.max(0, k.hp - dmg);
    k.hitFlash(this.now);
    this.juice.burst(this.worldScene, k.x, 4, k.z + 2, [0xffc040, 0xff5a3a, 0xffffff], 18, 4, 0.3, 4);
    this.floatText(`-${dmg}`, k.x, 7, k.z, "#ffb0b0", 0, 22);
    playHit();
    if (k.hp > 0) return;
    // Beaten!
    k.sinking = true;
    this.krakenBeatenDay = getClock().day;
    const beaten = Number(localStorage.getItem("greenmeadowKrakens") ?? "0") + 1;
    localStorage.setItem("greenmeadowKrakens", String(beaten));
    const coins = 500 * this.coinBoost();
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.inventory = { ...this.inventory, diamond: this.inventory.diamond + 2, starShard: this.inventory.starShard + 2, gold: this.inventory.gold + 5, shell: this.inventory.shell + 5 };
    this.juice.burst(this.worldScene, k.x, 4, k.z, [0xffe08a, 0xffffff, 0xe8b8ff], 60, 7, 0.36);
    this.juice.shake(0.8);
    playQuestComplete();
    this.toast(`🐙 YOU DEFEATED THE KRAKEN! +${coins} coins, 2 diamonds, 2 star shards, 5 gold and 5 shells! (Krakens beaten: ${beaten})`, 8000, "#ffe08a");
  }

  private updateKrakenBar(k: Kraken) {
    if (!this.krakenBar) {
      const wrap = document.createElement("div");
      Object.assign(wrap.style, { position: "fixed", left: "50%", top: "64px", transform: "translateX(-50%)", width: "min(460px,60vw)", zIndex: "50", fontFamily: "'Trebuchet MS',system-ui,sans-serif", textAlign: "center", pointerEvents: "none" });
      wrap.innerHTML = `<div style="color:#f0d0ff;font-weight:900;font-size:17px;text-shadow:0 0 4px #000,2px 2px 0 #000;margin-bottom:3px;letter-spacing:1px">🐙 THE KRAKEN</div>`;
      const bar = document.createElement("div");
      Object.assign(bar.style, { height: "16px", background: "rgba(20,10,20,.75)", border: "2px solid #f0d0ff", borderRadius: "9px", overflow: "hidden" });
      const fill = document.createElement("div");
      Object.assign(fill.style, { height: "100%", width: "100%", background: "linear-gradient(180deg,#c86aff,#7a2aaa)", transition: "width .2s" });
      bar.appendChild(fill);
      wrap.appendChild(bar);
      document.body.appendChild(wrap);
      this.krakenBar = { wrap, fill };
    }
    this.krakenBar.wrap.style.display = k.sinking ? "none" : "block";
    this.krakenBar.fill.style.width = `${(k.hp / k.maxHp) * 100}%`;
  }

  // --- Treasure at sea: barrels, bottles and rare chests float out on the water ---

  private seaLoot: { kind: "barrel" | "bottle" | "chest"; mesh: THREE.Group; x: number; z: number; born: number }[] = [];
  private nextLootCheck = 0;

  private static readonly BOTTLE_NOTES = [
    "\"Ahoy! The Shadow King fears those who beat all four Guardians...\"",
    "\"Dive past danger! A roll (Q) at the right moment means no damage.\"",
    "\"Five quick hits in a row and the coins come rolling in.\"",
    "\"Captain Barnacle's map: the far isles hide the richest dungeons.\"",
    "\"If lost at sea, press J. The warp stones always find their way home.\"",
    "\"Hold Space to charge your sword... then let go and SPIN!\"",
    "\"Storms bring giants. Giants bring treasure.\"",
  ];

  private buildLoot(kind: "barrel" | "bottle" | "chest"): THREE.Group {
    const g = new THREE.Group();
    if (kind === "barrel") {
      const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.75, 14), mat(0x8a5a32));
      wood.rotation.z = Math.PI / 2;
      g.add(wood);
      for (const x of [-0.24, 0, 0.24]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 6, 18), mat(0x4a4a4e, { metalness: 0.5 }));
        band.rotation.y = Math.PI / 2;
        band.position.x = x;
        g.add(band);
      }
    } else if (kind === "bottle") {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 12), mat(0x5ac890, { transparent: true, opacity: 0.7, emissive: 0x2a8a5a, emissiveIntensity: 0.4 }));
      glass.rotation.z = Math.PI / 2.6;
      g.add(glass);
      const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), mat(0xf4ead0));
      paper.rotation.z = Math.PI / 2.6;
      g.add(paper);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), mat(0xb08050));
      cork.position.set(0.24, 0.12, 0);
      cork.rotation.z = Math.PI / 2.6;
      g.add(cork);
    } else {
      g.add(boxMesh(0.8, 0.45, 0.55, 0x7a4a26, 0, -0.1, 0));
      g.add(boxMesh(0.84, 0.18, 0.59, 0xd6a832, 0, 0.32, 0));
      g.add(boxMesh(0.14, 0.16, 0.06, 0xffe07a, 0, 0.18, 0.29, { emissive: 0xffc83a, emissiveIntensity: 0.6 }));
    }
    // A golden glint above it so you can spot it from far away.
    const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mat(0xffe07a, { emissive: 0xffd040, emissiveIntensity: 1.6 }));
    glint.name = "glint";
    glint.position.y = 1.1;
    g.add(glint);
    return g;
  }

  private updateSeaTreasure() {
    const p = this.player;
    const now = this.now;
    // Every few seconds: drop far-away treasure, and float new treasure out ahead.
    if (now >= this.nextLootCheck) {
      this.nextLootCheck = now + 2500;
      this.seaLoot = this.seaLoot.filter((l) => {
        if (distance(l.x, l.z, p.pos.x, p.pos.z) < 90) return true;
        this.worldScene.remove(l.mesh);
        return false;
      });
      if (this.seaLoot.length < 6) {
        for (let tries = 0; tries < 12; tries++) {
          const a = Math.random() * Math.PI * 2;
          const r = 22 + Math.random() * 30;
          const x = p.pos.x + Math.sin(a) * r;
          const z = p.pos.z + Math.cos(a) * r;
          if (!this.boatFits(x, z) || !this.boatFits(x + 2, z) || !this.boatFits(x - 2, z)) continue;
          const roll = Math.random();
          const kind = roll < 0.06 ? "chest" : roll < 0.3 ? "bottle" : "barrel";
          const mesh = this.buildLoot(kind);
          mesh.position.set(x, -0.25, z);
          this.worldScene.add(mesh);
          this.seaLoot.push({ kind, mesh, x, z, born: now });
          break;
        }
      }
    }
    // Bob on the waves, and get picked up when the boat sails into it.
    this.seaLoot = this.seaLoot.filter((l) => {
      const t = (now - l.born) / 1000;
      l.mesh.position.y = -0.25 + Math.sin(t * 1.8 + l.x) * 0.06;
      l.mesh.rotation.y = t * 0.4;
      const glint = l.mesh.getObjectByName("glint");
      if (glint) {
        glint.rotation.y = t * 3;
        glint.position.y = 1.1 + Math.sin(t * 3) * 0.12;
      }
      if (distance(l.x, l.z, p.pos.x, p.pos.z) > 1.6) return true;
      this.worldScene.remove(l.mesh);
      this.collectSeaLoot(l.kind, l.x, l.z);
      return false;
    });
  }

  private collectSeaLoot(kind: "barrel" | "bottle" | "chest", x: number, z: number) {
    this.daily("seaLoot");
    const boost = this.coinBoost();
    const coins = (kind === "chest" ? randomBetween(120, 200) : kind === "bottle" ? randomBetween(30, 60) : randomBetween(8, 25)) * boost;
    this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
    this.floatText(`+${coins} coins`, x, 1.6, z, "#ffe08a", 0, kind === "chest" ? 22 : 16);
    this.juice.burst(this.worldScene, x, 0.2, z, [0xffe08a, 0xffffff, 0x9fe8ff], kind === "chest" ? 40 : 16, kind === "chest" ? 5 : 3, 0.3);
    this.juice.twinkle(this.worldScene, x, 0.5, z, 0xffd23a, 12);
    playPop(true);
    if (kind === "chest") {
      this.juice.shake(0.4);
      playQuestComplete();
      const got = this.gainMaterials([["diamond", 0.5, 1, 1], ["starShard", 0.6, 1, 2], ["emerald", 0.8, 1, 3], ["gold", 1, 2, 4]], x, z);
      this.toast(`💰 SUNKEN TREASURE! +${coins} coins${got.length ? ` and ${got.join(", ")}` : ""}!`, 5000, "#ffe08a");
    } else if (kind === "bottle") {
      const note = Game.BOTTLE_NOTES[Math.floor(Math.random() * Game.BOTTLE_NOTES.length)];
      this.toast(`🍾 A message in a bottle! ${note} (+${coins} coins)`, 6000, "#bfffe0");
    } else {
      const got = this.gainMaterials([["shell", 0.6, 1, 3], ["wood", 0.5, 2, 4], ["iron", 0.25, 1, 2], ["apple", 0.3, 1, 2]], x, z);
      this.toast(`🛢 A floating barrel! +${coins} coins${got.length ? `, ${got.join(", ")}` : ""}`, 2800, "#ffe08a");
    }
  }

  // --- The ocarina: tap notes to play; the right tune turns night into morning, or day into night ---

  private static readonly OCARINA_KEY = "KeyI";
  private ocarinaEl?: HTMLDivElement;
  private ocarinaPlayed: number[] = [];
  private ocarinaBusyUntil = 0;

  private toggleOcarina() {
    if (!this.ocarinaEl) this.ocarinaEl = this.buildOcarinaPanel();
    const open = this.ocarinaEl.style.display === "none";
    this.ocarinaEl.style.display = open ? "block" : "none";
    this.ocarinaPlayed = [];
    if (open) this.toast("🎵 You take out your ocarina. Press Z X C V B N to play notes!", 2600, "#e8d8ff");
  }

  private buildOcarinaPanel(): HTMLDivElement {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", left: "50%", bottom: "92px", transform: "translateX(-50%)", zIndex: "45", display: "none",
      background: "rgba(30,24,48,.86)", border: "2px solid #c8a8ff", borderRadius: "14px", padding: "10px 14px",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#f4ecff", textAlign: "center", boxShadow: "0 0 20px rgba(160,120,255,.5)",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    const name = (n: number[]) => n.map((i) => OCARINA_NOTES[i].key).join(" ");
    el.innerHTML = `<div style="font-weight:900;font-size:16px;margin-bottom:6px">🎵 OCARINA</div>
      <div data-notes style="display:flex;gap:6px;justify-content:center"></div>
      <div style="font-size:12px;margin-top:8px;line-height:1.6">☀️ <b>Song of Dawn</b> (makes it morning): ${name(MORNING_SONG)}<br>
      🌙 <b>Song of Dusk</b> (makes it night): ${name(NIGHT_SONG)}</div>
      <div data-played style="font-size:13px;min-height:18px;margin-top:4px;color:#ffe08a"></div>
      <div style="font-size:11px;opacity:.7">Press the letter keys (or tap the buttons) to play. Press I to put it away</div>`;
    const row = el.querySelector("[data-notes]") as HTMLDivElement;
    OCARINA_NOTES.forEach((note, i) => {
      const b = document.createElement("button");
      b.innerHTML = `<div style="font-size:20px;line-height:1">${note.key}</div><div style="font-size:10px;opacity:.75">${note.name}</div>`;
      Object.assign(b.style, {
        width: "52px", height: "52px", borderRadius: "50%", border: "3px solid #fff", cursor: "pointer",
        background: note.color, color: "#201830", fontWeight: "900", fontSize: "15px", boxShadow: "0 3px 0 rgba(0,0,0,.35)",
      });
      b.addEventListener("pointerup", (e) => {
        e.stopPropagation();
        this.playOcarina(i);
      });
      row.appendChild(b);
    });
    document.body.appendChild(el);
    return el;
  }

  private playOcarina(i: number) {
    if (this.now < this.ocarinaBusyUntil) return;
    const note = OCARINA_NOTES[i];
    playOcarinaNote(note.freq);
    const p = this.player;
    this.floatText("♪", p.pos.x + (Math.random() - 0.5) * 0.8, 2.1, p.pos.z, note.color, 0, 20);
    this.ocarinaPlayed = [...this.ocarinaPlayed, i].slice(-6);
    const shown = this.ocarinaEl?.querySelector("[data-played]");
    if (shown) shown.textContent = this.ocarinaPlayed.map((n) => OCARINA_NOTES[n].key).join(" ");
    const same = (song: number[]) => song.length === this.ocarinaPlayed.length && song.every((n, k) => n === this.ocarinaPlayed[k]);
    const morning = same(MORNING_SONG);
    const night = !morning && same(NIGHT_SONG);
    if (!morning && !night) return;
    // The magic tune! It plays back by itself, then the sky changes.
    this.ocarinaPlayed = [];
    const ms = playOcarinaSong(morning ? MORNING_SONG : NIGHT_SONG) + 400;
    this.ocarinaBusyUntil = this.now + ms;
    this.toast(morning ? "☀️ The Song of Dawn! The sky begins to glow..." : "🌙 The Song of Dusk! The stars are waking up...", ms, morning ? "#ffe8a0" : "#c8b8ff");
    window.setTimeout(() => {
      setTimeOfDay(morning ? 7 * 60 : 21 * 60);
      this.juice.burst(this.scene, p.pos.x, 1.2, p.pos.z, morning ? [0xffe08a, 0xffffff, 0xffb040] : [0xb8a8ff, 0xffffff, 0x6a5aff], 36, 4, 0.3, 2);
      playQuestComplete();
      this.toast(morning ? "☀️ Good morning, Greenmeadow!" : "🌙 Good night... the stars are out.", 3000, morning ? "#ffe8a0" : "#c8b8ff");
      if (shown) shown.textContent = "";
      // The song is done: put the ocarina away by itself.
      if (this.ocarinaEl) this.ocarinaEl.style.display = "none";
      this.ocarinaPlayed = [];
    }, ms);
  }

  // --- Shooting stars: a button pops up, and tapping it in time makes a wish ---

  private wishBtn?: HTMLButtonElement;
  private wishUntil = 0;

  private showWishButton() {
    if (!this.wishBtn) {
      const b = document.createElement("button");
      b.textContent = "🌠 MAKE A WISH!";
      Object.assign(b.style, {
        position: "fixed", left: "50%", top: "22%", transform: "translateX(-50%)", zIndex: "40",
        padding: "12px 26px", fontSize: "22px", fontWeight: "900", cursor: "pointer",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#2a2040",
        background: "linear-gradient(#fff8d8, #ffd84a)", border: "3px solid #fff", borderRadius: "14px",
        boxShadow: "0 0 18px #ffe08a, 0 0 40px rgba(255,224,138,.6)", display: "none",
      });
      // Don't let the tap also walk you somewhere or swing your item.
      for (const ev of ["pointerdown", "mousedown", "touchstart", "click"]) b.addEventListener(ev, (e) => e.stopPropagation());
      b.addEventListener("pointerup", (e) => {
        e.stopPropagation();
        if (b.style.display === "none") return;
        b.style.display = "none";
        // Your wish comes true: 4 coins, straight into your pocket.
        const p = this.player;
        this.registry.set("coins", changeCoins(this.registry.get("coins"), 4));
        this.floatText("+4 coins", p.pos.x, 2.2, p.pos.z, "#ffe08a", 0, 18);
        playQuestComplete();
        this.juice.twinkle(this.scene, p.pos.x, 1.2, p.pos.z, 0xfff6d0, 14);
        this.toast("🌠 Your wish came true! +4 coins", 3000, "#fff6d0");
      });
      document.body.appendChild(b);
      this.wishBtn = b;
    }
    this.wishBtn.style.display = "block";
    this.wishUntil = this.now + 3000;
  }

  // --- Daily challenges: three goals a day, shown in a little box on the left ---

  private dailyEl?: HTMLDivElement;
  private dailyShown = "";

  /** Count something toward today's challenges, and celebrate any that this finishes. */
  private daily(kind: DailyKind, amount = 1) {
    const { finished, allDone } = addDaily(kind, amount);
    for (const c of finished) {
      const coins = c.reward * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
      playQuestComplete();
      this.juice.twinkle(this.scene, this.player.pos.x, 1, this.player.pos.z, 0xffe08a, 16);
      this.toast(`🏆 DAILY CHALLENGE DONE: ${c.text}! +${coins} coins`, 4500, "#ffe08a");
    }
    if (allDone) {
      const bonus = 200 * this.coinBoost();
      this.registry.set("coins", changeCoins(this.registry.get("coins"), bonus));
      this.inventory = { ...this.inventory, goldenApple: this.inventory.goldenApple + 1 };
      this.juice.burst(this.scene, this.player.pos.x, 0.8, this.player.pos.z, [0xffe08a, 0xffffff, 0x9fe8ff], 40, 4.5, 0.3, 2);
      window.setTimeout(() => this.toast(`🌟 ALL 3 DAILY CHALLENGES DONE! +${bonus} coins and a Golden Apple! New challenges tomorrow.`, 6000, "#ffe08a"), 2500);
    }
  }

  private updateDailyBox() {
    if (!this.dailyEl) {
      this.dailyEl = document.createElement("div");
      Object.assign(this.dailyEl.style, {
        position: "fixed", left: "8px", top: "96px", zIndex: "20", pointerEvents: "none", maxWidth: "250px",
        background: "rgba(20,28,24,.62)", border: "1px solid rgba(255,224,138,.5)", borderRadius: "8px", padding: "5px 9px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", fontSize: "12px", lineHeight: "1.45", color: "#fff6d8",
      });
      document.body.appendChild(this.dailyEl);
    }
    const hide = this.area !== "world" || !!this.titleEl;
    this.dailyEl.style.display = hide ? "none" : "block";
    if (hide) return;
    const list = dailyChallenges();
    const html = `<div style="color:#ffe08a;font-weight:900">🏆 TODAY'S CHALLENGES</div>` + list.map((c) =>
      `<div style="${c.done ? "color:#9fe8a0;text-decoration:line-through" : ""}">${c.done ? "✅" : c.emoji} ${c.text} ${c.done ? "" : `<b style="color:#ffe08a">${c.kind.endsWith("Seconds") ? Math.floor(c.have) : c.have}/${c.goal}</b>`}</div>`).join("");
    if (html !== this.dailyShown) {
      this.dailyShown = html;
      this.dailyEl.innerHTML = html;
    }
  }

  // --- The Endless Cave: floor after floor, each one harder, as deep as you dare ---

  private static readonly ENDLESS_ID = "dungeon-endless";
  private static readonly ENDLESS_BEST_KEY = "greenmeadowEndlessBest";
  private endlessFloor = 0;
  private endlessRun = 0;
  private inEndless = false;
  private endlessStairs?: { mesh: THREE.Group; x: number; z: number; going: boolean };

  /** Find open ground near the Starter Village for the cave's gate (the same place every time). */
  private placeEndlessCave() {
    const exclusions = getOpenGroundExclusions();
    const clear = (cx: number, mz: number) => {
      for (let tz = Math.floor(mz) - 6; tz <= Math.floor(mz) + 3; tz++) {
        for (let tx = Math.floor(cx) - 5; tx <= Math.floor(cx) + 5; tx++) if (!isOpenGround(tx, tz, exclusions)) return false;
      }
      for (let dz = -6; dz <= 2.5; dz += 1) for (let dx = -5; dx <= 5; dx += 1) if (this.collision.hits(cx + dx, mz + dz, 0.4)) return false;
      return true;
    };
    for (let r = 14; r <= 60; r += 2) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const x = Math.floor(DEFAULT_SPAWN.x + Math.cos(a) * r);
        const z = Math.floor(DEFAULT_SPAWN.y + Math.sin(a) * r);
        if (!clear(x + 0.5, z + 0.5)) continue;
        const door = buildEndlessCave(this.worldGroup, this.collision, this.world.lights, x, z, ALL_BUILDINGS.length + 90);
        door.spot.id = Game.ENDLESS_ID;
        this.world.dungeonDoors.push(door);
        return;
      }
    }
  }

  /** Glowing stairs going down, hidden until every monster on the floor is beaten. */
  private buildStairsDown(room: InteriorRoom): NonNullable<Game["endlessStairs"]> {
    const g = new THREE.Group();
    const x = room.cols / 2;
    const z = 6.6;
    g.position.set(x, 0, z);
    g.add(boxMesh(2.2, 0.06, 2.2, 0x050407, 0, 0.01, 0));
    for (let i = 0; i < 4; i++) g.add(boxMesh(1.8 - i * 0.1, 0.05, 0.4, 0x4a4852, 0, 0.03 - i * 0.002, -0.7 + i * 0.45));
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 2.6, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xb88aff, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    glow.position.y = 1.3;
    glow.name = "glow";
    g.add(glow);
    const sign = textSign("▼ STAIRS DOWN ▼", 2.2, 0.4, "#2a1a4a", "#e8d8ff");
    sign.position.set(0, 2.9, 0);
    g.add(sign);
    g.visible = false;
    room.group.add(g);
    return { mesh: g, x, z, going: false };
  }

  /** Returns true while heading down the stairs. */
  private updateEndlessStairs(): boolean {
    const st = this.endlessStairs;
    if (!st || !this.inEndless) return false;
    const cleared = this.dungeonEnemies.every((m) => m.dead);
    st.mesh.visible = cleared;
    if (!cleared) return false;
    const glow = st.mesh.getObjectByName("glow") as THREE.Mesh | undefined;
    if (glow) (glow.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(this.now / 300) * 0.1;
    const p = this.player;
    if (st.going || p.isDead || distance(p.pos.x, p.pos.z, st.x, st.z) > 0.9) return st.going;
    st.going = true;
    this.endlessFloor++;
    playDoorOpen();
    this.enterBuilding(this.interior!.door);
    return true;
  }

  // --- The aquarium: a big fish tank in every house you build. F puts a fish in. ---

  private aquarium?: { group: THREE.Group; fish: Array<{ mesh: THREE.Group; phase: number; speed: number; y: number }>; x: number; z: number; len: number };
  private static readonly AQUARIUM_KEY = "greenmeadowAquarium";
  private static readonly AQUARIUM_MAX = 16;
  private static readonly FISH_COLORS = [0xff8a2a, 0x3a9aff, 0xffd23a, 0xff5a9a, 0x5ad89a, 0xb05aff, 0xffffff, 0xff3a3a];

  private aquariumCount(): number {
    return Math.max(0, Number(localStorage.getItem(Game.AQUARIUM_KEY) ?? "0") || 0);
  }

  private buildFish(color: number): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(color, { roughness: 0.4 }));
    body.scale.set(0.55, 0.8, 1.3);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 6), mat(color));
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.15;
    tail.scale.x = 0.3;
    g.add(tail);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), mat(0x101010));
    eye.position.set(0.045, 0.02, 0.07);
    g.add(eye);
    return g;
  }

  /** The tank: along the left wall, on a wooden stand, with sand, plants and bubbles. */
  // --- The Trophy Shelf: in your own house, a shelf of cups for everything you've won ---

  private trophyShelf?: { x: number; z: number };
  private trophyEl?: HTMLDivElement;

  /** Every trophy you can win: name, how you did, and its medal (3 gold, 2 silver, 1 bronze, 0 not yet). */
  private trophies(): Array<{ name: string; how: string; medal: number }> {
    const num = (k: string) => Number(localStorage.getItem(k) ?? "0");
    const horse = num(Game.RACE_BEST_KEY);
    const boatPlace = Number(localStorage.getItem("greenmeadowBoatBestPlace") ?? "0");
    const fish = num(Game.DERBY_BEST_KEY);
    const saved = num("greenmeadowInvasionsSaved");
    const cave = num(Game.ENDLESS_BEST_KEY);
    const best = Object.values(this.friendPoints()).filter((v) => v >= 10).length;
    const lava = num(Game.LAVA_BEST_KEY);
    const show = num(Game.SHOW_BEST_KEY);
    const sky = num(Game.SKY_KILLS_KEY);
    const town = this.residents.length;
    const friends = Object.values(this.friendPoints()).filter((v) => v >= 6).length;
    const tier = (v: number, b: number, s2: number, g: number) => (v >= g ? 3 : v >= s2 ? 2 : v >= b ? 1 : 0);
    return [
      { name: "🐎 Horse Race", how: horse ? `Best time ${(horse / 1000).toFixed(1)}s` : "Not raced yet (Derby Downs)", medal: !horse ? 0 : horse < Game.RACE_GOLD ? 3 : horse < Game.RACE_SILVER ? 2 : 1 },
      { name: "⛵ Boat Race", how: boatPlace ? `Best: ${["1st", "2nd", "3rd", "4th"][boatPlace - 1]} place` : "Not raced yet (south of the village)", medal: boatPlace ? Math.max(0, 4 - boatPlace) : 0 },
      { name: "🎣 Biggest Fish", how: fish ? `${fish} cm ${Game.fishName(fish)}` : "Enter the fishing tournament", medal: tier(fish, 1, 60, 90) },
      { name: "⚔️ Village Hero", how: saved ? `Saved ${saved} village${saved === 1 ? "" : "s"} from invasions` : "Save a village from monsters", medal: tier(saved, 1, 3, 10) },
      { name: "🕳 Endless Cave", how: cave ? `Deepest floor: ${cave}` : "Go into the Endless Cave", medal: tier(cave, 1, 10, 20) },
      { name: "👫 Friendship", how: friends ? `${friends} friend${friends === 1 ? "" : "s"}, ${best} best friend${best === 1 ? "" : "s"}` : "Make friends with villagers", medal: best >= 5 ? 3 : best >= 1 ? 2 : friends >= 1 ? 1 : 0 },
      { name: "🌋 Volcano Escape", how: lava ? `Survived with ${lava - 1} hit${lava === 2 ? "" : "s"}` : "Dodge the lava at the volcano", medal: !lava ? 0 : lava <= 1 ? 3 : lava <= 4 ? 2 : 1 },
      { name: "🎤 Rock Star", how: show ? `Best show: ${show}% (${Game.showGrade(show)})` : "Play a show at Concert Night", medal: !show ? 0 : show >= 90 ? 3 : show >= 70 ? 2 : 1 },
      { name: "🦅 Sky Hunter", how: sky ? `Beat ${sky} sky raider${sky === 1 ? "" : "s"}` : "Fly the griffin and fight the sky raiders", medal: tier(sky, 1, 15, 50) },
      { name: "🏘 Town Mayor", how: town ? `${town} resident${town === 1 ? "" : "s"} · ${Game.townName(town)}` : "Build a 2nd house (U) and someone moves in", medal: tier(town, 1, 4, 10) },
      { name: "🐾 Pet Champion", how: num("greenmeadowPetChamp") ? `Won the Pet Arena ${num("greenmeadowPetChamp")} time${num("greenmeadowPetChamp") === 1 ? "" : "s"}` : "Win the Pet Arena", medal: tier(num("greenmeadowPetChamp"), 1, 3, 10) },
      { name: "🏴‍☠️ Pirate Hunter", how: num("greenmeadowPirates") ? `Sank ${num("greenmeadowPirates")} pirate ship${num("greenmeadowPirates") === 1 ? "" : "s"}` : "Sink a pirate ship at sea", medal: tier(num("greenmeadowPirates"), 1, 3, 8) },
      { name: "👻 Ghost Hunter", how: num("greenmeadowGhostHunter") ? `Cleared the haunted house ${num("greenmeadowGhostHunter")} time${num("greenmeadowGhostHunter") === 1 ? "" : "s"}` : "Clear the haunted house at night", medal: tier(num("greenmeadowGhostHunter"), 1, 3, 7) },
      { name: "⚽ Soccer Star", how: num("greenmeadowSoccerBest") ? `Most goals in a game: ${num("greenmeadowSoccerBest")}` : "Score goals on Playground Isle", medal: tier(num("greenmeadowSoccerBest"), 1, 4, 8) },
      { name: "🌑 Shadow King", how: isShadowKingBeaten() ? "DEFEATED!" : "Still out there...", medal: isShadowKingBeaten() ? 3 : 0 },
    ];
  }

  private buildTrophyShelf(room: InteriorRoom): { x: number; z: number } {
    // Against the front wall, left of the door (clear of the bed, chest, aquarium and stairs).
    const x = Math.max(1.3, room.cols * 0.25);
    const z = room.rows - 0.3;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.PI / 2;
    g.add(boxMesh(0.5, 2.5, 2.1, 0x6b4226, 0, 0, 0));
    for (const y of [0.55, 1.2, 1.85]) g.add(boxMesh(0.56, 0.06, 2.1, 0x8a5a32, -0.03, y, 0));
    const colors = [0x8a8a8a, 0xc87a3a, 0xd8d8e0, 0xffd23a];
    this.trophies().forEach((t, i) => {
      const y = [0.61, 1.26, 1.91][Math.min(2, Math.floor(i / 5))];
      const pz = ((i % 5) - 2) * 0.4;
      if (!t.medal) {
        g.add(boxMesh(0.12, 0.05, 0.12, 0x5a3a20, -0.05, y, pz));
        return;
      }
      const m = mat(colors[t.medal], { roughness: 0.25, metalness: 0.7, emissive: colors[t.medal], emissiveIntensity: 0.15 });
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.07, 0.2, 10), m);
      cup.position.set(-0.05, y + 0.22, pz);
      g.add(cup);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 6), m);
      stem.position.set(-0.05, y + 0.08, pz);
      g.add(stem);
      g.add(boxMesh(0.16, 0.04, 0.16, colors[t.medal], -0.05, y, pz));
    });
    const sign = textSign("🏆 MY TROPHIES", 1.6, 0.3, "#3a2410", "#ffe08a");
    sign.position.set(-0.27, 2.75, 0);
    sign.rotation.y = -Math.PI / 2;
    g.add(sign);
    room.group.add(g);
    room.collision.add(x, z, 2.1, 0.5);
    return { x, z: z - 0.7 };
  }

  private updateTrophyShelf() {
    const shelf = this.trophyShelf;
    const p = this.player;
    const near = !!shelf && this.area !== "world" && distance(p.pos.x, p.pos.z, shelf.x, shelf.z) < 1.8;
    if (!near) {
      if (this.trophyEl) this.trophyEl.style.display = "none";
      return;
    }
    if (!this.trophyEl) {
      const el = document.createElement("div");
      Object.assign(el.style, {
        position: "fixed", right: "10px", top: "110px", zIndex: "30", width: "300px", pointerEvents: "none", maxHeight: "calc(100vh - 130px)", overflow: "hidden", lineHeight: "1.25",
        background: "rgba(50,32,14,.92)", border: "2px solid #ffd23a", borderRadius: "12px", padding: "8px 12px",
        fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff4d8", fontSize: "13px",
      });
      document.body.appendChild(el);
      this.trophyEl = el;
    }
    const icon = ["⬜", "🥉", "🥈", "🥇"];
    const list = this.trophies();
    const won = list.filter((t) => t.medal).length;
    const html = `<div style="font-weight:900;font-size:15px;color:#ffe08a">🏆 MY TROPHIES · ${won}/${list.length}</div>` +
      list.map((t) => `<div style="padding:3px 0;border-bottom:1px solid rgba(255,255,255,.12)">${icon[t.medal]} <b>${t.name}</b><br><span style="opacity:.85">${t.how}</span></div>`).join("") +
      `<div style="margin-top:4px;opacity:.75;font-size:12px">Win gold 🥇 in everything to fill your shelf!</div>`;
    if (this.trophyEl.innerHTML !== html) this.trophyEl.innerHTML = html;
    this.trophyEl.style.display = "block";
  }

  private buildAquarium(room: InteriorRoom): NonNullable<Game["aquarium"]> {
    const len = room.rows >= 9 ? 1.8 : 2.0;
    const x = 0.55;
    const z = room.rows / 2 + 0.4;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(boxMesh(0.8, 0.45, len + 0.1, 0x6b4226, 0, 0, 0)); // stand
    g.add(boxMesh(0.7, 0.08, len, 0xe8d4a0, 0, 0.45, 0)); // sand
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, len), mat(0x9ad8f0, { transparent: true, opacity: 0.28, roughness: 0.05, emissive: 0x1a4a6a, emissiveIntensity: 0.5 }));
    glass.position.y = 0.45 + 0.425;
    glass.userData.noOcclusion = true;
    g.add(glass);
    g.add(boxMesh(0.78, 0.06, len + 0.06, 0x3a3a3e, 0, 1.3, 0)); // lid
    for (const pz of [-len / 2 + 0.3, 0.1, len / 2 - 0.35]) {
      for (let i = 0; i < 3; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.35 + i * 0.1, 5), mat(i % 2 ? 0x3a9a4a : 0x5ac85a));
        leaf.position.set((i - 1) * 0.07, 0.65 + i * 0.05, pz + (i - 1) * 0.04);
        g.add(leaf);
      }
    }
    g.add(boxMesh(0.16, 0.12, 0.2, 0xd88a6a, 0.12, 0.49, -0.2)); // a little castle
    g.add(boxMesh(0.08, 0.1, 0.08, 0xd88a6a, 0.12, 0.61, -0.2));
    room.group.add(g);
    room.collision.add(x, z, 0.8, len + 0.1);
    const tank: NonNullable<Game["aquarium"]> = { group: g, fish: [], x, z, len };
    const count = Math.min(Game.AQUARIUM_MAX, this.aquariumCount());
    for (let i = 0; i < count; i++) this.addFishToTank(tank, i);
    return tank;
  }

  private addFishToTank(tank: NonNullable<Game["aquarium"]>, i: number) {
    const mesh = this.buildFish(Game.FISH_COLORS[i % Game.FISH_COLORS.length]);
    tank.group.add(mesh);
    tank.fish.push({ mesh, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.6, y: 0.62 + Math.random() * 0.5 });
  }

  private updateAquarium(dt: number) {
    const tank = this.aquarium;
    if (!tank) return;
    const t = this.now / 1000;
    // The fish swim up and down the tank, turning at the ends.
    for (const f of tank.fish) {
      f.phase += dt * f.speed;
      const along = Math.sin(f.phase) * (tank.len / 2 - 0.2);
      const going = Math.cos(f.phase) >= 0 ? 1 : -1;
      f.mesh.position.set(Math.sin(f.phase * 1.7) * 0.18, f.y + Math.sin(t * 2 + f.phase) * 0.04, along);
      f.mesh.rotation.y = going > 0 ? 0 : Math.PI;
      f.mesh.children[1].rotation.y = Math.sin(t * 12 + f.phase) * 0.5;
    }
    const p = this.player;
    const near = distance(p.pos.x, p.pos.z, tank.x, tank.z) < 1.7;
    if (!near) return;
    const inTank = this.aquariumCount();
    const fish = this.inventory.fish;
    this.setMessage(fish > 0
      ? `🐠 Your aquarium has ${inTank} fish. Press F to put a fish in (you have ${fish}).`
      : `🐠 Your aquarium has ${inTank} fish. Catch fish with your fishing rod and bring them here!`, 300);
    if (this.input.justPressed("KeyF") && fish > 0) {
      this.inventory = { ...this.inventory, fish: fish - 1 };
      localStorage.setItem(Game.AQUARIUM_KEY, String(inTank + 1));
      if (tank.fish.length < Game.AQUARIUM_MAX) this.addFishToTank(tank, tank.fish.length);
      playPop();
      this.juice.twinkle(this.scene, tank.x, 1.1, tank.z, 0x9ad8ff, 10);
      this.toast(inTank + 1 === Game.AQUARIUM_MAX ? "🐠 Your aquarium is FULL of fish! What a sight!" : `🐠 Splash! ${inTank + 1} fish in your aquarium.`, 2000, "#bfe6ff");
    }
  }

  // --- Decorating: in a house you built, press U to buy furniture and put it down in front of you ---

  private static readonly DECOR_KEY = "greenmeadowDecor";
  private static readonly DECOR_MAX = 40;
  private decor?: { houseId: string; room: InteriorRoom; items: Array<{ id: DecorId; x: number; z: number; rot: number; group: THREE.Group; solid?: Solid; free?: boolean }> };
  /** Furniture you won (at the carnival and the horse race), waiting to be put in a house: how many of each. */
  private static readonly FREE_DECOR_KEY = "greenmeadowFreeDecor";

  private freeDecor(): Partial<Record<DecorId, number>> {
    try {
      const v = JSON.parse(localStorage.getItem(Game.FREE_DECOR_KEY) ?? "{}");
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  }

  private changeFreeDecor(id: DecorId, by: number) {
    const all = this.freeDecor();
    all[id] = Math.max(0, (all[id] ?? 0) + by);
    localStorage.setItem(Game.FREE_DECOR_KEY, JSON.stringify(all));
  }

  /** A prize for doing really well: a piece of furniture for your house! */
  private giveFurniture() {
    const info = DECOR[Math.floor(Math.random() * DECOR.length)];
    this.changeFreeDecor(info.id, 1);
    window.setTimeout(() => this.toast(`🛋️ WOW! You also won a FREE ${info.emoji} ${info.name} for your house! Go inside a house you built and press U to put it down.`, 5500, "#ffe8c8"), 2600);
  }
  private decorEl?: HTMLDivElement;

  private readDecor(): Record<string, Array<{ id: DecorId; x: number; z: number; rot: number; free?: boolean }>> {
    try {
      const value = JSON.parse(localStorage.getItem(Game.DECOR_KEY) ?? "{}");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  }

  private saveDecor() {
    const d = this.decor;
    if (!d) return;
    const all = this.readDecor();
    all[d.houseId] = d.items.map(({ id, x, z, rot, free }) => ({ id, x, z, rot, free }));
    localStorage.setItem(Game.DECOR_KEY, JSON.stringify(all));
  }

  private loadDecor(room: InteriorRoom, houseId: string): NonNullable<Game["decor"]> {
    const state: NonNullable<Game["decor"]> = { houseId, room, items: [] };
    const saved = this.readDecor()[houseId];
    if (Array.isArray(saved)) {
      for (const it of saved) {
        if (it && DECOR.some((d) => d.id === it.id) && Number.isFinite(it.x) && Number.isFinite(it.z)) this.placeDecor(state, it.id, it.x, it.z, Number(it.rot) || 0, it.free === true);
      }
    }
    return state;
  }

  private placeDecor(state: NonNullable<Game["decor"]>, id: DecorId, x: number, z: number, rot: number, free = false) {
    const info = DECOR.find((d) => d.id === id)!;
    const group = buildDecor(id);
    group.position.set(x, 0, z);
    group.rotation.y = rot;
    state.room.group.add(group);
    const turned = Math.abs(Math.sin(rot)) > 0.5;
    const solid = info.w ? state.room.collision.add(x, z, turned ? info.d : info.w, turned ? info.w : info.d) : undefined;
    state.items.push({ id, x, z, rot, group, solid, free });
  }

  private buyDecor(id: DecorId) {
    const d = this.decor;
    const p = this.player;
    if (!d || this.area !== "interior") return;
    const info = DECOR.find((x) => x.id === id)!;
    const coins = getCoins(this.registry.get("coins"));
    if (p.elevation > 0.5) return this.toast("Go downstairs to put furniture down.", 2000);
    const free = (this.freeDecor()[id] ?? 0) > 0;
    if (!free && coins < info.price) return this.toast(`You need ${info.price} coins for the ${info.name} (you have ${coins}).`, 2200);
    if (d.items.length >= Game.DECOR_MAX) return this.toast("Your house is full of furniture! Pick something up first.", 2200);
    const { room } = d;
    const reach = 0.45 + Math.max(info.w, info.d, 0.6) / 2 + 0.3;
    const x = clamp(p.pos.x + p.facing.x * reach, 0.6, room.cols - 0.6);
    const z = clamp(p.pos.z + p.facing.z * reach, 0.6, room.exit.minZ - 1.3);
    // Never drop it on top of you, or you'd be stuck inside it.
    if (info.w && Math.abs(x - p.pos.x) < info.w / 2 + 0.45 && Math.abs(z - p.pos.z) < info.d / 2 + 0.45) {
      return this.toast("Not enough room there. Turn to face an open spot!", 2000);
    }
    if (info.w && room.collision.hits(x, z, Math.min(info.w, info.d) / 2 - 0.05)) return this.toast("Something is already there. Try another spot!", 2000);
    // Turn it to face you, in quarter turns.
    const rot = Math.round(Math.atan2(p.pos.x - x, p.pos.z - z) / (Math.PI / 2)) * (Math.PI / 2);
    if (free) this.changeFreeDecor(id, -1);
    else this.registry.set("coins", changeCoins(this.registry.get("coins"), -info.price));
    this.placeDecor(d, id, x, z, rot, free);
    this.saveDecor();
    playPop();
    this.juice.twinkle(this.scene, x, 0.8, z, 0xffe08a, 10);
    this.toast(`${info.emoji} You put down a ${info.name}! ${free ? "(one you WON, so it's free!)" : `(-${info.price} coins)`}`, 1800, "#fff2c8");
    this.refreshDecorPanel();
  }

  /** Pick up the closest piece of furniture and get its coins back. */
  private pickUpDecor() {
    const d = this.decor;
    const p = this.player;
    if (!d || !d.items.length) return this.toast("There's no furniture to pick up yet.", 1800);
    let best = d.items[0];
    for (const it of d.items) if (distance(p.pos.x, p.pos.z, it.x, it.z) < distance(p.pos.x, p.pos.z, best.x, best.z)) best = it;
    if (distance(p.pos.x, p.pos.z, best.x, best.z) > 2.5) return this.toast("Walk up next to the furniture you want to pick up.", 2000);
    const info = DECOR.find((x) => x.id === best.id)!;
    best.group.removeFromParent();
    if (best.solid) best.solid.enabled = false;
    d.items = d.items.filter((it) => it !== best);
    if (best.free) this.changeFreeDecor(best.id, 1);
    else this.registry.set("coins", changeCoins(this.registry.get("coins"), info.price));
    this.saveDecor();
    playPop();
    this.toast(best.free ? `${info.emoji} You picked up the ${info.name}. It's saved for you to put down again!` : `${info.emoji} You picked up the ${info.name} (+${info.price} coins back).`, 1800, "#fff2c8");
    this.refreshDecorPanel();
  }

  private refreshDecorPanel() {
    const el = this.decorEl;
    if (!el) return;
    const coins = getCoins(this.registry.get("coins"));
    (el.querySelector("[data-coins]") as HTMLElement).textContent = `You have ${coins} coins · ${this.decor?.items.length ?? 0}/${Game.DECOR_MAX} things in your house`;
    const won = this.freeDecor();
    el.querySelectorAll<HTMLButtonElement>("[data-decor]").forEach((b) => {
      const info = DECOR.find((x) => x.id === b.dataset.decor)!;
      const have = won[info.id] ?? 0;
      b.style.opacity = have > 0 || coins >= info.price ? "1" : "0.45";
      b.style.background = have > 0 ? "#2a7a3a" : "#5a3a24";
      (b.querySelector("[data-price]") as HTMLElement).innerHTML = have > 0 ? `<span style="color:#aaffaa">FREE (won ×${have})</span>` : `${info.price} 🪙`;
    });
  }

  private buildDecorPanel(): HTMLDivElement {
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "fixed", right: "14px", top: "50%", transform: "translateY(-50%)", zIndex: "45", display: "none", width: "250px",
      background: "rgba(48,32,20,.9)", border: "2px solid #e8c07a", borderRadius: "14px", padding: "10px 12px",
      fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff4e0", textAlign: "center", boxShadow: "0 0 20px rgba(0,0,0,.5)",
    });
    for (const ev of ["pointerdown", "mousedown", "touchstart", "click", "pointerup"]) el.addEventListener(ev, (e) => e.stopPropagation());
    el.innerHTML = `<div style="font-weight:900;font-size:16px">🏠 DECORATE</div>
      <div style="font-size:11px;opacity:.8;margin:2px 0 6px">Face where you want it, then click to buy it and put it down</div>
      <div data-list style="display:grid;grid-template-columns:1fr 1fr;gap:5px"></div>
      <button data-pickup style="margin-top:7px;width:100%;padding:6px;border-radius:8px;border:none;background:#8a5a3a;color:#fff;font-weight:700;cursor:pointer">🧹 Pick up the closest one</button>
      <div data-coins style="font-size:11px;margin-top:6px;opacity:.85"></div>
      <div style="font-size:11px;opacity:.7">Press U to close</div>`;
    const list = el.querySelector("[data-list]") as HTMLDivElement;
    for (const info of DECOR) {
      const b = document.createElement("button");
      b.dataset.decor = info.id;
      Object.assign(b.style, { padding: "5px 2px", borderRadius: "8px", border: "1px solid #e8c07a", background: "#5a3a24", color: "#fff4e0", cursor: "pointer", fontSize: "12px" });
      b.innerHTML = `<span style="font-size:18px">${info.emoji}</span><br>${info.name}<br><b data-price style="color:#ffe08a">${info.price} 🪙</b>`;
      b.addEventListener("click", () => this.buyDecor(info.id));
      list.appendChild(b);
    }
    (el.querySelector("[data-pickup]") as HTMLButtonElement).addEventListener("click", () => this.pickUpDecor());
    document.body.appendChild(el);
    return el;
  }

  /** The mini map gets out of the way while a prize screen (or furniture menu, or tent game) is open. */
  private updateMapForPanels() {
    const open = (!!this.prizeEl && this.prizeEl.style.display !== "none") || (!!this.decorEl && this.decorEl.style.display !== "none") || !!this.tentGame?.el;
    const want = open ? "0" : "";
    if (this.minimapWrap.style.opacity !== want) {
      this.minimapWrap.style.opacity = want;
      this.minimapWrap.style.pointerEvents = open ? "none" : "";
    }
  }

  private updateDecor() {
    this.updateMapForPanels();
    this.updateWeatherBox();
    const inHouse = this.area === "interior" && !!this.decor && !this.player.isDead;
    if (!inHouse) {
      if (this.decorEl) this.decorEl.style.display = "none";
      return;
    }
    if (this.input.justPressed("KeyU")) {
      this.decorEl ??= this.buildDecorPanel();
      const open = this.decorEl.style.display === "none";
      this.decorEl.style.display = open ? "block" : "none";
      if (open) this.refreshDecorPanel();
    }
    // A little life: the TV flickers and the fish swim round their bowls.
    const t = this.now / 1000;
    for (const it of this.decor!.items) {
      for (const child of it.group.children) {
        if (child.userData.tvScreen) ((child as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + Math.sin(t * 7) * 0.15 + Math.random() * 0.15;
        if (child.userData.bowlFish) {
          child.position.set(Math.cos(t * 1.5) * 0.1, 0.6 + Math.sin(t * 2) * 0.03, Math.sin(t * 1.5) * 0.1);
          child.rotation.y = -t * 1.5;
        }
      }
    }
  }

  // --- Thunderstorms: lightning flashes, then the thunder rolls in ---

  private lightning = 0;
  private nextBoltAt = 0;
  private flicker: number[] = [];
  private flashEl?: HTMLDivElement;

  private updateStorm(dt: number) {
    const storm = this.ambient.stormy && this.ambient.rainAmount > 0.6 && this.area === "world";
    if (!this.flashEl) {
      this.flashEl = document.createElement("div");
      Object.assign(this.flashEl.style, { position: "fixed", inset: "0", background: "#eef4ff", opacity: "0", pointerEvents: "none", zIndex: "40", mixBlendMode: "screen" });
      document.body.appendChild(this.flashEl);
    }
    if (storm && this.now >= this.nextBoltAt) {
      this.nextBoltAt = this.now + 5000 + Math.random() * 11000;
      // A bolt flickers two or three times.
      this.flicker = [0, 90 + Math.random() * 60, 230 + Math.random() * 120].slice(0, 2 + Math.floor(Math.random() * 2)).map((t) => this.now + t);
      let far = Math.random();
      // Sometimes the bolt comes right down nearby: onto a tree, or a house or lighthouse's lightning rod.
      if (Math.random() < 0.55 && this.strikeSomething()) far = 0.05;
      window.setTimeout(() => playThunder(far), 250 + far * 1600);
      if (far < 0.3) this.juice.shake(0.35);
    }
    if (this.bolt && this.now > this.bolt.until) {
      this.worldScene.remove(this.bolt.mesh);
      this.bolt.mesh.geometry.dispose();
      this.bolt = undefined;
    } else if (this.bolt) {
      (this.bolt.mesh.material as THREE.LineBasicMaterial).opacity = this.lightning > 0.2 ? 1 : 0.35;
    }
    if (this.flicker.length && this.now >= this.flicker[0]) {
      this.flicker.shift();
      this.lightning = 0.7 + Math.random() * 0.3;
    }
    this.lightning = Math.max(0, this.lightning - dt * 4.5);
    this.flashEl.style.opacity = String(this.area === "world" ? this.lightning * 0.5 : 0);
  }

  private bolt?: { mesh: THREE.Line; until: number };

  /**
   * A lightning bolt hits something near you: a tree (never one with a bird living in it),
   * or the lightning rod on a house or lighthouse. Nothing ever gets destroyed.
   */
  private strikeSomething(): boolean {
    const p = this.player.pos;
    const near = (x: number, z: number) => {
      const d = distance(p.x, p.z, x, z);
      return d > 5 && d < 30;
    };
    const targets: Array<{ x: number; y: number; z: number; kind: "tree" | "house" | "lighthouse" }> = [];
    for (const t of this.world.trees) if (!t.birdId && t.kind !== "bush" && near(t.x, t.z)) targets.push({ x: t.x, y: t.top, z: t.z, kind: "tree" });
    for (const d of this.world.doors) {
      const spot = d.spot;
      if (spot.variant === "lighthouse") {
        if (near(spot.x, spot.y)) targets.push({ x: spot.x, y: 13.1, z: spot.y, kind: "lighthouse" });
      } else if (spot.variant === "wood" || spot.variant === "red" || spot.variant === "stone" || spot.variant === "shop") {
        const x = spot.x + 0.15 + 0.9;
        const z = (spot.y + 0.6 + spot.y + BUILDING_DEPTH - 0.02) / 2;
        const h = isTwoStory(spot) ? 5.7 : 3.1;
        if (near(x, z)) targets.push({ x, y: h + 3.2, z, kind: "house" });
      }
    }
    if (!targets.length) return false;
    const t = targets[Math.floor(Math.random() * targets.length)];
    // A jagged bolt from the clouds down to it.
    const pts: THREE.Vector3[] = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const wob = i === 0 || i === steps ? 0 : 1.4 * (1 - k * 0.6);
      pts.push(new THREE.Vector3(t.x + (Math.random() - 0.5) * wob * 2, t.y + (1 - k) * 38, t.z + (Math.random() - 0.5) * wob * 2));
    }
    if (this.bolt) this.worldScene.remove(this.bolt.mesh);
    const mesh = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 1, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.frustumCulled = false;
    this.worldScene.add(mesh);
    this.bolt = { mesh, until: this.now + 450 };
    // Sparks where it lands.
    this.juice.burst(this.worldScene, t.x, t.y, t.z, [0xffffff, 0xbfd8ff, 0xffe08a], 26, 5, 0.22, 3);
    if (t.kind === "tree") {
      // The tree smokes and sizzles a little, but it's fine.
      this.juice.burst(this.worldScene, t.x, t.y - 0.5, t.z, [0xff8a2a, 0xffc040, 0x5a5a5a], 18, 2, 0.28, -1);
      this.setMessage("⚡ Lightning struck a tree! (Don't worry, it's okay.)", 2500);
    } else {
      this.setMessage(t.kind === "house" ? "⚡ Lightning hit a house, but its lightning rod kept it safe!" : "⚡ Lightning hit the lighthouse's lightning rod. It's safe!", 2500);
    }
    return true;
  }

  private updateBossBar() {
    const p = this.player.pos;
    let boss: Enemy | undefined;
    let best = Infinity;
    for (const e of this.fightEnemies) {
      if (e.dead || e.asleep || !(e.boss || e.giant || e.worldBoss)) continue;
      const d = distance(e.pos.x, e.pos.z, p.x, p.z);
      if (d < 14 && d < best) {
        best = d;
        boss = e;
      }
    }
    if (!this.bossBar) {
      const wrap = document.createElement("div");
      Object.assign(wrap.style, {
        position: "fixed", left: "50%", top: "64px", transform: "translateX(-50%)", width: "min(460px,60vw)", zIndex: "50",
        fontFamily: "'Trebuchet MS',system-ui,sans-serif", textAlign: "center", pointerEvents: "none", transition: "opacity .4s", opacity: "0",
      });
      const name = document.createElement("div");
      Object.assign(name.style, { color: "#ffe0d0", fontWeight: "900", fontSize: "17px", textShadow: "0 0 4px #000, 2px 2px 0 #000", marginBottom: "3px", letterSpacing: "1px" });
      const bar = document.createElement("div");
      Object.assign(bar.style, { position: "relative", height: "16px", background: "rgba(20,10,10,.75)", border: "2px solid #fff3d0", borderRadius: "9px", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,.5)" });
      const lag = document.createElement("div");
      Object.assign(lag.style, { position: "absolute", left: "0", top: "0", bottom: "0", width: "100%", background: "#ffe08a" });
      const fill = document.createElement("div");
      Object.assign(fill.style, { position: "absolute", left: "0", top: "0", bottom: "0", width: "100%", background: "linear-gradient(180deg,#ff6a5a,#c8202a)" });
      bar.append(lag, fill);
      wrap.append(name, bar);
      document.body.appendChild(wrap);
      this.bossBar = { wrap, name, fill, lag };
    }
    const ui = this.bossBar;
    if (!boss) {
      ui.wrap.style.opacity = "0";
      return;
    }
    const max = Math.max(this.bossMaxHp.get(boss) ?? 0, boss.hp);
    this.bossMaxHp.set(boss, max);
    const part = Math.max(0, boss.hp / max);
    // The yellow part slides down after the red, so you can see how big each hit was.
    this.bossShown = this.bossShown > part ? Math.max(part, this.bossShown - 0.012) : part;
    const kind = boss.kind.charAt(0).toUpperCase() + boss.kind.slice(1);
    ui.name.textContent = boss.bossName ? `👑 ${boss.bossName}` : boss.giant ? `👹 Giant ${kind}` : `💀 ${kind} Boss`;
    ui.fill.style.width = `${part * 100}%`;
    ui.lag.style.width = `${this.bossShown * 100}%`;
    ui.wrap.style.opacity = "1";
  }

  private updateOverlays() {
    this.updateBossBar();
    this.updateDailyBox();
    if (this.diveEl && this.area !== "world") this.diveEl.style.opacity = "0";
    if (this.wishBtn && this.wishBtn.style.display !== "none" && (this.now > this.wishUntil || this.area !== "world")) this.wishBtn.style.display = "none";
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.floats = this.floats.filter((f) => {
      const age = this.now - f.born;
      if (age > f.life) {
        f.el.remove();
        return false;
      }
      if (age < 0 || f.scene !== this.scene) {
        f.el.style.opacity = "0";
        return true;
      }
      const v = f.world.clone();
      v.y += (age / f.life) * 0.8;
      v.project(this.camera);
      f.el.style.left = `${rect.left + ((v.x + 1) / 2) * rect.width}px`;
      f.el.style.top = `${rect.top + ((1 - v.y) / 2) * rect.height}px`;
      f.el.style.opacity = String(Math.min(1, (f.life - age) / 400));
      return true;
    });
    // The map shows only the place you're in: the home islands, Starter Isle, or one far island.
    if (this.area === "world") {
      const region = this.regionAt(this.player.pos.x, this.player.pos.z);
      if (region && region.key !== this.mapRegion.key) {
        this.mapRegion = region;
        this.setMapMode(this.mapMode);
      }
    }
    const r = this.mapRegion;
    const w = this.minimapWrap.clientWidth;
    const h = this.minimapWrap.clientHeight;
    this.minimapMarker.style.left = `${((this.player.pos.x - r.x) / r.w) * w}px`;
    this.minimapMarker.style.top = `${((this.player.pos.z - r.y) / r.h) * h}px`;
    // The treasure's X, when it's on the part of the world the map is showing.
    if (!this.treasureMarker) {
      this.treasureMarker = document.createElement("div");
      this.treasureMarker.textContent = "✖";
      Object.assign(this.treasureMarker.style, { position: "absolute", color: "#ff3a3a", fontWeight: "900", fontSize: "14px", lineHeight: "1", transform: "translate(-50%,-50%)", textShadow: "0 0 3px #fff, 0 0 6px #fff", pointerEvents: "none" });
      this.minimapWrap.appendChild(this.treasureMarker);
    }
    const t = this.treasure;
    const onMap = !!t && t.x >= r.x && t.x <= r.x + r.w && t.z >= r.y && t.z <= r.y + r.h;
    this.treasureMarker.style.display = onMap ? "block" : "none";
    if (t && onMap) {
      this.treasureMarker.style.left = `${((t.x - r.x) / r.w) * w}px`;
      this.treasureMarker.style.top = `${((t.z - r.y) / r.h) * h}px`;
      this.treasureMarker.style.fontSize = this.mapMode === "big" ? "26px" : "14px";
    }
  }

  // --- Treasure hunts: an X on the map, a beam of light, and a chest to dig up ---

  private treasure?: { x: number; z: number; island: string };
  private treasureMarker?: HTMLDivElement;
  private treasureBeam?: THREE.Group;
  /** No more treasure map hunts (a new one never starts). */
  private nextTreasureAt = Infinity;
  private digging?: { mesh: THREE.Group; x: number; z: number; born: number };
  private static readonly TREASURE_KEY = "greenmeadowTreasure";

  /** Pick a spot of open grass on a random island for the next treasure. */
  private pickTreasureSpot(): { x: number; z: number; island: string } | undefined {
    const exclusions = getOpenGroundExclusions();
    for (let tries = 0; tries < 80; tries++) {
      const isl = ISLANDS[Math.floor(Math.random() * ISLANDS.length)];
      const a = Math.random() * Math.PI * 2;
      const k = Math.sqrt(Math.random()) * 0.7;
      const x = Math.floor(isl.x + Math.sin(a) * isl.radiusX * k) + 0.5;
      const z = Math.floor(isl.y + Math.cos(a) * isl.radiusY * k) + 0.5;
      if (!isOpenGround(Math.floor(x), Math.floor(z), exclusions) || this.collision.hits(x, z, 0.7)) continue;
      return { x, z, island: isl.name };
    }
    return undefined;
  }

  private showTreasure(t: { x: number; z: number; island: string }) {
    this.treasure = t;
    const g = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 36, 16, 1, true), beamMat);
    beam.position.y = 18;
    beam.name = "beam";
    g.add(beam);
    // A big red X painted on the ground.
    for (const r of [Math.PI / 4, -Math.PI / 4]) {
      const bar = boxMesh(1.5, 0.04, 0.3, 0xd8282a, 0, 0.01, 0);
      bar.rotation.y = r;
      bar.castShadow = false;
      g.add(bar);
    }
    g.position.set(t.x, 0, t.z);
    this.worldScene.add(g);
    this.treasureBeam = g;
  }

  private updateTreasure() {
    const p = this.player;
    const now = this.now;
    if (!this.treasure && !this.digging && now >= this.nextTreasureAt) {
      // Keep the same treasure between visits, so a hunt you started is still there.
      let t: { x: number; z: number; island: string } | undefined;
      try {
        const saved = JSON.parse(localStorage.getItem(Game.TREASURE_KEY) ?? "null") as { x: number; z: number; island: string } | null;
        if (saved && typeof saved.x === "number" && isIslandTile(Math.floor(saved.x), Math.floor(saved.z))) t = saved;
      } catch {
        // A broken save: just pick a new spot.
      }
      t ??= this.pickTreasureSpot();
      if (!t) {
        this.nextTreasureAt = now + 30_000;
        return;
      }
      localStorage.setItem(Game.TREASURE_KEY, JSON.stringify(t));
      this.showTreasure(t);
      this.toast(`🗺 A TREASURE MAP! X marks the spot on ${t.island}. Look for the ✖ on your map (M) and on the warp map (J), and follow the golden light!`, 7000, "#ffe08a");
    }
    if (this.treasureBeam) {
      const beam = this.treasureBeam.getObjectByName("beam") as THREE.Mesh | undefined;
      if (beam) (beam.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(now / 400) * 0.08;
    }
    // Walk onto the X: dig it up!
    const t = this.treasure;
    if (t && !p.isSailing && !p.swimming && distance(p.pos.x, p.pos.z, t.x, t.z) < 0.9) {
      this.treasure = undefined;
      localStorage.removeItem(Game.TREASURE_KEY);
      if (this.treasureBeam) this.worldScene.remove(this.treasureBeam);
      this.treasureBeam = undefined;
      const chest = this.buildLoot("chest");
      chest.position.set(t.x, -0.6, t.z);
      this.worldScene.add(chest);
      this.digging = { mesh: chest, x: t.x, z: t.z, born: now };
      this.juice.burst(this.worldScene, t.x, 0.2, t.z, [0x8a6a4a, 0xc8a070, 0xe8d8b0], 18, 3, 0.26, 7);
      this.juice.shake(0.3);
      playPickaxe();
    }
    // The chest rises up out of the ground, then bursts open.
    const d = this.digging;
    if (d) {
      const k = Math.min(1, (now - d.born) / 1200);
      d.mesh.position.y = -0.6 + k * 0.9;
      d.mesh.rotation.y = k * Math.PI * 2;
      if (k >= 1) {
        this.worldScene.remove(d.mesh);
        this.digging = undefined;
        const coins = randomBetween(100, 180) * this.coinBoost();
        this.registry.set("coins", changeCoins(this.registry.get("coins"), coins));
        const got = this.gainMaterials([["diamond", 0.35, 1, 1], ["emerald", 0.7, 1, 3], ["gold", 0.9, 2, 5], ["goldenApple", 0.3, 1, 1]], d.x, d.z);
        this.floatText(`+${coins} coins`, d.x, 2.2, d.z, "#ffe08a", 0, 22);
        this.juice.burst(this.worldScene, d.x, 0.6, d.z, [0xffe08a, 0xffffff, 0xffc030], 44, 5, 0.32);
        this.juice.shake(0.45);
        playQuestComplete();
        const found = Number(localStorage.getItem("greenmeadowTreasuresFound") ?? "0") + 1;
        localStorage.setItem("greenmeadowTreasuresFound", String(found));
        this.daily("treasure");
        this.toast(`💰 YOU FOUND THE TREASURE! +${coins} coins${got.length ? `, ${got.join(", ")}` : ""}! (Treasures found: ${found}) A new map will turn up soon...`, 6000, "#ffe08a");
        this.nextTreasureAt = now + 60_000;
      }
    }
  }
}

