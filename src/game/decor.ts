import * as THREE from "three";
import { boxMesh, mat } from "../render/voxel";

// Furniture you can buy and put anywhere in a house you built.

export type DecorId = "chair" | "table" | "sofa" | "plant" | "lamp" | "rug" | "bookshelf" | "teddy" | "tv" | "tree" | "trophy" | "fishbowl";

export interface DecorInfo {
  id: DecorId;
  emoji: string;
  name: string;
  price: number;
  /** Size on the floor (it blocks walking), or 0 for things you walk over (rugs). */
  w: number;
  d: number;
}

export const DECOR: DecorInfo[] = [
  { id: "chair", emoji: "🪑", name: "Chair", price: 8, w: 0.6, d: 0.6 },
  { id: "table", emoji: "🍽️", name: "Table", price: 14, w: 1.1, d: 0.8 },
  { id: "sofa", emoji: "🛋️", name: "Sofa", price: 22, w: 1.6, d: 0.7 },
  { id: "plant", emoji: "🪴", name: "Plant", price: 6, w: 0.5, d: 0.5 },
  { id: "lamp", emoji: "💡", name: "Lamp", price: 12, w: 0.4, d: 0.4 },
  { id: "rug", emoji: "🟥", name: "Rug", price: 10, w: 0, d: 0 },
  { id: "bookshelf", emoji: "📚", name: "Bookshelf", price: 18, w: 1.2, d: 0.45 },
  { id: "teddy", emoji: "🧸", name: "Teddy bear", price: 10, w: 0.4, d: 0.4 },
  { id: "tv", emoji: "📺", name: "TV", price: 30, w: 1.1, d: 0.5 },
  { id: "tree", emoji: "🎄", name: "Little tree", price: 15, w: 0.7, d: 0.7 },
  { id: "trophy", emoji: "🏆", name: "Gold trophy", price: 25, w: 0.5, d: 0.5 },
  { id: "fishbowl", emoji: "🐟", name: "Fish bowl", price: 16, w: 0.5, d: 0.5 },
];

const glow = (color: number, strength = 1.2) => mat(color, { emissive: color, emissiveIntensity: strength });

