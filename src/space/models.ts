// Star Rangers models: your spaceship, aliens, the space station, treasures and planets.

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
const sph = (r: number, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const ink = (g: THREE.BufferGeometry, c: number, s = 1.05) => inked(g, toon(c), s);

// --- Your ship ---------------------------------------------------------------------------------

export interface ShipPaint { name: string; emoji: string; cost: number; body: number; trim: number; glow: number }

export const SHIP_PAINTS: ShipPaint[] = [
  { name: "Ranger", emoji: "🚀", cost: 0, body: 0xf0f0f8, trim: 0x3a7ae8, glow: 0x6ad0ff },
  { name: "Fire Hawk", emoji: "🔥", cost: 60, body: 0xe8503a, trim: 0xffc040, glow: 0xffa040 },
  { name: "Mint Comet", emoji: "🍃", cost: 80, body: 0x7ae8b0, trim: 0x2a8a6a, glow: 0x8affc8 },
  { name: "Bubblegum", emoji: "🍬", cost: 100, body: 0xff8ac8, trim: 0x8a5ae8, glow: 0xff9ae8 },
  { name: "Night Owl", emoji: "🌙", cost: 150, body: 0x2a3050, trim: 0xc8c8ff, glow: 0xa08aff },
  { name: "Golden Star", emoji: "🌟", cost: 250, body: 0xffd040, trim: 0xffffff, glow: 0xfff0a0 },
];

export interface ShipKind {
  key: "ranger" | "zoomer" | "tank" | "twin";
  name: string;
  emoji: string;
  what: string;
  speed: number;
  hearts: number;
  rate: number; // seconds between shots
  dmg: number;
  shots: number;
  laser: number; // laser color
  laserSize: number;
}

export const SHIP_KINDS: ShipKind[] = [
  { key: "ranger", name: "Ranger", emoji: "🚀", what: "Good at everything. Twin lasers.", speed: 1, hearts: 0, rate: 0.17, dmg: 1, shots: 1, laser: 0x6ad0ff, laserSize: 1.6 },
  { key: "zoomer", name: "Zoomer", emoji: "⚡", what: "The FASTEST ship! Rapid lasers, but 3 fewer hearts.", speed: 1.4, hearts: -3, rate: 0.12, dmg: 1, shots: 1, laser: 0x8aff6a, laserSize: 1.3 },
  { key: "tank", name: "Tank", emoji: "🛡️", what: "Slow but SUPER tough (+6 hearts). Huge blasts do 4 damage.", speed: 0.78, hearts: 6, rate: 0.5, dmg: 4, shots: 1, laser: 0xffa040, laserSize: 3.4 },
  { key: "twin", name: "Twin-Star", emoji: "✨", what: "Shoots 3 lasers at once in a spread!", speed: 1, hearts: 0, rate: 0.28, dmg: 1, shots: 3, laser: 0xff7ad0, laserSize: 1.5 },
];

export interface ShipRig { root: THREE.Group; body: THREE.Group; flames: THREE.Mesh[]; shield: THREE.Mesh }

/** A chunky cartoon starfighter facing +z, about 6 m long. Each kind of ship has its own shape. */
export function buildShip(p: ShipPaint, kind: ShipKind = SHIP_KINDS[0]): ShipRig {
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 0, 0);
  const k = kind.key;
  const hull: [number, number, number] = k === "zoomer" ? [0.7, 0.5, 2.8] : k === "tank" ? [1.35, 0.95, 2.2] : [0.95, 0.65, 2.3];
  put(body, ink(sph(1), p.body), 0, 0, 0).scale.set(...hull);
  put(body, ink(new THREE.ConeGeometry(0.55, 1.2, 14), p.trim), 0, -0.05, hull[2] + 0.3, Math.PI / 2);
  // Cockpit glass with a little astronaut inside.
  put(body, ink(sph(0.42), 0xffffff, 1.04), 0, hull[1] - 0.15, 0.5);
  put(body, new THREE.Mesh(sph(0.18, 10, 8), glow(0x2a2a3a)), 0, hull[1] - 0.1, 0.82).scale.set(1.4, 0.8, 0.6);
  put(body, new THREE.Mesh(sph(0.62), new THREE.MeshToonMaterial({ color: 0x8ad8ff, transparent: true, opacity: 0.45 })), 0, hull[1] - 0.2, 0.6).scale.set(1, 0.85, 1.5);
  const engines: number[] = k === "tank" ? [-1.1, -0.4, 0.4, 1.1] : k === "zoomer" ? [0] : [-0.75, 0.75];
  for (const s of [-1, 1]) {
    if (k === "zoomer") {
      // Long thin swept-back wings.
      const w = put(body, ink(new THREE.BoxGeometry(3.2, 0.1, 0.9), p.body), s * 2.0, -0.05, -1.0, 0, s * 0.6, 0);
      put(w, ink(new THREE.BoxGeometry(0.6, 0.12, 0.95), p.trim), s * 1.4, 0, 0);
      put(w, new THREE.Mesh(sph(0.14, 8, 6), glow(p.glow)), s * 1.6, 0, 0.3);
    } else if (k === "tank") {
      // Short thick wings, armor plates and a big cannon.
      const w = put(body, ink(new THREE.BoxGeometry(2.0, 0.4, 2.2), p.body), s * 1.9, -0.2, -0.3);
      put(w, ink(new THREE.BoxGeometry(0.5, 0.6, 2.3), p.trim), s * 0.9, 0, 0);
      put(body, ink(new THREE.BoxGeometry(0.5, 0.5, 2.5), 0x5a5a6a), s * 1.2, 0.55, 0.4);
    } else if (k === "twin") {
      // Two side pods, each with a cannon.
      put(body, ink(new THREE.BoxGeometry(2.2, 0.16, 1.6), p.body), s * 1.3, -0.1, -0.4);
      put(body, ink(sph(0.6, 12, 8), p.trim), s * 2.5, -0.1, 0).scale.set(1, 1, 3);
      put(body, ink(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8), 0x5a5a6a), s * 2.5, -0.1, 2.0, Math.PI / 2);
      put(body, new THREE.Mesh(sph(0.16, 8, 6), glow(p.glow)), s * 2.5, 0.5, 0);
    } else {
      // Swept wings with glowing tips.
      const w = put(body, ink(new THREE.BoxGeometry(2.6, 0.16, 1.4), p.body), s * 1.8, -0.1, -0.3, 0, s * 0.35, s * -0.08);
      put(w, ink(new THREE.BoxGeometry(0.8, 0.18, 1.45), p.trim), s * 1.0, 0, 0);
      put(w, new THREE.Mesh(sph(0.16, 8, 6), glow(p.glow)), s * 1.35, 0, 0.5);
    }
  }
  if (k === "tank") put(body, ink(new THREE.CylinderGeometry(0.35, 0.45, 2.6, 10), 0x4a4a58), 0, 1.0, 1.0, Math.PI / 2);
  for (const x of engines) put(body, ink(new THREE.CylinderGeometry(0.35, 0.42, 1.6, 12), p.trim), x, -0.15, -hull[2] + 0.7, Math.PI / 2);
  put(body, ink(new THREE.BoxGeometry(0.15, 1.1, 1.2), p.trim), 0, hull[1] + 0.05, -1.6, -0.3);
  const flames: THREE.Mesh[] = [];
  for (const x of engines) flames.push(put(body, new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 10), glow(p.glow, 0.85)), x, -0.15, -hull[2] - 0.8, -Math.PI / 2));
  const shield = put(root, new THREE.Mesh(sph(k === "tank" ? 4.8 : 4, 20, 14), glow(0x8ad8ff, 0.22)), 0, 0, 0);
  shield.visible = false;
  root.traverse((o) => ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).castShadow = true)));
  return { root, body, flames, shield };
}

