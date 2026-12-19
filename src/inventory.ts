export const INVENTORY_ITEMS = [
  { id: "food", label: "Food" },
  { id: "sword", label: "Sword" },
  { id: "bow", label: "Bow" },
  { id: "axe", label: "Axe" },
  { id: "armor", label: "Armor" },
  { id: "shield", label: "Shield" },
  { id: "fishingRod", label: "Fishing Rod" },
  { id: "fish", label: "Fish" },
  { id: "wood", label: "Wood" },
  { id: "bonfire", label: "Bonfire" },
  { id: "rock", label: "Rock" },
  { id: "pickaxe", label: "Pickaxe" },
  { id: "gold", label: "Gold" },
  { id: "foolsGold", label: "Fool's Gold" },
  { id: "emerald", label: "Emerald" },
  // Materials: not on the item bar (they'd never fit!). See them on the ITEMS page.
  { id: "coal", label: "Coal" },
  { id: "copper", label: "Copper Ore" },
  { id: "iron", label: "Iron Ore" },
  { id: "crystal", label: "Crystal" },
  { id: "apple", label: "Apple" },
  { id: "feather", label: "Feather" },
  { id: "shell", label: "Seashell" },
  { id: "bone", label: "Bone" },
  { id: "silk", label: "Spider Silk" },
  // Potions and treats from the island shops: drink them from the ITEMS page, or with Z X V N.
  { id: "healPotion", label: "Healing Potion" },
  { id: "speedPotion", label: "Speed Potion" },
  { id: "strengthPotion", label: "Strength Potion" },
  { id: "goldenApple", label: "Golden Apple" },
  // Materials from the Starfall Isles up north
  { id: "mithril", label: "Mithril" },
  { id: "meteorite", label: "Meteorite" },
  { id: "iceGem", label: "Ice Gem" },
  { id: "starShard", label: "Star Shard" },
  // The rarest ore of all: any boulder might have one (more often up north)
  { id: "diamond", label: "Diamond" },
  // Rare fish: once in a while you catch one instead of an ordinary fish
  { id: "goldTrout", label: "Golden Trout" },
  { id: "dragonKoi", label: "Dragon Koi" },
  { id: "sunsetSnapper", label: "Sunset Snapper" },
  { id: "frostPike", label: "Frost Pike" },
  { id: "rainbowFish", label: "Rainbow Fish" },
  // Meals you cook at a bonfire: eat them from the ITEMS page
  { id: "fishSkewer", label: "Fish Skewer" },
  { id: "applePie", label: "Apple Pie" },
  { id: "heartyStew", label: "Hearty Stew" },
  { id: "fireGrill", label: "Fire Grill" },
  { id: "frostSoup", label: "Frost Soup" },
  { id: "appleSalad", label: "Crunchy Apple Salad" },
  { id: "shellChowder", label: "Seashell Chowder" },
  { id: "troutFeast", label: "Golden Trout Feast" },
  { id: "koiCurry", label: "Dragon Koi Curry" },
  { id: "sunsetSkillet", label: "Sunset Skillet" },
  { id: "starPudding", label: "Starlight Pudding" },
  { id: "rainbowSushi", label: "Rainbow Sushi Roll" },
] as const;

/** Things you can drink or eat for a boost, and their quick keys. */
export const POTIONS: Partial<Record<InventoryItemId, { key: string; code: string; what: string }>> = {
  healPotion: { key: "Z", code: "KeyZ", what: "Heals all your hearts" },
  speedPotion: { key: "X", code: "KeyX", what: "Run 50% faster for 45 seconds" },
  strengthPotion: { key: "V", code: "KeyV", what: "Double damage for 45 seconds" },
  goldenApple: { key: "N", code: "KeyN", what: "Heals 3 hearts and makes you glow with strength for 20 seconds" },
  // Cooked meals (no quick key: eat them from the ITEMS page)
  fishSkewer: { key: "", code: "", what: "Heals 3 hearts" },
  applePie: { key: "", code: "", what: "Heals 4 hearts and makes you faster for 45 seconds" },
  heartyStew: { key: "", code: "", what: "Heals all your hearts" },
  fireGrill: { key: "", code: "", what: "Heals 2 hearts and doubles your damage for 60 seconds" },
  frostSoup: { key: "", code: "", what: "Heals all your hearts, and makes you stronger and faster for 60 seconds" },
  appleSalad: { key: "", code: "", what: "Heals 2 hearts" },
  shellChowder: { key: "", code: "", what: "Heals 4 hearts and makes you faster for 30 seconds" },
  troutFeast: { key: "", code: "", what: "Heals all your hearts and doubles your damage for 90 seconds" },
  koiCurry: { key: "", code: "", what: "Heals 3 hearts and doubles your damage for 2 minutes" },
  sunsetSkillet: { key: "", code: "", what: "Heals all your hearts and makes you faster for 90 seconds" },
  starPudding: { key: "", code: "", what: "Heals all your hearts, and makes you stronger and faster for 2 minutes" },
  rainbowSushi: { key: "", code: "", what: "Heals all your hearts, and makes you stronger and faster for 3 minutes" },
};

