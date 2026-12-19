import * as THREE from "three";
import { settings } from "../settings";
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

// --- Smooth people (Painterly look) -------------------------------------------------------

/** The dark outline drawn round smooth people: the same shape, a little bigger, inside out. */
const INK = (() => {
  const m = new THREE.MeshBasicMaterial({ color: 0x2c3a34, side: THREE.BackSide });
  m.userData.keepLook = true;
  return m;
})();

/** The hero's Painterly colors: a red tunic, slate trousers and a backpack with a bedroll. */
const HERO_SMOOTH: Palette = { shirt: 0xc4583a, legs: 0x4e5a6e, skin: 0xe8b48c, hair: 0x5a3a26, belt: 0xd8b46a };

/** A round, outlined person (no blocks), with the same joints as the blocky one. */
function buildSmoothPerson(look: Look | "hero"): PersonRig {
  const hero = look === "hero";
  const p = hero ? HERO_SMOOTH : LOOKS[look];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const smooth = (parent: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rot?: [number, number, number], ink = 1.07) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    const o = new THREE.Mesh(geo, INK);
    o.scale.setScalar(ink);
    m.add(o);
    parent.add(m);
    return m;
  };
  const darker = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

  const leg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.5, 0);
    smooth(g, new THREE.CylinderGeometry(0.11, 0.1, 0.46, 10), p.legs, 0, -0.25, 0);
    smooth(g, new THREE.CapsuleGeometry(0.11, 0.12, 4, 8), 0x5a3e2c, 0, -0.46, 0.04, [Math.PI / 2, 0, 0], 1.1);
    body.add(g);
    return g;
  };
  const legL = leg(-0.14);
  const legR = leg(0.14);

  // Tunic: a rounded body, a flared skirt and a belt.
  smooth(body, new THREE.CylinderGeometry(0.27, 0.31, 0.6, 14), p.shirt, 0, 0.92, 0);
  smooth(body, new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), p.shirt, 0, 1.2, 0, undefined, 1.05);
  smooth(body, new THREE.CylinderGeometry(0.32, p.robe ? 0.46 : 0.39, p.robe ? 0.6 : 0.26, 14, 1, true), darker(p.shirt, 0.8), 0, p.robe ? 0.42 : 0.6, 0);
  if (p.belt) smooth(body, new THREE.CylinderGeometry(0.315, 0.315, 0.08, 14), p.belt, 0, 0.7, 0, undefined, 1.03);

  const arm = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 1.14, 0);
    smooth(g, new THREE.CapsuleGeometry(0.08, 0.42, 4, 8), p.shirt, 0, -0.3, 0);
    smooth(g, new THREE.SphereGeometry(0.085, 10, 8), p.skin, 0, -0.62, 0);
    body.add(g);
    return g;
  };
  const armL = arm(-0.37);
  const armR = arm(0.37);
  const hand = new THREE.Group();
  hand.position.set(0, -0.62, 0.04);
  armR.add(hand);
  const shieldMount = new THREE.Group();
  shieldMount.position.set(-0.14, -0.4, 0.05);
  armL.add(shieldMount);

  // Head, ears, eyes and hair.
  const headY = 1.5;
  smooth(body, new THREE.SphereGeometry(0.29, 18, 14), p.skin, 0, headY, 0, undefined, 1.05);
  for (const ex of [-0.29, 0.29]) smooth(body, new THREE.SphereGeometry(0.075, 8, 6), p.skin, ex, headY, -0.02);
  for (const ex of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0x1d1d1d));
    eye.position.set(ex, headY + 0.03, 0.265);
    eye.scale.set(1, 1.35, 0.5);
    body.add(eye);
  }
  if (p.hair !== undefined) {
    smooth(body, new THREE.SphereGeometry(0.31, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), p.hair, 0, headY + 0.03, -0.03, [-0.3, 0, 0], 1.04);
    if (hero) {
      // Messy tufts sticking out all over.
      const tufts: Array<[number, number, number, number, number]> = [
        [0, 0.3, -0.12, 0.5, 0], [-0.15, 0.25, -0.18, 0.9, 0.5], [0.16, 0.25, -0.18, 0.9, -0.5],
        [0.06, 0.08, -0.29, 1.7, 0.1], [-0.12, 0.04, -0.27, 1.9, 0.3], [0.22, 0.32, 0.02, 0.2, -0.9], [-0.05, 0.3, 0.16, -0.6, 0.3],
      ];
      for (const [x, y, z, rx, rz] of tufts) smooth(body, new THREE.ConeGeometry(0.09, 0.28, 6), p.hair, x, headY + y, z, [rx, 0, rz], 1.1);
    }
    if (p.longHair) smooth(body, new THREE.CapsuleGeometry(0.22, 0.5, 4, 10), p.hair, 0, 1.05, -0.2, undefined, 1.04);
  }
  if (p.beard !== undefined) smooth(body, new THREE.ConeGeometry(0.2, 0.42, 10), p.beard, 0, headY - 0.3, 0.17, [Math.PI, 0, 0], 1.05);
  if (p.hat !== undefined) {
    smooth(body, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 18), p.hat, 0, headY + 0.24, 0, undefined, 1.04);
    smooth(body, new THREE.ConeGeometry(0.3, 0.85, 14), p.hat, 0, headY + 0.68, -0.05, [-0.15, 0, 0], 1.05);
  }

  if (hero) {
    // Backpack with a rolled-up blanket on top, and the two straps.
    smooth(body, new THREE.BoxGeometry(0.42, 0.46, 0.22), 0x8a6440, 0, 1.0, -0.3, undefined, 1.05);
    smooth(body, new THREE.CylinderGeometry(0.1, 0.1, 0.56, 10), 0xd9cdb0, 0, 1.3, -0.32, [0, 0, Math.PI / 2]);
    for (const sx of [-0.17, 0.17]) smooth(body, new THREE.BoxGeometry(0.06, 0.6, 0.04), 0x5a3e2c, sx, 1.0, 0.28, [-0.12, 0, 0], 1.05);
  }

  const armor = new THREE.Group();
  armor.visible = false;
  body.add(armor);

  root.scale.setScalar(PERSON_SCALE);
  return { root, body, legL, legR, armL, armR, hand, shieldMount, armor };
}

