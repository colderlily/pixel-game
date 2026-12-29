import * as THREE from "three";
import type { InventoryItemId } from "../inventory";
import { addTreeSway } from "./wind";
import type { Look } from "../world/layout";
import { boxMesh, mat } from "./voxel";
import { isSeason, SEASON } from "../seasons";

/** Put the season's hat on a villager (unless they already wear one, like the wizard). */
export function dressForSeason(rig: PersonRig, look: Look | "hero") {
  if (!SEASON || LOOKS[look].hat !== undefined) return;
  const hat = buildHat(SEASON.hat);
  hat.scale.setScalar(1.3);
  hat.position.set(0, 1.8, -0.02);
  rig.body.add(hat);
}

// Blocky models for everything that moves or can be picked up. Every model
// stands on y = 0 and faces +z (south, toward the camera) before rotation.

export const PERSON_SCALE = 0.66;

export interface PersonRig {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  hand: THREE.Group;
  shieldMount: THREE.Group;
  armor: THREE.Group;
}

interface Palette {
  shirt: number;
  legs: number;
  skin: number;
  hair?: number;
  beard?: number;
  hat?: number;
  belt?: number;
  robe?: boolean;
  longHair?: boolean;
}

const LOOKS: Record<Look | "hero", Palette> = {
  hero: { shirt: 0x58c96b, legs: 0x50331f, skin: 0xf0c8a0, hair: 0x704126, belt: 0xd3a35b },
  wizard: { shirt: 0x7a3fb0, legs: 0x5a2c86, skin: 0xf0c8a0, hat: 0x6a2f9e, beard: 0xe8e8e8, robe: true },
  villagerA: { shirt: 0x4a78c2, legs: 0x3a3a5a, skin: 0xf0c8a0, hair: 0xe2b04a },
  villagerB: { shirt: 0x6b8f3a, legs: 0x4a3a2a, skin: 0xd9a77e, hair: 0x3a2a1e },
  elder: { shirt: 0x8a6a4a, legs: 0x5a4632, skin: 0xf0c8a0, hair: 0xdcdcdc, beard: 0xeeeeee, robe: true },
  girl: { shirt: 0xc05a8a, legs: 0x8a3a64, skin: 0xf0c8a0, hair: 0x3a2a1e, longHair: true, robe: true },
};

function part(group: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
  const mesh = boxMesh(w, h, d, color, x, y, z);
  group.add(mesh);
  return mesh;
}

// --- Fantasy folk: villagers in some regions aren't human. They look and live like people
// (clothes, houses, jobs), but they're elves, dwarves, mushroom folk and more.

export type Species = "human" | "elf" | "dwarf" | "mushroom" | "ember" | "crystal" | "stone" | "sky" | "moon" | "sea" | "gnome";

/** Which folk live on each island (anywhere not listed is human). */
export const ISLAND_SPECIES: Record<string, Species> = {
  // (The Starfall Isles up north are home to plain people.)
  forest: "elf",
  frost: "dwarf",
  marsh: "mushroom",
  volcano: "ember", desert: "ember",
  crystal: "crystal",
  pebble: "stone",
  cloud: "sky",
  moon: "moon",
  reef: "sea", fisher: "sea",
  farm: "gnome", candy: "gnome",
};

/** Skin colors for each folk (one is picked per villager). */
const SKIN: Record<Exclude<Species, "human">, number[]> = {
  elf: [0xe8e0c0, 0xd8e4c0, 0xcfe0c8],
  dwarf: [0xe8b48a, 0xd89a72, 0xc88a62],
  mushroom: [0xf0e4cc, 0xe8dcc0],
  ember: [0xd8502a, 0xc8401e, 0xe0602e],
  crystal: [0x8ac8f0, 0xa0d8f8, 0xb8a8f0],
  stone: [0x8a8a8e, 0x9a968e, 0x7a7e86],
  sky: [0xf8f4ff, 0xf0f0fa],
  moon: [0xb8c4e8, 0xc8c0f0],
  sea: [0x6ab8b0, 0x5aa8c0, 0x7ac0a8],
  gnome: [0xf0c8a0, 0xe8b890],
};

function sphere(parent: THREE.Object3D, r: number, color: number | THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
  const m: THREE.Mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), typeof color === "number" ? mat(color) : color);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function cone(parent: THREE.Object3D, r: number, h: number, color: number | THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) {
  const m: THREE.Mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), typeof color === "number" ? mat(color) : color);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

const glow = (color: number) => mat(color, { emissive: color, emissiveIntensity: 1.4 });

/** What makes each folk different: ears, beards, caps, flames, crystals, wings, fins... */
/**
 * Most fantasy folk aren't people with a costume: they're whole different creatures.
 * This takes away the human body and head (arms and legs stay, so they still walk and wave)
 * and recolors the arms and legs to match.
 */
function stripHuman(body: THREE.Group, limb: THREE.Material) {
  for (const child of [...body.children]) {
    if (child instanceof THREE.Mesh) child.visible = false;
    else if (child.visible) child.traverse((o) => { if (o instanceof THREE.Mesh) o.material = limb; });
  }
}

/** Two eyes on the front of a face (z is how far forward the face is). */
function eyes(body: THREE.Group, y: number, z: number, gap: number, size: number, color: number | THREE.Material, pupil?: number) {
  for (const s of [-1, 1]) {
    sphere(body, size, color, s * gap, y, z, 1, 1, 0.6);
    if (pupil !== undefined) sphere(body, size * 0.5, pupil, s * gap, y, z + size * 0.45, 1, 1, 0.5);
  }
}

