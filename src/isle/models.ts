// Everything you can build on Dreamy Isle. All smooth round cartoon shapes with outlines.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { glow, inked, toon } from "../sprout/look";

export type Category = "nature" | "homes" | "decor" | "farm" | "animals" | "water";

export interface ItemDef {
  name: string;
  emoji: string;
  cat: Category;
  /** How big it is on the ground, for bumping into it. */
  r: number;
  /** Lives and moves around. */
  wander?: "land" | "water";
  /** Must be put on water. */
  water?: boolean;
  /** Glows at night. */
  light?: boolean;
  build(): THREE.Group;
}

function put<T extends THREE.Object3D>(p: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  p.add(o);
  return o;
}
const ink = (geo: THREE.BufferGeometry, c: number, s = 1.06) => inked(geo, toon(c), s);
const plain = (geo: THREE.BufferGeometry, c: number) => new THREE.Mesh(geo, toon(c));
const sph = (r: number, w = 12, h = 10) => new THREE.SphereGeometry(r, w, h);
const cyl = (rt: number, rb: number, h: number, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cone = (r: number, h: number, s = 10) => new THREE.ConeGeometry(r, h, s);
const ico = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);

/** Bake a model's still parts into a few meshes (one per material) so big islands stay fast.
 *  Parts named "anim" (and lights) stay separate so they can move. */
export function bake(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keep: THREE.Object3D[] = [];
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const walk = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (c.name === "anim" || c.name === "glow" || c.name === "leg" || c.name === "tail" || c instanceof THREE.Sprite) {
        keep.push(c);
        continue;
      }
      if (c instanceof THREE.Mesh && !Array.isArray(c.material)) {
        let geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const k of Object.keys(geo.attributes)) if (k !== "position" && k !== "normal") geo.deleteAttribute(k);
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld));
        if (!groups.has(c.material)) groups.set(c.material, []);
        groups.get(c.material)!.push(geo);
      }
      walk(c);
    }
  };
  walk(g);
  const out = new THREE.Group();
  for (const [mat, geos] of groups) {
    const merged = mergeGeometries(geos)!;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = mat !== undefined && !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    m.receiveShadow = true;
    out.add(m);
  }
  for (const k of keep) {
    // Keep moving parts where they were.
    const wm = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld);
    k.removeFromParent();
    wm.decompose(k.position, k.quaternion, k.scale);
    out.add(k);
  }
  out.userData = g.userData;
  return out;
}

// --- Nature -------------------------------------------------------------------------------

function tree(leaf: number, trunk = 0x8a5a3a, scale = 1): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(0.22, 0.34, 2.2, 8), trunk), 0, 1.1, 0);
  for (const [x, y, z, r] of [[0, 2.9, 0, 1.25], [0.8, 2.5, 0.3, 0.85], [-0.75, 2.6, -0.3, 0.9], [0.1, 3.6, -0.15, 0.8], [-0.2, 2.6, 0.75, 0.75]]) put(g, ink(ico(r), leaf), x, y, z);
  g.scale.setScalar(scale);
  return g;
}

function pine(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(0.18, 0.26, 1.4, 8), 0x7a5034), 0, 0.7, 0);
  for (let k = 0; k < 3; k++) put(g, ink(cone(1.3 - k * 0.3, 1.5, 10), [0x3a8048, 0x469050, 0x52a05a][k]), 0, 1.6 + k * 0.9, 0);
  return g;
}

function palm(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 6; k++) put(g, ink(cyl(0.2 - k * 0.012, 0.22 - k * 0.012, 0.6, 8), k % 2 ? 0xb88a5a : 0xa87a4a), k * 0.06, 0.3 + k * 0.58, 0, 0, 0, -0.06);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const leaf = put(g, ink(sph(0.5, 10, 6), 0x5ab848, 1.05), 0.36 + Math.cos(a) * 0.9, 3.5, Math.sin(a) * 0.9, 0, -a, -0.45);
    leaf.scale.set(2.0, 0.15, 0.55);
  }
  for (const [x, z] of [[0.2, 0.2], [0.5, -0.15], [0.25, -0.3]]) put(g, ink(sph(0.15), 0x7a5a2a), x, 3.3, z);
  return g;
}

function bush(c: number, flower?: number): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z, r] of [[0, 0, 0.6], [0.5, 0.2, 0.45], [-0.45, 0.15, 0.5], [0.1, -0.4, 0.42]]) put(g, ink(ico(r), c), x, r * 0.8, z);
  if (flower !== undefined) for (let k = 0; k < 6; k++) put(g, plain(sph(0.1, 6, 4), flower), Math.sin(k * 2.1) * 0.55, 0.7 + (k % 2) * 0.25, Math.cos(k * 2.1) * 0.45);
  return g;
}

function flowers(colors: number[]): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, d = 0.25 + (k % 3) * 0.3;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.35 + (k % 2) * 0.15;
    put(g, plain(cyl(0.02, 0.02, h, 4), 0x4a9a3a), x, h / 2, z);
    const c = colors[k % colors.length];
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      put(g, plain(sph(0.06, 6, 4), c), x + Math.cos(pa) * 0.07, h, z + Math.sin(pa) * 0.07).scale.set(1, 0.5, 1);
    }
    put(g, plain(sph(0.045, 6, 4), 0xffe060), x, h + 0.02, z);
  }
  return g;
}

function sunflowers(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.45, h = 1.4 + (k % 2) * 0.35;
    put(g, ink(cyl(0.04, 0.05, h, 6), 0x4a9a3a, 1.15), x, h / 2, 0);
    put(g, ink(sph(0.18, 8, 6), 0x5ab848), x + 0.12, h * 0.5, 0, 0, 0, -0.8).scale.set(1.2, 0.25, 0.6);
    for (let p = 0; p < 10; p++) {
      const a = (p / 10) * Math.PI * 2;
      put(g, plain(sph(0.1, 6, 4), 0xffc820), x + Math.cos(a) * 0.22, h + Math.sin(a) * 0.22, 0.05, 0, 0, a).scale.set(1.5, 0.6, 0.3);
    }
    put(g, ink(sph(0.15, 10, 8), 0x7a4a2a), x, h, 0.08).scale.set(1, 1, 0.45);
  }
  return g;
}

