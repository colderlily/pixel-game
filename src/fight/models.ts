// Knockout Heroes models: six chunky cartoon fighters and their projectiles.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}

export type FighterId = "max" | "ace" | "rosie" | "brick" | "nyx" | "gearz";
export type SpecialKind = "throw" | "lasso" | "dash" | "slam" | "shuriken" | "reach";
export interface FighterDef {
  id: FighterId; name: string; emoji: string; what: string; special: string; superName: string; kind: SpecialKind;
  speed: number; power: number; hp: number; jump: number; size: number;
  colors: Array<{ skin: number; shirt: number; pants: number; glove: number; extra: number }>;
  fx: number;
}

export const FIGHTERS: FighterDef[] = [
  { id: "max", name: "Max", emoji: "🥊", what: "A champion boxer with super fast fists", special: "Rushing Punch", superName: "MEGA PUNCH RUSH", kind: "dash", speed: 1.1, power: 1, hp: 100, jump: 1, size: 1, fx: 0xff5a3a,
    colors: [{ skin: 0xffd0a8, shirt: 0xe8402a, pants: 0x2a2a5a, glove: 0xe8302a, extra: 0xffffff }, { skin: 0x8a5a3a, shirt: 0x3a6ae8, pants: 0x1a1a3a, glove: 0x3a6ae8, extra: 0xffd830 }] },
  { id: "ace", name: "Ace", emoji: "⚾", what: "A baseball star with a rocket arm", special: "Fastball", superName: "SUPER FASTBALL", kind: "throw", speed: 1, power: 0.95, hp: 100, jump: 1.05, size: 1, fx: 0xffffff,
    colors: [{ skin: 0xffd8b0, shirt: 0xffffff, pants: 0x3a5ad8, glove: 0x8a5a30, extra: 0x2a4ac8 }, { skin: 0xc8946a, shirt: 0xe8e8e8, pants: 0xc8302a, glove: 0x8a5a30, extra: 0xc8302a }] },
  { id: "rosie", name: "Rosie", emoji: "🤠", what: "A cowgirl who ties enemies up", special: "Lasso (ties them up!)", superName: "MEGA LASSO", kind: "lasso", speed: 1.05, power: 0.9, hp: 100, jump: 1.05, size: 0.97, fx: 0xc8902a,
    colors: [{ skin: 0xffd8b8, shirt: 0xe86a8a, pants: 0x3a5a9a, glove: 0x8a5a30, extra: 0xa86a3a }, { skin: 0xa86a4a, shirt: 0x6ac88a, pants: 0x5a4a3a, glove: 0x5a3a2a, extra: 0xffffff }] },
  { id: "brick", name: "Brick", emoji: "💪", what: "A huge wrestler, slow but SUPER strong", special: "Body Slam", superName: "MEGA BODY SLAM", kind: "slam", speed: 0.75, power: 1.35, hp: 125, jump: 0.85, size: 1.25, fx: 0xffc830,
    colors: [{ skin: 0xf0c098, shirt: 0x8a3ac8, pants: 0x8a3ac8, glove: 0xffc830, extra: 0xffc830 }, { skin: 0x8a5a3a, shirt: 0x2a8a5a, pants: 0x2a8a5a, glove: 0xe8e8e8, extra: 0xe8443a }] },
  { id: "nyx", name: "Nyx", emoji: "🥷", what: "A sneaky, speedy ninja", special: "Triple Shuriken", superName: "NINJA STORM", kind: "shuriken", speed: 1.15, power: 0.9, hp: 95, jump: 1.2, size: 0.95, fx: 0xb06aff,
    colors: [{ skin: 0xffd8b8, shirt: 0x2a2048, pants: 0x1a1430, glove: 0x6a3ac8, extra: 0xb06aff }, { skin: 0xffd8b8, shirt: 0xe8e8f0, pants: 0x8a8a9a, glove: 0xe83a5a, extra: 0xff6a8a }] },
  { id: "gearz", name: "Gearz", emoji: "🤖", what: "A robot with a stretchy rocket fist", special: "Rocket Fist", superName: "MEGA LASER", kind: "reach", speed: 0.95, power: 1.05, hp: 105, jump: 0.95, size: 1.05, fx: 0x3affff,
    colors: [{ skin: 0xb8c0cc, shirt: 0x3a8ae8, pants: 0x4a5060, glove: 0xff6a3a, extra: 0x3affff }, { skin: 0xffc830, shirt: 0xe8443a, pants: 0x3a3a3a, glove: 0x3a3a3a, extra: 0xff3a3a }] },
];

