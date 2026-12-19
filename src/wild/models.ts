// Wren the hero, and the monsters of Wildwind. All round shapes with dark outlines.

import * as THREE from "three";
import { inked, toon } from "./world";

export interface HeroRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  sword: THREE.Group;
  bow: THREE.Group;
  glider: THREE.Group;
  tufts: THREE.Mesh[];
}

/** Wren: a young adventurer with messy hair, a red tunic and a backpack with a bedroll. */
export interface HeroLook {
  tunic: number;
  trim: number;
  pads?: number;
  blade: number;
  length: number;
  bow?: number;
  stick?: boolean;
}

export function buildHero(look: HeroLook = { tunic: 0xc4583a, trim: 0x9c4430, blade: 0xc8a070, length: 0.8 }): HeroRig {
  const skin = toon(0xe8b48c), hair = toon(0x5a3a26), tunic = toon(look.tunic), tunicD = toon(look.trim);
  const pants = toon(0x4e5a6e), boot = toon(0x5a3e2c), belt = toon(0xd8b46a), pack = toon(0x8a6440), roll = toon(0xd9cdb0);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1.06) => {
    const mesh = inked(geo, m, s);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };
  // Legs hang from the hips so they can swing.
  const leg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.78, 0);
    part(g, new THREE.CylinderGeometry(0.11, 0.1, 0.62, 8), pants, 0, -0.31, 0);
    part(g, new THREE.BoxGeometry(0.22, 0.2, 0.32), boot, 0, -0.68, 0.04);
    body.add(g);
    return g;
  };
  const legL = leg(-0.14);
  const legR = leg(0.14);
  part(body, new THREE.CylinderGeometry(0.27, 0.32, 0.62, 12), tunic, 0, 1.08, 0);
  part(body, new THREE.CylinderGeometry(0.33, 0.4, 0.26, 12, 1, true), tunicD, 0, 0.72, 0);
  part(body, new THREE.CylinderGeometry(0.335, 0.335, 0.08, 12), belt, 0, 0.84, 0, 0, 0, 0, 1.03);
  const arm = (x: number, side: number) => {
    const g = new THREE.Group();
    g.position.set(x, 1.34, 0);
    part(g, new THREE.CylinderGeometry(0.075, 0.065, 0.56, 8), tunic, 0, -0.28, 0, 0, 0, side * 0.12);
    part(g, new THREE.SphereGeometry(0.075, 8, 6), skin, side * 0.04, -0.6, 0);
    body.add(g);
    return g;
  };
  const armL = arm(-0.36, -1);
  const armR = arm(0.36, 1);
  // Turn round the body after lifting the arm, so the sword sweeps sideways.
  armR.rotation.order = "YXZ";
  armL.rotation.order = "YXZ";
  // Backpack with a bedroll, and two straps.
  part(body, new THREE.BoxGeometry(0.42, 0.46, 0.22), pack, 0, 1.12, -0.28);
  part(body, new THREE.CylinderGeometry(0.1, 0.1, 0.56, 10), roll, 0, 1.42, -0.3, 0, 0, Math.PI / 2);
  part(body, new THREE.BoxGeometry(0.06, 0.6, 0.04), boot, -0.17, 1.1, 0.27, -0.15);
  part(body, new THREE.BoxGeometry(0.06, 0.6, 0.04), boot, 0.17, 1.1, 0.27, -0.15);
  // Head with ears, eyes and messy hair.
  const head = new THREE.Group();
  head.position.y = 1.62;
  body.add(head);
  part(head, new THREE.SphereGeometry(0.26, 16, 12), skin, 0, 0, 0);
  part(head, new THREE.SphereGeometry(0.075, 8, 6), skin, -0.26, 0, 0.02);
  part(head, new THREE.SphereGeometry(0.075, 8, 6), skin, 0.26, 0, 0.02);
  for (const ex of [-0.09, 0.09]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1d1d1d }));
    eye.position.set(ex, 0.03, 0.24);
    eye.scale.set(1, 1.4, 0.5);
    head.add(eye);
  }
  part(head, new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hair, 0, 0.03, -0.03, 0.25);
  const tufts: THREE.Mesh[] = [];
  for (const [x, y, z, rx, rz] of [[0, 0.27, -0.12, 0.5, 0], [-0.14, 0.22, -0.18, 0.9, 0.5], [0.15, 0.22, -0.18, 0.9, -0.5], [0.06, 0.06, -0.27, 1.7, 0.1], [-0.1, 0.02, -0.25, 1.9, 0.3], [0.2, 0.3, 0.02, 0.2, -0.9], [-0.04, 0.27, 0.14, -0.6, 0.2]]) {
    tufts.push(part(head, new THREE.ConeGeometry(0.09, 0.26, 6), hair, x, y, z, rx, 0, rz, 1.08));
  }
  // Sword in the right hand.
  const sword = new THREE.Group();
  sword.position.set(0.04, -0.62, 0.05);
  if (look.stick) {
    // A plain tree branch, with a little twig and a leaf.
    part(sword, new THREE.CylinderGeometry(0.035, 0.05, 1.05, 6), toon(0x8a6440), 0, 0, 0.38, Math.PI / 2, 0, 0.1, 1.12);
    part(sword, new THREE.CylinderGeometry(0.015, 0.02, 0.25, 5), toon(0x7a5a3e), 0.06, 0, 0.55, Math.PI / 2, 0, -0.9, 1.15);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), toon(0x5f9a52));
    leaf.scale.set(1, 0.3, 1.6);
    leaf.position.set(0.14, 0, 0.62);
    sword.add(leaf);
  } else {
    part(sword, new THREE.BoxGeometry(0.06, 0.08, 0.36), toon(0x6a4a2e), 0, 0, 0.0);
    part(sword, new THREE.BoxGeometry(0.3, 0.06, 0.06), toon(0xd8b46a), 0, 0, 0.16);
    part(sword, new THREE.BoxGeometry(0.08, 0.03, look.length), toon(look.blade), 0, 0, 0.18 + look.length / 2, 0, 0, 0, 1.08);
  }
  // The glow you see while charging a spin attack.
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0, depthWrite: false }));
  glow.position.z = 0.18 + look.length * 0.75;
  glow.name = "chargeGlow";
  sword.add(glow);
  armR.add(sword);
  // Armor shoulder pads.
  if (look.pads !== undefined) {
    for (const sx of [-0.36, 0.36]) part(body, new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(look.pads), sx, 1.36, 0, 0, 0, 0, 1.08);
    part(body, new THREE.CylinderGeometry(0.29, 0.29, 0.1, 12), toon(look.pads), 0, 1.3, 0, 0, 0, 0, 1.04);
  }
  // Bow, held in the left hand (only shown with the bow out).
  const bow = new THREE.Group();
  bow.position.set(-0.04, -0.62, 0.05);
  const arc = inked(new THREE.TorusGeometry(0.45, 0.035, 6, 16, Math.PI), toon(look.bow ?? 0x8a6440), 1.15);
  arc.rotation.set(0, Math.PI / 2, Math.PI / 2);
  bow.add(arc);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0xf4f0e8 }));
  string.rotation.x = Math.PI / 2;
  bow.add(string);
  bow.visible = false;
  armL.add(bow);
  // The Wind Carrier: a teal cloth wing held overhead (Wanda gives it to you).
  const glider = new THREE.Group();
  const wing = inked(new THREE.SphereGeometry(1.2, 20, 8, 0, Math.PI * 2, 0, 0.55), toon(0x3aa8a0, { side: THREE.DoubleSide }), 1.02);
  wing.scale.set(1.25, 0.6, 0.7);
  wing.position.y = 1.6;
  glider.add(wing);
  for (const sx of [-0.5, 0.5]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 4), toon(0xd9cdb0));
    rope.position.set(sx * 1.4, 1.2, 0);
    rope.rotation.z = -sx * 0.9;
    glider.add(rope);
  }
  glider.position.y = 1.35;
  glider.visible = false;
  body.add(glider);
  return { root, body, head, legL, legR, armL, armR, sword, bow, glider, tufts };
}

