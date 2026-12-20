// Wizard School models: wizards, teachers, monsters, the Gloom King, trees and castle bits.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}

export interface Robe { name: string; emoji: string; cost: number; robe: number; trim: number; hat: number }
export const ROBES: Robe[] = [
  { name: "Apprentice Blue", emoji: "🔵", cost: 0, robe: 0x3a5ad8, trim: 0xffd84a, hat: 0x2a3aa8 },
  { name: "Ruby Red", emoji: "🔴", cost: 60, robe: 0xc8303a, trim: 0xffd84a, hat: 0x8a1a2a },
  { name: "Emerald", emoji: "🟢", cost: 80, robe: 0x2a9a5a, trim: 0xe8f0ff, hat: 0x1a6a3a },
  { name: "Midnight", emoji: "🌙", cost: 120, robe: 0x2a2048, trim: 0xc8a8ff, hat: 0x1a1030 },
  { name: "Sunshine", emoji: "☀️", cost: 150, robe: 0xffb830, trim: 0xffffff, hat: 0xe88a20 },
  { name: "Star Robe", emoji: "⭐", cost: 250, robe: 0x6a3ac8, trim: 0xffe060, hat: 0x4a2a98 },
];

export interface WizardRig { root: THREE.Group; body: THREE.Group; armR: THREE.Group; armL: THREE.Group; tip: THREE.Object3D; tipGlow: THREE.Mesh; footL: THREE.Object3D; footR: THREE.Object3D }

/** A little wizard with a pointy hat. Faces +z. */
export function buildWizard(r: { robe: number; trim: number; hat: number }, opts: { beard?: number; skin?: number; tip?: number } = {}): WizardRig {
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 0, 0);
  const skin = toon(opts.skin ?? 0xffd8b8);
  put(body, inked(new THREE.ConeGeometry(0.62, 1.45, 18), toon(r.robe)), 0, 0.72, 0);
  put(body, new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.07, 6, 20), toon(r.trim)), 0, 0.06, 0, Math.PI / 2);
  put(body, new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 16), toon(r.trim)), 0, 1.0, 0);
  put(body, inked(new THREE.SphereGeometry(0.34, 18, 14), skin), 0, 1.68, 0);
  for (const s of [-1, 1]) {
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0x2a2030)), s * 0.12, 1.72, 0.3);
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(0xff9a9a)), s * 0.2, 1.6, 0.26);
  }
  put(body, new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), skin), 0, 1.64, 0.34);
  if (opts.beard !== undefined) put(body, inked(new THREE.ConeGeometry(0.3, 0.75, 12), toon(opts.beard)), 0, 1.3, 0.2, Math.PI + 0.25);
  // The pointy hat.
  put(body, inked(new THREE.CylinderGeometry(0.64, 0.64, 0.06, 22), toon(r.hat)), 0, 1.95, 0);
  const hat = put(body, inked(new THREE.ConeGeometry(0.42, 1.05, 18), toon(r.hat)), 0, 2.48, -0.04, -0.1, 0, 0.12);
  put(hat, new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.12, 18), toon(r.trim)), 0, -0.4, 0);
  put(body, new THREE.Mesh(new THREE.OctahedronGeometry(0.12), glow(r.trim)), 0.02, 2.25, 0.32);
  // Arms. The right one holds the wand.
  const arm = (side: number) => {
    const g = put(body, new THREE.Group(), side * 0.42, 1.35, 0);
    put(g, inked(new THREE.CapsuleGeometry(0.13, 0.36, 4, 8), toon(r.robe)), 0, -0.25, 0);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skin), 0, -0.52, 0);
    g.rotation.z = side * 0.25;
    return g;
  };
  const armR = arm(-1), armL = arm(1);
  // The magic wand: a long wooden stick with a gold handle and a glowing star tip.
  put(armR, inked(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 8), toon(0x6a4020)), 0, -1.0, 0);
  put(armR, new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8), toon(0xffc830)), 0, -0.6, 0);
  put(armR, new THREE.Mesh(new THREE.OctahedronGeometry(0.13), glow(0xfff4c0)), 0, -1.6, 0);
  const tipGlow = put(armR, new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), glow(opts.tip ?? 0xfff0a0, 0.7)), 0, -1.6, 0);
  const tip = put(armR, new THREE.Object3D(), 0, -1.7, 0);
  armR.rotation.x = -0.5;
  const foot = (side: number) => put(body, inked(new THREE.SphereGeometry(0.15, 10, 8), toon(0x5a3a2a)), side * 0.2, 0.08, 0.2);
  return { root, body, armR, armL, tip, tipGlow, footL: foot(1), footR: foot(-1) };
}