function addFolkParts(root: THREE.Group, body: THREE.Group, folk: Exclude<Species, "human">, skin: number, headY: number, seed: number) {
  const pick = <T,>(list: T[]) => list[Math.abs(seed) % list.length];
  // Legs are the first two children (left, right).
  const legs = body.children.filter((c) => c instanceof THREE.Group).slice(0, 2);
  switch (folk) {
    case "elf": {
      // Tall and slender, with huge pointy ears, glowing green eyes and a crown of leaves.
      for (const s of [-1, 1]) cone(body, 0.075, 0.5, skin, s * 0.36, headY + 0.1, -0.02, 0, -s * 1.2);
      sphere(body, 0.335, pick([0xf0e0a0, 0xe8e8e8, 0xc8e8b0]), 0, headY + 0.06, -0.06, 1, 1, 1).scale.set(1, 0.95, 1.05);
      part(body, 0.5, 0.95, 0.14, pick([0xf0e0a0, 0xe8e8e8, 0xc8e8b0]), 0, 0.85, -0.25);
      eyes(body, headY + 0.02, 0.29, 0.11, 0.05, glow(0x7aff8a));
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const leaf = sphere(body, 0.08, i % 2 ? 0x4aa84a : 0x7ac85a, Math.sin(a) * 0.3, headY + 0.3, Math.cos(a) * 0.3, 1.4, 0.4, 0.8);
        leaf.rotation.y = a;
      }
      root.scale.y *= 1.2;
      root.scale.x *= 0.88;
      root.scale.z *= 0.9;
      break;
    }
    case "dwarf": {
      // Short and broad, a huge braided beard, and a horned helmet.
      const beard = pick([0xb8602a, 0x6a4a2a, 0xd8d8d8, 0x2a1a12]);
      part(body, 0.6, 0.7, 0.18, beard, 0, 0.82, 0.24);
      part(body, 0.16, 0.3, 0.16, beard, 0, 0.6, 0.28);
      sphere(body, 0.35, 0x9aa3ab, 0, headY + 0.12, -0.02, 1, 0.75, 1);
      part(body, 0.74, 0.08, 0.74, 0xd6a832, 0, headY + 0.06, -0.02);
      for (const s of [-1, 1]) cone(body, 0.08, 0.42, 0xf0e8d0, s * 0.36, headY + 0.34, 0, 0, -s * 0.7);
      root.scale.y *= 0.74;
      root.scale.x *= 1.25;
      root.scale.z *= 1.15;
      break;
    }
    case "mushroom": {
      // A walking mushroom: a fat stalk with a face, and a huge spotted cap.
      const stalk = mat(0xf2e8d2);
      stripHuman(body, stalk);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.05, 14), stalk);
      trunk.position.set(0, 0.95, 0);
      trunk.castShadow = true;
      body.add(trunk);
      eyes(body, 1.2, 0.3, 0.11, 0.06, 0x1a1210);
      sphere(body, 0.05, 0xe88a8a, -0.2, 1.08, 0.3, 1, 0.6, 0.4);
      sphere(body, 0.05, 0xe88a8a, 0.2, 1.08, 0.3, 1, 0.6, 0.4);
      const capColor = pick([0xd8342a, 0x8a5a3a, 0xe8a83a, 0x9a5ad8]);
      sphere(body, 0.62, 0xe8d8b0, 0, 1.5, 0, 1, 0.16, 1); // the gills underneath
      const cap = sphere(body, 0.72, capColor, 0, 1.56, 0, 1, 0.6, 1);
      cap.geometry = new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
      for (const [x, z, r] of [[0.3, 0.3, 0.1], [-0.36, 0.14, 0.09], [0.06, -0.4, 0.11], [0.4, -0.16, 0.08], [-0.2, 0.42, 0.08], [0, 0.05, 0.1], [-0.32, -0.3, 0.09]]) {
        const h = Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.52)) * 0.43;
        sphere(body, r, 0xffffff, x, 1.56 + h, z, 1, 0.45, 1);
      }
      root.scale.multiplyScalar(0.92);
      break;
    }
    case "ember": {
      // Living fire: a glowing core, flickering flames for a body, and a head that's one big flame.
      const coal = mat(0x5a1a0a, { emissive: 0xc83a0a, emissiveIntensity: 0.8 });
      stripHuman(body, coal);
      sphere(body, 0.4, glow(0xff5a12), 0, 0.85, 0, 1, 1.3, 0.9);
      sphere(body, 0.24, glow(0xffd04a), 0, 0.9, 0.12, 1, 1.2, 0.8);
      for (const [x, z, h] of [[0.22, 0.1, 0.5], [-0.24, 0.05, 0.46], [0, -0.2, 0.55], [0.14, -0.14, 0.4], [-0.12, 0.2, 0.42]]) cone(body, 0.14, h, glow(0xff8a2a), x, 1.1 + h / 3, z);
      sphere(body, 0.3, glow(0xff7a1a), 0, headY, 0);
      cone(body, 0.32, 0.9, glow(0xff9a2a), 0, headY + 0.45, -0.04);
      cone(body, 0.18, 0.6, glow(0xffe04a), 0, headY + 0.4, 0.06);
      eyes(body, headY + 0.02, 0.27, 0.1, 0.055, 0x2a0800);
      break;
    }
    case "crystal": {
      // A crystal creature: a see-through shining body, a gem head, and shards growing out.
      const gem = (c: number) => mat(c, { emissive: 0x3a7ad8, emissiveIntensity: 0.7, transparent: true, opacity: 0.82, roughness: 0.15, metalness: 0.2 });
      const color = pick([0x9ad8ff, 0xb8a8ff, 0x9af0e0]);
      stripHuman(body, gem(color));
      const torso = sphere(body, 0.5, gem(color), 0, 0.88, 0, 0.9, 1.25, 0.8);
      torso.geometry = new THREE.IcosahedronGeometry(0.5, 0);
      sphere(body, 0.16, glow(0xe8f8ff), 0, 0.92, 0.05); // the glowing heart inside
      const head = sphere(body, 0.34, gem(color), 0, headY, 0);
      head.geometry = new THREE.OctahedronGeometry(0.34, 0);
      eyes(body, headY + 0.02, 0.2, 0.1, 0.05, glow(0xffffff));
      for (const [x, y, z, rz, h] of [[0.36, 1.25, 0, -0.6, 0.45], [-0.36, 1.25, 0, 0.6, 0.45], [0, headY + 0.35, -0.05, 0, 0.5], [0.15, 0.6, -0.3, -0.3, 0.35]]) {
        const c = cone(body, 0.09, h, gem(0xe8f8ff), x, y, z, 0, rz);
        c.geometry = new THREE.ConeGeometry(0.09, h, 5);
      }
      break;
    }
    case "stone": {
      // A rock golem: a big mossy boulder body, a little boulder head, glowing eyes.
      const rock = mat(pick([0x7a7a80, 0x8a8478, 0x6a6e78]), { roughness: 1 });
      stripHuman(body, rock);
      const torso = sphere(body, 0.55, rock, 0, 0.9, 0, 1.15, 1.05, 0.9);
      torso.geometry = new THREE.DodecahedronGeometry(0.55, 0);
      const head = sphere(body, 0.3, rock, 0, headY - 0.04, 0.04);
      head.geometry = new THREE.DodecahedronGeometry(0.3, 0);
      eyes(body, headY - 0.02, 0.3, 0.11, 0.06, glow(0x7af0ff));
      for (const s of [-1, 1]) {
        const shoulder = sphere(body, 0.24, rock, s * 0.48, 1.2, 0, 1, 0.8, 1);
        shoulder.geometry = new THREE.DodecahedronGeometry(0.24, 0);
      }
      for (const [x, y, z] of [[0.2, 1.36, -0.2], [-0.3, 1.0, 0.36], [0.1, 0.62, 0.42]]) sphere(body, 0.13, 0x5a8a3a, x, y, z, 1.3, 0.4, 1.1); // moss
      root.scale.x *= 1.15;
      root.scale.z *= 1.1;
      break;
    }
    case "sky": {
      // A cloud creature standing on fluffy cloud legs, with big wings and a golden halo.
      const cloud = mat(0xffffff, { emissive: 0xc8d8ff, emissiveIntensity: 0.25 });
      stripHuman(body, cloud);
      for (const [x, y, z, r] of [[0, 0.7, 0, 0.4], [0.3, 0.62, 0.1, 0.28], [-0.3, 0.64, -0.05, 0.3], [0.05, 0.55, -0.26, 0.28], [0, 1.0, 0, 0.4], [0.26, 0.9, 0.18, 0.26], [-0.26, 0.92, 0.15, 0.25]]) sphere(body, r, cloud, x, y, z);
      for (const l of legs) sphere(l, 0.18, cloud, 0, -0.42, 0.03, 1, 0.8, 1.1); // puffy cloud feet
      sphere(body, 0.33, cloud, 0, headY - 0.05, 0);
      sphere(body, 0.2, cloud, 0.2, headY + 0.12, -0.1);
      sphere(body, 0.2, cloud, -0.2, headY + 0.14, -0.08);
      eyes(body, headY - 0.04, 0.29, 0.1, 0.05, 0xffc83a);
      for (const s of [-1, 1]) {
        const wing = sphere(body, 0.5, 0xfffaf0, s * 0.45, 1.05, -0.32, 0.35, 1, 0.12);
        wing.rotation.z = s * 0.55;
      }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 20), glow(0xffe07a));
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, headY + 0.48, 0);
      body.add(halo);
      break;
    }
    case "moon": {
      // A moon spirit standing in a starry robe, with a glowing crescent moon for a head.
      const robe = mat(0x2a2266);
      stripHuman(body, robe);
      const gown = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 16), robe);
      gown.position.set(0, 0.82, 0);
      gown.castShadow = true;
      body.add(gown);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const y = 0.4 + (i / 9) * 0.8;
        const r = 0.55 * (1.32 - y) + 0.02;
        sphere(body, 0.035, glow(0xfff4c0), Math.sin(a) * r, y, Math.cos(a) * r);
      }
      sphere(body, 0.3, glow(0xd8e0ff), 0, headY, 0);
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 8, 24, Math.PI * 1.25), glow(0xfff0b0));
      crescent.position.set(0, headY + 0.02, -0.05);
      crescent.rotation.z = -Math.PI * 0.12;
      body.add(crescent);
      eyes(body, headY, 0.27, 0.1, 0.05, 0x2a2266);
      for (const s of [-1, 1]) sphere(body, 0.05, glow(0xc8b0ff), s * 0.2, headY + 0.5, -0.02);
      break;
    }
    case "sea": {
      // Fish folk: shiny scales, a fish head with big round eyes, fins and a tail.
      const scales = mat(skin, { roughness: 0.35, metalness: 0.25 });
      stripHuman(body, scales);
      sphere(body, 0.42, scales, 0, 0.85, 0, 0.9, 1.25, 0.8);
      sphere(body, 0.3, 0xd8f0e0, 0, 0.82, 0.16, 0.9, 1.1, 0.6); // pale belly
      sphere(body, 0.34, scales, 0, headY, 0.06, 0.85, 0.9, 1.25);
      for (const s of [-1, 1]) {
        sphere(body, 0.1, 0xffffff, s * 0.24, headY + 0.08, 0.2, 0.6, 1, 1);
        sphere(body, 0.05, 0x101820, s * 0.29, headY + 0.08, 0.24, 0.6, 1, 1);
        const fin = cone(body, 0.13, 0.3, 0x2a7aa0, s * 0.3, headY - 0.02, -0.06, 0, -s * 1.4);
        fin.scale.z = 0.25;
      }
      sphere(body, 0.08, 0x2a4a5a, 0, headY - 0.12, 0.44, 1.3, 0.5, 0.5); // mouth
      part(body, 0.05, 0.36, 0.5, 0x2a7aa0, 0, headY + 0.22, -0.1); // fin on top
      const tail = cone(body, 0.22, 0.4, 0x2a7aa0, 0, 0.5, -0.45, -1.2);
      tail.scale.x = 1.4;
      tail.scale.z = 0.3;
      break;
    }
    case "gnome": {
      // Tiny, with a big round nose, white beard and a tall pointy hat.
      const hat = pick([0xd8342a, 0x3a6ad8, 0x4aa84a, 0xe8a83a]);
      cone(body, 0.38, 1.0, hat, 0, headY + 0.68, -0.02, -0.18);
      sphere(body, 0.09, 0xf0a888, 0, headY - 0.02, 0.32);
      part(body, 0.44, 0.42, 0.12, 0xf4f4f4, 0, 1.0, 0.24);
      root.scale.multiplyScalar(0.66);
      break;
    }
  }
}

