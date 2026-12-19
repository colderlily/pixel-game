// Your avatar on Dreamy Isle: a person you design yourself.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

export interface AvatarLook { skin: number; hair: number; style: number; shirt: number; pants: number; hat: number }

export const SKIN_TONES = [0xffdcc0, 0xf0bf96, 0xd09a6a, 0xa8704a, 0x7a4a2e];
export const HAIR_COLORS = [0x5a3a26, 0x2a2224, 0xe8c060, 0xc85a2a, 0xf4f0e8, 0x6a8ae8, 0xff8ac0];
export const HAIR_STYLES = ["Short & messy", "Long", "Ponytail", "Buns", "Curly"];
export const SHIRT_COLORS = [0xff6a6a, 0x4a9ae8, 0x5ac04a, 0xffc040, 0xc86ae8, 0xff8ac0, 0xffffff, 0x3a3a4a];
export const PANTS_COLORS = [0x4a5a7a, 0x8a6a4a, 0x3a3a3a, 0xe8e0d0, 0x6a8a4a];
export const HATS = ["No hat", "Cap", "Sun hat", "Flower crown", "Beanie"];
export const DEFAULT_LOOK: AvatarLook = { skin: 1, hair: 0, style: 0, shirt: 1, pants: 0, hat: 0 };

export interface AvatarRig {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
}

function put<T extends THREE.Object3D>(p: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  p.add(o);
  return o;
}

export function buildAvatar(look: AvatarLook): AvatarRig {
  const skin = toon(SKIN_TONES[look.skin] ?? SKIN_TONES[0]);
  const hair = toon(HAIR_COLORS[look.hair] ?? HAIR_COLORS[0]);
  const shirt = toon(SHIRT_COLORS[look.shirt] ?? SHIRT_COLORS[0]);
  const pants = toon(PANTS_COLORS[look.pants] ?? PANTS_COLORS[0]);
  const shoe = toon(0x5a3a2a);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const leg = (x: number) => {
    const g = new THREE.Group();
    put(body, g, x, 0.62, 0);
    put(g, inked(new THREE.CapsuleGeometry(0.09, 0.32, 4, 8), pants), 0, -0.28, 0);
    put(g, inked(new THREE.SphereGeometry(0.11, 10, 8), shoe), 0, -0.56, 0.05).scale.set(1, 0.65, 1.4);
    return g;
  };
  const legL = leg(-0.12), legR = leg(0.12);
  put(body, inked(new THREE.CapsuleGeometry(0.24, 0.32, 6, 14), shirt), 0, 0.92, 0).scale.set(1, 1, 0.85);
  const arm = (x: number) => {
    const g = new THREE.Group();
    put(body, g, x, 1.12, 0);
    put(g, inked(new THREE.CapsuleGeometry(0.065, 0.3, 4, 8), shirt), 0, -0.2, 0);
    put(g, inked(new THREE.SphereGeometry(0.075, 8, 6), skin), 0, -0.42, 0);
    return g;
  };
  const armL = arm(-0.32), armR = arm(0.32);
  // A big friendly head.
  const head = new THREE.Group();
  put(body, head, 0, 1.52, 0);
  put(head, inked(new THREE.SphereGeometry(0.33, 20, 16), skin), 0, 0, 0);
  for (const sx of [-1, 1]) {
    const eye = put(head, new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), glow(0x1d1d24)), sx * 0.12, 0.02, 0.29);
    eye.scale.set(0.85, 1.2, 0.5);
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), glow(0xffffff)), sx * 0.12 + 0.02, 0.05, 0.32);
    const blush = put(head, new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), glow(0xff9a8a, 0.6)), sx * 0.2, -0.08, 0.27, 0, sx * 0.55, 0);
    blush.renderOrder = 2;
    put(head, inked(new THREE.SphereGeometry(0.06, 8, 6), skin), sx * 0.33, 0, 0);
  }
  put(head, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 4, 10, Math.PI), glow(0x6a2a1a)), 0, -0.1, 0.31, 0, 0, Math.PI);
  // Hair.
  put(head, inked(new THREE.SphereGeometry(0.35, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair), 0, 0.03, -0.02, -0.25);
  if (look.style === 0) for (let k = 0; k < 6; k++) put(head, inked(new THREE.ConeGeometry(0.08, 0.22, 6), hair, 1.08), -0.2 + k * 0.08, 0.28, 0.12 - (k % 2) * 0.12, -0.4 - (k % 2) * 0.4, 0, (k - 2.5) * -0.25);
  if (look.style === 1) put(head, inked(new THREE.CapsuleGeometry(0.28, 0.4, 4, 12), hair), 0, -0.25, -0.15).scale.set(1.1, 1, 0.6);
  if (look.style === 2) {
    put(head, inked(new THREE.SphereGeometry(0.12, 10, 8), hair), 0, 0.15, -0.34);
    put(head, inked(new THREE.CapsuleGeometry(0.08, 0.3, 4, 8), hair), 0, -0.1, -0.42, 0.3);
  }
  if (look.style === 3) for (const sx of [-1, 1]) put(head, inked(new THREE.SphereGeometry(0.13, 10, 8), hair), sx * 0.24, 0.26, -0.1);
  if (look.style === 4) for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    put(head, inked(new THREE.SphereGeometry(0.1, 8, 6), hair), Math.cos(a) * 0.3, 0.16 + Math.sin(k * 1.7) * 0.06, Math.sin(a) * 0.3 - 0.04);
  }
  // Hats.
  if (look.hat === 1) {
    put(head, inked(new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xff4a4a)), 0, 0.1, 0);
    put(head, inked(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14, 1, false, 0, Math.PI), toon(0xff4a4a)), 0, 0.12, 0.25, 0, -Math.PI / 2, 0);
  }
  if (look.hat === 2) {
    put(head, inked(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 20), toon(0xf0d890)), 0, 0.2, 0);
    put(head, inked(new THREE.CylinderGeometry(0.28, 0.33, 0.26, 16), toon(0xf0d890)), 0, 0.33, 0);
    put(head, new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.07, 16), toon(0xff6a8a)), 0, 0.25, 0);
  }
  if (look.hat === 3) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon([0xff8ac0, 0xffe060, 0xffffff, 0xc8a0ff][k % 4])), Math.cos(a) * 0.3, 0.22, Math.sin(a) * 0.3);
  }
  if (look.hat === 4) {
    put(head, inked(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), toon(0x4a7ae8)), 0, 0.06, 0);
    put(head, inked(new THREE.SphereGeometry(0.09, 8, 6), toon(0xffffff)), 0, 0.44, 0);
  }
  return { root, body, legL, legR, armL, armR };
}