// --- Aliens -----------------------------------------------------------------------------------

function alien(parent: THREE.Object3D, y: number, s = 1) {
  const g = put(parent, new THREE.Group(), 0, y, 0);
  g.scale.setScalar(s);
  put(g, ink(sph(0.6), 0x7ae84a), 0, 0, 0).scale.set(1, 1.1, 0.95);
  for (const x of [-1, 1]) {
    put(g, new THREE.Mesh(sph(0.2, 10, 8), glow(0x1a1a24)), x * 0.24, 0.1, 0.48).scale.set(1, 1.4, 0.6);
    put(g, new THREE.Mesh(sph(0.06, 6, 4), glow(0xffffff)), x * 0.2, 0.2, 0.58);
    put(g, ink(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4), 0x7ae84a), x * 0.25, 0.75, 0, 0, 0, x * -0.3);
    put(g, new THREE.Mesh(sph(0.09, 8, 6), glow(0xffe040)), x * 0.33, 1.0, 0);
  }
  return g;
}

/** A flying saucer with a little green alien. */
export function buildSaucer(color = 0x9a8ac8): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(3, 24, 10), color, 1.03), 0, 0, 0).scale.set(1, 0.28, 1);
  put(g, ink(sph(1.6, 16, 8), 0x6a5a9a), 0, -0.5, 0).scale.set(1, 0.4, 1);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    put(g, new THREE.Mesh(sph(0.18, 8, 6), glow(k % 2 ? 0xffe040 : 0x6affb0)), Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7);
  }
  alien(g, 0.9, 0.9);
  put(g, new THREE.Mesh(sph(1.3, 16, 10, ), new THREE.MeshToonMaterial({ color: 0xb8f0ff, transparent: true, opacity: 0.4 })), 0, 0.7, 0).scale.set(1, 0.9, 1);
  return g;
}

