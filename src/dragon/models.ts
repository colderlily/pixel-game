// Dragon Sky models: your dragon, goblin balloons and gliders, the Thunder Zeppelin, gems, eggs, rings and the world bits.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { glow, inked, toon } from "../sprout/look";

/** Merge a model's parts into one mesh per material so lots of them can be on screen at once. */
export function bake(g: THREE.Object3D): THREE.Group {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshBasicMaterial;
    const key = `${mat.type}|${mat.color?.getHex()}|${mat.opacity}|${mat.side}|${(mat as unknown as THREE.MeshToonMaterial).emissive?.getHex() ?? ""}`;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== "position" && k !== "normal") geo.deleteAttribute(k);
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (!groups.has(key)) groups.set(key, { mat, geos: [] });
    groups.get(key)!.geos.push(geo);
  });
  const out = new THREE.Group();
  for (const { mat, geos } of groups.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geos)!, mat);
    mesh.castShadow = !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
const sph = (r: number, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const ink = (g: THREE.BufferGeometry, c: number, s = 1.06) => inked(g, toon(c), s);

// --- Your dragon -----------------------------------------------------------------------------

export interface DragonSkin { name: string; emoji: string; cost: number; body: number; belly: number; wing: number; horn: number }

export const DRAGON_SKINS: DragonSkin[] = [
  { name: "Natural", emoji: "🌈", cost: 0, body: 0xe8503a, belly: 0xffd27a, wing: 0xff9a5a, horn: 0xfff0c8 },
  { name: "Ocean", emoji: "🌊", cost: 40, body: 0x3a8ae8, belly: 0xbff0ff, wing: 0x6ad0f0, horn: 0xffffff },
  { name: "Forest", emoji: "🌿", cost: 60, body: 0x4aa84a, belly: 0xe8f0a0, wing: 0x9ad860, horn: 0xfff0c8 },
  { name: "Bubblegum", emoji: "🍬", cost: 80, body: 0xf080b8, belly: 0xfff0f8, wing: 0xb890f0, horn: 0xffffff },
  { name: "Royal", emoji: "👑", cost: 120, body: 0x7a48c8, belly: 0xffd860, wing: 0xc08af0, horn: 0xffd860 },
  { name: "Frost", emoji: "❄️", cost: 150, body: 0xbfe8ff, belly: 0xffffff, wing: 0x8ac8f0, horn: 0x6ab0e8 },
  { name: "Shadow", emoji: "🌑", cost: 200, body: 0x2f2f45, belly: 0x8a6ae8, wing: 0x4a3a7a, horn: 0xe8e0ff },
  { name: "Golden Legend", emoji: "🌟", cost: 300, body: 0xffc830, belly: 0xfff4c0, wing: 0xffe680, horn: 0xffffff },
];

export interface DragonKind {
  key: "fire" | "ice" | "storm" | "water" | "grass";
  name: string;
  emoji: string;
  what: string;
  speed: number; // how fast it flies
  rate: number; // time between shots (bigger is slower)
  dmg: number; // damage per shot
  shots: number; // shots at once
  shotSpeed: number;
  shotSize: number;
  shotColor: number;
  core: number;
  hearts: number; // extra (or fewer) hearts
  block: number; // chance to shrug off a hit
  colors: { body: number; belly: number; wing: number; horn: number };
  shape: [number, number, number];
  wings: number;
  tail: number;
}

export const DRAGON_KINDS: DragonKind[] = [
  { key: "fire", name: "Fire Dragon", emoji: "🔥", what: "Good at everything. Shoots fireballs.", speed: 1, rate: 1, dmg: 1, shots: 1, shotSpeed: 95, shotSize: 3.2, shotColor: 0xffa030, core: 0xfff0a0, hearts: 0, block: 0,
    colors: { body: 0xe8503a, belly: 0xffd27a, wing: 0xff9a5a, horn: 0xfff0c8 }, shape: [0.9, 0.8, 1.25], wings: 1, tail: 6 },
  { key: "ice", name: "Ice Dragon", emoji: "❄️", what: "Shoots 3 ice shards at once, but a bit slower.", speed: 0.95, rate: 1.3, dmg: 1, shots: 3, shotSpeed: 100, shotSize: 2.4, shotColor: 0x8ad8ff, core: 0xffffff, hearts: 0, block: 0,
    colors: { body: 0xa8dcff, belly: 0xffffff, wing: 0x6ab8f0, horn: 0xe8f8ff }, shape: [0.82, 0.75, 1.3], wings: 1.05, tail: 7 },
  { key: "storm", name: "Lightning Dragon", emoji: "⚡", what: "The FASTEST! Rapid electric lightning bolts. But 1 less heart.", speed: 1.28, rate: 0.55, dmg: 1, shots: 1, shotSpeed: 150, shotSize: 2.2, shotColor: 0xfff060, core: 0xffffff, hearts: -1, block: 0,
    colors: { body: 0x3a3a7a, belly: 0xffe060, wing: 0x6a6ae8, horn: 0xffe060 }, shape: [0.78, 0.7, 1.38], wings: 1.25, tail: 8 },
  { key: "water", name: "Water Dragon", emoji: "🌊", what: "Big water splashes hit everything nearby. Can skim on the sea without getting hurt!", speed: 1, rate: 1.4, dmg: 2, shots: 1, shotSpeed: 85, shotSize: 3.8, shotColor: 0x3a9aff, core: 0xc8f0ff, hearts: 0, block: 0,
    colors: { body: 0x2a7ad8, belly: 0x9ae0ff, wing: 0x4ac0e8, horn: 0xe0f8ff }, shape: [0.88, 0.8, 1.3], wings: 1.1, tail: 7 },
  { key: "grass", name: "Grass Dragon", emoji: "🌿", what: "Thorny seeds do 2 damage, and it slowly heals you while you fly!", speed: 0.95, rate: 1.2, dmg: 2, shots: 1, shotSpeed: 90, shotSize: 2.8, shotColor: 0x7aff4a, core: 0x3a8a2a, hearts: 0, block: 0,
    colors: { body: 0x4aa83a, belly: 0xe8f0a0, wing: 0x8ad850, horn: 0xffb0d0 }, shape: [0.95, 0.85, 1.22], wings: 0.95, tail: 6 },
];

export interface DragonRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  tail: THREE.Group[];
}

