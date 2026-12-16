import * as THREE from "three";
import type { InventoryItemId } from "../inventory";
import type { Look } from "../world/layout";
import { boxMesh, mat, unitBox } from "./voxel";

// Blocky models for everything that moves or can be picked up. Every model
// stands on y = 0 and faces +z (south, toward the camera) before rotation.

export const PERSON_SCALE = 0.66;

export interface PersonRig {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  hand: THREE.Group;
  shieldMount: THREE.Group;
  armor: THREE.Group;
}

interface Palette {
  shirt: number;
  legs: number;
  skin: number;
  hair?: number;
  beard?: number;
  hat?: number;
  belt?: number;
  robe?: boolean;
  longHair?: boolean;
}

const LOOKS: Record<Look | "hero", Palette> = {
  hero: { shirt: 0x58c96b, legs: 0x50331f, skin: 0xf0c8a0, hair: 0x704126, belt: 0xd3a35b },
  wizard: { shirt: 0x7a3fb0, legs: 0x5a2c86, skin: 0xf0c8a0, hat: 0x6a2f9e, beard: 0xe8e8e8, robe: true },
  villagerA: { shirt: 0x4a78c2, legs: 0x3a3a5a, skin: 0xf0c8a0, hair: 0xe2b04a },
  villagerB: { shirt: 0x6b8f3a, legs: 0x4a3a2a, skin: 0xd9a77e, hair: 0x3a2a1e },
  elder: { shirt: 0x8a6a4a, legs: 0x5a4632, skin: 0xf0c8a0, hair: 0xdcdcdc, beard: 0xeeeeee, robe: true },
  girl: { shirt: 0xc05a8a, legs: 0x8a3a64, skin: 0xf0c8a0, hair: 0x3a2a1e, longHair: true, robe: true },
};

function part(group: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
  const mesh = boxMesh(w, h, d, color, x, y, z);
  group.add(mesh);
  return mesh;
}

export function buildPerson(look: Look | "hero"): PersonRig {
  const p = LOOKS[look];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const leg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.5, 0);
    part(g, 0.22, 0.5, 0.25, p.legs, 0, -0.5, 0);
    part(g, 0.24, 0.12, 0.3, 0x3a2a1e, 0, -0.5, 0.03);
    body.add(g);
    return g;
  };
  const legL = leg(-0.14);
  const legR = leg(0.14);

  part(body, 0.65, 0.72, 0.42, p.shirt, 0, 0.48, 0);
  if (p.robe) part(body, 0.72, 0.36, 0.48, p.shirt, 0, 0.3, 0);
  if (p.belt) part(body, 0.68, 0.1, 0.45, p.belt, 0, 0.6, 0);

  const arm = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 1.14, 0);
    part(g, 0.18, 0.56, 0.22, p.shirt, 0, -0.56, 0);
    part(g, 0.16, 0.12, 0.18, p.skin, 0, -0.68, 0);
    body.add(g);
    return g;
  };
  const armL = arm(-0.42);
  const armR = arm(0.42);
  const hand = new THREE.Group();
  hand.position.set(0, -0.62, 0.04);
  armR.add(hand);
  const shieldMount = new THREE.Group();
  shieldMount.position.set(-0.14, -0.4, 0.05);
  armL.add(shieldMount);

  part(body, 0.6, 0.55, 0.55, p.skin, 0, 1.2, 0);
  part(body, 0.08, 0.1, 0.02, 0x1d1d1d, -0.13, 1.42, 0.28);
  part(body, 0.08, 0.1, 0.02, 0x1d1d1d, 0.13, 1.42, 0.28);
  if (p.hair !== undefined) {
    part(body, 0.66, 0.2, 0.6, p.hair, 0, 1.7, -0.02);
    part(body, 0.66, p.longHair ? 0.75 : 0.4, 0.14, p.hair, 0, p.longHair ? 0.95 : 1.33, -0.27);
    part(body, 0.1, 0.25, 0.5, p.hair, -0.31, 1.48, -0.03);
    part(body, 0.1, 0.25, 0.5, p.hair, 0.31, 1.48, -0.03);
  }
  if (p.beard !== undefined) part(body, 0.5, 0.3, 0.08, p.beard, 0, 1.12, 0.28);
  if (p.hat !== undefined) {
    part(body, 0.95, 0.1, 0.95, p.hat, 0, 1.72, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.9, 4), mat(p.hat));
    cone.position.set(0, 2.25, 0);
    cone.rotation.y = Math.PI / 4;
    cone.castShadow = true;
    body.add(cone);
  }

  const armor = new THREE.Group();
  part(armor, 0.72, 0.5, 0.5, 0x9aa3ab, 0, 0.66, 0);
  part(armor, 0.26, 0.14, 0.3, 0xb9c3c9, -0.42, 1.06, 0);
  part(armor, 0.26, 0.14, 0.3, 0xb9c3c9, 0.42, 1.06, 0);
  part(armor, 0.2, 0.2, 0.03, 0xd6a832, 0, 0.82, 0.26);
  armor.visible = false;
  body.add(armor);

  root.scale.setScalar(PERSON_SCALE);
  return { root, body, legL, legR, armL, armR, hand, shieldMount, armor };
}