/** Shapes for people, made once and shared by everyone (so lots of villagers stay fast). */
const PERSON_GEOS = new Map<string, THREE.BufferGeometry>();
function personGeo(kind: "cyl" | "sph" | "box" | "tor" | "cap", a: number, b = 0, c = 0): THREE.BufferGeometry {
  const key = `${kind}:${a}:${b}:${c}`;
  let g = PERSON_GEOS.get(key);
  if (!g) {
    g =
      kind === "cyl" ? new THREE.CylinderGeometry(a, b, c, 14)
      : kind === "sph" ? new THREE.SphereGeometry(a, b || 14, c || 10)
      : kind === "box" ? new THREE.BoxGeometry(a, b, c)
      : kind === "tor" ? new THREE.TorusGeometry(a, 0.014, 6, 12, Math.PI)
      : new THREE.SphereGeometry(a, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    PERSON_GEOS.set(key, g);
  }
  return g;
}

export function buildPerson(look: Look | "hero", species: Species = "human", seed = 0): PersonRig {
  const folk = species !== "human" ? species : undefined;
  const skins = folk ? SKIN[folk] : undefined;
  const skin = skins ? skins[Math.abs(seed) % skins.length] : 0;
  // Fantasy folk: their own skin color, and their own hair (or caps, flames, crystals...).
  const base = LOOKS[look];
  const p: Palette = folk ? { ...base, skin, hair: undefined, beard: undefined, longHair: false, hat: undefined } : { ...base };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Villagers each look a bit different: skin tone and hair color (you, the hero, stay as you are).
  if (!folk && look !== "hero" && seed) {
    const tones = [0xf6d6b8, 0xf0c8a0, 0xe2b08a, 0xc88e64, 0xa06a44, 0x7a4c2e];
    p.skin = tones[Math.abs(seed * 7 + 3) % tones.length];
    if (p.hair !== undefined && look !== "elder") {
      const hairs = [0x2a1a12, 0x3a2a1e, 0x6a4024, 0xa8642a, 0xe2b04a, 0x1a1a1a, 0x8a3a1a];
      p.hair = hairs[Math.abs(seed * 13 + 5) % hairs.length];
    }
  }
  const skinMat = mat(p.skin, { roughness: 0.65 });
  const cloth = mat(p.shirt, { roughness: 0.85 });
  const pants = mat(p.legs, { roughness: 0.9 });
  const shoe = mat(0x3a2a1e, { roughness: 0.6 });
  const roundPart = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const leg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.5, 0);
    roundPart(g, personGeo("cyl", 0.1, 0.085, 0.5), pants, 0, -0.25, 0);
    roundPart(g, personGeo("sph", 0.1), shoe, 0, -0.47, 0.05, 1.05, 0.55, 1.5); // shoe
    body.add(g);
    return g;
  };
  const legL = leg(-0.13);
  const legR = leg(0.13);

  // Hips, then a body that's wider at the shoulders.
  roundPart(body, personGeo("cyl", 0.25, 0.25, 0.16), pants, 0, 0.55, 0, 1, 1, 0.7);
  roundPart(body, personGeo("cyl", 0.31, 0.25, 0.6), cloth, 0, 0.9, 0, 1, 1, 0.66);
  for (const s of [-1, 1]) roundPart(body, personGeo("sph", 0.13), cloth, s * 0.3, 1.12, 0, 1, 0.8, 0.9); // shoulders
  if (p.robe) roundPart(body, personGeo("cyl", 0.3, 0.42, 0.5), cloth, 0, 0.47, 0, 1, 1, 0.75); // robe or dress
  if (p.belt) {
    roundPart(body, personGeo("cyl", 0.265, 0.265, 0.07), mat(p.belt), 0, 0.64, 0, 1, 1, 0.7);
    roundPart(body, personGeo("box", 0.09, 0.07, 0.03), mat(0xe8c84a, { metalness: 0.6, roughness: 0.3 }), 0, 0.64, 0.19);
  }
  roundPart(body, personGeo("cyl", 0.085, 0.095, 0.16), skinMat, 0, 1.2, 0); // neck

  const arm = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 1.14, 0);
    roundPart(g, personGeo("cyl", 0.085, 0.07, 0.52), cloth, 0, -0.27, 0);
    roundPart(g, personGeo("sph", 0.075), skinMat, 0, -0.6, 0.01, 0.9, 1.1, 0.9); // hand
    body.add(g);
    return g;
  };
  const armL = arm(-0.4);
  const armR = arm(0.4);
  const hand = new THREE.Group();
  hand.position.set(0, -0.62, 0.04);
  armR.add(hand);
  const shieldMount = new THREE.Group();
  shieldMount.position.set(-0.14, -0.4, 0.05);
  armL.add(shieldMount);

  // The head: a face with real eyes, eyebrows, a nose, a smile and ears.
  const headY = 1.47;
  const head = roundPart(body, personGeo("sph", 0.31, 22, 16), skinMat, 0, headY, 0, 0.96, 1.04, 0.98);
  head.receiveShadow = true;
  const humanEyes = folk !== "stone" && folk !== "moon";
  const irisColor = [0x5a3a1e, 0x3a6ab0, 0x4a8a4a, 0x2a1a10][Math.abs(seed * 5 + 1) % 4];
  for (const s of [-1, 1]) {
    if (humanEyes) {
      roundPart(body, personGeo("sph", 0.058), mat(0xfafafa, { roughness: 0.3 }), s * 0.11, headY + 0.04, 0.26, 1, 1.05, 0.5); // white of the eye
      roundPart(body, personGeo("sph", 0.036), mat(irisColor, { roughness: 0.3 }), s * 0.11, headY + 0.035, 0.29, 1, 1.1, 0.5);
      roundPart(body, personGeo("sph", 0.018), mat(0x0a0a0a, { roughness: 0.2 }), s * 0.11, headY + 0.035, 0.305, 1, 1, 0.5); // pupil
      const brow = roundPart(body, personGeo("box", 0.1, 0.022, 0.03), mat(p.hair ?? p.beard ?? 0x3a2a1e), s * 0.11, headY + 0.12, 0.275);
      brow.rotation.z = s * -0.12;
    }
    roundPart(body, personGeo("sph", 0.07), skinMat, s * 0.3, headY, -0.01, 0.5, 0.9, 0.7); // ears
  }
  roundPart(body, personGeo("sph", 0.05), skinMat, 0, headY - 0.03, 0.3, 0.8, 1, 0.9); // nose
  const smile = roundPart(body, personGeo("tor", 0.06), mat(0x8a3a3a, { roughness: 0.5 }), 0, headY - 0.1, 0.275);
  smile.rotation.z = Math.PI;
  if (p.hair !== undefined) {
    // Hair over the top and back of the head, with a fringe at the front.
    const hairMat = mat(p.hair, { roughness: 0.75 });
    const cap = roundPart(body, personGeo("cap", 0.335), hairMat, 0, headY + 0.02, -0.02);
    cap.rotation.x = -0.35;
    for (const s of [-1, 0, 1]) roundPart(body, personGeo("sph", 0.1), hairMat, s * 0.13, headY + 0.21, 0.19, 1.2, 0.6, 0.7);
    if (p.longHair) {
      roundPart(body, personGeo("sph", 0.3), hairMat, 0, headY - 0.25, -0.18, 0.95, 1.4, 0.5);
    }
  }
  if (p.beard !== undefined) roundPart(body, personGeo("sph", 0.2), mat(p.beard, { roughness: 0.9 }), 0, headY - 0.2, 0.18, 1, 1.15, 0.6);
  if (p.hat !== undefined) {
    roundPart(body, personGeo("cyl", 0.48, 0.48, 0.06), mat(p.hat), 0, 1.75, 0);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 16), mat(p.hat));
    hatCone.position.set(0, 2.2, -0.04);
    hatCone.rotation.x = -0.12;
    hatCone.castShadow = true;
    body.add(hatCone);
  }

  const armor = new THREE.Group();
  part(armor, 0.72, 0.5, 0.5, 0x9aa3ab, 0, 0.66, 0);
  part(armor, 0.26, 0.14, 0.3, 0xb9c3c9, -0.42, 1.06, 0);
  part(armor, 0.26, 0.14, 0.3, 0xb9c3c9, 0.42, 1.06, 0);
  part(armor, 0.2, 0.2, 0.03, 0xd6a832, 0, 0.82, 0.26);
  armor.visible = false;
  body.add(armor);

  root.scale.setScalar(PERSON_SCALE);
  if (folk) addFolkParts(root, body, folk, skin, headY, seed);
  return { root, body, legL, legR, armL, armR, hand, shieldMount, armor };
}

/** Swing arms and legs while walking; t is a running phase in radians. */
export interface HorseModel {
  root: THREE.Group;
  /** Front left, front right, back left, back right. */
  legs: THREE.Group[];
  head: THREE.Group;
}

/** A brown horse with a saddle, facing +z like a person does. The rider sits about 0.8 up. */
export function buildHorse(): HorseModel {
  const root = new THREE.Group();
  const coat = 0x8a5a32;
  const dark = 0x4a2e1a;
  part(root, 0.62, 0.55, 1.5, coat, 0, 0.72, 0); // body
  part(root, 0.66, 0.1, 0.62, 0xb0302a, 0, 1.27, -0.05); // saddle blanket
  part(root, 0.5, 0.12, 0.42, 0x5a3a20, 0, 1.33, -0.05); // saddle
  const legs = [
    [0.2, 0.6],
    [-0.2, 0.6],
    [0.2, -0.6],
    [-0.2, -0.6],
  ].map(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0.78, z);
    part(g, 0.16, 0.7, 0.16, coat, 0, -0.78, 0);
    part(g, 0.18, 0.12, 0.2, 0x2a1a10, 0, -0.78, 0.01); // hoof
    root.add(g);
    return g;
  });
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.72);
  part(head, 0.34, 0.6, 0.34, coat, 0, -0.05, 0.05); // neck
  part(head, 0.32, 0.3, 0.6, coat, 0, 0.42, 0.28); // head
  part(head, 0.3, 0.2, 0.2, 0x6a4024, 0, 0.36, 0.58); // nose
  part(head, 0.08, 0.14, 0.08, coat, 0.1, 0.72, 0.12); // ears
  part(head, 0.08, 0.14, 0.08, coat, -0.1, 0.72, 0.12);
  part(head, 0.06, 0.06, 0.04, 0x111111, 0.17, 0.52, 0.38); // eyes
  part(head, 0.06, 0.06, 0.04, 0x111111, -0.17, 0.52, 0.38);
  part(head, 0.1, 0.62, 0.22, dark, 0, 0.12, -0.14); // mane
  root.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 1.0, -0.78);
  tail.rotation.x = -0.5;
  part(tail, 0.14, 0.6, 0.14, dark, 0, -0.55, 0);
  root.add(tail);
  return { root, legs, head };
}

export function animateWalk(rig: PersonRig, phase: number, amount: number) {
  const swing = Math.sin(phase) * 0.7 * amount;
  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;
  rig.armL.rotation.x = -swing * 0.8;
  rig.body.position.y = Math.abs(Math.sin(phase)) * 0.06 * amount;
}

// --- Items ---------------------------------------------------------------------

const steel = () => mat(0xdfe8ee, { metalness: 0.6, roughness: 0.3 });

