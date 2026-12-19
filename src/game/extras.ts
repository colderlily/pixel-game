// Fun extras: pets that fight with you, the boat, rare fish, house decorations and achievements.
// The models and lists live here; Game.ts makes them work.

import * as THREE from "three";
import type { InventoryItemId } from "../inventory";
import type { UpgradeId } from "../upgrades";

const mat = (color: number, emissive = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...(emissive ? { emissive, emissiveIntensity: 0.6 } : {}) });

function box(parent: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number, emissive = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, emissive));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// --- Pets ----------------------------------------------------------------------------

export interface PetInfo {
  id: UpgradeId;
  name: string;
  /** Damage per bite. */
  damage: number;
  /** Time between bites (ms). */
  cooldown: number;
  /** Flies instead of walking. */
  flies?: boolean;
}

/** Best pet last: the strongest one you own follows you. */
export const PETS: PetInfo[] = [
  { id: "parrotPet", name: "🦜 Parrot", damage: 1, cooldown: 700, flies: true },
  { id: "wolfPet", name: "🐺 Wolf", damage: 2, cooldown: 1000 },
  { id: "foxPet", name: "🦊 Snow Fox", damage: 3, cooldown: 900 },
  { id: "dragonPet", name: "🐉 Baby Dragon", damage: 5, cooldown: 1100, flies: true },
];

/** A little voxel animal. Its front faces +z. */
export function buildPet(id: UpgradeId): THREE.Group {
  const g = new THREE.Group();
  if (id === "parrotPet") {
    box(g, 0.24, 0.3, 0.3, 0xe8342b, 0, 0.15, 0);
    box(g, 0.2, 0.2, 0.2, 0xe8342b, 0, 0.36, 0.08);
    box(g, 0.08, 0.08, 0.1, 0xffd84a, 0, 0.34, 0.22);
    for (const s of [-1, 1]) box(g, 0.06, 0.22, 0.26, 0x2a7ae8, s * 0.15, 0.18, -0.02);
    box(g, 0.1, 0.06, 0.24, 0x4ad96a, 0, 0.08, -0.22);
  } else if (id === "wolfPet") {
    box(g, 0.36, 0.32, 0.62, 0x8a8a92, 0, 0.36, 0);
    box(g, 0.3, 0.28, 0.3, 0x9a9aa2, 0, 0.56, 0.36);
    box(g, 0.16, 0.12, 0.16, 0x6a6a72, 0, 0.5, 0.56);
    for (const s of [-1, 1]) box(g, 0.08, 0.14, 0.06, 0x6a6a72, s * 0.1, 0.76, 0.32);
    for (const [x, z] of [[-0.12, 0.2], [0.12, 0.2], [-0.12, -0.2], [0.12, -0.2]]) box(g, 0.1, 0.22, 0.1, 0x6a6a72, x, 0.11, z);
    box(g, 0.1, 0.1, 0.3, 0x9a9aa2, 0, 0.46, -0.42);
  } else if (id === "foxPet") {
    box(g, 0.32, 0.28, 0.54, 0xf4f8fc, 0, 0.32, 0);
    box(g, 0.28, 0.26, 0.26, 0xf4f8fc, 0, 0.5, 0.32);
    box(g, 0.12, 0.1, 0.14, 0x2a2a2a, 0, 0.46, 0.5);
    for (const s of [-1, 1]) box(g, 0.08, 0.16, 0.06, 0xf4f8fc, s * 0.1, 0.7, 0.3);
    for (const [x, z] of [[-0.1, 0.18], [0.1, 0.18], [-0.1, -0.18], [0.1, -0.18]]) box(g, 0.09, 0.2, 0.09, 0xdde8f0, x, 0.1, z);
    box(g, 0.18, 0.18, 0.4, 0xffffff, 0, 0.42, -0.42);
  } else {
    // Baby dragon: green with little wings and a glowing belly.
    box(g, 0.4, 0.36, 0.6, 0x2f8a4a, 0, 0.3, 0);
    box(g, 0.3, 0.3, 0.32, 0x2f8a4a, 0, 0.56, 0.34);
    box(g, 0.24, 0.2, 0.06, 0xffc04a, 0, 0.28, 0.31, 0xff8a2a);
    for (const s of [-1, 1]) {
      box(g, 0.06, 0.14, 0.06, 0xf2eee0, s * 0.1, 0.78, 0.32);
      box(g, 0.4, 0.04, 0.3, 0x4ad96a, s * 0.36, 0.48, -0.02).rotation.z = s * 0.4;
    }
    box(g, 0.12, 0.12, 0.4, 0x2f8a4a, 0, 0.3, -0.45);
  }
  return g;
}