/** Swing arms and legs while walking; t is a running phase in radians. */
export function animateWalk(rig: PersonRig, phase: number, amount: number) {
  const swing = Math.sin(phase) * 0.7 * amount;
  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;
  rig.armL.rotation.x = -swing * 0.8;
  rig.body.position.y = Math.abs(Math.sin(phase)) * 0.06 * amount;
}

// --- Items ---------------------------------------------------------------------

const steel = () => mat(0xdfe8ee, { metalness: 0.6, roughness: 0.3 });

export function buildItem(id: InventoryItemId | "pickaxe"): THREE.Group {
  const g = new THREE.Group();
  const add = (w: number, h: number, d: number, color: number | THREE.Material, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    g.add(m);
    return m;
  };
  switch (id) {
    case "sword":
      add(0.08, 0.22, 0.08, 0x50331f, 0, -0.1, 0);
      add(0.4, 0.07, 0.1, 0xd6a832, 0, 0.1, 0);
      add(0.11, 0.95, 0.04, steel(), 0, 0.16, 0);
      break;
    case "axe":
      add(0.07, 1.0, 0.07, 0x8a5a32, 0, -0.2, 0);
      add(0.08, 0.32, 0.36, steel(), 0, 0.5, 0.14);
      break;
    case "fishingRod":
      add(0.05, 1.7, 0.05, 0x8a5a32, 0, -0.1, 0);
      add(0.1, 0.1, 0.1, 0x3a3a3a, 0, 0.1, 0.06);
      break;
    case "bow":
      add(0.06, 0.5, 0.06, 0x8a5a32, 0, 0.0, 0.12);
      add(0.06, 0.5, 0.06, 0x8a5a32, 0, -0.45, 0.12).rotation.x = 0.5;
      add(0.06, 0.5, 0.06, 0x8a5a32, 0, 0.42, 0.12).rotation.x = -0.5;
      add(0.02, 1.2, 0.02, 0xe8e2cc, 0, -0.55, -0.05);
      break;
    case "food":
      add(0.36, 0.2, 0.22, 0xc98a42, 0, -0.1, 0.05);
      add(0.3, 0.06, 0.18, 0xe2b06a, 0, 0.1, 0.05);
      break;
    case "fish":
      g.add(buildFish(0xb9c8d0));
      break;
    case "wood":
    case "bonfire":
      add(0.22, 0.55, 0.22, 0x885230, 0, -0.25, 0.08);
      add(0.16, 0.04, 0.16, 0xc28b52, 0, 0.3, 0.08);
      break;
    case "rock":
      add(0.3, 0.24, 0.28, 0x7b8180, 0, -0.1, 0.06);
      break;
    case "pickaxe":
      add(0.07, 1.0, 0.07, 0x8a5a32, 0, -0.2, 0);
      add(0.08, 0.1, 0.7, steel(), 0, 0.72, 0);
      break;
    default:
      break;
  }
  return g;
}