export function buildItem(id: InventoryItemId | "pickaxe"): THREE.Group {
  const g = new THREE.Group();
  const add = (w: number, h: number, d: number, color: number | THREE.Material, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    g.add(m);
    return m;
  };
  switch (id) {
    case "sword":
      add(0.08, 0.22, 0.08, 0x50331f, 0, -0.1, 0);
      add(0.4, 0.07, 0.1, 0xd6a832, 0, 0.1, 0);
      add(0.11, 0.95, 0.04, steel(), 0, 0.16, 0);
      break;
    case "axe":
      add(0.07, 1.0, 0.07, 0x8a5a32, 0, -0.2, 0);
      add(0.08, 0.32, 0.36, steel(), 0, 0.5, 0.14);
      break;
    case "fishingRod":
      add(0.05, 1.7, 0.05, 0x8a5a32, 0, -0.1, 0);
      add(0.1, 0.1, 0.1, 0x3a3a3a, 0, 0.1, 0.06);
      break;
    case "bow": {
      // The Wand: a dark stick with a glowing star on the end.
      add(0.07, 1.0, 0.07, 0x4a2a5a, 0, -0.1, 0);
      add(0.1, 0.08, 0.1, 0xffd23a, 0, 0.35, 0);
      add(0.2, 0.2, 0.2, new THREE.MeshBasicMaterial({ color: 0xe0a8ff }), 0, 0.52, 0).rotation.set(0.6, 0.6, 0);
      add(0.1, 0.1, 0.1, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0.52, 0);
      break;
    }
    case "food":
      add(0.36, 0.2, 0.22, 0xc98a42, 0, -0.1, 0.05);
      add(0.3, 0.06, 0.18, 0xe2b06a, 0, 0.1, 0.05);
      break;
    case "fish":
      g.add(buildFish(0xb9c8d0));
      break;
    case "wood":
    case "bonfire":
      add(0.22, 0.55, 0.22, 0x885230, 0, -0.25, 0.08);
      add(0.16, 0.04, 0.16, 0xc28b52, 0, 0.3, 0.08);
      break;
    case "rock":
      add(0.3, 0.24, 0.28, 0x7b8180, 0, -0.1, 0.06);
      break;
    case "gold": {
      const gold = mat(0xf2c230, { emissive: 0x6b4a00, emissiveIntensity: 0.6 });
      add(0.26, 0.2, 0.22, gold, 0, -0.05, 0);
      add(0.16, 0.14, 0.16, gold, 0.12, 0.08, 0.04);
      add(0.12, 0.1, 0.12, mat(0xffe07a, { emissive: 0x8a6a10 }), -0.08, 0.06, -0.05);
      break;
    }
    case "foolsGold": {
      // Pyrite: brassy little cubes, a bit paler and blockier than real gold.
      const pyrite = mat(0xc9b25a, { emissive: 0x3a3010, emissiveIntensity: 0.4 });
      add(0.2, 0.2, 0.2, pyrite, 0, -0.05, 0);
      add(0.15, 0.15, 0.15, pyrite, 0.13, 0.06, 0.05);
      add(0.12, 0.12, 0.12, mat(0xb39d4a), -0.1, 0.05, -0.04);
      break;
    }
    case "emerald": {
      const gem = mat(0x1fbf6a, { emissive: 0x0a5a2a, emissiveIntensity: 0.8 });
      add(0.22, 0.3, 0.22, gem, 0, 0, 0).rotation.y = Math.PI / 4;
      add(0.14, 0.14, 0.14, mat(0x7af0aa, { emissive: 0x1a7a4a }), 0, 0.2, 0).rotation.set(Math.PI / 4, Math.PI / 4, 0);
      add(0.14, 0.14, 0.14, gem, 0, -0.2, 0).rotation.set(Math.PI / 4, Math.PI / 4, 0);
      break;
    }
    case "pickaxe":
      add(0.07, 1.0, 0.07, 0x8a5a32, 0, -0.2, 0);
      add(0.08, 0.1, 0.7, steel(), 0, 0.72, 0);
      break;
    // --- Materials ---
    case "coal":
      add(0.34, 0.26, 0.3, mat(0x1e1e22, { roughness: 0.9 }), 0, 0, 0).rotation.y = 0.4;
      add(0.2, 0.18, 0.2, 0x2c2c32, 0.14, 0.12, 0.05).rotation.y = 0.9;
      break;
    case "copper":
      add(0.36, 0.28, 0.32, 0x6f6a62, 0, 0, 0).rotation.y = 0.3;
      add(0.12, 0.12, 0.12, mat(0xd8803a, { metalness: 0.6, roughness: 0.4 }), 0.12, 0.12, 0.12);
      add(0.1, 0.1, 0.1, mat(0xe8904a, { metalness: 0.6, roughness: 0.4 }), -0.12, 0.08, 0.14);
      break;
    case "iron":
      add(0.36, 0.28, 0.32, 0x5f5a55, 0, 0, 0).rotation.y = 0.3;
      add(0.12, 0.12, 0.12, mat(0xc9ccd2, { metalness: 0.8, roughness: 0.3 }), 0.12, 0.12, 0.12);
      add(0.1, 0.1, 0.1, mat(0xb8bcc4, { metalness: 0.8, roughness: 0.3 }), -0.12, 0.08, 0.14);
      break;
    case "crystal": {
      const c = mat(0x9fd8ff, { emissive: 0x3a6aa8, emissiveIntensity: 0.8 });
      add(0.14, 0.5, 0.14, c, 0, 0.05, 0).rotation.z = 0.15;
      add(0.1, 0.34, 0.1, c, 0.14, -0.04, 0).rotation.z = -0.5;
      add(0.1, 0.3, 0.1, c, -0.13, -0.06, 0.04).rotation.z = 0.6;
      break;
    }
    case "seeds":
      add(0.36, 0.42, 0.06, 0xd9c08a, 0, 0, 0);
      add(0.36, 0.06, 0.07, 0xa8865a, 0, 0.22, 0);
      add(0.16, 0.16, 0.07, 0xff8a2a, 0, 0.02, 0.01);
      add(0.06, 0.1, 0.07, 0x4caf50, 0, 0.14, 0.01);
      break;
    case "carrot":
      add(0.16, 0.36, 0.16, 0xff8a2a, 0, -0.05, 0).rotation.z = 0.3;
      add(0.08, 0.14, 0.08, 0xff8a2a, -0.08, -0.28, 0).rotation.z = 0.3;
      add(0.05, 0.22, 0.05, 0x4caf50, 0.08, 0.24, 0).rotation.z = -0.2;
      add(0.05, 0.2, 0.05, 0x5cc060, 0.0, 0.24, 0).rotation.z = 0.4;
      break;
    case "apple":
      add(0.3, 0.28, 0.3, 0xd42a2a, 0, 0, 0);
      add(0.04, 0.1, 0.04, 0x5a3a20, 0, 0.18, 0);
      add(0.12, 0.04, 0.07, 0x4caf50, 0.07, 0.2, 0);
      break;
    case "feather":
      add(0.03, 0.6, 0.03, 0xeeeeee, 0, 0, 0).rotation.z = 0.5;
      add(0.14, 0.42, 0.03, 0x6aa8e0, -0.04, 0.06, 0).rotation.z = 0.5;
      break;
    case "shell":
      add(0.34, 0.08, 0.3, 0xf2c6b4, 0, 0, 0);
      add(0.26, 0.08, 0.22, 0xf8dccf, 0, 0.07, 0);
      add(0.14, 0.06, 0.12, 0xffeee6, 0, 0.13, 0);
      break;
    case "bone":
      add(0.5, 0.09, 0.09, 0xeee8d6, 0, 0, 0).rotation.z = 0.5;
      add(0.12, 0.14, 0.12, 0xeee8d6, 0.21, 0.13, 0);
      add(0.12, 0.14, 0.12, 0xeee8d6, -0.21, -0.13, 0);
      break;
    case "healPotion":
    case "speedPotion":
    case "strengthPotion": {
      const color = id === "healPotion" ? 0xe23a4a : id === "speedPotion" ? 0x3ab8f0 : 0xf0a030;
      add(0.3, 0.32, 0.3, mat(color, { emissive: color, emissiveIntensity: 0.35, roughness: 0.2 }), 0, -0.08, 0);
      add(0.12, 0.16, 0.12, mat(0xdff4ff, { roughness: 0.1 }), 0, 0.16, 0);
      add(0.14, 0.07, 0.14, 0x8a5a32, 0, 0.27, 0);
      break;
    }
    case "goldenApple":
      add(0.3, 0.28, 0.3, mat(0xffd84a, { metalness: 0.6, roughness: 0.3, emissive: 0x806010 }), 0, 0, 0);
      add(0.04, 0.1, 0.04, 0x5a3a20, 0, 0.18, 0);
      add(0.12, 0.04, 0.07, 0x4caf50, 0.07, 0.2, 0);
      break;
    case "mithril":
      add(0.34, 0.24, 0.28, mat(0xb8d4f0, { metalness: 0.8, roughness: 0.25, emissive: 0x203850 }), 0, 0, 0);
      add(0.12, 0.12, 0.12, mat(0xe8f4ff, { metalness: 0.9, roughness: 0.1 }), 0.1, 0.14, 0.05);
      break;
    case "meteorite":
      add(0.32, 0.28, 0.3, 0x3a3030, 0, 0, 0);
      add(0.1, 0.1, 0.1, mat(0xff7a2a, { emissive: 0xff5a10, emissiveIntensity: 0.8 }), 0.1, 0.1, 0.13);
      add(0.08, 0.08, 0.08, mat(0xff7a2a, { emissive: 0xff5a10, emissiveIntensity: 0.8 }), -0.1, -0.04, 0.14);
      break;
    case "iceGem":
      add(0.22, 0.34, 0.22, mat(0xbfefff, { emissive: 0x4ab8e0, emissiveIntensity: 0.5, roughness: 0.05 }), 0, 0, 0).rotation.y = 0.8;
      break;
    case "diamond":
      add(0.26, 0.26, 0.26, mat(0xeefcff, { emissive: 0x9fe8ff, emissiveIntensity: 0.7, roughness: 0.02, metalness: 0.2 }), 0, 0, 0).rotation.set(0.6, 0.785, 0);
      break;
    case "starShard":
      for (const [w, h] of [[0.36, 0.12], [0.12, 0.36]] as const) add(w, h, 0.1, mat(0xffe84a, { emissive: 0xffc020, emissiveIntensity: 0.9 }), 0, 0, 0);
      add(0.2, 0.2, 0.11, mat(0xfff6b0, { emissive: 0xffe060, emissiveIntensity: 1 }), 0, 0, 0).rotation.z = 0.785;
      break;
    case "silk":
      add(0.3, 0.3, 0.3, 0xf2f2f8, 0, 0, 0);
      add(0.34, 0.05, 0.34, 0xd8d8e8, 0, 0.06, 0);
      add(0.34, 0.05, 0.34, 0xd8d8e8, 0, -0.08, 0);
      break;
    default:
      break;
  }
  return g;
}

