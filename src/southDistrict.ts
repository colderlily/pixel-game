import Phaser from "phaser";
import type { WorldFx } from "./effects";

// The southern part of the world: a farm with crop fields and a scarecrow, a
// windmill, a barn, an animal pen with sheep and chickens, and a mine dug into
// a rocky hill. Everything is drawn here; MainScene supplies collision and
// lighting helpers. Coordinates are in tiles unless named otherwise.

const TILE = 16;

export interface TileRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Roads that join the south district to the village's main road. */
export const SOUTH_PATHS: TileRect[] = [
  { x: 39, y: 50, width: 2, height: 72 }, // main road south from the village
  { x: 8, y: 120, width: 62, height: 2 }, // farm road, east-west
  { x: 39, y: 122, width: 2, height: 16 }, // spur down to the mine
];

/** Areas trees and flowers must stay out of. */
export const SOUTH_EXCLUSIONS: TileRect[] = [
  { x: 10, y: 98, width: 23, height: 21 }, // fields and fence
  { x: 11, y: 123, width: 10, height: 10 }, // windmill
  { x: 42, y: 90, width: 18, height: 24 }, // barn and pen
  { x: 28, y: 131, width: 24, height: 21 }, // mine hill and yard
  { x: 36, y: 46, width: 6, height: 5 }, // signpost
];

/** Loose rocks to pick up around the mine entrance. */
export const MINE_ROCKS = [
  { x: 35, y: 135 },
  { x: 45, y: 134 },
  { x: 37, y: 132 },
  { x: 44, y: 137 },
];

export const SOUTH_MAP_FEATURES: Array<TileRect & { color: number }> = [
  { x: 11, y: 99, width: 21, height: 19, color: 0x9a7a3a },
  { x: 44, y: 92, width: 9, height: 6, color: 0xa8382c },
  { x: 44, y: 102, width: 14, height: 10, color: 0xcfe0a0 },
  { x: 30, y: 138, width: 20, height: 12, color: 0x7b8180 },
  { x: 14, y: 125, width: 4, height: 5, color: 0xe9e1cf },
];

interface Helpers {
  addSolid: (x: number, y: number, width: number, height: number) => unknown;
  fx: WorldFx;
}

export function buildSouthDistrict(scene: Phaser.Scene, helpers: Helpers) {
  const rng = new Phaser.Math.RandomDataGenerator(["south-district"]);
  buildSignpost(scene, helpers);
  buildFields(scene, helpers, rng);
  buildWindmill(scene, helpers, 16, 128);
  buildBarn(scene, helpers, 44, 92);
  buildPen(scene, helpers, rng, { x: 44, y: 102, width: 14, height: 10 });
  buildMine(scene, helpers, rng);
}

function fence(scene: Phaser.Scene, helpers: Helpers, rect: TileRect, gateX?: number) {
  const left = rect.x * TILE;
  const top = rect.y * TILE;
  const right = (rect.x + rect.width) * TILE;
  const bottom = (rect.y + rect.height) * TILE;
  const gateLeft = gateX !== undefined ? gateX * TILE : Infinity;
  const gateRight = gateLeft + TILE * 2;

  const horizontal = (y: number, withGate: boolean) => {
    const g = scene.add.graphics().setDepth(y + 2);
    for (let x = left; x <= right; x += TILE) {
      if (withGate && x > gateLeft && x < gateRight) continue;
      g.fillStyle(0x6b4226).fillRect(x - 1.5, y - 9, 3, 11);
    }
    const segments = withGate ? [[left, gateLeft], [gateRight, right]] : [[left, right]];
    for (const [from, to] of segments) {
      g.fillStyle(0xa8794c).fillRect(from, y - 7, to - from, 2).fillRect(from, y - 3, to - from, 2);
      helpers.addSolid((from + to) / 2, y - 2, to - from, 4);
    }
  };
  horizontal(top, false);
  horizontal(bottom, gateX !== undefined);

  for (const x of [left, right]) {
    const g = scene.add.graphics().setDepth(bottom);
    for (let y = top + TILE; y < bottom; y += TILE) g.fillStyle(0x6b4226).fillRect(x - 1.5, y - 9, 3, 11);
    g.fillStyle(0xa8794c).fillRect(x - 1, top - 6, 2, bottom - top);
    helpers.addSolid(x, (top + bottom) / 2, 4, bottom - top);
  }
}