export function buildShield(): THREE.Group {
  const g = new THREE.Group();
  g.add(boxMesh(0.08, 0.6, 0.5, 0x9a6a3c, 0, -0.3, 0));
  g.add(boxMesh(0.1, 0.16, 0.16, 0xd6a832, 0.02, -0.08, 0));
  return g;
}

export function buildFish(color: number): THREE.Group {
  const g = new THREE.Group();
  g.add(boxMesh(0.12, 0.2, 0.42, color, 0, -0.1, 0));
  const tail = boxMesh(0.06, 0.24, 0.14, color, 0, -0.12, -0.26);
  g.add(tail);
  g.add(boxMesh(0.13, 0.05, 0.05, 0x1d1d1d, 0, 0.02, 0.15));
  return g;
}

// --- Enemies ---------------------------------------------------------------------

export type EnemyKindModel = "slime" | "crab" | "mushroom";

export function buildEnemy(kind: EnemyKindModel): { root: THREE.Group; body: THREE.Group } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const add = (w: number, h: number, d: number, color: number | THREE.Material, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    body.add(m);
    return m;
  };
  if (kind === "slime") {
    const goo = mat(0x35d6c0, { transparent: true, opacity: 0.88, roughness: 0.3 });
    add(0.9, 0.55, 0.8, goo, 0, 0, 0);
    add(0.6, 0.25, 0.55, goo, 0, 0.55, 0);
    add(0.12, 0.16, 0.03, 0x1a1a1a, -0.18, 0.28, 0.41);
    add(0.12, 0.16, 0.03, 0x1a1a1a, 0.18, 0.28, 0.41);
    body.scale.setScalar(0.8);
  } else if (kind === "crab") {
    add(0.95, 0.34, 0.65, 0xd8553a, 0, 0.18, 0);
    add(0.7, 0.12, 0.5, 0xe8735a, 0, 0.52, 0);
    for (const s of [-1, 1]) {
      add(0.06, 0.24, 0.06, 0xd8553a, s * 0.16, 0.5, 0.22);
      add(0.12, 0.12, 0.08, 0x1a1a1a, s * 0.16, 0.72, 0.22);
      add(0.32, 0.22, 0.3, 0xc44a32, s * 0.6, 0.2, 0.36);
      for (const z of [-0.2, 0, 0.2]) add(0.3, 0.06, 0.06, 0xb84630, s * 0.55, 0.08, z);
    }
    body.scale.setScalar(0.8);
  } else {
    add(0.38, 0.5, 0.38, 0xf0e2c8, 0, 0, 0);
    add(0.1, 0.12, 0.03, 0x1a1a1a, -0.09, 0.26, 0.2);
    add(0.1, 0.12, 0.03, 0x1a1a1a, 0.09, 0.26, 0.2);
    add(0.95, 0.32, 0.95, 0xc8352b, 0, 0.5, 0);
    add(0.65, 0.18, 0.65, 0xc8352b, 0, 0.82, 0);
    for (const [x, z] of [[-0.25, 0.2], [0.28, -0.1], [0, 0.35], [-0.1, -0.3]]) add(0.16, 0.06, 0.16, 0xfaf6ee, x, 0.82, z);
    body.scale.setScalar(0.85);
  }
  return { root, body };
}

// --- Animals -------------------------------------------------------------------

export function buildSheep(): { root: THREE.Group; head: THREE.Object3D } {
  const root = new THREE.Group();
  const add = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, c, x, y, z);
    root.add(m);
    return m;
  };
  add(0.75, 0.5, 1.05, 0xf2efe6, 0, 0.35, 0);
  add(0.6, 0.15, 0.85, 0xfaf8f2, 0, 0.85, 0);
  for (const [x, z] of [[-0.22, -0.35], [0.22, -0.35], [-0.22, 0.35], [0.22, 0.35]]) add(0.14, 0.38, 0.14, 0x3a3330, x, 0, z);
  const head = add(0.36, 0.38, 0.38, 0x3a3330, 0, 0.55, 0.62);
  root.scale.setScalar(0.7);
  return { root, head };
}