export function buildShield(): THREE.Group {
  const g = new THREE.Group();
  g.add(boxMesh(0.08, 0.6, 0.5, 0x9a6a3c, 0, -0.3, 0));
  g.add(boxMesh(0.1, 0.16, 0.16, 0xd6a832, 0.02, -0.08, 0));
  return g;
}

export function buildFish(color: number): THREE.Group {
  const g = new THREE.Group();
  g.add(boxMesh(0.12, 0.2, 0.42, color, 0, -0.1, 0));
  const tail = boxMesh(0.06, 0.24, 0.14, color, 0, -0.12, -0.26);
  g.add(tail);
  g.add(boxMesh(0.13, 0.05, 0.05, 0x1d1d1d, 0, 0.02, 0.15));
  return g;
}

// --- Enemies ---------------------------------------------------------------------

export type EnemyKindModel = "goblin" | "skeleton" | "spider" | "orc" | "wraith";

export interface EnemyModel {
  root: THREE.Group;
  body: THREE.Group;
  /** Leg pivots, swung while walking (spiders scuttle all eight). */
  legs: THREE.Group[];
  /** Arm pivots; arms[0] holds the weapon. */
  arms: THREE.Group[];
}

const glowingEyes = (color: number) => mat(color, { emissive: color, emissiveIntensity: 2.2 });

export function buildEnemy(kind: EnemyKindModel): EnemyModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  /** A limb pivot at (x, y, z); parts added to it hang down from y = 0. */
  const pivot = (x: number, y: number, z: number, list: THREE.Group[]) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    body.add(g);
    list.push(g);
    return g;
  };

  // Smooth parts: spheres, cylinders and cones (scaled into shape).
  const sph = (r: number, color: number | THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, parent: THREE.Object3D = body) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), typeof color === "number" ? mat(color) : color);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const cyl = (rt: number, rb: number, h: number, color: number | THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = body, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 12), typeof color === "number" ? mat(color) : color);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const cone = (r: number, h: number, color: number | THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = body, rx = 0, rz = 0, seg = 10) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), typeof color === "number" ? mat(color) : color);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  /** A glowing eye (the game makes them blaze when the monster winds up an attack). */
  const eye = (color: number, r: number, x: number, y: number, z: number, parent: THREE.Object3D = body) => {
    const m = sph(r, glowingEyes(color), x, y, z, 1, 1, 0.6, parent);
    m.name = "eye";
    m.castShadow = false;
    return m;
  };

  if (kind === "goblin") {
    const skin = mat(0x6fa64a, { roughness: 0.75 });
    const cloth = mat(0x7a5a32, { roughness: 0.95 });
    for (const x of [-0.13, 0.13]) {
      const leg = pivot(x, 0.4, 0, legs);
      cyl(0.075, 0.065, 0.36, skin, 0, -0.2, 0, leg);
      sph(0.1, 0x2e241a, 0, -0.38, 0.05, 1, 0.55, 1.5, leg); // big bare foot
    }
    sph(0.27, cloth, 0, 0.5, 0, 1, 0.95, 0.8); // round belly in a ragged tunic
    cyl(0.25, 0.27, 0.06, 0x3a2a1a, 0, 0.42, 0); // belt
    sph(0.05, 0xc8a040, 0, 0.42, 0.24); // buckle
    sph(0.3, skin, 0, 0.92, 0.03, 1.05, 0.92, 1); // big head
    for (const s of [-1, 1]) {
      cone(0.09, 0.48, skin, s * 0.38, 1.0, -0.02, body, 0, s * -1.25); // long pointy ears
      sph(0.075, 0xffffff, s * 0.12, 0.98, 0.25, 1, 1, 0.5);
      eye(0xff3a1e, 0.05, s * 0.12, 0.98, 0.29);
      cone(0.03, 0.08, 0xf4eed8, s * 0.08, 0.78, 0.25, body, Math.PI, 0, 6); // fangs
    }
    cone(0.07, 0.22, skin, 0, 0.9, 0.36, body, Math.PI / 2, 0, 8); // long nose
    sph(0.13, 0x2a1a12, 0, 0.8, 0.22, 1, 0.3, 0.4); // wide grin
    const club = pivot(0.33, 0.72, 0, arms);
    cyl(0.06, 0.055, 0.36, skin, 0, -0.18, 0, club);
    sph(0.07, skin, 0, -0.38, 0, 1, 1, 1, club);
    cyl(0.04, 0.09, 0.62, 0x6b4a2a, 0, -0.38, 0.3, club, Math.PI / 2); // a knobbly club
    for (let i = 0; i < 4; i++) cone(0.025, 0.08, 0x9a9a9a, Math.cos(i * 1.6) * 0.09, -0.38 + Math.sin(i * 1.6) * 0.09, 0.55, club, 0, Math.PI / 2 + i * 1.6, 5);
    const off = pivot(-0.33, 0.72, 0, arms);
    cyl(0.06, 0.055, 0.36, skin, 0, -0.18, 0, off);
    sph(0.07, skin, 0, -0.38, 0, 1, 1, 1, off);
    root.scale.setScalar(0.95);
  } else if (kind === "skeleton") {
    const bone = mat(0xe6e1cf, { roughness: 0.6 });
    const dark = mat(0x14100c);
    for (const x of [-0.12, 0.12]) {
      const leg = pivot(x, 0.62, 0, legs);
      cyl(0.035, 0.03, 0.28, bone, 0, -0.15, 0, leg);
      sph(0.05, bone, 0, -0.31, 0, 1, 1, 1, leg); // knee
      cyl(0.03, 0.025, 0.28, bone, 0, -0.46, 0, leg);
      sph(0.06, bone, 0, -0.6, 0.05, 1, 0.5, 1.6, leg);
    }
    sph(0.17, bone, 0, 0.62, 0, 1.3, 0.5, 0.8); // hips
    cyl(0.035, 0.035, 0.5, bone, 0, 0.88, -0.05); // spine
    for (const [i, y] of [0.8, 0.92, 1.04].entries()) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.01, 0.022, 6, 16, Math.PI * 1.5), bone);
      rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.25);
      rib.position.set(0, y, 0.02);
      rib.castShadow = true;
      body.add(rib);
    }
    cyl(0.03, 0.03, 0.56, bone, 0, 1.14, 0, body, 0, Math.PI / 2); // collarbone
    sph(0.23, bone, 0, 1.36, 0.02, 1, 1.05, 1.05); // skull
    sph(0.15, bone, 0, 1.2, 0.08, 1, 0.5, 1); // jaw
    for (const s of [-1, 1]) {
      sph(0.07, dark, s * 0.09, 1.38, 0.2, 1, 1.1, 0.5);
      eye(0xff2a1a, 0.035, s * 0.09, 1.38, 0.23);
    }
    sph(0.035, dark, 0, 1.3, 0.24, 1, 1.3, 0.5); // nose hole
    for (let i = -2; i <= 2; i++) sph(0.022, 0xf8f4e8, i * 0.035, 1.21, 0.2, 1, 1.4, 0.8); // teeth
    const sword = pivot(0.3, 1.12, 0, arms);
    cyl(0.03, 0.025, 0.52, bone, 0, -0.26, 0, sword);
    sph(0.04, bone, 0, -0.54, 0, 1, 1, 1, sword);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.78), mat(0x8a7a66, { metalness: 0.6, roughness: 0.45 }));
    blade.position.set(0, -0.56, 0.45);
    sword.add(blade);
    cyl(0.02, 0.02, 0.22, 0x5a4a3a, 0, -0.56, 0.06, sword, 0, Math.PI / 2);
    const off = pivot(-0.3, 1.12, 0, arms);
    cyl(0.03, 0.025, 0.52, bone, 0, -0.26, 0, off);
    sph(0.04, bone, 0, -0.54, 0, 1, 1, 1, off);
    root.scale.setScalar(0.72);
  } else if (kind === "spider") {
    const shell = mat(0x2b2233, { roughness: 0.4, metalness: 0.1 });
    const hairy = mat(0x3a2c44, { roughness: 1 });
    const legMat = mat(0x1f1826, { roughness: 0.5 });
    sph(0.27, shell, 0, 0.34, 0.24, 1, 0.8, 1); // head
    sph(0.45, hairy, 0, 0.42, -0.42, 1, 0.85, 1.1); // big round abdomen
    // A red hourglass on its back.
    cone(0.12, 0.16, 0xc02a2a, 0, 0.82, -0.36, body, -Math.PI / 2 + 0.2, 0, 6);
    cone(0.12, 0.16, 0xc02a2a, 0, 0.8, -0.56, body, Math.PI / 2 + 0.2, 0, 6);
    for (const [x, y, r] of [[-0.09, 0.48, 0.05], [0.09, 0.48, 0.05], [-0.05, 0.41, 0.035], [0.05, 0.41, 0.035], [-0.17, 0.43, 0.03], [0.17, 0.43, 0.03], [-0.12, 0.54, 0.025], [0.12, 0.54, 0.025]]) {
      eye(0xff2a1a, r, x, y, 0.47);
    }
    for (const s of [-1, 1]) cone(0.035, 0.16, 0x1a141f, s * 0.07, 0.17, 0.44, body, Math.PI, 0, 6); // fangs
    for (const s of [-1, 1]) {
      for (const [i, z] of [0.32, 0.12, -0.08, -0.28].entries()) {
        const leg = pivot(s * 0.22, 0.42, z, legs);
        leg.rotation.y = s * (0.35 - i * 0.25);
        // Up and out, a knee joint, then down to a pointed foot.
        const upper = cyl(0.04, 0.035, 0.6, legMat, s * 0.27, 0.14, 0, leg, 0, s * -1.0);
        upper.name = "upper";
        sph(0.05, legMat, s * 0.52, 0.3, 0, 1, 1, 1, leg);
        cyl(0.035, 0.012, 0.75, legMat, s * 0.62, -0.06, 0, leg, 0, s * 0.3);
      }
    }
    root.scale.setScalar(0.7);
  } else if (kind === "orc") {
    const skin = mat(0x4f6e36, { roughness: 0.7 });
    const iron = mat(0x6d7177, { metalness: 0.6, roughness: 0.4 });
    const leather = mat(0x3a2e24, { roughness: 0.9 });
    for (const x of [-0.22, 0.22]) {
      const leg = pivot(x, 0.6, 0, legs);
      cyl(0.15, 0.13, 0.4, leather, 0, -0.22, 0, leg);
      cyl(0.13, 0.12, 0.25, skin, 0, -0.46, 0, leg);
      sph(0.15, 0x22201e, 0, -0.58, 0.06, 1, 0.5, 1.4, leg); // heavy boots
    }
    sph(0.5, skin, 0, 0.9, 0, 1.05, 0.95, 0.78); // huge chest
    sph(0.42, iron, 0, 0.98, 0.07, 1.08, 0.7, 0.72); // chest plate
    sph(0.12, 0xb02a2a, 0, 1.0, 0.38, 1, 1, 0.3); // war paint badge
    cyl(0.4, 0.38, 0.12, leather, 0, 0.55, 0); // belt
    sph(0.07, 0xc8a040, 0, 0.55, 0.38);
    for (const s of [-1, 1]) {
      sph(0.24, iron, s * 0.58, 1.28, 0, 1, 0.7, 1); // round shoulder plates
      cone(0.06, 0.22, 0xd8d0c0, s * 0.62, 1.48, 0, body, 0, s * -0.3, 6); // spikes
    }
    sph(0.3, skin, 0, 1.45, 0.08, 1.05, 0.95, 1); // head
    sph(0.32, iron, 0, 1.6, 0.04, 1, 0.55, 1); // helmet
    for (const s of [-1, 1]) {
      cone(0.08, 0.4, 0xe8e0cc, s * 0.3, 1.78, 0.02, body, 0, s * -0.7, 8); // helmet horns
      sph(0.06, 0xffffff, s * 0.12, 1.5, 0.33, 1, 0.7, 0.5);
      eye(0xff3a10, 0.04, s * 0.12, 1.5, 0.36);
      cone(0.045, 0.2, 0xf2ecd6, s * 0.14, 1.36, 0.33, body, -0.2, 0, 8); // big tusks
    }
    sph(0.14, 0x1a1410, 0, 1.32, 0.3, 1, 0.35, 0.4); // snarl
    const axe = pivot(0.65, 1.22, 0, arms);
    cyl(0.12, 0.1, 0.6, skin, 0, -0.3, 0, axe);
    sph(0.12, skin, 0, -0.66, 0, 1, 1, 1, axe);
    cyl(0.045, 0.045, 1.25, 0x5a3a22, 0, -0.7, 0.5, axe, Math.PI / 2);
    // A double-bladed axe head.
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16, 1, false, 0, Math.PI), iron);
      blade.rotation.set(0, 0, Math.PI / 2);
      blade.rotation.y = s > 0 ? 0 : Math.PI;
      blade.position.set(0, -0.7 + s * 0.05, 1.05);
      axe.add(blade);
    }
    const off = pivot(-0.65, 1.22, 0, arms);
    cyl(0.12, 0.1, 0.6, skin, 0, -0.3, 0, off);
    sph(0.12, skin, 0, -0.66, 0, 1, 1, 1, off);
    root.scale.setScalar(0.95);
  } else {
    // Wraith: a floating hooded cloak, ragged and see-through, with nothing inside but two blazing eyes.
    const cloak = mat(0x241d38, { transparent: true, opacity: 0.85, roughness: 0.6, emissive: 0x2a1a5a, emissiveIntensity: 0.35 });
    const dark = mat(0x05030a);
    cone(0.42, 1.2, cloak, 0, 0.6, 0, body, Math.PI, 0, 14); // flowing robe, wide at the bottom
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      cone(0.08, 0.35, cloak, Math.cos(a) * 0.36, 0.0, Math.sin(a) * 0.36, body, Math.PI, 0, 5); // ragged hem
    }
    sph(0.3, cloak, 0, 1.2, 0, 1, 1.1, 1); // hood
    cone(0.16, 0.35, cloak, 0, 1.5, -0.12, body, -0.6, 0, 8); // the hood's pointed tip
    sph(0.21, dark, 0, 1.18, 0.12, 1, 1.05, 0.7); // the dark inside
    for (const s of [-1, 1]) eye(0x7ef0ff, 0.045, s * 0.08, 1.24, 0.27);
    // A cold glow around it.
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), new THREE.MeshBasicMaterial({ color: 0x7a5aff, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.position.y = 0.9;
    aura.scale.set(1, 1.5, 1);
    body.add(aura);
    for (const s of [-1, 1]) {
      const arm = pivot(s * 0.32, 1.05, 0.05, arms);
      cone(0.12, 0.55, cloak, 0, -0.28, 0, arm, Math.PI, 0, 8); // a long sleeve
      for (let f = -1; f <= 1; f++) cyl(0.012, 0.006, 0.2, 0xd8d0e8, f * 0.04, -0.62, 0.02, arm); // bony fingers
    }
    root.scale.setScalar(0.85);
  }
  return { root, body, legs, arms };
}

