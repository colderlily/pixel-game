// How Sprout's Sky Garden looks: cartoon materials with dark outlines, and every model in the game.

import * as THREE from "three";

export const RAMP = (() => {
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const cache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: number, opts: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = cache.get(key);
  if (!m) cache.set(key, (m = new THREE.MeshToonMaterial({ color, gradientMap: RAMP, ...opts })));
  return m;
}
export const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
export const INK = new THREE.MeshBasicMaterial({ color: 0x2a2f3a, side: THREE.BackSide });

/** A mesh with a dark cartoon outline. */
export function inked(geo: THREE.BufferGeometry, mat: THREE.Material, s = 1.06): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  const o = new THREE.Mesh(geo, INK);
  o.scale.setScalar(s);
  m.add(o);
  return m;
}

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}

// --- Sprout ---------------------------------------------------------------------------

export interface SproutRig {
  root: THREE.Group;
  body: THREE.Group;
  footL: THREE.Object3D;
  footR: THREE.Object3D;
  handL: THREE.Object3D;
  handR: THREE.Object3D;
  leaves: THREE.Group;
}

export interface Skin {
  name: string;
  emoji: string;
  need: number; // Golden Acorns needed to unlock
  body: number;
  belly: number;
  scarf: number;
  boot: number;
  top: "leaves" | "flower" | "sunflower" | "shell" | "pumpkin" | "snowflake" | "crystal" | "crown";
  topColor: number;
  eyes?: number;
}

export const SKINS: Skin[] = [
  { name: "Classic Sprout", emoji: "🌱", need: 0, body: 0xbfe68a, belly: 0xf4f0c8, scarf: 0xff8a4a, boot: 0x8a5a3a, top: "leaves", topColor: 0x5ac04a },
  { name: "Cherry Blossom", emoji: "🌸", need: 0, body: 0xffc8dc, belly: 0xfff0f4, scarf: 0xff6a9a, boot: 0xc8587a, top: "flower", topColor: 0xff8ab8 },
  { name: "Sunny", emoji: "🌻", need: 2, body: 0xffe27a, belly: 0xfff6d0, scarf: 0x5aa8e0, boot: 0x8a5a2a, top: "sunflower", topColor: 0xffc020 },
  { name: "Ocean Pal", emoji: "🐚", need: 4, body: 0x8ad4f4, belly: 0xe8f8ff, scarf: 0xf4e0a0, boot: 0x3a7ab8, top: "shell", topColor: 0xffd0c0, eyes: 0x1a3a6a },
  { name: "Pumpkin", emoji: "🎃", need: 6, body: 0xffa84a, belly: 0xffe0b0, scarf: 0x6a4ac8, boot: 0x5a3a2a, top: "pumpkin", topColor: 0x4a9a3a },
  { name: "Frosty", emoji: "❄️", need: 8, body: 0xf0f8ff, belly: 0xffffff, scarf: 0x4a8ae8, boot: 0x8aa8d8, top: "snowflake", topColor: 0x9fe6ff, eyes: 0x2a3a6a },
  { name: "Crystal Sprite", emoji: "💎", need: 11, body: 0xc8a8ff, belly: 0xf0e8ff, scarf: 0x6ff0e0, boot: 0x6a4ab8, top: "crystal", topColor: 0x8ae8ff },
  { name: "Golden Hero", emoji: "👑", need: 15, body: 0xffd84a, belly: 0xfff4c0, scarf: 0xd83a4a, boot: 0xa87a2a, top: "crown", topColor: 0xffc020 },
];

