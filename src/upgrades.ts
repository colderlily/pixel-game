import type { InventoryItemId } from "./inventory";
// Things you can buy at the market that aren't items in your bag:
// upgrades that change how you play, and hats to wear.

export type UpgradeId =
  | "boots"
  | "heart"
  | "luck"
  | "bait"
  | "lantern"
  | "magnet"
  | "springs"
  | "sharpSword"
  | "strongPickaxe"
  | "sharpAxe"
  | "coinPouch"
  | "healingRing"
  | "lumberGloves"
  | "rockHammer"
  | "racingSaddle"
  | "treasureCompass"
  | "coalBracelet"
  // Sold only at the Dragon Village shop
  | "dragonBlade"
  | "legendBlade"
  | "dragonScale"
  | "vampireFang"
  | "potionBelt"
  | "appleBasket"
  | "fishNet"
  // Sold only at the Star Forge in Starfall Village (they cost materials too)
  | "mithrilPick"
  | "starPurse"
  | "cometCharm"
  | "frostWard"
  | "diamondBlade"
  | "goldFinder"
  | "heartLocket"
  | "bossBane"
  | "gemSense"
  | "parrotPet" | "wolfPet" | "foxPet" | "dragonPet"
  | "boat" | "magicWand"
  | "decorRug" | "decorPlant" | "decorPainting" | "decorLamp" | "decorBookshelf" | "decorFishTank" | "decorTrophy";

export interface UpgradeInfo {
  id: UpgradeId;
  label: string;
  emoji: string;
  price: number;
  /** How many times it can be bought. */
  max: number;
  what: string;
  /** Only sold at the Grand Bazaar in the Starter Village. */
  bazaar?: boolean;
  /** Only sold at the Dragon Village shop on Dragon's Rest. */
  dragon?: boolean;
  /** Only sold at the Star Forge in Starfall Village. */
  star?: boolean;
  /** A pet (on the PETS page). */
  pet?: boolean;
  /** A decoration for the houses you build (on the DECOR page). */
  decor?: boolean;
  /** Materials it costs as well as coins. */
  mats?: Partial<Record<InventoryItemId, number>>;
}