// --- Animals -------------------------------------------------------------------

export function buildSheep(): { root: THREE.Group; head: THREE.Object3D } {
  const root = new THREE.Group();
  const add = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, c, x, y, z);
    root.add(m);
    return m;
  };
  add(0.75, 0.5, 1.05, 0xf2efe6, 0, 0.35, 0);
  add(0.6, 0.15, 0.85, 0xfaf8f2, 0, 0.85, 0);
  for (const [x, z] of [[-0.22, -0.35], [0.22, -0.35], [-0.22, 0.35], [0.22, 0.35]]) add(0.14, 0.38, 0.14, 0x3a3330, x, 0, z);
  const head = add(0.36, 0.38, 0.38, 0x3a3330, 0, 0.55, 0.62);
  root.scale.setScalar(0.7);
  return { root, head };
}

export function buildChicken(): { root: THREE.Group; head: THREE.Object3D } {
  const root = new THREE.Group();
  const add = (w: number, h: number, d: number, c: number, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const m = boxMesh(w, h, d, c, x, y, z);
    parent.add(m);
    return m;
  };
  add(0.05, 0.14, 0.05, 0xe2a33a, -0.06, 0, 0);
  add(0.05, 0.14, 0.05, 0xe2a33a, 0.06, 0, 0);
  add(0.3, 0.28, 0.38, 0xffffff, 0, 0.14, 0);
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.16);
  add(0.18, 0.2, 0.18, 0xffffff, 0, 0, 0, head);
  add(0.06, 0.08, 0.1, 0xd9342b, 0, 0.2, 0, head);
  add(0.06, 0.05, 0.08, 0xe2a33a, 0, 0.06, 0.12, head);
  root.add(head);
  root.scale.setScalar(0.9);
  return { root, head };
}

// --- Hats the hero can buy and wear ---------------------------------------------

