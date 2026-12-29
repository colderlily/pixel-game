import * as THREE from "three";
import { Rng } from "../core/rng";
import { Batcher, boxMesh, mat } from "../render/voxel";
import { SHOP_BUILDINGS, type BuildingVariant } from "../world/layout";
import type { LightSource } from "../world/buildWorld";
import { Collision } from "./collision";
import { buildPerson } from "../render/models";

// Each building style gets its own room: a cozy wood cottage, a mid-size
// red house and a larger, moodier stone hall.
const ROOMS: Record<BuildingVariant, { cols: number; rows: number; floor: number[]; wall: number; trim: number }> = {
  wood: { cols: 9, rows: 7, floor: [0xb98a55, 0xae7f4b], wall: 0xd8c09a, trim: 0x7a5030 },
  red: { cols: 11, rows: 8, floor: [0x9a5a3e, 0x8c5036], wall: 0xc9a58a, trim: 0x6e3a26 },
  stone: { cols: 13, rows: 9, floor: [0x7d7b76, 0x6f6d68], wall: 0x9d9b94, trim: 0x55534e },
  // The Whisperwood tree house: a snug log room up in the branches.
  tree: { cols: 9, rows: 7, floor: [0xc89a62, 0xbd8f58], wall: 0x8a5a32, trim: 0x5b3a22 },
  // The miller's room at the bottom of the windmill, with the millstone.
  windmill: { cols: 9, rows: 9, floor: [0xc2a172, 0xb89566], wall: 0xe9e1cf, trim: 0x5b3a22 },
  // The keeper's room at the foot of a lighthouse.
  lighthouse: { cols: 9, rows: 9, floor: [0x8c8a86, 0x7d7b76], wall: 0xf4efe2, trim: 0xc0392b },
  // The old Greenmeadow mine: a big dark cave full of rocks to dig.
  mine: { cols: 17, rows: 12, floor: [0x4a4644, 0x403c3a, 0x55504c], wall: 0x4f5150, trim: 0x6b4226 },
  // A dungeon: a big stone hall full of monsters, with treasure at the back.
  dungeon: { cols: 19, rows: 14, floor: [0x3e3c44, 0x36343c, 0x46444c], wall: 0x3a3842, trim: 0x2a2830 },
  // The Grand Bazaar: a big shop with a counter, shelves of goods, armor and hats on show.
  shop: { cols: 13, rows: 9, floor: [0xc8a070, 0xbd9462], wall: 0xf0e0b8, trim: 0x7a3ab8 },
};

export interface InteriorRoom {
  group: THREE.Group;
  collision: Collision;
  cols: number;
  rows: number;
  spawn: { x: number; z: number };
  chest: { x: number; z: number; lid: THREE.Object3D };
  bed: { x: number; z: number };
  exit: { minX: number; maxX: number; minZ: number };
  lights: LightSource[];
  /** Floor height (the loft upstairs in a two-story house). */
  heightAt(x: number, z: number, current: number): number;
  /** Where boulders you can mine sit (the cave). */
  boulders: Array<{ x: number; z: number }>;
  /** A dark place (the cave): the game dims the daylight. */
  dark: boolean;
  /** Two-story houses: the door on the loft that leads out to the balcony. */
  balconyDoor?: { x: number; z: number };
  /** Dungeons: where the monsters start out. */
  monsterSpots: Array<{ x: number; z: number }>;
  /** A shop: who works behind the counter, and where they stand. */
  shopkeeper?: { name: string; x: number; z: number };
}

/** The upstairs loft in a two-story house: across the back of the room, with stairs on the right. */
const LOFT_Y = 1.5;
const LOFT_DEPTH = 3.2;
const LOFT_STAIRS = 3.0;