export const UPGRADES: UpgradeInfo[] = [
  { id: "boots", label: "Swift Boots", emoji: "👟", price: 60, max: 1, what: "Walk 25% faster" },
  { id: "heart", label: "Heart Container", emoji: "❤️", price: 80, max: 3, what: "+1 max heart (up to 3)" },
  { id: "luck", label: "Lucky Charm", emoji: "🍀", price: 90, max: 1, what: "Gold and gems twice as likely" },
  { id: "bait", label: "Fishing Bait", emoji: "🪱", price: 30, max: 1, what: "Sea fish bite twice as fast" },
  { id: "lantern", label: "Lantern", emoji: "🏮", price: 40, max: 1, what: "Bright light around you at night" },
  { id: "magnet", label: "Coin Magnet", emoji: "🧲", price: 50, max: 1, what: "Grab coins, hearts and wood from farther" },
  { id: "springs", label: "Spring Shoes", emoji: "🦘", price: 45, max: 1, what: "Jump much higher" },
  { id: "sharpSword", label: "Sword Sharpener", emoji: "⚔️", price: 70, max: 1, what: "Sword hits do double damage" },
  { id: "strongPickaxe", label: "Steel Pickaxe Tip", emoji: "⛏️", price: 60, max: 1, what: "Break boulders in 2 hits" },
  { id: "sharpAxe", label: "Sharp Axe Edge", emoji: "🪓", price: 50, max: 1, what: "Chop trees in 2 hits" },
  // New at the Grand Bazaar
  { id: "coinPouch", label: "Coin Pouch", emoji: "💰", price: 120, max: 1, what: "Monsters drop twice the coins", bazaar: true },
  { id: "healingRing", label: "Healing Ring", emoji: "💍", price: 150, max: 1, what: "Heal 1 heart every 20 seconds", bazaar: true },
  { id: "lumberGloves", label: "Lumberjack Gloves", emoji: "🧤", price: 70, max: 1, what: "Trees drop 5 wood instead of 3", bazaar: true },
  { id: "rockHammer", label: "Rock Hammer", emoji: "🔨", price: 70, max: 1, what: "Boulders give 2 extra rocks", bazaar: true },
  { id: "racingSaddle", label: "Racing Saddle", emoji: "🏇", price: 140, max: 1, what: "Your horse runs even faster", bazaar: true },
  { id: "coalBracelet", label: "Coal Bracelet", emoji: "📿", price: 120, max: 1, what: "Almost every boulder you mine gives 2-3 coal" },
  { id: "treasureCompass", label: "Treasure Compass", emoji: "🧭", price: 130, max: 1, what: "Dungeon treasure has 2 more piles of loot", bazaar: true },
  // New at the Dragon Village shop
  { id: "legendBlade", label: "Legendary Blade", emoji: "🗡️", price: 500, max: 1, what: "Sword hits do 5 times the damage!", dragon: true },
  { id: "dragonBlade", label: "Dragonfire Blade", emoji: "🔥", price: 220, max: 1, what: "Sword hits do triple damage", dragon: true },
  { id: "dragonScale", label: "Dragon Scale Charm", emoji: "🐲", price: 180, max: 1, what: "Monster hits hurt 15% less", dragon: true },
  { id: "vampireFang", label: "Vampire Fang", emoji: "🦷", price: 160, max: 1, what: "Defeating a monster sometimes heals 1 heart", dragon: true },
  { id: "potionBelt", label: "Potion Belt", emoji: "🧪", price: 90, max: 1, what: "Potions last twice as long", dragon: true },
  { id: "appleBasket", label: "Apple Basket", emoji: "🧺", price: 60, max: 1, what: "Every tree you chop drops 1-2 apples", dragon: true },
  // New at the Star Forge (coins AND materials from the Starfall Isles)
  { id: "mithrilPick", label: "Mithril Pickaxe Tip", emoji: "🔷", price: 300, max: 1, what: "Break boulders in 1 hit", star: true, mats: { mithril: 8 } },
  { id: "starPurse", label: "Star Purse", emoji: "🌟", price: 350, max: 1, what: "Monsters drop 3 times the coins", star: true, mats: { starShard: 3 } },
  { id: "cometCharm", label: "Comet Charm", emoji: "☄️", price: 250, max: 1, what: "Run 20% faster", star: true, mats: { meteorite: 5 } },
  { id: "frostWard", label: "Frost Ward", emoji: "❄️", price: 280, max: 1, what: "Monster hits hurt 10% less", star: true, mats: { iceGem: 6 } },
  { id: "diamondBlade", label: "Diamond Sword", emoji: "💎", price: 800, max: 1, what: "Sword hits do 8 times the damage! The best sword there is", star: true, mats: { diamond: 5, mithril: 6 } },
  // Claude's picks: new upgrades in several shops
  { id: "goldFinder", label: "Gold Finder", emoji: "🪙", price: 160, max: 1, what: "Chests have twice as much gold", bazaar: true },
  { id: "heartLocket", label: "Heart Locket", emoji: "💖", price: 350, max: 1, what: "2 extra hearts, forever", bazaar: true },
  { id: "bossBane", label: "Boss Slayer Medal", emoji: "🏅", price: 300, max: 1, what: "Sword hits do double damage to bosses", dragon: true },
  { id: "gemSense", label: "Gem Sense", emoji: "🔮", price: 400, max: 1, what: "Find Diamonds 3 times as often when mining", star: true, mats: { iceGem: 3 } },
  // Pets: the strongest one you own follows you and fights monsters with you
  { id: "parrotPet", label: "Parrot", emoji: "🦜", price: 150, max: 1, what: "Flies with you and pecks monsters (1 damage, fast)", pet: true },
  { id: "wolfPet", label: "Wolf", emoji: "🐺", price: 250, max: 1, what: "Runs with you and bites monsters (2 damage)", pet: true },
  { id: "foxPet", label: "Snow Fox", emoji: "🦊", price: 450, max: 1, what: "Quick and fierce (3 damage)", pet: true, mats: { iceGem: 4 } },
  { id: "dragonPet", label: "Baby Dragon", emoji: "🐉", price: 700, max: 1, what: "The strongest pet of all (5 damage)", pet: true, mats: { diamond: 2 } },
  // Sail the sea, and shoot magic
  { id: "boat", label: "Rowboat", emoji: "⛵", price: 200, max: 1, what: "Sail on the sea! Just walk into the water" },
  { id: "magicWand", label: "Magic Wand", emoji: "🪄", price: 300, max: 1, what: "Your bow shoots magic bolts that do 3 times the damage" },
  // Decorations for the houses you build
  { id: "decorRug", label: "Fancy Rug", emoji: "🟥", price: 40, max: 1, what: "A colorful rug for your house", decor: true },
  { id: "decorPlant", label: "Potted Plant", emoji: "🪴", price: 30, max: 1, what: "A leafy plant by the door", decor: true },
  { id: "decorPainting", label: "Painting", emoji: "🖼️", price: 60, max: 1, what: "A painting of the islands for your wall", decor: true },
  { id: "decorLamp", label: "Floor Lamp", emoji: "💡", price: 50, max: 1, what: "A cozy glowing lamp", decor: true },
  { id: "decorBookshelf", label: "Bookshelf", emoji: "📚", price: 80, max: 1, what: "Shelves full of books", decor: true },
  { id: "decorFishTank", label: "Fish Tank", emoji: "🐠", price: 120, max: 1, what: "A tank with little fish swimming", decor: true },
  { id: "decorTrophy", label: "Golden Trophy", emoji: "🏆", price: 200, max: 1, what: "A shiny trophy for a true hero", decor: true },
  { id: "fishNet", label: "Fishing Net", emoji: "🥅", price: 80, max: 1, what: "Catch 1 extra fish every time", dragon: true },
];

