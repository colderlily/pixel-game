// Pirate Seas models: ships, islands, palm trees, treasure, the port and the Sea Serpent.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}

export interface ShipPaint { name: string; emoji: string; cost: number; hull: number; trim: number; sail: number; flag: number }
export const PAINTS: ShipPaint[] = [
  { name: "Old Oak", emoji: "🪵", cost: 0, hull: 0x8a5a30, trim: 0xe8c060, sail: 0xf4ecd8, flag: 0x1a1a2a },
  { name: "Royal Blue", emoji: "💙", cost: 60, hull: 0x2a4a8a, trim: 0xffd84a, sail: 0xffffff, flag: 0x2a6ae8 },
  { name: "Sea Green", emoji: "💚", cost: 80, hull: 0x2a7a5a, trim: 0xf4ecd8, sail: 0xd8f8e0, flag: 0x1a5a3a },
  { name: "Sunset", emoji: "🧡", cost: 120, hull: 0xc8502a, trim: 0xffe060, sail: 0xffd8a0, flag: 0xe8402a },
  { name: "Ghost Ship", emoji: "👻", cost: 160, hull: 0x3a3a4a, trim: 0x8affd8, sail: 0x9ad8c8, flag: 0x1a1a1a },
  { name: "Golden Galleon", emoji: "👑", cost: 260, hull: 0xd8a020, trim: 0xfff4c0, sail: 0xfff8e8, flag: 0xc8302a },
];

export interface ShipRig { root: THREE.Group; body: THREE.Group; sails: THREE.Mesh[]; flag: THREE.Mesh }

/** A hull shaped like a boat: pointy at the front (+z), flat at the back. */
function hullGeo(w: number, h: number, l: number) {
  const g = new THREE.BoxGeometry(w, h, l, 4, 2, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    const y = p.getY(i), z = p.getZ(i);
    const bow = Math.max(0, (z - l * 0.15) / (l * 0.35));
    x *= 1 - Math.min(1, bow) ** 1.6 * 0.95;
    if (y < 0) x *= 0.62;
    p.setXYZ(i, x, y + (bow > 0 ? bow * bow * 0.4 : 0) + (z < -l * 0.4 ? 0.25 : 0), z);
  }
  g.computeVertexNormals();
  return g;
}

/** A sail that puffs out with the wind. */
function sailGeo(w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h, 8, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2);
    p.setZ(i, (1 - x * x) * (1 - y * y * 0.5) * w * 0.18);
  }
  g.computeVertexNormals();
  return g;
}

/** A pirate ship. size 1 = your ship. Faces +z. */
export function buildShip(p: ShipPaint, size = 1, masts = 2): ShipRig {
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 0, 0);
  const s = size;
  put(body, inked(hullGeo(4 * s, 2.2 * s, 11 * s), toon(p.hull), 1.03), 0, 0.3 * s, 0);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(3.6 * s, 0.15 * s, 8 * s), toon(0xc8a070)), 0, 1.35 * s, -0.6 * s);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(4.05 * s, 0.25 * s, 7 * s), toon(p.trim)), 0, 0.9 * s, -0.8 * s);
  // The captain's cabin at the back.
  put(body, inked(new THREE.BoxGeometry(3.4 * s, 1.6 * s, 2.4 * s), toon(p.hull), 1.03), 0, 2.1 * s, -4 * s);
  put(body, new THREE.Mesh(new THREE.BoxGeometry(3.6 * s, 0.2 * s, 2.6 * s), toon(p.trim)), 0, 2.95 * s, -4 * s);
  for (const x of [-0.9, 0.9]) put(body, new THREE.Mesh(new THREE.BoxGeometry(0.6 * s, 0.6 * s, 0.1), glow(0xffd880)), x * s, 2.2 * s, -5.25 * s);
  // Cannons on both sides.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const c = put(body, inked(new THREE.CylinderGeometry(0.22 * s, 0.28 * s, 1 * s, 10), toon(0x2a2a30)), side * 2.05 * s, 1.25 * s, (1.2 - k * 1.8) * s, 0, 0, Math.PI / 2);
      c.position.x += side * 0.2 * s;
    }
  }
  // Masts and sails.
  const sails: THREE.Mesh[] = [];
  const mastZ = masts === 1 ? [0.6] : masts === 2 ? [1.6, -1.4] : [2.6, 0.2, -2.2];
  mastZ.forEach((z, i) => {
    const h = (i === 0 && masts > 1 ? 8.5 : 9.5) * s;
    put(body, inked(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, h, 8), toon(0x6a4020)), 0, 1.4 * s + h / 2, z * s);
    put(body, new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 4.6 * s, 6), toon(0x6a4020)), 0, 1.4 * s + h * 0.85, z * s + 0.1, 0, 0, Math.PI / 2);
    const sail = put(body, new THREE.Mesh(sailGeo(4.2 * s, h * 0.6), toon(p.sail, { side: THREE.DoubleSide })), 0, 1.4 * s + h * 0.52, z * s + 0.15 * s);
    sails.push(sail);
    put(body, new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.3 * s, 0.4 * s, 10), toon(0x6a4020)), 0, 1.4 * s + h + 0.1, z * s);
  });
  // The flag on top.
  const top = 1.4 * s + 9.5 * s + (masts === 1 ? 0 : 0);
  const flag = put(body, new THREE.Mesh(new THREE.PlaneGeometry(1.8 * s, 1.1 * s, 6, 1), toon(p.flag, { side: THREE.DoubleSide })), 0, top + 0.5 * s, mastZ[mastZ.length - 1] * s - 0.95 * s, 0, Math.PI / 2);
  put(flag, new THREE.Mesh(new THREE.CircleGeometry(0.28 * s, 14), toon(0xffffff, { side: THREE.DoubleSide })), 0, 0.05 * s, 0.01);
  // Bowsprit.
  put(body, inked(new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 3.5 * s, 6), toon(0x6a4020)), 0, 2 * s, 6.2 * s, Math.PI / 2 - 0.35);
  return { root, body, sails, flag };
}