/** Sprout: a round little seed sprite with something cute on its head and a cozy scarf. */
export function buildSprout(skin: Skin = SKINS[0]): SproutRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skinM = toon(skin.body), belly = toon(skin.belly), scarf = toon(skin.scarf), boot = toon(skin.boot), top = toon(skin.topColor);
  // A big round chubby body (the head IS the body!).
  const torso = put(body, inked(new THREE.SphereGeometry(0.46, 24, 18), skinM, 1.05), 0, 0.64, 0);
  torso.scale.set(1.05, 1, 0.98);
  const tummy = put(body, new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), belly), 0, 0.5, 0.2);
  tummy.scale.set(1, 0.9, 0.55);
  put(body, inked(new THREE.TorusGeometry(0.31, 0.085, 8, 20), scarf), 0, 0.84, 0, Math.PI / 2 + 0.08);
  const tail = put(body, inked(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), scarf, 1.1), 0.16, 0.74, -0.32, 0.5, 0, 0.3);
  tail.name = "scarf";
  // Huge shiny eyes with two sparkles each, little eyelashes, rosy cheeks and a tiny smile.
  const eyeColor = skin.eyes ?? 0x1d1d24;
  for (const ex of [-0.16, 0.16]) {
    const eye = put(body, new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glow(eyeColor)), ex, 0.74, 0.38);
    eye.scale.set(0.82, 1.18, 0.5);
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glow(0xffffff)), ex + 0.03, 0.8, 0.43);
    put(body, new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), glow(0xffffff)), ex - 0.03, 0.7, 0.43);
    const lash = put(body, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.02), glow(0x1d1d24)), ex + Math.sign(ex) * 0.085, 0.84, 0.39, 0, 0, Math.sign(ex) * 0.6);
    lash.renderOrder = 2;
    const blush = put(body, new THREE.Mesh(new THREE.CircleGeometry(0.075, 14), glow(0xff8aa0, 0.75)), ex * 1.65, 0.6, 0.385, 0, ex > 0 ? 0.5 : -0.5);
    blush.scale.set(1.2, 0.8, 1);
    blush.renderOrder = 2;
  }
  const smile = put(body, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 4, 12, Math.PI), glow(0x5a2a1a)), 0, 0.63, 0.45, 0, 0, Math.PI);
  smile.scale.set(1, 0.85, 1);
  const tongue = put(body, new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), glow(0xff7a8a)), 0, 0.605, 0.45);
  tongue.scale.set(1, 0.6, 0.5);
  // Something cute on top.
  const leaves = new THREE.Group();
  put(body, leaves, 0, 1.06, 0);
  const stem = (h: number, c = 0x4a9a3a) => put(leaves, inked(new THREE.CylinderGeometry(0.03, 0.04, h, 6), toon(c), 1.15), 0, h / 2 - 0.02, 0);
  switch (skin.top) {
    case "leaves":
      stem(0.24);
      for (const side of [-1, 1]) put(leaves, inked(new THREE.SphereGeometry(0.17, 12, 8), top, 1.1), side * 0.16, 0.24, 0, 0, 0, side * -0.6).scale.set(1.3, 0.3, 0.72);
      break;
    case "flower":
      stem(0.2);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        put(leaves, inked(new THREE.SphereGeometry(0.09, 10, 8), top, 1.1), Math.cos(a) * 0.1, 0.26, Math.sin(a) * 0.1).scale.set(1, 0.5, 1);
      }
      put(leaves, new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(0xffe060)), 0, 0.29, 0);
      break;
    case "sunflower":
      stem(0.26);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const p = put(leaves, new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), top), Math.cos(a) * 0.15, 0.32 + Math.sin(a) * 0.15, 0.02, 0, 0, a);
        p.scale.set(1.5, 0.6, 0.4);
      }
      put(leaves, inked(new THREE.SphereGeometry(0.1, 10, 8), toon(0x7a4a2a), 1.1), 0, 0.32, 0.04).scale.set(1, 1, 0.5);
      break;
    case "shell": {
      const shell = put(leaves, inked(new THREE.ConeGeometry(0.16, 0.32, 10), top, 1.1), 0, 0.14, 0, 0, 0, 0.3);
      shell.scale.set(1, 1, 0.8);
      for (let k = 0; k < 3; k++) put(leaves, new THREE.Mesh(new THREE.TorusGeometry(0.13 - k * 0.035, 0.012, 4, 14), toon(0xf0a890)), 0.02 * k, 0.06 + k * 0.08, 0, Math.PI / 2, 0, 0.3);
      break;
    }
    case "pumpkin":
      stem(0.18, 0x6a4a2a);
      put(leaves, inked(new THREE.SphereGeometry(0.13, 10, 8), top, 1.1), 0.13, 0.12, 0, 0, 0, -0.5).scale.set(1.3, 0.3, 0.8);
      put(leaves, inked(new THREE.TorusGeometry(0.06, 0.015, 4, 10, Math.PI * 1.5), toon(0x4a9a3a), 1.2), -0.08, 0.18, 0, 0, 0, 0.5);
      break;
    case "snowflake":
      for (let k = 0; k < 3; k++) put(leaves, inked(new THREE.BoxGeometry(0.38, 0.04, 0.04), glow(skin.topColor), 1.15), 0, 0.2, 0, 0, 0, (k / 3) * Math.PI);
      put(leaves, new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), glow(0xffffff)), 0, 0.2, 0.02);
      break;
    case "crystal":
      for (let k = 0; k < 3; k++) {
        const c = put(leaves, inked(new THREE.OctahedronGeometry(0.1, 0), toon(skin.topColor, { emissive: skin.topColor, emissiveIntensity: 0.4 }), 1.1), (k - 1) * 0.1, 0.16 + (k === 1 ? 0.06 : 0), 0, 0, 0, (k - 1) * 0.4);
        c.scale.set(0.7, 1.7, 0.7);
      }
      break;
    case "crown": {
      put(leaves, inked(new THREE.CylinderGeometry(0.17, 0.19, 0.12, 12, 1, true), toon(skin.topColor, { side: THREE.DoubleSide }), 1.08), 0, 0.04, 0);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        put(leaves, new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), top), Math.cos(a) * 0.17, 0.15, Math.sin(a) * 0.17);
      }
      put(leaves, new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glow(0xff4a6a)), 0, 0.05, 0.19);
      break;
    }
  }
  // Little round hands and chubby feet that float next to the body, cartoon style.
  const handL = put(body, inked(new THREE.SphereGeometry(0.115, 12, 10), skinM), -0.52, 0.52, 0.06);
  const handR = put(body, inked(new THREE.SphereGeometry(0.115, 12, 10), skinM), 0.52, 0.52, 0.06);
  const foot = () => {
    const f = inked(new THREE.SphereGeometry(0.15, 12, 10), boot);
    f.scale.set(1.05, 0.7, 1.3);
    return f;
  };
  const footL = put(body, foot(), -0.18, 0.1, 0.04);
  const footR = put(body, foot(), 0.18, 0.1, 0.04);
  return { root, body, footL, footR, handL, handR, leaves };
}