export function buildPerson(look: Look | "hero"): PersonRig {
  if (settings.graphics === "painterly") return buildSmoothPerson(look);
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

  // A round head, with the eyes on the front of it.
  const headY = 1.47;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14), mat(p.skin));
  head.position.set(0, headY, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  body.add(head);
  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0x1d1d1d));
    eye.position.set(ex, headY + 0.04, 0.28);
    eye.scale.set(1, 1.25, 0.5);
    body.add(eye);
  }
  if (p.hair !== undefined) {
    // A rounded cap of hair over the top and back of the head.
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.335, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(p.hair));
    cap.position.set(0, headY + 0.02, -0.02);
    cap.rotation.x = -0.35;
    cap.castShadow = true;
    body.add(cap);
    if (p.longHair) part(body, 0.56, 0.75, 0.14, p.hair, 0, 0.95, -0.24);
  }
  if (p.beard !== undefined) part(body, 0.4, 0.28, 0.1, p.beard, 0, 1.2, 0.24);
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
export interface HorseModel {
  root: THREE.Group;
  /** Front left, front right, back left, back right. */
  legs: THREE.Group[];
  head: THREE.Group;
}

/** A brown horse with a saddle, facing +z like a person does. The rider sits about 0.8 up. */
export function buildHorse(): HorseModel {
  const root = new THREE.Group();
  const coat = 0x8a5a32;
  const dark = 0x4a2e1a;
  part(root, 0.62, 0.55, 1.5, coat, 0, 0.72, 0); // body
  part(root, 0.66, 0.1, 0.62, 0xb0302a, 0, 1.27, -0.05); // saddle blanket
  part(root, 0.5, 0.12, 0.42, 0x5a3a20, 0, 1.33, -0.05); // saddle
  const legs = [
    [0.2, 0.6],
    [-0.2, 0.6],
    [0.2, -0.6],
    [-0.2, -0.6],
  ].map(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0.78, z);
    part(g, 0.16, 0.7, 0.16, coat, 0, -0.78, 0);
    part(g, 0.18, 0.12, 0.2, 0x2a1a10, 0, -0.78, 0.01); // hoof
    root.add(g);
    return g;
  });
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.72);
  part(head, 0.34, 0.6, 0.34, coat, 0, -0.05, 0.05); // neck
  part(head, 0.32, 0.3, 0.6, coat, 0, 0.42, 0.28); // head
  part(head, 0.3, 0.2, 0.2, 0x6a4024, 0, 0.36, 0.58); // nose
  part(head, 0.08, 0.14, 0.08, coat, 0.1, 0.72, 0.12); // ears
  part(head, 0.08, 0.14, 0.08, coat, -0.1, 0.72, 0.12);
  part(head, 0.06, 0.06, 0.04, 0x111111, 0.17, 0.52, 0.38); // eyes
  part(head, 0.06, 0.06, 0.04, 0x111111, -0.17, 0.52, 0.38);
  part(head, 0.1, 0.62, 0.22, dark, 0, 0.12, -0.14); // mane
  root.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 1.0, -0.78);
  tail.rotation.x = -0.5;
  part(tail, 0.14, 0.6, 0.14, dark, 0, -0.55, 0);
  root.add(tail);
  return { root, legs, head };
}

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
    case "gold": {
      const gold = mat(0xf2c230, { emissive: 0x6b4a00, emissiveIntensity: 0.6 });
      add(0.26, 0.2, 0.22, gold, 0, -0.05, 0);
      add(0.16, 0.14, 0.16, gold, 0.12, 0.08, 0.04);
      add(0.12, 0.1, 0.12, mat(0xffe07a, { emissive: 0x8a6a10 }), -0.08, 0.06, -0.05);
      break;
    }
    case "foolsGold": {
      // Pyrite: brassy little cubes, a bit paler and blockier than real gold.
      const pyrite = mat(0xc9b25a, { emissive: 0x3a3010, emissiveIntensity: 0.4 });
      add(0.2, 0.2, 0.2, pyrite, 0, -0.05, 0);
      add(0.15, 0.15, 0.15, pyrite, 0.13, 0.06, 0.05);
      add(0.12, 0.12, 0.12, mat(0xb39d4a), -0.1, 0.05, -0.04);
      break;
    }
    case "emerald": {
      const gem = mat(0x1fbf6a, { emissive: 0x0a5a2a, emissiveIntensity: 0.8 });
      add(0.22, 0.3, 0.22, gem, 0, 0, 0).rotation.y = Math.PI / 4;
      add(0.14, 0.14, 0.14, mat(0x7af0aa, { emissive: 0x1a7a4a }), 0, 0.2, 0).rotation.set(Math.PI / 4, Math.PI / 4, 0);
      add(0.14, 0.14, 0.14, gem, 0, -0.2, 0).rotation.set(Math.PI / 4, Math.PI / 4, 0);
      break;
    }
    case "pickaxe":
      add(0.07, 1.0, 0.07, 0x8a5a32, 0, -0.2, 0);
      add(0.08, 0.1, 0.7, steel(), 0, 0.72, 0);
      break;
    // --- Materials ---
    case "coal":
      add(0.34, 0.26, 0.3, mat(0x1e1e22, { roughness: 0.9 }), 0, 0, 0).rotation.y = 0.4;
      add(0.2, 0.18, 0.2, 0x2c2c32, 0.14, 0.12, 0.05).rotation.y = 0.9;
      break;
    case "copper":
      add(0.36, 0.28, 0.32, 0x6f6a62, 0, 0, 0).rotation.y = 0.3;
      add(0.12, 0.12, 0.12, mat(0xd8803a, { metalness: 0.6, roughness: 0.4 }), 0.12, 0.12, 0.12);
      add(0.1, 0.1, 0.1, mat(0xe8904a, { metalness: 0.6, roughness: 0.4 }), -0.12, 0.08, 0.14);
      break;
    case "iron":
      add(0.36, 0.28, 0.32, 0x5f5a55, 0, 0, 0).rotation.y = 0.3;
      add(0.12, 0.12, 0.12, mat(0xc9ccd2, { metalness: 0.8, roughness: 0.3 }), 0.12, 0.12, 0.12);
      add(0.1, 0.1, 0.1, mat(0xb8bcc4, { metalness: 0.8, roughness: 0.3 }), -0.12, 0.08, 0.14);
      break;
    case "crystal": {
      const c = mat(0x9fd8ff, { emissive: 0x3a6aa8, emissiveIntensity: 0.8 });
      add(0.14, 0.5, 0.14, c, 0, 0.05, 0).rotation.z = 0.15;
      add(0.1, 0.34, 0.1, c, 0.14, -0.04, 0).rotation.z = -0.5;
      add(0.1, 0.3, 0.1, c, -0.13, -0.06, 0.04).rotation.z = 0.6;
      break;
    }
    case "apple":
      add(0.3, 0.28, 0.3, 0xd42a2a, 0, 0, 0);
      add(0.04, 0.1, 0.04, 0x5a3a20, 0, 0.18, 0);
      add(0.12, 0.04, 0.07, 0x4caf50, 0.07, 0.2, 0);
      break;
    case "feather":
      add(0.03, 0.6, 0.03, 0xeeeeee, 0, 0, 0).rotation.z = 0.5;
      add(0.14, 0.42, 0.03, 0x6aa8e0, -0.04, 0.06, 0).rotation.z = 0.5;
      break;
    case "shell":
      add(0.34, 0.08, 0.3, 0xf2c6b4, 0, 0, 0);
      add(0.26, 0.08, 0.22, 0xf8dccf, 0, 0.07, 0);
      add(0.14, 0.06, 0.12, 0xffeee6, 0, 0.13, 0);
      break;
    case "bone":
      add(0.5, 0.09, 0.09, 0xeee8d6, 0, 0, 0).rotation.z = 0.5;
      add(0.12, 0.14, 0.12, 0xeee8d6, 0.21, 0.13, 0);
      add(0.12, 0.14, 0.12, 0xeee8d6, -0.21, -0.13, 0);
      break;
    case "healPotion":
    case "speedPotion":
    case "strengthPotion": {
      const color = id === "healPotion" ? 0xe23a4a : id === "speedPotion" ? 0x3ab8f0 : 0xf0a030;
      add(0.3, 0.32, 0.3, mat(color, { emissive: color, emissiveIntensity: 0.35, roughness: 0.2 }), 0, -0.08, 0);
      add(0.12, 0.16, 0.12, mat(0xdff4ff, { roughness: 0.1 }), 0, 0.16, 0);
      add(0.14, 0.07, 0.14, 0x8a5a32, 0, 0.27, 0);
      break;
    }
    case "goldenApple":
      add(0.3, 0.28, 0.3, mat(0xffd84a, { metalness: 0.6, roughness: 0.3, emissive: 0x806010 }), 0, 0, 0);
      add(0.04, 0.1, 0.04, 0x5a3a20, 0, 0.18, 0);
      add(0.12, 0.04, 0.07, 0x4caf50, 0.07, 0.2, 0);
      break;
    case "mithril":
      add(0.34, 0.24, 0.28, mat(0xb8d4f0, { metalness: 0.8, roughness: 0.25, emissive: 0x203850 }), 0, 0, 0);
      add(0.12, 0.12, 0.12, mat(0xe8f4ff, { metalness: 0.9, roughness: 0.1 }), 0.1, 0.14, 0.05);
      break;
    case "meteorite":
      add(0.32, 0.28, 0.3, 0x3a3030, 0, 0, 0);
      add(0.1, 0.1, 0.1, mat(0xff7a2a, { emissive: 0xff5a10, emissiveIntensity: 0.8 }), 0.1, 0.1, 0.13);
      add(0.08, 0.08, 0.08, mat(0xff7a2a, { emissive: 0xff5a10, emissiveIntensity: 0.8 }), -0.1, -0.04, 0.14);
      break;
    case "iceGem":
      add(0.22, 0.34, 0.22, mat(0xbfefff, { emissive: 0x4ab8e0, emissiveIntensity: 0.5, roughness: 0.05 }), 0, 0, 0).rotation.y = 0.8;
      break;
    case "diamond":
      add(0.26, 0.26, 0.26, mat(0xeefcff, { emissive: 0x9fe8ff, emissiveIntensity: 0.7, roughness: 0.02, metalness: 0.2 }), 0, 0, 0).rotation.set(0.6, 0.785, 0);
      break;
    case "starShard":
      for (const [w, h] of [[0.36, 0.12], [0.12, 0.36]] as const) add(w, h, 0.1, mat(0xffe84a, { emissive: 0xffc020, emissiveIntensity: 0.9 }), 0, 0, 0);
      add(0.2, 0.2, 0.11, mat(0xfff6b0, { emissive: 0xffe060, emissiveIntensity: 1 }), 0, 0, 0).rotation.z = 0.785;
      break;
    case "fishSkewer":
      add(0.04, 0.04, 0.6, 0x8a6446, 0, 0, 0).rotation.x = 0.3;
      for (const z of [-0.15, 0.05, 0.22]) add(0.16, 0.12, 0.14, 0xd9a06a, 0, z * 0.3, z);
      break;
    case "applePie":
      add(0.42, 0.12, 0.42, 0xd9a050, 0, -0.05, 0);
      add(0.36, 0.06, 0.36, 0xc0392b, 0, 0.04, 0);
      add(0.4, 0.04, 0.06, 0xe8c070, 0, 0.08, 0);
      add(0.06, 0.04, 0.4, 0xe8c070, 0, 0.08, 0);
      break;
    case "heartyStew":
    case "fireGrill":
    case "frostSoup":
    case "appleSalad":
    case "shellChowder":
    case "troutFeast":
    case "koiCurry":
    case "sunsetSkillet":
    case "starPudding":
    case "rainbowSushi":
    {
      const SOUPS: Record<string, number> = { heartyStew: 0xb0703a, fireGrill: 0xe8542a, frostSoup: 0x9fe6ff, appleSalad: 0x8fd05a, shellChowder: 0xf3e2c0, troutFeast: 0xf5c542, koiCurry: 0xe0601c, sunsetSkillet: 0xff8a50, starPudding: 0xc8b8ff, rainbowSushi: 0xff7fd0 };
      const soup = SOUPS[id] ?? 0xb0703a;
      add(0.44, 0.18, 0.44, 0x8a6446, 0, -0.06, 0);
      add(0.36, 0.04, 0.36, mat(soup, { emissive: id === "heartyStew" ? 0 : soup, emissiveIntensity: 0.3 }), 0, 0.05, 0);
      add(0.08, 0.06, 0.08, 0x4fae4f, 0.08, 0.08, 0.05);
      break;
    }
    case "goldTrout":
    case "dragonKoi":
    case "sunsetSnapper":
    case "frostPike":
    case "rainbowFish": {
      // A fish shape: body, tail and an eye, in each rare fish's colors.
      const [body, fin] =
        id === "goldTrout" ? [0xffd84a, 0xd9a520] : id === "dragonKoi" ? [0xe8342b, 0xf4f1e8] : id === "sunsetSnapper" ? [0xff8a5a, 0xc04a8a] : id === "frostPike" ? [0xbfefff, 0x4a8ad9] : [0xff6ab0, 0x6ad0ff];
      add(0.42, 0.22, 0.14, mat(body, { emissive: body, emissiveIntensity: 0.25 }), 0, 0, 0);
      add(0.14, 0.24, 0.08, fin, -0.26, 0, 0);
      add(0.12, 0.08, 0.06, fin, 0.02, 0.14, 0);
      if (id === "rainbowFish") for (const [c, x] of [[0xffe84a, -0.08], [0x4ad96a, 0.04], [0xa06aff, 0.14]] as const) add(0.06, 0.23, 0.15, c, x, 0, 0);
      add(0.04, 0.04, 0.16, 0x1d1d1d, 0.14, 0.03, 0);
      break;
    }
    case "silk":
      add(0.3, 0.3, 0.3, 0xf2f2f8, 0, 0, 0);
      add(0.34, 0.05, 0.34, 0xd8d8e8, 0, 0.06, 0);
      add(0.34, 0.05, 0.34, 0xd8d8e8, 0, -0.08, 0);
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