/** A sandy island with a grassy hill and palm trees. */
export function buildIsland(r: number, seed: number, palms = true): THREE.Group {
  const g = new THREE.Group();
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const sand = new THREE.CylinderGeometry(r, r * 1.15, 4, 28, 1);
  const sp = sand.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const a = Math.atan2(sp.getZ(i), sp.getX(i)), k = 1 + Math.sin(a * 3 + seed) * 0.08 + Math.sin(a * 5 + seed * 2) * 0.05;
    sp.setX(i, sp.getX(i) * k);
    sp.setZ(i, sp.getZ(i) * k);
  }
  sand.computeVertexNormals();
  put(g, inked(sand, toon(0xf4d89a), 1.01), 0, -0.6, 0);
  const hill = put(g, inked(new THREE.SphereGeometry(r * 0.7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x5ab84a), 1.02), 0, 1.3, 0);
  hill.scale.set(1, 0.28 + rnd() * 0.2, 1);
  for (let i = 0; i < Math.floor(r / 6); i++) {
    const a = rnd() * Math.PI * 2, d = r * (0.75 + rnd() * 0.25);
    put(g, inked(new THREE.DodecahedronGeometry(0.8 + rnd() * 1.4, 0), toon(0x9a9aa8)), Math.cos(a) * d, 1.2, Math.sin(a) * d, rnd(), rnd(), rnd());
  }
  if (palms) {
    for (let i = 0; i < Math.max(2, Math.floor(r / 5)); i++) {
      const a = rnd() * Math.PI * 2, d = r * (0.2 + rnd() * 0.5);
      const p = buildPalm(0.9 + rnd() * 0.5);
      p.rotation.y = rnd() * 6;
      put(g, p, Math.cos(a) * d, 1.4, Math.sin(a) * d);
      p.rotation.y = rnd() * 6;
    }
  }
  return g;
}

export function buildPalm(s = 1): THREE.Group {
  const g = new THREE.Group();
  let x = 0, y = 0;
  for (let k = 0; k < 6; k++) {
    put(g, inked(new THREE.CylinderGeometry(0.28 * s, 0.34 * s, 1.3 * s, 8), toon(k % 2 ? 0x9a6a3a : 0x8a5a30)), x, y + 0.65 * s, 0, 0, 0, -0.08 * k);
    x += 0.12 * s * k;
    y += 1.2 * s;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = put(g, inked(new THREE.ConeGeometry(0.5 * s, 3.2 * s, 4), toon(0x3aa84a)), x + Math.cos(a) * 1.2 * s, y + 0.1, Math.sin(a) * 1.2 * s, 0, -a, Math.PI / 2 + 0.5);
    leaf.scale.set(1, 1, 0.25);
  }
  for (let i = 0; i < 3; i++) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 8, 6), toon(0x6a4a2a)), x + Math.cos(i * 2) * 0.3, y - 0.2, Math.sin(i * 2) * 0.3);
  return g;
}

