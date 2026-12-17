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
  | "sharpAxe";

export interface UpgradeInfo {
  id: UpgradeId;
  label: string;
  emoji: string;
  price: number;
  /** How many times it can be bought. */
  max: number;
  what: string;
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
];

export type HatId = "straw" | "party" | "flower" | "cowboy" | "wizard" | "pirate" | "top" | "crown";

export interface HatInfo {
  id: HatId;
  label: string;
  emoji: string;
  price: number;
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
];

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
}

export function getUpgradeSnapshot(): UpgradeSnapshot {
  return { owned: { ...owned }, hats: [...hats], worn, shoes, off: [...off] };
}

export function restoreUpgrades(value: unknown) {
  for (const key of Object.keys(owned)) delete owned[key as UpgradeId];
  hats.clear();
  worn = "";
  shoes = "";
  off.clear();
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
}