function mushroom(): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z, s, c] of [[0, 0, 1, 0xff5a6a], [0.5, 0.3, 0.6, 0xff9a3a], [-0.4, 0.35, 0.5, 0xff5a6a]] as const) {
    put(g, ink(cyl(0.12 * s, 0.16 * s, 0.5 * s, 8), 0xf4ead8), x, 0.25 * s, z);
    const cap = put(g, ink(new THREE.SphereGeometry(0.4 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), c), x, 0.45 * s, z);
    cap.scale.set(1, 0.7, 1);
    for (let k = 0; k < 4; k++) put(g, plain(sph(0.06 * s, 6, 4), 0xffffff), x + Math.cos(k * 1.6) * 0.25 * s, 0.6 * s, z + Math.sin(k * 1.6) * 0.25 * s).scale.set(1, 0.5, 1);
  }
  return g;
}

function rock(big: boolean): THREE.Group {
  const g = new THREE.Group();
  const parts: Array<[number, number, number, number]> = big ? [[0, 0.8, 0, 1.3], [1.0, 0.5, 0.4, 0.8], [-0.8, 0.4, 0.5, 0.7]] : [[0, 0.3, 0, 0.5], [0.4, 0.2, 0.25, 0.3]];
  for (const [x, y, z, r] of parts) {
    const m = put(g, ink(new THREE.DodecahedronGeometry(r, 1), 0xa8a598), x, y, z, x, z, 0);
    m.scale.set(1.15, 0.8, 1);
  }
  if (big) put(g, plain(new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x76a84e), 0, 1.5, 0).scale.set(1, 0.3, 0.9);
  return g;
}

// --- Homes --------------------------------------------------------------------------------

function cottage(wall: number, roof: number): THREE.Group {
  const g = new THREE.Group();
  const W = 4, D = 3.6, H = 2.6;
  put(g, ink(box(W + 0.3, 0.5, D + 0.3), 0xa8a090, 1.03), 0, 0.25, 0);
  put(g, ink(box(W, H, D), wall, 1.02), 0, 0.5 + H / 2, 0);
  // A round, soft thatched-looking roof.
  const r = put(g, ink(new THREE.CylinderGeometry(D * 0.72, D * 0.72, W + 0.8, 16, 1, false, 0, Math.PI), roof, 1.03), 0, 0.5 + H, 0, 0, 0, Math.PI / 2);
  r.scale.set(1, 1, 0.9);
  put(g, ink(box(0.7, 1.6, 0.7), 0xa8a090), W * 0.25, 0.5 + H + 1.6, -0.4);
  put(g, ink(box(1, 1.7, 0.15), 0x7a4a2a), 0, 0.5 + 0.85, D / 2 + 0.03);
  put(g, plain(sph(0.06, 6, 4), 0xf0c860), 0.3, 1.35, D / 2 + 0.13);
  for (const sx of [-1, 1]) {
    const w = put(g, new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), glow(0xffe08a)), sx * 1.25, 1.85, D / 2 + 0.02);
    w.name = "glow";
    put(g, plain(box(0.9, 0.08, 0.05), 0x6a4630), sx * 1.25, 1.85, D / 2 + 0.05);
    put(g, plain(box(0.08, 0.9, 0.05), 0x6a4630), sx * 1.25, 1.85, D / 2 + 0.05);
    put(g, plain(box(0.9, 0.2, 0.3), 0x7a5434), sx * 1.25, 1.4, D / 2 + 0.15);
    for (let f = 0; f < 3; f++) put(g, plain(sph(0.09, 6, 4), [0xff7a9a, 0xfff07a, 0xc8a0ff][f]), sx * 1.25 - 0.3 + f * 0.3, 1.58, D / 2 + 0.18);
  }
  return g;
}

function tower(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(1.4, 1.6, 5, 16), 0xf4e6c8, 1.03), 0, 2.5, 0);
  put(g, ink(cone(1.9, 2.6, 16), 0x5a7ab8, 1.03), 0, 6.3, 0);
  put(g, plain(sph(0.15, 8, 6), 0xf0c860), 0, 7.7, 0);
  for (const [y, a] of [[1.6, 0], [3.4, 2]]) {
    const w = put(g, new THREE.Mesh(new THREE.CircleGeometry(0.35, 12), glow(0xffe08a)), Math.sin(a) * 1.52, y, Math.cos(a) * 1.52, 0, a, 0);
    w.name = "glow";
  }
  put(g, ink(box(0.9, 1.6, 0.2), 0x7a4a2a), 0, 0.8, 1.52);
  return g;
}

function barn(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(4.4, 3, 5), 0xc84a3a, 1.02), 0, 1.5, 0);
  for (const sx of [-1, 1]) put(g, ink(box(2.6, 0.3, 5.6), 0x6a4630, 1.03), sx * 1.05, 3.6, 0, 0, 0, -sx * 0.62);
  const tri = new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, 1.5)]);
  for (const sz of [-1, 1]) put(g, new THREE.Mesh(new THREE.ShapeGeometry(tri), toon(0xc84a3a, { side: THREE.DoubleSide })), 0, 3, sz * 2.5);
  put(g, ink(box(2, 2.2, 0.15), 0xf4ead8), 0, 1.1, 2.55);
  put(g, plain(box(0.15, 2.6, 0.05), 0xc84a3a), 0, 1.1, 2.65, 0, 0, 0.7);
  put(g, plain(box(0.15, 2.6, 0.05), 0xc84a3a), 0, 1.1, 2.65, 0, 0, -0.7);
  return g;
}