/** An angry little alien fighter that chases you. */
export function buildFighter(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(new THREE.ConeGeometry(1.1, 3.4, 4), 0xc8403a), 0, 0, 0.4, Math.PI / 2, 0, Math.PI / 4).scale.set(1, 1, 0.5);
  for (const s of [-1, 1]) {
    put(g, ink(new THREE.BoxGeometry(2.2, 0.12, 1.1), 0x8a2a2a), s * 1.3, 0, -0.6, 0, s * -0.5, 0);
    put(g, new THREE.Mesh(sph(0.2, 8, 6), glow(0xd040ff)), s * 0.35, 0.25, 1.0);
  }
  put(g, new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 8), glow(0xd040ff, 0.85)), 0, 0, -1.7, -Math.PI / 2);
  return g;
}

export interface BigShipRig { root: THREE.Group; cores: THREE.Mesh[]; spin: THREE.Object3D }

/** The Alien Warship mini boss: a long hull with glowing turrets. */
export function buildWarship(): BigShipRig {
  const root = new THREE.Group();
  put(root, ink(sph(1, 24, 14), 0x5a4a7a, 1.02), 0, 0, 0).scale.set(7, 5, 24);
  put(root, ink(new THREE.ConeGeometry(5, 12, 8), 0x3a3050, 1.02), 0, 0, 27, Math.PI / 2);
  for (const s of [-1, 1]) put(root, ink(new THREE.BoxGeometry(14, 1, 10), 0x4a3a6a), s * 12, 0, -6, 0, s * 0.3, 0);
  const cores: THREE.Mesh[] = [];
  for (const [x, y, z] of [[0, 5, 8], [0, 5, -8], [7, 0, 0], [-7, 0, 0]]) cores.push(put(root, new THREE.Mesh(sph(1.8, 14, 10), glow(0xff4060)), x, y, z));
  for (const s of [-1, 1]) put(root, new THREE.Mesh(new THREE.ConeGeometry(2.5, 8, 10), glow(0xd040ff, 0.8)), s * 3, 0, -27, -Math.PI / 2);
  alien(root, 6, 2).position.z = 16;
  const spin = put(root, new THREE.Group(), 0, 0, 0);
  return { root, cores, spin };
}

/** The giant Alien Mothership, the final boss. Three glowing cores underneath. */
export function buildMothership(): BigShipRig {
  const root = new THREE.Group();
  const spin = put(root, new THREE.Group(), 0, 0, 0);
  put(spin, ink(sph(50, 40, 14), 0x4a3a6a, 1.01), 0, 0, 0).scale.set(1, 0.22, 1);
  put(spin, ink(sph(22, 28, 12), 0x6a5a9a), 0, 8, 0).scale.set(1, 0.6, 1);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    put(spin, new THREE.Mesh(sph(1.4, 8, 6), glow(k % 2 ? 0xffe040 : 0xd040ff)), Math.cos(a) * 46, 0, Math.sin(a) * 46);
    put(spin, ink(new THREE.ConeGeometry(2.5, 10, 6), 0x3a2a50), Math.cos(a) * 52, 0, Math.sin(a) * 52, 0, 0, 0).rotation.set(0, -a, -Math.PI / 2);
  }
  put(spin, new THREE.Mesh(sph(16, 20, 12), new THREE.MeshToonMaterial({ color: 0xb8f0ff, transparent: true, opacity: 0.35 })), 0, 14, 0).scale.set(1, 0.6, 1);
  alien(spin, 14, 7);
  const cores: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    cores.push(put(root, new THREE.Mesh(sph(5, 18, 12), glow(0xff4060)), Math.cos(a) * 24, -10, Math.sin(a) * 24));
  }
  return { root, cores, spin };
}