export interface FighterRig {
  root: THREE.Group; body: THREE.Group; torso: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; fistR: THREE.Object3D; forearmR: THREE.Group; ice: THREE.Group;
}

/** A cartoon fighter. Faces +z. About 2.4 tall. */
export function buildFighter(def: FighterDef, alt = 0): FighterRig {
  const c = def.colors[alt] ?? def.colors[0];
  const skin = toon(c.skin), shirt = toon(c.shirt), pants = toon(c.pants), glove = toon(c.glove), extra = toon(c.extra);
  const robot = def.id === "gearz", rock = def.id === "brick";
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 1.05, 0);
  const torso = put(body, new THREE.Group(), 0, 0, 0);
  const bw = rock ? 1.3 : 1;
  put(torso, inked(new THREE.CapsuleGeometry(0.42 * bw, 0.55, 4, 12), robot ? toon(c.shirt) : shirt), 0, 0.5, 0).scale.set(1, 1, 0.8);
  put(torso, new THREE.Mesh(new THREE.CylinderGeometry(0.44 * bw, 0.44 * bw, 0.14, 14), pants), 0, 0.12, 0).scale.set(1, 1, 0.82);
  // Outfit details.
  if (def.id === "ace") put(torso, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.02), extra), 0, 0.55, 0.36);
  if (def.id === "brick") put(torso, inked(new THREE.CylinderGeometry(0.5 * bw, 0.5 * bw, 0.22, 16), extra), 0, 0.22, 0).scale.set(1, 1, 0.82);
  if (def.id === "rosie") for (const x of [-1, 1]) put(torso, new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.05), extra), x * 0.22, 0.6, 0.34);
  if (robot) {
    put(torso, new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), glow(c.extra)), 0, 0.6, 0.37);
    for (const x of [-0.18, 0.18]) put(torso, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), toon(0x2a2f3a)), x, 0.3, 0.36);
  }
  if (def.id === "nyx") put(torso, new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.72), extra), 0, 0.25, 0);

  // Head.
  const head = put(torso, new THREE.Group(), 0, 1.25, 0);
  if (robot) {
    put(head, inked(new THREE.BoxGeometry(0.75, 0.62, 0.65), skin), 0, 0, 0);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.05), glow(c.extra)), 0, 0.05, 0.34);
    put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), toon(0x5a606a)), 0.2, 0.5, 0);
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow(c.extra)), 0.2, 0.72, 0);
  } else {
    put(head, inked(new THREE.SphereGeometry(0.42 * (rock ? 0.95 : 1), 18, 14), skin), 0, 0, 0);
    for (const x of [-1, 1]) {
      put(head, new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), toon(0xffffff)), x * 0.15, 0.05, 0.37);
      put(head, new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(0x1a1a2a)), x * 0.15, 0.05, 0.43);
      put(head, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), toon(0x2a2020)), x * 0.15, 0.17, 0.39, 0, 0, -x * 0.25);
    }
    put(head, new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI), toon(0x6a2a2a)), 0, -0.14, 0.38, 0, 0, Math.PI);
  }
  // Hair and hats.
  if (def.id === "max") {
    put(head, new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.06, 6, 18), extra), 0, 0.18, 0, Math.PI / 2 - 0.15);
    for (let k = 0; k < 5; k++) put(head, inked(new THREE.SphereGeometry(0.14, 8, 6), toon(0x4a2a1a)), (k - 2) * 0.13, 0.36, -0.1);
  }
  if (def.id === "ace") {
    put(head, inked(new THREE.SphereGeometry(0.44, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), extra), 0, 0.05, 0);
    put(head, inked(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16, 1, false, 0, Math.PI), extra), 0, 0.08, 0.32, 0, -Math.PI / 2, 0).scale.set(1, 1, 1.4);
  }
  if (def.id === "rosie") {
    put(head, inked(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 20), extra), 0, 0.3, 0);
    put(head, inked(new THREE.CylinderGeometry(0.3, 0.36, 0.42, 16), extra), 0, 0.52, 0);
    put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 16), toon(0xe83a5a)), 0, 0.37, 0);
    for (const x of [-1, 1]) put(head, inked(new THREE.CapsuleGeometry(0.08, 0.35, 3, 6), toon(0xd8a040)), x * 0.36, -0.2, -0.1, 0.2);
  }
  if (rock) {
    // Brick's wrestling mask.
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.405 * 0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), toon(c.shirt)), 0, 0, 0);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), extra), 0, 0.25, 0.32, -0.5);
  }
  if (def.id === "nyx") {
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.43, 16, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), toon(c.shirt)), 0, 0, 0);
    put(head, new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 18), extra), 0, 0.15, 0, Math.PI / 2);
    for (const x of [-1, 1]) put(head, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.05), extra), x * 0.1, 0.0, -0.45, 0.6, 0, x * 0.3);
  }

  // Arms: pivot at the shoulder, hanging down.
  const arm = (side: number) => {
    const g = put(torso, new THREE.Group(), side * 0.55 * bw, 0.85, 0);
    put(g, inked(new THREE.CapsuleGeometry(0.13 * bw, 0.35, 4, 8), robot ? skin : skin), 0, -0.22, 0);
    const fore = put(g, new THREE.Group(), 0, -0.45, 0);
    put(fore, inked(new THREE.SphereGeometry((def.id === "max" ? 0.3 : 0.22) * bw, 12, 10), glove), 0, -0.12, 0);
    return { g, fore };
  };
  const L = arm(1), Rr = arm(-1);
  const fistR = put(Rr.fore, new THREE.Object3D(), 0, -0.2, 0);
  // Legs: pivot at the hip.
  const leg = (side: number) => {
    const g = put(body, new THREE.Group(), side * 0.22 * bw, 0.05, 0);
    put(g, inked(new THREE.CapsuleGeometry(0.15 * bw, 0.5, 4, 8), pants), 0, -0.4, 0);
    put(g, inked(new THREE.BoxGeometry(0.28 * bw, 0.18, 0.42), robot ? toon(0x3a3a3a) : toon(0x3a2a2a)), 0, -0.88, 0.07);
    return g;
  };
  const legL = leg(1), legR = leg(-1);
  // Rope loops for when Rosie's lasso ties you up.
  const ice = new THREE.Group();
  for (const y of [0.9, 1.4, 1.9]) put(ice, new THREE.Mesh(new THREE.TorusGeometry(0.62 * bw, 0.07, 6, 20), toon(0xc8902a)), 0, y, 0, Math.PI / 2);
  ice.visible = false;
  root.add(ice);
  root.scale.setScalar(def.size);
  return { root, body, torso, head, armL: L.g, armR: Rr.g, legL, legR, fistR, forearmR: Rr.fore, ice };
}

export function buildShuriken(color: number): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) put(g, new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 4), toon(0xd8dce4)), Math.cos((k * Math.PI) / 2) * 0.22, Math.sin((k * Math.PI) / 2) * 0.22, 0, 0, 0, (k * Math.PI) / 2 - Math.PI / 2);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), glow(color)), 0, 0, 0, Math.PI / 2);
  return g;
}