export type MonsterKind = "thornling" | "rockmite" | "gloomwisp" | "ironhorn";

export interface MonsterRig {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Object3D[];
  weapon?: THREE.Object3D;
}

/** The monsters of Wildwind (all brand new). */
export function buildMonster(kind: MonsterKind): MonsterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legs: THREE.Object3D[] = [];
  const eyes = (parent: THREE.Object3D, y: number, z: number, color: number, gap = 0.16, size = 0.08) => {
    for (const ex of [-gap, gap]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), new THREE.MeshBasicMaterial({ color }));
      e.position.set(ex, y, z);
      parent.add(e);
    }
  };
  let weapon: THREE.Object3D | undefined;
  if (kind === "thornling") {
    // A walking bramble bush with thorns on its back and a knobbly club.
    const bush = inked(new THREE.IcosahedronGeometry(0.6, 1), toon(0x4f8a3a));
    bush.position.y = 0.95;
    body.add(bush);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const thorn = inked(new THREE.ConeGeometry(0.08, 0.4, 5), toon(0xc8b070), 1.1);
      thorn.position.set(Math.cos(a) * 0.5, 1.05 + Math.sin(k * 2.1) * 0.25, Math.sin(a) * 0.5 - 0.1);
      thorn.lookAt(thorn.position.clone().multiplyScalar(2).setY(thorn.position.y * 2));
      thorn.rotateX(Math.PI / 2);
      body.add(thorn);
    }
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), toon(0xe8d8a0));
    face.scale.set(1, 0.8, 0.5);
    face.position.set(0, 0.95, 0.45);
    body.add(face);
    eyes(body, 1.0, 0.6, 0x1a1a1a, 0.11, 0.06);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0x5a2a1a }));
    mouth.position.set(0, 0.85, 0.6);
    body.add(mouth);
    for (const lx of [-0.22, 0.22]) {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.45, 0);
      const l = inked(new THREE.CylinderGeometry(0.08, 0.06, 0.45, 6), toon(0x6a4a2e));
      l.position.y = -0.22;
      leg.add(l);
      body.add(leg);
      legs.push(leg);
    }
    weapon = new THREE.Group();
    const club = inked(new THREE.CylinderGeometry(0.12, 0.06, 0.9, 6), toon(0x7a5a3e));
    club.position.y = 0.35;
    weapon.add(club);
    weapon.position.set(0.6, 0.9, 0.1);
    weapon.rotation.x = 0.6;
    body.add(weapon);
  } else if (kind === "rockmite") {
    // A stone shell on six little legs, with one glowing orange eye.
    const shell = inked(new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x8a8478));
    shell.scale.set(1, 0.8, 1.2);
    shell.position.y = 0.4;
    body.add(shell);
    for (let k = 0; k < 5; k++) {
      const plate = inked(new THREE.DodecahedronGeometry(0.2, 0), toon(0x6a665c), 1.08);
      plate.position.set((k - 2) * 0.25, 0.95 - Math.abs(k - 2) * 0.08, -0.1 + (k % 2) * 0.2);
      body.add(plate);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
    eye.position.set(0, 0.6, 0.82);
    body.add(eye);
    for (let k = 0; k < 6; k++) {
      const side = k < 3 ? -1 : 1;
      const leg = new THREE.Group();
      leg.position.set(side * 0.6, 0.35, ((k % 3) - 1) * 0.45);
      const l = inked(new THREE.CylinderGeometry(0.05, 0.04, 0.5, 5), toon(0x4a463e));
      l.position.set(side * 0.15, -0.15, 0);
      l.rotation.z = side * 0.9;
      leg.add(l);
      body.add(leg);
      legs.push(leg);
    }
  } else if (kind === "gloomwisp") {
    // A floating purple flame with a long tail. Only comes out at night.
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), new THREE.MeshBasicMaterial({ color: 0xa06aff, transparent: true, opacity: 0.9 }));
    orb.position.y = 1.6;
    body.add(orb);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf0e0ff }));
    core.position.y = 1.6;
    body.add(core);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 10), new THREE.MeshBasicMaterial({ color: 0x7a4ae0, transparent: true, opacity: 0.7 }));
    tail.rotation.x = Math.PI;
    tail.position.y = 0.9;
    body.add(tail);
    eyes(body, 1.65, 0.38, 0x2a0a4a, 0.13, 0.07);
  } else {
    // Ironhorn: a big armored beetle-bull. A tough guardian.
    const torso = inked(new THREE.SphereGeometry(1.1, 16, 12), toon(0x4a5a6a));
    torso.scale.set(1, 0.85, 1.3);
    torso.position.y = 1.4;
    body.add(torso);
    const plate = inked(new THREE.SphereGeometry(1.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), toon(0x7a8a9a), 1.03);
    plate.scale.set(1, 0.7, 1.3);
    plate.position.y = 1.5;
    body.add(plate);
    const headM = inked(new THREE.SphereGeometry(0.55, 12, 10), toon(0x3a4a5a));
    headM.position.set(0, 1.3, 1.35);
    body.add(headM);
    for (const hx of [-0.35, 0.35]) {
      const horn = inked(new THREE.ConeGeometry(0.14, 0.9, 8), toon(0xe8dcc0), 1.08);
      horn.position.set(hx, 1.7, 1.55);
      horn.rotation.set(0.9, 0, hx > 0 ? -0.4 : 0.4);
      body.add(horn);
    }
    eyes(body, 1.4, 1.83, 0xffd040, 0.2, 0.08);
    for (let k = 0; k < 4; k++) {
      const leg = new THREE.Group();
      leg.position.set(k % 2 ? 0.7 : -0.7, 0.9, k < 2 ? 0.7 : -0.7);
      const l = inked(new THREE.CylinderGeometry(0.2, 0.16, 0.9, 8), toon(0x3a4a5a));
      l.position.y = -0.45;
      leg.add(l);
      body.add(leg);
      legs.push(leg);
    }
  }
  return { root, body, legs, weapon };
}

