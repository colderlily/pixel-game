import * as THREE from "three";
import { Rng } from "../core/rng";
import { Batcher, boxMesh } from "../render/voxel";
import type { BuildingVariant } from "../world/layout";
import type { LightSource } from "../world/buildWorld";
import { Collision } from "./collision";

// Each building style gets its own room: a cozy wood cottage, a mid-size
// red house and a larger, moodier stone hall.
const ROOMS: Record<BuildingVariant, { cols: number; rows: number; floor: number[]; wall: number; trim: number }> = {
  wood: { cols: 9, rows: 7, floor: [0xb98a55, 0xae7f4b], wall: 0xd8c09a, trim: 0x7a5030 },
  red: { cols: 11, rows: 8, floor: [0x9a5a3e, 0x8c5036], wall: 0xc9a58a, trim: 0x6e3a26 },
  stone: { cols: 13, rows: 9, floor: [0x7d7b76, 0x6f6d68], wall: 0x9d9b94, trim: 0x55534e },
  // The Whisperwood tree house: a snug log room up in the branches.
  tree: { cols: 9, rows: 7, floor: [0xc89a62, 0xbd8f58], wall: 0x8a5a32, trim: 0x5b3a22 },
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
}

export function buildInterior(variant: BuildingVariant, houseId: string): InteriorRoom {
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
    if (variant === "stone") {
      for (let x = 0; x < cols; x++) batch.box(0.98, 0.1, 0.98, rng.pick(room.floor), x + 0.5, -0.1, z + 0.5, { cast: false });
    } else {
      batch.box(cols, 0.1, 0.96, room.floor[z % 2], cols / 2, -0.1, z + 0.5, { cast: false });
    }
  }
  // Doorstep and the light from outside
  batch.box(1.6, 0.1, 1.2, 0x8a6142, doorX, -0.1, rows + 0.6, { cast: false });

  // Walls: tall at the back and sides, a low wall at the front so the camera sees in.
  const h = 3.2;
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

  // Back-wall windows with a little daylight
  for (const wx of [cols * 0.3, cols * 0.7]) {
    batch.box(1.2, 1.0, 0.06, 0xbfe3f2, wx, 1.4, 0.02, { emissive: 0x335566, cast: false });
    batch.box(1.4, 0.12, 0.2, room.trim, wx, 1.3, 0.08);
    batch.box(0.08, 1.0, 0.08, room.trim, wx, 1.4, 0.06);
  }

  // Bed (back left)
  const bedX = 1.4;
  const bedZ = 1.5;
  batch.box(1.4, 0.45, 2.4, 0x6b4226, bedX, 0, bedZ);
  batch.box(1.3, 0.2, 2.2, 0xf0ece0, bedX, 0.45, bedZ);
  batch.box(1.32, 0.22, 1.5, variant === "red" ? 0x4a78c2 : variant === "stone" ? 0x7a3fb0 : 0xc0473a, bedX, 0.48, bedZ + 0.4);
  batch.box(0.9, 0.18, 0.5, 0xffffff, bedX, 0.65, bedZ - 0.75);
  batch.box(1.4, 0.95, 0.15, 0x6b4226, bedX, 0, bedZ - 1.2);
  collision.add(bedX, bedZ, 1.4, 2.4);

  // Chest (back right)
  const chestX = cols - 1.5;
  const chestZ = 0.9;
  batch.box(1.1, 0.55, 0.7, 0x8a5a32, chestX, 0, chestZ);
  batch.box(1.12, 0.08, 0.72, 0xd6a832, chestX, 0.25, chestZ);
  const lid = new THREE.Group();
  lid.position.set(chestX, 0.55, chestZ - 0.35);
  lid.add(boxMesh(1.1, 0.25, 0.7, 0x9a6a3c, 0, 0, 0.35));
  lid.add(boxMesh(0.18, 0.18, 0.06, 0xd6a832, 0, -0.05, 0.71));
  group.add(lid);
  collision.add(chestX, chestZ, 1.1, 0.7);

  // Table with a lamp in the middle of the room
  const tableX = cols / 2 + 0.8;
  const tableZ = rows / 2 - 0.3;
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

  // Shelf with pots, and a fireplace in the stone hall
  batch.box(1.8, 0.1, 0.4, room.trim, cols / 2 - 1, 1.9, 0.25);
  for (let i = 0; i < 3; i++) batch.box(0.3, 0.35, 0.3, rng.pick([0xc0473a, 0x4a78c2, 0xd8b44a, 0x6b8f3a]), cols / 2 - 1.6 + i * 0.6, 2.0, 0.25);
  if (variant === "stone") {
    const fx = 0.5;
    const fz = rows - 2.2;
    batch.box(0.8, 2.4, 1.8, 0x6f6d68, fx, 0, fz);
    batch.box(0.5, 0.9, 1.0, 0x1a1412, fx + 0.2, 0, fz, { cast: false });
    batch.box(0.3, 0.3, 0.6, 0xff8a30, fx + 0.35, 0, fz, { emissive: 0xff6010, emissiveIntensity: 2, cast: false });
    collision.add(fx, fz, 0.8, 1.8);
    lights.push({ x: fx + 1, y: 0.8, z: fz, color: 0xff8a40, intensity: 6, range: 6, flicker: true });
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
  };
}
