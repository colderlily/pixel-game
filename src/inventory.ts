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
] as const;

export type InventoryItemId = (typeof INVENTORY_ITEMS)[number]["id"];
export type Inventory = Record<InventoryItemId, number>;

const HAND_EQUIPMENT = new Set<InventoryItemId>(["sword", "bow", "axe", "shield", "fishingRod"]);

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