/** A cute chubby dragon facing +z. About 4 m long. */
export function buildDragon(paint: DragonSkin, kind: DragonKind = DRAGON_KINDS[0]): DragonRig {
  const skin = paint === DRAGON_SKINS[0] ? kind.colors : paint;
  const root = new THREE.Group();
  const body = put(root, new THREE.Group(), 0, 0, 0);
  put(body, ink(sph(1), skin.body), 0, 0, 0).scale.set(...kind.shape);
  put(body, ink(sph(0.85), skin.belly, 1.03), 0, -0.2, 0.08).scale.set(0.75, 0.65, 1.1);
  // Back spikes.
  for (let k = 0; k < 5; k++) {
    const y = kind.shape[1] - 0.02 - k * 0.04, z = 0.7 - k * 0.45;
    if (kind.key === "ice") put(body, inked(new THREE.OctahedronGeometry(0.22 - k * 0.02), toon(skin.horn, { emissive: 0x4ab0ff, emissiveIntensity: 0.3 })), 0, y + 0.1, z).scale.set(0.6, 1.6, 0.6);
    else if (kind.key === "water") put(body, ink(new THREE.ConeGeometry(0.3 - k * 0.03, 0.55, 3), skin.wing), 0, y, z - 0.1, -0.6).scale.set(0.25, 1, 1);
    else if (kind.key === "grass") put(body, ink(new THREE.SphereGeometry(0.28 - k * 0.025, 8, 6), skin.wing), 0, y + 0.08, z, -0.5).scale.set(0.35, 0.9, 1.4);
    else put(body, ink(new THREE.ConeGeometry(0.16 - k * 0.015, 0.4, 6), skin.horn), 0, y, z, -0.35);
  }
  // Glowing lightning stripes on the Storm Dragon.
  if (kind.key === "storm") for (let k = 0; k < 4; k++) put(body, new THREE.Mesh(new THREE.TorusGeometry(0.76 - Math.abs(k - 1.5) * 0.08, 0.05, 6, 20), glow(0xfff060)), 0, 0, 0.6 - k * 0.4).scale.set(1, 0.92, 1);
  // Water drops on the Water Dragon, and flowers on the Grass Dragon.
  if (kind.key === "water") for (const sx of [-1, 1]) put(body, new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(0xc8f0ff, 0.85)), sx * 0.75, 0.3, 0.3);
  if (kind.key === "grass") for (const [x, z] of [[0.55, 0.4], [-0.6, -0.1], [0.45, -0.6]]) {
    for (let k = 0; k < 5; k++) put(body, new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), toon(0xff8ab8)), x + Math.cos(k * 1.26) * 0.11, 0.55, z + Math.sin(k * 1.26) * 0.11);
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), toon(0xffe040)), x, 0.58, z);
  }
  // Stubby legs, tucked up for flying.
  for (const [x, z] of [[0.5, 0.6], [-0.5, 0.6], [0.5, -0.6], [-0.5, -0.6]]) put(body, ink(sph(0.26, 10, 8), skin.body), x, -0.62, z).scale.set(1, 0.8, 1.3);
  // Neck and head.
  put(body, ink(new THREE.CylinderGeometry(0.3, 0.42, 1.0, 10), skin.body), 0, 0.45, 1.05, 0.75);
  const head = put(body, new THREE.Group(), 0, 0.95, 1.55);
  put(head, ink(sph(0.58), skin.body), 0, 0, 0).scale.set(0.95, 0.85, 1.05);
  put(head, ink(sph(0.4), skin.body), 0, -0.08, 0.5).scale.set(0.9, 0.62, 1.0);
  for (const s of [-1, 1]) {
    put(head, new THREE.Mesh(sph(0.05, 6, 4), glow(0x3a1a1a)), s * 0.13, 0.03, 0.88);
    put(head, ink(sph(0.19, 12, 10), 0xffffff, 1.08), s * 0.27, 0.16, 0.36);
    put(head, new THREE.Mesh(sph(0.11, 10, 8), glow(0x1a1a2a)), s * 0.29, 0.17, 0.5);
    put(head, new THREE.Mesh(sph(0.04, 6, 4), glow(0xffffff)), s * 0.25, 0.22, 0.58);
    put(head, new THREE.Mesh(sph(0.1, 8, 6), glow(0xff8aa0, 0.55)), s * 0.4, -0.12, 0.38).scale.set(1, 0.6, 0.4);
    const hornLen = kind.key === "ice" ? 0.8 : kind.key === "grass" ? 0.35 : kind.key === "storm" ? 0.65 : 0.5;
    put(head, ink(new THREE.ConeGeometry(kind.key === "grass" ? 0.14 : 0.1, hornLen, 8), skin.horn), s * 0.24, 0.45 + hornLen * 0.06, -0.18, -0.6, 0, s * -0.25);
    put(head, ink(new THREE.ConeGeometry(0.12, 0.3, 6), skin.wing), s * 0.5, 0.2, -0.15, 0, 0, s * -1.2).scale.set(1, 1, 0.4);
  }
  const jaw = put(head, new THREE.Group(), 0, -0.26, 0.2);
  put(jaw, ink(sph(0.33, 12, 8, ), skin.belly, 1.05), 0, 0, 0.25).scale.set(0.85, 0.35, 1.0);
  // Wings.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25);
  shape.quadraticCurveTo(1.4, 0.7, 2.9, 0.3);
  shape.lineTo(2.4, -0.35);
  shape.quadraticCurveTo(2.0, -0.6, 1.75, -0.55);
  shape.quadraticCurveTo(1.35, -1.25, 0.95, -0.95);
  shape.quadraticCurveTo(0.55, -1.45, 0.1, -1.0);
  shape.lineTo(0, 0.25);
  const wingGeo = new THREE.ShapeGeometry(shape, 10);
  wingGeo.rotateX(-Math.PI / 2);
  const wingMat = toon(skin.wing, { side: THREE.DoubleSide });
  const wing = (s: number) => {
    const g = put(body, new THREE.Group(), s * 0.6, 0.45, 0.25);
    g.scale.setScalar(kind.wings);
    const m = new THREE.Mesh(wingGeo, wingMat);
    m.castShadow = true;
    m.scale.x = s;
    g.add(m);
    const bone = put(g, ink(new THREE.CylinderGeometry(0.07, 0.11, 2.9, 6), skin.body, 1.15), s * 1.45, 0.02, -0.4, 0, 0, Math.PI / 2);
    bone.rotation.y = s * -0.18;
    put(g, ink(new THREE.ConeGeometry(0.07, 0.28, 5), skin.horn), s * 2.95, 0, 0.32, Math.PI / 2);
    return g;
  };
  const wingL = wing(1), wingR = wing(-1);
  // Tail: a chain of balls that sways.
  const tail: THREE.Group[] = [];
  let parent: THREE.Object3D = body;
  for (let k = 0; k < kind.tail; k++) {
    const seg = put(parent, new THREE.Group(), 0, k === 0 ? 0.05 : 0, k === 0 ? -1.05 : -0.5);
    put(seg, ink(sph(0.34 - k * (0.22 / kind.tail), 10, 8), skin.body), 0, 0, -0.2);
    if (k === kind.tail - 1) put(seg, ink(new THREE.ConeGeometry(0.32, 0.6, 4), skin.horn), 0, 0, -0.65, -Math.PI / 2).scale.set(1, 1, 0.35);
    tail.push(seg);
    parent = seg;
  }
  return { root, body, head, jaw, wingL, wingR, tail };
}