/** The home port: a dock, cozy houses and a lighthouse. */
export function buildPort(): THREE.Group {
  const g = buildIsland(34, 7, false);
  const wood = toon(0x9a6a3a);
  put(g, inked(new THREE.BoxGeometry(6, 0.5, 26), wood), 0, 1.3, 40);
  for (let k = 0; k < 6; k++) for (const x of [-2.6, 2.6]) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 4, 6), wood), x, -0.5, 30 + k * 4.4);
  const houses: Array<[number, number, number]> = [[-12, 8, 0xe86a5a], [-4, 14, 0x5a9ae8], [8, 10, 0xffd84a], [14, -2, 0x6ac88a], [-14, -6, 0xc88ae8]];
  for (const [x, z, roof] of houses) {
    put(g, inked(new THREE.BoxGeometry(6, 4.5, 5), toon(0xf4ecd8)), x, 3.6, z);
    const r = put(g, inked(new THREE.ConeGeometry(4.6, 3, 4), toon(roof)), x, 7.3, z, 0, Math.PI / 4);
    r.scale.set(1, 1, 0.8);
    put(g, new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 0.1), toon(0x6a4020)), x, 2.4, z + 2.55);
    put(g, new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), glow(0xffd880)), x + 1.8, 4, z + 2.55);
  }
  // Lighthouse.
  const lh = put(g, new THREE.Group(), 4, 1.3, -16);
  for (let k = 0; k < 5; k++) put(lh, inked(new THREE.CylinderGeometry(2.4 - k * 0.25, 2.6 - k * 0.25, 3.4, 16), toon(k % 2 ? 0xe83a3a : 0xffffff)), 0, 1.7 + k * 3.4, 0);
  put(lh, new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2, 12), glow(0xfff0a0)), 0, 18.2, 0);
  put(lh, inked(new THREE.ConeGeometry(1.8, 2, 12), toon(0xe83a3a)), 0, 20.2, 0);
  for (const pal of [[-20, 14], [18, 14], [-8, -20]]) put(g, buildPalm(1.2), pal[0], 1.3, pal[1]);
  return g;
}

/** A big red X where treasure is buried. */
export function buildX(): THREE.Group {
  const g = new THREE.Group();
  for (const a of [Math.PI / 4, -Math.PI / 4]) put(g, new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.15, 0.9), glow(0xe8302a)), 0, 0, 0, 0, a);
  return g;
}

export function buildChest(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.BoxGeometry(1.6, 1, 1.1), toon(0x8a5a30)), 0, 0.5, 0);
  put(g, inked(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 12, 1, false, 0, Math.PI), toon(0x9a6a3a)), 0, 1, 0, 0, 0, Math.PI / 2);
  put(g, new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.2, 1.15), toon(0xffc830)), 0, 0.95, 0);
  put(g, new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.1), toon(0xffc830)), 0, 0.85, 0.58);
  return g;
}

export function buildBarrel(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 12), toon(0x9a6a3a)), 0, 0, 0);
  for (const y of [-0.45, 0.45]) put(g, new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 6, 16), toon(0x5a5a60)), 0, y, 0, Math.PI / 2);
  put(g, new THREE.Mesh(new THREE.OctahedronGeometry(0.35), glow(0xffd84a)), 0, 1.2, 0);
  return g;
}

export interface SerpentRig { head: THREE.Group; jaw: THREE.Object3D; segs: THREE.Group[] }

/** A giant sea serpent: a head and a long chain of body pieces. */
export function buildSerpent(n = 16): SerpentRig {
  const green = toon(0x2a9a7a), belly = toon(0xd8e88a), fin = toon(0xc84a6a);
  const head = new THREE.Group();
  put(head, inked(new THREE.SphereGeometry(3.2, 20, 14), green), 0, 0, 0).scale.set(1, 0.85, 1.4);
  const jaw = put(head, new THREE.Group(), 0, -1.2, 1);
  put(jaw, inked(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), belly), 0, 0.4, 1.5).scale.set(1, 0.6, 1.3);
  for (let k = 0; k < 6; k++) put(head, new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.8, 5), toon(0xffffff)), -1.6 + k * 0.64, -1.0, 3.6, Math.PI);
  for (const s of [-1, 1]) {
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), toon(0xffe040, { emissive: 0xc89a00, emissiveIntensity: 0.6 })), s * 1.7, 1.2, 2.6);
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), toon(0x1a1a1a)), s * 1.85, 1.25, 3.25).scale.set(0.5, 1, 0.5);
    put(head, inked(new THREE.ConeGeometry(0.6, 3, 8), fin), s * 1.5, 2.6, -1.4, -0.7, 0, s * 0.4);
  }
  put(head, inked(new THREE.ConeGeometry(0.5, 2.6, 6), fin), 0, 3, -0.5, -0.5);
  const segs: THREE.Group[] = [];
  for (let i = 0; i < n; i++) {
    const r = 2.6 * (1 - (i / n) * 0.6);
    const sg = new THREE.Group();
    put(sg, inked(new THREE.SphereGeometry(r, 14, 10), i % 2 ? green : toon(0x2a8a6a)), 0, 0, 0);
    put(sg, inked(new THREE.ConeGeometry(r * 0.35, r * 1.2, 6), fin), 0, r * 0.95, 0, -0.4);
    segs.push(sg);
  }
  return { head, jaw, segs };
}
