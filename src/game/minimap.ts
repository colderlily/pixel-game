import {
  ALL_BUILDINGS,
  BARN,
  BUILDING_DEPTH,
  BUILDING_WIDTH,
  CRAFTING_TABLE,
  FIELD_PLOTS,
  getVillagePaths,
  isCoastTile,
  isIslandTile,
  isOverWaterBridge,
  isPondWater,
  ISLANDS,
  LIGHTHOUSES,
  MARKET,
  MINE,
  PEN,
  TREEHOUSE,
  WINDMILL,
  WORLD_COLS,
  WORLD_ROWS,
} from "../world/layout";

/** Pixels per tile; the canvas is scaled down on screen. */
const SCALE = 3;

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
  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      if (isIslandTile(x, y)) {
        ctx.fillStyle = isPondWater(x, y) ? "#3e91a4" : isCoastTile(x, y) ? "#e0c98a" : (x * 7 + y * 13) % 11 === 0 ? "#6fb44e" : "#78bf56";
      } else if (isOverWaterBridge(x, y)) {
        ctx.fillStyle = "#a86f42";
      } else {
        let nearLand = false;
        for (let dy = -3; dy <= 3 && !nearLand; dy++) for (let dx = -3; dx <= 3 && !nearLand; dx++) nearLand = isIslandTile(x + dx, y + dy);
        if (!nearLand) continue;
        ctx.fillStyle = "#3f9cbc";
      }
      ctx.fillRect(x, y, 1, 1);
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
  ctx.fillRect(MINE.x - 9, MINE.y, 19, 9);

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
    ctx.font = "5px monospace";
    const small: Array<[string, number, number]> = [
      ["Market", MARKET.x + 2.5, MARKET.y + 9],
      ["Tree house", TREEHOUSE.x, TREEHOUSE.y + 9],
      ["Mine", MINE.x, MINE.y + 15],
      ...LIGHTHOUSES.map((l): [string, number, number] => ["Lighthouse", l.x, l.y - 5]),
    ];
    for (const [text, x, y] of small) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }
  return canvas;
}
