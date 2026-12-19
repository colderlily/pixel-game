// WILDWIND: an open-world adventure. Climb anything (up and down), cook at
// campfires, clear Trial Stones and climb the Lookout Spires to fill in your map.

import * as THREE from "three";
import { buildBoss, buildHero, buildMonster, buildOrb, type BossLook, type HeroRig, type MonsterKind, type MonsterRig } from "./models";
import {
  addObstacle, buildWorld, CAMPFIRES, CAMPS, fbm, groundY, HALF, inked, obstaclesNear, OLD_GATE, REGION_NAMES, regionAt,
  featherSpots, LAIRS, slopeAt, SNOW_Y, SPIRES, START, toon, TRIALS, type Lair, type WardenId, VILLAGE, WATER_Y, type BuiltWorld, type Obstacle, type Region, type TrialKind, type TrialStone,
} from "./world";
import { Wildlife } from "./wildlife";
import { Atmosphere, type AirKind } from "./atmosphere";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/** The final color touch: richer colors, warm days, cool nights, and soft dark corners. */
const GRADE_SHADER = {
  uniforms: { tDiffuse: { value: null }, uNight: { value: 0 }, uDark: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uNight, uDark; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.25);
      col = (col - 0.5) * 1.07 + 0.5;
      col *= mix(vec3(1.04, 1.0, 0.94), vec3(0.9, 0.97, 1.1), uNight);
      float v = smoothstep(0.9, 0.3, length((vUv - 0.5) * vec2(1.15, 1.0)));
      col *= mix(0.72 - uDark * 0.2, 1.0, v);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};
import { ARMORS, ARROWS, BOWS, CHESTS, WEAPONS, WIND_WALL, type ArmorId, type ArrowId, type BowId, type GearId, type WeaponId } from "./gear";

// --- Items ----------------------------------------------------------------------------------

type ItemId =
  | "apple" | "puffcap" | "emberPepper" | "frostmint" | "crystal" | "thornSeed" | "wispDust" | "ironhornPlate"
  | "bakedApple" | "puffcapSkewer" | "meadowStew" | "emberCurry" | "frostmintTea" | "thornCrunch" | "glowSoup" | "guardianFeast";

const ITEMS: Record<ItemId, { name: string; emoji: string; eat?: string }> = {
  apple: { name: "Apple", emoji: "🍎", eat: "Heals ½ heart" },
  puffcap: { name: "Puffcap", emoji: "🍄", eat: "Heals ½ heart" },
  emberPepper: { name: "Ember Pepper", emoji: "🌶️" },
  frostmint: { name: "Frostmint", emoji: "🌿" },
  crystal: { name: "Crystal", emoji: "💎" },
  thornSeed: { name: "Thorn Seed", emoji: "🌰" },
  wispDust: { name: "Wisp Dust", emoji: "✨" },
  ironhornPlate: { name: "Ironhorn Plate", emoji: "🛡️" },
  bakedApple: { name: "Baked Apple", emoji: "🍏", eat: "Heals 1 heart" },
  puffcapSkewer: { name: "Puffcap Skewer", emoji: "🍢", eat: "Heals 3 hearts" },
  meadowStew: { name: "Meadow Stew", emoji: "🍲", eat: "Heals 5 hearts" },
  emberCurry: { name: "Ember Curry", emoji: "🍛", eat: "Heals 2 hearts · keeps you warm in the snow for 5 min" },
  frostmintTea: { name: "Frostmint Tea", emoji: "🍵", eat: "Fills stamina · stamina refills twice as fast for 3 min" },
  thornCrunch: { name: "Thorn Crunch", emoji: "🥨", eat: "Double sword damage for 3 min" },
  glowSoup: { name: "Glow Soup", emoji: "🥣", eat: "Heals all hearts · warm and strong for 3 min" },
  guardianFeast: { name: "Guardian Feast", emoji: "🍱", eat: "Heals all · warm, strong and quick stamina for 5 min" },
};

const RECIPES: Array<{ out: ItemId; needs: Array<[ItemId, number]> }> = [
  { out: "bakedApple", needs: [["apple", 1]] },
  { out: "puffcapSkewer", needs: [["puffcap", 2]] },
  { out: "meadowStew", needs: [["apple", 2], ["puffcap", 1]] },
  { out: "emberCurry", needs: [["emberPepper", 1], ["puffcap", 1]] },
  { out: "frostmintTea", needs: [["frostmint", 1], ["apple", 1]] },
  { out: "thornCrunch", needs: [["thornSeed", 2], ["apple", 1]] },
  { out: "glowSoup", needs: [["wispDust", 1], ["puffcap", 1], ["frostmint", 1]] },
  { out: "guardianFeast", needs: [["ironhornPlate", 1], ["emberPepper", 1], ["apple", 2]] },
];

// --- Monsters -----------------------------------------------------------------------------

const MONSTER_INFO: Record<MonsterKind, { name: string; hp: number; speed: number; reach: number; damage: number; aggro: number; drop: ItemId }> = {
  thornling: { name: "Thornling", hp: 4, speed: 3.4, reach: 1.7, damage: 2, aggro: 13, drop: "thornSeed" },
  rockmite: { name: "Rockmite", hp: 6, speed: 2.6, reach: 1.8, damage: 2, aggro: 11, drop: "crystal" },
  gloomwisp: { name: "Gloomwisp", hp: 3, speed: 3.2, reach: 1.6, damage: 1, aggro: 16, drop: "wispDust" },
  ironhorn: { name: "Ironhorn Guardian", hp: 24, speed: 4.2, reach: 2.8, damage: 4, aggro: 18, drop: "ironhornPlate" },
};
const GUARDIANS = [
  { x: 360, z: -60 },
  { x: -60, z: -360 },
  { x: -380, z: 60 },
];

interface Monster {
  kind: MonsterKind;
  rig: MonsterRig;
  x: number;
  z: number;
  y: number;
  hp: number;
  home: { x: number; z: number };
  facing: number;
  alive: boolean;
  respawnAt: number;
  windup: number;
  cooldown: number;
  hurtUntil: number;
  knock: { x: number; z: number };
  wander: { x: number; z: number; until: number };
  walk: number;
  trial?: string;
  night?: boolean;
  power?: number;
  dying: number;
  frozenUntil: number;
}

interface BossState {
  id: BossId;
  chainLeft: number;
  rig: ReturnType<typeof buildBoss>;
  x: number;
  z: number;
  hp: number;
  facing: number;
  state: "idle" | "charge-windup" | "charge" | "stomp-windup" | "lightning" | "dying";
  timer: number;
  dir: { x: number; z: number };
  hitThisCharge: boolean;
  shocks: Array<{ mesh: THREE.Mesh; r: number; hit: boolean }>;
  strikes: Array<{ mark: THREE.Mesh; bolt: THREE.Mesh; x: number; z: number; at: number; done: boolean }>;
  summoned: number;
  nextSummonHp: number;
  hurtUntil: number;
  walk: number;
}

// --- Save ---------------------------------------------------------------------------------

const SAVE_KEY = "wildwind-save-v1";
interface Save {
  x: number; z: number; hp: number; maxHp: number; maxStamina: number;
  inv: Partial<Record<ItemId, number>>; orbs: number; trials: string[]; spires: string[]; time: number;
  fire: { x: number; z: number };
  gear?: Partial<Record<GearId, number>>; weapon?: WeaponId; bow?: BowId; armor?: ArmorId; arrowType?: ArrowId; chests?: string[]; cookbook?: boolean; windCarrier?: boolean; coins?: number; bossBeaten?: boolean; guardians?: number; wardens?: string[]; feathers?: number[]; featherGifts?: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** Pip the Peddler's stall in Kettleford. */
const PIP = { x: VILLAGE.x - 7, z: VILLAGE.z - 5 };

const SHOP_BUY: Array<{ label: string; price: number; item?: ItemId; gear?: GearId; n: number; once?: boolean }> = [
  { label: "➶ 10 Arrows", price: 20, gear: "arrow", n: 10 },
  { label: "🔥 5 Fire Arrows", price: 35, gear: "fireArrow", n: 5 },
  { label: "❄️ 5 Ice Arrows", price: 35, gear: "iceArrow", n: 5 },
  { label: "🍎 3 Apples", price: 9, item: "apple", n: 3 },
  { label: "🍄 2 Puffcaps", price: 10, item: "puffcap", n: 2 },
  { label: "🌶️ Ember Pepper", price: 12, item: "emberPepper", n: 1 },
  { label: "🌿 Frostmint", price: 12, item: "frostmint", n: 1 },
  { label: "🍲 Meadow Stew", price: 30, item: "meadowStew", n: 1 },
  { label: "🏹 Traveler's Bow", price: 90, gear: "travelerBow", n: 1, once: true },
  { label: "🦺 Leather Guard", price: 80, gear: "leatherGuard", n: 1, once: true },
  { label: "⚔️ Iron Sword", price: 120, gear: "ironSword", n: 1, once: true },
  { label: "🛡️ Stormguard Armor (blocks 1½ hearts)", price: 450, gear: "stormguard", n: 1, once: true },
];
const SELL_PRICES: Partial<Record<ItemId, number>> = { crystal: 12, thornSeed: 4, wispDust: 10, ironhornPlate: 40, emberPepper: 5, frostmint: 5 };

/** Where Wanda the Windkeeper stands (by the Old Gate). */
const WANDA = { x: OLD_GATE.x + 9, z: OLD_GATE.z + 7 };

// --- Sky temples (where trials happen) ----------------------------------------------------------

/** The sky temples float high up, far outside the land. */
const ARENA_Y = 300;
const ARENA_R = 20;
const ARENA_X: Record<TrialKind, number> = { switches: 2000, tiles: 2100, climb: 2200, battle: 2300 };
const ARENA_Z = 0;
/** The Storm Arena, where you fight Gloomhorn. */
type BossId = WardenId | "gloom";
interface BossInfo {
  name: string; title: string; hp: number; look: BossLook; minion: MonsterKind; arenaX: number;
  floor: number; ring: number; cloud: number; strikeColor: number; boltColor: number;
  strikes: [number, number]; charge: number; chain: number; doubleStomp: boolean; hit: number; intro: string; shard: string;
}
const BOSSES: Record<BossId, BossInfo> = {
  bramble: {
    name: "Bramblehorn", title: "🌿 BRAMBLEHORN, WARDEN OF THE WOODS", hp: 40, minion: "thornling", arenaX: 2500,
    look: { hide: 0x3e5a2e, puff: 0x6a8a3a, horn: 0xc8a070, crest: 0xa8ff6a },
    floor: 0x4a5a3a, ring: 0x9ade6a, cloud: 0x2e4a2a, strikeColor: 0x7ad84a, boltColor: 0xb8ff8a,
    strikes: [4, 6], charge: 14, chain: 0, doubleStomp: false, hit: 0, shard: "🌿 Thorn Shard",
    intro: "🌿 Roots creak... BRAMBLEHORN, WARDEN OF THE WOODS wakes up! Thorn spikes burst from the green circles. Jump over its shockwaves!",
  },
  cinder: {
    name: "Cinderhorn", title: "🔥 CINDERHORN, WARDEN OF THE HILLS", hp: 55, minion: "rockmite", arenaX: 2620,
    look: { hide: 0x6a2a1a, puff: 0x3a2a2a, horn: 0xffb040, crest: 0xff7a2a },
    floor: 0x5a3a30, ring: 0xff8a3a, cloud: 0x4a2a22, strikeColor: 0xff6a2a, boltColor: 0xffc860,
    strikes: [6, 8], charge: 18, chain: 1, doubleStomp: false, hit: 1, shard: "🔥 Ember Shard",
    intro: "🔥 The ground glows red... CINDERHORN, WARDEN OF THE HILLS charges out of the smoke! Fire rains on the orange circles!",
  },
  frost: {
    name: "Frosthorn", title: "❄️ FROSTHORN, WARDEN OF THE PEAKS", hp: 70, minion: "rockmite", arenaX: 2740,
    look: { hide: 0xb8d8ee, puff: 0xf4faff, horn: 0x6ab8ff, crest: 0x9fe6ff },
    floor: 0x8aa0b8, ring: 0x9fe6ff, cloud: 0x8aa0c0, strikeColor: 0x6ac8ff, boltColor: 0xe8f8ff,
    strikes: [5, 8], charge: 16, chain: 1, doubleStomp: true, hit: 1, shard: "❄️ Frost Shard",
    intro: "❄️ The air freezes... FROSTHORN, WARDEN OF THE PEAKS stomps TWICE! Jump both rings and dodge the falling icicles!",
  },
  tide: {
    name: "Tidehorn", title: "🌊 TIDEHORN, WARDEN OF THE SHORE", hp: 85, minion: "thornling", arenaX: 2860,
    look: { hide: 0x1a5a6a, puff: 0x3aa8b0, horn: 0xf4ead8, crest: 0x6ff0e0 },
    floor: 0x3a6a70, ring: 0x6ff0e0, cloud: 0x2a4a5a, strikeColor: 0x3ad8e0, boltColor: 0xb8fff8,
    strikes: [6, 9], charge: 21, chain: 2, doubleStomp: true, hit: 2, shard: "🌊 Tide Shard",
    intro: "🌊 Waves crash... TIDEHORN, WARDEN OF THE SHORE charges again and again! Waterspouts burst on the blue circles!",
  },
  gloom: {
    name: "Gloomhorn", title: "⚡ GLOOMHORN, THE STORM BEAST", hp: 120, minion: "gloomwisp", arenaX: 3000,
    look: { hide: 0x3a3a5a, puff: 0x6a6a8a, horn: 0xf4e6a0, crest: 0x9ff8ff },
    floor: 0x5a5a70, ring: 0xa08aff, cloud: 0x4a4a66, strikeColor: 0xff4a6a, boltColor: 0xe8f4ff,
    strikes: [5, 9], charge: 18, chain: 1, doubleStomp: true, hit: 2,  shard: "",
    intro: "⚡ You stepped into the Storm Heart... GLOOMHORN, THE STORM BEAST awakens! It knows every trick the Wardens used. Good luck, Wren!",
  },
};
const WARDENS: WardenId[] = ["bramble", "cinder", "frost", "tide"];
const bossArena = (id: BossId) => ({ x: BOSSES[id].arenaX, z: 0, r: 26 });
/** How tough monsters are in each part of the world. */
const REGION_POWER: Record<Region, number> = { meadow: 0, woods: 1, shore: 1, ember: 2, frost: 3 };
interface Arena {
  cx: number;
  cz: number;
  switches: THREE.Mesh[];
  tiles: Array<{ mesh: THREE.Mesh; x: number; z: number; top: number }>;
  orb: THREE.Mesh;
  goal: THREE.Vector3;
}

/** Height of the floor here: the land, or a sky temple's floor. */
function floorFor(x: number, z: number) {
  return x > 1500 ? ARENA_Y : groundY(x, z);
}

// --- Swaying grass round the player ---------------------------------------------------------

class WildGrass {
  readonly group = new THREE.Group();
  private blades: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private time: { value: number };
  private light: { value: number };
  private center = { x: 1e9, z: 1e9 };

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.0, 1, 0.02], 3));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: 1 } }]),
      vertexShader:
        "uniform float uTime; varying vec3 vC; varying float vH;\n" + THREE.ShaderChunk.fog_pars_vertex +
        "\nvoid main(){ vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0); float h=position.y; float w=sin(uTime*1.7+wp.x*0.25+wp.z*0.18)*0.5+0.5; float g=sin(uTime*0.6+wp.x*0.04)*0.5+0.5; wp.x += (0.15+w*0.25+g*0.25)*h*h; wp.z -= 0.08*w*h*h; vC=instanceColor; vH=h; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;\n" +
        THREE.ShaderChunk.fog_vertex + "\n}",
      fragmentShader:
        "uniform float uLight; varying vec3 vC; varying float vH;\n" + THREE.ShaderChunk.fog_pars_fragment +
        "\nvoid main(){ vec3 c=mix(vC*0.62, vC*1.2+vec3(0.1,0.09,0.0), smoothstep(0.05,0.95,vH))*uLight; gl_FragColor=vec4(c,1.0);\n" +
        THREE.ShaderChunk.fog_fragment + "\n}",
    });
    this.time = mat.uniforms.uTime;
    this.light = mat.uniforms.uLight;
    this.blades = new THREE.InstancedMesh(geo, mat, 34000);
    this.blades.setColorAt(0, new THREE.Color());
    this.blades.frustumCulled = false;
    this.blades.count = 0;
    this.flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 2600);
    this.flowers.setColorAt(0, new THREE.Color());
    this.flowers.frustumCulled = false;
    this.flowers.count = 0;
    this.group.add(this.blades, this.flowers);
  }

  /** Cut patches of grass (they grow back later), and where each patch's blades are. */
  private cutUntil = new Map<number, number>();
  private ranges = new Map<number, [number, number]>();
  private now = 0;
  private static key(gx: number, gz: number) {
    return gx * 100003 + gz;
  }

  /** Cut the grass in a circle (or just in front, if `facing` is given). Returns the patches that were cut. */
  cut(x: number, z: number, radius: number, now: number, facing?: number): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const fx = facing === undefined ? 0 : Math.sin(facing), fz = facing === undefined ? 0 : Math.cos(facing);
    for (let gz = Math.floor(z - radius); gz <= z + radius; gz++) {
      for (let gx = Math.floor(x - radius); gx <= x + radius; gx++) {
        const cx = gx + 0.5 - x, cz = gz + 0.5 - z;
        const d = Math.hypot(cx, cz);
        if (d > radius) continue;
        if (facing !== undefined && d > 0.7 && (cx * fx + cz * fz) / d < -0.1) continue;
        const k = WildGrass.key(gx, gz);
        const r = this.ranges.get(k);
        if (!r || (this.cutUntil.get(k) ?? 0) > now) continue;
        for (let i = r[0]; i < r[0] + r[1]; i++) this.blades.setMatrixAt(i, zero);
        this.cutUntil.set(k, now + 120);
        out.push({ x: gx + 0.5, z: gz + 0.5 });
      }
    }
    if (out.length) this.blades.instanceMatrix.needsUpdate = true;
    return out;
  }

  update(dt: number, x: number, z: number, light: number, now = 0) {
    this.now = now;
    this.time.value += dt;
    this.light.value = light;
    (this.flowers.material as THREE.MeshBasicMaterial).color.setScalar(light);
    if (Math.hypot(x - this.center.x, z - this.center.z) < 5) return;
    this.center = { x, z };
    this.ranges.clear();
    const R = 26;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    const greens = [0x74bc4c, 0x9cd25a, 0xbce26e, 0x5eaa44];
    const golds = [0xd8b45a, 0xc8a04a, 0xe8c86a, 0xb88a3a];
    const woods = [0x5a9a48, 0x4a8a40, 0x6aa850, 0x3f7a3a];
    const petals = [0xfff6dc, 0xffd84a, 0xa8b8ff, 0xff9ac0, 0xff7a6a, 0xd8a8ff];
    let n = 0, f = 0, seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const max = this.blades.instanceMatrix.count;
    for (let gz = Math.floor(z - R); gz <= z + R; gz++) {
      for (let gx = Math.floor(x - R); gx <= x + R; gx++) {
        if ((gx - x) ** 2 + (gz - z) ** 2 > R * R) continue;
        const y = groundY(gx + 0.5, gz + 0.5);
        if (y < 1.8 || y > SNOW_Y - 6 || (regionAt(gx, gz) === "frost" && y > 18)) continue;
        if (slopeAt(gx + 0.5, gz + 0.5) > 0.75) continue;
        if (Math.hypot(gx - VILLAGE.x, gz - VILLAGE.z) < 9) continue;
        const key = WildGrass.key(gx, gz);
        const cutTill = this.cutUntil.get(key);
        if (cutTill !== undefined) {
          if (cutTill > this.now) continue;
          this.cutUntil.delete(key);
        }
        seed = (Math.abs(gx * 73856093) ^ Math.abs(gz * 19349663)) % 2147483646 || 1;
        const first = n;
        const thick = fbm(gx * 0.08 + 5, gz * 0.08, 2);
        const reg = regionAt(gx, gz);
        const pal = reg === "ember" ? golds : reg === "woods" ? woods : greens;
        const per = 3 + Math.floor(thick * 10);
        for (let k = 0; k < per && n < max; k++) {
          const bx = gx + rand(), bz = gz + rand();
          p.set(bx, groundY(bx, bz) - 0.05, bz);
          q.setFromAxisAngle(up, rand() * 6.28);
          const w = 0.45 + rand() * 0.5;
          s.set(w, w * (1.0 + rand() * 0.9) * (0.7 + thick * 0.7), w);
          m.compose(p, q, s);
          this.blades.setMatrixAt(n, m);
          this.blades.setColorAt(n, c.setHex(pal[Math.floor(rand() * 4)]));
          n++;
        }
        this.ranges.set(key, [first, n - first]);
        if (f < 2600 && reg !== "ember" && rand() < 0.16) {
          const bx = gx + rand(), bz = gz + rand();
          m.compose(p.set(bx, groundY(bx, bz) + 0.6 + rand() * 0.3, bz), q.identity(), s.set(1, 1, 1));
          this.flowers.setMatrixAt(f, m);
          this.flowers.setColorAt(f, c.setHex(petals[Math.floor(rand() * petals.length)]));
          f++;
        }
      }
    }
    this.blades.count = n;
    this.flowers.count = f;
    this.blades.instanceMatrix.needsUpdate = true;
    this.blades.instanceColor!.needsUpdate = true;
    this.flowers.instanceMatrix.needsUpdate = true;
    this.flowers.instanceColor!.needsUpdate = true;
  }
}