// --- Enemies --------------------------------------------------------------------------

/** A grumpy beetle that walks back and forth. Jump on it! */
export function buildBeetle(): THREE.Group {
  const g = new THREE.Group();
  const shell = put(g, inked(new THREE.SphereGeometry(0.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x6a4ac8)), 0, 0.3, 0);
  shell.scale.set(1, 0.9, 1.2);
  put(g, new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 1.4), glow(0x2a1a5a)), 0, 0.62, 0, 0, 0, 0).scale.set(1, 0.2, 1);
  for (const [x, z] of [[-0.25, 0.2], [0.28, -0.2], [0.1, 0.35]]) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(0xffe060)), x, 0.72, z).scale.set(1, 0.4, 1);
  const head = put(g, inked(new THREE.SphereGeometry(0.32, 12, 10), toon(0x3a2a6a)), 0, 0.35, 0.62);
  for (const ex of [-0.13, 0.13]) {
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow(0xffffff)), ex, 0.08, 0.25);
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), glow(0x101010)), ex, 0.08, 0.31);
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), glow(0x101010)), ex, 0.18, 0.28, 0, 0, ex > 0 ? -0.4 : 0.4);
    put(head, inked(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), toon(0x3a2a6a), 1.2), ex, 0.38, 0.08, -0.4, 0, ex * -2);
  }
  for (let k = 0; k < 6; k++) {
    const side = k < 3 ? -1 : 1;
    const leg = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.35, 5), toon(0x2a1a4a)), side * 0.55, 0.15, ((k % 3) - 1) * 0.4, 0, 0, side * 0.7);
    leg.name = "leg";
  }
  return g;
}

