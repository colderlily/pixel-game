import { getTrophySnapshot, restoreTrophies, type TrophySnapshot } from "./achievements";
import { getUpgradeSnapshot, restoreUpgrades, type UpgradeSnapshot } from "./upgrades";
// Scene instances (MainScene, InteriorScene) are torn down and recreated on
// every transition, so anything that needs to survive a door trip — which
// chests were claimed, quest progress — lives here instead, at module scope.

import { ALL_BUILDINGS, LIGHTHOUSES } from "./world/layout";

/** Every house has a treasure chest, and so do the tree house, the windmill and each lighthouse. */
// The tree house, the windmill, the lighthouses and the mine cave each have a chest too.
export const BUILDING_COUNT = ALL_BUILDINGS.length + 3 + LIGHTHOUSES.length;

const claimedChests = new Set<number>();

export function isChestClaimed(buildingId: number): boolean {
  return claimedChests.has(buildingId);
}

export function claimChest(buildingId: number): void {
  claimedChests.add(buildingId);
}

export function treasureFound(): number {
  return claimedChests.size;
}

export const QUEST_KILL_TARGET = 5;

interface QuestState {
  given: boolean;
  completed: boolean;
}

export type SideQuestId = "islandFish" | "lighthouseWood" | "meadowWood" | "fernBonfire" | "galeRocks" | "brookFood" | "farmFood" | "minerRocks" | "wrenWood" | "sageEmerald" | "potterRocks" | "tillyFish" | "ashWood" | "tamFood" | "pearlFish" | "samRocks" | "cinderWood" | "opalGold" | "marloFish" | "kitFeather" | "bjornCoal" | "yukiCrystal" | "solCopper" | "dotIron" | "fenSilk" | "pipFood" | "ignisIron" | "galenBone" | "coralShell" | "tessFish" | "lumiCoal" | "vitraRock" | "roccoRock" | "jadeGold" | "orenWood" | "rexBone" | "nimbusFeather" | "breezeSilk" | "cocoApple" | "gusFood" | "indyWood" | "pollyFeather" | "blazeCoal" | "magnusIron" | "zedFish" | "tutBone" | "gemmaCrystal" | "rubyGold" | "redbeardGold" | "sallyWood" | "lunaEmerald" | "orionFish" | "rigelMeteor" | "vegaStone" | "grumMithril" | "peakFood" | "auraGem" | "kikiFish" | "zephyrFeather" | "skyeSilk" | "halleyShard" | "novaWood" | "bjornJrCoal" | "pippaFish" | "celesteShard" | "tomCrystal" | "flintIron" | "ivyBone";
export const SIDE_QUEST_IDS: SideQuestId[] = ["islandFish", "lighthouseWood", "meadowWood", "fernBonfire", "galeRocks", "brookFood", "farmFood", "minerRocks", "wrenWood", "sageEmerald", "potterRocks", "tillyFish", "ashWood", "tamFood", "pearlFish", "samRocks", "cinderWood", "opalGold", "marloFish", "kitFeather", "bjornCoal", "yukiCrystal", "solCopper", "dotIron", "fenSilk", "pipFood", "ignisIron", "galenBone", "coralShell", "tessFish", "lumiCoal", "vitraRock", "roccoRock", "jadeGold", "orenWood", "rexBone", "nimbusFeather", "breezeSilk", "cocoApple", "gusFood", "indyWood", "pollyFeather", "blazeCoal", "magnusIron", "zedFish", "tutBone", "gemmaCrystal", "rubyGold", "redbeardGold", "sallyWood", "lunaEmerald", "orionFish", "rigelMeteor", "vegaStone", "grumMithril", "peakFood", "auraGem", "kikiFish", "zephyrFeather", "skyeSilk", "halleyShard", "novaWood", "bjornJrCoal", "pippaFish", "celesteShard", "tomCrystal", "flintIron", "ivyBone"];
export type IslandQuestId = SideQuestId;