function buildSignpost(scene: Phaser.Scene, helpers: Helpers) {
  const x = 38 * TILE;
  const y = 50 * TILE;
  const g = scene.add.graphics().setDepth(y + 4);
  g.fillStyle(0x6b4226).fillRect(x - 1.5, y - 14, 3, 16);
  g.fillStyle(0xb17a45).fillRect(x - 15, y - 20, 28, 9);
  g.fillTriangle(x + 13, y - 20, x + 13, y - 11, x + 17, y - 15.5);
  g.fillStyle(0x684329).fillRect(x - 15, y - 12, 28, 1);
  scene.add
    .text(x - 1, y - 15.5, "FARM · MINE", { fontFamily: "monospace", fontSize: "5px", color: "#3a2414" })
    .setOrigin(0.5)
    .setResolution(4)
    .setDepth(y + 5);
  helpers.fx.addStaticShadow(x, y + 1, 12);
}

function buildFields(scene: Phaser.Scene, helpers: Helpers, rng: Phaser.Math.RandomDataGenerator) {
  const plots: Array<TileRect & { crop: "wheat" | "cabbage" | "pumpkin" }> = [
    { x: 12, y: 100, width: 8, height: 7, crop: "wheat" },
    { x: 22, y: 100, width: 8, height: 7, crop: "cabbage" },
    { x: 12, y: 109, width: 18, height: 7, crop: "pumpkin" },
  ];
  const soil = scene.add.graphics().setDepth(1.1);
  for (const plot of plots) {
    for (let row = 0; row < plot.height; row++) {
      soil.fillStyle(row % 2 ? 0x6b4a2e : 0x5c3f26, 1);
      soil.fillRect(plot.x * TILE, (plot.y + row) * TILE, plot.width * TILE, TILE);
      soil.fillStyle(0x7d5737, 1);
      soil.fillRect(plot.x * TILE, (plot.y + row) * TILE + 2, plot.width * TILE, 2);
    }
  }

  // Crops are y-sorted per row so the player walks in front of and behind them.
  for (const plot of plots) {
    for (let row = 0; row < plot.height; row++) {
      const baseY = (plot.y + row) * TILE + 12;
      const g = scene.add.graphics().setDepth(baseY);
      for (let col = 0; col < plot.width; col++) {
        const cx = (plot.x + col) * TILE + 8;
        if (plot.crop === "wheat") {
          for (const dx of [-5, -1, 3]) {
            const h = rng.between(9, 13);
            g.fillStyle(0xb8963a).fillRect(cx + dx, baseY - h, 1, h);
            g.fillStyle(0xe8c95a).fillRect(cx + dx - 1, baseY - h - 3, 3, 4);
          }
        } else if (plot.crop === "cabbage") {
          g.fillStyle(0x3f8a35).fillEllipse(cx, baseY - 3, 11, 7);
          g.fillStyle(0x7fc25a).fillEllipse(cx, baseY - 4, 8, 5);
          g.fillStyle(0xb5e08a).fillEllipse(cx - 1, baseY - 5, 3, 2);
        } else if (rng.frac() < 0.55) {
          g.fillStyle(0x4f8a35).fillRect(cx - 6, baseY - 2, 12, 1);
          g.fillStyle(0xd96f22).fillEllipse(cx, baseY - 4, 10, 7);
          g.fillStyle(0xf0913a).fillEllipse(cx - 1, baseY - 5, 4, 4);
          g.fillStyle(0x4a6b2a).fillRect(cx - 0.5, baseY - 9, 2, 3);
        } else {
          g.fillStyle(0x4f9a3f).fillEllipse(cx - 3, baseY - 2, 6, 3).fillEllipse(cx + 3, baseY - 3, 6, 3);
        }
      }
    }
  }
  fence(scene, helpers, { x: 11, y: 99, width: 20, height: 18 }, 20);

  // Scarecrow between the two top plots.
  const sx = 21 * TILE;
  const sy = 104 * TILE;
  const crow = scene.add.graphics().setDepth(sy + 2);
  crow.fillStyle(0x6b4226).fillRect(sx - 1, sy - 22, 2, 24).fillRect(sx - 10, sy - 16, 20, 2);
  crow.fillStyle(0xb0563c).fillRect(sx - 5, sy - 16, 10, 10);
  crow.fillStyle(0xe6d2a0).fillRect(sx - 3, sy - 23, 6, 6);
  crow.fillStyle(0xd8b44a).fillRect(sx - 6, sy - 24, 12, 2).fillRect(sx - 3, sy - 27, 6, 3);
  crow.fillStyle(0x202020).fillRect(sx - 2, sy - 21, 1, 1).fillRect(sx + 1, sy - 21, 1, 1);
  crow.fillStyle(0xe8c95a).fillRect(sx - 11, sy - 15, 2, 3).fillRect(sx + 9, sy - 15, 2, 3);
}