/** The item bar shows the first this-many items; the materials after them live on the ITEMS page. */
export const BAR_ITEM_COUNT = 15;

/** Materials you collect for quests and selling. */
export const MATERIALS = new Set<InventoryItemId>(["coal", "copper", "iron", "crystal", "apple", "feather", "shell", "bone", "silk", "mithril", "meteorite", "iceGem", "starShard", "diamond", "goldTrout", "dragonKoi", "sunsetSnapper", "frostPike", "rainbowFish"]);

/** Treasure from mining: shown on the item bar with how many you have (dim and empty at 0). */
export const TREASURE = new Set<InventoryItemId>(["gold", "foolsGold", "emerald"]);

/** What the market pays for the rare finds from mining. */
export const GEM_PRICES = { gold: 20, foolsGold: 5, emerald: 25 } as const;

/** What it takes to build your own house: this many rocks (a stone house) or this much wood (a wooden one). */
export const HOUSE_ROCKS = 50;
export const HOUSE_WOOD = 50;

export type InventoryItemId = (typeof INVENTORY_ITEMS)[number]["id"];
export type Inventory = Record<InventoryItemId, number>;

const HAND_EQUIPMENT = new Set<InventoryItemId>(["sword", "bow", "axe", "shield", "fishingRod", "pickaxe"]);

export function isHandEquipment(itemId: InventoryItemId): boolean {
  return HAND_EQUIPMENT.has(itemId);
}

export function readInventory(value: unknown): Inventory {
  const inventory: Inventory = {
    food: 0,
    sword: 0,
    bow: 0,
    axe: 0,
    armor: 0,
    shield: 0,
    fishingRod: 0,
    fish: 0,
    wood: 0,
    bonfire: 0,
    rock: 0,
    pickaxe: 0,
    gold: 0,
    foolsGold: 0,
    emerald: 0,
    coal: 0,
    copper: 0,
    iron: 0,
    crystal: 0,
    apple: 0,
    feather: 0,
    shell: 0,
    bone: 0,
    silk: 0,
    healPotion: 0,
    speedPotion: 0,
    strengthPotion: 0,
    goldenApple: 0,
    mithril: 0,
    meteorite: 0,
    iceGem: 0,
    starShard: 0,
    diamond: 0,
    goldTrout: 0,
    dragonKoi: 0,
    sunsetSnapper: 0,
    frostPike: 0,
    rainbowFish: 0,
    fishSkewer: 0,
    applePie: 0,
    heartyStew: 0,
    fireGrill: 0,
    frostSoup: 0,
    appleSalad: 0,
    shellChowder: 0,
    troutFeast: 0,
    koiCurry: 0,
    sunsetSkillet: 0,
    starPudding: 0,
    rainbowSushi: 0,
  };
  if (typeof value !== "object" || value === null) return inventory;

  const saved = value as Record<string, unknown>;
  for (const item of INVENTORY_ITEMS) {
    const count = saved[item.id];
    if (typeof count === "number" && Number.isFinite(count)) {
      inventory[item.id] = Math.max(0, Math.floor(count));
    }
  }
  return inventory;
}

export function addInventoryItem(inventory: Inventory, itemId: InventoryItemId): Inventory {
  return { ...inventory, [itemId]: inventory[itemId] + 1 };
}

export function removeInventoryItem(inventory: Inventory, itemId: InventoryItemId): Inventory {
  return { ...inventory, [itemId]: Math.max(0, inventory[itemId] - 1) };
}

export function swapEquippedItem(
  inventory: Inventory,
  currentItem: InventoryItemId,
  nextItem: InventoryItemId,
): Inventory | null {
  if (currentItem === nextItem) return inventory;
  if (isHandEquipment(nextItem) && inventory[nextItem] === 0) return null;

  let updated = inventory;
  if (isHandEquipment(currentItem)) updated = addInventoryItem(updated, currentItem);
  if (isHandEquipment(nextItem)) updated = removeInventoryItem(updated, nextItem);
  return updated;
}

export function formatInventory(inventory: Inventory): string {
  return [
    "INVENTORY",
    ...INVENTORY_ITEMS.map(({ id, label }) => `${label}: ${inventory[id]}`),
  ].join("\n");
}

export function getItemLabel(itemId: InventoryItemId): string {
  return INVENTORY_ITEMS.find((item) => item.id === itemId)!.label;
}