export interface GameProgressSnapshot {
  claimedChests: number[];
  elderQuest: QuestState;
  sideQuests: Record<SideQuestId, QuestState>;
  islandQuests?: Record<SideQuestId, QuestState>;
  bonusMaxHp: number;
  clock?: { day: number; minutes: number };
  foundBirds?: string[];
  /** Birds you've written up in the journal and got coins for. */
  rewardedBirds?: string[];
  birdNotes?: Record<string, string>;
  pickaxeGranted?: boolean;
  /** Upgrades, hats and what you're wearing. */
  upgrades?: UpgradeSnapshot;
  /** Houses the player built (top-left corner tiles). */
  playerHouses?: Array<{ x: number; y: number; wood?: boolean }>;
  /** Moves and special things you earned from quests. */
  perks?: PerkId[];
  /** Quest things you've switched off (the Wind Cape). */
  perksOff?: PerkId[];
  /** Trophies and the counters behind them. */
  trophies?: TrophySnapshot;
  /** How many bosses you have beaten. */
  bossesBeaten?: number;
  /** Carrots you planted, and how far they've grown. */
  crops?: Array<{ x: number; z: number; grown: number }>;
  /** The final boss is beaten: the islands are saved! */
  shadowKingBeaten?: boolean;
}

// --- Quest rewards: new moves and the Wind Cape -------------------------------

export type PerkId = "jumpSlash" | "doubleJump" | "windCape" | "horse";
export const PERKS: Record<PerkId, { label: string; emoji: string; what: string }> = {
  jumpSlash: { label: "Jump Slash", emoji: "⚡", what: "Jump (SHIFT), then press SPACE with your sword: slam down and hit everything around you" },
  doubleJump: { label: "Double Jump", emoji: "🦅", what: "Press SHIFT again in the air to jump a second time" },
  windCape: { label: "Wind Cape", emoji: "🧣", what: "Run 35% faster to travel the islands quicker" },
  horse: { label: "Horse", emoji: "🐴", what: "Whistle with L to call your horse and hop on. R hops on or off. It runs a good bit faster than walking" },
};
const perks = new Set<PerkId>();
const perksOff = new Set<PerkId>();

export function hasPerk(id: PerkId): boolean {
  return perks.has(id);
}

/** Owned and switched on. */
export function perkActive(id: PerkId): boolean {
  return perks.has(id) && !perksOff.has(id);
}

export function addPerk(id: PerkId): void {
  perks.add(id);
}

export function togglePerk(id: PerkId): void {
  if (perksOff.has(id)) perksOff.delete(id);
  else perksOff.add(id);
}

let savedCrops: Array<{ x: number; z: number; grown: number }> = [];
export function getSavedCrops(): Array<{ x: number; z: number; grown: number }> {
  return savedCrops;
}
export function setSavedCrops(list: Array<{ x: number; z: number; grown: number }>): void {
  savedCrops = list;
}

let shadowKingBeaten = false;
export function isShadowKingBeaten(): boolean {
  return shadowKingBeaten;
}
export function markShadowKingBeaten(): void {
  shadowKingBeaten = true;
}

let bossesBeaten = 0;
export function getBossesBeaten(): number {
  return bossesBeaten;
}
export function addBossBeaten(): void {
  bossesBeaten++;
}

// --- Pickaxe and houses you build --------------------------------------------

let pickaxeGranted = false;
const playerHouses: Array<{ x: number; y: number; wood?: boolean }> = [];

export function isPickaxeGranted(): boolean {
  return pickaxeGranted;
}

export function markPickaxeGranted(): void {
  pickaxeGranted = true;
}

export function getPlayerHouses(): ReadonlyArray<{ x: number; y: number; wood?: boolean }> {
  return playerHouses;
}

/** Moves every built house (used once, when an old save is loaded into the bigger world). */
export function movePlayerHouses(dx: number, dy: number): void {
  for (const h of playerHouses) {
    h.x += dx;
    h.y += dy;
  }
}

/** Take a house you built out of the world for good (it's sent far off the map, so the others keep their numbers and their stored stuff). */
export function removePlayerHouse(index: number): void {
  const h = playerHouses[index];
  if (h) {
    h.x = -99999;
    h.y = -99999;
  }
}

export function addPlayerHouse(x: number, y: number, wood = false): void {
  playerHouses.push({ x, y, wood });
}