function windmill(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(1.0, 1.6, 5.5, 12), 0xf4ead8, 1.03), 0, 2.75, 0);
  put(g, ink(cone(1.3, 1.6, 12), 0xc4583a, 1.03), 0, 6.3, 0);
  put(g, ink(box(0.9, 1.5, 0.15), 0x7a4a2a), 0, 0.75, 1.42, -0.1);
  const blades = new THREE.Group();
  blades.name = "anim";
  blades.userData.spin = 1.2;
  put(g, blades, 0, 5.5, 1.25);
  put(blades, ink(sph(0.25, 8, 6), 0x6a4630), 0, 0, 0);
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group();
    arm.rotation.z = (k / 4) * Math.PI * 2;
    blades.add(arm);
    put(arm, plain(box(0.12, 3, 0.08), 0x6a4630), 0, 1.6, 0);
    put(arm, ink(box(0.8, 2.4, 0.05), 0xf4f0e8), 0.45, 1.9, 0);
  }
  return g;
}

function lighthouse(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) put(g, ink(cyl(1.25 - k * 0.15 - 0.15, 1.25 - k * 0.15, 1.8, 14), k % 2 ? 0xd83a3a : 0xffffff, 1.03), 0, 0.9 + k * 1.8, 0);
  put(g, ink(cyl(1.0, 1.0, 0.3, 14), 0x3a3a4a), 0, 7.35, 0);
  const lamp = put(g, new THREE.Mesh(cyl(0.6, 0.6, 1, 12), glow(0xfff4a0)), 0, 8, 0);
  lamp.name = "glow";
  put(g, ink(cone(0.85, 0.9, 12), 0xd83a3a), 0, 8.95, 0);
  const beam = new THREE.Group();
  beam.name = "anim";
  beam.userData.spin = 0.8;
  put(g, beam, 0, 8, 0);
  const ray = put(beam, new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 12, 1, true), glow(0xfff4a0, 0.18)), 0, 0, 4.5, Math.PI / 2, 0, 0);
  ray.userData.nightOnly = true;
  return g;
}

function stall(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(2.6, 1, 1), 0x9a6a3a, 1.03), 0, 0.5, 0.4);
  for (const sx of [-1.2, 1.2]) put(g, ink(cyl(0.07, 0.07, 2.5, 6), 0x6a4630), sx, 1.25, 0.8);
  for (let k = 0; k < 5; k++) put(g, plain(box(0.54, 0.08, 1.6), k % 2 ? 0xf4ead8 : 0x4aa8d8), -1.08 + k * 0.54, 2.55, 0.4, 0.2);
  for (const [x, c] of [[-0.8, 0xd8402c], [-0.3, 0xffa030], [0.3, 0x9ad04a], [0.8, 0xffe04a]] as const) put(g, plain(sph(0.15, 8, 6), c), x, 1.1, 0.4);
  return g;
}

function tent(): THREE.Group {
  const g = new THREE.Group();
  const t = put(g, ink(cone(1.6, 2.2, 4), 0xffa83a, 1.04), 0, 1.1, 0, 0, Math.PI / 4, 0);
  t.scale.set(1, 1, 1.2);
  put(g, plain(new THREE.CircleGeometry(0.5, 3), 0x5a3a2a), 0, 0.5, 1.0, 0, 0, Math.PI / 2);
  put(g, ink(cyl(0.03, 0.03, 0.6, 4), 0x6a4630), 0, 2.4, 0);
  put(g, plain(box(0.4, 0.25, 0.02), 0xff4a6a), 0.2, 2.55, 0);
  return g;
}

// --- Decorations ----------------------------------------------------------------------------

function fence(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-1, 0, 1]) {
    put(g, ink(box(0.15, 1, 0.15), 0xf4ead8, 1.08), x, 0.5, 0);
    put(g, plain(cone(0.11, 0.2, 4), 0xf4ead8), x, 1.1, 0, 0, Math.PI / 4, 0);
  }
  for (const y of [0.35, 0.75]) put(g, ink(box(2.2, 0.12, 0.08), 0xf4ead8, 1.05), 0, y, 0);
  return g;
}

function lamp(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(0.08, 0.12, 2.6, 8), 0x3a3a4a), 0, 1.3, 0);
  put(g, ink(cyl(0.22, 0.25, 0.15, 8), 0x3a3a4a), 0, 0.07, 0);
  const l = put(g, new THREE.Mesh(sph(0.25, 10, 8), glow(0xffe08a)), 0, 2.75, 0);
  l.name = "glow";
  put(g, ink(cone(0.32, 0.3, 8), 0x3a3a4a), 0, 3.1, 0);
  return g;
}

function bench(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) put(g, ink(box(1.8, 0.08, 0.16), 0xb07a4a, 1.06), 0, 0.5, -0.2 + k * 0.2);
  for (let k = 0; k < 2; k++) put(g, ink(box(1.8, 0.08, 0.14), 0xb07a4a, 1.06), 0, 0.8 + k * 0.2, -0.32, -0.2);
  for (const sx of [-0.8, 0.8]) for (const sz of [-0.25, 0.2]) put(g, plain(box(0.08, 0.5, 0.08), 0x3a3a4a), sx, 0.25, sz);
  return g;
}

function campfire(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    put(g, ink(new THREE.DodecahedronGeometry(0.22, 0), 0x8a8a82), Math.cos(a) * 0.7, 0.12, Math.sin(a) * 0.7);
  }
  for (let k = 0; k < 3; k++) put(g, ink(cyl(0.1, 0.1, 1, 6), 0x6a4630), 0, 0.18, 0, 0, (k / 3) * Math.PI, Math.PI / 2);
  const fire = new THREE.Group();
  fire.name = "anim";
  fire.userData.flicker = true;
  put(g, fire, 0, 0.2, 0);
  put(fire, new THREE.Mesh(cone(0.42, 1.0, 8), glow(0xff6a2a, 0.9)), 0, 0.5, 0);
  put(fire, new THREE.Mesh(cone(0.28, 0.8, 8), glow(0xffb03a)), 0, 0.4, 0);
  put(fire, new THREE.Mesh(cone(0.14, 0.5, 8), glow(0xfff2a0)), 0, 0.3, 0);
  return g;
}

