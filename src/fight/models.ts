// Knockout Heroes models: six chunky cartoon fighters and their projectiles.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}

export type FighterId = "blaze" | "frosty" | "volt" | "rocky" | "nyx" | "gearz";
export type SpecialKind = "fireball" | "ice" | "dash" | "slam" | "shuriken" | "reach";
export interface FighterDef {
  id: FighterId; name: string; emoji: string; what: string; special: string; superName: string; kind: SpecialKind;
  speed: number; power: number; hp: number; jump: number; size: number;
  colors: Array<{ skin: number; shirt: number; pants: number; glove: number; extra: number }>;
  fx: number;
}

export const FIGHTERS: FighterDef[] = [
  { id: "blaze", name: "Blaze", emoji: "🔥", what: "A hot-headed hero with fire fists", special: "Fireball", superName: "MEGA INFERNO", kind: "fireball", speed: 1, power: 1, hp: 100, jump: 1, size: 1, fx: 0xff6a20,
    colors: [{ skin: 0xffd0a8, shirt: 0xe8402a, pants: 0x3a2a2a, glove: 0xffc830, extra: 0xff8a20 }, { skin: 0xc8946a, shirt: 0xffc830, pants: 0x8a1a1a, glove: 0xe8402a, extra: 0xffe040 }] },
  { id: "frosty", name: "Frosty", emoji: "❄️", what: "Cool and calm, freezes enemies solid", special: "Ice Shard (freezes!)", superName: "BLIZZARD BLAST", kind: "ice", speed: 1, power: 0.9, hp: 100, jump: 1, size: 1, fx: 0x8ae8ff,
    colors: [{ skin: 0xe8f4ff, shirt: 0x4aa8e8, pants: 0x2a4a8a, glove: 0xffffff, extra: 0xbff0ff }, { skin: 0xe8f4ff, shirt: 0xffffff, pants: 0x6a8ab8, glove: 0x4aa8e8, extra: 0x8ad8ff }] },
  { id: "volt", name: "Volt", emoji: "⚡", what: "Super fast! Zaps across the screen", special: "Lightning Dash", superName: "THUNDER STORM", kind: "dash", speed: 1.3, power: 0.85, hp: 90, jump: 1.15, size: 0.95, fx: 0xfff040,
    colors: [{ skin: 0xffd8b0, shirt: 0xffd830, pants: 0x2a2a5a, glove: 0x3a3a8a, extra: 0xfff060 }, { skin: 0x8a5a3a, shirt: 0x3a3a8a, pants: 0x1a1a3a, glove: 0xffd830, extra: 0x8affff }] },
  { id: "rocky", name: "Rocky", emoji: "🪨", what: "Big, slow and SUPER strong", special: "Ground Pound", superName: "EARTHQUAKE", kind: "slam", speed: 0.75, power: 1.35, hp: 125, jump: 0.85, size: 1.25, fx: 0xc8a070,
    colors: [{ skin: 0x9a9aa8, shirt: 0x6a5a4a, pants: 0x4a3a2a, glove: 0x5a5a68, extra: 0x6ae86a }, { skin: 0xc8a070, shirt: 0x3a6a3a, pants: 0x2a3a2a, glove: 0x8a6a4a, extra: 0xffc830 }] },
  { id: "nyx", name: "Nyx", emoji: "🌙", what: "A sneaky shadow ninja", special: "Triple Shuriken", superName: "SHADOW STORM", kind: "shuriken", speed: 1.15, power: 0.9, hp: 95, jump: 1.2, size: 0.95, fx: 0xb06aff,
    colors: [{ skin: 0xffd8b8, shirt: 0x2a2048, pants: 0x1a1430, glove: 0x6a3ac8, extra: 0xb06aff }, { skin: 0xffd8b8, shirt: 0xe8e8f0, pants: 0x8a8a9a, glove: 0xe83a5a, extra: 0xff6a8a }] },
  { id: "gearz", name: "Gearz", emoji: "🤖", what: "A robot with a stretchy rocket fist", special: "Rocket Fist", superName: "MEGA LASER", kind: "reach", speed: 0.95, power: 1.05, hp: 105, jump: 0.95, size: 1.05, fx: 0x3affff,
    colors: [{ skin: 0xb8c0cc, shirt: 0x3a8ae8, pants: 0x4a5060, glove: 0xff6a3a, extra: 0x3affff }, { skin: 0xffc830, shirt: 0xe8443a, pants: 0x3a3a3a, glove: 0x3a3a3a, extra: 0xff3a3a }] },
];