export type HatId =
  | "straw" | "party" | "flower" | "cowboy" | "wizard" | "pirate" | "top" | "crown"
  | "viking" | "chef" | "bunny" | "beanie" | "knight" | "dragonHorns"
  | "frostCrown" | "lavaHelm" | "captainHat" | "shadowHood" | "rainbowHalo"
  | "mithrilHelm" | "starCrown" | "auroraHood";

export interface HatInfo {
  id: HatId;
  label: string;
  emoji: string;
  price: number;
  /** Only sold at the Grand Bazaar in the Starter Village. */
  bazaar?: boolean;
  /** Only sold at the Dragon Village shop. */
  dragon?: boolean;
  /** Only sold at the Star Forge. */
  star?: boolean;
  /** Materials it costs as well as coins. */
  mats?: Partial<Record<InventoryItemId, number>>;
}

export const HATS: HatInfo[] = [
  { id: "party", label: "Party Hat", emoji: "🥳", price: 10 },
  { id: "straw", label: "Straw Hat", emoji: "👒", price: 15 },
  { id: "flower", label: "Flower Crown", emoji: "🌸", price: 20 },
  { id: "cowboy", label: "Cowboy Hat", emoji: "🤠", price: 30 },
  { id: "wizard", label: "Wizard Hat", emoji: "🧙", price: 30 },
  { id: "pirate", label: "Pirate Hat", emoji: "🏴‍☠️", price: 35 },
  { id: "top", label: "Top Hat", emoji: "🎩", price: 40 },
  { id: "crown", label: "Golden Crown", emoji: "👑", price: 100 },
  { id: "beanie", label: "Cozy Beanie", emoji: "🧶", price: 20, bazaar: true },
  { id: "chef", label: "Chef Hat", emoji: "👨‍🍳", price: 25, bazaar: true },
  { id: "bunny", label: "Bunny Ears", emoji: "🐰", price: 30, bazaar: true },
  { id: "viking", label: "Viking Helmet", emoji: "🪖", price: 45, bazaar: true },
  { id: "knight", label: "Knight Helmet", emoji: "⛑️", price: 60, bazaar: true },
  { id: "dragonHorns", label: "Dragon Horns", emoji: "🐲", price: 120, bazaar: true },
  // New at the Dragon Village shop
  { id: "frostCrown", label: "Frost Crown", emoji: "❄️", price: 90, dragon: true },
  { id: "lavaHelm", label: "Lava Helmet", emoji: "🌋", price: 110, dragon: true },
  { id: "captainHat", label: "Captain's Hat", emoji: "⚓", price: 70, dragon: true },
  { id: "shadowHood", label: "Shadow Hood", emoji: "🌑", price: 120, dragon: true },
  { id: "rainbowHalo", label: "Rainbow Halo", emoji: "🌈", price: 200, dragon: true },
  // New at the Star Forge
  { id: "mithrilHelm", label: "Mithril Helmet", emoji: "🔷", price: 150, star: true, mats: { mithril: 5 } },
  { id: "starCrown", label: "Star Crown", emoji: "🌟", price: 250, star: true, mats: { starShard: 3 } },
  { id: "auroraHood", label: "Aurora Hood", emoji: "🌌", price: 180, star: true, mats: { iceGem: 4 } },
];