export type EnemyKindModel = "goblin" | "skeleton" | "spider" | "orc" | "wraith";

export interface EnemyModel {
  root: THREE.Group;
  body: THREE.Group;
  /** Leg pivots, swung while walking (spiders scuttle all eight). */
  legs: THREE.Group[];
  /** Arm pivots; arms[0] holds the weapon. */
  arms: THREE.Group[];
}

const glowingEyes = (color: number) => mat(color, { emissive: color, emissiveIntensity: 2.2 });

export function buildEnemy(kind: EnemyKindModel): EnemyModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  const add = (w: number, h: number, d: number, color: number | THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = body) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    parent.add(m);
    return m;
  };
  /** A limb pivot at (x, y, z); parts added to it hang down from y = 0. */
  const pivot = (x: number, y: number, z: number, list: THREE.Group[]) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    body.add(g);
    list.push(g);
    return g;
  };

  if (kind === "goblin") {
    const skin = 0x6fa64a;
    for (const x of [-0.13, 0.13]) {
      const leg = pivot(x, 0.38, 0, legs);
      add(0.16, 0.38, 0.18, 0x4a3a28, 0, -0.38, 0, leg);
      add(0.2, 0.08, 0.26, 0x2e241a, 0, -0.38, 0.04, leg);
    }
    add(0.5, 0.42, 0.34, 0x7a5a32, 0, 0.36, 0); // ragged tunic
    add(0.54, 0.08, 0.36, 0x3a2a1a, 0, 0.42, 0); // belt
    add(0.56, 0.48, 0.48, skin, 0, 0.78, 0.02); // big head
    for (const s of [-1, 1]) {
      const ear = add(0.34, 0.1, 0.08, skin, s * 0.4, 1.0, 0);
      ear.rotation.z = s * 0.45;
      add(0.11, 0.08, 0.03, glowingEyes(0xff3a1e), s * 0.13, 1.0, 0.27);
    }
    add(0.18, 0.06, 0.03, 0x2a1a12, 0, 0.86, 0.27); // grin
    add(0.05, 0.06, 0.03, 0xf4eed8, 0.05, 0.82, 0.28); // fang
    add(0.12, 0.12, 0.1, 0x5a8f3a, 0, 0.92, 0.29); // nose
    const club = pivot(0.33, 0.7, 0, arms);
    add(0.13, 0.38, 0.15, skin, 0, -0.38, 0, club);
    add(0.08, 0.5, 0.08, 0x6b4a2a, 0, -0.38, 0.22, club).rotation.x = Math.PI / 2;
    add(0.18, 0.2, 0.18, 0x5a3e24, 0, -0.42, 0.5, club);
    const off = pivot(-0.33, 0.7, 0, arms);
    add(0.13, 0.38, 0.15, skin, 0, -0.38, 0, off);
    root.scale.setScalar(0.95);
  } else if (kind === "skeleton") {
    const bone = 0xe6e1cf;
    for (const x of [-0.12, 0.12]) {
      const leg = pivot(x, 0.62, 0, legs);
      add(0.09, 0.6, 0.09, bone, 0, -0.62, 0, leg);
      add(0.16, 0.06, 0.2, bone, 0, -0.62, 0.04, leg);
    }
    add(0.4, 0.1, 0.22, bone, 0, 0.6, 0); // pelvis
    add(0.08, 0.5, 0.08, bone, 0, 0.66, -0.04); // spine
    for (const y of [0.82, 0.94, 1.06]) add(0.46, 0.05, 0.28, bone, 0, y, 0); // ribs
    add(0.56, 0.08, 0.24, bone, 0, 1.14, 0); // shoulders
    add(0.42, 0.4, 0.4, bone, 0, 1.24, 0.02); // skull
    for (const s of [-1, 1]) {
      add(0.12, 0.12, 0.03, 0x14100c, s * 0.1, 1.4, 0.22);
      add(0.06, 0.06, 0.03, glowingEyes(0xff2a1a), s * 0.1, 1.43, 0.235);
    }
    add(0.28, 0.08, 0.06, 0x14100c, 0, 1.28, 0.21); // teeth gap
    const sword = pivot(0.33, 1.14, 0, arms);
    add(0.08, 0.56, 0.08, bone, 0, -0.56, 0, sword);
    add(0.05, 0.75, 0.03, 0x8a7a66, 0, -0.56, 0.4, sword).rotation.x = Math.PI / 2; // rusty blade
    add(0.22, 0.05, 0.06, 0x5a4a3a, 0, -0.58, 0.06, sword);
    const off = pivot(-0.33, 1.14, 0, arms);
    add(0.08, 0.56, 0.08, bone, 0, -0.56, 0, off);
    root.scale.setScalar(0.72);
  } else if (kind === "spider") {
    const shell = 0x2b2233;
    add(0.5, 0.32, 0.5, shell, 0, 0.3, 0.22); // head and body
    add(0.8, 0.6, 0.82, 0x3a2c44, 0, 0.32, -0.42); // abdomen
    add(0.5, 0.08, 0.5, 0xb02a2a, 0, 0.92, -0.42); // red mark
    for (const [x, y] of [[-0.12, 0.52], [0.12, 0.52], [-0.06, 0.44], [0.06, 0.44], [-0.2, 0.42], [0.2, 0.42]]) {
      add(0.07, 0.07, 0.03, glowingEyes(0xff2a1a), x, y, 0.47);
    }
    add(0.06, 0.14, 0.06, 0x1a141f, -0.08, 0.2, 0.47); // fangs
    add(0.06, 0.14, 0.06, 0x1a141f, 0.08, 0.2, 0.47);
    for (const s of [-1, 1]) {
      for (const [i, z] of [0.32, 0.12, -0.08, -0.28].entries()) {
        const leg = pivot(s * 0.24, 0.42, z, legs);
        leg.rotation.y = s * (0.35 - i * 0.25);
        const upper = add(0.62, 0.08, 0.08, 0x1f1826, s * 0.3, 0.12, 0, leg);
        upper.rotation.z = s * 0.55;
        const lower = add(0.08, 0.5, 0.08, 0x1f1826, s * 0.6, -0.42, 0, leg);
        lower.rotation.z = -s * 0.25;
      }
    }
    root.scale.setScalar(0.7);
  } else if (kind === "orc") {
    const skin = 0x4f6e36;
    const iron = mat(0x6d7177, { metalness: 0.5, roughness: 0.5 });
    for (const x of [-0.22, 0.22]) {
      const leg = pivot(x, 0.6, 0, legs);
      add(0.3, 0.6, 0.32, 0x3a2e24, 0, -0.6, 0, leg);
      add(0.34, 0.14, 0.4, 0x22201e, 0, -0.6, 0.04, leg);
    }
    add(0.95, 0.75, 0.6, skin, 0, 0.6, 0); // big chest
    add(1.0, 0.5, 0.64, iron, 0, 0.72, 0); // chest plate
    add(0.36, 0.36, 0.05, 0xb02a2a, 0, 0.86, 0.33); // war paint badge
    for (const s of [-1, 1]) add(0.4, 0.18, 0.5, iron, s * 0.6, 1.3, 0); // pauldrons
    add(0.6, 0.55, 0.55, skin, 0, 1.35, 0.06); // head
    add(0.64, 0.12, 0.6, 0x2a2622, 0, 1.78, 0.04); // brow band
    for (const s of [-1, 1]) {
      add(0.14, 0.1, 0.03, glowingEyes(0xff3a10), s * 0.14, 1.62, 0.34);
      add(0.08, 0.2, 0.08, 0xf2ecd6, s * 0.18, 1.38, 0.33); // tusks
    }
    add(0.4, 0.08, 0.04, 0x1a1410, 0, 1.46, 0.34);
    const axe = pivot(0.62, 1.22, 0, arms);
    add(0.26, 0.7, 0.28, skin, 0, -0.7, 0, axe);
    add(0.1, 1.2, 0.1, 0x5a3a22, 0, -0.75, 0.55, axe).rotation.x = Math.PI / 2;
    add(0.08, 0.6, 0.5, iron, 0, -0.95, 1.05, axe); // axe head
    const off = pivot(-0.62, 1.22, 0, arms);
    add(0.26, 0.7, 0.28, skin, 0, -0.7, 0, off);
    root.scale.setScalar(0.95);
  } else {
    // Wraith: a floating hooded cloak with nothing inside but two eyes.
    const cloak = mat(0x241d38, { transparent: true, opacity: 0.88, roughness: 0.6 });
    const dark = mat(0x120e1e, { transparent: true, opacity: 0.85 });
    add(0.7, 0.9, 0.55, cloak, 0, 0.35, 0);
    add(0.56, 0.5, 0.5, cloak, 0, 1.2, 0); // hood
    add(0.42, 0.36, 0.08, dark, 0, 1.25, 0.24); // face hole
    for (const s of [-1, 1]) add(0.1, 0.08, 0.03, glowingEyes(0x7ef0ff), s * 0.1, 1.42, 0.29);
    for (const [x, z, h] of [[-0.26, 0.18, 0.4], [0.2, 0.2, 0.3], [0, -0.2, 0.45], [0.28, -0.12, 0.35], [-0.22, -0.18, 0.3]]) {
      add(0.18, h, 0.16, cloak, x, 0.35 - h, z); // ragged hem
    }
    for (const s of [-1, 1]) {
      const arm = pivot(s * 0.4, 1.1, 0.05, arms);
      add(0.16, 0.55, 0.18, cloak, 0, -0.55, 0, arm);
      add(0.08, 0.16, 0.08, 0xd8d0e8, 0, -0.68, 0.04, arm); // bony fingers
    }
    root.scale.setScalar(0.85);
  }
  return { root, body, legs, arms };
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