const elderQuest: QuestState = { given: false, completed: false };
const sideQuests: Record<SideQuestId, QuestState> = {
  islandFish: { given: false, completed: false },
  lighthouseWood: { given: false, completed: false },
  meadowWood: { given: false, completed: false },
  // Secret elder quests: nothing hints at them until you talk to the elder.
  fernBonfire: { given: false, completed: false },
  galeRocks: { given: false, completed: false },
  brookFood: { given: false, completed: false },
  farmFood: { given: false, completed: false },
  minerRocks: { given: false, completed: false },
  wrenWood: { given: false, completed: false },
  sageEmerald: { given: false, completed: false },
  potterRocks: { given: false, completed: false },
  tillyFish: { given: false, completed: false },
  ashWood: { given: false, completed: false },
  tamFood: { given: false, completed: false },
  pearlFish: { given: false, completed: false },
  samRocks: { given: false, completed: false },
  cinderWood: { given: false, completed: false },
  opalGold: { given: false, completed: false },
  marloFish: { given: false, completed: false },
  kitFeather: { given: false, completed: false },
  bjornCoal: { given: false, completed: false },
  yukiCrystal: { given: false, completed: false },
  solCopper: { given: false, completed: false },
  dotIron: { given: false, completed: false },
  fenSilk: { given: false, completed: false },
  pipFood: { given: false, completed: false },
  ignisIron: { given: false, completed: false },
  galenBone: { given: false, completed: false },
  coralShell: { given: false, completed: false },
  tessFish: { given: false, completed: false },
  lumiCoal: { given: false, completed: false },
  vitraRock: { given: false, completed: false },
  roccoRock: { given: false, completed: false },
  jadeGold: { given: false, completed: false },
  orenWood: { given: false, completed: false },
  rexBone: { given: false, completed: false },
  nimbusFeather: { given: false, completed: false },
  breezeSilk: { given: false, completed: false },
  cocoApple: { given: false, completed: false },
  gusFood: { given: false, completed: false },
  indyWood: { given: false, completed: false },
  pollyFeather: { given: false, completed: false },
  blazeCoal: { given: false, completed: false },
  magnusIron: { given: false, completed: false },
  zedFish: { given: false, completed: false },
  tutBone: { given: false, completed: false },
  gemmaCrystal: { given: false, completed: false },
  rubyGold: { given: false, completed: false },
  redbeardGold: { given: false, completed: false },
  sallyWood: { given: false, completed: false },
  lunaEmerald: { given: false, completed: false },
  orionFish: { given: false, completed: false },
  rigelMeteor: { given: false, completed: false },
  vegaStone: { given: false, completed: false },
  grumMithril: { given: false, completed: false },
  peakFood: { given: false, completed: false },
  auraGem: { given: false, completed: false },
  kikiFish: { given: false, completed: false },
  zephyrFeather: { given: false, completed: false },
  skyeSilk: { given: false, completed: false },
  halleyShard: { given: false, completed: false },
  novaWood: { given: false, completed: false },
  bjornJrCoal: { given: false, completed: false },
  pippaFish: { given: false, completed: false },
  celesteShard: { given: false, completed: false },
  tomCrystal: { given: false, completed: false },
  flintIron: { given: false, completed: false },
  ivyBone: { given: false, completed: false },
};

export function getElderQuest(): QuestState {
  return elderQuest;
}

export function markElderQuestGiven(): void {
  elderQuest.given = true;
}

export function markElderQuestCompleted(): void {
  elderQuest.completed = true;
}

export function getSideQuest(id: SideQuestId): QuestState {
  return sideQuests[id];
}

export function markSideQuestGiven(id: SideQuestId): void {
  sideQuests[id].given = true;
}

export function markSideQuestCompleted(id: SideQuestId): void {
  sideQuests[id].completed = true;
}

// --- Bird journal ------------------------------------------------------------

const foundBirds = new Set<string>();
const rewardedBirds = new Set<string>();

/** Already got coins for writing this bird in the journal. */
export function isBirdRewarded(id: string): boolean {
  return rewardedBirds.has(id);
}

export function markBirdRewarded(id: string): void {
  rewardedBirds.add(id);
}

export function isBirdFound(id: string): boolean {
  return foundBirds.has(id);
}

export function markBirdFound(id: string): void {
  foundBirds.add(id);
}

export function foundBirdCount(): number {
  return foundBirds.size;
}

/** The player's own notes in the Bird Journal, by bird id. */
const birdNotes: Record<string, string> = {};

export function getBirdNote(id: string): string {
  return birdNotes[id] ?? "";
}

export function setBirdNote(id: string, text: string): void {
  if (text.trim()) birdNotes[id] = text.slice(0, 500);
  else delete birdNotes[id];
}

export const BASE_MAX_HP = 5;

let bonusMaxHp = 0;