/** A lost little astronaut floating in space, waving for help. */
export function buildAstronaut(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(0.8), 0xffffff), 0, 0, 0).scale.set(1, 1.1, 0.9);
  put(g, ink(sph(0.7), 0xffffff), 0, 1.2, 0);
  put(g, new THREE.Mesh(sph(0.5, 14, 10), glow(0x3a6ae8)), 0, 1.25, 0.32).scale.set(1, 0.8, 0.6);
  put(g, new THREE.Mesh(sph(0.12, 8, 6), glow(0xffffff)), -0.15, 1.4, 0.6);
  put(g, ink(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 4), 0xc8c8d0), 0.3, 2.0, 0);
  put(g, new THREE.Mesh(sph(0.12, 8, 6), glow(0xff4060)), 0.3, 2.3, 0);
  put(g, ink(new THREE.BoxGeometry(0.9, 1, 0.4), 0xd8d8e0), 0, 0.2, -0.75);
  for (const s of [-1, 1]) put(g, ink(new THREE.CapsuleGeometry(0.22, 0.6, 4, 8), 0xffffff), s * 0.95, 0.4, 0, 0, 0, s * 0.9).name = s > 0 ? "arm" : "";
  return g;
}

// --- Treasures and places ------------------------------------------------------------------------

export function buildCrystal(): THREE.Mesh {
  const m = inked(new THREE.OctahedronGeometry(1), toon(0x6ae8ff, { emissive: 0x2aa8e8, emissiveIntensity: 0.5 }), 1.12);
  m.scale.set(0.8, 1.3, 0.8);
  return m;
}

/** A glowing golden Star Shard, the prize for each planet mission. */
export function buildShard(): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) put(g, ink(new THREE.OctahedronGeometry(2.2), 0xffd040, 1.06), 0, 0, 0, 0, (k * Math.PI) / 3, 0).scale.set(0.4, 1.4, 0.4);
  put(g, new THREE.Mesh(sph(1, 12, 8), glow(0xfff4c0)), 0, 0, 0);
  const halo = put(g, new THREE.Mesh(new THREE.RingGeometry(3, 3.8, 32), glow(0xffe070, 0.5)), 0, 0, 0);
  halo.name = "halo";
  return g;
}

export function buildRing(): THREE.Mesh {
  return new THREE.Mesh(new THREE.TorusGeometry(9, 0.8, 10, 40), toon(0x6affb0, { emissive: 0x20a060, emissiveIntensity: 0.5 }));
}

/** Your home space station: heal here and visit the shop. */
export function buildStation(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(new THREE.TorusGeometry(26, 3, 12, 40), 0xd8d8e8, 1.02), 0, 0, 0, Math.PI / 2);
  put(g, ink(new THREE.CylinderGeometry(7, 7, 22, 20), 0xc8c8d8), 0, 0, 0);
  put(g, ink(sph(8, 20, 12), 0x3a7ae8), 0, 11, 0).scale.set(1, 0.6, 1);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    put(g, ink(new THREE.CylinderGeometry(1, 1, 20, 8), 0xa8a8b8), Math.cos(a) * 15, 0, Math.sin(a) * 15, 0, -a, Math.PI / 2);
    put(g, ink(new THREE.BoxGeometry(14, 0.4, 7), 0x2a4ab8), Math.cos(a + Math.PI / 4) * 42, 0, Math.sin(a + Math.PI / 4) * 42, 0, -a - Math.PI / 4, 0);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    put(g, new THREE.Mesh(sph(0.8, 8, 6), glow(k % 2 ? 0xffe040 : 0x6ad0ff)), Math.cos(a) * 26, 3.2, Math.sin(a) * 26);
  }
  const beacon = put(g, new THREE.Mesh(sph(2, 12, 8), glow(0x6affb0)), 0, 18, 0);
  beacon.name = "beacon";
  return g;
}

/** A glowing dot texture for lasers, explosions and sparkles. */
export const SPARK_TEX = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.3, "rgba(255,255,255,0.6)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
