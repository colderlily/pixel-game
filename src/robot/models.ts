// Robot Arena models: robots built from parts, plus the arena bits.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}

export type BodyId = "light" | "medium" | "heavy";
export type MoveId = "wheels" | "treads" | "hover" | "legs";
export type WeaponId = "blaster" | "rockets" | "saw" | "hammer" | "flamer";
export type TopId = "none" | "antenna" | "horns" | "crown" | "propeller";
export interface RobotBuild { body: BodyId; move: MoveId; weapon: WeaponId; top: TopId; color: number }

export const BODIES: Record<BodyId, { name: string; emoji: string; hp: number; speed: number; size: [number, number, number]; cost: number; what: string }> = {
  light: { name: "Zippy Frame", emoji: "🪶", hp: 80, speed: 1.15, size: [1.7, 1.0, 1.8], cost: 40, what: "Small and fast, but not much health" },
  medium: { name: "Classic Frame", emoji: "🤖", hp: 120, speed: 1, size: [2.1, 1.3, 2.2], cost: 0, what: "Good at everything" },
  heavy: { name: "Tank Frame", emoji: "🛡️", hp: 170, speed: 0.82, size: [2.7, 1.6, 2.7], cost: 80, what: "Big and tough, but slow" },
};
export const MOVES: Record<MoveId, { name: string; emoji: string; hp: number; speed: number; cost: number; what: string; lift: number }> = {
  wheels: { name: "Wheels", emoji: "🛞", hp: 0, speed: 1, cost: 0, what: "Nice and speedy", lift: 0.65 },
  treads: { name: "Tank Treads", emoji: "🚜", hp: 40, speed: 0.78, cost: 50, what: "+40 health, but slower", lift: 0.7 },
  hover: { name: "Hover Jets", emoji: "🛸", hp: -10, speed: 1.18, cost: 70, what: "Super fast and floats over lava!", lift: 1.0 },
  legs: { name: "Robot Legs", emoji: "🦿", hp: 15, speed: 0.92, cost: 60, what: "+15 health and HUGE jumps", lift: 1.4 },
};
export const WEAPONS: Record<WeaponId, { name: string; emoji: string; cost: number; what: string }> = {
  blaster: { name: "Laser Blaster", emoji: "🔫", cost: 0, what: "Shoots fast lasers from far away" },
  rockets: { name: "Rocket Pod", emoji: "🚀", cost: 60, what: "Slow rockets with a BIG boom" },
  saw: { name: "Buzz Saw", emoji: "🪚", cost: 50, what: "Get close and grind them up!" },
  hammer: { name: "Mega Hammer", emoji: "🔨", cost: 70, what: "Smash! Knocks robots flying" },
  flamer: { name: "Flamethrower", emoji: "🔥", cost: 90, what: "Sprays fire at robots close by" },
};
export const TOPS: Record<TopId, { name: string; emoji: string; cost: number }> = {
  none: { name: "Nothing", emoji: "⬜", cost: 0 },
  antenna: { name: "Antenna", emoji: "📡", cost: 0 },
  horns: { name: "Horns", emoji: "😈", cost: 20 },
  crown: { name: "Crown", emoji: "👑", cost: 60 },
  propeller: { name: "Propeller", emoji: "🚁", cost: 40 },
};
export const COLORS = [
  { name: "Robot Red", main: 0xe8443a, accent: 0xffd84a },
  { name: "Sky Blue", main: 0x3a8ae8, accent: 0xffffff },
  { name: "Lime", main: 0x7ad83a, accent: 0x2a3a4a },
  { name: "Sunny", main: 0xffc830, accent: 0x3a3a4a },
  { name: "Grape", main: 0x9a4ae8, accent: 0x6affd8 },
  { name: "Steel", main: 0x9aa4b0, accent: 0xff6a3a },
  { name: "Bubblegum", main: 0xff7ab8, accent: 0xffffff },
  { name: "Midnight", main: 0x2a2f4a, accent: 0x3affe8 },
];

export interface RobotRig {
  root: THREE.Group; move: THREE.Group; upper: THREE.Group; weapon: THREE.Group; swing: THREE.Group; muzzle: THREE.Object3D;
  wheels: THREE.Object3D[]; legs: THREE.Group[]; saw?: THREE.Object3D; prop?: THREE.Object3D; height: number; radius: number;
}