export function getMaxHp(): number {
  return BASE_MAX_HP + bonusMaxHp + (playerLevel() - 1);
}

// --- Levels: every few quests you finish, you level up -------------------------

/** Finish this many quests (side quests and Elder Moss's) to go up a level. */
export const QUESTS_PER_LEVEL = 6;
export const MAX_LEVEL = 25;

/** How many quests you've finished in all. */
export function questsFinished(): number {
  return SIDE_QUEST_IDS.filter((id) => sideQuests[id].completed).length + (elderQuest.completed ? 1 : 0);
}

/** Every 5 quests you finish, your sword goes up a level (each level: +10% damage). */
export const QUESTS_PER_SWORD_LEVEL = 5;
/** Your sword never goes below this level: a gift that gives back the level 11 sword from before your progress went missing. */
export const SWORD_LEVEL_GIFT = 11;
export function swordLevel(): number {
  return Math.max(SWORD_LEVEL_GIFT, 1 + Math.floor(questsFinished() / QUESTS_PER_SWORD_LEVEL));
}

/** Your level: starts at 1. Each level gives +1 heart, and the monsters get stronger too. */
export function playerLevel(): number {
  return Math.min(MAX_LEVEL, 1 + Math.floor(questsFinished() / QUESTS_PER_LEVEL));
}

export function addBonusMaxHp(amount: number): void {
  bonusMaxHp += amount;
}

// --- Day/night clock -------------------------------------------------------
// One in-game day lasts DAY_LENGTH_MS of real time. Night runs from 20:00 to
// 05:00, with dusk (18:00-20:00) and dawn (05:00-07:00) fading in between.

export const DAY_LENGTH_MS = 8 * 60 * 1000;
const MORNING = 7 * 60;
let clockDay = 1;
let clockMinutes = 8 * 60;

export function advanceClock(deltaMs: number): void {
  clockMinutes += (deltaMs / DAY_LENGTH_MS) * 1440;
  while (clockMinutes >= 1440) {
    clockMinutes -= 1440;
    clockDay += 1;
  }
}

export function getClock(): { day: number; minutes: number } {
  return { day: clockDay, minutes: clockMinutes };
}

/** 0 in full daylight, 1 in the middle of the night. */
export function getNightAmount(): number {
  const m = clockMinutes;
  if (m >= 20 * 60 || m < 5 * 60) return 1;
  if (m >= 18 * 60) return (m - 18 * 60) / 120;
  if (m < 7 * 60) return 1 - (m - 5 * 60) / 120;
  return 0;
}

/** Beds only work once it is getting dark (or before dawn). */
export function canSleepNow(): boolean {
  return clockMinutes >= 19 * 60 || clockMinutes < 5 * 60;
}

export function sleepUntilMorning(): void {
  if (clockMinutes >= MORNING) clockDay += 1;
  clockMinutes = MORNING;
}

/** The ocarina's songs: jump the clock to a time of day (moving on to the next day if it's earlier). */
export function setTimeOfDay(minutes: number): void {
  if (minutes <= clockMinutes) clockDay += 1;
  clockMinutes = minutes;
}

/** Put the clock back exactly (after the trailer has played with the time of day). */
export function restoreClock(day: number, minutes: number): void {
  clockDay = day;
  clockMinutes = minutes;
}

export type SeasonName = "spring" | "summer" | "fall" | "winter";
/** How many game days each season lasts (a game day is 8 minutes). */
export const SEASON_DAYS = 2;
const SEASON_ORDER: SeasonName[] = ["spring", "summer", "fall", "winter"];
export const SEASON_EMOJI: Record<SeasonName, string> = { spring: "🌸", summer: "☀️", fall: "🍂", winter: "❄️" };

/** The season right now: it goes round spring, summer, fall, winter, every few game days. */
export function getSeason(): SeasonName {
  return SEASON_ORDER[Math.floor((clockDay - 1) / SEASON_DAYS) % 4];
}