export function buildInterior(variant: BuildingVariant, houseId: string, twoStory = false): InteriorRoom {
  const room = ROOMS[variant];
  const { cols, rows } = room;
  const group = new THREE.Group();
  const batch = new Batcher(64);
  const rng = new Rng(houseId);
  const lights: LightSource[] = [];
  const collision = new Collision({ minX: 0, minZ: 0, maxX: cols, maxZ: rows + 1.5 });
  const doorX = cols / 2;

  // Dark void under and around the room.
  const voidMesh = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x0b0910 }));
  voidMesh.rotation.x = -Math.PI / 2;
  voidMesh.position.set(cols / 2, -0.02, rows / 2);
  group.add(voidMesh);

  // Floor planks or flagstones
  for (let z = 0; z < rows; z++) {
    if (variant === "stone" || variant === "lighthouse" || variant === "mine" || variant === "dungeon") {
      for (let x = 0; x < cols; x++) batch.box(0.98, 0.1, 0.98, rng.pick(room.floor), x + 0.5, -0.1, z + 0.5, { cast: false });
    } else {
      batch.box(cols, 0.1, 0.96, room.floor[z % 2], cols / 2, -0.1, z + 0.5, { cast: false });
    }
  }
  // Doorstep and the light from outside
  batch.box(1.6, 0.1, 1.2, 0x8a6142, doorX, -0.1, rows + 0.6, { cast: false });

  // Upstairs: the bed, chest, shelf and back windows sit up on the loft.
  const up = twoStory ? LOFT_Y : 0;
  const stairX0 = cols - 1.35;
  if (twoStory) {
    // The loft floor (solid underneath), its edge and a railing with a gap at the stairs
    batch.box(cols, LOFT_Y, LOFT_DEPTH, room.trim, cols / 2, 0, LOFT_DEPTH / 2);
    for (let z = 0; z < LOFT_DEPTH; z += 0.8) batch.box(cols, 0.04, 0.76, room.floor[Math.round(z / 0.8) % 2], cols / 2, LOFT_Y, z + 0.4, { cast: false });
    for (let rx = 0.2; rx < stairX0 - 0.1; rx += 0.6) batch.box(0.08, 0.7, 0.08, 0x5b3a22, rx, LOFT_Y, LOFT_DEPTH - 0.06);
    batch.box(stairX0 - 0.1, 0.08, 0.12, 0x7a5030, (stairX0 - 0.1) / 2, LOFT_Y + 0.7, LOFT_DEPTH - 0.06);
    // Stairs along the right wall, climbing toward the back
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const hgt = (LOFT_Y * (steps - i)) / steps;
      batch.box(cols - stairX0, hgt, LOFT_STAIRS / steps + 0.01, i % 2 ? room.floor[0] : room.floor[1], (stairX0 + cols) / 2, 0, LOFT_DEPTH + ((i + 0.5) * LOFT_STAIRS) / steps);
    }
    batch.box(0.08, 0.08, LOFT_STAIRS, 0x7a5030, stairX0 - 0.02, LOFT_Y * 0.55 + 0.7, LOFT_DEPTH + LOFT_STAIRS / 2, { rotX: Math.atan2(LOFT_Y, LOFT_STAIRS) });
    lights.push({ x: cols / 2, y: LOFT_Y + 2, z: 1.4, color: 0xffc070, intensity: 6, range: 7 });
    // The balcony door in the back wall of the loft, with a bright window in it
    const bx = cols / 2 + 1.8;
    batch.box(1.2, 2.0, 0.12, 0x6b4226, bx, LOFT_Y, 0.08);
    batch.box(1.4, 0.16, 0.18, room.trim, bx, LOFT_Y + 2.0, 0.1);
    batch.box(0.7, 0.7, 0.04, 0xbfe3f2, bx, LOFT_Y + 1.0, 0.16, { emissive: 0x6688aa, cast: false });
    batch.box(0.1, 0.1, 0.06, 0xe6c35c, bx + 0.4, LOFT_Y + 0.95, 0.18);
  }
  const heightAt = (x: number, z: number, _current: number) => {
    if (!twoStory) return 0;
    if (z < LOFT_DEPTH) return LOFT_Y;
    if (x > stairX0 && z < LOFT_DEPTH + LOFT_STAIRS) return LOFT_Y * (1 - (z - LOFT_DEPTH) / LOFT_STAIRS);
    return 0;
  };

  // Walls: tall at the back and sides, a low wall at the front so the camera sees in.
  const h = 3.2 + up;
  batch.box(cols + 0.6, h, 0.3, room.wall, cols / 2, 0, -0.15);
  batch.box(cols + 0.6, 0.3, 0.32, room.trim, cols / 2, h, -0.15);
  batch.box(cols + 0.6, 0.4, 0.34, room.trim, cols / 2, 0, -0.1);
  for (const sx of [-0.15, cols + 0.15]) {
    batch.box(0.3, h, rows + 0.3, room.wall, sx, 0, rows / 2);
    batch.box(0.32, 0.3, rows + 0.3, room.trim, sx, h, rows / 2);
  }
  const frontL = doorX - 0.9;
  const frontR = doorX + 0.9;
  batch.box(frontL + 0.3, 0.6, 0.3, room.trim, frontL / 2 - 0.15, 0, rows + 0.15);
  batch.box(cols - frontR + 0.3, 0.6, 0.3, room.trim, (frontR + cols) / 2 + 0.15, 0, rows + 0.15);
  collision.add(frontL / 2, rows + 0.15, frontL, 0.3);
  collision.add((frontR + cols) / 2, rows + 0.15, cols - frontR, 0.3);
  for (const px of [frontL, frontR]) batch.box(0.3, 1.2, 0.3, room.trim, px, 0, rows + 0.15);

  // Leaves poking in over the top of the walls
  if (variant === "tree") {
    for (let i = 0; i < 9; i++) {
      batch.box(rng.float(0.7, 1.2), 0.6, 0.6, rng.pick([0x4f9a3f, 0x5aa84a, 0x478a38]), 0.5 + i * (cols - 1) / 8, h - 0.1, 0.05, { cast: false });
    }
    for (const sx of [0.05, cols - 0.05]) {
      for (let i = 0; i < 5; i++) batch.box(0.6, 0.6, rng.float(0.7, 1.2), rng.pick([0x4f9a3f, 0x5aa84a, 0x478a38]), sx, h - 0.1, 0.6 + i * (rows - 1) / 4, { cast: false });
    }
  }

  // Back-wall windows with a little daylight (none down in the cave)
  for (const wx of variant === "mine" || variant === "dungeon" ? [] : [cols * 0.3, cols * 0.7]) {
    batch.box(1.2, 1.0, 0.06, 0xbfe3f2, wx, 1.4 + up, 0.02, { emissive: 0x335566, cast: false });
    batch.box(1.4, 0.12, 0.2, room.trim, wx, 1.3 + up, 0.08);
    batch.box(0.08, 1.0, 0.08, room.trim, wx, 1.4 + up, 0.06);
  }

  // Bed (back left); no bed in a dungeon or the shop.
  const dungeon = variant === "dungeon";
  const shop = variant === "shop";
  const bedX = dungeon || shop ? -100 : 1.4;
  const bedZ = 1.5;
  if (!dungeon && !shop) {
    batch.box(1.4, 0.45, 2.4, 0x6b4226, bedX, up, bedZ);
    batch.box(1.3, 0.2, 2.2, 0xf0ece0, bedX, 0.45 + up, bedZ);
    batch.box(1.32, 0.22, 1.5, variant === "red" ? 0x4a78c2 : variant === "stone" ? 0x7a3fb0 : 0xc0473a, bedX, 0.48 + up, bedZ + 0.4);
    batch.box(0.9, 0.18, 0.5, 0xffffff, bedX, 0.65 + up, bedZ - 0.75);
    batch.box(1.4, 0.95, 0.15, 0x6b4226, bedX, up, bedZ - 1.2);
    collision.add(bedX, bedZ, 1.4, 2.4);
  }

  // Chest (back right; a dungeon's treasure chest sits in the middle of the back wall)
  const chestX = dungeon ? cols / 2 : shop ? -100 : cols - 1.5;
  const chestZ = 0.9;
  batch.box(1.1, 0.55, 0.7, 0x8a5a32, chestX, up, chestZ);
  batch.box(1.12, 0.08, 0.72, 0xd6a832, chestX, 0.25 + up, chestZ);
  const lid = new THREE.Group();
  lid.position.set(chestX, 0.55 + up, chestZ - 0.35);
  lid.add(boxMesh(1.1, 0.25, 0.7, 0x9a6a3c, 0, 0, 0.35));
  lid.add(boxMesh(0.18, 0.18, 0.06, 0xd6a832, 0, -0.05, 0.71));
  group.add(lid);
  collision.add(chestX, chestZ, 1.1, 0.7);

  const boulders: Array<{ x: number; z: number }> = [];
  const cave = variant === "mine" || dungeon || shop;
  let shopkeeper: InteriorRoom["shopkeeper"];
  if (shop) {
    // A long counter across the room, with the shopkeeper behind it
    const counterZ = 3.0;
    batch.box(7, 1.0, 0.8, 0x8a5a32, cols / 2, 0, counterZ);
    batch.box(7.2, 0.12, 1.0, 0xd9a520, cols / 2, 1.0, counterZ);
    collision.add(cols / 2, counterZ, 7, 0.8);
    collision.add(cols / 2 - 3.9, 1.5, 0.3, 2.6);
    collision.add(cols / 2 + 3.9, 1.5, 0.3, 2.6);
    // Things for sale on the counter, and a bell
    const goods = [0xc94435, 0xe7bd4c, 0x7fd8f0, 0x9aa3ab, 0x72954c, 0xf2c230, 0xb86ad8];
    for (let i = 0; i < 7; i++) batch.box(0.3, 0.3, 0.3, goods[i], cols / 2 - 3 + i, 1.12, counterZ, { emissive: i === 2 ? 0x2a6a7a : undefined });
    batch.box(0.2, 0.2, 0.2, 0xffd84a, cols / 2 + 0.5, 1.12, counterZ + 0.3, { emissive: 0x806010 });
    // Shelves full of goods on the back wall
    for (const sy of [0.9, 1.7, 2.5]) {
      batch.box(cols - 2, 0.1, 0.5, 0x7a5030, cols / 2, sy, 0.35);
      for (let i = 0; i < 14; i++) batch.box(0.32, 0.32, 0.32, rng.pick(goods), 1.4 + i * ((cols - 2.8) / 13), sy + 0.1, 0.35);
    }
    // Armor on stands down the left side
    const armor = [0x8a5a32, 0x7d8790, 0xf2c230, 0x7fd8f0, 0x2f8a4a];
    armor.forEach((color, i) => {
      const az = 4.2 + i * 0.95;
      batch.box(0.1, 1.0, 0.1, 0x5b3a22, 0.7, 0, az);
      batch.box(0.5, 0.55, 0.36, color, 0.7, 0.9, az);
      batch.box(0.62, 0.12, 0.3, color, 0.7, 1.4, az);
    });
    collision.add(0.7, 6.1, 0.7, 4.8);
    // Hats on a rack down the right side
    const hats = [0x3a7ad9, 0xf4f4f4, 0x9aa3ab, 0xb9c3c9, 0x2f8a4a, 0x7a3ab8];
    hats.forEach((color, i) => {
      const hz = 4.0 + i * 0.85;
      batch.box(0.08, 1.4, 0.08, 0x5b3a22, cols - 0.7, 0, hz);
      batch.box(0.4, 0.25, 0.4, color, cols - 0.7, 1.4, hz);
    });
    collision.add(cols - 0.7, 6.1, 0.6, 5.2);
    // A purple-and-gold rug, and warm lamps
    batch.box(3.4, 0.02, 3.0, 0x7a3ab8, doorX, 0, rows - 2.4, { cast: false });
    batch.box(3.0, 0.025, 2.6, 0xd9a520, doorX, 0, rows - 2.4, { cast: false });
    for (const lx of [cols * 0.25, cols * 0.75]) {
      batch.box(0.3, 0.3, 0.3, 0xffd27a, lx, 2.9, 3.0, { emissive: 0xffa040, emissiveIntensity: 1.2, cast: false });
      lights.push({ x: lx, y: 2.6, z: 3.4, color: 0xffc070, intensity: 10, range: 10 });
    }
    const keeper = SHOP_BUILDINGS[houseId] ?? SHOP_BUILDINGS["grand-bazaar"];
    shopkeeper = { name: keeper.keeper, x: cols / 2, z: 1.9 };
    const tobias = buildPerson(keeper.look);
    tobias.root.position.set(shopkeeper.x, 0, shopkeeper.z);
    group.add(tobias.root);
  }
  const monsterSpots: Array<{ x: number; z: number }> = [];
  if (dungeon) {
    // Stone pillars, torches, bones, cobwebs and a red carpet up to the treasure
    for (const px of [3, cols - 3]) {
      for (const pz of [3, 6.5, 10]) {
        batch.box(0.9, h, 0.9, 0x4a4852, px, 0, pz);
        batch.box(1.1, 0.25, 1.1, 0x55535c, px, 0, pz);
        batch.box(1.1, 0.25, 1.1, 0x55535c, px, h - 0.25, pz);
        collision.add(px, pz, 0.9, 0.9);
      }
    }
    for (const [tx, tz] of [[3, 2.4], [cols - 3, 2.4], [3, 9.4], [cols - 3, 9.4], [cols / 2 - 2.5, 0.75], [cols / 2 + 2.5, 0.75]]) {
      batch.box(0.1, 0.45, 0.1, 0x6b4226, tx, 1.5, tz);
      batch.box(0.18, 0.2, 0.18, 0x9aff6a, tx, 1.95, tz, { emissive: 0x3aff3a, emissiveIntensity: 2, cast: false });
      lights.push({ x: tx, y: 2.3, z: tz + 0.6, color: 0x9aff8a, intensity: 6, range: 8, flicker: true });
    }
    batch.box(2.2, 0.02, rows - 2.5, 0x7a1f2a, cols / 2, 0, rows / 2 + 0.6, { cast: false });
    for (let i = 0; i < 14; i++) {
      const bx = rng.float(1, cols - 1);
      const bz = rng.float(1.5, rows - 1.5);
      batch.box(0.4, 0.07, 0.08, 0xe8e2cc, bx, 0, bz, { rotY: rng.float(0, 3), cast: false });
    }
    for (let i = 0; i < 4; i++) batch.box(0.26, 0.24, 0.26, 0xe8e2cc, rng.float(1.2, cols - 1.2), 0, rng.float(2, rows - 2)); // skulls
    for (const [wx, wz] of [[0.3, 0.3], [cols - 0.3, 0.3]]) batch.box(1.2, 1.2, 0.04, 0xdcdce8, wx, h - 1.3, wz, { cast: false }); // cobwebs
    // Gold piled around the treasure chest
    for (let i = 0; i < 10; i++) batch.box(0.18, 0.06, 0.18, 0xffd84a, cols / 2 + rng.float(-1.6, 1.6), 0, rng.float(1.4, 2.4), { emissive: 0x806010, cast: false });
    lights.push({ x: cols / 2, y: 2, z: 1.8, color: 0xffd070, intensity: 6, range: 6 });
    // Where the monsters wait
    for (const [mx, mz] of [[5, 4], [cols - 5, 4], [cols / 2, 4.5], [6, 8], [cols - 6, 8], [cols / 2 - 3, 7], [cols / 2 + 3, 7], [5, 11], [cols - 5, 11], [cols / 2, 9.5], [cols / 2 - 5, 5.5], [cols / 2 + 5, 5.5], [cols / 2 - 2, 11.5], [cols / 2 + 2, 11.5], [8, 10], [cols - 8, 10]]) monsterSpots.push({ x: mx, z: mz });
  } else if (variant === "mine") {
    // Rough rock walls, pillars of timber, torches, glittering ore and the old rails
    const greys = [0x4f5150, 0x5d5f5e, 0x45474a, 0x6a6c6b];
    for (let i = 0; i < 40; i++) {
      const bx = rng.float(0, cols);
      const s = rng.float(0.9, 1.4);
      batch.box(s, rng.float(h * 0.7, h + 1.2), s, rng.pick(greys), bx, 0, rng.float(-0.6, -0.1));
    }
    for (const sx of [0, cols]) {
      for (let i = 0; i < 14; i++) {
        const s = rng.float(0.9, 1.4);
        batch.box(s, rng.float(h * 0.6, h + 0.8), s, rng.pick(greys), sx + (sx === 0 ? rng.float(-0.6, -0.1) : rng.float(0.1, 0.6)), 0, rng.float(0.5, rows - 1.2));
      }
    }
    // Hanging rocks from the dark ceiling
    for (let i = 0; i < 12; i++) batch.box(rng.float(0.2, 0.45), rng.float(0.4, 1.0), rng.float(0.2, 0.45), rng.pick(greys), rng.float(1, cols - 1), h + 0.2, rng.float(0.6, 2.2));
    // Ore veins in the back wall
    for (let i = 0; i < 18; i++) batch.box(0.18, 0.18, 0.06, rng.pick([0x3fb7d6, 0xe2c25a, 0xc0c8cc]), rng.float(0.8, cols - 0.8), rng.float(0.4, h - 0.4), 0.64, { emissive: 0x223344, cast: false });
    // Timber supports
    for (const px of [cols * 0.25, cols * 0.5, cols * 0.75]) {
      batch.box(0.25, h, 0.25, 0x6b4226, px - 1.3, 0, 0.6);
      batch.box(0.25, h, 0.25, 0x6b4226, px + 1.3, 0, 0.6);
      batch.box(2.9, 0.25, 0.3, 0x6b4226, px, h - 0.25, 0.6);
    }
    // Torches
    for (const [tx, tz] of [[2.0, 0.75], [cols - 2.0, 0.75], [0.75, rows * 0.6], [cols - 0.75, rows * 0.6], [cols / 2, 0.75]]) {
      batch.box(0.1, 0.45, 0.1, 0x6b4226, tx, 1.5, tz);
      batch.box(0.18, 0.2, 0.18, 0xffb040, tx, 1.95, tz, { emissive: 0xff7a20, emissiveIntensity: 2, cast: false });
      lights.push({ x: tx, y: 2.3, z: tz + 0.6, color: 0xff9a40, intensity: 7, range: 8, flicker: true });
    }
    // Rails running in from the mouth, and a cart of ore
    for (let z = 1.6; z < rows; z += 0.45) batch.box(1.0, 0.06, 0.16, 0x6b4226, doorX, 0, z, { cast: false });
    for (const rx of [doorX - 0.38, doorX + 0.38]) batch.box(0.06, 0.07, rows - 1.6, 0x9aa3a6, rx, 0.06, (rows + 1.6) / 2, { cast: false });
    batch.box(1.1, 0.6, 1.4, 0x5e5a56, doorX, 0.2, 2.6);
    for (let i = 0; i < 6; i++) batch.box(0.28, 0.28, 0.28, rng.pick([0x6b6f74, 0x3fb7d6, 0xe2c25a]), doorX - 0.3 + (i % 3) * 0.3, 0.82, 2.3 + (i % 2) * 0.5);
    collision.add(doorX, 2.6, 1.2, 1.4);
    // Boulders to mine, spread around the cave (the game adds them)
    const spots = [[3.2, 3.4], [5.0, 5.8], [3.0, 8.0], [6.4, 2.6], [11.0, 2.8], [13.6, 4.2], [12.0, 6.6], [14.2, 8.6], [5.6, 9.4], [11.6, 9.6], [10.4, 5.4], [6.4, 7.4]];
    for (const [bx, bz] of spots) boulders.push({ x: bx, z: bz });
  }

  // Table with a lamp in the middle of the room (not in the cave)
  const tableX = cols / 2 + 0.8;
  const tableZ = rows / 2 - 0.3;
  if (!cave) {
    batch.box(1.6, 0.1, 1.0, 0xb17a45, tableX, 0.75, tableZ);
    for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]]) batch.box(0.1, 0.75, 0.1, 0x684329, tableX + a, 0, tableZ + b);
    batch.box(0.2, 0.3, 0.2, 0xffd27a, tableX - 0.3, 0.85, tableZ, { emissive: 0xffa040, emissiveIntensity: 1.2, cast: false });
    for (const sx of [-1.25, 1.25]) {
      batch.box(0.5, 0.45, 0.5, 0x8a5a32, tableX + sx, 0, tableZ);
      batch.box(0.5, 0.5, 0.08, 0x8a5a32, tableX + sx, 0.45, tableZ - 0.21);
    }
    collision.add(tableX, tableZ, 1.6, 1.0);
    lights.push({ x: tableX - 0.3, y: 1.6, z: tableZ, color: 0xffc070, intensity: 10, range: 9 });

    // Rug
    batch.box(2.6, 0.02, 1.8, variant === "stone" ? 0x6a2f3e : 0x4a78c2, doorX, 0, rows - 1.6, { cast: false });
    batch.box(2.2, 0.025, 1.4, 0xd8b44a, doorX, 0, rows - 1.6, { cast: false });

    // Shelf with pots
    batch.box(1.8, 0.1, 0.4, room.trim, cols / 2 - 1, 1.9 + up, 0.25);
    for (let i = 0; i < 3; i++) batch.box(0.3, 0.35, 0.3, rng.pick([0xc0473a, 0x4a78c2, 0xd8b44a, 0x6b8f3a]), cols / 2 - 1.6 + i * 0.6, 2.0 + up, 0.25);
    // Cozy extras: potted plants by the door, a painting, a clock, books and a hanging plant.
    // (Only in the plain houses: the mill, lighthouse and tree house have their own things in the corners.)
    const cozy = variant === "wood" || variant === "red" || variant === "stone";
    for (const px of cozy ? [0.55, cols - 0.55] : []) {
      batch.box(0.42, 0.4, 0.42, 0xb8643a, px, 0, rows - 0.45);
      batch.box(0.3, 0.5, 0.3, 0x3a9a4a, px, 0.4, rows - 0.45);
      batch.box(0.5, 0.35, 0.5, 0x4ab85a, px, 0.75, rows - 0.45);
      collision.add(px, rows - 0.45, 0.45, 0.45);
    }
    if (cozy && !twoStory) {
      // A landscape painting on the right wall: sky, hills and a sun.
      const pz = rows / 2 + 0.2;
      const wx = cols - 0.04;
      batch.box(0.06, 0.95, 1.35, 0x7a5030, wx, 1.35, pz);
      batch.box(0.07, 0.4, 1.15, 0x8ad0f0, wx - 0.01, 1.82, pz, { cast: false });
      batch.box(0.07, 0.35, 1.15, 0x5ab85a, wx - 0.01, 1.45, pz, { cast: false });
      batch.box(0.075, 0.18, 0.5, 0x3a9a4a, wx - 0.012, 1.6, pz + 0.25, { cast: false });
      batch.box(0.08, 0.16, 0.16, 0xffd23a, wx - 0.015, 1.96, pz - 0.35, { emissive: 0x806010, cast: false });
    }
    // A round-faced clock above the door, ticking away.
    batch.box(0.5, 0.5, 0.06, room.trim, doorX, 2.35, rows - 0.03);
    batch.box(0.4, 0.4, 0.07, 0xf4efe2, doorX, 2.4, rows - 0.04, { cast: false });
    batch.box(0.04, 0.16, 0.08, 0x202020, doorX, 2.6, rows - 0.05, { cast: false });
    batch.box(0.12, 0.04, 0.08, 0x202020, doorX + 0.06, 2.58, rows - 0.05, { cast: false });
    // A row of books on the shelf next to the pots.
    for (let i = 0; i < 4; i++) batch.box(0.1, 0.32 + (i % 2) * 0.06, 0.26, rng.pick([0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0x8a6a2a, 0x5a2a6a]), cols / 2 + 0.05 + i * 0.12, 2.0 + up, 0.25);
    // A hanging plant from the ceiling in a front corner.
    if (cozy) batch.box(0.02, 0.6, 0.02, 0x5b3a22, cols - 1.3, h - 0.6, rows - 1.3, { cast: false });
    if (cozy) batch.box(0.36, 0.25, 0.36, 0xb8643a, cols - 1.3, h - 0.9, rows - 1.3);
    if (cozy) batch.box(0.5, 0.3, 0.5, 0x4ab85a, cols - 1.3, h - 1.05, rows - 1.3, { cast: false });
  }
  if (cave) {
    // Nothing else: the cave is decorated above.
  } else if (variant === "stone") {
    const fx = 0.5;
    const fz = rows - 2.2;
    batch.box(0.8, 2.4, 1.8, 0x6f6d68, fx, 0, fz);
    batch.box(0.5, 0.9, 1.0, 0x1a1412, fx + 0.2, 0, fz, { cast: false });
    batch.box(0.3, 0.3, 0.6, 0xff8a30, fx + 0.35, 0, fz, { emissive: 0xff6010, emissiveIntensity: 2, cast: false });
    collision.add(fx, fz, 0.8, 1.8);
    lights.push({ x: fx + 1, y: 0.8, z: fz, color: 0xff8a40, intensity: 6, range: 6, flicker: true });
  } else if (variant === "windmill") {
    // The millstone, the wooden shaft that turns it, and sacks of flour
    const mx = 1.6;
    const mz = rows - 2.4;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.35, 16), mat(0x8c8a86));
    stone.position.set(mx, 0.18, mz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 16), mat(0x9d9b96));
    top.position.set(mx, 0.5, mz);
    for (const m of [stone, top]) {
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    batch.box(0.25, h, 0.25, 0x6b4226, mx, 0, mz);
    batch.box(1.6, 0.2, 0.2, 0x6b4226, mx, h - 0.6, mz);
    collision.add(mx, mz, 2.0, 2.0);
    for (const [sx, sz] of [[cols - 0.7, rows - 1.2], [cols - 1.4, rows - 1.0], [cols - 0.8, rows - 2.0]]) {
      batch.box(0.55, 0.6, 0.45, 0xeae3d2, sx, 0, sz);
      batch.box(0.35, 0.12, 0.3, 0xd8cfb8, sx, 0.6, sz);
    }
    collision.add(cols - 1.0, rows - 1.5, 1.4, 1.4);
  } else if (variant === "lighthouse") {
    // A spiral of steps up the wall, a telescope by the window, a ship's wheel and oil barrels
    for (let i = 0; i < 6; i++) batch.box(0.9, 0.3 + i * 0.4, 0.7, i % 2 ? 0x8c8a86 : 0x9d9b96, 0.6, 0, rows - 0.6 - i * 0.7);
    collision.add(0.6, rows - 2.4, 0.9, 4.4);
    batch.box(0.08, 1.1, 0.08, 0x3a3a3a, cols - 1.2, 0, rows - 2.2);
    const scope = boxMesh(0.16, 0.16, 0.8, 0xd6a832, cols - 1.2, 1.1, rows - 2.3);
    scope.rotation.x = -0.4;
    group.add(scope);
    collision.add(cols - 1.2, rows - 2.2, 0.4, 0.4);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 12), mat(0x8a5a32));
    wheel.position.set(cols / 2 + 0.9, 2.6, 0.12);
    group.add(wheel);
    for (let i = 0; i < 4; i++) {
      const spoke = boxMesh(0.06, 1.1, 0.06, 0x6b4226, 0, -0.55, 0);
      spoke.rotation.z = (i * Math.PI) / 4;
      spoke.position.set(cols / 2 + 0.9, 2.6, 0.12);
      group.add(spoke);
    }
    for (const sx of [cols - 0.6, cols - 1.3]) {
      batch.box(0.55, 0.75, 0.55, 0x5a6b7a, sx, 0, rows - 0.8);
      batch.box(0.57, 0.06, 0.57, 0x3a3a3a, sx, 0.5, rows - 0.8);
    }
    collision.add(cols - 0.95, rows - 0.8, 1.3, 0.6);
  } else if (variant === "tree") {
    // The tree trunk growing up through the corner, and a hanging lantern
    batch.box(1.1, h, 1.1, 0x6b4226, cols - 0.7, 0, rows - 1.1);
    batch.box(0.5, 0.4, 0.9, 0x5b3a22, cols - 1.4, 0, rows - 1.1);
    collision.add(cols - 0.7, rows - 1.1, 1.1, 1.1);
    batch.box(0.4, 0.35, 0.4, 0xa8613c, 0.55, 0, rows - 1.0);
    batch.box(0.5, 0.5, 0.5, 0x4fae4f, 0.55, 0.35, rows - 1.0);
  } else {
    // Barrels and a plant
    batch.box(0.6, 0.8, 0.6, 0x8a5a32, cols - 0.6, 0, rows - 1.2);
    batch.box(0.62, 0.06, 0.62, 0x55534e, cols - 0.6, 0.6, rows - 1.2);
    collision.add(cols - 0.6, rows - 1.2, 0.6, 0.6);
    batch.box(0.4, 0.35, 0.4, 0xa8613c, 0.55, 0, rows - 1.0);
    batch.box(0.5, 0.5, 0.5, 0x4fae4f, 0.55, 0.35, rows - 1.0);
  }

  batch.build(group);
  return {
    group,
    collision,
    cols,
    rows,
    spawn: { x: doorX, z: rows - 0.6 },
    chest: { x: chestX, z: chestZ, lid },
    bed: { x: bedX, z: bedZ },
    exit: { minX: frontL, maxX: frontR, minZ: rows + 0.4 },
    lights,
    heightAt,
    boulders,
    dark: cave && !shop,
    shopkeeper,
    balconyDoor: twoStory ? { x: cols / 2 + 1.8, z: 0.6 } : undefined,
    monsterSpots,
  };
}