// --- Armor sets (sold at the Grand Bazaar; wear one at a time) ------------------

export type SuitId = "leather" | "featherSuit" | "chainmail" | "goldSuit" | "crystalSuit" | "dragonSuit"
  | "pirateSuit" | "frostSuit" | "lavaSuit" | "shadowSuit" | "rainbowSuit"
  | "mithrilSuit" | "auroraSuit" | "starSuit";

export interface SuitInfo {
  id: SuitId;
  label: string;
  emoji: string;
  price: number;
  /** How much less a hit hurts (0.3 = 30% less). */
  block: number;
  /** Something extra it does. */
  what?: string;
  /** Only sold at the Dragon Village shop. */
  dragon?: boolean;
  /** Only sold at the Star Forge. */
  star?: boolean;
  /** Materials it costs as well as coins. */
  mats?: Partial<Record<InventoryItemId, number>>;
  colors: { body: number; shoulder: number; trim: number };
}

/** Plain armor (the item) makes hits hurt this much less (0.2 = 20% less). */
export const PLAIN_ARMOR_BLOCK = 0.2;

export const SUITS: SuitInfo[] = [
  { id: "leather", label: "Leather Armor", emoji: "🟫", price: 40, block: 0.25, colors: { body: 0x8a5a32, shoulder: 0x6b4325, trim: 0xd9b25a } },
  { id: "featherSuit", label: "Feather Armor", emoji: "🪶", price: 110, block: 0.3, what: "Drops a feather every so often", colors: { body: 0xf4f1e8, shoulder: 0xd9d2c0, trim: 0x8ab8e0 } },
  { id: "chainmail", label: "Chainmail", emoji: "⛓️", price: 90, block: 0.35, colors: { body: 0x7d8790, shoulder: 0x5f6870, trim: 0xb9c3c9 } },
  { id: "goldSuit", label: "Gold Armor", emoji: "🟨", price: 160, block: 0.45, colors: { body: 0xf2c230, shoulder: 0xd9a520, trim: 0xd9342b } },
  { id: "crystalSuit", label: "Crystal Armor", emoji: "💠", price: 250, block: 0.55, colors: { body: 0x7fd8f0, shoulder: 0x4fb8e0, trim: 0xe8f8ff } },
  { id: "dragonSuit", label: "Dragon Scale Armor", emoji: "🐉", price: 400, block: 0.65, colors: { body: 0x2f8a4a, shoulder: 0x1f6a36, trim: 0xe84a2a } },
  // New at the Dragon Village shop
  { id: "pirateSuit", label: "Pirate Captain's Coat", emoji: "🏴‍☠️", price: 150, block: 0.4, dragon: true, colors: { body: 0x8a1f2a, shoulder: 0x1d1d1d, trim: 0xf2c230 } },
  { id: "frostSuit", label: "Frost Armor", emoji: "❄️", price: 260, block: 0.5, dragon: true, colors: { body: 0xd8f0ff, shoulder: 0x9fd0f0, trim: 0x4a8ad9 } },
  { id: "lavaSuit", label: "Lava Armor", emoji: "🌋", price: 340, block: 0.6, dragon: true, colors: { body: 0x3a2a26, shoulder: 0x241a18, trim: 0xff6a1a } },
  { id: "shadowSuit", label: "Shadow Armor", emoji: "🌑", price: 420, block: 0.65, dragon: true, colors: { body: 0x2a2440, shoulder: 0x16122a, trim: 0xa07aff } },
  // New at the Star Forge (coins AND materials)
  { id: "mithrilSuit", label: "Mithril Armor", emoji: "🔷", price: 550, block: 0.7, star: true, mats: { mithril: 12 }, colors: { body: 0xb8d4f0, shoulder: 0x8ab0d8, trim: 0xe8f4ff } },
  { id: "auroraSuit", label: "Aurora Armor", emoji: "🌌", price: 650, block: 0.72, star: true, mats: { iceGem: 8, mithril: 4 }, what: "Glows like the northern lights", colors: { body: 0x4ad9a0, shoulder: 0xa07aff, trim: 0xbfefff } },
  { id: "starSuit", label: "Starlight Armor", emoji: "🌟", price: 900, block: 0.8, star: true, mats: { starShard: 6, meteorite: 4 }, colors: { body: 0x1a1a4a, shoulder: 0x2a2a6a, trim: 0xffe84a } },
  { id: "rainbowSuit", label: "Rainbow Armor", emoji: "🌈", price: 600, block: 0.75, dragon: true, colors: { body: 0xff6ab0, shoulder: 0x6ad0ff, trim: 0xffe04a } },
];