/** A fuzzy buzzing bee that flies along a path. */
export function buildBee(): THREE.Group {
  const g = new THREE.Group();
  const bodyM = put(g, inked(new THREE.SphereGeometry(0.42, 14, 12), toon(0xffc83a)), 0, 0, 0);
  bodyM.scale.set(0.9, 0.85, 1.15);
  for (const z of [-0.12, 0.16]) put(g, new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.07, 6, 18), toon(0x2a2a2a)), 0, 0, z, 0, 0, 0).scale.set(1, 0.95, 1);
  put(g, new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6), toon(0x2a2a2a)), 0, 0, -0.55, -Math.PI / 2);
  for (const ex of [-0.14, 0.14]) {
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(0x101010)), ex, 0.08, 0.38);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), glow(0xffffff)), ex + 0.03, 0.11, 0.46);
  }
  for (const side of [-1, 1]) {
    const wing = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6), glow(0xe8f8ff, 0.7)), side * 0.35, 0.35, -0.05);
    wing.scale.set(1.1, 0.12, 0.6);
    wing.name = side < 0 ? "wingL" : "wingR";
  }
  return g;
}

export interface BaronRig {
  root: THREE.Group;
  body: THREE.Group;
  eyes: THREE.Mesh[];
  stars: THREE.Group;
  legs: THREE.Object3D[];
}

/** Baron Bramble: a giant thorny beetle with a crown. The boss of Cloud Castle. */
export function buildBaron(): BaronRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const shell = put(body, inked(new THREE.SphereGeometry(2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x3a7a3a)), 0, 1, 0);
  shell.scale.set(1, 0.95, 1.25);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const thorn = put(body, inked(new THREE.ConeGeometry(0.22, 0.9, 6), toon(0xd8c890), 1.1), Math.cos(a) * 1.4, 2.2 + Math.sin(k * 1.3) * 0.25, Math.sin(a) * 1.7);
    thorn.lookAt(thorn.position.clone().multiplyScalar(2).setY(6));
    thorn.rotateX(Math.PI / 2);
  }
  const head = put(body, inked(new THREE.SphereGeometry(1, 16, 12), toon(0x2a4a2a)), 0, 1.2, 2.3);
  const eyes: THREE.Mesh[] = [];
  for (const ex of [-0.4, 0.4]) {
    put(head, new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), glow(0xffffff)), ex, 0.25, 0.8);
    eyes.push(put(head, new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), glow(0xff3a3a)), ex, 0.25, 0.98));
    put(head, new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.08), glow(0x101010)), ex, 0.55, 0.85, 0, 0, ex > 0 ? -0.45 : 0.45);
    put(head, inked(new THREE.ConeGeometry(0.15, 0.8, 6), toon(0xf4e6c0), 1.1), ex * 1.4, -0.2, 0.9, 1.6, 0, ex > 0 ? 0.6 : -0.6);
  }
  // A little gold crown.
  const crown = put(head, inked(new THREE.CylinderGeometry(0.45, 0.5, 0.35, 10, 1, true), toon(0xf0c040, { side: THREE.DoubleSide })), 0, 1.0, 0);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    put(crown, new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), toon(0xf0c040)), Math.cos(a) * 0.45, 0.3, Math.sin(a) * 0.45);
  }
  const legs: THREE.Object3D[] = [];
  for (let k = 0; k < 6; k++) {
    const side = k < 3 ? -1 : 1;
    const leg = new THREE.Group();
    put(body, leg, side * 1.8, 0.9, ((k % 3) - 1) * 1.2);
    put(leg, inked(new THREE.CylinderGeometry(0.14, 0.1, 1.2, 6), toon(0x1a3a1a)), side * 0.35, -0.4, 0, 0, 0, side * 0.8);
    legs.push(leg);
  }
  // Dizzy stars that spin round its head when it's stunned.
  const stars = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    put(stars, new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glow(0xfff060)), Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1);
  }
  put(body, stars, 0, 3.0, 2.3);
  stars.visible = false;
  return { root, body, eyes, stars, legs };
}

