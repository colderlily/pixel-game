import {
  ALL_BUILDINGS,
  BAZAAR_DOOR,
  SET_BAZAAR_DOOR,
  BARN,
  BUILDING_DEPTH,
  BUILDING_WIDTH,
  CRAFTING_TABLE,
  DUNGEONS,
  WARP_STONES,
  FIELD_PLOTS,
  getVillagePaths,
  isCoastTile,
  isIslandTile,
  islandAt,
  isOverWaterBridge,
  isPondWater,
  ISLANDS,
  BRIDGES,
  LIGHTHOUSES,
  MARKET,
  MINES,
  NPCS,
  SHOP_NAMES,
  PEN,
  TREEHOUSE,
  WINDMILL,
  WORLD_COLS,
  WORLD_ROWS,
  WEST_IDS,
  NORTH_IDS,
} from "../world/layout";

/** Everyone who runs a shop (the Market Keeper's stall is drawn on its own). */
const SHOPKEEPERS: Array<{ x: number; y: number; name?: string }> = [
  ...NPCS.filter((n) => n.activity === "shopkeeper" && n.name !== "Market Keeper"),
  // The Grand Bazaar is a building: its coin sits on the shop itself.
  { x: BAZAAR_DOOR.x, y: BAZAAR_DOOR.y - 3, name: "Trader Tobias" },
  { x: SET_BAZAAR_DOOR.x, y: SET_BAZAAR_DOOR.y - 3, name: "Outfitter Olivia" },
];


/** Pixels per tile; the canvas is scaled down on screen. */
const SCALE = 2;

/**
 * A picture of the whole world: sea, the seven islands, bridges, paths,
 * buildings and landmarks. With labels, island names are written on it too.
 */