// --- Goblins ----------------------------------------------------------------------------------

function goblin(parent: THREE.Object3D, y: number, hat = 0x8a3a2a) {
  const g = put(parent, new THREE.Group(), 0, y, 0);
  put(g, ink(sph(0.55), 0x7ac84a), 0, 0, 0);
  for (const s of [-1, 1]) {
    put(g, ink(new THREE.ConeGeometry(0.16, 0.6, 6), 0x7ac84a), s * 0.6, 0.12, 0, 0, 0, s * -1.3);
    put(g, new THREE.Mesh(sph(0.12, 8, 6), glow(0xffee40)), s * 0.2, 0.1, 0.45);
    put(g, new THREE.Mesh(sph(0.06, 6, 4), glow(0x1a1a1a)), s * 0.2, 0.1, 0.55);
  }
  put(g, ink(new THREE.ConeGeometry(0.45, 0.6, 8), hat), 0, 0.6, 0);
  put(g, new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 12, Math.PI), glow(0x2a1a1a)), 0, -0.2, 0.48, 0, 0, Math.PI);
  return g;
}

/** A striped goblin hot air balloon with a cannon. */
export function buildBalloon(color: number): THREE.Group {
  const g = new THREE.Group();
  const top = put(g, new THREE.Group(), 0, 5, 0);
  put(top, ink(sph(3.2, 20, 14), color, 1.03), 0, 0, 0).scale.set(1, 1.15, 1);
  for (let k = 0; k < 4; k++) put(top, new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.18, 6, 32), toon(0xfff4d8)), 0, 0, 0, 0, (k * Math.PI) / 4, 0).scale.set(1, 1.15, 1);
  put(top, ink(new THREE.CylinderGeometry(0.9, 0.4, 1.0, 12), 0x5a4a3a), 0, -3.7, 0);
  for (const [x, z] of [[0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), toon(0x3a2a1a)), x, 1.4, z);
  put(g, ink(new THREE.BoxGeometry(2.0, 1.2, 2.0), 0xa87a4a), 0, 0, 0);
  goblin(g, 1.1);
  put(g, ink(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 8), 0x3a3a48), 0, 0.3, 1.2, Math.PI / 2 - 0.3).name = "cannon";
  return g;
}