function buildWindmill(scene: Phaser.Scene, helpers: Helpers, tileX: number, tileY: number) {
  const x = tileX * TILE;
  const baseY = tileY * TILE + 16;
  const tower = scene.add.graphics().setDepth(baseY);
  tower.fillStyle(0x8c8a86).fillRect(x - 26, baseY - 8, 52, 10);
  for (let i = 0; i < 6; i++) {
    const w = 40 - i * 4;
    tower.fillStyle(i % 2 ? 0xe9e1cf : 0xdcd3bf).fillRect(x - w / 2, baseY - 18 - i * 12, w, 12);
  }
  tower.fillStyle(0x8a4a32).fillTriangle(x - 18, baseY - 82, x + 18, baseY - 82, x, baseY - 104);
  tower.fillStyle(0x6e3a26).fillRect(x - 18, baseY - 84, 36, 4);
  tower.fillStyle(0x5b3a22).fillRect(x - 6, baseY - 22, 12, 16);
  tower.fillStyle(0xfff0b8).fillRect(x - 4, baseY - 52, 8, 8);
  helpers.addSolid(x, baseY - 14, 44, 24);
  helpers.fx.addStaticShadow(x + 4, baseY + 2, 60);
  helpers.fx.addNightLight(x, baseY - 48, 0.6, 0.6);

  // Sails turn around a hub on the tower's face.
  const sails = scene.add.graphics().setPosition(x, baseY - 72).setDepth(baseY + 1);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const pt = (along: number, across: number) => ({ x: cos * along - sin * across, y: sin * along + cos * across });
    const spar = [pt(0, -1.5), pt(46, -1.5), pt(46, 1.5), pt(0, 1.5)];
    sails.fillStyle(0x6b4226).fillPoints(spar, true);
    const sail = [pt(12, 2), pt(44, 2), pt(44, 13), pt(12, 13)];
    sails.fillStyle(0xf4efe2).fillPoints(sail, true);
    sails.lineStyle(1, 0xc9bfa8).strokePoints(sail, true);
  }
  sails.fillStyle(0x5b3a22).fillCircle(0, 0, 5);
  scene.tweens.add({ targets: sails, rotation: Math.PI * 2, duration: 9000, repeat: -1 });
}

function buildBarn(scene: Phaser.Scene, helpers: Helpers, tileX: number, tileY: number) {
  const left = tileX * TILE;
  const top = tileY * TILE;
  const width = 9 * TILE;
  const height = 6 * TILE;
  const bottom = top + height;
  const g = scene.add.graphics().setDepth(bottom);
  // Roof
  g.fillStyle(0x5b3a2a).fillRect(left - 6, top, width + 12, 34);
  g.fillStyle(0x4a2e20);
  for (let y = top + 6; y < top + 34; y += 7) g.fillRect(left - 6, y, width + 12, 1);
  // Walls with vertical planks
  g.fillStyle(0xa8382c).fillRect(left, top + 34, width, height - 34);
  g.fillStyle(0x93302a);
  for (let x = left + 8; x < left + width; x += 9) g.fillRect(x, top + 34, 1, height - 34);
  g.fillStyle(0xf0ece0).fillRect(left, top + 34, width, 3).fillRect(left, top + 34, 3, height - 34).fillRect(left + width - 3, top + 34, 3, height - 34);
  // Loft door and big doors with white X trim
  g.fillStyle(0x3a2418).fillRect(left + width / 2 - 9, top + 38, 18, 14);
  g.fillStyle(0xe2c25a).fillRect(left + width / 2 - 7, top + 46, 14, 6);
  const dx = left + width / 2 - 20;
  const dy = top + 58;
  g.fillStyle(0x7a2a22).fillRect(dx, dy, 40, bottom - dy);
  g.lineStyle(2, 0xf0ece0).strokeRect(dx, dy, 40, bottom - dy);
  g.lineBetween(dx, dy, dx + 20, bottom).lineBetween(dx + 20, dy, dx, bottom);
  g.lineBetween(dx + 20, dy, dx + 40, bottom).lineBetween(dx + 40, dy, dx + 20, bottom);
  g.lineBetween(dx + 20, dy, dx + 20, bottom);
  // Window and weathervane
  g.fillStyle(0xfff0b8).fillRect(left + 14, top + 62, 14, 12).fillRect(left + width - 28, top + 62, 14, 12);
  g.fillStyle(0x7a2a22).fillRect(left + 20, top + 62, 2, 12).fillRect(left + width - 22, top + 62, 2, 12);
  g.fillStyle(0x3a3a3a).fillRect(left + width / 2 - 1, top - 10, 2, 10).fillTriangle(left + width / 2, top - 12, left + width / 2 + 9, top - 9, left + width / 2, top - 7);
  helpers.addSolid(left + width / 2, top + height / 2 + 8, width, height - 16);
  helpers.fx.addStaticShadow(left + width / 2, bottom + 2, width + 10);
  helpers.fx.addNightLight(left + 21, top + 68, 0.7, 0.6);
  helpers.fx.addNightLight(left + width - 21, top + 68, 0.7, 0.6);

  // Hay bales beside the barn
  const hay = scene.add.graphics().setDepth(bottom + 6);
  for (const [hx, hy] of [[left + width + 8, bottom - 4], [left + width + 22, bottom - 4], [left + width + 15, bottom - 14]]) {
    hay.fillStyle(0xd8b44a).fillRect(hx - 7, hy - 9, 14, 10);
    hay.fillStyle(0xb8963a).fillRect(hx - 7, hy - 6, 14, 1).fillRect(hx - 7, hy - 2, 14, 1);
  }
  helpers.addSolid(left + width + 15, bottom - 6, 30, 10);
}

