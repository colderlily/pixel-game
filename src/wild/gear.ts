// Weapons, bows, arrows and armor in Wildwind, and the treasure chests that hold them.

export type WeaponId = "branch" | "woodSword" | "ironSword" | "thornBlade" | "crystalSword" | "guardianBlade";
export type BowId = "travelerBow" | "thornBow" | "crystalBow";
export type ArrowId = "arrow" | "fireArrow" | "iceArrow";
export type ArmorId = "tunic" | "leatherGuard" | "snowfurCoat" | "emberplate" | "spiritMail" | "stormguard" | "featherCloak";
export type GearId = WeaponId | BowId | ArrowId | ArmorId;

export const WEAPONS: Record<WeaponId, { name: string; emoji: string; damage: number; blade: number; length: number; what: string }> = {
  branch: { name: "Tree Branch", emoji: "🪵", damage: 1, blade: 0x8a6440, length: 0.75, what: "Just a stick! Find a real sword in a treasure chest." },
  woodSword: { name: "Wooden Sword", emoji: "🗡️", damage: 1, blade: 0xc8a070, length: 0.8, what: "A simple practice sword" },
  ironSword: { name: "Iron Sword", emoji: "⚔️", damage: 2, blade: 0xdfe8ee, length: 0.95, what: "Sturdy and sharp" },
  thornBlade: { name: "Thorn Blade", emoji: "🌿", damage: 2, blade: 0x6aa850, length: 1.0, what: "Covered in thorns. Hits a little wider." },
  crystalSword: { name: "Crystal Sword", emoji: "💎", damage: 3, blade: 0xa88aff, length: 1.05, what: "Glows purple, cuts deep" },
  guardianBlade: { name: "Guardian Greatsword", emoji: "🗡️", damage: 4, blade: 0x9fd8ff, length: 1.35, what: "The strongest sword in Wildwind" },
};

export const BOWS: Record<BowId, { name: string; emoji: string; damage: number; color: number; what: string }> = {
  travelerBow: { name: "Traveler's Bow", emoji: "🏹", damage: 1, color: 0x8a6440, what: "Shoots arrows far away" },
  thornBow: { name: "Thornwood Bow", emoji: "🏹", damage: 2, color: 0x4f8a3a, what: "Stronger shots" },
  crystalBow: { name: "Crystal Bow", emoji: "🏹", damage: 3, color: 0x9a7aff, what: "The strongest bow" },
};

export const ARROWS: Record<ArrowId, { name: string; emoji: string; what: string; color: number }> = {
  arrow: { name: "Arrow", emoji: "➶", what: "A normal arrow", color: 0xd9cdb0 },
  fireArrow: { name: "Fire Arrow", emoji: "🔥", what: "Double damage, and burns", color: 0xff7a2a },
  iceArrow: { name: "Ice Arrow", emoji: "❄️", what: "Freezes monsters for 3 seconds", color: 0x9fe6ff },
};

export const ARMORS: Record<ArmorId, { name: string; emoji: string; defense: number; warm?: boolean; tunic: number; trim: number; pads?: number; what: string }> = {
  tunic: { name: "Traveler's Tunic", emoji: "👕", defense: 0, tunic: 0xc4583a, trim: 0x9c4430, what: "Wren's comfy red tunic" },
  leatherGuard: { name: "Leather Guard", emoji: "🦺", defense: 1, tunic: 0x8a5a32, trim: 0x6a4024, pads: 0x5a3e2c, what: "Blocks ½ heart from each hit" },
  snowfurCoat: { name: "Snowfur Coat", emoji: "🧥", defense: 1, warm: true, tunic: 0xeef2f6, trim: 0xb8c8d8, pads: 0xd8e4ee, what: "Keeps you warm in the Frostpeaks! Blocks ½ heart." },
  emberplate: { name: "Emberplate", emoji: "🛡️", defense: 2, tunic: 0xa83a2a, trim: 0x5a2a1a, pads: 0xe8a040, what: "Heavy armor. Blocks 1 heart from each hit." },
  spiritMail: { name: "Spirit Mail", emoji: "✨", defense: 3, warm: true, tunic: 0x3aa8a0, trim: 0x2a6a80, pads: 0xf4e6a0, what: "Glowing armor. Blocks 1½ hearts and keeps you warm." },
  stormguard: { name: "Stormguard Armor", emoji: "🛡️", defense: 3, tunic: 0x4a5a8a, trim: 0x2a3456, pads: 0xc8d0e8, what: "Pip's finest. Blocks 1½ hearts from each hit." },
  featherCloak: { name: "Featherlight Cloak", emoji: "🪶", defense: 4, warm: true, tunic: 0xf4ead0, trim: 0xe8c860, pads: 0xfff6c0, what: "Wanda's gift for 60 Sky Feathers. Blocks 2 hearts and keeps you warm." },
};

export interface Chest { id: string; x: number; z: number; top?: string; loot: Array<[string, number]> }

/** Treasure chests. `top` means the chest sits on top of that Lookout Spire. */
export const CHESTS: Chest[] = [
  // Inside the starting wind wall.
  { id: "chest-gate", x: -22, z: 156, loot: [["travelerBow", 1], ["arrow", 15]] },
  { id: "chest-vale-top", x: 70, z: 170, top: "spire-vale", loot: [["leatherGuard", 1]] },
  { id: "chest-village", x: -122, z: 104, loot: [["woodSword", 1], ["apple", 3]] },
  { id: "chest-camp1", x: 36, z: 126, loot: [["ironSword", 1]] },
  { id: "chest-camp2", x: -74, z: 26, loot: [["arrow", 10], ["puffcap", 3]] },
  // Out in the wide world.
  { id: "chest-woods-top", x: -300, z: 20, top: "spire-woods", loot: [["thornBow", 1]] },
  { id: "chest-woods-camp", x: -244, z: 146, loot: [["thornBlade", 1]] },
  { id: "chest-woods-deep", x: -324, z: -194, loot: [["arrow", 20]] },
  { id: "chest-ember-top", x: 310, z: -10, top: "spire-ember", loot: [["emberplate", 1]] },
  { id: "chest-ember-camp", x: 256, z: 66, loot: [["fireArrow", 10]] },
  { id: "chest-ash", x: 336, z: -114, loot: [["fireArrow", 10], ["emberPepper", 3]] },
  { id: "chest-frost-top", x: -20, z: -260, top: "spire-frost", loot: [["snowfurCoat", 1]] },
  { id: "chest-frost-camp", x: -114, z: -294, loot: [["iceArrow", 10]] },
  { id: "chest-crystal", x: 66, z: -214, loot: [["crystalSword", 1]] },
  { id: "chest-shore", x: 126, z: 366, loot: [["crystalBow", 1], ["arrow", 10]] },
  { id: "chest-guardian-e", x: 368, z: -52, loot: [["guardianBlade", 1]] },
  { id: "chest-guardian-n", x: -52, z: -352, loot: [["spiritMail", 1]] },
  { id: "chest-guardian-w", x: -372, z: 68, loot: [["fireArrow", 15], ["iceArrow", 15]] },
  // The little island in Lake Mirra (swim there!).
  { id: "chest-lake-island", x: 57, z: 31, loot: [["coins", 100], ["fireArrow", 10]] },
  // Coins in a few chests.
  { id: "chest-gate-coins", x: -36, z: 166, loot: [["coins", 30]] },
  { id: "chest-shore-coins", x: -82, z: 372, loot: [["coins", 60]] },
];

/** The magic wind wall round the starting meadow. Clear this many trials to open it. */
export const WIND_WALL = { x: 0, z: 150, r: 180, pearls: 3 };