// --- The game ---------------------------------------------------------------------------------

export class WildGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  private sun = new THREE.DirectionalLight(0xfff1d2, 1.6);
  private hemi = new THREE.HemisphereLight(0xbfe0f4, 0x5a7a44, 0.9);
  private skyUniforms = {
    top: { value: new THREE.Color(0x3f86c8) },
    mid: { value: new THREE.Color(0x8cc1e2) },
    hor: { value: new THREE.Color(0xd3e6e8) },
    warm: { value: new THREE.Color(0xfff1cf) },
    sd: { value: new THREE.Vector3(0, 1, 0) },
    md: { value: new THREE.Vector3(0, 1, 0) },
    night: { value: 0 },
  };
  private air!: Atmosphere;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private grade!: ShaderPass;
  private sky: THREE.Mesh;
  private clouds: THREE.Group[] = [];
  private world: BuiltWorld;
  private grass = new WildGrass();
  private hero: HeroRig;
  private slash!: THREE.Mesh;

  // Player
  private pos = new THREE.Vector3(START.x, 0, START.z);
  private vy = 0;
  private onGround = true;
  private facing = Math.PI;
  private hp = 6;
  private maxHp = 6;
  private stamina = 1;
  private maxStamina = 1;
  private exhausted = false;
  private staminaRestAt = 0;
  private climbing = false;
  /** The tree, tower or wall you're holding on to while climbing. */
  private hold?: { o: Obstacle; ang: number };
  private climbMoving = false;
  /** Climbing up a steep hill or cliff (the keys go by the cliff, not the camera). */
  private onCliff = false;
  private gentleTime = 0;
  private cliffDir = { x: 0, z: -1 };
  private gliding = false;
  private hasGlider = false;
  private swimming = false;
  private fallStartY = 0;
  private walk = 0;
  private swingAt = -10;
  private hurtUntil = 0;
  private knock = { x: 0, z: 0 };
  private lastSafe = { x: START.x, z: START.z };
  private respawnFire = { x: START.x + 4, z: START.z - 3 };
  private fainted = 0;
  private warmUntil = 0;
  private strongUntil = 0;
  private quickUntil = 0;
  private coldTick = 0;
  // Gear
  private gear: Partial<Record<GearId, number>> = { branch: 1, tunic: 1 };
  private weapon: WeaponId = "branch";
  // Charging the spin attack: hold the attack button.
  private attackHeld = false;
  private holdStart = -1;
  private charge = 0;
  private spinAt = -10;
  private spinRing!: THREE.Mesh;
  private bowId?: BowId;
  private armor: ArmorId = "tunic";
  private arrowType: ArrowId = "arrow";
  private bowMode = false;
  private arrows: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; type: ArrowId; dmg: number; life: number }> = [];
  private chestsOpened = new Set<string>();
  private chests: Array<{ id: string; lid: THREE.Object3D; x: number; z: number; y: number }> = [];
  private hasCookbook = false;
  private wall?: THREE.Mesh;
  private bagTab: "weapons" | "bows" | "armor" | "meals" | "materials" | "key" = "weapons";

  // Camera
  private yaw = 0;
  private pitch = 0.32;
  private dist = 7.5;
  private camPos = new THREE.Vector3();

  // Input
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private clicked = false;
  private dragging = false;
  private mouseHeld = false;

  // World state
  private inv: Partial<Record<ItemId, number>> = { apple: 3 };
  private orbs = 0;
  private trialsDone = new Set<string>();
  private spiresDone = new Set<string>();
  private time = 0.3;
  private now = 0;
  private monsters: Monster[] = [];
  private region: Region | "" = "";
  /** The trial you're doing right now (in a floating sky temple far away). */
  private room?: { stone: TrialStone; ret: { x: number; z: number }; hits: number; lit: number; ready: boolean };
  private arenas = new Map<TrialKind, Arena>();
  private menu: "" | "cook" | "items" | "map" | "pause" | "orbs" | "shop" | "quest" | "ending" = "";
  // Coins, the shop, the boss and the animals.
  private coins = 0;
  private bossBeaten = false;
  private guardiansBeaten = 0;
  private bossFight = false;
  private boss?: BossState;
  private bossArenasBuilt = new Set<BossId>();
  private bossId: BossId = "gloom";
  private wardensBeaten = new Set<WardenId>();
  private feathers = new Set<number>();
  private featherGifts = 0;
  private featherMeshes: THREE.Group[] = [];
  private gateGlow?: THREE.Mesh;
  private wildlife!: Wildlife;
  private nextLightningFlash = 0;
  private bramTip = 0;
  private toastUntil = 0;
  private lastTime = performance.now();
  private saveAt = 0;
  private cullAt = 0;

  // HUD
  private el: Record<string, HTMLDivElement> = {};
  private mapCanvas?: HTMLCanvasElement;
  private mapBase?: HTMLCanvasElement;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    // Post effects: a soft glow on bright things, then the color touch.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.45, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE_SHADER);
    this.composer.addPass(this.grade);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    // Sky dome: deep blue on top, hazy at the horizon, a warm glow round the sun.
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `uniform vec3 top,mid,hor,warm,sd,md; uniform float night; varying vec3 vP;
          void main(){
            float y=max(vP.y,0.0); vec3 c=mix(hor,mid,smoothstep(0.0,0.18,y)); c=mix(c,top,smoothstep(0.18,0.7,y));
            float s=max(dot(vP,sd),0.0); c=mix(c,warm,pow(s,6.0)*0.55);
            c+=vec3(1.0,0.97,0.88)*smoothstep(0.9975,0.999,s)*(1.0-night);
            // Twinkling stars at night.
            vec3 p=vP*260.0; vec3 cell=floor(p); float h=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
            float star=step(0.993,h)*smoothstep(0.32,0.0,length(fract(p)-0.5))*(0.6+0.4*sin(h*500.0));
            c+=vec3(star)*night*smoothstep(0.02,0.2,vP.y);
            // The moon, with a soft glow.
            float m=max(dot(vP,md),0.0);
            c+=vec3(0.95,0.96,1.0)*smoothstep(0.9988,0.9992,m)*night + vec3(0.3,0.35,0.5)*pow(m,60.0)*night*0.5;
            gl_FragColor=vec4(c,1.0);
          }`,
      }),
    );
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(0xd3e6e8, 90, 700);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.08;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    this.world = buildWorld(this.scene);
    this.scene.add(this.grass.group);
    this.buildClouds();
    this.buildArenas();
    this.buildBram();
    this.buildWanda();
    this.buildPip();
    this.wildlife = new Wildlife(this.scene);
    this.air = new Atmosphere(this.scene);

    this.hero = buildHero();
    this.scene.add(this.hero.root);
    // The white slash trail that follows the sword.
    const len = 1.5;
    this.slash = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 2.3, 24, 1, -Math.PI / 2, len),
      new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.slash.geometry.rotateX(-Math.PI / 2);
    this.slash.visible = false;
    this.scene.add(this.slash);
    this.spinRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 3.0, 40),
      new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.spinRing.geometry.rotateX(-Math.PI / 2);
    this.spinRing.visible = false;
    this.scene.add(this.spinRing);

    this.load();
    this.rebuildHero();
    this.buildChests();
    this.buildWindWall();
    this.buildGateGlow();
    this.buildLairs();
    this.buildFeathers();
    this.pos.y = this.surfaceAt(this.pos.x, this.pos.z, 999);
    for (const c of CAMPS) for (let i = 0; i < c.count; i++) this.spawnMonster(c.kind, c.x + (i - c.count / 2) * 3, c.z + (i % 2) * 3);
    GUARDIANS.forEach((g) => this.spawnMonster("ironhorn", g.x, g.z));

    this.buildHud();
    this.bindInput();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.save());
    this.resize();
    this.toast("🌄 Welcome to Wildwind! A wind wall surrounds this meadow. Clear the 3 Trial Stones inside to open it!", 7000);
    requestAnimationFrame(() => this.frame());
  }

  // --- Setup -------------------------------------------------------------------------

  private buildClouds() {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = toon(0xffffff, { emissive: 0x7b88a8, emissiveIntensity: 0.25 });
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let c = 0; c < 26; c++) {
      const g = new THREE.Group();
      const parts = 4 + Math.floor(rnd() * 4);
      for (let p = 0; p < parts; p++) {
        const m = new THREE.Mesh(geo, mat);
        const r = 9 + rnd() * 10;
        m.scale.set(r * 1.3, r * 0.75, r);
        m.position.set((p - parts / 2) * 13 + rnd() * 6, rnd() * 7, rnd() * 10);
        g.add(m);
      }
      g.position.set((rnd() - 0.5) * 1400, 150 + rnd() * 70, (rnd() - 0.5) * 1400);
      this.scene.add(g);
      this.clouds.push(g);
    }
  }

  /** Old Bram, the cook of Kettleford, who gives you tips. */
  private buildBram() {
    const g = new THREE.Group();
    const robe = inked(new THREE.CylinderGeometry(0.3, 0.45, 1.3, 12), toon(0x6a8a4a));
    robe.position.y = 0.65;
    const head = inked(new THREE.SphereGeometry(0.27, 14, 10), toon(0xe8b48c));
    head.position.y = 1.55;
    const beard = inked(new THREE.ConeGeometry(0.2, 0.45, 10), toon(0xeeeeee));
    beard.position.set(0, 1.3, 0.16);
    beard.rotation.x = Math.PI;
    const hat = inked(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 12), toon(0xf4f0e8));
    hat.position.y = 1.85;
    g.add(robe, head, beard, hat);
    const x = VILLAGE.x + 3, z = VILLAGE.z + 2;
    g.position.set(x, groundY(x, z), z);
    g.rotation.y = 2.2;
    this.scene.add(g);
  }

  /** Wanda the Windkeeper stands by the Old Gate. Bring her 5 Wind Pearls for the Wind Carrier. */
  private buildWanda() {
    const g = new THREE.Group();
    const cloak = inked(new THREE.ConeGeometry(0.55, 1.5, 14), toon(0x3a8aa0));
    cloak.position.y = 0.75;
    const scarf = inked(new THREE.CylinderGeometry(0.26, 0.3, 0.18, 12), toon(0xf4e6a0));
    scarf.position.y = 1.35;
    const head = inked(new THREE.SphereGeometry(0.26, 14, 10), toon(0xd8a07c));
    head.position.y = 1.65;
    const hair = inked(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), toon(0xe8e8f0), 1.04);
    hair.position.set(0, 1.68, -0.03);
    hair.rotation.x = 0.3;
    const hat = inked(new THREE.ConeGeometry(0.34, 0.8, 12), toon(0x2a6a80));
    hat.position.y = 2.15;
    const staff = inked(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 6), toon(0x8a6440));
    staff.position.set(0.45, 1.0, 0.1);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0x9ff8ff }));
    gem.position.set(0.45, 2.08, 0.1);
    g.add(cloak, scarf, head, hair, hat, staff, gem);
    g.position.set(WANDA.x, groundY(WANDA.x, WANDA.z), WANDA.z);
    g.rotation.y = Math.atan2(START.x - WANDA.x, START.z - WANDA.z);
    this.scene.add(g);
    addObstacle({ x: WANDA.x, z: WANDA.z, r: 0.5, top: 2.2, base: groundY(WANDA.x, WANDA.z) });
  }

  private talkWanda() {
    const earned = this.trialsDone.size;
    if (this.featherReward()) return;
    if (this.hasGlider && this.feathers.size > 0 && Math.random() < 0.5) {
      this.toast(`🧙‍♀️ Wanda: Sky Feathers hide on hilltops all over Wildwind. You have ${this.feathers.size}. Bring me every 10 and I'll reward you! (Next at ${(this.featherGifts + 1) * 10})`, 7000);
    } else if (this.hasGlider) {
      this.toast("🧙‍♀️ Wanda: Fly well, Wren! Jump off something high, then press SPACE in the air to open the Wind Carrier. Gliding uses stamina!", 7000);
    } else if (earned >= 5) {
      this.hasGlider = true;
      this.toast("🧙‍♀️ Wanda: Five Wind Pearls! The wind trusts you now. Take this WIND CARRIER 🪂 Jump off something high and press SPACE in the air to glide!", 9000);
      this.save();
    } else {
      this.toast(`🧙‍♀️ Wanda the Windkeeper: Bring me 5 Wind Pearls from the Trial Stones and I'll give you my Wind Carrier 🪂 You've earned ${earned} of 5.`, 7000);
    }
  }

  private spawnMonster(kind: MonsterKind, x: number, z: number, extra: Partial<Monster> = {}): Monster {
    const rig = buildMonster(kind);
    if (kind === "ironhorn") rig.root.scale.setScalar(1.4);
    const power = extra.power ?? (x > 1500 ? 0 : REGION_POWER[regionAt(x, z)]);
    if (power >= 2 && kind !== "ironhorn") rig.root.scale.multiplyScalar(1.15);
    this.scene.add(rig.root);
    const m: Monster = {
      kind, rig, x, z, y: floorFor(x, z), power, hp: Math.round(MONSTER_INFO[kind].hp * (1 + power * (kind === "ironhorn" ? 0.25 : 0.5))), home: { x, z }, facing: Math.random() * 6, alive: true,
      respawnAt: 0, windup: 0, cooldown: 0, hurtUntil: 0, knock: { x: 0, z: 0 }, wander: { x, z, until: 0 }, walk: 0, dying: 0, frozenUntil: 0, ...extra,
    };
    this.monsters.push(m);
    return m;
  }

  // --- Input -------------------------------------------------------------------------

  private bindInput() {
    const canvas = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 2) {
        this.dragging = true;
        return;
      }
      if (e.button !== 0 || this.menu) return;
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
      this.clicked = true;
      this.mouseHeld = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) this.dragging = false;
      if (e.button === 0) this.mouseHeld = false;
    });
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas || this.dragging) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      }
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.dist = clamp(this.dist + Math.sign(e.deltaY) * 0.8, 3, 16);
    }, { passive: false });
    document.addEventListener("pointerlockchange", () => {
      if (document.pointerLockElement !== canvas && !this.menu) this.el.hint.style.display = "block";
      else this.el.hint.style.display = "none";
    });
  }

  private justPressed(code: string) {
    return this.pressed.has(code);
  }

  // --- Main loop ---------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.lastTime) / 1000);
    this.lastTime = t;
    this.now += dt;

    if (this.justPressed("Escape") || this.justPressed("KeyP")) this.toggleMenu(this.menu ? "" : "pause");
    else if (this.justPressed("KeyM")) this.toggleMenu(this.menu === "map" ? "" : "map");
    else if (this.justPressed("KeyQ") || (this.justPressed("KeyJ") && this.menu === "quest")) this.toggleMenu(this.menu === "quest" ? "" : "quest");
    else if (this.justPressed("KeyI") || this.justPressed("KeyL") || this.justPressed("Tab")) this.toggleMenu(this.menu === "items" ? "" : "items");

    if (this.menu) this.updateMenu();
    else this.update(dt);

    this.updateLighting(dt);
    this.updateCamera(dt);
    this.updateHud();
    this.composer.render();
    this.pressed.clear();
    this.mouseDX = this.mouseDY = 0;
    this.clicked = false;
    if (this.now > this.saveAt) {
      this.saveAt = this.now + 5;
      this.save();
    }
  }

  private update(dt: number) {
    this.time = (this.time + dt / 720) % 1;
    if (this.fainted > 0) {
      this.fainted -= dt;
      if (this.fainted <= 0) this.revive();
      return;
    }
    this.updatePlayer(dt);
    this.updateMonsters(dt);
    this.updateTrial(dt);
    this.updateArrows(dt);
    this.updateBoss(dt);
    this.updateFeathers();
    this.updateWindWall();
    this.wildlife.update(dt, this.pos.x, this.pos.z, this.now, !!this.room || this.bossFight);
    this.updateInteract();
    this.updateWorldBits(dt);
    if (!this.room) this.grass.update(dt, this.pos.x, this.pos.z, 1 - this.nightAmount() * 0.7, this.now);
  }

  // --- Player --------------------------------------------------------------------------

  /** The ground (or the top of a tree, tower or house) under you. */
  private surfaceAt(x: number, z: number, y: number): number {
    const ac = this.arenaCenter();
    let s = x > 1500 ? (Math.hypot(x - ac.x, z - ac.z) < ac.r ? ARENA_Y : -9999) : groundY(x, z);
    for (const o of obstaclesNear(x, z)) {
      if (Math.hypot(x - o.x, z - o.z) > o.r) continue;
      const top = o.base + o.top;
      if (y >= top - 0.6) s = Math.max(s, top);
    }
    return s;
  }

  private useStamina(amount: number) {
    this.stamina = Math.max(0, this.stamina - amount);
    this.staminaRestAt = this.now + 0.6;
    if (this.stamina <= 0) this.exhausted = true;
  }

  private updatePlayer(dt: number) {
    const k = this.keys;
    let ix = 0, iz = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) iz -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) iz += 1;
    if (k.has("KeyA")) ix -= 1;
    if (k.has("KeyD")) ix += 1;
    // Holding on to a wall: climb up, down or sideways instead.
    if (this.hold) {
      this.climbWall(dt);
      return;
    }
    // On a steep cliff you walked up into, the keys go by the cliff, not the camera:
    // up climbs up, down climbs down, left and right go sideways (one at a time).
    const e = 0.8;
    let ux = groundY(this.pos.x + e, this.pos.z) - groundY(this.pos.x - e, this.pos.z);
    let uz = groundY(this.pos.x, this.pos.z + e) - groundY(this.pos.x, this.pos.z - e);
    const ul = Math.hypot(ux, uz);
    const steepness = ul / (2 * e);
    ux /= ul || 1;
    uz /= ul || 1;
    const onTerrain = this.onGround && !this.room && this.pos.y < groundY(this.pos.x, this.pos.z) + 0.3;
    // Cliff mode only ends after the ground has been gentle for a moment (not on little bumps).
    if (this.onCliff) {
      this.gentleTime = steepness < 0.6 ? this.gentleTime + dt : 0;
      if (!onTerrain || this.gentleTime > 0.35) this.onCliff = false;
    }
    const cliffArrows = this.onCliff;
    if (!cliffArrows) {
      if (k.has("ArrowLeft")) this.yaw += dt * 2.2;
      if (k.has("ArrowRight")) this.yaw -= dt * 2.2;
    } else if (k.has("ArrowLeft")) ix = -1;
    else if (k.has("ArrowRight")) ix = 1;
    // On a cliff: one way at a time (sideways wins, no diagonals).
    if (cliffArrows && ix !== 0) iz = 0;
    const len = Math.hypot(ix, iz);
    let dx = 0, dz = 0;
    if (len > 0) {
      // Turn the input round to match the camera.
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      dx = (ix * cos + iz * sin) / len;
      dz = (-ix * sin + iz * cos) / len;
    }
    // Walking up into a steep slope starts cliff climbing.
    if (!this.onCliff && onTerrain && steepness > 0.85 && len > 0 && dx * ux + dz * uz > 0.1) {
      // Start climbing: remember which way the cliff goes, so you don't turn while climbing.
      this.onCliff = true;
      this.cliffDir = { x: ux, z: uz };
      this.facing = Math.atan2(ux, uz);
    }
    const cliff = this.onCliff;
    if (cliff) {
      ux = this.cliffDir.x;
      uz = this.cliffDir.z;
      dx = dz = 0;
      if (len > 0) {
        // Up and down the cliff, or sideways along it (never both at once).
        const up = -iz / len, side = ix / len;
        dx = ux * up + -uz * side;
        dz = uz * up + ux * side;
      }
    }
    const moving = len > 0;
    const ground = this.surfaceAt(this.pos.x, this.pos.z, this.pos.y);
    const inWater = ground < WATER_Y - 0.9 && this.pos.y <= WATER_Y - 0.5;
    const sprint = (k.has("ShiftLeft") || k.has("ShiftRight")) && moving && this.onGround && !this.exhausted && !inWater && !cliff;

    // Jump.
    if (this.justPressed("Space")) {
      if (this.onGround && !inWater && !this.exhausted) {
        this.vy = 7.5;
        this.onGround = false;
        this.climbing = false;
        this.fallStartY = this.pos.y;
      } else if (this.climbing && this.stamina > 0.1) {
        // Leap up the cliff.
        this.useStamina(0.12);
        this.vy = 6;
        this.onGround = false;
      } else if (!this.onGround && !inWater && this.hasGlider) {
        // Open (or close) the Wind Carrier in the air.
        this.gliding = !this.gliding && this.stamina > 0;
      }
    }

    let speed = this.exhausted ? 3 : this.charge > 0 ? 2.6 : cliff ? 2.4 : sprint ? 9 : 5.4;
    if (this.gliding) speed = 8.5;
    if (inWater) speed = this.exhausted ? 1.4 : 3.2;
    this.swimming = inWater;

    // Knockback from hits.
    this.pos.x += this.knock.x * dt;
    this.pos.z += this.knock.z * dt;
    this.knock.x *= Math.exp(-dt * 7);
    this.knock.z *= Math.exp(-dt * 7);

    let nx = this.pos.x + dx * speed * dt;
    let nz = this.pos.z + dz * speed * dt;
    this.climbing = false;

    // Bumping into trees, towers and houses: climb them, or slide round.
    let pushedInto = false;
    for (const o of obstaclesNear(nx, nz)) {
      const top = o.base + o.top;
      if (this.pos.y >= top - 0.3) continue;
      const ox = nx - o.x, oz = nz - o.z;
      const d = Math.hypot(ox, oz);
      const minD = o.r + 0.35;
      if (d >= minD || d === 0) continue;
      nx = o.x + (ox / d) * minD;
      nz = o.z + (oz / d) * minD;
      // Pushing into it for a moment: grab on and start climbing!
      const pushing = moving && (dx * -ox + dz * -oz) / d > 0.6 && !this.exhausted && !inWater && top - this.pos.y > 0.9;
      if (pushing) pushedInto = true;
      if (pushing && this.pushTime > 0.22) {
        this.hold = { o, ang: Math.atan2(oz, ox) };
        this.pushTime = 0;
        this.gliding = false;
        this.climbing = true;
        this.vy = 0;
        this.pos.x = nx;
        this.pos.z = nz;
        this.facing = Math.atan2(-ox, -oz);
        if (this.climbTipAt < this.now) {
          this.climbTipAt = this.now + 60;
          this.toast("🧗 Climbing! ↑ up · ↓ down · ← → sideways (one way at a time) · SPACE leap up · SHIFT let go");
        }
        return;
      }
    }

    this.pushTime = pushedInto ? this.pushTime + dt : 0;

    // Steep ground: climb it slowly using stamina.
    const here = floorFor(this.pos.x, this.pos.z);
    const there = floorFor(nx, nz);
    const step = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    if (!this.climbing && moving && step > 0 && this.pos.y <= here + 0.4) {
      const rise = there - here;
      if (rise / step > 1.0) {
        if (this.exhausted) {
          nx = this.pos.x;
          nz = this.pos.z;
        } else {
          this.climbing = true;
          this.climbMoving = true;
          // Any climb up the ground locks your direction (so you don't turn while going up).
          if (!this.onCliff && !this.room) {
            const e2 = 0.8;
            const gx = groundY(this.pos.x + e2, this.pos.z) - groundY(this.pos.x - e2, this.pos.z);
            const gz = groundY(this.pos.x, this.pos.z + e2) - groundY(this.pos.x, this.pos.z - e2);
            const gl = Math.hypot(gx, gz) || 1;
            this.onCliff = true;
            this.gentleTime = 0;
            this.cliffDir = { x: gx / gl, z: gz / gl };
            this.facing = Math.atan2(gx, gz);
          }
          const allowed = (2.6 * dt) / rise;
          if (allowed < 1) {
            nx = this.pos.x + (nx - this.pos.x) * allowed;
            nz = this.pos.z + (nz - this.pos.z) * allowed;
          }
          this.useStamina(0.04 * dt);
        }
      }
    }
    // Hanging on a cliff without moving still uses a little stamina; with none left, you slide down.
    if (!moving && this.onGround && !this.room && slopeAt(this.pos.x, this.pos.z) > 1.1 && !inWater) {
      if (this.exhausted) {
        const e = 1;
        const gx = groundY(this.pos.x + e, this.pos.z) - groundY(this.pos.x - e, this.pos.z);
        const gz = groundY(this.pos.x, this.pos.z + e) - groundY(this.pos.x, this.pos.z - e);
        const gl = Math.hypot(gx, gz) || 1;
        nx -= (gx / gl) * 4 * dt;
        nz -= (gz / gl) * 4 * dt;
      } else {
        this.climbing = true;
        this.climbMoving = false;
        this.useStamina(0.01 * dt);
      }
    }
    nx = clamp(nx, -HALF + 4, HALF - 4);
    nz = clamp(nz, -HALF + 4, HALF - 4);
    this.pos.x = nx;
    this.pos.z = nz;

    // Up and down.
    const surf = this.surfaceAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.climbing || inWater) this.gliding = false;
    if (this.climbing) {
      this.onGround = true;
      if (this.pos.y < surf) this.pos.y = surf;
      this.fallStartY = this.pos.y;
    } else if (inWater) {
      this.pos.y = WATER_Y - 0.6;
      this.vy = 0;
      this.onGround = false;
      this.fallStartY = this.pos.y;
      if (moving) this.useStamina(0.1 * dt);
      if (this.exhausted && this.stamina <= 0) {
        // Too tired to swim: back to shore.
        this.damage(2, 0, 0, false);
        this.pos.set(this.lastSafe.x, this.surfaceAt(this.lastSafe.x, this.lastSafe.z, 999), this.lastSafe.z);
        this.stamina = this.maxStamina * 0.5;
        this.exhausted = false;
        this.toast("💦 Too tired to swim! You washed back to shore.");
      }
    } else {
      const wasGround = this.onGround;
      if (wasGround && this.pos.y - surf < 0.7 && this.vy <= 0) {
        // Walking down hills: stay on the ground.
        this.pos.y = surf;
        this.vy = 0;
      } else {
        if (wasGround) this.fallStartY = this.pos.y;
        this.onGround = false;
        this.vy -= (this.vy > 0 ? 22 : 30) * dt;
        if (this.gliding) {
          this.vy = Math.max(this.vy, -2.2);
          this.useStamina(0.085 * dt);
          if (this.stamina <= 0) this.gliding = false;
        }
        this.pos.y += this.vy * dt;
        if (this.pos.y <= surf) {
          const fell = this.fallStartY - surf;
          this.pos.y = surf;
          this.vy = 0;
          this.onGround = true;
          if (!this.gliding && fell > 11) {
            const hurt = Math.min(this.maxHp, Math.ceil((fell - 11) / 3) + 1);
            this.damage(hurt, 0, 0, false);
            this.toast(this.hasGlider ? "💥 Ouch! That was a long fall. Press SPACE in the air to open your Wind Carrier!" : "💥 Ouch! That was a long fall. Climb down instead of jumping!");
          }
          this.gliding = false;
        }
        if (this.gliding) this.fallStartY = this.pos.y;
      }
    }

    // Stamina.
    if (sprint) this.useStamina(0.2 * dt);
    if (this.onGround && !this.climbing && !sprint && !inWater && this.now > this.staminaRestAt) {
      const rate = this.now < this.quickUntil ? 0.8 : 0.4;
      this.stamina = Math.min(this.maxStamina, this.stamina + rate * dt);
      if (this.stamina >= this.maxStamina) this.exhausted = false;
    }

    if (this.onGround && !inWater && !this.climbing && !this.room && groundY(this.pos.x, this.pos.z) > 0.5) {
      this.lastSafe = { x: this.pos.x, z: this.pos.z };
    }

    // Cold in the Frostpeaks without a warm meal.
    if (regionAt(this.pos.x, this.pos.z) === "frost" && this.pos.y > 18 && this.now > this.warmUntil && !ARMORS[this.armor].warm) {
      this.coldTick += dt;
      if (this.coldTick > 5) {
        this.coldTick = 0;
        this.damage(1, 0, 0, false);
        this.toast("🥶 Brrr! It's freezing up here. Eat an Ember Curry or wear a Snowfur Coat to stay warm.");
      }
    } else this.coldTick = 0;

    // Switch between sword and bow (X), and arrow type (Z).
    if (this.justPressed("KeyX")) {
      if (!this.bowId) this.toast("You don't have a bow yet. Look for treasure chests! 🎁");
      else {
        this.bowMode = !this.bowMode;
        this.toast(this.bowMode ? `🏹 Bow out! Click or F to shoot ${ARROWS[this.arrowType].name}s · Z changes arrows` : "🗡️ Sword out!");
      }
    }
    if (this.justPressed("KeyZ")) {
      const kinds = (Object.keys(ARROWS) as ArrowId[]).filter((a) => (this.gear[a] ?? 0) > 0);
      if (kinds.length) {
        this.arrowType = kinds[(kinds.indexOf(this.arrowType) + 1) % kinds.length];
        this.toast(`${ARROWS[this.arrowType].emoji} ${ARROWS[this.arrowType].name}s ×${this.gear[this.arrowType]}`);
      }
    }
    // Sword swing or bow shot.
    const pressedAttack = this.clicked || this.justPressed("KeyJ") || this.justPressed("KeyF");
    const canSwing = !this.climbing && !this.swimming && !this.gliding && this.now - this.spinAt > 0.45;
    if (pressedAttack && this.now - this.swingAt > 0.42 && !this.climbing && !this.swimming) {
      if (this.bowMode && this.bowId) {
        this.swingAt = this.now;
        this.shootArrow();
      } else if (canSwing) {
        this.swingAt = this.now;
        this.hitMonsters(false);
        this.cutGrass(2.4 + WEAPONS[this.weapon].length * 0.4, this.facing);
      }
    }
    // Hold the button to charge a spin attack; let go when it flashes.
    this.attackHeld = this.mouseHeld || k.has("KeyF") || k.has("KeyJ");
    if (pressedAttack && !this.bowMode) this.holdStart = this.now;
    if (this.attackHeld && this.holdStart >= 0 && !this.bowMode && canSwing) {
      this.charge = clamp((this.now - this.holdStart - 0.3) / 0.7, 0, 1);
    } else {
      if (this.charge >= 1 && canSwing && !this.bowMode) this.spinAttack();
      this.charge = 0;
      if (!this.attackHeld) this.holdStart = -1;
    }

    // Model.
    if (moving && !this.climbing && !cliff) this.facing += angleDiff(Math.atan2(dx, dz), this.facing) * Math.min(1, dt * 12);
    this.animateHero(dt, moving, speed);
  }

  private climbTipAt = 0;
  private pushTime = 0;
  private swimPhase = 0;
  private ripples: Array<{ mesh: THREE.Mesh; age: number }> = [];
  private nextRippleAt = 0;

  /** Rings that spread out on the water round you while you swim. */
  private updateRipples(dt: number, moving: boolean) {
    if (this.swimming && this.now > this.nextRippleAt) {
      this.nextRippleAt = this.now + (moving ? 0.3 : 0.9);
      let r = this.ripples.find((x) => x.age >= 1);
      if (!r) {
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 0.9, 32),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
        );
        mesh.rotation.x = -Math.PI / 2;
        this.scene.add(mesh);
        r = { mesh, age: 1 };
        this.ripples.push(r);
      }
      r.age = 0;
      r.mesh.position.set(this.pos.x, WATER_Y + 0.03, this.pos.z);
    }
    for (const r of this.ripples) {
      if (r.age >= 1) {
        r.mesh.visible = false;
        continue;
      }
      r.age = Math.min(1, r.age + dt / 1.4);
      r.mesh.visible = true;
      r.mesh.scale.setScalar(0.8 + r.age * 2.6);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - r.age);
    }
  }
  private climbPhase = 0;

  /** Holding on to a tree, tower or wall: up, down or sideways (one way at a time). */
  private climbWall(dt: number) {
    const k = this.keys;
    const h = this.hold!;
    const o = h.o;
    const top = o.base + o.top;
    // Hug the wall: towers get thinner going up, so the distance changes with height.
    const t = clamp((this.pos.y - o.base) / Math.max(0.1, o.top), 0, 1);
    const R = o.r + ((o.rTop ?? o.r) - o.r) * t + 0.32;
    let up = 0, side = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) up += 1;
    if (k.has("KeyS") || k.has("ArrowDown")) up -= 1;
    if (k.has("KeyA") || k.has("ArrowLeft")) side -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) side += 1;
    // One way at a time: going sideways stops you going up or down (no diagonals).
    if (side !== 0) up = 0;
    const letGo = () => {
      this.hold = undefined;
      this.climbing = false;
      this.onGround = false;
      this.vy = 0;
      this.fallStartY = this.pos.y;
      // Push off the wall a little.
      this.pos.x += Math.cos(h.ang) * 0.3;
      this.pos.z += Math.sin(h.ang) * 0.3;
    };
    this.climbing = true;
    this.onGround = true;
    this.climbMoving = up !== 0 || side !== 0;
    if (this.justPressed("ShiftLeft") || this.justPressed("ShiftRight") || this.exhausted) {
      if (this.exhausted) this.toast("😮‍💨 Out of stamina! You lost your grip.");
      letGo();
      this.animateHero(dt, false, 0);
      return;
    }
    if (this.justPressed("Space") && this.stamina > 0.12) {
      this.useStamina(0.12);
      this.pos.y += 1.6;
    }
    this.pos.y += up * 2.4 * dt;
    // Sideways: round the tree or tower. Facing the wall, "right" is clockwise seen from above.
    h.ang -= (side * 1.6 * dt) / Math.max(1.2, R);
    this.useStamina((this.climbMoving ? 0.04 : 0.008) * dt);
    this.pos.x = o.x + Math.cos(h.ang) * R;
    this.pos.z = o.z + Math.sin(h.ang) * R;
    this.facing = Math.atan2(-Math.cos(h.ang), -Math.sin(h.ang));
    const floor = floorFor(this.pos.x, this.pos.z);
    if (this.pos.y < floor && up >= 0) {
      // Going round on a slope: stay on the wall, just above the ground.
      this.pos.y = floor;
    } else if (this.pos.y <= floor + 0.02 && up < 0) {
      // Climbed back down to the ground.
      this.pos.y = floor;
      this.hold = undefined;
      this.climbing = false;
      if (up < 0) this.pos.x += Math.cos(h.ang) * 0.3, this.pos.z += Math.sin(h.ang) * 0.3;
    } else if (this.pos.y >= top - 0.05) {
      // Made it to the top: pull up and stand on it.
      this.pos.y = top;
      this.pos.x = o.x + Math.cos(h.ang) * o.r * 0.45;
      this.pos.z = o.z + Math.sin(h.ang) * o.r * 0.45;
      this.hold = undefined;
      this.climbing = false;
    }
    this.fallStartY = this.pos.y;
    this.animateHero(dt, false, 0);
  }

  private animateHero(dt: number, moving: boolean, speed: number) {
    const h = this.hero;
    this.updateRipples(dt, moving);
    h.root.position.copy(this.pos);
    h.root.rotation.y = this.facing;
    h.glider.visible = this.gliding;
    this.walk += dt * (moving ? speed * 1.7 : 0);
    const swing = this.now - this.swingAt < 0.3 ? (this.now - this.swingAt) / 0.3 : -1;
    const s = Math.sin(this.walk);
    // Swimming: flat on the water for the front crawl, upright when treading water.
    const crawl = this.swimming && moving;
    if (this.swimming) this.swimPhase += dt * (crawl ? 5.5 : 2.5);
    h.body.rotation.x = crawl ? 1.38 : this.swimming ? 0.18 : this.hold ? 0.14 : 0;
    h.body.position.y = crawl ? 0.62 + Math.sin(this.swimPhase * 2) * 0.04 : this.swimming ? 0.05 + Math.sin(this.swimPhase) * 0.08 : moving && this.onGround ? Math.abs(s) * 0.05 : 0;
    h.body.rotation.z = crawl ? Math.sin(this.swimPhase) * 0.18 : 0;
    h.head.rotation.x = crawl ? -1.05 : 0;
    if (this.climbing) {
      // Climbing hands and feet only move when you climb.
      if (this.climbMoving) this.climbPhase += dt * 8;
      const c = Math.sin(this.climbPhase);
      h.armL.rotation.set(-2.6 + c * 0.3, 0, 0);
      h.armR.rotation.set(-2.6 - c * 0.3, 0, 0);
      h.legL.rotation.x = -0.5 + c * 0.4;
      h.legR.rotation.x = -0.5 - c * 0.4;
    } else if (this.gliding) {
      h.armL.rotation.set(-3.0, 0, -0.2);
      h.armR.rotation.set(-3.0, 0, 0.2);
      h.legL.rotation.x = 0.3;
      h.legR.rotation.x = 0.5;
    } else if (crawl) {
      // Front crawl: arms windmill over one after the other, legs flutter-kick.
      const p = this.swimPhase;
      h.armL.rotation.set(-(p % (Math.PI * 2)), 0, -0.15);
      h.armR.rotation.set(-((p + Math.PI) % (Math.PI * 2)), 0, 0.15);
      const kick = Math.sin(this.now * 15) * 0.32;
      h.legL.rotation.x = kick;
      h.legR.rotation.x = -kick;
    } else if (this.swimming) {
      // Treading water: arms sweep side to side, slow kicks.
      const c = Math.sin(this.swimPhase);
      h.armL.rotation.set(-0.5 + c * 0.25, 0, -1.0 + c * 0.45);
      h.armR.rotation.set(-0.5 - c * 0.25, 0, 1.0 - c * 0.45);
      h.legL.rotation.x = c * 0.45;
      h.legR.rotation.x = -c * 0.45;
    } else {
      const amt = moving ? Math.min(1, speed / 6) : 0;
      h.legL.rotation.x = s * 0.7 * amt;
      h.legR.rotation.x = -s * 0.7 * amt;
      h.armL.rotation.set(-s * 0.6 * amt, 0, 0);
      h.armR.rotation.set(s * 0.6 * amt, 0, 0);
      if (!this.onGround) {
        h.legL.rotation.x = -0.6;
        h.legR.rotation.x = 0.3;
        h.armL.rotation.set(-0.8, 0, -0.4);
      }
    }
    // Charge glow on the blade: grows while you hold, flashes when ready.
    const glow = h.sword.getObjectByName("chargeGlow") as THREE.Mesh | undefined;
    if (glow) {
      const gm = glow.material as THREE.MeshBasicMaterial;
      gm.opacity = this.charge >= 1 ? 0.6 + Math.sin(this.now * 30) * 0.35 : this.charge * 0.6;
      glow.scale.setScalar(0.6 + this.charge * 1.2);
    }
    if (this.charge > 0) {
      // Sword held back over the shoulder, ready to spin.
      h.armR.rotation.set(-1.2, 1.6, 0);
    }
    // Spin attack: Wren turns all the way round with the sword held out.
    const spin = (this.now - this.spinAt) / 0.45;
    const ring = this.spinRing;
    if (spin >= 0 && spin < 1) {
      h.root.rotation.y = this.facing - spin * Math.PI * 2;
      h.armR.rotation.set(-1.5, 1.4, 0);
      ring.visible = true;
      ring.position.set(this.pos.x, this.pos.y + 1.05, this.pos.z);
      ring.scale.setScalar(0.7 + spin * 0.4);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - spin);
    } else ring.visible = false;
    // Sword slash: sweeps from Wren's left to right (left to right on your screen, too).
    const slash = this.slash;
    if (swing >= 0 && !this.bowMode && !(spin >= 0 && spin < 1)) {
      const e = 1 - (1 - swing) * (1 - swing);
      const sweep = 1.3 - e * 2.7;
      h.armR.rotation.set(-1.45, sweep, 0);
      slash.visible = true;
      slash.position.set(this.pos.x, this.pos.y + 1.05, this.pos.z);
      slash.rotation.set(0, this.facing + sweep, 0);
      (slash.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - swing);
    } else slash.visible = false;
    if (this.bowMode && !this.climbing && !this.swimming && !this.gliding) {
      // Aiming: bow arm out front, string hand pulled back.
      h.armL.rotation.set(-1.5, 0, 0);
      h.armR.rotation.set(-1.4, 0.4, 0);
    }
    h.sword.visible = !this.swimming && !this.bowMode && !this.climbing && !this.gliding;
    h.bow.visible = this.bowMode && !this.swimming && !this.climbing;
    // Head and hair stay still while climbing; otherwise a little look-around.
    h.head.rotation.y = this.climbing || this.hold ? 0 : Math.sin(this.now * 0.5) * 0.15;
    h.tufts.forEach((t, i) => (t.rotation.y = this.climbing || this.hold ? 0 : Math.sin(this.now * 5 + i) * 0.12));
    // Flash when hurt.
    h.root.visible = !(this.now < this.hurtUntil && Math.floor(this.now * 14) % 2 === 0);
  }

  private damage(halves: number, fromX: number, fromZ: number, armor = true) {
    if (this.now < this.hurtUntil || this.fainted > 0) return;
    if (armor) halves = Math.max(1, halves - ARMORS[this.armor].defense);
    this.hp = Math.max(0, this.hp - halves);
    this.hurtUntil = this.now + 0.9;
    if (fromX || fromZ) {
      const dx = this.pos.x - fromX, dz = this.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
      this.knock = { x: (dx / d) * 9, z: (dz / d) * 9 };
    }
    if (this.hp <= 0) {
      this.fainted = 2.5;
      this.hold = undefined;
      this.gliding = false;
      this.hero.root.rotation.z = Math.PI / 2;
      this.toast("💫 You fainted! Waking up at your last campfire...", 2500);
    }
  }

  private revive() {
    this.hero.root.rotation.z = 0;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    const f = this.respawnFire;
    this.pos.set(f.x + 2, 0, f.z + 2);
    this.pos.y = this.surfaceAt(this.pos.x, this.pos.z, 999);
    this.onGround = true;
    this.vy = 0;
    if (this.room) this.leaveTrial(false);
    if (this.bossFight) this.leaveBoss(false);
  }

  // --- Monsters --------------------------------------------------------------------

  /** Spin attack: a full circle that hits everything round you twice as hard, and cuts the grass. */
  private spinAttack() {
    if (this.stamina < 0.15) {
      this.toast("😮‍💨 Not enough stamina for a spin attack!");
      return;
    }
    this.useStamina(0.25);
    this.spinAt = this.now;
    this.swingAt = this.now;
    this.hitMonsters(true);
    this.cutGrass(3.3);
  }

  /** Cut the grass in front of you (or all round) and sometimes find things hidden in it. */
  private cutGrass(radius: number, facing?: number) {
    const cells = this.grass.cut(this.pos.x, this.pos.z, radius, this.now, facing);
    const found: string[] = [];
    for (let i = 0; i < cells.length; i++) {
      const r = Math.random();
      if (r > 0.06) continue;
      const roll = Math.random();
      if (roll < 0.22) {
        const n = 1 + Math.floor(Math.random() * 3);
        this.coins += n;
        found.push(`🪙 ${n} coin${n > 1 ? "s" : ""}`);
      } else if (roll < 0.4 && this.bowId) {
        this.gear.arrow = (this.gear.arrow ?? 0) + 2;
        found.push("➶ 2 Arrows");
      } else if (roll < 0.55) {
        this.give("apple", 1);
        found.push("🍎 Apple");
      } else if (roll < 0.8) {
        this.give("puffcap", 1);
        found.push("🍄 Puffcap");
      } else if (roll < 0.95) {
        this.give("thornSeed", 1);
        found.push("🌰 Thorn Seed");
      } else {
        this.give("crystal", 1);
        found.push("💎 Crystal!");
      }
    }
    if (found.length) this.toast(`🌾 Found in the grass: ${found.join(", ")}`);
  }

  private hitMonsters(spin: boolean) {
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const w = WEAPONS[this.weapon];
    const b = this.boss;
    if (b && b.state !== "dying") {
      const dx = b.x - this.pos.x, dz = b.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 4.6 + w.length * 0.5 && (spin || d < 2.5 || (dx * fx + dz * fz) / d > 0.1)) this.hurtBoss(w.damage * (this.now < this.strongUntil ? 2 : 1) * (spin ? 2 : 1));
    }
    if (this.room?.stone.kind === "switches") {
      for (const sw of this.arenas.get("switches")!.switches) {
        const p = sw.getWorldPosition(new THREE.Vector3());
        if (!sw.userData.hit && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 3.2 && Math.abs(p.y - this.pos.y) < 3) this.hitSwitch(sw);
      }
    }
    const dmg = w.damage * (this.now < this.strongUntil ? 2 : 1) * (spin ? 2 : 1);
    const reach = 2.2 + w.length * 0.5 + (spin ? 0.6 : 0);
    for (const m of this.monsters) {
      if (!m.alive || m.dying > 0) continue;
      const dx = m.x - this.pos.x, dz = m.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const big = m.kind === "ironhorn" ? 1.5 : 0;
      if (d > reach + big || Math.abs(m.y + (m.kind === "gloomwisp" ? 1.4 : 0.5) - this.pos.y) > 2.5) continue;
      if (!spin && d > 0.8 && (dx * fx + dz * fz) / d < (this.weapon === "thornBlade" ? -0.1 : 0.2)) continue;
      m.hp -= dmg;
      m.hurtUntil = this.now + 0.3;
      m.windup = 0;
      const kb = m.kind === "ironhorn" ? 3 : 10;
      m.knock = { x: (dx / (d || 1)) * kb, z: (dz / (d || 1)) * kb };
      if (m.hp <= 0) this.defeat(m);
    }
  }

  private defeat(m: Monster) {
    m.dying = 0.5;
    const info = MONSTER_INFO[m.kind];
    const count = m.kind === "ironhorn" ? 1 : 1 + (Math.random() < 0.35 ? 1 : 0);
    this.give(info.drop, count);
    if (m.kind === "ironhorn") {
      this.give("crystal", 5);
      if (!m.trial) this.guardiansBeaten = Math.min(3, this.guardiansBeaten + 1);
    }
    if (Math.random() < 0.3) this.give("apple", 1);
    const cash = m.kind === "ironhorn" ? 50 : m.kind === "rockmite" ? 4 + Math.floor(Math.random() * 4) : 3 + Math.floor(Math.random() * 3);
    this.coins += cash;
    this.toast(`⚔️ ${info.name} defeated! +${count} ${ITEMS[info.drop].emoji} ${ITEMS[info.drop].name} · +${cash} 🪙`);
  }

  private updateMonsters(dt: number) {
    const night = this.nightAmount() > 0.55;
    // Gloomwisps drift in at night.
    const wisps = this.monsters.filter((m) => m.night && m.alive);
    if (night && wisps.length < 5 && Math.random() < dt * 0.4 && Math.hypot(this.pos.x - VILLAGE.x, this.pos.z - VILLAGE.z) > 60) {
      const a = Math.random() * Math.PI * 2;
      const x = this.pos.x + Math.cos(a) * 30, z = this.pos.z + Math.sin(a) * 30;
      if (!this.room && groundY(x, z) > 1) this.spawnMonster("gloomwisp", x, z, { night: true });
    }
    for (const m of this.monsters) {
      if (!m.alive) {
        if (!m.night && !m.trial && this.now > m.respawnAt && Math.hypot(m.home.x - this.pos.x, m.home.z - this.pos.z) > 60) {
          m.alive = true;
          m.hp = Math.round(MONSTER_INFO[m.kind].hp * (1 + (m.power ?? 0) * (m.kind === "ironhorn" ? 0.25 : 0.5)));
          m.x = m.home.x;
          m.z = m.home.z;
          m.rig.root.visible = true;
          m.rig.root.scale.setScalar(m.kind === "ironhorn" ? 1.4 : 1);
        }
        continue;
      }
      if (m.night && !night) m.dying = Math.max(m.dying, 0.01);
      if (m.dying > 0) {
        m.dying -= dt;
        const base = m.kind === "ironhorn" ? 1.4 : 1;
        m.rig.root.scale.setScalar(Math.max(0.01, (m.dying / 0.5) * base));
        m.rig.root.rotation.y += dt * 12;
        if (m.dying <= 0) {
          m.alive = false;
          m.rig.root.visible = false;
          m.respawnAt = this.now + 150;
          if (m.night || m.trial) {
            this.scene.remove(m.rig.root);
            this.monsters.splice(this.monsters.indexOf(m), 1);
          }
        }
        continue;
      }
      const info = MONSTER_INFO[m.kind];
      const dx = this.pos.x - m.x, dz = this.pos.z - m.z;
      const d = Math.hypot(dx, dz);
      const far = d > 120;
      m.rig.root.visible = !far;
      if (far) continue;
      m.x += m.knock.x * dt;
      m.z += m.knock.z * dt;
      m.knock.x *= Math.exp(-dt * 8);
      m.knock.z *= Math.exp(-dt * 8);
      m.cooldown -= dt;
      if (this.now < m.frozenUntil) {
        m.rig.root.position.set(m.x, m.y, m.z);
        continue;
      }
      const chasing = (d < info.aggro || m.trial) && this.fainted <= 0 && Math.abs(this.pos.y - m.y) < 8 && !this.swimming;
      let moveX = 0, moveZ = 0, spd = 0;
      if (chasing) {
        m.facing += angleDiff(Math.atan2(dx, dz), m.facing) * Math.min(1, dt * 8);
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.cooldown = m.kind === "ironhorn" ? 1.6 : 1.1;
            if (d < info.reach + 0.6) this.damage(info.damage + ((m.power ?? 0) >= 2 ? 1 : 0), m.x, m.z);
          }
        } else if (d < info.reach && m.cooldown <= 0) {
          m.windup = m.kind === "ironhorn" ? 0.7 : 0.45;
        } else if (d > info.reach * 0.8) {
          moveX = dx / d;
          moveZ = dz / d;
          spd = info.speed;
        }
      } else {
        // Wander round home.
        if (this.now > m.wander.until) {
          m.wander = { x: m.home.x + (Math.random() - 0.5) * 14, z: m.home.z + (Math.random() - 0.5) * 14, until: this.now + 3 + Math.random() * 4 };
        }
        const wx = m.wander.x - m.x, wz = m.wander.z - m.z, wd = Math.hypot(wx, wz);
        if (wd > 0.6) {
          moveX = wx / wd;
          moveZ = wz / wd;
          spd = info.speed * 0.4;
          m.facing += angleDiff(Math.atan2(wx, wz), m.facing) * Math.min(1, dt * 4);
        }
      }
      if (spd > 0) {
        const nx = m.x + moveX * spd * dt, nz = m.z + moveZ * spd * dt;
        const ny = floorFor(nx, nz);
        const ac = this.arenaCenter();
        const inArena = nx > 1500 && Math.hypot(nx - ac.x, nz - ac.z) > ac.r - 2;
        if (!inArena && (m.kind === "gloomwisp" || (ny > 0.3 && Math.abs(ny - floorFor(m.x, m.z)) < 1.2)) && Math.hypot(nx - m.home.x, nz - m.home.z) < 60) {
          m.x = nx;
          m.z = nz;
        }
      }
      m.y = floorFor(m.x, m.z);
      m.walk += dt * spd * 3;
      const r = m.rig;
      r.root.position.set(m.x, m.y + (m.kind === "gloomwisp" ? Math.sin(this.now * 2 + m.home.x) * 0.3 : 0), m.z);
      r.root.rotation.y = m.facing;
      r.legs.forEach((l, i) => (l.rotation.x = Math.sin(m.walk + i * Math.PI) * 0.6));
      r.body.position.y = m.windup > 0 ? -0.1 : Math.abs(Math.sin(m.walk)) * 0.06;
      r.body.rotation.x = m.windup > 0 ? -0.35 : m.cooldown > 0.7 ? 0.3 : 0;
      if (r.weapon) r.weapon.rotation.x = m.windup > 0 ? -1.2 : 0.6;
      r.root.visible = !(this.now < m.hurtUntil && Math.floor(this.now * 20) % 2 === 0);
    }
  }

  // --- Trials (in the sky temples) ------------------------------------------------------

  private buildArenas() {
    const stone = toon(0xd8d0c0), dark = toon(0x8a92a0), glowMat = () => new THREE.MeshBasicMaterial({ color: 0x6ff0e0 });
    for (const kind of Object.keys(ARENA_X) as TrialKind[]) {
      const cx = ARENA_X[kind], cz = ARENA_Z, y = ARENA_Y;
      const g = new THREE.Group();
      const add = (m: THREE.Object3D, x: number, yy: number, z: number) => {
        m.position.set(cx + x, yy, cz + z);
        g.add(m);
        return m;
      };
      // The round floating floor, with glowing patterns.
      const floor = inked(new THREE.CylinderGeometry(ARENA_R, ARENA_R - 4, 4, 48), stone, 1.01);
      floor.receiveShadow = true;
      add(floor, 0, y - 2, 0);
      const under = new THREE.Mesh(new THREE.ConeGeometry(ARENA_R - 4, 14, 24), dark);
      under.rotation.x = Math.PI;
      add(under, 0, y - 11, 0);
      for (const [r0, r1] of [[ARENA_R - 0.8, ARENA_R - 0.4], [6, 6.4], [11, 11.3]]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), glowMat());
        ring.rotation.x = -Math.PI / 2;
        add(ring, 0, y + 0.03, 0);
      }
      // Pillars round the edge.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const px = Math.cos(a) * (ARENA_R - 1.6), pz = Math.sin(a) * (ARENA_R - 1.6);
        if (pz > 14 && Math.abs(px) < 6) continue;
        add(inked(new THREE.CylinderGeometry(0.8, 1, 6, 10), stone, 1.04), px, y + 3, pz);
        add(new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glowMat()), px, y + 6.8, pz);
        addObstacle({ x: cx + px, z: cz + pz, r: 1.0, top: 6, base: y });
      }
      // The altar (the Wind Pearl appears here) and the exit portal.
      add(inked(new THREE.CylinderGeometry(1.6, 1.9, 0.8, 16), dark, 1.04), 0, y + 0.4, -14);
      const portal = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.25, 8, 24), glowMat());
      add(portal, 0, y + 2.2, 17);
      const portalIn = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
      add(portalIn, 0, y + 2.2, 17);
      if (kind === "tiles") {
        // Deep underground: a cave of rock walls and a ceiling, with glowing crystals.
        const rock = toon(0x5a4e44, { side: THREE.BackSide });
        add(new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 1.5, ARENA_R + 3, 18, 40, 1, true), rock), 0, y + 8, 0);
        const ceiling = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 3, 40), toon(0x4a4038, { side: THREE.DoubleSide }));
        ceiling.rotation.x = Math.PI / 2;
        add(ceiling, 0, y + 17, 0);
        const floorRock = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 3, 40), toon(0x4a4038));
        floorRock.rotation.x = -Math.PI / 2;
        add(floorRock, 0, y - 0.05, 0);
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4, r = 4 + ((i * 7) % 15);
          const st = new THREE.Mesh(new THREE.ConeGeometry(0.5 + (i % 3) * 0.3, 2 + (i % 4), 6), toon(0x6a5e52));
          st.rotation.x = Math.PI;
          add(st, Math.cos(a) * r, y + 16 - (i % 4) * 0.5, Math.sin(a) * r);
        }
        const crystalColors = [0x7fd8ff, 0xa88aff, 0x8affc0];
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.5 + (i % 3) * 0.25, 0), new THREE.MeshBasicMaterial({ color: crystalColors[i % 3] }));
          c.scale.y = 2;
          c.rotation.z = (i % 2 ? 0.4 : -0.4);
          add(c, Math.cos(a) * (ARENA_R + 0.4), y + 0.8 + (i % 4) * 2.5, Math.sin(a) * (ARENA_R + 0.4));
        }
      } else
      // Clouds drifting below.
      for (let i = 0; i < 10; i++) {
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), toon(0xffffff, { emissive: 0x7b88a8, emissiveIntensity: 0.25 }));
        c.scale.set(8 + i, 4, 7);
        const a = i * 0.9;
        add(c, Math.cos(a) * (30 + i * 4), y - 25 - (i % 3) * 6, Math.sin(a) * (30 + i * 4));
      }
      const arena: Arena = { cx, cz, switches: [], tiles: [], orb: buildOrb(), goal: new THREE.Vector3(cx, y + 1.6, cz - 14) };
      if (kind === "switches") {
        for (const [x, z] of [[-9, -3], [9, -3], [0, 6]]) {
          add(inked(new THREE.CylinderGeometry(0.6, 0.8, 1.2, 10), dark, 1.05), x, y + 0.6, z);
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: 0x6ff0e0 }));
          crystal.scale.y = 1.5;
          add(crystal, x, y + 2.0, z);
          arena.switches.push(crystal);
          addObstacle({ x: cx + x, z: cz + z, r: 0.8, top: 1.2, base: y });
        }
      } else if (kind === "tiles") {
        for (const [x, z, h] of [[-8, 5, 0], [8, 5, 0], [-11, -5, 1.2], [11, -5, 2.4], [0, -4, 3.6], [0, 9, 0]]) {
          if (h > 0) {
            add(inked(new THREE.CylinderGeometry(1.8, 2, h, 14), stone, 1.03), x, y + h / 2, z);
            addObstacle({ x: cx + x, z: cz + z, r: 1.9, top: h, base: y });
          }
          const tile = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 16), new THREE.MeshBasicMaterial({ color: 0x3a6a70 }));
          add(tile, x, y + h + 0.07, z);
          arena.tiles.push({ mesh: tile, x: cx + x, z: cz + z, top: y + h });
        }
      } else if (kind === "climb") {
        const H = 18;
        add(inked(new THREE.CylinderGeometry(2.2, 2.8, H, 12), stone, 1.03), 0, y + H / 2, -4);
        for (let k = 1; k < 4; k++) {
          const ledge = new THREE.Mesh(new THREE.TorusGeometry(2.6 - k * 0.12, 0.2, 6, 20), glowMat());
          ledge.rotation.x = Math.PI / 2;
          add(ledge, 0, y + (H / 4) * k, -4);
        }
        addObstacle({ x: cx, z: cz - 4, r: 2.5, top: H, base: y });
        arena.goal.set(cx, y + H + 1.4, cz - 4);
      }
      arena.orb.visible = false;
      g.add(arena.orb);
      this.scene.add(g);
      this.arenas.set(kind, arena);
    }
  }

  private enterTrial(stone: TrialStone) {
    const a = this.arenas.get(stone.kind)!;
    const d = Math.hypot(START.x - stone.x, START.z - stone.z) || 1;
    this.room = { stone, ret: { x: stone.x + ((START.x - stone.x) / d) * 6, z: stone.z + ((START.z - stone.z) / d) * 6 }, hits: 0, lit: 0, ready: stone.kind === "climb" };
    for (const sw of a.switches) {
      sw.userData.hit = false;
      (sw.material as THREE.MeshBasicMaterial).color.set(0x6ff0e0);
    }
    for (const t of a.tiles) (t.mesh.material as THREE.MeshBasicMaterial).color.set(0x3a6a70);
    a.orb.position.copy(a.goal);
    a.orb.visible = stone.kind === "climb";
    const power = REGION_POWER[regionAt(stone.x, stone.z)];
    if (stone.kind === "tiles") {
      this.spawnMonster("rockmite", a.cx - 5, a.cz - 8, { trial: stone.id, power });
      this.spawnMonster("rockmite", a.cx + 5, a.cz - 8, { trial: stone.id, power });
    }
    if (stone.kind === "battle") {
      const reg = regionAt(stone.x, stone.z);
      const kinds: MonsterKind[] = reg === "frost" ? ["rockmite", "rockmite", "thornling", "rockmite"] : ["thornling", "thornling", "rockmite", "thornling"];
      if (power >= 1) kinds.push("gloomwisp");
      if (power >= 2) kinds.push("rockmite", "thornling");
      kinds.forEach((kind, i) => {
        const ang = (i / kinds.length) * Math.PI * 2;
        this.spawnMonster(kind, a.cx + Math.cos(ang) * 7, a.cz - 2 + Math.sin(ang) * 6, { trial: stone.id, power });
      });
    }
    this.teleport(a.cx, a.cz + 13, ARENA_Y);
    this.grass.group.visible = false;
    const how: Record<TrialKind, string> = {
      switches: "💎 Hit all 3 glowing crystal switches with your sword (or an arrow)!",
      tiles: "⛏️ You dropped deep underground into a crystal cave! Step on all 6 glow tiles and beat the 2 Rockmites guarding them!",
      climb: "🧗 Climb the tall pillar and grab the Wind Pearl on top!",
      battle: "⚔️ Beat all the monsters!",
    };
    this.toast(`💠 ${stone.name}: ${how[stone.kind]} (The portal behind you takes you back.)`, 7000);
  }

  /** Jump to a place in a flash of light. */
  private teleport(x: number, z: number, y?: number) {
    this.pos.set(x, 0, z);
    this.pos.y = y ?? this.surfaceAt(x, z, 999);
    this.vy = 0;
    this.onGround = true;
    this.hold = undefined;
    this.climbing = false;
    this.gliding = false;
    this.facing = Math.PI;
    this.yaw = 0;
    this.camPos.set(0, 0, 0);
    const f = this.el.flash;
    if (f) {
      f.style.transition = "none";
      f.style.opacity = "1";
      requestAnimationFrame(() => {
        f.style.transition = "opacity 0.9s";
        f.style.opacity = "0";
      });
    }
  }

  private hitSwitch(sw: THREE.Mesh) {
    const r = this.room;
    if (!r || sw.userData.hit) return;
    sw.userData.hit = true;
    (sw.material as THREE.MeshBasicMaterial).color.set(0xffd040);
    r.hits++;
    this.toast(`💎 Ding! Switch ${r.hits} of 3.`);
  }

  private updateTrial(dt: number) {
    const r = this.room;
    if (!r) return;
    const a = this.arenas.get(r.stone.kind)!;
    a.orb.rotation.y += dt * 2;
    a.orb.position.y = a.goal.y + Math.sin(this.now * 2) * 0.2;
    for (const sw of a.switches) sw.rotation.y += dt * (sw.userData.hit ? 0.5 : 2);
    // The cave has walls: you can't walk out of it.
    if (r.stone.kind === "tiles") {
      const dx = this.pos.x - a.cx, dz = this.pos.z - a.cz, d = Math.hypot(dx, dz);
      if (d > ARENA_R - 1) {
        this.pos.x = a.cx + (dx / d) * (ARENA_R - 1);
        this.pos.z = a.cz + (dz / d) * (ARENA_R - 1);
      }
    }
    // Fell off the temple: back to the start.
    if (this.pos.y < ARENA_Y - 25) {
      this.teleport(a.cx, a.cz + 13, ARENA_Y);
      this.damage(1, 0, 0, false);
      this.toast("☁️ Whoops, you fell off! Back to the start.");
      return;
    }
    if (!r.ready) {
      if (r.stone.kind === "switches" && r.hits >= 3) r.ready = true;
      if (r.stone.kind === "tiles") {
        for (const t of a.tiles) {
          const m = t.mesh.material as THREE.MeshBasicMaterial;
          if (m.color.getHex() !== 0x3a6a70) continue;
          if (Math.hypot(this.pos.x - t.x, this.pos.z - t.z) < 1.5 && Math.abs(this.pos.y - t.top) < 0.4) {
            m.color.set(0x8affc0);
            r.lit++;
            this.toast(`✨ Tile ${r.lit} of 6!`);
          }
        }
        if (r.lit >= 6 && !this.monsters.some((m) => m.trial === r.stone.id && m.alive && m.dying <= 0)) r.ready = true;
      }
      if (r.stone.kind === "battle" && !this.monsters.some((m) => m.trial === r.stone.id && m.alive && m.dying <= 0)) r.ready = true;
      if (r.ready) {
        a.orb.visible = true;
        this.toast("🔮 A Wind Pearl appeared on the altar! Go grab it!", 4000);
      }
    }
    if (a.orb.visible && this.pos.distanceTo(a.orb.position) < 2.4) this.winTrial();
  }

  /** Leave the sky temple (with `teleport`, back to the Trial Stone). */
  private leaveTrial(teleport: boolean) {
    const r = this.room;
    if (!r) return;
    for (const m of this.monsters.filter((x) => x.trial === r.stone.id)) {
      this.scene.remove(m.rig.root);
      this.monsters.splice(this.monsters.indexOf(m), 1);
    }
    this.arenas.get(r.stone.kind)!.orb.visible = false;
    this.room = undefined;
    this.grass.group.visible = true;
    if (teleport) {
      this.teleport(r.ret.x, r.ret.z);
      this.facing = Math.atan2(r.stone.x - r.ret.x, r.stone.z - r.ret.z);
      this.yaw = this.facing + Math.PI;
    }
  }

  private winTrial() {
    const s = this.room!.stone;
    this.trialsDone.add(s.id);
    this.orbs++;
    const glow = this.world.trialGlows.get(s.id);
    if (glow) (glow.material as THREE.MeshBasicMaterial).color.set(0xffe080);
    this.leaveTrial(true);
    this.toast(`🔮 ${s.name} cleared! You got a Wind Pearl (${this.orbs}). Trade 4 Wind Pearls at any Trial Stone for a heart or more stamina!`, 6000);
    this.save();
  }

  // --- Pip's shop ----------------------------------------------------------------------

  private buildPip() {
    const y = groundY(PIP.x, PIP.z);
    const g = new THREE.Group();
    // The stall: a counter with a striped awning.
    const counter = inked(new THREE.BoxGeometry(2.6, 1, 1), toon(0x8a6440), 1.03);
    counter.position.set(0, 0.5, 0.9);
    g.add(counter);
    for (const sx of [-1.25, 1.25]) {
      const post = inked(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), toon(0x6a4a2e));
      post.position.set(sx, 1.3, 1.3);
      g.add(post);
    }
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 1.6), toon(i % 2 ? 0xf4ead8 : 0xd84a3a));
      stripe.position.set(-1.12 + i * 0.56, 2.65, 0.9);
      stripe.rotation.x = 0.25;
      g.add(stripe);
    }
    for (const [x, c] of [[-0.8, 0xd8402c], [-0.3, 0xe06a4a], [0.3, 0x9a7aff], [0.8, 0xe8c86a]] as const) {
      const goods = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toon(c));
      goods.position.set(x, 1.12, 0.9);
      g.add(goods);
    }
    // Pip: a round little peddler with a big green hat.
    const pip = inked(new THREE.SphereGeometry(0.45, 14, 10), toon(0xd8a040));
    pip.scale.set(1, 1.15, 1);
    pip.position.set(0, 0.9, 0);
    const head = inked(new THREE.SphereGeometry(0.27, 14, 10), toon(0xe8b48c));
    head.position.set(0, 1.6, 0);
    const hat = inked(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), toon(0x4f8a3a));
    hat.position.set(0, 1.82, 0);
    const top = inked(new THREE.CylinderGeometry(0.24, 0.28, 0.35, 12), toon(0x4f8a3a));
    top.position.set(0, 2.0, 0);
    g.add(pip, head, hat, top);
    g.position.set(PIP.x, y, PIP.z);
    g.rotation.y = Math.atan2(VILLAGE.x - PIP.x, VILLAGE.z - PIP.z);
    this.scene.add(g);
    addObstacle({ x: PIP.x, z: PIP.z, r: 1.2, top: 1.0, base: y });
  }

  private buy(i: number) {
    const it = SHOP_BUY[i];
    if (!it) return;
    if (it.gear && it.once && (this.gear[it.gear] ?? 0) > 0) return;
    if (this.coins < it.price) {
      this.toast(`🪙 Not enough coins! ${it.label} costs ${it.price}. Beat monsters, cut grass and sell things to Pip.`);
      return;
    }
    this.coins -= it.price;
    if (it.item) this.give(it.item, it.n);
    if (it.gear) {
      this.gear[it.gear] = (this.gear[it.gear] ?? 0) + it.n;
      if (it.gear in BOWS && !this.bowId) {
        this.bowId = it.gear as BowId;
        this.rebuildHero();
      }
    }
    this.toast(`🛒 Bought ${it.label}! ${it.once ? "Equip it in your bag (I)." : ""}`);
    this.save();
  }

  private sell(id: ItemId) {
    const price = SELL_PRICES[id];
    if (!price || !this.inv[id]) return;
    this.inv[id]!--;
    this.coins += price;
    this.toast(`💰 Sold ${ITEMS[id].emoji} ${ITEMS[id].name} for ${price} coins.`);
  }

  // --- The Old Gate and Gloomhorn, the Storm Beast --------------------------------------

  private arenaCenter() {
    if (this.bossFight) return bossArena(this.bossId);
    return { x: ARENA_X[this.room?.stone.kind ?? "battle"], z: ARENA_Z, r: ARENA_R };
  }

  /** A storm-blue glow between the Old Gate's pillars, once all 4 Spires are climbed. */
  private buildGateGlow() {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 8.4), new THREE.MeshBasicMaterial({ color: 0x8a7aff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    const gy = groundY(OLD_GATE.x, OLD_GATE.z);
    glow.position.set(OLD_GATE.x, gy + 4.2, OLD_GATE.z);
    glow.rotation.y = 0.35;
    glow.visible = false;
    this.scene.add(glow);
    this.gateGlow = glow;
  }

  private buildBossArena(id: BossId) {
    if (this.bossArenasBuilt.has(id)) return;
    this.bossArenasBuilt.add(id);
    const C = BOSSES[id];
    const { x: cx, z: cz, r } = bossArena(id), y = ARENA_Y;
    const g = new THREE.Group();
    const floor = inked(new THREE.CylinderGeometry(r, r - 5, 5, 56), toon(C.floor), 1.01);
    floor.position.set(cx, y - 2.5, cz);
    floor.receiveShadow = true;
    g.add(floor);
    for (const [r0, r1] of [[r - 0.9, r - 0.4], [8, 8.4], [16, 16.3]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color: C.ring }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, y + 0.03, cz);
      g.add(ring);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const px = cx + Math.cos(a) * (r - 1.8), pz = cz + Math.sin(a) * (r - 1.8);
      if (pz - cz > r - 6 && Math.abs(px - cx) < 5) continue;
      const pillar = inked(new THREE.CylinderGeometry(0.9, 1.2, 4 + (i % 3) * 2.5, 8), toon(0x6a6a82), 1.04);
      pillar.position.set(px, y + 2 + (i % 3) * 1.25, pz);
      pillar.rotation.z = (i % 2 ? 0.12 : -0.1);
      g.add(pillar);
      addObstacle({ x: px, z: pz, r: 1.2, top: 4 + (i % 3) * 2.5, base: y });
    }
    // Storm clouds all round.
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), toon(C.cloud, { emissive: 0x1a1a2a }));
      const a = i * 0.7;
      c.scale.set(12 + (i % 4) * 3, 5, 10);
      c.position.set(cx + Math.cos(a) * (55 + (i % 3) * 15), y - 8 + (i % 5) * 7, cz + Math.sin(a) * (55 + (i % 3) * 15));
      g.add(c);
    }
    const portal = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.25, 8, 24), new THREE.MeshBasicMaterial({ color: 0x6ff0e0 }));
    portal.position.set(cx, y + 2.2, cz + r - 3);
    g.add(portal);
    this.scene.add(g);
  }

  private enterBoss(id: BossId) {
    this.buildBossArena(id);
    this.bossFight = true;
    this.bossId = id;
    const C = BOSSES[id], A = bossArena(id);
    const rig = buildBoss(C.look);
    rig.root.scale.setScalar(id === "gloom" ? 1.25 : 1 + WARDENS.indexOf(id as WardenId) * 0.05);
    this.scene.add(rig.root);
    this.boss = {
      id, chainLeft: 0, rig, x: A.x, z: A.z - 10, hp: C.hp, facing: 0, state: "idle", timer: 3, dir: { x: 0, z: 1 },
      hitThisCharge: false, shocks: [], strikes: [], summoned: 0, nextSummonHp: C.hp * 0.6, hurtUntil: 0, walk: 0,
    };
    this.teleport(A.x, A.z + A.r - 7, ARENA_Y);
    this.grass.group.visible = false;
    this.toast(C.intro, 7000);
  }

  private clearBoss() {
    const b = this.boss;
    if (!b) return;
    this.scene.remove(b.rig.root);
    for (const sh of b.shocks) this.scene.remove(sh.mesh);
    for (const s of b.strikes) {
      this.scene.remove(s.mark);
      this.scene.remove(s.bolt);
    }
    for (const m of this.monsters.filter((x) => x.trial === "boss")) {
      this.scene.remove(m.rig.root);
      this.monsters.splice(this.monsters.indexOf(m), 1);
    }
    this.boss = undefined;
  }

  private leaveBoss(teleport: boolean) {
    this.clearBoss();
    this.bossFight = false;
    this.grass.group.visible = true;
    const lair = LAIRS.find((l) => l.id === this.bossId);
    if (teleport && lair) {
      const face = Math.atan2(START.x - lair.x, START.z - lair.z);
      this.teleport(lair.x + Math.sin(face) * 8, lair.z + Math.cos(face) * 8);
    } else if (teleport) this.teleport(OLD_GATE.x + 2, OLD_GATE.z + 8);
  }

  private hurtBoss(dmg: number) {
    const b = this.boss;
    if (!b || b.state === "dying" || this.now < b.hurtUntil) return;
    b.hp -= dmg;
    b.hurtUntil = this.now + 0.25;
    if (b.hp <= 0) {
      b.hp = 0;
      b.state = "dying";
      b.timer = 3;
      this.toast(`⚔️ ${BOSSES[b.id].name.toUpperCase()} IS FALLING!`, 3000);
    }
  }

  private updateBoss(dt: number) {
    if (this.gateGlow) {
      this.gateGlow.visible = this.wardensBeaten.size >= WARDENS.length && !this.bossFight;
      (this.gateGlow.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(this.now * 2) * 0.15;
    }
    const b = this.boss;
    if (!this.bossFight || !b) return;
    const rig = b.rig;
    const px = this.pos.x, pz = this.pos.z;
    const dx = px - b.x, dz = pz - b.z, d = Math.hypot(dx, dz) || 1;
    const C = BOSSES[b.id], A = bossArena(b.id);
    const phase2 = b.hp < C.hp / 2;
    const onFloor = this.pos.y - ARENA_Y < 0.35;
    // Lightning flashes in the sky now and then.
    if (this.now > this.nextLightningFlash) {
      this.nextLightningFlash = this.now + 4 + Math.random() * 5;
      const f = this.el.flash;
      f.style.transition = "none";
      f.style.opacity = "0.35";
      requestAnimationFrame(() => {
        f.style.transition = "opacity 0.4s";
        f.style.opacity = "0";
      });
    }
    // Fell off the arena.
    if (this.pos.y < ARENA_Y - 25) {
      this.teleport(A.x, A.z + A.r - 7, ARENA_Y);
      this.damage(2, 0, 0, false);
    }
    b.timer -= dt;
    const turnTo = (rate: number) => (b.facing += angleDiff(Math.atan2(dx, dz), b.facing) * Math.min(1, dt * rate));
    const keepIn = () => {
      const ox = b.x - A.x, oz = b.z - A.z, od = Math.hypot(ox, oz);
      if (od > A.r - 4) {
        b.x = A.x + (ox / od) * (A.r - 4);
        b.z = A.z + (oz / od) * (A.r - 4);
        return true;
      }
      return false;
    };
    rig.body.rotation.x = 0;
    rig.body.position.y = 0;
    switch (b.state) {
      case "idle": {
        turnTo(3);
        if (d > 5) {
          b.x += (dx / d) * (phase2 ? 3 : 2.2) * dt;
          b.z += (dz / d) * (phase2 ? 3 : 2.2) * dt;
          b.walk += dt * 5;
        }
        if (d < 3.2) this.damage(2 + Math.floor(C.hit / 2), b.x, b.z);
        if (b.timer <= 0) {
          // Pick the next attack.
          if (b.hp <= b.nextSummonHp && b.summoned < 6) {
            b.nextSummonHp -= C.hp * 0.25;
            for (let i = 0; i < 2; i++) {
              const a = Math.random() * Math.PI * 2;
              this.spawnMonster(C.minion, b.x + Math.cos(a) * 6, b.z + Math.sin(a) * 6, { trial: "boss", power: b.id === "gloom" ? 2 : WARDENS.indexOf(b.id as WardenId) });
              b.summoned++;
            }
            this.toast(`📣 ${C.name} calls for help! Beat the ${MONSTER_INFO[C.minion].name}s!`);
            b.timer = 1;
          } else {
            const r = Math.random();
            if (d > 7 && r < 0.45) {
              b.state = "charge-windup";
              b.timer = phase2 ? 0.6 : 0.9;
              b.chainLeft = C.chain + (phase2 ? 1 : 0);
            } else if (d < 10 && r < 0.75) {
              b.state = "stomp-windup";
              b.timer = phase2 ? 0.55 : 0.8;
            } else {
              b.state = "lightning";
              b.timer = 1.3;
              const n = C.strikes[phase2 ? 1 : 0];
              for (let i = 0; i < n; i++) {
                const sx = px + (i === 0 ? 0 : (Math.random() - 0.5) * 12), sz = pz + (i === 0 ? 0 : (Math.random() - 0.5) * 12);
                const mark = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), new THREE.MeshBasicMaterial({ color: C.strikeColor, transparent: true, opacity: 0.45, depthWrite: false }));
                mark.rotation.x = -Math.PI / 2;
                mark.position.set(sx, ARENA_Y + 0.06, sz);
                const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 40, 8), new THREE.MeshBasicMaterial({ color: C.boltColor, transparent: true, opacity: 0.9 }));
                bolt.position.set(sx, ARENA_Y + 20, sz);
                bolt.visible = false;
                this.scene.add(mark, bolt);
                b.strikes.push({ mark, bolt, x: sx, z: sz, at: this.now + 1.1 + i * 0.08, done: false });
              }
            }
          }
        }
        break;
      }
      case "charge-windup":
        turnTo(6);
        rig.body.rotation.x = 0.25;
        rig.body.position.y = -0.3;
        if (b.timer <= 0) {
          b.state = "charge";
          b.timer = 1.3;
          b.dir = { x: dx / d, z: dz / d };
          b.hitThisCharge = false;
        }
        break;
      case "charge": {
        b.x += b.dir.x * C.charge * (phase2 ? 1.2 : 1) * dt;
        b.z += b.dir.z * C.charge * (phase2 ? 1.2 : 1) * dt;
        b.walk += dt * 18;
        if (!b.hitThisCharge && d < 3.4) {
          b.hitThisCharge = true;
          this.damage(4 + C.hit, b.x, b.z);
        }
        if (keepIn() || b.timer <= 0) {
          if (b.chainLeft > 0) {
            // Turn round and charge again!
            b.chainLeft--;
            b.state = "charge-windup";
            b.timer = 0.45;
          } else {
            b.state = "idle";
            b.timer = phase2 ? 0.9 : 1.5;
          }
        }
        break;
      }
      case "stomp-windup":
        rig.body.rotation.x = -0.45 * (1 - b.timer);
        rig.body.position.y = 0.4;
        if (b.timer <= 0) {
          const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: 0xc8b8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.set(b.x, ARENA_Y + 0.15, b.z);
          this.scene.add(mesh);
          b.shocks.push({ mesh, r: 2, hit: false });
          if (C.doubleStomp) {
            const m2 = mesh.clone();
            m2.material = (mesh.material as THREE.MeshBasicMaterial).clone();
            m2.visible = false;
            this.scene.add(m2);
            b.shocks.push({ mesh: m2, r: -4, hit: false });
          }
          b.state = "idle";
          b.timer = phase2 ? 1.0 : 1.6;
        }
        break;
      case "lightning":
        turnTo(2);
        rig.body.rotation.x = -0.15;
        if (b.timer <= 0) {
          b.state = "idle";
          b.timer = phase2 ? 0.8 : 1.3;
        }
        break;
      case "dying":
        rig.root.rotation.z = Math.min(Math.PI / 2, rig.root.rotation.z + dt * 0.8);
        rig.root.position.y = ARENA_Y - (3 - b.timer) * 0.3;
        if (b.timer <= 0) this.bossDefeated(b.id);
        return;
    }
    // Shockwave rings: jump over them!
    for (const sh of b.shocks) {
      sh.r += dt * 11;
      sh.mesh.visible = sh.r > 1;
      if (sh.r <= 1) continue;
      sh.mesh.scale.setScalar(sh.r);
      (sh.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - sh.r / 18);
      const pd = Math.hypot(px - sh.mesh.position.x, pz - sh.mesh.position.z);
      if (!sh.hit && Math.abs(pd - sh.r) < 0.9 && onFloor) {
        sh.hit = true;
        this.damage(3 + C.hit, sh.mesh.position.x, sh.mesh.position.z);
      }
      if (sh.r > 18) this.scene.remove(sh.mesh);
    }
    b.shocks = b.shocks.filter((sh) => sh.r <= 18);
    // Lightning strikes on the marked circles.
    for (const s of b.strikes) {
      if (s.done) continue;
      const left = s.at - this.now;
      (s.mark.material as THREE.MeshBasicMaterial).opacity = 0.3 + (1 - Math.max(0, left)) * 0.5;
      if (left <= 0 && !s.bolt.visible) {
        s.bolt.visible = true;
        if (Math.hypot(px - s.x, pz - s.z) < 2.3) this.damage(3 + C.hit, s.x, s.z);
      }
      if (left < -0.25) {
        s.done = true;
        this.scene.remove(s.mark);
        this.scene.remove(s.bolt);
      }
    }
    b.strikes = b.strikes.filter((s) => !s.done);
    keepIn();
    rig.root.position.set(b.x, ARENA_Y, b.z);
    rig.root.rotation.y = b.facing;
    rig.legs.forEach((l, i) => (l.rotation.x = Math.sin(b.walk + (i % 2 ? Math.PI : 0)) * 0.5));
    const glowing = b.state === "charge-windup" || b.state === "stomp-windup" || b.state === "lightning";
    for (const e of rig.eyes) (e.material as THREE.MeshBasicMaterial).color.set(glowing ? 0xff4a4a : 0xffe040);
    rig.crest.forEach((c, i) => (c.scale.y = 1 + Math.sin(this.now * 8 + i) * 0.25));
    rig.root.visible = !(this.now < b.hurtUntil && Math.floor(this.now * 20) % 2 === 0);
  }

  private bossDefeated(id: BossId) {
    const C = BOSSES[id];
    this.leaveBoss(true);
    if (id === "gloom") {
      this.bossBeaten = true;
      this.coins += 300;
      this.give("crystal", 10);
      this.save();
      this.toggleMenu("ending");
      return;
    }
    const first = !this.wardensBeaten.has(id);
    this.wardensBeaten.add(id);
    this.coins += first ? 150 : 40;
    this.give("crystal", first ? 5 : 2);
    if (first) {
      this.maxHp = Math.min(30, this.maxHp + 2);
      this.hp = this.maxHp;
      const left = WARDENS.length - this.wardensBeaten.size;
      this.toast(`🏆 ${C.name} is beaten! You got the ${C.shard}, a new ❤️ heart, 150 🪙 and 5 crystals! ${left ? `${left} Storm Warden${left > 1 ? "s" : ""} left.` : "ALL 4 STORM SHARDS! The Old Gate is glowing... Gloomhorn waits inside!"}`, 9000);
    } else this.toast(`🏆 ${C.name} beaten again! +40 🪙`);
    this.save();
  }

  // --- Storm Warden lairs -------------------------------------------------------------

  private buildLairs() {
    for (const l of LAIRS) {
      const C = BOSSES[l.id];
      const y = groundY(l.x, l.z);
      const g = new THREE.Group();
      const rock = toon(0x5a5650);
      const face = Math.atan2(START.x - l.x, START.z - l.z);
      for (const sx of [-2.6, 2.6]) {
        const p = inked(new THREE.CylinderGeometry(0.8, 1.1, 6, 7), rock, 1.04);
        p.position.set(sx, 3, 0);
        g.add(p);
        addObstacle({ x: l.x + Math.cos(face) * sx, z: l.z - Math.sin(face) * sx, r: 1.1, top: 6, base: y });
      }
      const top = inked(new THREE.BoxGeometry(7.4, 1.2, 1.8), rock, 1.03);
      top.position.y = 6.3;
      g.add(top);
      for (let i = 0; i < 3; i++) {
        const horn = inked(new THREE.ConeGeometry(0.35, 1.6, 6), toon(C.look.horn));
        horn.position.set(-1.6 + i * 1.6, 7.6, 0);
        horn.rotation.z = (i - 1) * -0.4;
        g.add(horn);
      }
      const door = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.6), new THREE.MeshBasicMaterial({ color: C.ring, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      door.position.y = 2.9;
      door.name = "door";
      g.add(door);
      g.position.set(l.x, y, l.z);
      g.rotation.y = face;
      this.scene.add(g);
    }
  }

  private lairPrompt(l: Lair): [string, (() => void) | undefined] {
    const C = BOSSES[l.id];
    const spire = SPIRES.find((s) => s.id === l.spire)!;
    if (this.wardensBeaten.has(l.id)) return [`E  Fight ${C.name} again (${l.name})`, () => this.enterBoss(l.id)];
    if (!this.spiresDone.has(l.spire)) return [`🔒 ${l.name}: a storm seal blocks the way. Climb the ${spire.name} first!`, undefined];
    if (this.trialsDone.size < l.pearls) return [`🔒 ${l.name}: the seal wants ${l.pearls} Wind Pearls earned at Trial Stones (you have ${this.trialsDone.size}). Get stronger first!`, undefined];
    return [`E  Enter ${l.name} and face ${C.name}! ⚔️`, () => this.enterBoss(l.id)];
  }

  // --- Sky Feathers -------------------------------------------------------------------

  private buildFeathers() {
    const vane = new THREE.SphereGeometry(0.35, 10, 6);
    const quill = new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5);
    const beam = new THREE.CylinderGeometry(0.12, 0.12, 14, 6, 1, true);
    const gold = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.25, depthWrite: false });
    // A soft golden glow round each feather.
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const cx = cv.getContext("2d")!;
    const grad = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,240,170,0.9)");
    grad.addColorStop(0.4, "rgba(255,220,120,0.35)");
    grad.addColorStop(1, "rgba(255,220,120,0)");
    cx.fillStyle = grad;
    cx.fillRect(0, 0, 64, 64);
    const haloMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false });
    featherSpots().forEach((p, i) => {
      const g = new THREE.Group();
      const v = new THREE.Mesh(vane, gold);
      v.scale.set(0.45, 1.2, 0.12);
      v.position.y = 0.15;
      const q = new THREE.Mesh(quill, gold);
      const b = new THREE.Mesh(beam, beamMat);
      b.position.y = 7;
      b.name = "beam";
      const halo = new THREE.Sprite(haloMat);
      halo.scale.setScalar(2.2);
      halo.position.y = 0.1;
      g.add(v, q, b, halo);
      g.position.set(p.x, groundY(p.x, p.z) + 1.3, p.z);
      g.visible = !this.feathers.has(i);
      this.scene.add(g);
      this.featherMeshes.push(g);
    });
  }

  private updateFeathers() {
    if (this.room || this.bossFight) return;
    this.featherMeshes.forEach((g, i) => {
      if (this.feathers.has(i)) return;
      const d = Math.hypot(g.position.x - this.pos.x, g.position.z - this.pos.z);
      g.visible = d < 140;
      if (!g.visible) return;
      g.rotation.y = this.now * 2;
      g.children[0].position.y = 0.15 + Math.sin(this.now * 3 + i) * 0.12;
      g.getObjectByName("beam")!.visible = d < 45;
      if (d < 1.6 && Math.abs(this.pos.y + 1 - g.position.y) < 2.2) {
        this.feathers.add(i);
        g.visible = false;
        const n = this.feathers.size;
        this.toast(`🪶 You found a Sky Feather! (${n}/${this.featherMeshes.length})${n % 10 === 0 ? " Bring them to Wanda by the Old Gate for a reward!" : ""}`);
        this.save();
      }
    });
  }

  /** Wanda's rewards for every 10 Sky Feathers. */
  private featherReward(): boolean {
    const next = this.featherGifts + 1;
    if (next > 6 || this.feathers.size < next * 10) return false;
    this.featherGifts = next;
    let what = "";
    switch (next) {
      case 1: this.coins += 100; what = "100 🪙 coins"; break;
      case 2: this.maxHp = Math.min(30, this.maxHp + 2); this.hp = this.maxHp; what = "a new ❤️ heart"; break;
      case 3: this.coins += 200; this.gear.fireArrow = (this.gear.fireArrow ?? 0) + 10; this.gear.iceArrow = (this.gear.iceArrow ?? 0) + 10; what = "200 🪙, 10 fire arrows and 10 ice arrows"; break;
      case 4: this.maxStamina = Math.min(3.5, this.maxStamina + 0.5); this.stamina = this.maxStamina; what = "a bigger 💪 stamina wheel"; break;
      case 5: this.maxHp = Math.min(30, this.maxHp + 2); this.hp = this.maxHp; what = "another ❤️ heart"; break;
      case 6: this.gear.featherCloak = 1; what = "the ✨ FEATHERLIGHT CLOAK, the best armor in Wildwind! Equip it in your bag"; break;
    }
    this.toast(`🧙‍♀️ Wanda: ${next * 10} Sky Feathers! Thank you, Wren. Here's ${what}.`, 8000);
    this.save();
    return true;
  }

  // --- Things you can press E on ---------------------------------------------------

  private updateInteract() {
    const p = this.pos;
    let prompt = "";
    let act: (() => void) | undefined;
    const near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r;

    for (const s of SPIRES) {
      const top = groundY(s.x, s.z) + s.height + 0.8;
      if (!this.spiresDone.has(s.id) && near(s.x, s.z, 4) && p.y > top - 1) {
        this.spiresDone.add(s.id);
        this.mapBase = undefined;
        this.toast(`🗼 ${s.name} reached! Your map shows more of the land now. You can fast travel here from the map (M).`, 6000);
        this.save();
      }
    }
    for (const c of CAMPFIRES) {
      if (near(c.x, c.z, 3)) {
        prompt = "E  Cook at the campfire 🍳";
        act = () => {
          this.respawnFire = { x: c.x, z: c.z };
          this.toggleMenu("cook");
        };
      }
    }
    if (near(PIP.x, PIP.z, 3.2)) {
      prompt = "E  Shop with Pip the Peddler 🛒";
      act = () => this.toggleMenu("shop");
    }
    if (!this.room && !this.bossFight && near(OLD_GATE.x, OLD_GATE.z, 5)) {
      const shards = this.wardensBeaten.size;
      if (shards >= WARDENS.length) {
        prompt = this.bossBeaten ? "E  Fight Gloomhorn again ⚡" : "E  Step through the Old Gate into the Storm Heart ⚡";
        act = () => this.enterBoss("gloom");
      } else prompt = `The Old Gate is sealed by the storm. Beat the 4 Storm Wardens for their Storm Shards (⚡ ${shards}/4). Press Q to see where!`;
    }
    if (!this.room && !this.bossFight) for (const l of LAIRS) if (near(l.x, l.z, 5)) [prompt, act] = this.lairPrompt(l);
    if (this.bossFight && near(bossArena(this.bossId).x, bossArena(this.bossId).z + 23, 3)) {
      prompt = "E  Leave the Storm Arena";
      act = () => this.leaveBoss(true);
    }
    if (near(WANDA.x, WANDA.z, 3)) {
      prompt = this.hasGlider ? "E  Talk to Wanda 🧙‍♀️" : `E  Talk to Wanda 🧙‍♀️ (${Math.min(5, this.trialsDone.size)}/5 Wind Pearls for the Wind Carrier)`;
      act = () => this.talkWanda();
    }
    if (near(VILLAGE.x + 3, VILLAGE.z + 2, 3)) {
      prompt = "E  Talk to Old Bram 👴";
      act = () => this.talkBram();
    }
    for (const t of TRIALS) {
      if (!near(t.x, t.z, 4.5)) continue;
      if (this.orbs >= 4) {
        prompt = this.trialsDone.has(t.id) ? "E  Trade 4 Wind Pearls 🔮" : "E  Start the trial · R  Trade 4 Wind Pearls 🔮";
        if (this.justPressed("KeyR") || this.trialsDone.has(t.id)) {
          if (this.justPressed("KeyR") || this.justPressed("KeyE")) this.toggleMenu("orbs");
        }
      } else prompt = this.trialsDone.has(t.id) ? `✓ ${t.name} cleared` : `E  Start the ${t.name} 💠`;
      if (!this.trialsDone.has(t.id)) act = () => this.enterTrial(t);
    }
    if (this.room) {
      const a = this.arenas.get(this.room.stone.kind)!;
      if (near(a.cx, a.cz + 17, 3)) {
        prompt = "E  Leave the trial (you can come back anytime)";
        act = () => this.leaveTrial(true);
      }
    }
    for (const c of this.chests) {
      if (!this.chestsOpened.has(c.id) && near(c.x, c.z, 2.4) && Math.abs(c.y - p.y) < 2.5) {
        prompt = "E  Open the treasure chest 🎁";
        act = () => this.openChest(c.id);
      }
    }
    for (const tree of this.world.appleTrees) {
      if (this.now >= tree.regrowAt && near(tree.x, tree.z, 3.6)) {
        prompt = "E  Pick apples 🍎";
        act = () => {
          tree.apples.forEach((a) => (a.visible = false));
          tree.regrowAt = this.now + 240;
          this.give("apple", 3);
          this.toast("🍎 +3 Apples");
        };
      }
    }
    for (const pk of this.world.pickups) {
      if (this.now >= pk.takenUntil && near(pk.x, pk.z, 1.8) && Math.abs(pk.y - p.y) < 2) {
        prompt = `E  Pick up ${ITEMS[pk.id].emoji} ${ITEMS[pk.id].name}`;
        act = () => {
          pk.mesh.visible = false;
          pk.takenUntil = this.now + 300;
          this.give(pk.id, 1);
          this.toast(`${ITEMS[pk.id].emoji} +1 ${ITEMS[pk.id].name}`);
        };
      }
    }
    this.el.prompt.textContent = prompt;
    this.el.prompt.style.display = prompt ? "block" : "none";
    if (act && this.justPressed("KeyE")) act();
  }

  private talkBram() {
    if (!this.hasCookbook) {
      this.hasCookbook = true;
      this.toast("👴 Old Bram: Here, take my Kettleford Cookbook! It has every recipe I know. (New key item!)", 6000);
      return;
    }
    const tips = [
      "Old Bram: Welcome to Kettleford, Wren! Cook at any campfire. Mix apples and Puffcaps for a hearty Meadow Stew.",
      "Old Bram: Climb any cliff, tree or tower by walking into it. Watch your stamina wheel!",
      "Old Bram: Grab on to a tree, tower or wall by walking into it. Then ↑ ↓ climb up and down, and ← → go sideways!",
      "Old Bram: Four Storm Wardens guard the seal on the Old Gate. Climb the Spires, win Wind Pearls, then beat the Wardens in their lairs! (Press Q for your quests.)",
      "Old Bram: Monsters in the Ember Hills and Frostpeaks are much tougher. Get more hearts and better gear first!",
      "Old Bram: Wanda collects Sky Feathers. They glow on hilltops all over the land. Look for a soft golden beam!",
      "Old Bram: Pip the Peddler sells arrows and armor right here in Kettleford. Bring crystals to sell!",
      "Old Bram: Wanda the Windkeeper waits by the Old Gate. Bring her 5 Wind Pearls and she'll give you her Wind Carrier!",
      "Old Bram: The Frostpeaks up north are freezing. An Ember Curry keeps you warm. Ember Peppers grow in the Ember Hills to the east.",
      "Old Bram: Climb the four Lookout Spires and your map fills in. Then you can fast travel to them.",
      "Old Bram: Trial Stones give Wind Pearls. Four orbs buy you an extra heart or more stamina!",
      "Old Bram: Gloomwisps come out at night. Beat them for Wisp Dust. Glow Soup is the best meal around!",
      "Old Bram: Three Ironhorn Guardians roam the far corners of the land. Their plates make the Guardian Feast!",
    ];
    this.toast(tips[this.bramTip % tips.length], 7000);
    this.bramTip++;
  }

  private updateWorldBits(_dt: number) {
    // Only show apples and pickups that are near (faraway ones are too small to see anyway).
    if (this.now > this.cullAt) {
      this.cullAt = this.now + 0.4;
      const px = this.pos.x, pz = this.pos.z;
      for (const tree of this.world.appleTrees) {
        const show = this.now >= tree.regrowAt && Math.abs(tree.x - px) < 90 && Math.abs(tree.z - pz) < 90;
        if (tree.apples[0].visible !== show) tree.apples.forEach((a) => (a.visible = show));
      }
      for (const pk of this.world.pickups) pk.mesh.visible = this.now >= pk.takenUntil && Math.abs(pk.x - px) < 70 && Math.abs(pk.z - pz) < 70;
    }
    this.world.fires.forEach((f, i) => {
      const s = 1 + Math.sin(this.now * 10 + i) * 0.12;
      f.scale.set(s, 1 + Math.sin(this.now * 13 + i) * 0.2, s);
    });
    for (const [id, glow] of this.world.trialGlows) {
      (glow.material as THREE.MeshBasicMaterial).opacity = this.trialsDone.has(id) ? 0.5 : 0.55 + Math.sin(this.now * 2) * 0.2;
    }
    const reg = regionAt(this.pos.x, this.pos.z);
    if (reg !== this.region && !this.room) {
      this.region = reg;
      this.el.region.textContent = REGION_NAMES[reg];
      this.el.region.style.opacity = "1";
      setTimeout(() => (this.el.region.style.opacity = "0"), 3500);
    }
  }

  // --- Gear, chests, bow and the wind wall -------------------------------------------

  private rebuildHero() {
    const a = ARMORS[this.armor], w = WEAPONS[this.weapon];
    const old = this.hero;
    this.scene.remove(old.root);
    this.hero = buildHero({ tunic: a.tunic, trim: a.trim, pads: a.pads, blade: w.blade, length: w.length, bow: this.bowId ? BOWS[this.bowId].color : undefined, stick: this.weapon === "branch" });
    this.scene.add(this.hero.root);
    this.hero.root.position.copy(this.pos);
    this.hero.root.rotation.y = this.facing;
  }

  private buildChests() {
    for (const c of CHESTS) {
      const spire = c.top ? SPIRES.find((s) => s.id === c.top) : undefined;
      const x = c.x + (spire ? 1.3 : 0), z = c.z + (spire ? 1.3 : 0);
      const y = spire ? groundY(spire.x, spire.z) + spire.height + 0.8 : groundY(x, z);
      const g = new THREE.Group();
      const box = inked(new THREE.BoxGeometry(1.1, 0.6, 0.75), toon(0x8a5a32), 1.05);
      box.position.y = 0.3;
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.1, 0.79), toon(0xe0b040));
      band.position.y = 0.45;
      const lid = new THREE.Group();
      lid.position.set(0, 0.6, -0.37);
      const lidMesh = inked(new THREE.CylinderGeometry(0.37, 0.37, 1.1, 12, 1, false, 0, Math.PI), toon(0x9a6a3a), 1.05);
      lidMesh.rotation.set(0, 0, Math.PI / 2);
      lidMesh.position.z = 0.37;
      lid.add(lidMesh);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), toon(0xf0c850));
      lock.position.set(0, 0.5, 0.39);
      g.add(box, band, lid, lock);
      g.position.set(x, y, z);
      g.rotation.y = Math.atan2(START.x - x, START.z - z);
      this.scene.add(g);
      if (this.chestsOpened.has(c.id)) lid.rotation.x = -1.9;
      this.chests.push({ id: c.id, lid, x, z, y });
    }
  }

  private gearName(id: string): string {
    const all: Record<string, { name: string; emoji: string }> = { ...WEAPONS, ...BOWS, ...ARROWS, ...ARMORS, ...ITEMS };
    return all[id] ? `${all[id].emoji} ${all[id].name}` : id;
  }

  private openChest(id: string) {
    const c = this.chests.find((x) => x.id === id)!;
    const def = CHESTS.find((x) => x.id === id)!;
    this.chestsOpened.add(id);
    c.lid.rotation.x = -1.9;
    const got: string[] = [];
    for (const [item, n] of def.loot) {
      if (item === "coins") {
        this.coins += n;
        got.push(`🪙 ${n} coins`);
        continue;
      }
      if (item in ITEMS) this.give(item as ItemId, n);
      else this.gear[item as GearId] = (this.gear[item as GearId] ?? 0) + n;
      got.push(n > 1 ? `${this.gearName(item)} ×${n}` : this.gearName(item));
      if (item in BOWS && !this.bowId) {
        this.bowId = item as BowId;
        this.rebuildHero();
      }
    }
    this.toast(`🎁 You found ${got.join(" and ")}! Press I to equip it.`, 5000);
    this.save();
  }

  /** Put on a weapon, bow or armor from the bag. */
  private equip(id: GearId) {
    if (!this.gear[id]) return;
    if (id in WEAPONS) {
      this.weapon = id as WeaponId;
      this.bowMode = false;
    } else if (id in BOWS) {
      this.bowId = id as BowId;
      this.bowMode = true;
    } else if (id in ARMORS) this.armor = id as ArmorId;
    else if (id in ARROWS) this.arrowType = id as ArrowId;
    this.rebuildHero();
    this.toast(`✅ Equipped ${this.gearName(id)}`);
  }

  private shootArrow() {
    let type = this.arrowType;
    if (!this.gear[type]) {
      const other = (Object.keys(ARROWS) as ArrowId[]).find((a) => (this.gear[a] ?? 0) > 0);
      if (!other) {
        this.toast("No arrows left! Find more in treasure chests. 🎁");
        return;
      }
      type = this.arrowType = other;
    }
    this.gear[type]!--;
    // Shoot the way the camera faces (tilt the camera to aim up or down),
    // and help aim at a monster that's close to that line.
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const tilt = (0.32 - this.pitch) * 1.1 + 0.04;
    const dir = new THREE.Vector3(fx * Math.cos(tilt), Math.sin(tilt), fz * Math.cos(tilt));
    let best = 0.97;
    for (const m of this.monsters) {
      if (!m.alive || m.dying > 0) continue;
      const to = new THREE.Vector3(m.x - this.pos.x, m.y + (m.kind === "gloomwisp" ? 1.6 : 0.8) - (this.pos.y + 1.35), m.z - this.pos.z);
      const d = to.length();
      if (d > 45 || d < 1) continue;
      to.normalize();
      const flat = (to.x * fx + to.z * fz) / Math.hypot(to.x, to.z);
      if (flat > best) {
        best = flat;
        dir.copy(to);
        dir.y += d * 0.0045;
        dir.normalize();
      }
    }
    this.facing = Math.atan2(dir.x, dir.z);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 5), new THREE.MeshBasicMaterial({ color: ARROWS[type].color }));
    mesh.position.set(this.pos.x + dir.x * 0.8, this.pos.y + 1.35, this.pos.z + dir.z * 0.8);
    this.scene.add(mesh);
    const dmg = BOWS[this.bowId!].damage * (type === "fireArrow" ? 2 : 1) * (this.now < this.strongUntil ? 2 : 1);
    this.arrows.push({ mesh, vel: dir.multiplyScalar(42), type, dmg, life: 2.5 });
  }

  private updateArrows(dt: number) {
    const up = new THREE.Vector3(0, 1, 0);
    this.arrows = this.arrows.filter((a) => {
      a.life -= dt;
      a.vel.y -= 6 * dt;
      a.mesh.position.addScaledVector(a.vel, dt);
      a.mesh.quaternion.setFromUnitVectors(up, a.vel.clone().normalize());
      const p = a.mesh.position;
      let done = a.life <= 0 || p.y < floorFor(p.x, p.z);
      const b = this.boss;
      if (!done && b && b.state !== "dying" && Math.hypot(p.x - b.x, p.z - b.z) < 3 && p.y > ARENA_Y && p.y < ARENA_Y + 5) {
        this.hurtBoss(a.dmg);
        done = true;
      }
      // Arrows can hit the crystal switches in a trial.
      if (!done && this.room?.stone.kind === "switches") {
        for (const sw of this.arenas.get("switches")!.switches) {
          if (!sw.userData.hit && p.distanceTo(sw.getWorldPosition(new THREE.Vector3())) < 1.3) {
            this.hitSwitch(sw);
            done = true;
          }
        }
      }
      if (!done) {
        for (const m of this.monsters) {
          if (!m.alive || m.dying > 0) continue;
          const my = m.y + (m.kind === "gloomwisp" ? 1.6 : m.kind === "ironhorn" ? 1.6 : 0.8);
          const r = m.kind === "ironhorn" ? 2.2 : 1.0;
          if (Math.hypot(p.x - m.x, p.z - m.z) < r && Math.abs(p.y - my) < r + 0.5) {
            m.hp -= a.dmg;
            m.hurtUntil = this.now + 0.3;
            m.windup = 0;
            if (a.type === "iceArrow") {
              m.frozenUntil = this.now + 3;
              this.toast(`❄️ ${MONSTER_INFO[m.kind].name} is frozen!`);
            }
            if (m.hp <= 0) this.defeat(m);
            done = true;
            break;
          }
        }
      }
      if (done) this.scene.remove(a.mesh);
      return !done;
    });
  }

  private get wallOpen() {
    return this.trialsDone.size >= WIND_WALL.pearls;
  }

  private buildWindWall() {
    if (this.wallOpen) return;
    // A faint, still glow (no stripes). It only shows when you walk up close to it.
    const mat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { uNear: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform float uNear; varying vec2 vUv; void main(){ float a = 0.22 * uNear * (1.0 - smoothstep(0.05, 0.35, vUv.y)); gl_FragColor = vec4(0.8, 0.96, 1.0, a); }",
    });
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(WIND_WALL.r, WIND_WALL.r, 140, 96, 1, true), mat);
    this.wall.position.set(WIND_WALL.x, 40, WIND_WALL.z);
    this.wall.visible = false;
    this.scene.add(this.wall);
  }

  private updateWindWall() {
    if (!this.wall) return;
    if (this.wallOpen) {
      this.scene.remove(this.wall);
      this.wall = undefined;
      this.toast("🌪️ The wind wall fades away! The whole land of Wildwind is open. Go explore!", 8000);
      this.save();
      return;
    }
    if (this.room) return;
    const dx = this.pos.x - WIND_WALL.x, dz = this.pos.z - WIND_WALL.z;
    const d = Math.hypot(dx, dz);
    const near = clamp(1 - (WIND_WALL.r - d) / 25, 0, 1);
    this.wall.visible = near > 0;
    (this.wall.material as THREE.ShaderMaterial).uniforms.uNear.value = near;
    const max = WIND_WALL.r - 1.5;
    if (d > max) {
      this.gliding = false;
      this.pos.x = WIND_WALL.x + (dx / d) * (max - 0.5);
      this.pos.z = WIND_WALL.z + (dz / d) * (max - 0.5);
      if (performance.now() > this.toastUntil) this.toast(`🌪️ A strong wind pushes you back! Clear ${WIND_WALL.pearls - this.trialsDone.size} more Trial Stone(s) in this meadow to open the wind wall.`, 4000);
    }
  }

  private renderBag(panel: HTMLDivElement) {
    const tabs: Array<[WildGame["bagTab"], string]> = [
      ["weapons", "⚔️ Weapons"], ["bows", "🏹 Bows & Arrows"], ["armor", "🛡️ Armor"], ["meals", "🍲 Meals"], ["materials", "🌿 Materials"], ["key", "🔑 Key Items"],
    ];
    const head = document.createElement("div");
    head.textContent = "🎒 Bag";
    Object.assign(head.style, { fontSize: "26px", fontWeight: "800", marginBottom: "8px" });
    panel.appendChild(head);
    const tabRow = document.createElement("div");
    Object.assign(tabRow.style, { display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" });
    tabs.forEach(([id, label], i) => {
      const b = document.createElement("div");
      b.textContent = `${i + 1} ${label}`;
      const on = this.bagTab === id;
      Object.assign(b.style, { padding: "6px 10px", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", fontSize: "14px", background: on ? "#f4c850" : "rgba(255,255,255,0.12)", color: on ? "#2a2a2a" : "#fff" });
      b.onclick = () => {
        this.bagTab = id;
        this.renderMenu();
      };
      tabRow.appendChild(b);
    });
    panel.appendChild(tabRow);
    const grid = document.createElement("div");
    Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(auto-fill, 84px)", gap: "10px" });
    panel.appendChild(grid);
    const info = document.createElement("div");
    Object.assign(info.style, { marginTop: "12px", minHeight: "42px", fontSize: "15px", opacity: "0.95" });
    panel.appendChild(info);
    const box = (emoji: string, name: string, what: string, count: number | string, equipped: boolean, onClick?: () => void, locked = false) => {
      const b = document.createElement("div");
      b.innerHTML = `<div style="font-size:36px;line-height:46px">${locked ? "❔" : emoji}</div><div style="font-size:11px;line-height:13px;height:26px;overflow:hidden">${locked ? "???" : name}</div>${count !== "" ? `<div style="position:absolute;right:6px;top:4px;font-size:13px;font-weight:bold">${count}</div>` : ""}`;
      Object.assign(b.style, {
        position: "relative", width: "84px", height: "84px", boxSizing: "border-box", borderRadius: "12px", textAlign: "center", padding: "4px",
        background: locked ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.1)", border: equipped ? "3px solid #f4c850" : "3px solid rgba(255,255,255,0.15)",
        cursor: onClick && !locked ? "pointer" : "default", opacity: locked ? "0.55" : "1",
      });
      b.onmouseenter = () => (info.innerHTML = locked ? "Not found yet. Keep exploring!" : `<b>${emoji} ${name}</b>${equipped ? " · <span style='color:#f4c850'>equipped</span>" : ""}<br>${what}`);
      if (onClick && !locked) b.onclick = () => {
        onClick();
        this.renderMenu();
      };
      grid.appendChild(b);
    };
    const have = (id: string) => (this.gear as Record<string, number>)[id] ?? (this.inv as Record<string, number>)[id] ?? 0;
    const t = this.bagTab;
    if (t === "weapons") {
      for (const [id, w] of Object.entries(WEAPONS)) box(w.emoji, w.name, `${w.what} · ⚔️ ${w.damage} damage · click to equip`, "", this.weapon === id, () => this.equip(id as WeaponId), !have(id));
    } else if (t === "bows") {
      for (const [id, b] of Object.entries(BOWS)) box(b.emoji, b.name, `${b.what} · 🏹 ${b.damage} damage · click to equip (X switches sword ⇄ bow)`, "", this.bowId === id, () => this.equip(id as BowId), !have(id));
      for (const [id, a] of Object.entries(ARROWS)) box(a.emoji, a.name, `${a.what} · click to use these (Z also changes arrows)`, `×${have(id)}`, this.arrowType === id, () => this.equip(id as ArrowId), !have(id));
    } else if (t === "armor") {
      for (const [id, a] of Object.entries(ARMORS)) box(a.emoji, a.name, `${a.what} · click to wear`, "", this.armor === id, () => this.equip(id as ArmorId), !have(id));
    } else if (t === "meals" || t === "materials") {
      const ids = (Object.keys(ITEMS) as ItemId[]).filter((id) => (t === "meals") === !!ITEMS[id].eat && (this.inv[id] ?? 0) > 0);
      if (!ids.length) info.textContent = t === "meals" ? "No food yet. Pick apples and cook at campfires!" : "No materials yet. Pick things up with E, and beat monsters!";
      for (const id of ids) box(ITEMS[id].emoji, ITEMS[id].name, ITEMS[id].eat ? `${ITEMS[id].eat} · click to eat` : "Used for cooking", `×${this.inv[id]}`, false, ITEMS[id].eat ? () => this.eat(id) : undefined);
    } else {
      box("🪂", "Wind Carrier", "From Wanda the Windkeeper. Jump off something high, then press SPACE in the air to glide. Uses stamina.", "", false, undefined, !this.hasGlider);
      box("🔮", "Wind Pearls", `Win them at Trial Stones. Trade 4 at any Trial Stone for a heart or more stamina. Trials cleared: ${this.trialsDone.size}/${TRIALS.length}`, `×${this.orbs}`, false);
      box("📖", "Kettleford Cookbook", "Every recipe: " + RECIPES.map((r) => ITEMS[r.out].name).join(", "), "", false, undefined, !this.hasCookbook);
      for (const sp of SPIRES) box("🗼", `${sp.name.replace(" Spire", "")} Seal`, `Proof you climbed the ${sp.name}. Fast travel there from the map!`, "", false, undefined, !this.spiresDone.has(sp.id));
      box("🌪️", "Wind Wall Charm", this.wallOpen ? "The wind wall is open. The whole land is yours!" : `Clear ${WIND_WALL.pearls} Trial Stones in the starting meadow to open the wind wall.`, this.wallOpen ? "✓" : `${this.trialsDone.size}/${WIND_WALL.pearls}`, false);
    }
    const foot = document.createElement("div");
    foot.innerHTML = "<small style='opacity:0.75'>Point at a box to read about it · Click to equip or eat · 1-6 change tabs · I, L or Esc to close</small>";
    panel.appendChild(foot);
  }

  // --- Items -------------------------------------------------------------------------

  private give(id: ItemId, n: number) {
    this.inv[id] = (this.inv[id] ?? 0) + n;
  }

  private eat(id: ItemId) {
    if (!this.inv[id]) return;
    const heal = (h: number) => (this.hp = Math.min(this.maxHp, this.hp + h));
    switch (id) {
      case "apple": case "puffcap": heal(1); break;
      case "bakedApple": heal(2); break;
      case "puffcapSkewer": heal(6); break;
      case "meadowStew": heal(10); break;
      case "emberCurry": heal(4); this.warmUntil = this.now + 300; break;
      case "frostmintTea": this.stamina = this.maxStamina; this.exhausted = false; this.quickUntil = this.now + 180; break;
      case "thornCrunch": this.strongUntil = this.now + 180; break;
      case "glowSoup": heal(99); this.warmUntil = this.now + 180; this.strongUntil = this.now + 180; break;
      case "guardianFeast": heal(99); this.warmUntil = this.now + 300; this.strongUntil = this.now + 300; this.quickUntil = this.now + 300; break;
      default: return;
    }
    this.inv[id]!--;
    this.toast(`😋 You ate ${ITEMS[id].emoji} ${ITEMS[id].name}!`);
  }

  // --- Menus -------------------------------------------------------------------------

  private toggleMenu(m: WildGame["menu"]) {
    this.menu = m;
    const panel = this.el.panel;
    panel.style.display = m && m !== "map" ? "block" : "none";
    this.mapCanvas!.style.display = m === "map" ? "block" : "none";
    if (m) document.exitPointerLock?.();
    this.renderMenu();
  }

  private renderMenu() {
    const panel = this.el.panel;
    const m = this.menu;
    const row = (html: string, onClick?: () => void) => {
      const d = document.createElement("div");
      d.innerHTML = html;
      Object.assign(d.style, { padding: "8px 12px", margin: "5px 0", borderRadius: "10px", background: "rgba(255,255,255,0.08)", cursor: onClick ? "pointer" : "default" });
      if (onClick) {
        d.onmouseenter = () => (d.style.background = "rgba(255,255,255,0.18)");
        d.onmouseleave = () => (d.style.background = "rgba(255,255,255,0.08)");
        d.onclick = () => {
          onClick();
          this.renderMenu();
        };
      }
      panel.appendChild(d);
    };
    panel.innerHTML = "";
    const title = (t: string) => {
      const h = document.createElement("div");
      h.textContent = t;
      Object.assign(h.style, { fontSize: "26px", fontWeight: "800", marginBottom: "8px" });
      panel.appendChild(h);
    };
    const have = (id: ItemId) => this.inv[id] ?? 0;
    if (m === "cook") {
      title("🍳 Cooking at the campfire");
      RECIPES.forEach((r, i) => {
        const ok = r.needs.every(([id, n]) => have(id) >= n);
        const needs = r.needs.map(([id, n]) => `${n} ${ITEMS[id].emoji} ${ITEMS[id].name} (${have(id)})`).join(" + ");
        row(`<b style="opacity:${ok ? 1 : 0.5}">${i + 1}. ${ITEMS[r.out].emoji} ${ITEMS[r.out].name}</b> · ${ITEMS[r.out].eat}<br><small style="opacity:0.8">${needs}</small>`, () => this.cook(i));
      });
      row("<small>Press a number or click to cook · Esc to close · Campfires are where you wake up after fainting</small>");
    } else if (m === "items") {
      this.renderBag(panel);
    } else if (m === "orbs") {
      title("🔮 Trade 4 Wind Pearls");
      row(`<b>1. ❤️ One more heart</b> (you have ${this.maxHp / 2})`, () => this.trade("heart"));
      row(`<b>2. 💪 More stamina</b> (+50%)`, () => this.trade("stamina"));
      row(`<small>You have ${this.orbs} Wind Pearls · Esc to close</small>`);
    } else if (m === "shop") {
      title(`🛒 Pip the Peddler · 🪙 ${this.coins} coins`);
      row("<i>Pip: Hello hello! Arrows, snacks, armor... and I buy your crystals and monster bits!</i>");
      SHOP_BUY.forEach((it, i) => {
        if (it.gear && it.once && (this.gear[it.gear] ?? 0) > 0) return;
        const can = this.coins >= it.price;
        row(`<b style="opacity:${can ? 1 : 0.5}">${i < 9 ? `${i + 1}. ` : ""}${it.label}</b> · 🪙 ${it.price}`, () => this.buy(i));
      });
      const sellable = (Object.keys(SELL_PRICES) as ItemId[]).filter((id) => (this.inv[id] ?? 0) > 0);
      row(`<b>💰 SELL</b> <small>(click to sell one)</small>${sellable.length ? "" : "<br><small>Nothing to sell yet. Crystals, Thorn Seeds, Wisp Dust and Ironhorn Plates sell well!</small>"}`);
      for (const id of sellable) row(`${ITEMS[id].emoji} ${ITEMS[id].name} ×${this.inv[id]} · sells for 🪙 ${SELL_PRICES[id]}`, () => this.sell(id));
      row("<small>Press a number or click to buy · E or Esc to close</small>");
    } else if (m === "quest") {
      title("📜 Quests");
      const done = (b: boolean) => (b ? "✅" : "⬜");
      const seals = this.spiresDone.size;
      row(`<b>⚡ MAIN QUEST: The Storm Heart</b><br><small>Gloomhorn, the Storm Beast, sleeps under the Old Gate. Four Storm Wardens guard its seal. Only a true hero can stop it!</small>`);
      row(`<b>Chapter 1: The Wind Wall</b><br>${done(this.wallOpen)} Clear the 3 Trial Stones in the meadow to open the wind wall (${Math.min(3, this.trialsDone.size)}/3)`);
      row(`<b>Chapter 2: Wings</b><br>${done(this.hasGlider)} Earn 5 Wind Pearls and get the Wind Carrier from Wanda by the Old Gate (${Math.min(5, this.trialsDone.size)}/5)`);
      row(`<b>Chapter 3: The Lookout Spires</b><br>${done(seals >= 4)} Climb all 4 Lookout Spires to break the storm seals on the Warden lairs (${seals}/4)`);
      const wl = LAIRS.map((l) => {
        const C = BOSSES[l.id];
        const sp = SPIRES.find((x) => x.id === l.spire)!;
        const need = this.wardensBeaten.has(l.id) ? `got the ${C.shard}` : `${this.spiresDone.has(l.spire) ? "✔" : "✘"} ${sp.name} · ${this.trialsDone.size >= l.pearls ? "✔" : "✘"} ${l.pearls} Wind Pearls`;
        return `${done(this.wardensBeaten.has(l.id))} ${C.name} in ${l.name} <small>(${REGION_NAMES[regionAt(l.x, l.z)]} · ${need})</small>`;
      });
      row(`<b>Chapter 4: The Storm Wardens</b> (${this.wardensBeaten.size}/4)<br>${wl.join("<br>")}`);
      row(`<b>Chapter 5: The Storm Heart</b><br>${done(this.bossBeaten)} Take the 4 Storm Shards to the Old Gate and defeat Gloomhorn, the Storm Beast`);
      row(`<b>⭐ SIDE QUESTS</b>`);
      row(`${done(this.hasGlider)} Bring Wanda the Windkeeper 5 Wind Pearls for the Wind Carrier (${Math.min(5, this.trialsDone.size)}/5)`);
      row(`${done(this.hasCookbook)} Talk to Old Bram in Kettleford`);
      row(`${done(this.trialsDone.size >= TRIALS.length)} Clear every Trial Stone (${this.trialsDone.size}/${TRIALS.length})`);
      row(`${done(this.chestsOpened.size >= CHESTS.length)} Open every treasure chest (${this.chestsOpened.size}/${CHESTS.length})`);
      row(`${done(this.chestsOpened.has("chest-lake-island"))} Swim to the island in Lake Mirra and open its chest`);
      row(`${done(this.feathers.size >= this.featherMeshes.length)} Find every hidden Sky Feather 🪶 and bring them to Wanda (${this.feathers.size}/${this.featherMeshes.length} · rewards claimed ${this.featherGifts}/6)`);
      row(`${done(this.guardiansBeaten >= 3)} Beat the 3 Ironhorn Guardians in the far corners of the land (${this.guardiansBeaten}/3)`);
      row("<small>Q or Esc to close</small>");
    } else if (m === "ending") {
      title("🌈 THE STORM IS OVER!");
      row(`<b>Gloomhorn, the Storm Beast, is beaten!</b><br>The dark clouds roll away, the Spires shine, and the wind sings over Wildwind again.<br><br>Wren is now the <b>⭐ Hero of Wildwind ⭐</b><br><br><small>Thanks for playing! You can keep exploring, finish your side quests (press Q), and fight Gloomhorn again at the Old Gate anytime.</small>`);
      row("<b>▶️ Keep exploring</b>", () => this.toggleMenu(""));
    } else if (m === "pause") {
      title("⏸️ Wildwind");
      row(`<b>Controls</b><br>
        WASD move · Mouse look (click the game first) · or ← → to turn<br>
        SHIFT sprint · SPACE jump (with the Wind Carrier: SPACE again in the air to glide)<br>
        Climbing: walk into a tree, tower or wall to grab on · ↑ ↓ climb up and down · ← → sideways (one way at a time) · SPACE leap up · SHIFT let go<br>
        Walk into cliffs, trees and towers to climb · SPACE while climbing to leap<br>
        Click / F / J attack (sword or bow) · HOLD it to charge a spin attack, let go when it flashes<br>
        Swing at grass to cut it and find hidden things · X switch sword ⇄ bow · Z change arrows<br>
        E pick up, open chests, talk, cook, start trials<br>
        I, L or TAB bag (equip gear, eat food) · Q quests · M map · Mouse wheel zoom · Esc pause`);
      row("<b>▶️ Keep playing</b>", () => this.toggleMenu(""));
      row("<b>🏝️ Back to the game chooser</b>", () => {
        this.save();
        location.search = "";
      });
    }
  }

  private updateMenu() {
    const m = this.menu;
    const digit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => this.justPressed(`Digit${n}`));
    if (m === "cook" && digit) {
      this.cook(digit - 1);
      this.renderMenu();
    } else if (m === "items" && digit) {
      const tabs = ["weapons", "bows", "armor", "meals", "materials", "key"] as const;
      if (tabs[digit - 1]) {
        this.bagTab = tabs[digit - 1];
        this.renderMenu();
      }
    } else if (m === "orbs" && digit) {
      if (digit === 1) this.trade("heart");
      if (digit === 2) this.trade("stamina");
    } else if (m === "map") this.drawMap();
    if (m === "shop" && digit) {
      this.buy(digit - 1);
      this.renderMenu();
    }
    if (this.justPressed("KeyE") && m !== "map" && m !== "pause" && m !== "ending") this.toggleMenu("");
  }

  private cook(i: number) {
    const r = RECIPES[i];
    if (!r) return;
    if (!r.needs.every(([id, n]) => (this.inv[id] ?? 0) >= n)) {
      this.toast(`You need ${r.needs.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(" + ")} for ${ITEMS[r.out].name}.`);
      return;
    }
    for (const [id, n] of r.needs) this.inv[id]! -= n;
    this.give(r.out, 1);
    this.toast(`🍳 Sizzle! You cooked ${ITEMS[r.out].emoji} ${ITEMS[r.out].name}. Eat it from your backpack (I).`);
  }

  private trade(what: "heart" | "stamina") {
    if (this.orbs < 4) return;
    if (what === "heart" && this.maxHp >= 30) return this.toast("You already have the most hearts!");
    if (what === "stamina" && this.maxStamina >= 3) return this.toast("Your stamina is already as big as it gets!");
    this.orbs -= 4;
    if (what === "heart") {
      this.maxHp += 2;
      this.hp = this.maxHp;
      this.toast("❤️ You got one more heart!");
    } else {
      this.maxStamina += 0.5;
      this.stamina = this.maxStamina;
      this.toast("💪 Your stamina wheel got bigger!");
    }
    this.toggleMenu("");
    this.save();
  }

  // --- Map ---------------------------------------------------------------------------

  private revealed(x: number, z: number) {
    if (Math.hypot(x - START.x, z - START.z) < 140) return true;
    return SPIRES.some((s) => this.spiresDone.has(s.id) && Math.hypot(x - s.x, z - s.z) < 260);
  }

  private drawMap() {
    const c = this.mapCanvas!;
    const S = c.width;
    if (!this.mapBase) {
      const base = document.createElement("canvas");
      base.width = base.height = 256;
      const g = base.getContext("2d")!;
      const img = g.createImageData(256, 256);
      for (let j = 0; j < 256; j++)
        for (let i = 0; i < 256; i++) {
          const x = (i / 256) * HALF * 2 - HALF, z = (j / 256) * HALF * 2 - HALF;
          const y = groundY(x, z);
          const reg = regionAt(x, z);
          let col = y < WATER_Y ? [111, 184, 212] : y < 1.6 ? [226, 207, 150] : y > SNOW_Y || (reg === "frost" && y > 22) ? [240, 244, 248] : reg === "ember" ? [200, 168, 90] : reg === "woods" ? [80, 128, 64] : [140, 185, 96];
          const shade = 0.75 + Math.min(0.35, y / 120);
          col = col.map((v) => v * shade);
          if (!this.revealed(x, z)) col = col.map((v) => v * 0.25 + 60);
          const o = (j * 256 + i) * 4;
          img.data[o] = col[0];
          img.data[o + 1] = col[1];
          img.data[o + 2] = col[2];
          img.data[o + 3] = 255;
        }
      g.putImageData(img, 0, 0);
      this.mapBase = base;
    }
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.mapBase, 0, 0, S, S);
    const toMap = (x: number, z: number) => [((x + HALF) / (HALF * 2)) * S, ((z + HALF) / (HALF * 2)) * S];
    const icon = (x: number, z: number, emoji: string, size = 20) => {
      const [mx, my] = toMap(x, z);
      g.font = `${size}px sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(emoji, mx, my);
    };
    for (const s of SPIRES) if (this.revealed(s.x, s.z) || this.spiresDone.has(s.id)) icon(s.x, s.z, this.spiresDone.has(s.id) ? "🗼" : "❔", 22);
    for (const t of TRIALS) if (this.revealed(t.x, t.z)) icon(t.x, t.z, this.trialsDone.has(t.id) ? "✅" : "💠", 18);
    for (const f of CAMPFIRES) if (this.revealed(f.x, f.z)) icon(f.x, f.z, "🔥", 14);
    icon(VILLAGE.x, VILLAGE.z, "🏡", 20);
    icon(OLD_GATE.x, OLD_GATE.z, "⛩️", 14);
    for (const l of LAIRS) if (this.revealed(l.x, l.z)) icon(l.x, l.z, this.wardensBeaten.has(l.id) ? "🏆" : "💀", 20);
    // You.
    const [px, py] = toMap(this.pos.x, this.pos.z);
    g.save();
    g.translate(px, py);
    g.rotate(Math.PI - this.facing);
    g.fillStyle = "#ff4a3a";
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(7, 8);
    g.lineTo(-7, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    g.fillStyle = "rgba(20,30,40,0.75)";
    g.fillRect(0, S - 34, S, 34);
    g.fillStyle = "#fff";
    g.font = "bold 15px sans-serif";
    g.textAlign = "center";
    g.fillText("🗺️ M or Esc to close · Click a 🗼 Spire or ✅ cleared Trial to fast travel", S / 2, S - 16);
  }

  private mapClick(e: MouseEvent) {
    const c = this.mapCanvas!;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * HALF * 2 - HALF;
    const z = ((e.clientY - rect.top) / rect.height) * HALF * 2 - HALF;
    const spots = [
      ...SPIRES.filter((s) => this.spiresDone.has(s.id)).map((s) => ({ x: s.x + 6, z: s.z + 6, name: s.name })),
      ...TRIALS.filter((t) => this.trialsDone.has(t.id)).map((t) => ({ x: t.x + 5, z: t.z + 5, name: t.name })),
    ];
    let best: (typeof spots)[number] | undefined;
    let bd = 25;
    for (const s of spots) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return;
    if (this.room) this.leaveTrial(false);
    this.pos.set(best.x, 0, best.z);
    this.pos.y = this.surfaceAt(best.x, best.z, 0);
    this.vy = 0;
    this.onGround = true;
    this.toggleMenu("");
    this.toast(`✨ Fast traveled to ${best.name}!`);
  }

  // --- Lighting, sky and camera ------------------------------------------------------

  private nightAmount() {
    const sunH = Math.sin((this.time - 0.25) * Math.PI * 2 + Math.PI / 2);
    return clamp(1 - (sunH + 0.15) / 0.45, 0, 1);
  }

  private updateLighting(dt: number) {
    const night = this.nightAmount();
    const a = (this.time - 0.25) * Math.PI * 2;
    const sunDir = new THREE.Vector3(Math.sin(a) * 0.7, Math.cos(a), -0.55).normalize();
    if (sunDir.y < 0.05) sunDir.y = 0.05;
    this.skyUniforms.sd.value.copy(sunDir);
    this.skyUniforms.md.value.set(-sunDir.x, Math.max(0.35, Math.abs(Math.cos(a))), -sunDir.z).normalize();
    this.skyUniforms.night.value = night;
    this.grade.uniforms.uNight.value = night;
    this.grade.uniforms.uDark.value = this.bossFight || this.room?.stone.kind === "tiles" ? 1 : 0;
    // Orange sunsets and sunrises when the sun is low.
    const sunset = clamp(1 - (Math.cos(a) - 0.05) / 0.4, 0, 1) * (1 - night);
    const nightTop = new THREE.Color(0x0a1030), nightHor = new THREE.Color(0x2a3458);
    const hor = new THREE.Color(0xd3e6e8).lerp(new THREE.Color(0xffb88a), sunset * 0.75).lerp(nightHor, night);
    this.skyUniforms.top.value.set(0x3f86c8).lerp(nightTop, night);
    this.skyUniforms.mid.value.set(0x8cc1e2).lerp(nightTop, night * 0.9);
    this.skyUniforms.hor.value.copy(hor);
    this.skyUniforms.warm.value.set(0xfff1cf).lerp(new THREE.Color(0xff8a4a), sunset * 0.8).lerp(hor, night);
    const fog = this.scene.fog as THREE.Fog;
    if (this.room?.stone.kind === "tiles") {
      // Underground: dark and close.
      fog.color.set(0x1e1814);
      fog.near = 10;
      fog.far = 60;
    } else {
      fog.color.copy(hor);
      fog.near = 90;
      fog.far = 700;
    }
    this.sun.intensity = 1.7 * (1 - night) + 0.25;
    this.sun.color.set(0xfff1d2).lerp(new THREE.Color(0xffa870), sunset * 0.6).lerp(new THREE.Color(0x9fb4ff), night);
    const wu = (this.world.water.material as THREE.ShaderMaterial).uniforms;
    wu.uTime.value = this.now;
    wu.uLight.value = 1 - night * 0.6;
    // Floating pollen, leaves, embers, snow, sparkles or fireflies, depending on where you are.
    const reg = regionAt(this.pos.x, this.pos.z);
    const airKind: AirKind = this.bossFight ? "storm" : this.room ? "none" : night > 0.5 && reg !== "frost" && reg !== "ember" ? "night" : reg;
    this.air.update(dt, this.now, this.camera.position, airKind);
    this.hemi.intensity = 0.9 - night * 0.55;
    this.sun.position.copy(this.pos).addScaledVector(sunDir, 150);
    this.sun.target.position.copy(this.pos);
    this.sky.position.copy(this.camera.position);
    for (const c of this.clouds) {
      c.position.x += dt * 2.5;
      if (c.position.x > 750) c.position.x = -750;
    }
  }

  private updateCamera(dt: number) {
    this.yaw -= this.mouseDX * 0.0028;
    this.pitch = clamp(this.pitch + this.mouseDY * 0.0022, -0.35, 1.25);
    const target = new THREE.Vector3(this.pos.x, this.pos.y + 1.7, this.pos.z);
    const cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(
      target.x + Math.sin(this.yaw) * cp * this.dist,
      target.y + Math.sin(this.pitch) * this.dist,
      target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    const floor = floorFor(want.x, want.z) + 0.6;
    if (want.y < floor) want.y = floor;
    if (want.y < WATER_Y + 0.4 && floorFor(want.x, want.z) < WATER_Y) want.y = WATER_Y + 0.4;
    if (this.camPos.lengthSq() === 0) this.camPos.copy(want);
    this.camPos.lerp(want, 1 - Math.exp(-dt * 14));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(target);
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // --- HUD ---------------------------------------------------------------------------

  private buildHud() {
    const make = (name: string, style: Partial<CSSStyleDeclaration>) => {
      const d = document.createElement("div");
      Object.assign(d.style, { position: "fixed", pointerEvents: "none", fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", textShadow: "0 2px 3px rgba(0,0,0,0.6)", zIndex: "10" }, style);
      document.body.appendChild(d);
      this.el[name] = d;
      return d;
    };
    make("flash", { left: "0", top: "0", width: "100vw", height: "100vh", background: "#f4fbff", opacity: "0", zIndex: "15" });
    make("bossbar", { left: "50%", top: "50px", transform: "translateX(-50%)", width: "min(520px, 80vw)", textAlign: "center", display: "none" });
    make("hearts", { left: "18px", top: "14px", fontSize: "26px", letterSpacing: "1px", maxWidth: "340px" });
    make("buffs", { left: "18px", top: "52px", fontSize: "17px" });
    make("compass", { left: "50%", top: "12px", transform: "translateX(-50%)", width: "460px", height: "30px", background: "rgba(20,30,40,0.45)", borderRadius: "15px", overflow: "hidden", fontSize: "15px", fontWeight: "bold" });
    make("stamina", { left: "calc(50% + 70px)", top: "calc(50% - 80px)", width: "44px", height: "44px", borderRadius: "50%", display: "none" });
    make("prompt", { left: "50%", bottom: "70px", transform: "translateX(-50%)", fontSize: "20px", fontWeight: "bold", background: "rgba(20,30,40,0.55)", padding: "8px 18px", borderRadius: "12px", display: "none" });
    make("toast", { left: "50%", bottom: "120px", transform: "translateX(-50%)", fontSize: "18px", background: "rgba(20,30,40,0.7)", padding: "10px 18px", borderRadius: "12px", maxWidth: "640px", textAlign: "center", display: "none" });
    make("region", { left: "50%", top: "22%", transform: "translateX(-50%)", fontSize: "44px", fontWeight: "900", opacity: "0", transition: "opacity 1s", letterSpacing: "2px" });
    make("info", { right: "18px", bottom: "14px", fontSize: "15px", textAlign: "right" });
    make("trial", { left: "50%", top: "52px", transform: "translateX(-50%)", fontSize: "18px", fontWeight: "bold", background: "rgba(30,90,90,0.65)", padding: "6px 16px", borderRadius: "12px", display: "none" });
    make("hint", { left: "50%", top: "50%", transform: "translate(-50%, 60px)", fontSize: "16px", background: "rgba(20,30,40,0.55)", padding: "6px 14px", borderRadius: "10px" }).textContent = "🖱️ Click to look around with the mouse · Click or F to swing your sword · Esc for help";
    const panel = make("panel", { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: "min(620px, 92vw)", maxHeight: "82vh", overflowY: "auto", background: "rgba(24,36,44,0.92)", borderRadius: "18px", padding: "18px 22px", fontSize: "16px", display: "none", pointerEvents: "auto", zIndex: "20", boxShadow: "0 8px 30px rgba(0,0,0,0.4)" });
    panel.style.textShadow = "none";
    const map = document.createElement("canvas");
    map.width = map.height = 620;
    Object.assign(map.style, { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: "min(620px, 90vmin)", height: "min(620px, 90vmin)", borderRadius: "16px", border: "4px solid #f4ead8", display: "none", zIndex: "20", cursor: "pointer", boxShadow: "0 8px 30px rgba(0,0,0,0.4)" });
    map.addEventListener("click", (e) => this.mapClick(e));
    document.body.appendChild(map);
    this.mapCanvas = map;
  }

  private toast(text: string, ms = 3200) {
    this.el.toast.textContent = text;
    this.el.toast.style.display = "block";
    this.toastUntil = performance.now() + ms;
  }

  private updateHud() {
    if (performance.now() > this.toastUntil) this.el.toast.style.display = "none";
    // Hearts.
    let h = "";
    for (let i = 0; i < this.maxHp / 2; i++) {
      const v = this.hp - i * 2;
      h += v >= 2 ? "❤️" : v === 1 ? "💔" : "🖤";
    }
    this.el.hearts.textContent = h;
    const buffs: string[] = [];
    if (this.now < this.warmUntil) buffs.push(`🔥 Warm ${Math.ceil(this.warmUntil - this.now)}s`);
    if (this.now < this.strongUntil) buffs.push(`💪 Strong ${Math.ceil(this.strongUntil - this.now)}s`);
    if (this.now < this.quickUntil) buffs.push(`⚡ Quick stamina ${Math.ceil(this.quickUntil - this.now)}s`);
    if (this.coldTick > 0) buffs.push("🥶 Freezing!");
    this.el.buffs.textContent = buffs.join("  ");
    // Stamina wheel.
    const st = this.el.stamina;
    const show = this.stamina < this.maxStamina - 0.001;
    st.style.display = show && !this.menu ? "block" : "none";
    if (show) {
      const full = Math.min(1, this.stamina);
      const extra = Math.max(0, this.stamina - 1) / Math.max(0.01, this.maxStamina - 1);
      const color = this.exhausted ? "#ff5a4a" : "#7ae05a";
      st.style.background = `radial-gradient(circle, rgba(20,30,26,0.7) 52%, transparent 54%), conic-gradient(${color} ${full * 360}deg, rgba(255,255,255,0.18) 0)`;
      st.style.boxShadow = this.maxStamina > 1 ? `0 0 0 4px rgba(0,0,0,0.25), 0 0 0 ${4 + Math.round(extra * 4)}px rgba(170,255,120,0.5)` : "0 0 0 3px rgba(0,0,0,0.25)";
    }
    // Compass with markers.
    const c = this.el.compass;
    const W = 460;
    const marks: Array<[number, string]> = [];
    const heading = -this.yaw; // direction the camera faces, 0 = north
    const addMark = (angle: number, label: string) => {
      const d = angleDiff(angle, heading);
      if (Math.abs(d) < 1.3) marks.push([W / 2 + (d / 1.3) * (W / 2), label]);
    };
    addMark(0, "N");
    addMark(Math.PI / 2, "E");
    addMark(Math.PI, "S");
    addMark(-Math.PI / 2, "W");
    const dirTo = (x: number, z: number) => Math.atan2(x - this.pos.x, -(z - this.pos.z));
    for (const s of SPIRES) if (!this.spiresDone.has(s.id)) addMark(dirTo(s.x, s.z), "🗼");
    for (const t of TRIALS) if (!this.trialsDone.has(t.id) && Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < 220) addMark(dirTo(t.x, t.z), "💠");
    c.innerHTML = marks.map(([x, l]) => `<span style="position:absolute;left:${x}px;top:5px;transform:translateX(-50%)">${l}</span>`).join("");
    // Trial timer.
    const tr = this.room;
    this.el.trial.style.display = tr ? "block" : "none";
    if (tr) {
      const k = tr.stone.kind;
      const goal = tr.ready ? "🔮 Grab the Wind Pearl!" :
        k === "switches" ? `💎 Hit the crystal switches: ${tr.hits}/3` :
        k === "tiles" ? `✨ Glow tiles: ${tr.lit}/6 · ⚔️ Rockmites left: ${this.monsters.filter((m) => m.trial === tr.stone.id && m.alive && m.dying <= 0).length}` :
        k === "battle" ? `⚔️ Monsters left: ${this.monsters.filter((m) => m.trial === tr.stone.id && m.alive && m.dying <= 0).length}` : "🧗 Climb the pillar!";
      this.el.trial.textContent = `💠 ${tr.stone.name} · ${goal}`;
    }
    // Info corner.
    const hour = Math.floor(((this.time * 24 + 6) % 24));
    const icon = this.nightAmount() > 0.5 ? "🌙" : "☀️";
    const hand = this.bowMode && this.bowId ? `🏹 ${BOWS[this.bowId].name} · ${ARROWS[this.arrowType].emoji} ${ARROWS[this.arrowType].name} ×${this.gear[this.arrowType] ?? 0}` : `🗡️ ${WEAPONS[this.weapon].name}`;
    this.el.info.innerHTML = `${hand}<br>${icon} ${hour}:00 · 🪙 ${this.coins} · 🔮 ${this.orbs} Wind Pearls · 🪶 ${this.feathers.size}<br><small>Click/F attack · X sword/bow · I bag · Q quests · M map · Esc help</small>`;
    // Boss health bar.
    const bb = this.el.bossbar;
    bb.style.display = this.boss ? "block" : "none";
    if (this.boss) {
      const f = Math.max(0, this.boss.hp / BOSSES[this.boss.id].hp);
      bb.innerHTML = `<div style="font-weight:900;font-size:18px;margin-bottom:4px">${BOSSES[this.boss.id].title}</div><div style="height:16px;background:rgba(0,0,0,0.45);border-radius:8px;overflow:hidden"><div style="height:100%;width:${f * 100}%;background:linear-gradient(90deg,#a06aff,#ff5a8a)"></div></div>`;
    }
  }

  // --- Saving --------------------------------------------------------------------------

  private save() {
    const s: Save = {
      x: this.pos.x, z: this.pos.z, hp: Math.max(1, this.hp), maxHp: this.maxHp, maxStamina: this.maxStamina, inv: this.inv,
      orbs: this.orbs, trials: [...this.trialsDone], spires: [...this.spiresDone], time: this.time, fire: this.respawnFire,
      gear: this.gear, weapon: this.weapon, bow: this.bowId, armor: this.armor, arrowType: this.arrowType, chests: [...this.chestsOpened], cookbook: this.hasCookbook, windCarrier: this.hasGlider, coins: this.coins, bossBeaten: this.bossBeaten, guardians: this.guardiansBeaten, wardens: [...this.wardensBeaten], feathers: [...this.feathers], featherGifts: this.featherGifts,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      /* storage full or blocked */
    }
  }

  private load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw) as Save;
      this.pos.set(s.x, 0, s.z);
      this.maxHp = s.maxHp ?? 6;
      this.hp = clamp(s.hp ?? this.maxHp, 1, this.maxHp);
      this.maxStamina = s.maxStamina ?? 1;
      this.stamina = this.maxStamina;
      this.inv = s.inv ?? {};
      this.orbs = s.orbs ?? 0;
      this.trialsDone = new Set(s.trials ?? []);
      this.spiresDone = new Set(s.spires ?? []);
      this.time = s.time ?? 0.3;
      this.respawnFire = s.fire ?? this.respawnFire;
      this.gear = s.gear ?? this.gear;
      this.weapon = s.weapon ?? this.weapon;
      this.bowId = s.bow;
      this.armor = s.armor ?? this.armor;
      this.arrowType = s.arrowType ?? this.arrowType;
      this.chestsOpened = new Set(s.chests ?? []);
      this.hasCookbook = !!s.cookbook;
      // Only the Wind Carrier from Wanda counts (older saves got a glider for free, which is gone now).
      this.hasGlider = !!s.windCarrier;
      this.coins = s.coins ?? 0;
      this.bossBeaten = !!s.bossBeaten;
      this.guardiansBeaten = s.guardians ?? 0;
      this.wardensBeaten = new Set((s.wardens ?? []).filter((w): w is WardenId => w in BOSSES));
      this.feathers = new Set(s.feathers ?? []);
      this.featherGifts = s.featherGifts ?? 0;
      for (const id of this.trialsDone) {
        const glow = this.world.trialGlows.get(id);
        if (glow) (glow.material as THREE.MeshBasicMaterial).color.set(0xffe080);
      }
    } catch {
      /* a broken save: start fresh */
    }
  }
}