// --- Armor sets: wear the matching hat with an armor for a bonus ------------------

export interface ArmorSet {
  name: string;
  suit: SuitId;
  hat: HatId;
}

/** How much less hits hurt, on top, when you wear a full set. */
export const SET_BONUS_BLOCK = 0.15;

export const ARMOR_SETS: ArmorSet[] = [
  { name: "Cowboy Set", suit: "leather", hat: "cowboy" },
  { name: "Sky Set", suit: "featherSuit", hat: "flower" },
  { name: "Knight Set", suit: "chainmail", hat: "knight" },
  { name: "Royal Set", suit: "goldSuit", hat: "crown" },
  { name: "Wizard Set", suit: "crystalSuit", hat: "wizard" },
  { name: "Dragon Set", suit: "dragonSuit", hat: "dragonHorns" },
  { name: "Pirate Set", suit: "pirateSuit", hat: "captainHat" },
  { name: "Frost Set", suit: "frostSuit", hat: "frostCrown" },
  { name: "Lava Set", suit: "lavaSuit", hat: "lavaHelm" },
  { name: "Shadow Set", suit: "shadowSuit", hat: "shadowHood" },
  { name: "Rainbow Set", suit: "rainbowSuit", hat: "rainbowHalo" },
  { name: "Mithril Set", suit: "mithrilSuit", hat: "mithrilHelm" },
  { name: "Aurora Set", suit: "auroraSuit", hat: "auroraHood" },
  { name: "Starlight Set", suit: "starSuit", hat: "starCrown" },
];

/** The armor set you're wearing all of, if any. */
export function activeSet(): ArmorSet | undefined {
  return ARMOR_SETS.find((set) => set.suit === suitOn && set.hat === worn);
}

/** The set an armor or a hat belongs to. */
export function setFor(id: SuitId | HatId): ArmorSet | undefined {
  return ARMOR_SETS.find((set) => set.suit === id || set.hat === id);
}

/** Shoes: wear one pair at a time. */
export const SHOES: UpgradeId[] = ["boots", "springs"];
/** Trinkets: each can be switched on or off. */
export const TRINKETS: UpgradeId[] = ["luck", "lantern", "magnet"];

// --- What you own (saved with the game) ---------------------------------------