function fountain(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(1.6, 1.7, 0.6, 20), 0xd8d0c0, 1.03), 0, 0.3, 0);
  put(g, new THREE.Mesh(new THREE.CircleGeometry(1.45, 20), glow(0x6ac8e8)), 0, 0.58, 0, -Math.PI / 2);
  put(g, ink(cyl(0.2, 0.3, 1.4, 10), 0xd8d0c0), 0, 1.1, 0);
  put(g, ink(cyl(0.7, 0.3, 0.3, 14), 0xd8d0c0), 0, 1.8, 0);
  const spray = new THREE.Group();
  spray.name = "anim";
  spray.userData.bob = true;
  put(g, spray, 0, 2.0, 0);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    put(spray, new THREE.Mesh(sph(0.1, 6, 4), glow(0xc8f0ff, 0.85)), Math.cos(a) * 0.45, 0.35, Math.sin(a) * 0.45);
  }
  put(spray, new THREE.Mesh(cone(0.18, 0.9, 8), glow(0xc8f0ff, 0.7)), 0, 0.4, 0, Math.PI);
  return g;
}

function well(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(0.9, 0.95, 1, 14), 0xa8a090, 1.04), 0, 0.5, 0);
  put(g, new THREE.Mesh(new THREE.CircleGeometry(0.75, 14), glow(0x2a4a6a)), 0, 0.98, 0, -Math.PI / 2);
  for (const sx of [-0.8, 0.8]) put(g, ink(box(0.15, 1.6, 0.15), 0x6a4630), sx, 1.6, 0);
  put(g, ink(cone(1.3, 0.8, 4), 0xc4583a, 1.04), 0, 2.7, 0, 0, Math.PI / 4, 0);
  put(g, ink(cyl(0.12, 0.12, 1.5, 8), 0x8a6a4a), 0, 2.1, 0, 0, 0, Math.PI / 2);
  put(g, ink(cyl(0.18, 0.15, 0.3, 8), 0x9a6a3a), 0, 1.5, 0);
  return g;
}

function statue(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(1.3, 1, 1.3), 0xd8d0c0, 1.04), 0, 0.5, 0);
  put(g, ink(sph(0.5, 16, 12), 0xe8e0d0), 0, 1.6, 0).scale.set(1, 1.05, 0.95);
  for (const sx of [-1, 1]) put(g, ink(sph(0.15, 8, 6), 0xe8e0d0), sx * 0.2, 2.25, 0).scale.set(1.3, 0.3, 0.7);
  put(g, ink(sph(0.13, 8, 6), 0xe8e0d0), 0.58, 1.6, 0.1);
  put(g, ink(sph(0.13, 8, 6), 0xe8e0d0), -0.55, 1.95, 0.1);
  return g;
}

function sign(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(0.15, 1.6, 0.15), 0x7a5a3e), 0, 0.8, 0);
  put(g, ink(box(1.4, 0.55, 0.1), 0xc8a070), 0.1, 1.35, 0, 0, 0, 0.05);
  put(g, plain(box(1.0, 0.06, 0.02), 0x6a4630), 0.1, 1.42, 0.06);
  put(g, plain(box(0.7, 0.06, 0.02), 0x6a4630), 0.05, 1.28, 0.06);
  return g;
}

function mailbox(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(0.12, 1, 0.12), 0x7a5a3e), 0, 0.5, 0);
  const b = put(g, ink(new THREE.CapsuleGeometry(0.22, 0.4, 4, 10), 0x4a7ae8), 0, 1.1, 0, Math.PI / 2, 0, 0);
  b.scale.set(1, 1, 0.9);
  put(g, plain(box(0.04, 0.3, 0.15), 0xff4a4a), 0.25, 1.3, -0.1);
  return g;
}

function picnic(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(1.8, 0.1, 0.9), 0xc8904a, 1.04), 0, 0.75, 0);
  put(g, plain(box(1.6, 0.02, 0.8), 0xff6a6a), 0, 0.81, 0);
  for (let k = 0; k < 4; k++) put(g, plain(box(0.4, 0.02, 0.2), 0xffffff), -0.6 + k * 0.4, 0.83, (k % 2) * 0.2 - 0.1);
  for (const sz of [-0.8, 0.8]) put(g, ink(box(1.8, 0.08, 0.35), 0xc8904a, 1.05), 0, 0.42, sz);
  for (const sx of [-0.7, 0.7]) put(g, plain(box(0.1, 0.75, 1.9), 0x8a5a3a), sx, 0.37, 0);
  put(g, ink(sph(0.12, 8, 6), 0xd8402c), 0.3, 0.92, 0);
  return g;
}

function balloon(): THREE.Group {
  const g = new THREE.Group();
  const float = new THREE.Group();
  float.name = "anim";
  float.userData.bob = true;
  put(g, float, 0, 0, 0);
  const b = put(float, ink(sph(1.6, 20, 16), 0xff6a8a, 1.03), 0, 6.2, 0);
  b.scale.set(1, 1.15, 1);
  for (let k = 0; k < 6; k++) put(float, plain(new THREE.SphereGeometry(1.62, 20, 16, (k / 6) * Math.PI * 2, 0.35), 0xffe04a), 0, 6.2, 0).scale.set(1, 1.15, 1);
  put(float, ink(cyl(0.5, 0.4, 0.5, 10), 0xb07a4a), 0, 3.8, 0);
  for (let k = 0; k < 4; k++) put(float, plain(cyl(0.015, 0.015, 1.2, 4), 0x6a4630), Math.cos(k * 1.57) * 0.45, 4.6, Math.sin(k * 1.57) * 0.45);
  put(g, ink(cyl(0.3, 0.35, 0.2, 8), 0x8a8a82), 0, 0.1, 0);
  return g;
}