/** A floating ring to fly through (ring trials). */
export function buildRing(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.22, 8, 28), new THREE.MeshBasicMaterial({ color: 0x6ff0e0 }));
  return m;
}

/** The Spirit Orb you win from a trial. */
export function buildOrb(): THREE.Mesh {
  return new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: 0x9ff8ff }));
}

/** Gloomhorn, the Storm Beast: the final boss. A huge storm-cloud bull with lightning horns. */
export interface BossLook { hide: number; puff: number; horn: number; crest: number }
const STORM_LOOK: BossLook = { hide: 0x3a3a5a, puff: 0x6a6a8a, horn: 0xf4e6a0, crest: 0x9ff8ff };

export function buildBoss(look: BossLook = STORM_LOOK): MonsterRig & { eyes: THREE.Mesh[]; crest: THREE.Mesh[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hide = toon(look.hide), cloud = toon(look.puff), horn = toon(look.horn, { emissive: 0x3a3a20 });
  const torso = inked(new THREE.SphereGeometry(1.6, 18, 14), hide);
  torso.scale.set(1.1, 0.9, 1.4);
  torso.position.y = 2.6;
  body.add(torso);
  // Puffs of storm cloud on its back.
  for (let i = 0; i < 9; i++) {
    const puff = inked(new THREE.SphereGeometry(0.6 + (i % 3) * 0.2, 10, 8), cloud, 1.04);
    puff.position.set(Math.sin(i * 2.1) * 1.0, 3.7 + (i % 2) * 0.3, -1.4 + i * 0.35);
    body.add(puff);
  }
  const head = inked(new THREE.SphereGeometry(0.9, 14, 12), hide);
  head.scale.set(1, 0.9, 1.1);
  head.position.set(0, 2.9, 2.2);
  body.add(head);
  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.38, 0.38]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe040 }));
    eye.position.set(ex, 3.05, 3.0);
    body.add(eye);
    eyes.push(eye);
    const h = inked(new THREE.ConeGeometry(0.2, 1.4, 8), horn, 1.08);
    h.position.set(ex * 1.6, 3.6, 2.3);
    h.rotation.set(0.6, 0, ex > 0 ? -0.7 : 0.7);
    body.add(h);
  }
  // A crest of lightning spikes along its back.
  const crest: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 4), new THREE.MeshBasicMaterial({ color: look.crest }));
    c.position.set(0, 4.3, -1.2 + i * 0.6);
    body.add(c);
    crest.push(c);
  }
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz] of [[-0.9, 1.1], [0.9, 1.1], [-0.9, -1.1], [0.9, -1.1]]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 1.8, lz);
    const l = inked(new THREE.CylinderGeometry(0.35, 0.3, 1.8, 10), hide);
    l.position.y = -0.9;
    leg.add(l);
    const hoof = inked(new THREE.CylinderGeometry(0.38, 0.42, 0.3, 10), toon(0x1a1a2a));
    hoof.position.y = -1.75;
    leg.add(hoof);
    body.add(leg);
    legs.push(leg);
  }
  return { root, body, legs, eyes, crest };
}