const owned: Partial<Record<UpgradeId, number>> = {};
const hats = new Set<HatId>();
let worn: HatId | "" = "";
let shoes: UpgradeId | "" = "";
/** Trinkets you've switched off. */
const off = new Set<UpgradeId>();
const suits = new Set<SuitId>();
let suitOn: SuitId | "" = "";

export function ownsSuit(id: SuitId): boolean {
  return suits.has(id);
}

export function addSuit(id: SuitId) {
  suits.add(id);
}

export function wornSuit(): SuitInfo | undefined {
  return SUITS.find((s) => s.id === suitOn);
}

export function wearSuit(id: SuitId | "") {
  if (id === "" || suits.has(id)) suitOn = id;
}

export function wornShoes(): UpgradeId | "" {
  return shoes;
}

export function wearShoes(id: UpgradeId | "") {
  if (id === "" || (SHOES.includes(id) && hasUpgrade(id))) shoes = id;
}

export function isTrinketOn(id: UpgradeId): boolean {
  return hasUpgrade(id) && !off.has(id);
}

export function toggleTrinket(id: UpgradeId) {
  if (off.has(id)) off.delete(id);
  else off.add(id);
}

/** Is this upgrade working right now? Shoes only while worn, trinkets only while on. */
export function upgradeActive(id: UpgradeId): boolean {
  if (SHOES.includes(id)) return shoes === id;
  if (TRINKETS.includes(id)) return isTrinketOn(id);
  return hasUpgrade(id);
}

export function upgradeCount(id: UpgradeId): number {
  return owned[id] ?? 0;
}

export function hasUpgrade(id: UpgradeId): boolean {
  return upgradeCount(id) > 0;
}

export function addUpgrade(id: UpgradeId) {
  owned[id] = upgradeCount(id) + 1;
  // New shoes go straight on your feet.
  if (SHOES.includes(id)) shoes = id;
}

export function ownsHat(id: HatId): boolean {
  return hats.has(id);
}

export function addHat(id: HatId) {
  hats.add(id);
}

export function wornHat(): HatId | "" {
  return worn;
}

export function wearHat(id: HatId | "") {
  worn = id === "" || hats.has(id) ? id : worn;
}

export interface UpgradeSnapshot {
  owned: Partial<Record<UpgradeId, number>>;
  hats: HatId[];
  worn: HatId | "";
  shoes?: UpgradeId | "";
  off?: UpgradeId[];
  suits?: SuitId[];
  suitOn?: SuitId | "";
}

export function getUpgradeSnapshot(): UpgradeSnapshot {
  return { owned: { ...owned }, hats: [...hats], worn, shoes, off: [...off], suits: [...suits], suitOn };
}

export function restoreUpgrades(value: unknown) {
  for (const key of Object.keys(owned)) delete owned[key as UpgradeId];
  hats.clear();
  worn = "";
  shoes = "";
  off.clear();
  suits.clear();
  suitOn = "";
  if (typeof value !== "object" || value === null) return;
  const saved = value as Partial<UpgradeSnapshot>;
  for (const u of UPGRADES) {
    const n = saved.owned?.[u.id];
    if (typeof n === "number" && Number.isFinite(n) && n > 0) owned[u.id] = Math.min(u.max, Math.floor(n));
  }
  if (Array.isArray(saved.hats)) for (const h of saved.hats) if (HATS.some((x) => x.id === h)) hats.add(h);
  if (typeof saved.worn === "string" && (saved.worn === "" || hats.has(saved.worn as HatId))) worn = saved.worn as HatId | "";
  if (typeof saved.shoes === "string") wearShoes(saved.shoes as UpgradeId | "");
  if (Array.isArray(saved.off)) for (const id of saved.off) if (TRINKETS.includes(id)) off.add(id);
  if (Array.isArray(saved.suits)) for (const id of saved.suits) if (SUITS.some((x) => x.id === id)) suits.add(id);
  if (typeof saved.suitOn === "string") wearSuit(saved.suitOn as SuitId | "");
}