function rainbow(): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xff4a4a, 0xffa030, 0xffe040, 0x5ad04a, 0x4a9ae8, 0x9a6ae8];
  colors.forEach((c, k) => put(g, new THREE.Mesh(new THREE.TorusGeometry(3.6 - k * 0.28, 0.15, 6, 32, Math.PI), toon(c, { emissive: c, emissiveIntensity: 0.3 })), 0, 0, 0));
  for (const sx of [-3.0, 3.0]) for (let k = 0; k < 3; k++) put(g, ink(sph(0.6 - k * 0.1, 10, 8), 0xffffff), sx + (k - 1) * 0.5, 0.3 + (k === 1 ? 0.3 : 0), 0);
  return g;
}

function flowerPot(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(0.35, 0.25, 0.5, 10), 0xd87a4a), 0, 0.25, 0);
  put(g, ink(ico(0.4), 0x5ab848), 0, 0.7, 0);
  for (let k = 0; k < 5; k++) put(g, plain(sph(0.08, 6, 4), 0xff6a9a), Math.cos(k * 1.3) * 0.3, 0.85 + (k % 2) * 0.1, Math.sin(k * 1.3) * 0.3);
  return g;
}

// --- Farm -----------------------------------------------------------------------------------

function crops(kind: "carrot" | "wheat" | "pumpkin"): THREE.Group {
  const g = new THREE.Group();
  put(g, plain(box(2.4, 0.15, 2.4), 0x7a5434), 0, 0.05, 0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const x = (i - 1) * 0.75, z = (j - 1) * 0.75;
    if (kind === "carrot") {
      put(g, plain(cone(0.09, 0.2, 6), 0xff8a2a), x, 0.15, z, Math.PI);
      for (let k = 0; k < 3; k++) put(g, plain(sph(0.1, 6, 4), 0x5ab848), x + (k - 1) * 0.06, 0.32, z).scale.set(0.4, 1.4, 0.4);
    } else if (kind === "wheat") {
      for (let k = 0; k < 3; k++) {
        put(g, plain(cyl(0.015, 0.015, 0.8, 4), 0xd8b04a), x + (k - 1) * 0.12, 0.45, z);
        put(g, plain(sph(0.05, 6, 4), 0xe8c050), x + (k - 1) * 0.12, 0.88, z).scale.set(1, 2.4, 1);
      }
    } else {
      put(g, ink(sph(0.28, 12, 8), 0xff8a2a), x, 0.32, z).scale.set(1.1, 0.85, 1.1);
      put(g, plain(cyl(0.03, 0.04, 0.15, 5), 0x4a7a2a), x, 0.6, z);
    }
  }
  return g;
}

function hay(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(cyl(0.6, 0.6, 1.2, 14), 0xe8c860, 1.04), 0, 0.6, 0, 0, 0, Math.PI / 2);
  put(g, ink(cyl(0.6, 0.6, 1.2, 14), 0xe0c058, 1.04), 0.3, 0.6, 1.1, 0, 0.4, Math.PI / 2);
  return g;
}

function scarecrow(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(0.12, 2.2, 0.12), 0x7a5a3e), 0, 1.1, 0);
  put(g, ink(box(1.6, 0.12, 0.12), 0x7a5a3e), 0, 1.6, 0);
  put(g, ink(box(0.8, 0.8, 0.4), 0x4a7ae8), 0, 1.4, 0);
  put(g, ink(sph(0.3, 10, 8), 0xe8c860), 0, 2.15, 0);
  put(g, ink(cyl(0.45, 0.45, 0.06, 12), 0xc8904a), 0, 2.38, 0);
  put(g, ink(cyl(0.22, 0.26, 0.3, 10), 0xc8904a), 0, 2.55, 0);
  for (const sx of [-0.1, 0.1]) put(g, plain(sph(0.04, 6, 4), 0x1a1a1a), sx, 2.2, 0.27);
  return g;
}

function beehive(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(box(0.15, 1, 0.15), 0x7a5a3e), 0, 0.5, 0);
  for (let k = 0; k < 4; k++) put(g, ink(sph(0.42 - k * 0.07, 12, 8), 0xf0b840, 1.05), 0, 1.15 + k * 0.28, 0).scale.set(1, 0.55, 1);
  put(g, plain(sph(0.08, 6, 4), 0x3a2a1a), 0, 1.15, 0.38);
  return g;
}

// --- Animals and people -----------------------------------------------------------------------

function legs(g: THREE.Group, pts: Array<[number, number]>, h: number, c: number, r = 0.07) {
  for (const [x, z] of pts) {
    const leg = new THREE.Group();
    leg.name = "leg";
    put(g, leg, x, h, z);
    put(leg, ink(cyl(r, r * 0.9, h, 6), c), 0, -h / 2, 0);
  }
}
function eyes(g: THREE.Object3D, y: number, z: number, gap: number, r = 0.05) {
  for (const sx of [-gap, gap]) {
    put(g, new THREE.Mesh(sph(r, 8, 6), glow(0x1a1a1a)), sx, y, z);
    put(g, new THREE.Mesh(sph(r * 0.35, 6, 4), glow(0xffffff)), sx + r * 0.3, y + r * 0.3, z + r * 0.6);
  }
}

function chicken(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(0.3, 12, 10), 0xffffff), 0, 0.45, 0).scale.set(0.9, 0.9, 1.1);
  put(g, ink(sph(0.18, 10, 8), 0xffffff), 0, 0.78, 0.22);
  put(g, plain(cone(0.06, 0.14, 6), 0xffa020), 0, 0.76, 0.42, Math.PI / 2);
  put(g, plain(sph(0.07, 6, 4), 0xff3a3a), 0, 0.97, 0.22).scale.set(0.6, 1, 1.2);
  eyes(g, 0.82, 0.36, 0.08, 0.03);
  put(g, ink(sph(0.15, 8, 6), 0xf4f0e8), 0, 0.6, -0.3).scale.set(0.7, 1.2, 0.6);
  legs(g, [[-0.1, 0], [0.1, 0]], 0.2, 0xffa020, 0.025);
  return g;
}