/** A little wooden rowboat (for sailing on the sea). Its front faces +z. */
export function buildBoat(): THREE.Group {
  const g = new THREE.Group();
  box(g, 1.1, 0.3, 1.9, 0x8a5a32, 0, -0.05, 0);
  box(g, 0.9, 0.12, 1.7, 0x6b4226, 0, 0.12, 0);
  box(g, 0.7, 0.3, 0.4, 0x8a5a32, 0, -0.05, 1.05);
  box(g, 1.14, 0.08, 1.94, 0xd6a832, 0, 0.12, 0);
  box(g, 0.08, 1.6, 0.08, 0x6b4226, 0, 0.8, 0.3);
  box(g, 0.05, 0.9, 0.8, 0xf4f1e8, 0.05, 1.0, 0.1);
  return g;
}

// --- Rare fish -------------------------------------------------------------------------

/** Which rare fish lives around each group of islands (the Rainbow Fish swims everywhere, but it's super rare). */
export function rareFishFor(group: "meadow" | "dragon" | "sunset" | "north"): InventoryItemId {
  return group === "dragon" ? "dragonKoi" : group === "sunset" ? "sunsetSnapper" : group === "north" ? "frostPike" : "goldTrout";
}

export const RARE_FISH: InventoryItemId[] = ["goldTrout", "dragonKoi", "sunsetSnapper", "frostPike", "rainbowFish"];

// --- House decorations -----------------------------------------------------------------

/** Put the decorations you own into a house you built. */
export function addDecor(group: THREE.Group, owned: (id: UpgradeId) => boolean, cols: number, rows: number) {
  if (owned("decorRug")) {
    const rug = new THREE.Group();
    box(rug, 2.6, 0.03, 1.8, 0x8a2a4a, 0, 0.015, 0);
    box(rug, 2.2, 0.035, 1.4, 0xd6a832, 0, 0.02, 0);
    box(rug, 1.6, 0.04, 0.9, 0x2a5aa8, 0, 0.025, 0);
    rug.position.set(cols / 2 - 1.2, 0, rows / 2 + 0.8);
    group.add(rug);
  }
  if (owned("decorPlant")) {
    const plant = new THREE.Group();
    box(plant, 0.4, 0.4, 0.4, 0xb0603a, 0, 0.2, 0);
    box(plant, 0.6, 0.5, 0.6, 0x3f9a45, 0, 0.65, 0);
    box(plant, 0.4, 0.4, 0.4, 0x4fae4f, 0, 1.0, 0);
    plant.position.set(0.6, 0, rows - 1.4);
    group.add(plant);
  }
  if (owned("decorPainting")) {
    const art = new THREE.Group();
    box(art, 1.4, 1.0, 0.06, 0x6b4226, 0, 0, 0);
    box(art, 1.2, 0.8, 0.07, 0x7ec8f0, 0, 0, 0);
    box(art, 1.2, 0.3, 0.08, 0x4fae4f, 0, -0.25, 0);
    box(art, 0.2, 0.2, 0.09, 0xffe84a, 0.35, 0.2, 0);
    art.position.set(cols / 2, 1.6, 0.08);
    group.add(art);
  }
  if (owned("decorLamp")) {
    const lamp = new THREE.Group();
    box(lamp, 0.3, 0.08, 0.3, 0x3a3a3a, 0, 0.04, 0);
    box(lamp, 0.08, 1.2, 0.08, 0x3a3a3a, 0, 0.6, 0);
    box(lamp, 0.4, 0.3, 0.4, 0xffe0a0, 0, 1.3, 0, 0xffb040);
    lamp.position.set(cols - 0.6, 0, rows - 1.4);
    group.add(lamp);
  }
  if (owned("decorBookshelf")) {
    const shelf = new THREE.Group();
    box(shelf, 0.4, 1.8, 1.2, 0x6b4226, 0, 0.9, 0);
    const books = [0xc0392b, 0x2a7ae8, 0x4fae4f, 0xffd84a, 0xa07aff];
    for (const y of [0.4, 0.95, 1.5]) for (let k = 0; k < 5; k++) box(shelf, 0.3, 0.38, 0.16, books[(k + Math.round(y * 3)) % 5], 0.06, y, -0.42 + k * 0.21);
    shelf.position.set(0.25, 0, rows / 2 + 0.6);
    group.add(shelf);
  }
  if (owned("decorFishTank")) {
    const tank = new THREE.Group();
    box(tank, 0.6, 0.6, 1.0, 0x6b4226, 0, 0.3, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.96), new THREE.MeshStandardMaterial({ color: 0x6ad0ff, transparent: true, opacity: 0.45 }));
    glass.position.set(0, 0.9, 0);
    tank.add(glass);
    box(tank, 0.1, 0.08, 0.18, 0xff9a2a, 0, 0.95, 0.15);
    box(tank, 0.1, 0.08, 0.18, 0xffe84a, 0, 0.8, -0.2);
    tank.position.set(cols - 0.4, 0, rows / 2 + 0.3);
    group.add(tank);
  }
  if (owned("decorTrophy")) {
    const trophy = new THREE.Group();
    box(trophy, 0.6, 0.6, 0.6, 0xe8e0d0, 0, 0.3, 0);
    box(trophy, 0.2, 0.25, 0.2, 0xffd84a, 0, 0.72, 0);
    box(trophy, 0.4, 0.35, 0.4, 0xffd84a, 0, 1.0, 0, 0x806010);
    trophy.position.set(cols - 3, 0, 0.6);
    group.add(trophy);
  }
}