// --- Hats the hero can buy and wear ---------------------------------------------

/** A hat sitting on the hero's head (the group's origin is the top of the head). */
export function buildHat(id: string): THREE.Group {
  const g = new THREE.Group();
  const add = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    g.add(m);
    return m;
  };
  const cone = (r: number, h: number, color: number, y: number, sides = 8) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat(color));
    m.position.y = y + h / 2;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  switch (id) {
    case "party":
      cone(0.22, 0.55, 0xe84a8a, 0);
      add(0.1, 0.1, 0.1, 0xffe08a, 0, 0.55, 0);
      add(0.24, 0.05, 0.24, 0x4ab0e8, 0, 0.12, 0);
      break;
    case "straw":
      add(0.95, 0.06, 0.95, 0xe6c36a, 0, 0, 0);
      add(0.6, 0.26, 0.6, 0xd9b25a, 0, 0.05, 0);
      add(0.62, 0.07, 0.62, 0xc0473a, 0, 0.08, 0);
      break;
    case "flower":
      add(0.68, 0.08, 0.66, 0x4f9a3f, 0, 0, 0);
      for (const [x, z, c] of [[-0.28, 0.28, 0xff7aa8], [0, 0.32, 0xffe08a], [0.28, 0.28, 0xb07aff], [-0.32, 0, 0xffffff], [0.32, 0, 0xff7aa8]] as const) add(0.14, 0.12, 0.14, c, x, 0.04, z);
      break;
    case "cowboy":
      add(1.0, 0.07, 0.85, 0x8a5a32, 0, 0, 0);
      add(0.56, 0.36, 0.5, 0x7a4e2a, 0, 0.06, 0);
      add(0.58, 0.07, 0.52, 0x3a2414, 0, 0.1, 0);
      for (const s of [-1, 1]) add(0.2, 0.08, 0.85, 0x8a5a32, s * 0.45, 0.07, 0);
      break;
    case "wizard":
      add(0.9, 0.06, 0.9, 0x3a3aa8, 0, 0, 0);
      cone(0.32, 0.85, 0x3a3aa8, 0.04);
      add(0.1, 0.1, 0.04, 0xffe08a, 0.1, 0.3, 0.24);
      break;
    case "pirate":
      add(0.85, 0.32, 0.5, 0x1d1d1d, 0, 0, 0);
      add(0.95, 0.12, 0.3, 0x1d1d1d, 0, 0.26, 0);
      add(0.14, 0.14, 0.03, 0xf4f4f4, 0, 0.12, 0.26);
      break;
    case "top":
      add(0.8, 0.06, 0.8, 0x1d1d1d, 0, 0, 0);
      add(0.5, 0.6, 0.5, 0x1d1d1d, 0, 0.05, 0);
      add(0.52, 0.09, 0.52, 0xc0392b, 0, 0.1, 0);
      break;
    case "crown":
      add(0.6, 0.18, 0.6, 0xf2c230, 0, 0, 0);
      for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25], [0, 0.27], [0, -0.27], [0.27, 0], [-0.27, 0]]) add(0.1, 0.16, 0.1, 0xf2c230, x, 0.18, z);
      add(0.1, 0.1, 0.04, 0xd9342b, 0, 0.06, 0.31);
      add(0.08, 0.08, 0.04, 0x3fb7d6, 0.17, 0.06, 0.31);
      add(0.08, 0.08, 0.04, 0x1fbf6a, -0.17, 0.06, 0.31);
      break;
    case "beanie":
      add(0.6, 0.3, 0.6, 0x3a7ad9, 0, 0, 0);
      add(0.62, 0.09, 0.62, 0xf4f4f4, 0, 0, 0);
      add(0.16, 0.14, 0.16, 0xf4f4f4, 0, 0.3, 0);
      break;
    case "chef":
      add(0.56, 0.22, 0.56, 0xf4f4f4, 0, 0, 0);
      add(0.7, 0.32, 0.7, 0xffffff, 0, 0.2, 0);
      break;
    case "bunny":
      add(0.56, 0.08, 0.5, 0xf4f4f4, 0, 0, 0);
      for (const s of [-1, 1]) {
        add(0.13, 0.55, 0.08, 0xf4f4f4, s * 0.16, 0.06, 0);
        add(0.07, 0.42, 0.03, 0xffa8c8, s * 0.16, 0.1, 0.045);
      }
      break;
    case "viking":
      add(0.62, 0.3, 0.6, 0x9aa3ab, 0, 0, 0);
      add(0.64, 0.07, 0.62, 0x8a5a32, 0, 0.02, 0);
      add(0.06, 0.32, 0.64, 0x8a5a32, 0, 0.02, 0);
      for (const s of [-1, 1]) {
        add(0.22, 0.1, 0.1, 0xf2eee0, s * 0.38, 0.2, 0);
        add(0.09, 0.24, 0.09, 0xf2eee0, s * 0.47, 0.26, 0);
      }
      break;
    case "knight":
      add(0.66, 0.5, 0.64, 0xb9c3c9, 0, -0.12, 0);
      add(0.5, 0.06, 0.04, 0x1d1d1d, 0, 0.08, 0.32);
      add(0.08, 0.3, 0.3, 0xd9342b, 0, 0.36, -0.05);
      break;
    case "frostCrown":
      add(0.62, 0.12, 0.6, 0xbfe6ff, 0, 0, 0);
      for (const [x, z, h] of [[0, 0.28, 0.34], [-0.2, 0.22, 0.24], [0.2, 0.22, 0.24], [-0.28, 0, 0.18], [0.28, 0, 0.18], [0, -0.28, 0.2]] as const) add(0.08, h, 0.08, 0xe8f8ff, x, 0.1, z);
      add(0.1, 0.1, 0.04, 0x4a8ad9, 0, 0.05, 0.31);
      break;
    case "lavaHelm":
      add(0.66, 0.42, 0.64, 0x3a2a26, 0, -0.08, 0);
      add(0.68, 0.06, 0.66, 0xff6a1a, 0, 0.1, 0);
      add(0.5, 0.06, 0.04, 0xffb02a, 0, 0.06, 0.33);
      for (const [x, h] of [[-0.16, 0.18], [0, 0.26], [0.16, 0.18]] as const) add(0.1, h, 0.1, 0xff6a1a, x, 0.32, 0);
      break;
    case "captainHat":
      add(1.0, 0.3, 0.56, 0x1d1d1d, 0, 0, 0);
      add(1.05, 0.06, 0.6, 0xf2c230, 0, 0.27, 0);
      add(0.16, 0.16, 0.03, 0xf2c230, 0, 0.12, 0.29);
      add(0.08, 0.34, 0.08, 0xff7aa8, 0.28, 0.3, -0.08);
      break;
    case "shadowHood":
      add(0.7, 0.46, 0.7, 0x2a2440, 0, -0.14, -0.02);
      add(0.5, 0.3, 0.5, 0x2a2440, 0, 0.26, -0.06);
      add(0.26, 0.2, 0.3, 0x2a2440, 0, 0.5, -0.12);
      for (const s of [-1, 1]) add(0.08, 0.06, 0.03, 0xa07aff, s * 0.12, -0.02, 0.35);
      break;
    case "rainbowHalo": {
      const colors = [0xff4a4a, 0xff9a2a, 0xffe04a, 0x4ad96a, 0x4a9aff, 0xa07aff];
      colors.forEach((c, i) => {
        const a = (i / colors.length) * Math.PI * 2;
        add(0.18, 0.06, 0.18, c, Math.cos(a) * 0.32, 0.38, Math.sin(a) * 0.32);
      });
      add(0.06, 0.36, 0.06, 0xffe04a, 0, 0, -0.3);
      break;
    }
    case "dragonHorns":
      add(0.6, 0.08, 0.56, 0x2f8a4a, 0, 0, 0);
      for (const s of [-1, 1]) {
        add(0.12, 0.22, 0.12, 0xf2eee0, s * 0.22, 0.06, -0.05);
        add(0.1, 0.18, 0.1, 0xe8e0c8, s * 0.27, 0.26, -0.1);
        add(0.07, 0.14, 0.07, 0xd9342b, s * 0.3, 0.42, -0.14);
      }
      add(0.12, 0.12, 0.04, 0xffd84a, 0, 0.06, 0.29);
      break;
    case "mithrilHelm":
      // A shiny pale-blue helmet with a crest on top.
      add(0.62, 0.26, 0.58, 0xb8d4f0, 0, 0.1, 0);
      add(0.64, 0.06, 0.6, 0x8ab0d8, 0, -0.02, 0);
      add(0.08, 0.16, 0.44, 0xe8f4ff, 0, 0.3, 0);
      break;
    case "starCrown":
      // A dark-blue band with golden star points.
      add(0.6, 0.12, 0.56, 0x1a1a4a, 0, 0.02, 0);
      for (const [x, z] of [[0, 0.25], [0.24, 0], [-0.24, 0], [0, -0.25], [0.17, 0.17], [-0.17, 0.17]]) add(0.09, 0.2, 0.09, 0xffe84a, x, 0.16, z);
      add(0.14, 0.14, 0.04, 0xffffff, 0, 0.04, 0.29);
      break;
    case "auroraHood":
      // A soft hood in northern-lights green and purple.
      add(0.66, 0.3, 0.62, 0x4ad9a0, 0, 0.08, -0.02);
      add(0.5, 0.12, 0.5, 0xa07aff, 0, 0.28, -0.04);
      add(0.2, 0.12, 0.2, 0xbfefff, 0, 0.38, -0.08);
      break;
    default:
      break;
  }
  return g;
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
    this.meshes = Array.from({ length: 4 }, (_, i) => {
      // Own geometry per mesh: each carries per-tree bounds for see-through trees.
      // The Painterly look has round, soft treetops instead of boxes.
      const geometry = i > 0 && settings.graphics === "painterly" ? new THREE.IcosahedronGeometry(0.62, 1) : unitBox.clone();
      geometry.setAttribute("occBoxMin", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
      geometry.setAttribute("occBoxMax", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.userData.occInstanced = true;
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
    // Whole-tree bounds, shared by its trunk and leaf boxes so they hide together.
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const p of this.shapes[index]) {
      if (!p.w) continue;
      const cx = x + p.dx + shakeX;
      const cz = z + p.dz;
      min[0] = Math.min(min[0], cx - p.w / 2);
      min[1] = Math.min(min[1], p.y);
      min[2] = Math.min(min[2], cz - p.d / 2);
      max[0] = Math.max(max[0], cx + p.w / 2);
      max[1] = Math.max(max[1], p.y + p.h);
      max[2] = Math.max(max[2], cz + p.d / 2);
    }
    for (const mesh of this.meshes) {
      const minAttr = mesh.geometry.getAttribute("occBoxMin") as THREE.InstancedBufferAttribute;
      const maxAttr = mesh.geometry.getAttribute("occBoxMax") as THREE.InstancedBufferAttribute;
      minAttr.setXYZ(index, min[0], min[1], min[2]);
      maxAttr.setXYZ(index, max[0], max[1], max[2]);
      minAttr.needsUpdate = true;
      maxAttr.needsUpdate = true;
    }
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