function sheep(): THREE.Group {
  const g = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0.75, 0, 0.45], [0.3, 0.8, 0.2, 0.3], [-0.3, 0.8, 0.2, 0.3], [0.25, 0.8, -0.3, 0.3], [-0.25, 0.8, -0.3, 0.3], [0, 1.05, 0, 0.3]]) put(g, ink(ico(r), 0xf8f4ec, 1.05), x, y, z);
  put(g, ink(sph(0.22, 10, 8), 0x3a3a3a), 0, 0.85, 0.5).scale.set(0.9, 1, 1.1);
  for (const sx of [-1, 1]) put(g, plain(sph(0.08, 6, 4), 0x3a3a3a), sx * 0.2, 0.92, 0.45).scale.set(1.6, 0.6, 0.8);
  eyes(g, 0.9, 0.7, 0.08, 0.035);
  legs(g, [[-0.2, 0.25], [0.2, 0.25], [-0.2, -0.25], [0.2, -0.25]], 0.45, 0x3a3a3a, 0.06);
  return g;
}

function cow(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(new THREE.CapsuleGeometry(0.45, 0.8, 6, 12), 0xffffff), 0, 1.0, 0, Math.PI / 2);
  for (const [x, y, z] of [[0.3, 1.25, 0.1], [-0.25, 1.0, -0.35], [0.4, 0.9, -0.2]]) put(g, plain(sph(0.22, 8, 6), 0x2a2a2a), x, y, z).scale.set(0.6, 0.8, 1);
  put(g, ink(sph(0.32, 12, 10), 0xffffff), 0, 1.2, 0.78);
  put(g, ink(sph(0.22, 10, 8), 0xf4b8b8), 0, 1.08, 1.02).scale.set(1.2, 0.8, 0.7);
  for (const sx of [-1, 1]) {
    put(g, ink(cone(0.05, 0.2, 6), 0xf4ead8), sx * 0.18, 1.52, 0.75, 0, 0, -sx * 0.6);
    put(g, plain(sph(0.08, 6, 4), 0xffffff), sx * 0.33, 1.32, 0.7).scale.set(1.6, 0.6, 0.8);
  }
  eyes(g, 1.28, 1.05, 0.12, 0.045);
  legs(g, [[-0.25, 0.4], [0.25, 0.4], [-0.25, -0.4], [0.25, -0.4]], 0.6, 0xffffff, 0.09);
  return g;
}

function pig(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(0.45, 14, 12), 0xffb0c0), 0, 0.6, 0).scale.set(1, 0.9, 1.2);
  put(g, ink(cyl(0.12, 0.12, 0.1, 10), 0xff90a8), 0, 0.62, 0.55, Math.PI / 2);
  for (const sx of [-1, 1]) {
    put(g, plain(sph(0.025, 6, 4), 0x8a3a4a), sx * 0.04, 0.62, 0.61);
    put(g, ink(cone(0.09, 0.16, 4), 0xffb0c0), sx * 0.2, 0.98, 0.3, 0.3, 0, -sx * 0.3);
  }
  eyes(g, 0.78, 0.47, 0.13, 0.04);
  legs(g, [[-0.2, 0.25], [0.2, 0.25], [-0.2, -0.25], [0.2, -0.25]], 0.28, 0xffa0b4, 0.07);
  return g;
}

function bunny(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(0.25, 12, 10), 0xf4ead8, 1.07), 0, 0.25, 0).scale.set(0.9, 0.85, 1.15);
  put(g, ink(sph(0.17, 10, 8), 0xf4ead8, 1.07), 0, 0.45, 0.22);
  for (const sx of [-1, 1]) {
    put(g, ink(new THREE.CapsuleGeometry(0.04, 0.2, 3, 6), 0xf4ead8, 1.1), sx * 0.07, 0.7, 0.18, -0.2);
    put(g, plain(new THREE.CapsuleGeometry(0.02, 0.14, 3, 6), 0xf4a8b0), sx * 0.07, 0.7, 0.21, -0.2);
  }
  eyes(g, 0.49, 0.36, 0.07, 0.028);
  put(g, plain(sph(0.08, 6, 4), 0xffffff), 0, 0.3, -0.28);
  return g;
}

function cat(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(new THREE.CapsuleGeometry(0.18, 0.4, 4, 10), 0xffa84a), 0, 0.35, 0, Math.PI / 2);
  put(g, ink(sph(0.22, 12, 10), 0xffa84a), 0, 0.5, 0.35);
  for (const sx of [-1, 1]) put(g, ink(cone(0.08, 0.16, 4), 0xffa84a), sx * 0.12, 0.72, 0.33);
  eyes(g, 0.53, 0.54, 0.08, 0.035);
  put(g, plain(sph(0.03, 6, 4), 0xff7a8a), 0, 0.47, 0.56);
  const tail = put(g, ink(cyl(0.04, 0.05, 0.5, 6), 0xffa84a), 0, 0.55, -0.4, -0.6);
  tail.name = "tail";
  legs(g, [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.2], [0.1, -0.2]], 0.2, 0xffa84a, 0.05);
  return g;
}

function duck(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(0.3, 12, 10), 0xffe04a), 0, 0.15, 0).scale.set(0.9, 0.75, 1.2);
  put(g, ink(sph(0.18, 10, 8), 0xffe04a), 0, 0.45, 0.22);
  put(g, plain(sph(0.08, 8, 6), 0xff9a2a), 0, 0.42, 0.4).scale.set(1.2, 0.5, 1.4);
  eyes(g, 0.5, 0.36, 0.08, 0.03);
  put(g, plain(sph(0.12, 8, 6), 0xffd020), 0, 0.3, -0.3).scale.set(0.6, 1, 0.6);
  return g;
}