export function formatClock(): string {
  const hours = Math.floor(clockMinutes / 60);
  const minutes = Math.floor(clockMinutes % 60 / 10) * 10;
  const label = getNightAmount() >= 0.5 ? "Night" : "Day";
  return `${SEASON_EMOJI[getSeason()]} ${label} ${clockDay} · ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function getGameProgressSnapshot(): GameProgressSnapshot {
  return {
    claimedChests: [...claimedChests],
    elderQuest: { ...elderQuest },
    sideQuests: Object.fromEntries(SIDE_QUEST_IDS.map((id) => [id, { ...sideQuests[id] }])) as Record<SideQuestId, QuestState>,
    bonusMaxHp,
    clock: { day: clockDay, minutes: clockMinutes },
    foundBirds: [...foundBirds],
    rewardedBirds: [...rewardedBirds],
    birdNotes: { ...birdNotes },
    pickaxeGranted,
    upgrades: getUpgradeSnapshot(),
    playerHouses: playerHouses.map((h) => ({ ...h })),
    perks: [...perks],
    perksOff: [...perksOff],
    trophies: getTrophySnapshot(),
    bossesBeaten,
    crops: savedCrops.map((c) => ({ ...c })),
    shadowKingBeaten,
  };
}

export function restoreGameProgress(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  const saved = value as Partial<GameProgressSnapshot>;

  claimedChests.clear();
  if (Array.isArray(saved.claimedChests)) {
    for (const id of saved.claimedChests) {
      if (typeof id === "number" && Number.isInteger(id) && id >= 0) claimedChests.add(id);
    }
  }

  if (typeof saved.elderQuest?.given === "boolean") {
    elderQuest.given = saved.elderQuest.given;
  }
  if (typeof saved.elderQuest?.completed === "boolean") {
    elderQuest.completed = saved.elderQuest.completed;
  }
  const savedQuests = saved.sideQuests ?? saved.islandQuests;
  for (const id of SIDE_QUEST_IDS) {
    const savedQuest = savedQuests?.[id];
    if (typeof savedQuest?.given === "boolean") sideQuests[id].given = savedQuest.given;
    if (typeof savedQuest?.completed === "boolean") sideQuests[id].completed = savedQuest.completed;
  }
  if (typeof saved.bonusMaxHp === "number" && Number.isFinite(saved.bonusMaxHp)) {
    bonusMaxHp = Math.max(0, Math.floor(saved.bonusMaxHp));
  }
  pickaxeGranted = saved.pickaxeGranted === true;
  perks.clear();
  perksOff.clear();
  if (Array.isArray(saved.perks)) for (const id of saved.perks) if (id in PERKS) perks.add(id);
  if (Array.isArray(saved.perksOff)) for (const id of saved.perksOff) if (id in PERKS) perksOff.add(id);
  restoreUpgrades(saved.upgrades);
  restoreTrophies(saved.trophies);
  shadowKingBeaten = saved.shadowKingBeaten === true;
  savedCrops = Array.isArray(saved.crops) ? saved.crops.filter((c) => typeof c?.x === "number" && typeof c?.z === "number") : [];
  bossesBeaten = typeof saved.bossesBeaten === "number" && Number.isFinite(saved.bossesBeaten) ? Math.max(0, Math.floor(saved.bossesBeaten)) : 0;
  playerHouses.length = 0;
  if (Array.isArray(saved.playerHouses)) {
    for (const h of saved.playerHouses) {
      if (typeof h?.x === "number" && typeof h?.y === "number" && Number.isFinite(h.x) && Number.isFinite(h.y)) playerHouses.push({ x: Math.floor(h.x), y: Math.floor(h.y), wood: h.wood === true });
    }
  }
  foundBirds.clear();
  if (Array.isArray(saved.foundBirds)) {
    for (const id of saved.foundBirds) if (typeof id === "string") foundBirds.add(id);
  }
  rewardedBirds.clear();
  if (Array.isArray(saved.rewardedBirds)) {
    for (const id of saved.rewardedBirds) if (typeof id === "string") rewardedBirds.add(id);
  } else {
    // Older saves: every bird you'd found was already written up and paid for.
    for (const id of foundBirds) rewardedBirds.add(id);
  }
  for (const id of Object.keys(birdNotes)) delete birdNotes[id];
  if (saved.birdNotes && typeof saved.birdNotes === "object") {
    for (const [id, text] of Object.entries(saved.birdNotes)) if (typeof text === "string") setBirdNote(id, text);
  }
  const clock = saved.clock;
  if (
    clock &&
    typeof clock.day === "number" && Number.isFinite(clock.day) &&
    typeof clock.minutes === "number" && Number.isFinite(clock.minutes)
  ) {
    clockDay = Math.max(1, Math.floor(clock.day));
    clockMinutes = Math.min(1439, Math.max(0, clock.minutes));
  }
}