// --- Things to collect and use -----------------------------------------------------------

const seedGeo = new THREE.SphereGeometry(0.2, 10, 8);
const seedMat = glow(0xffe46a);
export function buildSeed(): THREE.Mesh {
  const m = new THREE.Mesh(seedGeo, seedMat);
  m.scale.set(0.75, 1.1, 0.75);
  return m;
}

/** A Golden Acorn: the big prize. 3 hidden in every world. */
export function buildAcorn(): THREE.Group {
  const g = new THREE.Group();
  const nut = put(g, inked(new THREE.SphereGeometry(0.45, 16, 12), toon(0xffc830, { emissive: 0x6a4a00 })), 0, 0, 0);
  nut.scale.set(0.9, 1.1, 0.9);
  const cap = put(g, inked(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xc8862a)), 0, 0.22, 0);
  cap.scale.set(1, 0.6, 1);
  put(g, inked(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 6), toon(0x8a5a2a)), 0, 0.6, 0);
  const halo = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), glow(0xfff0a0, 0.18)), 0, 0.1, 0);
  halo.renderOrder = 3;
  return g;
}

/** The Goal Flower at the end of each world. Touch it to finish! */
export function buildGoalFlower(): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.12, 0.16, 3, 8), toon(0x4aa83a)), 0, 1.5, 0);
  for (const side of [-1, 1]) {
    const leaf = put(g, inked(new THREE.SphereGeometry(0.4, 10, 8), toon(0x5ac04a)), side * 0.4, 1.0, 0, 0, 0, side * -0.7);
    leaf.scale.set(1.2, 0.25, 0.6);
  }
  const head = new THREE.Group();
  put(g, head, 0, 3.2, 0);
  head.name = "head";
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const petal = put(head, inked(new THREE.SphereGeometry(0.45, 10, 8), toon(k % 2 ? 0xff7ab0 : 0xff9ac8)), Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0);
    petal.scale.set(1, 0.6, 0.25);
    petal.rotation.z = a;
  }
  put(head, inked(new THREE.SphereGeometry(0.42, 14, 10), toon(0xffd84a, { emissive: 0x6a4a00 })), 0, 0, 0.08).scale.set(1, 1, 0.5);
  const halo = put(g, new THREE.Mesh(new THREE.SphereGeometry(1.8, 14, 10), glow(0xffe8f0, 0.15)), 0, 3.2, 0);
  halo.renderOrder = 3;
  return g;
}

/** A checkpoint flag. Turns from grey to bright green when you touch it. */
export function buildFlag(): { group: THREE.Group; cloth: THREE.Mesh } {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), toon(0xd8d0c0)), 0, 1.3, 0);
  put(g, inked(new THREE.SphereGeometry(0.12, 8, 6), toon(0xf0c040)), 0, 2.65, 0);
  const cloth = put(g, new THREE.Mesh(new THREE.PlaneGeometry(1, 0.65), toon(0xa0a0a0, { side: THREE.DoubleSide })), 0.52, 2.2, 0);
  put(g, inked(new THREE.CylinderGeometry(0.45, 0.55, 0.2, 10), toon(0xb8b0a0)), 0, 0.1, 0);
  return { group: g, cloth };
}