const SHIRTS = [0xff6a6a, 0x4a9ae8, 0x5ac04a, 0xffc040, 0xc86ae8, 0xff8ac0];
function villager(): THREE.Group {
  const g = new THREE.Group();
  const shirt = SHIRTS[Math.floor(Math.random() * SHIRTS.length)];
  const skin = [0xf4c8a0, 0xd8a070, 0xa8704a, 0xffd8b8][Math.floor(Math.random() * 4)];
  const hair = [0x5a3a26, 0x2a2a2a, 0xe8c060, 0xc85a2a][Math.floor(Math.random() * 4)];
  put(g, ink(new THREE.CapsuleGeometry(0.28, 0.4, 6, 12), shirt), 0, 0.75, 0);
  put(g, ink(sph(0.32, 16, 12), skin), 0, 1.45, 0);
  put(g, ink(new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), hair), 0, 1.5, -0.03, -0.2);
  eyes(g, 1.47, 0.29, 0.11, 0.045);
  for (const sx of [-1, 1]) {
    const blush = put(g, new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), glow(0xff9a8a, 0.6)), sx * 0.19, 1.37, 0.28, 0, sx * 0.5, 0);
    blush.renderOrder = 2;
    put(g, ink(sph(0.09, 8, 6), skin), sx * 0.36, 0.7, 0.05);
  }
  legs(g, [[-0.12, 0], [0.12, 0]], 0.35, 0x4a5a7a, 0.08);
  return g;
}

function dog(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), 0xd8a060), 0, 0.42, 0, Math.PI / 2);
  put(g, ink(sph(0.24, 12, 10), 0xd8a060), 0, 0.68, 0.36);
  put(g, ink(sph(0.12, 8, 6), 0xf4e0c0), 0, 0.6, 0.56).scale.set(1, 0.8, 1.1);
  put(g, plain(sph(0.05, 6, 4), 0x2a2a2a), 0, 0.64, 0.68);
  for (const sx of [-1, 1]) put(g, ink(sph(0.1, 8, 6), 0x8a5a3a), sx * 0.22, 0.66, 0.3).scale.set(0.5, 1.4, 0.8);
  eyes(g, 0.74, 0.55, 0.09, 0.035);
  put(g, plain(box(0.1, 0.02, 0.1), 0xff7a8a), 0, 0.52, 0.6);
  const tail = put(g, ink(cyl(0.04, 0.05, 0.35, 6), 0xd8a060), 0, 0.6, -0.42, -0.9);
  tail.name = "tail";
  put(g, ink(new THREE.TorusGeometry(0.17, 0.03, 6, 14), 0xff4a4a), 0, 0.58, 0.28, Math.PI / 2.4);
  legs(g, [[-0.12, 0.22], [0.12, 0.22], [-0.12, -0.22], [0.12, -0.22]], 0.25, 0xd8a060, 0.055);
  return g;
}

/** Animals that can follow you around as friends. */
export const PETS: Record<string, { name: string; emoji: string; build: () => THREE.Group }> = {
  dog: { name: "Puppy", emoji: "🐶", build: dog },
  cat: { name: "Kitty", emoji: "🐱", build: cat },
  bunny: { name: "Bunny", emoji: "🐰", build: bunny },
  chicken: { name: "Chick", emoji: "🐔", build: chicken },
  pig: { name: "Piglet", emoji: "🐷", build: pig },
  sheep: { name: "Lamb", emoji: "🐑", build: sheep },
  duck: { name: "Duckling", emoji: "🦆", build: duck },
};

// --- On the water -----------------------------------------------------------------------------

function boat(): THREE.Group {
  const g = new THREE.Group();
  const hull = put(g, ink(new THREE.SphereGeometry(1.2, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xc8904a, 1.04), 0, 0.4, 0);
  hull.scale.set(0.6, 0.5, 1.4);
  put(g, plain(box(1.2, 0.06, 2.6), 0xa87040), 0, 0.38, 0);
  put(g, ink(cyl(0.05, 0.05, 2.6, 6), 0x6a4630), 0, 1.6, 0.2);
  const sail = put(g, new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 2.1), new THREE.Vector2(1.3, 0)])), toon(0xffffff, { side: THREE.DoubleSide })), 0.05, 0.6, 0.2, 0, Math.PI / 2, 0);
  sail.scale.set(1, 1, 1);
  return g;
}

function lilypads(): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z, r] of [[0, 0, 0.5], [0.8, 0.4, 0.4], [-0.6, 0.6, 0.35], [0.3, -0.7, 0.4]]) {
    put(g, plain(new THREE.CircleGeometry(r, 14, 0.3, Math.PI * 1.8), 0x4ab048), x, 0.05, z, -Math.PI / 2);
  }
  put(g, plain(sph(0.12, 8, 6), 0xff9ac8), 0, 0.12, 0).scale.set(1, 0.6, 1);
  put(g, plain(sph(0.05, 6, 4), 0xffe060), 0, 0.17, 0);
  return g;
}

function dock(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 7; k++) put(g, ink(box(1.6, 0.12, 0.42), 0xb07a4a, 1.04), 0, 0.5, -1.4 + k * 0.46);
  for (const sx of [-0.7, 0.7]) for (const sz of [-1.4, 0, 1.4]) put(g, ink(cyl(0.1, 0.1, 1.6, 6), 0x7a5434), sx, -0.2, sz);
  return g;
}

// --- The catalog ------------------------------------------------------------------------------