export function buildDummy(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), toon(0x8a5a30)), 0, 1.2, 0);
  put(g, inked(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 8), toon(0x8a5a30)), 0, 1.7, 0, 0, 0, Math.PI / 2);
  put(g, inked(new THREE.CapsuleGeometry(0.45, 0.6, 4, 12), toon(0xe8c870)), 0, 1.5, 0);
  put(g, inked(new THREE.SphereGeometry(0.36, 12, 10), toon(0xe8c870)), 0, 2.45, 0);
  put(g, new THREE.Mesh(new THREE.CircleGeometry(0.35, 20), toon(0xffffff)), 0, 1.55, 0.46);
  put(g, new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), toon(0xe83a3a)), 0, 1.55, 0.47);
  put(g, new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), toon(0xffffff)), 0, 1.55, 0.48);
  return g;
}

export function buildSlime(color: number): THREE.Group {
  const g = new THREE.Group();
  const b = put(g, inked(new THREE.SphereGeometry(0.9, 18, 14), toon(color, { transparent: true, opacity: 0.88 })), 0, 0.75, 0);
  b.scale.set(1, 0.8, 1);
  b.name = "blob";
  for (const s of [-1, 1]) {
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), toon(0xffffff)), s * 0.3, 0.95, 0.72);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), toon(0x1a1a2a)), s * 0.3, 0.95, 0.85);
  }
  put(g, new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12, Math.PI), toon(0x1a1a2a)), 0, 0.72, 0.84, 0, 0, Math.PI);
  return g;
}

export function buildBat(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.SphereGeometry(0.5, 14, 10), toon(0x4a3a6a)), 0, 0, 0);
  for (const s of [-1, 1]) {
    put(g, inked(new THREE.ConeGeometry(0.15, 0.4, 6), toon(0x4a3a6a)), s * 0.25, 0.5, 0, 0, 0, -s * 0.3);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffe040)), s * 0.18, 0.1, 0.42);
    const w = put(g, new THREE.Group(), s * 0.4, 0.05, 0);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(s * 1.3, 0.35);
    shape.lineTo(s * 1.1, -0.1);
    shape.lineTo(s * 0.75, 0.05);
    shape.lineTo(s * 0.5, -0.2);
    shape.lineTo(0, -0.15);
    const wing = put(w, new THREE.Mesh(new THREE.ShapeGeometry(shape), toon(0x6a4a8a, { side: THREE.DoubleSide })), 0, 0, 0, Math.PI / 2);
    wing.name = "wing";
    w.name = s < 0 ? "wingR" : "wingL";
  }
  return g;
}

export function buildGhost(): THREE.Group {
  const g = new THREE.Group();
  const mat = toon(0xe8e0ff, { transparent: true, opacity: 0.78, emissive: 0x5a4a9a, emissiveIntensity: 0.4 });
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat), 0, 1.4, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 1.2, 18, 1, true), mat), 0, 0.8, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    put(g, new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 8), mat), Math.cos(a) * 0.82, 0.0, Math.sin(a) * 0.82, Math.PI);
  }
  for (const s of [-1, 1]) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glow(0x6a2aff)), s * 0.3, 1.55, 0.78);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glow(0x2a1a4a)), 0, 1.15, 0.85).scale.set(1, 1.3, 0.5);
  return g;
}

export interface BossRig { root: THREE.Group; body: THREE.Group; handL: THREE.Group; handR: THREE.Group }

/** The Gloom King: a giant floating shadow with a crown and big glowing eyes. */
export function buildGloomKing(): BossRig {
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 0, 0);
  const dark = toon(0x2a1a4a, { emissive: 0x1a0a3a, emissiveIntensity: 0.5 });
  put(body, inked(new THREE.SphereGeometry(4, 28, 20), dark, 1.03), 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    put(body, inked(new THREE.ConeGeometry(0.9, 3.5, 8), dark, 1.05), Math.cos(a) * 2.8, -3.6, Math.sin(a) * 2.8, Math.PI + Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
  }
  for (const s of [-1, 1]) {
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), glow(0xff3aff)), s * 1.4, 0.8, 3.4).scale.set(1, 0.7, 0.5);
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), glow(0xffffff)), s * 1.4, 0.8, 3.75).scale.set(1, 0.7, 0.4);
  }
  put(body, new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.25, 8, 20, Math.PI), glow(0xff3aff)), 0, -1.0, 3.6, 0, 0, Math.PI);
  // Crown.
  const gold = toon(0xffc830, { emissive: 0x8a5a00, emissiveIntensity: 0.4 });
  put(body, inked(new THREE.CylinderGeometry(2.2, 2.4, 1, 16, 1, true), gold), 0, 3.6, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    put(body, inked(new THREE.ConeGeometry(0.45, 1.4, 6), gold), Math.cos(a) * 2.2, 4.6, Math.sin(a) * 2.2);
    put(body, new THREE.Mesh(new THREE.OctahedronGeometry(0.3), glow(i % 2 ? 0x3affc8 : 0xff3a6a)), Math.cos(a) * 2.35, 3.6, Math.sin(a) * 2.35);
  }
  const hand = (s: number) => {
    const h = put(root, new THREE.Group(), s * 7, -1, 2);
    put(h, inked(new THREE.SphereGeometry(1.5, 16, 12), dark), 0, 0, 0);
    for (let k = 0; k < 4; k++) put(h, inked(new THREE.ConeGeometry(0.35, 1.4, 6), dark), (k - 1.5) * 0.6, -1.4, 0.3, Math.PI);
    put(h, new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), glow(0xff3aff)), 0, 0.2, 1.3);
    return h;
  };
  return { root, body, handL: hand(1), handR: hand(-1) };
}