function drawSheep(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x3a3330).fillRect(-5, 2, 2, 4).fillRect(3, 2, 2, 4);
  g.fillStyle(0xf2efe6).fillEllipse(0, 0, 14, 9);
  g.fillStyle(0xffffff).fillEllipse(-2, -2, 8, 5);
  g.fillStyle(0x3a3330).fillEllipse(7, -1, 5, 5);
  g.fillStyle(0xffffff).fillRect(7, -2, 1, 1);
}

function drawChicken(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0xe2a33a).fillRect(-1, 2, 1, 3).fillRect(1, 2, 1, 3);
  g.fillStyle(0xffffff).fillEllipse(0, 0, 7, 6);
  g.fillStyle(0xffffff).fillCircle(3, -3, 2);
  g.fillStyle(0xd9342b).fillRect(2, -6, 2, 2);
  g.fillStyle(0xe2a33a).fillRect(5, -3, 2, 1);
  g.fillStyle(0x202020).fillRect(3, -4, 1, 1);
}

function buildPen(
  scene: Phaser.Scene,
  helpers: Helpers,
  rng: Phaser.Math.RandomDataGenerator,
  pen: TileRect,
) {
  fence(scene, helpers, pen);
  const left = pen.x * TILE + 10;
  const right = (pen.x + pen.width) * TILE - 10;
  const top = pen.y * TILE + 10;
  const bottom = (pen.y + pen.height) * TILE - 6;

  // Water trough
  const trough = scene.add.graphics().setDepth(top + 22);
  trough.fillStyle(0x6b4226).fillRect(right - 30, top + 10, 26, 10);
  trough.fillStyle(0x3e91a4).fillRect(right - 28, top + 12, 22, 4);

  const animals: Array<{ draw: (g: Phaser.GameObjects.Graphics) => void; speed: number }> = [
    ...Array.from({ length: 4 }, () => ({ draw: drawSheep, speed: 14 })),
    ...Array.from({ length: 5 }, () => ({ draw: drawChicken, speed: 22 })),
  ];
  for (const animal of animals) {
    const g = scene.add.graphics();
    animal.draw(g);
    g.setPosition(rng.between(left, right), rng.between(top, bottom));
    g.setDepth(g.y + 4);
    helpers.fx.addShadow(g, animal.draw === drawSheep ? 14 : 8, 4);

    const wander = () => {
      if (!g.active) return;
      const tx = Phaser.Math.Between(left, right);
      const ty = Phaser.Math.Between(top, bottom);
      g.setScale(tx < g.x ? -1 : 1, 1);
      const distance = Phaser.Math.Distance.Between(g.x, g.y, tx, ty);
      scene.tweens.add({
        targets: g,
        x: tx,
        y: ty,
        duration: (distance / animal.speed) * 1000,
        onUpdate: () => g.setDepth(g.y + 4),
        onComplete: () => scene.time.delayedCall(Phaser.Math.Between(1200, 4500), wander),
      });
    };
    scene.time.delayedCall(Phaser.Math.Between(0, 3000), wander);
  }
}