export function drawMinimap(labels = false): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD_COLS * SCALE;
  canvas.height = WORLD_ROWS * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);

  // Sea, shallower near the shore
  ctx.fillStyle = "#2a7fa3";
  ctx.fillRect(0, 0, WORLD_COLS, WORLD_ROWS);
  // Work out which tiles are land once (the world is big!), then only look near land.
  const land = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  for (const island of ISLANDS) {
    for (let y = Math.max(0, Math.floor(island.y - island.radiusY - 2)); y <= Math.min(WORLD_ROWS - 1, island.y + island.radiusY + 2); y++)
      for (let x = Math.max(0, Math.floor(island.x - island.radiusX - 2)); x <= Math.min(WORLD_COLS - 1, island.x + island.radiusX + 2); x++)
        if (!land[y * WORLD_COLS + x] && isIslandTile(x, y)) land[y * WORLD_COLS + x] = 1;
  }
  const isLand = (x: number, y: number) => x >= 0 && y >= 0 && x < WORLD_COLS && y < WORLD_ROWS && land[y * WORLD_COLS + x] === 1;
  for (const b of BRIDGES) for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) {
    if (!isLand(x, y) && isOverWaterBridge(x, y)) {
      ctx.fillStyle = "#a86f42";
      ctx.fillRect(x, y, 1, 1);
    }
  }
  for (const island of ISLANDS) {
   const snowy = island.id === "glacier";
   const y0 = Math.max(0, Math.floor(island.y - island.radiusY - 5)), y1 = Math.min(WORLD_ROWS - 1, island.y + island.radiusY + 5);
   const x0 = Math.max(0, Math.floor(island.x - island.radiusX - 5)), x1 = Math.min(WORLD_COLS - 1, island.x + island.radiusX + 5);
   for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (isLand(x, y)) {
        ctx.fillStyle = isPondWater(x, y) ? "#3e91a4" : snowy && islandAt(x, y)?.id === "glacier" ? (isCoastTile(x, y) ? "#cfe4f0" : "#f4f8fc") : isCoastTile(x, y) ? "#e0c98a" : (x * 7 + y * 13) % 11 === 0 ? "#6fb44e" : "#78bf56";
      } else if (isOverWaterBridge(x, y)) {
        continue;
      } else {
        let nearLand = false;
        for (let dy = -3; dy <= 3 && !nearLand; dy++) for (let dx = -3; dx <= 3 && !nearLand; dx++) nearLand = isLand(x + dx, y + dy);
        if (!nearLand) continue;
        ctx.fillStyle = "#3f9cbc";
      }
      ctx.fillRect(x, y, 1, 1);
    }
   }
  }

  ctx.fillStyle = "#9a6d47";
  for (const p of getVillagePaths()) ctx.fillRect(p.x, p.y, p.width, p.height);
  ctx.fillStyle = "#6b4a2e";
  for (const p of FIELD_PLOTS) ctx.fillRect(p.x, p.y, p.width, p.height);
  ctx.fillStyle = "#c0473a";
  for (const b of ALL_BUILDINGS) ctx.fillRect(b.x, b.y + 1, BUILDING_WIDTH, BUILDING_DEPTH - 1);
  ctx.fillRect(BARN.x, BARN.y, BARN.width, BARN.height);
  ctx.strokeStyle = "#e9d8b0";
  ctx.lineWidth = 0.6;
  ctx.strokeRect(PEN.x + 0.5, PEN.y + 0.5, PEN.width - 1, PEN.height - 1);
  ctx.fillStyle = "#f0e9d8";
  ctx.fillRect(WINDMILL.x - 1.5, WINDMILL.y - 1.5, 3, 3);
  ctx.fillStyle = "#7b8180";
  for (const m of MINES) ctx.fillRect(m.x - 9, m.y - 9, 19, 9);

  // Market and crafting table in gold
  ctx.fillStyle = "#f2c94c";
  ctx.fillRect(MARKET.x, MARKET.y + 1, 5, 3);
  ctx.fillRect(Math.floor(CRAFTING_TABLE.x) - 1, Math.floor(CRAFTING_TABLE.y), 2, 1);

  // Lighthouses: white towers with a red top
  for (const l of LIGHTHOUSES) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(l.x - 1.5, l.y - 1.5, 3, 3);
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(l.x - 1.5, l.y - 1.5, 3, 1.2);
  }

  // Tree house: a dark canopy with a wooden hut
  ctx.fillStyle = "#2f6b2a";
  ctx.beginPath();
  ctx.arc(TREEHOUSE.x, TREEHOUSE.y - 0.5, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#a8794c";
  ctx.fillRect(TREEHOUSE.x - 1.5, TREEHOUSE.y - 1.5, 3, 2.5);

  // Shops: a gold coin with a dark ring where each shopkeeper stands
  // (big, so you can see them even on the small map; the Grand Bazaar biggest of all)
  for (const n of SHOPKEEPERS) {
    const r = n.name === "Trader Tobias" || n.name === "Outfitter Olivia" ? 6 : 4;
    ctx.fillStyle = "#3a2a0a";
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd84a";
    ctx.beginPath();
    ctx.arc(n.x, n.y, r - 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a2a0a";
    ctx.font = `bold ${r * 1.4}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", n.x, n.y + 0.3);
    ctx.textBaseline = "alphabetic";
  }

  // Warp stones: a glowing purple dot on every island
  for (const w of WARP_STONES) {
    ctx.fillStyle = "#3a1a6a";
    ctx.fillRect(w.x - 2.5, w.y - 2.5, 5, 5);
    ctx.fillStyle = "#c8a0ff";
    ctx.fillRect(w.x - 1.5, w.y - 1.5, 3, 3);
  }

  // Dungeons: a dark gate with a skull, on the small map and the big one
  for (const d of DUNGEONS) {
    ctx.fillStyle = "#1a1820";
    ctx.fillRect(d.x - 3, d.y - 4, 7, 5);
    ctx.fillStyle = "#9aff8a";
    ctx.fillRect(d.x - 3, d.y - 4, 7, 1);
    ctx.fillStyle = "#f2eee0";
    ctx.fillRect(d.x - 1, d.y - 2.6, 3, 2);
    ctx.fillStyle = "#1a1820";
    ctx.fillRect(d.x - 0.6, d.y - 2.1, 0.8, 0.8);
    ctx.fillRect(d.x + 0.8, d.y - 2.1, 0.8, 0.8);
  }

  if (labels) {
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(20, 30, 26, 0.85)";
    ctx.fillStyle = "#fff6d8";
    for (const island of ISLANDS) {
      const y = island.id === "main" ? island.y : island.y + island.radiusY + 8;
      ctx.strokeText(island.name, island.x, y);
      ctx.fillText(island.name, island.x, y);
    }
    // Sunset Isles and Dragonvale's names, big, in the open sea between their islands.
    const EAST = ["frost", "whale", "sunstone", "marsh", "reef", "lantern", "pebble", "dragon"];
    const groups: Array<[string, string[], string]> = [["🌅 SUNSET ISLES 🌅", [...WEST_IDS], "#ffd6f0"], ["🐉 DRAGONVALE 🐉", EAST, "#bfe8ff"], ["⭐ STARFALL ISLES ⭐", [...NORTH_IDS], "#d6e4ff"]];
    for (const [title, ids, color] of groups) {
      const group = ISLANDS.filter((i) => ids.includes(i.id));
      if (!group.length) continue;
      const gx = group.reduce((t, i) => t + i.x, 0) / group.length;
      const top = group.filter((i) => i.y === Math.min(...group.map((w) => w.y)));
      const gy = top[0].y + top[0].radiusY + 22;
      ctx.font = "bold 11px monospace";
      ctx.lineWidth = 3;
      ctx.fillStyle = color;
      ctx.strokeText(title, gx, gy);
      ctx.fillText(title, gx, gy);
    }
    // Meadowlands: written in the sea between Hearth Isle and Harvest Isle.
    const hearth = ISLANDS.find((i) => i.id === "village");
    const harvest = ISLANDS.find((i) => i.id === "farm");
    if (hearth && harvest) {
      ctx.font = "bold 11px monospace";
      ctx.lineWidth = 3;
      ctx.fillStyle = "#c8f5b0";
      const my = (hearth.y + hearth.radiusY + harvest.y - harvest.radiusY) / 2 + 3;
      ctx.strokeText("🌿 MEADOWLANDS 🌿", (hearth.x + harvest.x) / 2, my);
      ctx.fillText("🌿 MEADOWLANDS 🌿", (hearth.x + harvest.x) / 2, my);
    }
    ctx.lineWidth = 2;
    ctx.fillStyle = "#fff6d8";
    ctx.font = "5px monospace";
    const small: Array<[string, number, number]> = [
      ["Market", MARKET.x + 2.5, MARKET.y + 9],
      ["Tree house", TREEHOUSE.x, TREEHOUSE.y + 9],
      ...MINES.map((m): [string, number, number] => [m.id === "mine" ? "Mine" : "⛏ Pebble Mine", m.x, m.y + 6]),
      ...LIGHTHOUSES.map((l): [string, number, number] => ["Lighthouse", l.x, l.y - 5]),
    ];
    // Shop names in gold
    ctx.fillStyle = "#ffd84a";
    for (const n of SHOPKEEPERS) {
      // The Grand Bazaar gets a big name above it; the other shops a small one below.
      const big = n.name === "Trader Tobias" || n.name === "Outfitter Olivia";
      const text = `🪙 ${n.name === "Trader Tobias" ? "GRAND BAZAAR" : n.name === "Outfitter Olivia" ? "SET BAZAAR" : SHOP_NAMES[n.name ?? ""] ?? "Shop"}`;
      const y = big ? n.y - 8 : n.y + 8;
      ctx.font = big ? "bold 7px monospace" : "5px monospace";
      ctx.strokeText(text, n.x, y);
      ctx.fillText(text, n.x, y);
    }
    ctx.font = "5px monospace";
    // Dungeon names in green, with their stars
    ctx.fillStyle = "#9aff8a";
    for (const d of DUNGEONS) {
      const text = `💀 ${d.name} ${"★".repeat(d.level)}`;
      ctx.strokeText(text, d.x + 0.5, d.y + 6);
      ctx.fillText(text, d.x + 0.5, d.y + 6);
    }
    ctx.fillStyle = "#fff6d8";
    for (const [text, x, y] of small) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }
  return canvas;
}

/** Put little marks (an emoji, and on the big map its name too) on a map that's already drawn. */
export function drawMapMarks(canvas: HTMLCanvasElement, marks: Array<{ emoji: string; name: string; x: number; z: number }>, labels: boolean) {
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(40,20,10,.9)";
  for (const m of marks) {
    ctx.font = labels ? "5px sans-serif" : "6px sans-serif";
    ctx.fillText(m.emoji, m.x, m.z);
    if (!labels || !m.name) continue;
    ctx.font = "bold 3px monospace";
    ctx.fillStyle = "#ffe08a";
    ctx.strokeText(m.name, m.x, m.z + 4);
    ctx.fillText(m.name, m.x, m.z + 4);
  }
  ctx.restore();
}