/** A hat sitting on the hero's head (the group's origin is the top of the head). */
export function buildHat(id: string): THREE.Group {
  const g = new THREE.Group();
  const add = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
    const m = boxMesh(w, h, d, color, x, y, z);
    g.add(m);
    return m;
  };
  const cone = (r: number, h: number, color: number, y: number, sides = 8) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat(color));
    m.position.y = y + h / 2;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  switch (id) {
    case "santa": {
      // Red and floppy: the tip leans back, with a white fluffy brim and pompom.
      add(0.66, 0.14, 0.64, 0xffffff, 0, 0, 0);
      const tip = cone(0.3, 0.6, 0xd42a2a, 0.12);
      tip.rotation.x = -0.45;
      tip.position.z -= 0.1;
      add(0.16, 0.16, 0.16, 0xffffff, 0, 0.62, -0.32);
      break;
    }
    case "witch":
      add(1.0, 0.05, 1.0, 0x2a1d33, 0, 0, 0);
      cone(0.32, 0.8, 0x2a1d33, 0.04).rotation.z = 0.18;
      add(0.62, 0.1, 0.62, 0xf07a1a, 0, 0.08, 0);
      add(0.12, 0.12, 0.03, 0xffd24a, 0, 0.12, 0.32);
      break;
    case "sunhat":
      add(1.15, 0.05, 1.15, 0xf4d87a, 0, 0, 0);
      add(0.58, 0.28, 0.58, 0xf0cf6a, 0, 0.04, 0);
      add(0.6, 0.08, 0.6, 0x4ab0e8, 0, 0.08, 0);
      add(0.14, 0.14, 0.06, 0xff7aa8, 0.22, 0.12, 0.28);
      break;
    case "party":
      cone(0.22, 0.55, 0xe84a8a, 0);
      add(0.1, 0.1, 0.1, 0xffe08a, 0, 0.55, 0);
      add(0.24, 0.05, 0.24, 0x4ab0e8, 0, 0.12, 0);
      break;
    case "straw":
      add(0.95, 0.06, 0.95, 0xe6c36a, 0, 0, 0);
      add(0.6, 0.26, 0.6, 0xd9b25a, 0, 0.05, 0);
      add(0.62, 0.07, 0.62, 0xc0473a, 0, 0.08, 0);
      break;
    case "flower":
      add(0.68, 0.08, 0.66, 0x4f9a3f, 0, 0, 0);
      for (const [x, z, c] of [[-0.28, 0.28, 0xff7aa8], [0, 0.32, 0xffe08a], [0.28, 0.28, 0xb07aff], [-0.32, 0, 0xffffff], [0.32, 0, 0xff7aa8]] as const) add(0.14, 0.12, 0.14, c, x, 0.04, z);
      break;
    case "cowboy":
      add(1.0, 0.07, 0.85, 0x8a5a32, 0, 0, 0);
      add(0.56, 0.36, 0.5, 0x7a4e2a, 0, 0.06, 0);
      add(0.58, 0.07, 0.52, 0x3a2414, 0, 0.1, 0);
      for (const s of [-1, 1]) add(0.2, 0.08, 0.85, 0x8a5a32, s * 0.45, 0.07, 0);
      break;
    case "wizard":
      add(0.9, 0.06, 0.9, 0x3a3aa8, 0, 0, 0);
      cone(0.32, 0.85, 0x3a3aa8, 0.04);
      add(0.1, 0.1, 0.04, 0xffe08a, 0.1, 0.3, 0.24);
      break;
    case "pirate":
      add(0.85, 0.32, 0.5, 0x1d1d1d, 0, 0, 0);
      add(0.95, 0.12, 0.3, 0x1d1d1d, 0, 0.26, 0);
      add(0.14, 0.14, 0.03, 0xf4f4f4, 0, 0.12, 0.26);
      break;
    case "top":
      add(0.8, 0.06, 0.8, 0x1d1d1d, 0, 0, 0);
      add(0.5, 0.6, 0.5, 0x1d1d1d, 0, 0.05, 0);
      add(0.52, 0.09, 0.52, 0xc0392b, 0, 0.1, 0);
      break;
    case "crown":
      add(0.6, 0.18, 0.6, 0xf2c230, 0, 0, 0);
      for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25], [0, 0.27], [0, -0.27], [0.27, 0], [-0.27, 0]]) add(0.1, 0.16, 0.1, 0xf2c230, x, 0.18, z);
      add(0.1, 0.1, 0.04, 0xd9342b, 0, 0.06, 0.31);
      add(0.08, 0.08, 0.04, 0x3fb7d6, 0.17, 0.06, 0.31);
      add(0.08, 0.08, 0.04, 0x1fbf6a, -0.17, 0.06, 0.31);
      break;
    case "beanie":
      add(0.6, 0.3, 0.6, 0x3a7ad9, 0, 0, 0);
      add(0.62, 0.09, 0.62, 0xf4f4f4, 0, 0, 0);
      add(0.16, 0.14, 0.16, 0xf4f4f4, 0, 0.3, 0);
      break;
    case "chef":
      add(0.56, 0.22, 0.56, 0xf4f4f4, 0, 0, 0);
      add(0.7, 0.32, 0.7, 0xffffff, 0, 0.2, 0);
      break;
    case "bunny":
      add(0.56, 0.08, 0.5, 0xf4f4f4, 0, 0, 0);
      for (const s of [-1, 1]) {
        add(0.13, 0.55, 0.08, 0xf4f4f4, s * 0.16, 0.06, 0);
        add(0.07, 0.42, 0.03, 0xffa8c8, s * 0.16, 0.1, 0.045);
      }
      break;
    case "viking":
      add(0.62, 0.3, 0.6, 0x9aa3ab, 0, 0, 0);
      add(0.64, 0.07, 0.62, 0x8a5a32, 0, 0.02, 0);
      add(0.06, 0.32, 0.64, 0x8a5a32, 0, 0.02, 0);
      for (const s of [-1, 1]) {
        add(0.22, 0.1, 0.1, 0xf2eee0, s * 0.38, 0.2, 0);
        add(0.09, 0.24, 0.09, 0xf2eee0, s * 0.47, 0.26, 0);
      }
      break;
    case "knight":
      add(0.66, 0.5, 0.64, 0xb9c3c9, 0, -0.12, 0);
      add(0.5, 0.06, 0.04, 0x1d1d1d, 0, 0.08, 0.32);
      add(0.08, 0.3, 0.3, 0xd9342b, 0, 0.36, -0.05);
      break;
    case "frostCrown":
      add(0.62, 0.12, 0.6, 0xbfe6ff, 0, 0, 0);
      for (const [x, z, h] of [[0, 0.28, 0.34], [-0.2, 0.22, 0.24], [0.2, 0.22, 0.24], [-0.28, 0, 0.18], [0.28, 0, 0.18], [0, -0.28, 0.2]] as const) add(0.08, h, 0.08, 0xe8f8ff, x, 0.1, z);
      add(0.1, 0.1, 0.04, 0x4a8ad9, 0, 0.05, 0.31);
      break;
    case "lavaHelm":
      add(0.66, 0.42, 0.64, 0x3a2a26, 0, -0.08, 0);
      add(0.68, 0.06, 0.66, 0xff6a1a, 0, 0.1, 0);
      add(0.5, 0.06, 0.04, 0xffb02a, 0, 0.06, 0.33);
      for (const [x, h] of [[-0.16, 0.18], [0, 0.26], [0.16, 0.18]] as const) add(0.1, h, 0.1, 0xff6a1a, x, 0.32, 0);
      break;
    case "captainHat":
      add(1.0, 0.3, 0.56, 0x1d1d1d, 0, 0, 0);
      add(1.05, 0.06, 0.6, 0xf2c230, 0, 0.27, 0);
      add(0.16, 0.16, 0.03, 0xf2c230, 0, 0.12, 0.29);
      add(0.08, 0.34, 0.08, 0xff7aa8, 0.28, 0.3, -0.08);
      break;
    case "shadowHood":
      add(0.7, 0.46, 0.7, 0x2a2440, 0, -0.14, -0.02);
      add(0.5, 0.3, 0.5, 0x2a2440, 0, 0.26, -0.06);
      add(0.26, 0.2, 0.3, 0x2a2440, 0, 0.5, -0.12);
      for (const s of [-1, 1]) add(0.08, 0.06, 0.03, 0xa07aff, s * 0.12, -0.02, 0.35);
      break;
    case "rainbowHalo": {
      const colors = [0xff4a4a, 0xff9a2a, 0xffe04a, 0x4ad96a, 0x4a9aff, 0xa07aff];
      colors.forEach((c, i) => {
        const a = (i / colors.length) * Math.PI * 2;
        add(0.18, 0.06, 0.18, c, Math.cos(a) * 0.32, 0.38, Math.sin(a) * 0.32);
      });
      add(0.06, 0.36, 0.06, 0xffe04a, 0, 0, -0.3);
      break;
    }
    case "dragonHorns":
      add(0.6, 0.08, 0.56, 0x2f8a4a, 0, 0, 0);
      for (const s of [-1, 1]) {
        add(0.12, 0.22, 0.12, 0xf2eee0, s * 0.22, 0.06, -0.05);
        add(0.1, 0.18, 0.1, 0xe8e0c8, s * 0.27, 0.26, -0.1);
        add(0.07, 0.14, 0.07, 0xd9342b, s * 0.3, 0.42, -0.14);
      }
      add(0.12, 0.12, 0.04, 0xffd84a, 0, 0.06, 0.29);
      break;
    case "mithrilHelm":
      // A shiny pale-blue helmet with a crest on top.
      add(0.62, 0.26, 0.58, 0xb8d4f0, 0, 0.1, 0);
      add(0.64, 0.06, 0.6, 0x8ab0d8, 0, -0.02, 0);
      add(0.08, 0.16, 0.44, 0xe8f4ff, 0, 0.3, 0);
      break;
    case "starCrown":
      // A dark-blue band with golden star points.
      add(0.6, 0.12, 0.56, 0x1a1a4a, 0, 0.02, 0);
      for (const [x, z] of [[0, 0.25], [0.24, 0], [-0.24, 0], [0, -0.25], [0.17, 0.17], [-0.17, 0.17]]) add(0.09, 0.2, 0.09, 0xffe84a, x, 0.16, z);
      add(0.14, 0.14, 0.04, 0xffffff, 0, 0.04, 0.29);
      break;
    case "auroraHood":
      // A soft hood in northern-lights green and purple.
      add(0.66, 0.3, 0.62, 0x4ad9a0, 0, 0.08, -0.02);
      add(0.5, 0.12, 0.5, 0xa07aff, 0, 0.28, -0.04);
      add(0.2, 0.12, 0.2, 0xbfefff, 0, 0.38, -0.08);
      break;
    default:
      break;
  }
  return g;
}

// --- Trees (instanced, so hundreds cost only a few draw calls) ---------------------

export type TreeKind = "green" | "autumn" | "bush";

const TREE_COLORS: Record<TreeKind, number[]> = {
  green: [0x2f7a38, 0x2a6c33, 0x3b8a40],
  autumn: [0xc8701f, 0xb65c1a, 0xd8882a],
  bush: [0x4fae4f, 0xd9534f, 0x4fae4f],
};

const FALL_LEAVES = [
  [0xd9772b, 0xc8601f, 0xe8902f],
  [0xc8442a, 0xb03a24, 0xd85a32],
  [0xe0b23a, 0xd09a2a, 0xf0c84a],
];
const BLOSSOMS = [0xf4b6cf, 0xf09ac0, 0xfad0e0];
const SPRING_GREEN = [0x45a045, 0x3d9440, 0x58b050];