export function buildChicken(): { root: THREE.Group; head: THREE.Object3D } {
  const root = new THREE.Group();
  const add = (w: number, h: number, d: number, c: number, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const m = boxMesh(w, h, d, c, x, y, z);
    parent.add(m);
    return m;
  };
  add(0.05, 0.14, 0.05, 0xe2a33a, -0.06, 0, 0);
  add(0.05, 0.14, 0.05, 0xe2a33a, 0.06, 0, 0);
  add(0.3, 0.28, 0.38, 0xffffff, 0, 0.14, 0);
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.16);
  add(0.18, 0.2, 0.18, 0xffffff, 0, 0, 0, head);
  add(0.06, 0.08, 0.1, 0xd9342b, 0, 0.2, 0, head);
  add(0.06, 0.05, 0.08, 0xe2a33a, 0, 0.06, 0.12, head);
  root.add(head);
  root.scale.setScalar(0.9);
  return { root, head };
}

// --- Trees (instanced, so hundreds cost only a few draw calls) ---------------------

export type TreeKind = "green" | "autumn" | "bush";

const TREE_COLORS: Record<TreeKind, number[]> = {
  green: [0x3f9a45, 0x37893e, 0x4fae4f],
  autumn: [0xe08a2e, 0xd27125, 0xeea33a],
  bush: [0x4fae4f, 0xd9534f, 0x4fae4f],
};

const tmp = new THREE.Object3D();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

export class TreeField {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[];
  private shapes: Array<Array<{ w: number; h: number; d: number; y: number; dx: number; dz: number }>> = [];
  private positions: Array<{ x: number; z: number }> = [];

  constructor(count: number) {
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    this.meshes = Array.from({ length: 4 }, () => {
      const mesh = new THREE.InstancedMesh(unitBox, material, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    });
  }

  add(kind: TreeKind, x: number, z: number, size: number): number {
    const index = this.positions.length;
    const s = size;
    const shape =
      kind === "bush"
        ? [
            { w: 0, h: 0, d: 0, y: 0, dx: 0, dz: 0 },
            { w: 1.1, h: 0.7, d: 1.1, y: 0, dx: 0, dz: 0 },
            { w: 0.2, h: 0.18, d: 0.2, y: 0.55, dx: 0.28, dz: 0.3 },
            { w: 0.2, h: 0.18, d: 0.2, y: 0.5, dx: -0.3, dz: 0.2 },
          ]
        : [
            { w: 0.4 * s, h: 1.1 * s, d: 0.4 * s, y: 0, dx: 0, dz: 0 },
            { w: 1.7 * s, h: 1.0 * s, d: 1.7 * s, y: 0.9 * s, dx: 0, dz: 0 },
            { w: 1.25 * s, h: 0.8 * s, d: 1.25 * s, y: 1.8 * s, dx: 0.08, dz: -0.08 },
            { w: 0.7 * s, h: 0.5 * s, d: 0.7 * s, y: 2.5 * s, dx: -0.08, dz: 0.08 },
          ];
    const colors = [0x6b4226, ...TREE_COLORS[kind]];
    this.shapes.push(shape);
    this.positions.push({ x, z });
    shape.forEach((_p, i) => {
      const mesh = this.meshes[i];
      mesh.count = index + 1;
      mesh.setColorAt(index, new THREE.Color(colors[i]));
    });
    this.place(index, 0);
    return index;
  }

  /** Re-place one tree, nudged sideways by `shakeX` (for axe hits). */
  place(index: number, shakeX: number) {
    const { x, z } = this.positions[index];
    this.shapes[index].forEach((p, i) => {
      tmp.position.set(x + p.dx + shakeX, p.y + p.h / 2, z + p.dz);
      tmp.scale.set(p.w || 0.0001, p.h || 0.0001, p.d || 0.0001);
      tmp.rotation.set(0, 0, 0);
      tmp.updateMatrix();
      this.meshes[i].setMatrixAt(index, p.w ? tmp.matrix : zero);
      this.meshes[i].instanceMatrix.needsUpdate = true;
    });
  }

  tint(index: number, color: number) {
    for (const mesh of this.meshes.slice(1)) {
      mesh.setColorAt(index, new THREE.Color(color));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  remove(index: number) {
    for (const mesh of this.meshes) {
      mesh.setMatrixAt(index, zero);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  finish() {
    for (const mesh of this.meshes) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
}