export function buildPixie(): THREE.Group {
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glow(0xffffd0)), 0, 0, 0);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), glow(0xa8ff8a, 0.35)), 0, 0, 0);
  for (const s of [-1, 1]) {
    const w = put(g, new THREE.Mesh(new THREE.CircleGeometry(0.4, 12), glow(0xd8f8ff, 0.7)), s * 0.35, 0.15, 0, 0, s * 0.5);
    w.scale.set(1, 0.6, 1);
    w.material.side = THREE.DoubleSide;
  }
  return g;
}

export function buildPotion(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.SphereGeometry(0.4, 14, 10), toon(0xff3a6a, { emissive: 0xc8203a, emissiveIntensity: 0.5 })), 0, 0.4, 0);
  put(g, inked(new THREE.CylinderGeometry(0.12, 0.15, 0.3, 10), toon(0xe8f0ff)), 0, 0.85, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 10), toon(0x8a5a30)), 0, 1.02, 0);
  return g;
}

export function buildCoin(): THREE.Mesh {
  const m = inked(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 18), toon(0xffd030, { emissive: 0x8a6000, emissiveIntensity: 0.5 }), 1.12);
  m.rotation.x = Math.PI / 2;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), toon(0xfff4a0));
  star.position.y = 0.08;
  m.add(star);
  return m;
}

/** A tree. kind: pine (meadow), round (garden), gloom (dark forest). */
export function buildTree(kind: "pine" | "round" | "gloom", s = 1): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.3 * s, 0.45 * s, 2.4 * s, 8), toon(kind === "gloom" ? 0x3a2a3a : 0x7a5030)), 0, 1.2 * s, 0);
  if (kind === "pine") {
    for (let i = 0; i < 3; i++) put(g, inked(new THREE.ConeGeometry((2.2 - i * 0.5) * s, 2.4 * s, 10), toon(0x3a8a4a)), 0, (2.6 + i * 1.3) * s, 0);
  } else if (kind === "round") {
    put(g, inked(new THREE.SphereGeometry(2 * s, 14, 10), toon(0x5ab84a)), 0, 3.6 * s, 0);
    for (let i = 0; i < 4; i++) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.25 * s, 8, 6), toon([0xff6a8a, 0xffe04a, 0xffffff, 0xff9a4a][i])), Math.cos(i * 1.7) * 1.8 * s, (3.4 + (i % 2) * 0.8) * s, Math.sin(i * 1.7) * 1.8 * s);
  } else {
    for (let i = 0; i < 3; i++) put(g, inked(new THREE.SphereGeometry((1.6 - i * 0.3) * s, 10, 8), toon(i % 2 ? 0x5a3a8a : 0x3a2a6a)), Math.sin(i * 2) * 0.6 * s, (3 + i * 1.1) * s, Math.cos(i * 2) * 0.6 * s);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 8, 6), glow(0x8affd8)), 1.1 * s, 3.2 * s, 0.8 * s);
  }
  return g;
}

/** A round castle tower with a pointy roof. */
export function buildTower(r: number, h: number, roof: number, stone = 0xc8c0b8): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(r, r * 1.08, h, 18), toon(stone), 1.02), 0, h / 2, 0);
  put(g, inked(new THREE.CylinderGeometry(r * 1.2, r * 1.2, 1, 18), toon(stone), 1.03), 0, h + 0.5, 0);
  put(g, inked(new THREE.ConeGeometry(r * 1.35, r * 2.4, 18), toon(roof), 1.03), 0, h + 1 + r * 1.2, 0);
  put(g, new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.2), glow(0xffe060)), 0, h + 1.2 + r * 2.4, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    put(g, new THREE.Mesh(new THREE.BoxGeometry(r * 0.35, r * 0.55, 0.2), glow(0xffd880)), Math.sin(a) * r * 1.01, h * 0.7, Math.cos(a) * r * 1.01, 0, a);
  }
  return g;
}

export function buildFlower(color: number): THREE.Group {
  const g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5), toon(0x3a9a3a)), 0, 0.3, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), toon(color)), Math.cos(a) * 0.16, 0.65, Math.sin(a) * 0.16);
  }
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), toon(0xffe040)), 0, 0.68, 0);
  return g;
}