function buildMine(scene: Phaser.Scene, helpers: Helpers, rng: Phaser.Math.RandomDataGenerator) {
  const cx = 40 * TILE;
  const mouthY = 140 * TILE;

  // Rocky hill: boulders stacked behind and around the entrance.
  const hill = scene.add.graphics().setDepth(mouthY + 2);
  const greys = [0x6f7473, 0x7b8180, 0x8c8a86, 0x949a99];
  for (let i = 0; i < 90; i++) {
    const bx = cx + rng.between(-150, 150);
    const by = mouthY + rng.between(-6, 150);
    const fromCentre = Math.abs(bx - cx) / 150;
    if (by < mouthY + 20 && Math.abs(bx - cx) < 26) continue; // keep the mouth clear
    if (by < mouthY + fromCentre * 40) continue;
    const w = rng.between(18, 34);
    const h = rng.between(14, 26);
    hill.fillStyle(greys[rng.between(0, greys.length - 1)]).fillRoundedRect(bx - w / 2, by - h, w, h, 4);
    hill.fillStyle(0xaab0ae, 0.6).fillRect(bx - w / 2 + 3, by - h + 2, w / 3, 2);
  }
  helpers.addSolid(cx - 95, mouthY + 80, 150, 160);
  helpers.addSolid(cx + 95, mouthY + 80, 150, 160);
  helpers.addSolid(cx, mouthY + 100, 50, 120);

  // Timber-framed mouth
  const mouth = scene.add.graphics().setDepth(mouthY + 6);
  mouth.fillStyle(0x1a1412).fillRect(cx - 16, mouthY - 22, 32, 28);
  mouth.fillStyle(0x0d0a09).fillRect(cx - 12, mouthY - 16, 24, 22);
  mouth.fillStyle(0x6b4226).fillRect(cx - 19, mouthY - 24, 5, 30).fillRect(cx + 14, mouthY - 24, 5, 30).fillRect(cx - 21, mouthY - 28, 42, 6);
  mouth.fillStyle(0x4a2e1c).fillRect(cx - 21, mouthY - 23, 42, 1);
  // Lanterns on the posts
  for (const lx of [cx - 24, cx + 22]) {
    mouth.fillStyle(0x3a3a3a).fillRect(lx, mouthY - 20, 3, 1);
    mouth.fillStyle(0xffd27a).fillRect(lx, mouthY - 19, 3, 4);
    helpers.fx.addNightLight(lx + 1.5, mouthY - 17, 0.75, 0.9, true);
  }

  // Rails from the mouth up the spur road, with an ore cart.
  const rails = scene.add.graphics().setDepth(1.3);
  for (let y = 123 * TILE; y < mouthY + 4; y += 6) rails.fillStyle(0x6b4226).fillRect(cx - 9, y, 18, 3);
  rails.fillStyle(0x9aa3a6).fillRect(cx - 7, 123 * TILE, 2, mouthY - 123 * TILE + 6).fillRect(cx + 5, 123 * TILE, 2, mouthY - 123 * TILE + 6);

  const cartY = 132 * TILE;
  const cart = scene.add.graphics().setDepth(cartY + 6);
  cart.fillStyle(0x202020).fillCircle(cx - 6, cartY + 4, 3).fillCircle(cx + 6, cartY + 4, 3);
  cart.fillStyle(0x5e5a56).fillRect(cx - 11, cartY - 8, 22, 12);
  cart.fillStyle(0x484542).fillRect(cx - 11, cartY - 8, 22, 2);
  for (const [ox, oy, c] of [[-6, -11, 0x6b6f74], [0, -12, 0x3fb7d6], [6, -11, 0xe2c25a], [-2, -9, 0x8c8a86], [4, -9, 0x6b6f74]] as const) {
    cart.fillStyle(c).fillRect(cx + ox - 3, cartY + oy, 6, 5);
  }
  helpers.addSolid(cx, cartY, 22, 12);
  helpers.fx.addStaticShadow(cx, cartY + 6, 26);

  // Crates and a pickaxe leaning on them
  const crates = scene.add.graphics().setDepth(mouthY - 4);
  for (const [ox, oy] of [[30, -10], [44, -10], [37, -20]]) {
    crates.fillStyle(0xa8794c).fillRect(cx + ox - 6, mouthY + oy - 6, 12, 10);
    crates.lineStyle(1, 0x6b4226).strokeRect(cx + ox - 6, mouthY + oy - 6, 12, 10);
  }
  crates.lineStyle(2, 0x8a5a32).lineBetween(cx + 24, mouthY - 2, cx + 30, mouthY - 20);
  crates.fillStyle(0xb9c3c9).fillTriangle(cx + 24, mouthY - 22, cx + 36, mouthY - 20, cx + 30, mouthY - 18);
  helpers.addSolid(cx + 37, mouthY - 12, 28, 14);
}