/** A goblin on a little leaf glider: it chases you! */
export function buildGlider(): THREE.Group {
  const g = new THREE.Group();
  const wing = new THREE.Mesh(new THREE.ConeGeometry(2.4, 0.4, 3), toon(0xb84a3a));
  wing.rotation.set(Math.PI / 2, 0, Math.PI);
  wing.scale.set(1, 1, 0.25);
  wing.position.y = 0.9;
  wing.castShadow = true;
  g.add(wing);
  goblin(g, 0, 0x3a3a48).scale.setScalar(0.75);
  return g;
}

export interface ZeppelinRig { root: THREE.Group; props: THREE.Object3D[]; hull: THREE.Mesh }

/** Captain Grumbolt's Thunder Zeppelin, the boss. */
export function buildZeppelin(): ZeppelinRig {
  const root = new THREE.Group();
  const hull = put(root, ink(sph(1, 28, 18), 0x6a5a8a, 1.02), 0, 0, 0);
  hull.scale.set(8, 8, 22);
  for (let k = -2; k <= 2; k++) put(root, new THREE.Mesh(new THREE.TorusGeometry(1.005, 0.02, 6, 32), toon(0x3a3048)), 0, 0, k * 6, 0, 0, 0).scale.set(8 * Math.cos((k * 6) / 22 * 1.2), 8 * Math.cos((k * 6) / 22 * 1.2), 8);
  for (const [rx, rz] of [[0, 0], [0, Math.PI / 2], [0, Math.PI], [0, -Math.PI / 2]]) {
    const fin = put(root, new THREE.Group(), 0, 0, -19, rx, 0, rz);
    put(fin, ink(new THREE.BoxGeometry(0.6, 7, 6), 0xc8463a), 0, 5, -1);
  }
  const gond = put(root, ink(new THREE.BoxGeometry(5, 3, 12), 0x5a3a2a), 0, -9.2, 2);
  gond.castShadow = true;
  for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) put(root, new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), glow(0xffd060)), s * 2.52, -9, 2 + k * 2.2, 0, (s * Math.PI) / 2, 0);
  const props: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    put(root, ink(new THREE.CylinderGeometry(0.3, 0.3, 5, 8), 0x3a3a48), s * 4.5, -7, -4, 0, 0, Math.PI / 2);
    const p = put(root, new THREE.Group(), s * 7, -7, -5.5);
    for (let b = 0; b < 3; b++) put(p, ink(new THREE.BoxGeometry(0.4, 4, 0.2), 0xd0c8b8), 0, 0, 0, 0, 0, (b * Math.PI * 2) / 3).position.set(0, 0, 0);
    props.push(p);
  }
  for (const s of [-1, 1]) for (const z of [-2, 2, 6]) put(root, ink(new THREE.CylinderGeometry(0.35, 0.45, 2.2, 8), 0x2a2a38), s * 2.9, -9.5, z, 0, 0, (s * Math.PI) / 2);
  const cap = goblin(root, -6.8, 0x1a1a2a);
  cap.position.z = 6.5;
  cap.scale.setScalar(1.6);
  put(root, ink(new THREE.BoxGeometry(0.15, 3.5, 0.15), 0x3a2a1a), 0, 9.5, -8);
  put(root, new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), toon(0x2a2a38, { side: THREE.DoubleSide })), 1.3, 10.4, -8);
  return { root, props, hull };
}

