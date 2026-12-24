import * as THREE from "three";
import { boxMesh } from "../render/voxel";
import type { Collision } from "../game/collision";
import type { LightSource } from "./buildWorld";

/** The big tree's twinkling bits, for the game to animate. */
export interface ChristmasTree {
  x: number;
  z: number;
  bulbs: THREE.Mesh[];
  star: THREE.Group;
  presents: THREE.Group;
}

const BULB_COLORS = [0xff3a3a, 0xffd23a, 0x3a9aff, 0x3aff7a, 0xff7ae0];

function glow(color: number, strength = 1.6) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, flatShading: true });
}

/** A tall decorated tree, with lights, a star on top and presents underneath. */
export function buildChristmasTree(group: THREE.Group, collision: Collision, lights: LightSource[], x: number, z: number): ChristmasTree {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  group.add(root);
  root.add(boxMesh(0.6, 0.9, 0.6, 0x6b4226, 0, 0, 0));

  // Five layers of branches, each smaller than the one below, with a little snow on each.
  const bulbs: THREE.Mesh[] = [];
  const layers = [3.4, 2.8, 2.2, 1.6, 1.0];
  let y = 0.8;
  layers.forEach((w, i) => {
    const h = 1.0;
    root.add(boxMesh(w, h, w, i % 2 ? 0x2f7a3a : 0x2a6e34, 0, y, 0));
    root.add(boxMesh(w * 0.7, 0.08, w * 0.7, 0xf4f8fc, 0, y + h, 0));
    // A ring of lights around the bottom edge of the layer.
    const per = Math.round(w * 4);
    for (let k = 0; k < per; k++) {
      const side = k % 4;
      const t = (Math.floor(k / 4) + 0.5) / Math.ceil(per / 4) - 0.5;
      const half = w / 2 + 0.04;
      const bx = side === 0 ? t * w : side === 1 ? half : side === 2 ? -t * w : -half;
      const bz = side === 0 ? half : side === 1 ? -t * w : side === 2 ? -half : t * w;
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glow(BULB_COLORS[(k + i) % BULB_COLORS.length]));
      bulb.position.set(bx, y + 0.25 + ((k * 7) % 5) * 0.12, bz);
      bulb.userData.phase = Math.random() * Math.PI * 2;
      root.add(bulb);
      bulbs.push(bulb);
    }
    y += h * 0.85;
  });

  // A gold star on the very top.
  const star = new THREE.Group();
  star.position.set(0, y + 0.55, 0);
  const gold = glow(0xffd84a, 1.8);
  for (const r of [0, Math.PI / 4]) {
    const point = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.14), gold);
    point.rotation.z = r;
    star.add(point);
  }
  root.add(star);

  // Presents around the bottom: wrapped boxes with ribbons.
  const presents = new THREE.Group();
  const wraps: Array<[number, number, number, number, number]> = [
    [1.9, 0.6, 0.55, 0xd42a2a, 0xffd23a],
    [-1.8, 0.9, 0.45, 0x2a8ad4, 0xffffff],
    [0.5, 1.95, 0.5, 0x2aa84a, 0xd42a2a],
    [-0.9, -1.9, 0.6, 0xb04ad4, 0xffd23a],
    [1.4, -1.6, 0.4, 0xffd23a, 0xd42a2a],
  ];
  for (const [px, pz, s, wrap, ribbon] of wraps) {
    presents.add(boxMesh(s, s * 0.8, s, wrap, px, 0, pz));
    presents.add(boxMesh(s + 0.02, s * 0.8 + 0.02, 0.08, ribbon, px, 0, pz));
    presents.add(boxMesh(0.08, s * 0.8 + 0.02, s + 0.02, ribbon, px, 0, pz));
    presents.add(boxMesh(0.22, 0.12, 0.22, ribbon, px, s * 0.8, pz));
  }
  root.add(presents);

  collision.add(x, z, 3.0, 3.0);
  // It lights up the square at night.
  lights.push({ x, y: 2.5, z, color: 0xffd8a0, intensity: 16, range: 10, flicker: false });
  return { x, z, bulbs, star, presents };
}

/** Twinkle the lights and turn the star. */
export function animateChristmasTree(tree: ChristmasTree, t: number) {
  for (const bulb of tree.bulbs) {
    const m = bulb.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.5 + 1.4 * Math.max(0, Math.sin(t * 2.2 + bulb.userData.phase));
  }
  tree.star.rotation.y = t * 0.8;
}

/** Glowing jack-o'-lanterns in a ring around a spot, for Halloween. */
export function buildPumpkins(group: THREE.Group, lights: LightSource[], x: number, z: number, radius: number) {
  const face = glow(0xffb02a, 1.6);
  const count = 8;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.2;
    const px = x + Math.cos(a) * radius;
    const pz = z + Math.sin(a) * radius;
    const p = new THREE.Group();
    p.position.set(px, 0, pz);
    p.rotation.y = -a - Math.PI / 2;
    p.add(boxMesh(0.6, 0.48, 0.6, 0xf07a1a, 0, 0, 0));
    p.add(boxMesh(0.08, 0.14, 0.08, 0x4f7a2a, 0, 0.48, 0));
    for (const ex of [-0.13, 0.13]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.03), face);
      eye.position.set(ex, 0.3, 0.3);
      p.add(eye);
    }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.03), face);
    mouth.position.set(0, 0.14, 0.3);
    p.add(mouth);
    group.add(p);
    if (i % 2 === 0) lights.push({ x: px, y: 0.6, z: pz, color: 0xff9a40, intensity: 6, range: 5, flicker: true });
  }
}