/** A bouncy mushroom. Land on it to fly high! */
export function buildMushroom(color = 0xff5a7a): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.35, 0.45, 0.8, 10), toon(0xf4ead8)), 0, 0.4, 0);
  const cap = put(g, inked(new THREE.SphereGeometry(1.1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(color)), 0, 0.75, 0);
  cap.scale.set(1, 0.6, 1);
  cap.name = "cap";
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const dot = put(cap, new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), toon(0xffffff)), Math.cos(a) * 0.7, 0.62, Math.sin(a) * 0.7);
    dot.scale.set(1, 0.5, 1);
  }
  put(cap, new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), toon(0xffffff)), 0, 0.98, 0).scale.set(1, 0.5, 1);
  return g;
}

/** A wooden crate. Ground pound or dash into it for seeds! */
export function buildCrate(): THREE.Mesh {
  const m = inked(new THREE.BoxGeometry(1, 1, 1), toon(0xc8904a), 1.05);
  const band = toon(0x8a5a2a);
  for (const y of [-0.42, 0.42]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 1.02), band);
    b.position.y = y;
    m.add(b);
  }
  const x1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.02), band);
  x1.rotation.z = 0.78;
  x1.position.z = 0.51;
  const x2 = x1.clone();
  x2.rotation.z = -0.78;
  m.add(x1, x2);
  return m;
}

/** A round portal door in the garden hub. */
export function buildPortal(color: number): { group: THREE.Group; disc: THREE.Mesh } {
  const g = new THREE.Group();
  put(g, inked(new THREE.TorusGeometry(1.8, 0.3, 10, 28), toon(0xd8d0c0)), 0, 2.2, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    put(g, new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glow(color)), Math.cos(a) * 1.8, 2.2 + Math.sin(a) * 1.8, 0.3);
  }
  const disc = put(g, new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), glow(color, 0.65)), 0, 2.2, 0);
  disc.material = (disc.material as THREE.MeshBasicMaterial).clone();
  disc.material.side = THREE.DoubleSide;
  put(g, inked(new THREE.CylinderGeometry(2.2, 2.4, 0.3, 20), toon(0xb8b0a0)), 0, 0.15, 0);
  return { group: g, disc };
}

/** Puffy flower bushes, trees, crystals and other decorations. */
export function buildTree(leafColor: number): THREE.Group {
  const g = new THREE.Group();
  put(g, inked(new THREE.CylinderGeometry(0.22, 0.35, 2.2, 8), toon(0x8a5a3a)), 0, 1.1, 0);
  for (const [x, y, z, r] of [[0, 2.8, 0, 1.3], [0.8, 2.4, 0.3, 0.9], [-0.7, 2.5, -0.3, 0.95], [0.1, 3.5, -0.2, 0.85]]) put(g, inked(new THREE.IcosahedronGeometry(r, 1), toon(leafColor)), x, y, z);
  return g;
}
export function buildCrystal(color: number): THREE.Group {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const c = put(g, inked(new THREE.OctahedronGeometry(0.5, 0), toon(color, { emissive: color, emissiveIntensity: 0.35 })), (k - 1) * 0.4, 0.6 + (k === 1 ? 0.3 : 0), 0, 0, k, (k - 1) * 0.35);
    c.scale.set(0.6, 1.6 + (k === 1 ? 0.5 : 0), 0.6);
  }
  return g;
}
export function buildBush(color: number, flower: number): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z, r] of [[0, 0, 0.6], [0.5, 0.2, 0.45], [-0.45, 0.15, 0.5]]) put(g, inked(new THREE.IcosahedronGeometry(r, 1), toon(color)), x, r * 0.8, z);
  for (let k = 0; k < 4; k++) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), toon(flower)), Math.sin(k * 2) * 0.5, 0.75 + (k % 2) * 0.2, Math.cos(k * 2) * 0.4 + 0.2);
  return g;
}