/** A robot made from the parts in the build. Faces +z. */
export function buildRobot(b: RobotBuild): RobotRig {
  const col = COLORS[b.color] ?? COLORS[0];
  const main = toon(col.main), accent = toon(col.accent), metal = toon(0x5a606a), dark = toon(0x2a2f3a);
  const [w, h, d] = BODIES[b.body].size;
  const lift = MOVES[b.move].lift;
  const root = new THREE.Group();
  const move = put(root, new THREE.Group(), 0, 0, 0);
  const wheels: THREE.Object3D[] = [];
  const legs: THREE.Group[] = [];
  if (b.move === "wheels") {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const wh = put(move, new THREE.Group(), x * (w / 2 + 0.15), 0.55, z * d * 0.32);
      put(wh, inked(new THREE.CylinderGeometry(0.55, 0.55, 0.45, 16), dark), 0, 0, 0, 0, 0, Math.PI / 2);
      put(wh, new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), accent), 0, 0, 0, 0, 0, Math.PI / 2);
      put(wh, new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.9), metal), 0, 0, 0);
      wheels.push(wh);
    }
  } else if (b.move === "treads") {
    for (const x of [-1, 1]) {
      put(move, inked(new THREE.CapsuleGeometry(0.5, d * 0.9, 4, 12), dark), x * (w / 2 + 0.25), 0.55, 0, Math.PI / 2).scale.set(0.9, 1, 1);
      for (let k = 0; k < 4; k++) {
        const r = put(move, new THREE.Group(), x * (w / 2 + 0.25), 0.55, (k - 1.5) * d * 0.28);
        put(r, new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 10), metal), 0, 0, 0, 0, 0, Math.PI / 2);
        put(r, new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.5), accent), 0, 0, 0);
        wheels.push(r);
      }
    }
  } else if (b.move === "hover") {
    put(move, inked(new THREE.CylinderGeometry(w * 0.6, w * 0.7, 0.35, 20), metal), 0, 0.75, 0);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      put(move, new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.3, 10), glow(0x6affff)), Math.cos(a) * w * 0.45, 0.52, Math.sin(a) * w * 0.45);
    }
    put(move, new THREE.Mesh(new THREE.CircleGeometry(w * 0.7, 20), glow(0x6affff, 0.35)), 0, 0.08, 0, -Math.PI / 2);
  } else {
    for (const x of [-1, 1]) {
      const leg = put(move, new THREE.Group(), x * w * 0.3, 1.4, 0);
      put(leg, inked(new THREE.BoxGeometry(0.4, 0.8, 0.4), metal), 0, -0.4, 0);
      put(leg, inked(new THREE.SphereGeometry(0.25, 10, 8), accent), 0, -0.85, 0);
      put(leg, inked(new THREE.BoxGeometry(0.35, 0.6, 0.35), metal), 0, -1.15, 0);
      put(leg, inked(new THREE.BoxGeometry(0.6, 0.2, 0.85), dark), 0, -1.35, 0.12);
      legs.push(leg);
    }
  }

  // The upper body turns to aim.
  const upper = put(root, new THREE.Group(), 0, lift, 0);
  if (b.body === "light") put(upper, inked(new THREE.CapsuleGeometry(w * 0.45, d * 0.35, 4, 14), main), 0, h * 0.55, 0, Math.PI / 2).scale.set(1, 1, h / w + 0.15);
  else put(upper, inked(new THREE.BoxGeometry(w, h, d), main), 0, h / 2 + 0.1, 0);
  put(upper, new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 0.15, d * 1.02), accent), 0, h * 0.25, 0);
  if (b.body === "heavy") for (const x of [-1, 1]) put(upper, inked(new THREE.BoxGeometry(0.3, h * 0.8, d * 0.8), accent), x * (w / 2 + 0.1), h * 0.55, 0);
  // A cute face.
  const face = put(upper, new THREE.Group(), 0, h * 0.62, d / 2 + 0.02);
  put(face, new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.42, 0.06), dark), 0, 0, 0);
  for (const x of [-1, 1]) put(face, new THREE.Mesh(new THREE.CircleGeometry(h * 0.11, 14), glow(0x6affff)), x * w * 0.16, 0.02, 0.04);
  put(face, new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, 0.05, 0.02), glow(0x6affff)), 0, -h * 0.12, 0.04);
  // Topper.
  let prop: THREE.Object3D | undefined;
  const topY = h + 0.15;
  if (b.top === "antenna") {
    put(upper, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6), metal), -w * 0.25, topY + 0.4, -d * 0.2);
    put(upper, new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glow(0xff4a4a)), -w * 0.25, topY + 0.85, -d * 0.2);
  } else if (b.top === "horns") {
    for (const x of [-1, 1]) put(upper, inked(new THREE.ConeGeometry(0.2, 0.8, 8), toon(0xf4ecd8)), x * w * 0.32, topY + 0.3, d * 0.1, 0, 0, -x * 0.4);
  } else if (b.top === "crown") {
    const gold = toon(0xffc830, { emissive: 0x8a5a00, emissiveIntensity: 0.4 });
    put(upper, inked(new THREE.CylinderGeometry(0.5, 0.55, 0.35, 12, 1, true), gold), 0, topY + 0.15, 0);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      put(upper, new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 5), gold), Math.cos(a) * 0.5, topY + 0.45, Math.sin(a) * 0.5);
    }
  } else if (b.top === "propeller") {
    put(upper, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), metal), 0, topY + 0.25, 0);
    prop = put(upper, new THREE.Group(), 0, topY + 0.52, 0);
    for (const a of [0, Math.PI / 2]) put(prop, new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.22), accent), 0, 0, 0, 0, a);
  }

  // The weapon, on the right shoulder (or in front for melee).
  const weapon = put(upper, new THREE.Group(), 0, h * 0.6, 0);
  const swing = put(weapon, new THREE.Group(), 0, 0, 0);
  const muzzle = new THREE.Object3D();
  let saw: THREE.Object3D | undefined;
  if (b.weapon === "blaster") {
    const g = put(swing, new THREE.Group(), w / 2 + 0.35, h * 0.2, 0.2);
    put(g, inked(new THREE.BoxGeometry(0.5, 0.5, 1), metal), 0, 0, 0);
    put(g, inked(new THREE.CylinderGeometry(0.14, 0.18, 1.3, 10), dark), 0, 0, 1, Math.PI / 2);
    put(g, new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 12), glow(0x6affff)), 0, 0, 1.4);
    put(g, muzzle, 0, 0, 1.7);
  } else if (b.weapon === "rockets") {
    const g = put(swing, new THREE.Group(), 0, h * 0.55, -0.1);
    put(g, inked(new THREE.BoxGeometry(1.4, 0.8, 1.2), metal), 0, 0, 0);
    for (const x of [-0.35, 0.35]) for (const y of [-0.18, 0.18]) {
      put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), dark), x, y, 0.61, Math.PI / 2);
      put(g, new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 8), toon(0xff4a3a)), x, y, 0.62, Math.PI / 2);
    }
    put(g, muzzle, 0, 0, 0.9);
  } else if (b.weapon === "saw") {
    put(swing, inked(new THREE.BoxGeometry(0.3, 0.3, 1.1), metal), 0, -h * 0.15, d / 2 + 0.4);
    const s = put(swing, new THREE.Group(), 0, -h * 0.15, d / 2 + 1.1);
    put(s, inked(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 20), toon(0xd8dce4)), 0, 0, 0, 0, 0, Math.PI / 2);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      put(s, new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), toon(0xd8dce4)), 0, Math.sin(a) * 0.95, Math.cos(a) * 0.95, a);
    }
    put(s, new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), accent), 0, 0, 0, 0, 0, Math.PI / 2);
    saw = s;
    put(swing, muzzle, 0, -h * 0.15, d / 2 + 1.1);
  } else if (b.weapon === "hammer") {
    swing.position.set(0, h * 0.45, 0);
    put(swing, inked(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), toon(0x8a5a30)), 0, 0.3, 1.0, Math.PI / 2 - 0.5);
    put(swing, inked(new THREE.BoxGeometry(1.2, 0.8, 0.8), metal), 0, 0.85, 1.95);
    put(swing, new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.2, 0.85), accent), 0, 0.85, 1.95);
    put(swing, muzzle, 0, 0.5, 2.2);
  } else {
    const g = put(swing, new THREE.Group(), w / 2 + 0.3, 0, 0.2);
    put(g, inked(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), toon(0xe84a3a)), 0, 0.2, -0.5);
    put(g, inked(new THREE.CylinderGeometry(0.12, 0.25, 1.2, 10), metal), 0, 0, 0.6, Math.PI / 2);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(0xffa030)), 0, 0, 1.25);
    put(g, muzzle, 0, 0, 1.35);
  }
  const height = lift + h + 0.3;
  return { root, move, upper, weapon, swing, muzzle, wheels, legs, saw, prop, height, radius: Math.max(w, d) * 0.6 + 0.3 };
}

export function buildRepairKit(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.BoxGeometry(1.2, 0.9, 0.9), toon(0xffffff)), 0, 0, 0);
  put(g, new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.95), glow(0xff3a4a)), 0, 0, 0);
  put(g, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.95), glow(0xff3a4a)), 0, 0, 0);
  return g;
}