// --- Treasures --------------------------------------------------------------------------------

export const GEM_COLORS = [0x4ae8ff, 0xff5ab0, 0x7aff6a, 0xffd040, 0xb06aff];

export function buildGem(color: number): THREE.Mesh {
  const m = inked(new THREE.OctahedronGeometry(0.9), toon(color, { emissive: color, emissiveIntensity: 0.35 }), 1.1);
  m.scale.set(0.8, 1.2, 0.8);
  return m;
}

export function buildEgg(spots = 0xff7a4a): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(sph(1.2, 20, 16), 0xfff4dc), 0, 1.4, 0).scale.set(0.85, 1.12, 0.85);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, y = 0.9 + (k % 3) * 0.45;
    put(g, new THREE.Mesh(sph(0.22, 8, 6), toon(spots)), Math.cos(a) * 0.95, y + 0.2, Math.sin(a) * 0.95).scale.set(1, 1, 0.4);
    g.children[g.children.length - 1].lookAt(0, y + 0.2, 0);
  }
  const ring = put(g, new THREE.Mesh(new THREE.RingGeometry(1.5, 2.2, 32), glow(0xffe070, 0.6)), 0, 0.1, 0, -Math.PI / 2);
  ring.name = "halo";
  return g;
}

export function buildRing(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(6, 0.55, 10, 40), toon(0xffc830, { emissive: 0xffa020, emissiveIntensity: 0.2 }));
  m.castShadow = true;
  return m;
}

// --- World bits -------------------------------------------------------------------------------

export function buildSkyIsland(r: number): THREE.Group {
  const g = new THREE.Group();
  const rock = put(g, ink(new THREE.ConeGeometry(r, r * 1.6, 9), 0x8a7a6a, 1.02), 0, -r * 0.8 - 0.6, 0, Math.PI);
  rock.scale.set(1, 1, 0.9);
  put(g, ink(new THREE.CylinderGeometry(r * 1.02, r * 0.98, 1.2, 18), 0x6ac84a, 1.02), 0, 0, 0);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.5, d = r * 0.55;
    put(g, ink(new THREE.CylinderGeometry(0.3, 0.45, 2.4, 6), 0x7a5236), Math.cos(a) * d, 1.8, Math.sin(a) * d);
    put(g, ink(new THREE.IcosahedronGeometry(1.8, 1), 0x4fa84a), Math.cos(a) * d, 4, Math.sin(a) * d);
  }
  for (let k = 0; k < 4; k++) put(g, new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 6), toon(0x7a6a5a)), Math.cos(k * 1.6) * r * 0.5, -r * 1.6 - 1, Math.sin(k * 1.6) * r * 0.5, Math.PI);
  return g;
}

export function buildNest(): THREE.Group {
  const g = new THREE.Group();
  put(g, ink(new THREE.TorusGeometry(7, 2, 10, 28), 0x8a6238, 1.03), 0, 1, 0, Math.PI / 2).scale.set(1, 1, 0.55);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6, 0.6, 24), toon(0xe8c870)), 0, 0.6, 0);
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 4), toon(0x6a4a2a)), Math.cos(a) * 7.4, 1.6, Math.sin(a) * 7.4, 0.3 + (k % 3) * 0.4, a, 1.3);
  }
  // A flag so you can find home.
  put(g, ink(new THREE.CylinderGeometry(0.15, 0.15, 12, 6), 0x5a4030), 8.5, 6, 0);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), toon(0xe8503a, { side: THREE.DoubleSide })), 10.5, 10.6, 0);
  return g;
}

/** A soft glowing dot texture for fire and sparkles. */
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