// --- Achievements ----------------------------------------------------------------------

export interface AchievementStats {
  quests: number;
  kills: number;
  bosses: number;
  level: number;
  coins: number;
  diamonds: number;
  rareFish: number;
  hasPet: boolean;
  hasBoat: boolean;
  fullSet: boolean;
  regionsVisited: number;
  secretsFound: number;
}

export const ACHIEVEMENTS: Array<{ id: string; name: string; what: string; done: (s: AchievementStats) => boolean }> = [
  { id: "quest1", name: "📜 First Quest", what: "Finish a quest", done: (s) => s.quests >= 1 },
  { id: "quest25", name: "📜 Quest Hero", what: "Finish 25 quests", done: (s) => s.quests >= 25 },
  { id: "quest60", name: "📜 Quest Master", what: "Finish 60 quests", done: (s) => s.quests >= 60 },
  { id: "kills50", name: "⚔️ Monster Hunter", what: "Defeat 50 monsters", done: (s) => s.kills >= 50 },
  { id: "kills500", name: "⚔️ Monster Slayer", what: "Defeat 500 monsters", done: (s) => s.kills >= 500 },
  { id: "boss1", name: "👑 Boss Beater", what: "Beat a boss", done: (s) => s.bosses >= 1 },
  { id: "boss4", name: "👑 Boss Master", what: "Beat all 4 bosses", done: (s) => s.bosses >= 4 },
  { id: "level10", name: "⭐ Level 10", what: "Reach level 10", done: (s) => s.level >= 10 },
  { id: "level20", name: "⭐ Level 20", what: "Reach level 20", done: (s) => s.level >= 20 },
  { id: "rich", name: "💰 Rich!", what: "Have 1000 coins at once", done: (s) => s.coins >= 1000 },
  { id: "diamond", name: "💎 Shiny!", what: "Have 5 Diamonds at once", done: (s) => s.diamonds >= 5 },
  { id: "rareFish", name: "🐟 Lucky Catch", what: "Catch a rare fish", done: (s) => s.rareFish >= 1 },
  { id: "pet", name: "🐾 Best Friend", what: "Get a pet", done: (s) => s.hasPet },
  { id: "boat", name: "⛵ Sailor", what: "Get a boat", done: (s) => s.hasBoat },
  { id: "set", name: "🛡 Dressed Up", what: "Wear a full armor set", done: (s) => s.fullSet },
  { id: "explorer", name: "🗺 Explorer", what: "Visit all 5 island groups", done: (s) => s.regionsVisited >= 5 },
  { id: "secret", name: "🗝 Secret Finder", what: "Find a secret stash in a dungeon", done: (s) => s.secretsFound >= 1 },
];

const ACH_KEY = "pixel-game-achievements";

export interface AchievementSave {
  done: string[];
  regions: string[];
  secrets: number;
}

export function readAchievements(): AchievementSave {
  try {
    const raw = JSON.parse(window.localStorage.getItem(ACH_KEY) ?? "{}");
    return {
      done: Array.isArray(raw.done) ? raw.done.filter((x: unknown) => typeof x === "string") : [],
      regions: Array.isArray(raw.regions) ? raw.regions.filter((x: unknown) => typeof x === "string") : [],
      secrets: typeof raw.secrets === "number" ? raw.secrets : 0,
    };
  } catch {
    return { done: [], regions: [], secrets: 0 };
  }
}

export function writeAchievements(save: AchievementSave) {
  try {
    window.localStorage.setItem(ACH_KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: achievements just won't be remembered.
  }
}