export const ITEMS: Record<string, ItemDef> = {
  oak: { name: "Oak Tree", emoji: "🌳", cat: "nature", r: 0.5, build: () => tree(0x62b848) },
  autumn: { name: "Autumn Tree", emoji: "🍂", cat: "nature", r: 0.5, build: () => tree(0xf0903a) },
  cherry: { name: "Cherry Blossom", emoji: "🌸", cat: "nature", r: 0.5, build: () => tree(0xffb0d0, 0x7a4a3a) },
  pine: { name: "Pine Tree", emoji: "🌲", cat: "nature", r: 0.5, build: pine },
  palm: { name: "Palm Tree", emoji: "🌴", cat: "nature", r: 0.4, build: palm },
  bush: { name: "Bush", emoji: "🌿", cat: "nature", r: 0.8, build: () => bush(0x4aa848) },
  berryBush: { name: "Berry Bush", emoji: "🫐", cat: "nature", r: 0.8, build: () => bush(0x3a9848, 0x5a6ae8) },
  flowers: { name: "Flower Patch", emoji: "🌷", cat: "nature", r: 0, build: () => flowers([0xff6a9a, 0xffffff, 0xffe04a, 0xc88aff]) },
  roses: { name: "Roses", emoji: "🌹", cat: "nature", r: 0, build: () => flowers([0xe8304a, 0xff6a7a]) },
  sunflowers: { name: "Sunflowers", emoji: "🌻", cat: "nature", r: 0.5, build: sunflowers },
  mushrooms: { name: "Mushrooms", emoji: "🍄", cat: "nature", r: 0.4, build: mushroom },
  rock: { name: "Rock", emoji: "🪨", cat: "nature", r: 0.6, build: () => rock(false) },
  boulder: { name: "Mossy Boulder", emoji: "⛰️", cat: "nature", r: 1.4, build: () => rock(true) },

  cottage: { name: "Cottage", emoji: "🏡", cat: "homes", r: 2.6, light: true, build: () => cottage(0xf4e6c8, 0xc4583a) },
  blueHouse: { name: "Blue House", emoji: "🏠", cat: "homes", r: 2.6, light: true, build: () => cottage(0xd8ecff, 0x4a6ab8) },
  pinkHouse: { name: "Pink House", emoji: "🏘️", cat: "homes", r: 2.6, light: true, build: () => cottage(0xffe0ec, 0xc86a9a) },
  tower: { name: "Tower House", emoji: "🏰", cat: "homes", r: 1.7, light: true, build: tower },
  barn: { name: "Red Barn", emoji: "🛖", cat: "homes", r: 3.0, build: barn },
  windmill: { name: "Windmill", emoji: "🌬️", cat: "homes", r: 1.7, build: windmill },
  lighthouse: { name: "Lighthouse", emoji: "🗼", cat: "homes", r: 1.4, light: true, build: lighthouse },
  stall: { name: "Market Stall", emoji: "🏪", cat: "homes", r: 1.4, build: stall },
  tent: { name: "Camping Tent", emoji: "⛺", cat: "homes", r: 1.5, build: tent },

  fence: { name: "Fence", emoji: "🚧", cat: "decor", r: 0, build: fence },
  lamp: { name: "Lamp Post", emoji: "💡", cat: "decor", r: 0.25, light: true, build: lamp },
  bench: { name: "Bench", emoji: "🪑", cat: "decor", r: 0.6, build: bench },
  campfire: { name: "Campfire", emoji: "🔥", cat: "decor", r: 0.8, light: true, build: campfire },
  fountain: { name: "Fountain", emoji: "⛲", cat: "decor", r: 1.7, build: fountain },
  well: { name: "Well", emoji: "🪣", cat: "decor", r: 1.0, build: well },
  statue: { name: "Sprout Statue", emoji: "🗿", cat: "decor", r: 0.8, build: statue },
  sign: { name: "Signpost", emoji: "🪧", cat: "decor", r: 0.2, build: sign },
  mailbox: { name: "Mailbox", emoji: "📮", cat: "decor", r: 0.2, build: mailbox },
  picnic: { name: "Picnic Table", emoji: "🧺", cat: "decor", r: 1.0, build: picnic },
  pot: { name: "Flower Pot", emoji: "🪴", cat: "decor", r: 0.35, build: flowerPot },
  balloon: { name: "Hot Air Balloon", emoji: "🎈", cat: "decor", r: 0.4, build: balloon },
  rainbow: { name: "Rainbow", emoji: "🌈", cat: "decor", r: 0, build: rainbow },

  carrots: { name: "Carrot Patch", emoji: "🥕", cat: "farm", r: 0, build: () => crops("carrot") },
  wheat: { name: "Wheat Field", emoji: "🌾", cat: "farm", r: 0, build: () => crops("wheat") },
  pumpkins: { name: "Pumpkin Patch", emoji: "🎃", cat: "farm", r: 0, build: () => crops("pumpkin") },
  hay: { name: "Hay Bales", emoji: "🟡", cat: "farm", r: 1.0, build: hay },
  scarecrow: { name: "Scarecrow", emoji: "🧑‍🌾", cat: "farm", r: 0.3, build: scarecrow },
  beehive: { name: "Beehive", emoji: "🐝", cat: "farm", r: 0.4, build: beehive },

  chicken: { name: "Chicken", emoji: "🐔", cat: "animals", r: 0, wander: "land", build: chicken },
  sheep: { name: "Sheep", emoji: "🐑", cat: "animals", r: 0, wander: "land", build: sheep },
  cow: { name: "Cow", emoji: "🐄", cat: "animals", r: 0, wander: "land", build: cow },
  pig: { name: "Pig", emoji: "🐷", cat: "animals", r: 0, wander: "land", build: pig },
  bunny: { name: "Bunny", emoji: "🐰", cat: "animals", r: 0, wander: "land", build: bunny },
  cat: { name: "Cat", emoji: "🐱", cat: "animals", r: 0, wander: "land", build: cat },
  villager: { name: "Villager", emoji: "🧑", cat: "animals", r: 0, wander: "land", build: villager },

  duck: { name: "Duck", emoji: "🦆", cat: "water", r: 0, wander: "water", water: true, build: duck },
  boat: { name: "Sailboat", emoji: "⛵", cat: "water", r: 0, water: true, build: boat },
  lilypads: { name: "Lily Pads", emoji: "🪷", cat: "water", r: 0, water: true, build: lilypads },
  dock: { name: "Wooden Dock", emoji: "🛶", cat: "water", r: 0, build: dock },
};

export const CATEGORIES: Array<{ id: Category; name: string; emoji: string }> = [
  { id: "nature", name: "Nature", emoji: "🌳" },
  { id: "homes", name: "Buildings", emoji: "🏡" },
  { id: "decor", name: "Decor", emoji: "⛲" },
  { id: "farm", name: "Farm", emoji: "🌾" },
  { id: "animals", name: "Animals & Friends", emoji: "🐑" },
  { id: "water", name: "Water", emoji: "⛵" },
];