/** A tree's colors (trunk, then 3 leaf parts) in a season. Each tree keeps the same look every year. */
function seasonTreeColors(kind: TreeKind, season: "spring" | "summer" | "fall" | "winter", index: number): number[] {
  const pick = (index * 7919) % 3;
  if (season === "summer") return [0x6b4226, ...TREE_COLORS[kind]];
  if (kind === "bush") {
    if (season === "spring") return [0x6b4226, 0x58b050, 0xf6a8d0, 0x58b050]; // little flowers
    if (season === "fall") return [0x6b4226, 0x8a9a3a, 0xd9534f, 0xa08a30];
    return [0x6b4226, 0xe6eef4, 0xd9534f, 0xf4f8fc]; // snow-covered, red berries peeking out
  }
  if (season === "spring") return [0x6b4226, ...(pick === 0 || kind === "autumn" ? BLOSSOMS : SPRING_GREEN)];
  if (season === "fall") return [0x6b4226, ...(kind === "autumn" ? TREE_COLORS.autumn : FALL_LEAVES[pick])];
  // Winter: evergreens keep dark needles under the snow; the leafy trees are frosty.
  return kind === "green" ? [0x6b4226, 0x2a5a3a, 0xdfe9ef, 0xf4f8fc] : [0x6b4226, 0xb8b0a8, 0xe6eef4, 0xf4f8fc];
}

const tmp = new THREE.Object3D();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

export class TreeField {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[];
  private shapes: Array<Array<{ w: number; h: number; d: number; y: number; dx: number; dz: number }>> = [];
  private positions: Array<{ x: number; z: number }> = [];
  private kinds: TreeKind[] = [];

  /** Recolor every tree for the season: pink blossoms in spring, orange and red in fall, snow in winter. */
  setSeason(season: "spring" | "summer" | "fall" | "winter") {
    const c = new THREE.Color();
    this.kinds.forEach((kind, index) => {
      const colors = seasonTreeColors(kind, season, index);
      if (kind !== "bush" && isSeason("christmas")) colors[3] = 0xf4f8fc;
      for (let i = 1; i < 4; i++) this.meshes[i].setColorAt(index, c.setHex(colors[i]));
    });
    for (const mesh of this.meshes) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  constructor(count: number) {
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    addTreeSway(material);
    this.meshes = Array.from({ length: 4 }, (_, part) => {
      // Own geometry per mesh: each carries per-tree bounds for see-through trees.
      // Round trunks and puffy round leaf clumps, not cubes.
      const geometry = part === 0 ? new THREE.CylinderGeometry(0.42, 0.5, 1, 8) : new THREE.IcosahedronGeometry(0.6, 1);
      geometry.setAttribute("occBoxMin", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
      geometry.setAttribute("occBoxMax", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.userData.occInstanced = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    });
  }

  add(kind: TreeKind, x: number, z: number, size: number): number {
    const index = this.positions.length;
    const s = size;
    const shape =
      kind === "bush"
        ? [
            { w: 0, h: 0, d: 0, y: 0, dx: 0, dz: 0 },
            { w: 1.1, h: 0.7, d: 1.1, y: 0, dx: 0, dz: 0 },
            { w: 0.2, h: 0.18, d: 0.2, y: 0.55, dx: 0.28, dz: 0.3 },
            { w: 0.2, h: 0.18, d: 0.2, y: 0.5, dx: -0.3, dz: 0.2 },
          ]
        : [
            { w: 0.4 * s, h: 1.1 * s, d: 0.4 * s, y: 0, dx: 0, dz: 0 },
            { w: 1.7 * s, h: 1.0 * s, d: 1.7 * s, y: 0.9 * s, dx: 0, dz: 0 },
            { w: 1.25 * s, h: 0.8 * s, d: 1.25 * s, y: 1.8 * s, dx: 0.08, dz: -0.08 },
            { w: 0.7 * s, h: 0.5 * s, d: 0.7 * s, y: 2.5 * s, dx: -0.08, dz: 0.08 },
          ];
    const colors = [0x6b4226, ...TREE_COLORS[kind]];
    // At Christmas the tops of the trees have snow on them.
    if (kind !== "bush" && isSeason("christmas")) colors[3] = 0xf4f8fc;
    this.shapes.push(shape);
    this.positions.push({ x, z });
    this.kinds.push(kind);
    shape.forEach((_p, i) => {
      const mesh = this.meshes[i];
      mesh.count = index + 1;
      mesh.setColorAt(index, new THREE.Color(colors[i]));
    });
    this.place(index, 0);
    return index;
  }

  /** Re-place one tree, nudged sideways by `shakeX` (for axe hits). */
  place(index: number, shakeX: number) {
    const { x, z } = this.positions[index];
    // Whole-tree bounds, shared by its trunk and leaf boxes so they hide together.
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const p of this.shapes[index]) {
      if (!p.w) continue;
      const cx = x + p.dx + shakeX;
      const cz = z + p.dz;
      min[0] = Math.min(min[0], cx - p.w / 2);
      min[1] = Math.min(min[1], p.y);
      min[2] = Math.min(min[2], cz - p.d / 2);
      max[0] = Math.max(max[0], cx + p.w / 2);
      max[1] = Math.max(max[1], p.y + p.h);
      max[2] = Math.max(max[2], cz + p.d / 2);
    }
    for (const mesh of this.meshes) {
      const minAttr = mesh.geometry.getAttribute("occBoxMin") as THREE.InstancedBufferAttribute;
      const maxAttr = mesh.geometry.getAttribute("occBoxMax") as THREE.InstancedBufferAttribute;
      minAttr.setXYZ(index, min[0], min[1], min[2]);
      maxAttr.setXYZ(index, max[0], max[1], max[2]);
      minAttr.needsUpdate = true;
      maxAttr.needsUpdate = true;
    }
    this.shapes[index].forEach((p, i) => {
      tmp.position.set(x + p.dx + shakeX, p.y + p.h / 2, z + p.dz);
      tmp.scale.set(p.w || 0.0001, p.h || 0.0001, p.d || 0.0001);
      tmp.rotation.set(0, 0, 0);
      tmp.updateMatrix();
      this.meshes[i].setMatrixAt(index, p.w ? tmp.matrix : zero);
      this.meshes[i].instanceMatrix.needsUpdate = true;
    });
  }

  tint(index: number, color: number) {
    for (const mesh of this.meshes.slice(1)) {
      mesh.setColorAt(index, new THREE.Color(color));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  remove(index: number) {
    for (const mesh of this.meshes) {
      mesh.setMatrixAt(index, zero);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  finish() {
    for (const mesh of this.meshes) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
}

export interface BoatModel {
  root: THREE.Group;
  sail: THREE.Group;
  flag: THREE.Object3D;
}

/**
 * A little wooden sailboat, facing +z like a person does, sized to go on the player's rig
 * (so it's in the rig's units). The sea is about 0.48 below the rig's feet; the rider sits in the middle.
 */
export function buildBoat(): BoatModel {
  const root = new THREE.Group();
  const wood = 0x9a6438;
  const dark = 0x5e3a1e;
  const trim = 0xe8d8b0;
  const hull = new THREE.Group();
  hull.position.y = -0.62;
  root.add(hull);
  part(hull, 1.3, 0.32, 2.6, wood, 0, 0.1, 0); // bottom
  part(hull, 0.16, 0.5, 2.6, dark, 0.66, 0.36, 0); // sides
  part(hull, 0.16, 0.5, 2.6, dark, -0.66, 0.36, 0);
  part(hull, 1.46, 0.08, 0.16, trim, 0, 0.62, 1.22); // trim around the top
  part(hull, 1.46, 0.08, 0.16, trim, 0, 0.62, -1.3);
  part(hull, 0.08, 0.08, 2.6, trim, 0.72, 0.62, 0);
  part(hull, 0.08, 0.08, 2.6, trim, -0.72, 0.62, 0);
  part(hull, 1.3, 0.5, 0.16, dark, 0, 0.36, -1.3); // back
  // The pointed front.
  const bowL = part(hull, 0.16, 0.56, 1.05, dark, 0.34, 0.36, 1.62);
  bowL.rotation.y = -0.55;
  const bowR = part(hull, 0.16, 0.56, 1.05, dark, -0.34, 0.36, 1.62);
  bowR.rotation.y = 0.55;
  const bowFloor = part(hull, 0.8, 0.3, 0.8, wood, 0, 0.12, 1.5);
  bowFloor.rotation.y = Math.PI / 4;
  part(hull, 0.12, 0.7, 0.12, trim, 0, 0.5, 2.04); // the tip
  part(hull, 1.2, 0.1, 0.4, 0xb07a48, 0, 0.42, -0.85); // seat
  // A bright stripe so you can spot your boat from far away.
  part(hull, 0.02, 0.12, 2.4, 0xd04a3a, 0.75, 0.42, 0);
  part(hull, 0.02, 0.12, 2.4, 0xd04a3a, -0.75, 0.42, 0);

  // Mast, boom and sail (in front of the rider).
  part(root, 0.12, 3.1, 0.12, dark, 0, 0.9, 0.55);
  const sail = new THREE.Group();
  sail.position.set(0, 0.9, 0.55);
  root.add(sail);
  const stripes = [0xf6efe0, 0xd04a3a, 0xf6efe0, 0xd04a3a, 0xf6efe0];
  stripes.forEach((c, i) => {
    const w = 1.7 - i * 0.26;
    part(sail, 0.05, 0.44, w, c, 0.1, -0.85 + i * 0.44, -w / 2 + 0.05);
  });
  part(sail, 0.08, 0.08, 1.8, dark, 0.04, -1.1, -0.85); // boom
  const flag = part(root, 0.03, 0.22, 0.4, 0xffd23a, 0, 2.5, 0.38);
  return { root, sail, flag };
}