export interface FighterRig {
  root: THREE.Group; body: THREE.Group; torso: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; fistR: THREE.Object3D; forearmR: THREE.Group; ice: THREE.Mesh;
}

/** A cartoon fighter. Faces +z. About 2.4 tall. */
export function buildFighter(def: FighterDef, alt = 0): FighterRig {
  const c = def.colors[alt] ?? def.colors[0];
  const skin = toon(c.skin), shirt = toon(c.shirt), pants = toon(c.pants), glove = toon(c.glove), extra = toon(c.extra);
  const robot = def.id === "gearz", rock = def.id === "rocky";
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 1.05, 0);
  const torso = put(body, new THREE.Group(), 0, 0, 0);
  const bw = rock ? 1.3 : 1;
  put(torso, inked(new THREE.CapsuleGeometry(0.42 * bw, 0.55, 4, 12), robot ? toon(c.shirt) : shirt), 0, 0.5, 0).scale.set(1, 1, 0.8);
  put(torso, new THREE.Mesh(new THREE.CylinderGeometry(0.44 * bw, 0.44 * bw, 0.14, 14), pants), 0, 0.12, 0).scale.set(1, 1, 0.82);
  // Chest emblems.
  if (def.id === "blaze") put(torso, new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.35, 6), glow(c.extra)), 0, 0.6, 0.36);
  if (def.id === "volt") put(torso, new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glow(c.extra)), 0, 0.6, 0.36).scale.set(0.6, 1.4, 0.4);
  if (def.id === "frosty") put(torso, inked(new THREE.TorusGeometry(0.34, 0.1, 6, 14), extra), 0, 0.92, 0, Math.PI / 2);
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
  if (def.id === "blaze") for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI - Math.PI / 2;
    put(head, new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.55, 6), glow(k % 2 ? 0xffc830 : 0xff6a20)), Math.sin(a) * 0.25, 0.4, -0.1 + Math.cos(a) * 0.05, -0.4, 0, -Math.sin(a) * 0.5);
  }
  if (def.id === "volt") for (let k = 0; k < 5; k++) put(head, inked(new THREE.ConeGeometry(0.12, 0.6, 5), toon(c.extra)), (k - 2) * 0.15, 0.38, -0.15, -0.9, 0, (k - 2) * 0.25);
  if (def.id === "frosty") for (let k = 0; k < 5; k++) put(head, new THREE.Mesh(new THREE.OctahedronGeometry(0.12), glow(c.extra)), (k - 2) * 0.16, 0.42 + (k === 2 ? 0.1 : 0), 0).scale.set(0.6, 1.6, 0.6);
  if (rock) {
    put(head, inked(new THREE.DodecahedronGeometry(0.2, 0), toon(0x6a6a78)), 0.25, 0.32, -0.1);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.1), toon(c.extra)), 0, 0.2, 0.37);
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
    put(fore, inked(new THREE.SphereGeometry(0.22 * bw, 12, 10), glove), 0, -0.12, 0);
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
  const ice = new THREE.Mesh(new THREE.BoxGeometry(1.4 * bw, 2.6, 1.2), new THREE.MeshLambertMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.5, emissive: 0x3a8aaa }));
  ice.position.y = 1.25;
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