function sphere(r: number, color: number, x: number, y: number, z: number, material?: THREE.Material) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), material ?? mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** Build one piece of furniture, standing on the floor at (0, 0, 0) and facing +z. */
export function buildDecor(id: DecorId): THREE.Group {
  const g = new THREE.Group();
  const add = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => g.add(boxMesh(w, h, d, color, x, y, z));
  switch (id) {
    case "chair":
      for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) add(0.07, 0.42, 0.07, 0x7a4a2a, x, 0, z);
      add(0.55, 0.08, 0.55, 0x9a6a3c, 0, 0.42, 0);
      add(0.55, 0.55, 0.07, 0x9a6a3c, 0, 0.5, -0.24);
      add(0.45, 0.05, 0.45, 0xd84a4a, 0, 0.5, 0.02); // cushion
      break;
    case "table":
      for (const [x, z] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) add(0.08, 0.7, 0.08, 0x7a4a2a, x, 0, z);
      add(1.1, 0.08, 0.8, 0xa8763f, 0, 0.7, 0);
      add(0.5, 0.02, 0.4, 0xf4f0e8, 0, 0.78, 0); // tablecloth
      g.add(sphere(0.08, 0xd84a3a, 0.15, 0.86, 0)); // an apple
      add(0.12, 0.16, 0.12, 0xe8e8f4, -0.18, 0.8, 0.05); // a cup
      break;
    case "sofa":
      add(1.6, 0.35, 0.7, 0x4a6ab8, 0, 0.05, 0);
      add(1.6, 0.5, 0.18, 0x3f5ca4, 0, 0.35, -0.26);
      for (const x of [-0.72, 0.72]) add(0.18, 0.3, 0.7, 0x3f5ca4, x, 0.35, 0);
      for (const x of [-0.36, 0.36]) add(0.66, 0.1, 0.5, 0x5a7ac8, x, 0.4, 0.06);
      for (const x of [-0.6, 0.6]) add(0.08, 0.05, 0.08, 0x3a2a1a, x, 0, 0.28);
      break;
    case "plant":
      add(0.36, 0.34, 0.36, 0xc8643a, 0, 0, 0);
      add(0.3, 0.04, 0.3, 0x4a3020, 0, 0.32, 0);
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.55, 5), mat(i % 2 ? 0x3a9a4a : 0x5ac85a));
        const a = (i / 6) * Math.PI * 2;
        leaf.position.set(Math.cos(a) * 0.08, 0.6, Math.sin(a) * 0.08);
        leaf.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
        g.add(leaf);
      }
      break;
    case "lamp":
      add(0.3, 0.05, 0.3, 0x3a3a3e, 0, 0, 0);
      add(0.05, 1.1, 0.05, 0x5a5a5e, 0, 0.05, 0);
      {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.32, 12, 1, true), glow(0xffe0a0, 0.9));
        shade.position.y = 1.25;
        g.add(shade);
        g.add(sphere(0.08, 0xfff4c8, 0, 1.15, 0, glow(0xfff4c8, 2)));
        const light = new THREE.PointLight(0xffc870, 2.5, 5);
        light.position.y = 1.2;
        g.add(light);
      }
      break;
    case "rug":
      add(1.8, 0.02, 1.2, 0xb83a3a, 0, 0.005, 0);
      add(1.5, 0.025, 0.9, 0xe8b04a, 0, 0.005, 0);
      add(1.2, 0.03, 0.6, 0xb83a3a, 0, 0.005, 0);
      break;
    case "bookshelf": {
      add(1.2, 1.6, 0.4, 0x7a4a2a, 0, 0, 0);
      const colors = [0xd84a4a, 0x4a7ad8, 0x4ab86a, 0xe8c84a, 0x9a5ad8, 0xe88a3a];
      for (let shelf = 0; shelf < 3; shelf++) {
        add(1.1, 0.05, 0.36, 0x5a341c, 0, 0.1 + shelf * 0.5, 0.03);
        let x = -0.48;
        for (let b = 0; x < 0.45; b++) {
          const w = 0.07 + ((b * 5 + shelf) % 3) * 0.03;
          add(w, 0.3 + ((b + shelf) % 3) * 0.05, 0.28, colors[(b + shelf * 2) % colors.length], x + w / 2, 0.15 + shelf * 0.5, 0.05);
          x += w + 0.015;
        }
      }
      break;
    }
    case "teddy":
      g.add(sphere(0.16, 0xa8723a, 0, 0.16, 0));
      g.add(sphere(0.12, 0xa8723a, 0, 0.4, 0.02));
      for (const x of [-0.09, 0.09]) g.add(sphere(0.045, 0x8a5a2a, x, 0.5, 0));
      g.add(sphere(0.05, 0xe8c89a, 0, 0.37, 0.12));
      for (const x of [-0.04, 0.04]) g.add(sphere(0.017, 0x1a1a1a, x, 0.43, 0.115));
      for (const x of [-0.14, 0.14]) g.add(sphere(0.06, 0xa8723a, x, 0.2, 0.06));
      add(0.2, 0.04, 0.06, 0xd84a6a, 0, 0.28, 0.08); // bow tie
      break;
    case "tv":
      add(1.1, 0.45, 0.45, 0x6a4a2a, 0, 0, 0);
      add(1.0, 0.6, 0.08, 0x1a1a1e, 0, 0.48, -0.1);
      {
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), glow(0x4ab8e8, 0.8));
        screen.position.set(0, 0.78, -0.055);
        screen.userData.tvScreen = true;
        g.add(screen);
      }
      break;
    case "tree": {
      add(0.3, 0.25, 0.3, 0xc8643a, 0, 0, 0);
      const bulbs = [0xff3a3a, 0xffd23a, 0x3a9aff, 0x3aff7a];
      [0.6, 0.45, 0.3].forEach((r, i) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 0.45, 10), mat(0x2f7a3a));
        cone.position.y = 0.45 + i * 0.3;
        g.add(cone);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + i;
          g.add(sphere(0.04, 0, Math.cos(a) * r * 0.8, 0.3 + i * 0.3, Math.sin(a) * r * 0.8, glow(bulbs[(k + i) % 4], 1.6)));
        }
      });
      g.add(sphere(0.08, 0, 0, 1.4, 0, glow(0xffd84a, 1.8)));
      break;
    }
    case "trophy":
      add(0.4, 0.3, 0.4, 0x3a2a1a, 0, 0, 0);
      add(0.08, 0.25, 0.08, 0xffc83a, 0, 0.3, 0);
      {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.1, 0.3, 14), mat(0xffc83a, { metalness: 0.7, roughness: 0.3 }));
        cup.position.y = 0.7;
        g.add(cup);
        for (const x of [-0.22, 0.22]) {
          const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 10), mat(0xffc83a, { metalness: 0.7, roughness: 0.3 }));
          handle.position.set(x, 0.72, 0);
          g.add(handle);
        }
      }
      break;
    case "fishbowl":
      add(0.4, 0.4, 0.4, 0x7a4a2a, 0, 0, 0);
      {
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mat(0x9ad8f0, { transparent: true, opacity: 0.35, roughness: 0.05 }));
        bowl.position.y = 0.6;
        g.add(bowl);
        const fish = sphere(0.05, 0xff8a2a, 0, 0.6, 0);
        fish.scale.set(1.4, 1, 0.7);
        fish.userData.bowlFish = true;
        g.add(fish);
      }
      break;
  }
  return g;
}
