// Wizard School: you're a new student at a magic school on a floating island. Learn 4 spells from 4
// professors by finishing their lessons, then defeat the Gloom King in the Gloom Tower!

import * as THREE from "three";
import { glow, inked, toon } from "../sprout/look";
import { bake, SPARK_TEX } from "../dragon/models";
import {
  buildBat, buildCoin, buildDummy, buildFlower, buildGhost, buildGloomKing, buildPixie, buildPotion, buildSlime, buildTower, buildTree, buildWizard,
  ROBES, type BossRig, type WizardRig,
} from "./models";

const SAVE_KEY = "wizard-school-v1";
const VERSION = "Version 1";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function hash2(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function segDist(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = b.clone().sub(a), l2 = ab.lengthSq();
  const t = l2 > 0 ? clamp(c.clone().sub(a).dot(ab) / l2, 0, 1) : 0;
  return a.clone().addScaledVector(ab, t).distanceTo(c);
}

// --- The island ----------------------------------------------------------------------------------

const VOID = -60;
const SPAWN = new THREE.Vector3(0, 0, 20);
const GARDEN = new THREE.Vector3(135, 0, 5);
const FOREST = new THREE.Vector3(-140, 0, 0);
const ARENA = new THREE.Vector3(0, 0, -168);
const TOWER = new THREE.Vector3(0, 0, -208);
const ARENA_R = 36;

function edgeR(x: number, z: number) {
  const a = Math.atan2(z, x);
  return 255 + Math.sin(a * 3) * 16 + Math.sin(a * 7 + 1) * 9;
}
/** How high the ground is. VOID means there's no ground (you fall off the island!). */
function ground(x: number, z: number) {
  const r = Math.hypot(x, z), edge = edgeR(x, z);
  if (r > edge) return VOID;
  let h = (noise2(x * 0.014, z * 0.014) - 0.5) * 18 + (noise2(x * 0.05 + 9, z * 0.05) - 0.5) * 3;
  const castle = clamp((Math.max(Math.abs(x), Math.abs(z)) - 36) / 30, 0, 1);
  const arena = clamp((Math.hypot(x - ARENA.x, z - ARENA.z) - ARENA_R - 6) / 25, 0, 1);
  const paths = clamp((Math.min(Math.abs(z), Math.abs(x)) - 4) / 14, 0, 1);
  h *= castle * castle * (3 - 2 * castle) * arena * (0.35 + 0.65 * paths);
  return h - Math.max(0, r - (edge - 25)) * 0.25;
}

// --- Spells, teachers and lessons ----------------------------------------------------------------

const SPELLS = [
  { name: "Fireball", emoji: "🔥", color: 0xff6a20, cost: 10, dmg: 3, cd: 0.35, what: "Explodes! Melts frozen monsters for DOUBLE damage" },
  { name: "Ice Shard", emoji: "❄️", color: 0x8ae8ff, cost: 9, dmg: 2, cd: 0.3, what: "Freezes monsters so they can't move or attack" },
  { name: "Lightning", emoji: "⚡", color: 0xfff060, cost: 16, dmg: 3, cd: 0.5, what: "Zaps instantly and jumps to 2 more monsters" },
  { name: "Nature Heal", emoji: "🌿", color: 0x6aff8a, cost: 45, dmg: 0, cd: 1.5, what: "Heals 4 hearts and gives you a leaf shield" },
];

interface Teacher { name: string; emoji: string; robe: { robe: number; trim: number; hat: number }; beard?: number; at: [number, number] }
const TEACHERS: Teacher[] = [
  { name: "Professor Ember", emoji: "🔥", robe: { robe: 0xc8402a, trim: 0xffd84a, hat: 0x8a1a1a }, beard: 0x8a3a1a, at: [-11, -7] },
  { name: "Professor Frost", emoji: "❄️", robe: { robe: 0x4aa8e8, trim: 0xffffff, hat: 0x2a6aa8 }, at: [11, -7] },
  { name: "Professor Volt", emoji: "⚡", robe: { robe: 0xe8c020, trim: 0x3a3a8a, hat: 0xb08a10 }, at: [-11, 8] },
  { name: "Professor Bloom", emoji: "🌿", robe: { robe: 0x4ab85a, trim: 0xff8ab8, hat: 0x2a8a3a }, at: [11, 8] },
  { name: "Headmaster Starwhisker", emoji: "🌟", robe: { robe: 0x6a3ac8, trim: 0xffe060, hat: 0x4a2a98 }, beard: 0xffffff, at: [0, -22] },
];

type MonKind = "dummy" | "slime" | "bat" | "ghost";
interface Lesson { kind: MonKind | "pixie" | "boss"; goal: number; task: string; hello: string; done: string }
const LESSONS: Lesson[] = [
  {
    kind: "dummy", goal: 8, task: "Knock down 8 practice dummies in the courtyard with 🔥 Fire",
    hello: "Welcome to Starwhisker School, young wizard! I teach FIRE magic. Point your wand and <b>click</b> (or press <b>F</b>) to throw a 🔥 Fireball. Knock down <b>8 practice dummies</b> on the east side of the courtyard!",
    done: "Wonderful! You're a natural! Now I'll teach you... <b>❄️ ICE SHARD!</b> Press <b>2</b> to use it. Then go see Professor Frost!",
  },
  {
    kind: "slime", goal: 6, task: "Defeat 6 slimes in the Flower Garden (east)",
    hello: "Brrr, hello! Slimes are bouncing all over the <b>Flower Garden</b> to the east! Freeze them with ❄️ Ice, then hit them with 🔥 Fire for <b>double damage</b>! Defeat <b>6 slimes</b>.",
    done: "Ice-cold work! You've earned... <b>⚡ LIGHTNING!</b> Press <b>3</b>. It zaps right away and jumps between monsters! Go see Professor Volt!",
  },
  {
    kind: "bat", goal: 8, task: "Defeat 8 gloom bats in the Dark Forest (west)",
    hello: "Zzzap! Hi there! Gloom bats have taken over the <b>Dark Forest</b> to the west. Bats are fast, but ⚡ Lightning never misses! Defeat <b>8 bats</b>.",
    done: "Shocking! Amazing! Here's the last spell: <b>🌿 NATURE HEAL!</b> Press <b>4</b> to heal and get a leaf shield. Professor Bloom needs your help next!",
  },
  {
    kind: "pixie", goal: 5, task: "Find the 5 lost pixies in the Dark Forest and the Flower Garden",
    hello: "Oh dear, oh dear! My <b>5 little pixies</b> got scared by the gloom and flew away into the <b>Dark Forest</b> and the <b>Flower Garden</b>. Please find them! Just touch them and they'll fly home.",
    done: "My pixies! Thank you, thank you! You know all 4 spells now. Go see <b>Headmaster Starwhisker</b> by the north gate. He has something important to tell you!",
  },
  {
    kind: "boss", goal: 1, task: "Defeat the Gloom King at the Gloom Tower (north)!",
    hello: "You've learned all four spells, and I'm SO proud! But the <b>Gloom King</b> has woken up in the <b>Gloom Tower</b> to the north. I've broken his magic seal. Go and save our school! Watch out for his hand slams: <b>jump</b> or <b>dodge (Q)</b> when you see the red circle!",
    done: "",
  },
];

const UPGRADES = [
  { id: "wand", name: "Super Wand", emoji: "🪄", what: "Spells do 25% more damage", costs: [50, 110, 180] },
  { id: "mana", name: "Big Magic", emoji: "🔮", what: "+30 magic", costs: [40, 90, 150] },
  { id: "regen", name: "Fast Magic", emoji: "✨", what: "Magic fills up faster", costs: [60, 120] },
  { id: "hearts", name: "Extra Hearts", emoji: "❤️", what: "+2 hearts", costs: [50, 100, 160] },
  { id: "boots", name: "Speedy Boots", emoji: "👢", what: "Run 12% faster", costs: [40, 90] },
] as const;
type UpId = (typeof UPGRADES)[number]["id"];

interface Save {
  coins: number;
  lesson: number;
  met: number;
  prog: number;
  ready: boolean;
  spell: number;
  upg: Partial<Record<UpId, number>>;
  robe: number;
  owned: number[];
  taken: number[];
  pixies: number[];
  won: boolean;
  pos?: [number, number, number, number];
}
const freshSave = (): Save => ({ coins: 0, lesson: 0, met: -1, prog: 0, ready: false, spell: 0, upg: {}, robe: 0, owned: [0], taken: [], pixies: [], won: false });

interface Mon { kind: MonKind; g: THREE.Group; home: THREE.Vector3; hp: number; max: number; frozen: number; flash: number; cd: number; t: number; dead: number; vy: number; vel: THREE.Vector3; dive: number; ice: THREE.Mesh; temp?: boolean }
interface Target { o: THREE.Object3D; name: string; p: THREE.Vector3; r: number; hit: (dmg: number, spell: number) => void }
interface Shot { o: THREE.Object3D; vel: THREE.Vector3; life: number; spell: number; lock?: THREE.Object3D }
interface Orb { o: THREE.Mesh; vel: THREE.Vector3; life: number }
interface Loose { o: THREE.Object3D; vel: THREE.Vector3; life: number; potion: boolean; landed: boolean }
interface Spark { s: THREE.Sprite; vel: THREE.Vector3; life: number; max: number; size: number; grav: number }
interface Boss { rig: BossRig; hp: number; max: number; awake: boolean; t: number; atk: number; cd: number; frozen: number; summoned: number; flash: number; slam?: { at: THREE.Vector3; t: number; ring: THREE.Mesh; hand: THREE.Group } }

export class WizardGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.2, 2000);
  private sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  private save: Save = freshSave();

  // You.
  private rig!: WizardRig;
  private pos = SPAWN.clone();
  private vy = 0;
  private onGround = true;
  private face = Math.PI;
  private walkT = 0;
  private hearts = 10;
  private mana = 100;
  private hurtT = 0;
  private castCd = 0;
  private castT = 0;
  private dodgeT = 0;
  private dodgeCd = 0;
  private dodgeDir = new THREE.Vector3();
  private shieldT = 0;
  private shieldMesh!: THREE.Mesh;

  // The world.
  private circles: Array<[number, number, number]> = [];
  private boxes: Array<[number, number, number, number]> = [];
  private teachers: Array<{ rig: WizardRig; at: THREE.Vector3; label: HTMLElement }> = [];
  private mons: Mon[] = [];
  private boss?: Boss;
  private barrier!: THREE.Mesh;
  private shots: Shot[] = [];
  private orbs: Orb[] = [];
  private coins: Array<{ id: number; m: THREE.Object3D }> = [];
  private loose: Loose[] = [];
  private pixies: Array<{ id: number; g: THREE.Group }> = [];
  private sparks: Spark[] = [];
  private sparkIdx = 0;
  private coinModel = buildCoin();
  private orbGeo = new THREE.SphereGeometry(0.45, 10, 8);
  private orbMat = glow(0xb040ff);
  private water!: THREE.Mesh;

  // Controls and screens.
  private keys = new Set<string>();
  private mouseFire = false;
  private yaw = Math.PI;
  private pitch = 0.3;
  private camDist = 8;
  private lock?: THREE.Object3D;
  private playing = false;
  private paused = false;
  private dialog = false;
  private now = 0;
  private last = performance.now();
  private ui: Record<string, HTMLElement> = {};
  private audio?: AudioContext;

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100vw", height: "100vh" });
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    document.title = "Wizard School";

    this.loadSave();
    this.buildWorld();
    this.makeWizard();
    this.buildUi();
    this.bindInput();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pagehide", () => this.writeSave());
    window.addEventListener("beforeunload", () => this.writeSave());
    document.addEventListener("visibilitychange", () => document.hidden && this.writeSave());
    setInterval(() => this.playing && this.writeSave(), 10000);
    requestAnimationFrame(() => this.frame());
  }

  // --- Building the island -------------------------------------------------------------------------

  private buildWorld() {
    const s = this.scene;
    s.fog = new THREE.Fog(0xb8d8f8, 120, 520);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(1500, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(vec3(0.75,0.86,1.0), vec3(0.32,0.55,0.95), smoothstep(0.0, 0.6, h)); c = mix(c, vec3(0.95,0.8,0.95), smoothstep(0.0,-0.3,h)); gl_FragColor = vec4(c,1.0); }",
      }),
    );
    sky.name = "sky";
    s.add(sky);
    this.sun.position.set(60, 120, 40);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -60;
    sc.right = sc.top = 60;
    sc.near = 1;
    sc.far = 400;
    this.sun.shadow.bias = -0.0005;
    s.add(this.sun, this.sun.target, new THREE.HemisphereLight(0xcfe4ff, 0x6a8a5a, 0.9), new THREE.AmbientLight(0xffffff, 0.25));

    // The ground, colored by where you are.
    const geo = new THREE.PlaneGeometry(620, 620, 155, 155);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), edge = edgeR(x, z);
      let y = ground(x, z);
      if (y === VOID) y = Math.max(-70, -6 - (r - edge) * 2.5);
      pos.setY(i, y);
      const n = noise2(x * 0.1, z * 0.1) * 0.08;
      if (r > edge - 2) c.setHex(0x8a6a4a);
      else if (Math.max(Math.abs(x), Math.abs(z)) < 31) c.setHex(0xd8d0c0);
      else if (Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA_R + 2) c.setHex(0x6a6078);
      else if (Math.min(Math.abs(x), Math.abs(z)) < 3.5) c.setHex(0xe8d0a0);
      else if (x < -70) c.setHex(0x3a6a5a);
      else if (x > 70) c.setHex(0x8ad860);
      else if (z < -90) c.setHex(0x5a6a5a);
      else c.setHex(0x7ac85a);
      c.offsetHSL(0, 0, n - 0.04);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    land.receiveShadow = true;
    s.add(land);
    const under = new THREE.Mesh(new THREE.ConeGeometry(250, 180, 28), toon(0x8a6a4a));
    under.rotation.x = Math.PI;
    under.position.y = -95;
    s.add(under);
    const r = rng(5);
    for (let i = 0; i < 40; i++) {
      const cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
      const a = r() * Math.PI * 2, d = 280 + r() * 250;
      cl.position.set(Math.cos(a) * d, -40 + r() * 70, Math.sin(a) * d);
      cl.scale.set(90 + r() * 80, 40 + r() * 30, 1);
      s.add(cl);
    }

    // Everything that doesn't move gets merged together so the game runs fast.
    const scenery = new THREE.Group();
    const add = (o: THREE.Object3D, x: number, z: number, y = ground(x, z), ry = 0) => {
      o.position.set(x, y, z);
      o.rotation.y = ry;
      scenery.add(o);
      return o;
    };
    // Castle walls with a gate in the middle of each side.
    const stone = toon(0xc8c0b8);
    const wall = (x0: number, z0: number, x1: number, z1: number) => {
      const w = Math.max(Math.abs(x1 - x0), 2.4), d = Math.max(Math.abs(z1 - z0), 2.4);
      const m = inked(new THREE.BoxGeometry(w, 7, d), stone, 1.01);
      add(m, (x0 + x1) / 2, (z0 + z1) / 2, 3.5);
      this.boxes.push([Math.min(x0, x1) - (w === 2.4 ? 1.2 : 0), Math.max(x0, x1) + (w === 2.4 ? 1.2 : 0), Math.min(z0, z1) - (d === 2.4 ? 1.2 : 0), Math.max(z0, z1) + (d === 2.4 ? 1.2 : 0)]);
      const n = Math.floor(Math.max(w, d) / 2.4);
      for (let k = 0; k < n; k += 2) {
        const t = (k + 0.5) / n;
        add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), stone), x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, 7.6);
      }
    };
    for (const sgn of [-1, 1]) {
      wall(-31, sgn * 30, -6, sgn * 30);
      wall(6, sgn * 30, 31, sgn * 30);
      wall(sgn * 30, -31, sgn * 30, -6);
      wall(sgn * 30, 6, sgn * 30, 31);
    }
    for (const [x, z] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) {
      add(buildTower(4.5, 14, 0x3a5ac8), x, z, 0);
      this.circles.push([x, z, 5]);
    }
    for (const [x, z] of [[-7, -30], [7, -30], [-7, 30], [7, 30], [-30, -7], [-30, 7], [30, -7], [30, 7]]) {
      add(buildTower(2.2, 10, 0xc83a4a), x, z, 0);
      this.circles.push([x, z, 2.6]);
    }
    // The great hall behind the headmaster.
    const hall = new THREE.Group();
    put(hall, inked(new THREE.BoxGeometry(22, 12, 8), stone, 1.01), 0, 6, 0);
    put(hall, inked(new THREE.ConeGeometry(14, 6, 4), toon(0x3a5ac8), 1.02), 0, 15, 0, 0, Math.PI / 4).scale.set(1, 1, 0.45);
    put(hall, new THREE.Mesh(new THREE.BoxGeometry(5, 7, 0.4), toon(0x6a4020)), 0, 3.5, 4.1);
    for (const x of [-7, 7]) put(hall, new THREE.Mesh(new THREE.BoxGeometry(2.5, 4, 0.3), glow(0xffd880)), x, 7, 4.1);
    put(hall, new THREE.Mesh(new THREE.CircleGeometry(1.8, 20), glow(0xffe060)), 0, 9.5, 4.15);
    add(hall, -14, -25, 0);
    add(hall.clone(), 14, -25, 0);
    this.boxes.push([-25, -3, -29, -21], [3, 25, -29, -21]);
    // The fountain.
    const f = new THREE.Group();
    put(f, inked(new THREE.CylinderGeometry(4, 4.3, 1, 24), stone), 0, 0.5, 0);
    put(f, inked(new THREE.CylinderGeometry(0.6, 0.8, 3, 12), stone), 0, 1.5, 0);
    put(f, inked(new THREE.CylinderGeometry(1.6, 0.6, 0.5, 16), stone), 0, 3, 0);
    add(f, 0, 0, 0);
    this.water = new THREE.Mesh(new THREE.CircleGeometry(3.7, 24), new THREE.MeshLambertMaterial({ color: 0x5ac8ff, emissive: 0x1a5a8a }));
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = 0.9;
    s.add(this.water);
    this.circles.push([0, 0, 4.3]);

    // The Gloom Tower and the arena in front of it.
    add(buildTower(9, 46, 0x4a2a7a, 0x5a5068), TOWER.x, TOWER.z, 0);
    this.circles.push([TOWER.x, TOWER.z, 10.5]);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(angleDiff(a, Math.PI / 2)) < 0.3) continue;
      const x = ARENA.x + Math.cos(a) * (ARENA_R + 1), z = ARENA.z + Math.sin(a) * (ARENA_R + 1);
      const p = new THREE.Group();
      put(p, inked(new THREE.CylinderGeometry(1, 1.2, 8, 10), toon(0x6a6078)), 0, 4, 0);
      put(p, new THREE.Mesh(new THREE.OctahedronGeometry(0.8), glow(0xc040ff)), 0, 9, 0);
      add(p, x, z, 0);
      this.circles.push([x, z, 1.4]);
    }
    this.barrier = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_R, ARENA_R, 16, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xa040ff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.barrier.position.set(ARENA.x, 8, ARENA.z);
    s.add(this.barrier);

    // Trees and flowers.
    const tr = rng(11);
    const clear = (x: number, z: number) =>
      Math.max(Math.abs(x), Math.abs(z)) > 40 && Math.min(Math.abs(x), Math.abs(z)) > 7 && Math.hypot(x - ARENA.x, z - ARENA.z) > ARENA_R + 8 &&
      Math.hypot(x - TOWER.x, z - TOWER.z) > 16 && Math.hypot(x, z) < edgeR(x, z) - 12;
    const tree = (kind: "pine" | "round" | "gloom", x: number, z: number) => {
      if (!clear(x, z)) return;
      const sz = 0.9 + tr() * 0.6;
      add(buildTree(kind, sz), x, z, ground(x, z) - 0.2, tr() * 6);
      this.circles.push([x, z, 0.6 * sz]);
    };
    for (let i = 0; i < 90; i++) tree("gloom", -75 - tr() * 180, (tr() - 0.5) * 300);
    for (let i = 0; i < 26; i++) tree("round", 75 + tr() * 170, (tr() - 0.5) * 260);
    for (let i = 0; i < 70; i++) {
      const x = (tr() - 0.5) * 150, z = (tr() - 0.5) * 480;
      tree(z < -90 ? "gloom" : "pine", x, z);
    }
    for (let i = 0; i < 160; i++) {
      const x = 72 + tr() * 170, z = (tr() - 0.5) * 240;
      if (clear(x, z)) add(buildFlower([0xff6a8a, 0xffe04a, 0xffffff, 0xc87aff, 0xff9a4a][i % 5]), x, z);
    }
    for (let i = 0; i < 40; i++) {
      const x = (tr() - 0.5) * 160, z = 45 + tr() * 180;
      if (clear(x, z)) add(buildFlower([0xffffff, 0xffe04a][i % 2]), x, z);
    }
    s.add(bake(scenery));

    // Teachers.
    TEACHERS.forEach((t) => {
      const rig = buildWizard(t.robe, { beard: t.beard, tip: t.robe.trim });
      rig.root.scale.setScalar(1.15);
      const at = new THREE.Vector3(t.at[0], 0, t.at[1]);
      rig.root.position.copy(at);
      rig.root.rotation.y = Math.atan2(-at.x, -at.z + 8);
      rig.root.traverse((o) => (o.castShadow = true));
      s.add(rig.root);
      this.circles.push([at.x, at.z, 0.9]);
      this.teachers.push({ rig, at, label: document.createElement("div") });
    });

    // Monsters.
    const mr = rng(77);
    for (const [x, z] of [[21, -16], [25, -10], [21, -4], [25, 2], [21, 8], [25, 14]]) this.addMon("dummy", new THREE.Vector3(x, 0, z));
    for (let i = 0; i < 9; i++) {
      const a = mr() * Math.PI * 2, d = 10 + mr() * 45;
      this.addMon("slime", GARDEN.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)));
    }
    for (let i = 0; i < 9; i++) {
      const a = mr() * Math.PI * 2, d = 8 + mr() * 50;
      this.addMon("bat", FOREST.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)));
    }
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.15 + (i / 5) * Math.PI * 0.7, d = ARENA_R + 18 + mr() * 20;
      this.addMon("ghost", ARENA.clone().add(new THREE.Vector3(Math.cos(a) * d * 1.3, 0, Math.sin(a) * d)));
    }

    // Coins along the paths and in the meadow.
    let id = 0;
    const coin = (x: number, z: number) => {
      const k = id++;
      const g = ground(x, z);
      if (this.save.taken.includes(k) || g === VOID) return;
      const m = this.coinModel.clone();
      m.position.set(x, g + 1, z);
      s.add(m);
      this.coins.push({ id: k, m });
    };
    for (let d = 40; d < 230; d += 7) {
      coin(d, Math.sin(d * 0.1) * 2);
      coin(-d, Math.sin(d * 0.1) * 2);
      if (d < 120) coin(Math.sin(d * 0.1) * 2, -d);
      coin(Math.sin(d * 0.1) * 2, d);
    }
    for (let k = 0; k < 16; k++) coin(60 + Math.cos(k / 2.5) * 14, 110 + Math.sin(k / 2.5) * 14);
    for (let k = 0; k < 16; k++) coin(-60 + Math.cos(k / 2.5) * 14, 120 + Math.sin(k / 2.5) * 14);

    // Pixie hiding spots.
    const spots: Array<[number, number]> = [[-120, -60], [-190, 40], [-100, 70], [170, -60], [110, 75]];
    spots.forEach(([x, z], i) => {
      if (this.save.pixies.includes(i)) return;
      const g = buildPixie();
      g.position.set(x, ground(x, z) + 2.2, z);
      s.add(g);
      this.pixies.push({ id: i, g });
    });

    for (let i = 0; i < 700; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.visible = false;
      s.add(sp);
      this.sparks.push({ s: sp, vel: new THREE.Vector3(), life: 0, max: 1, size: 1, grav: 0 });
    }
    if (this.save.lesson >= 4 && !this.save.won) this.spawnBoss();
    this.updateWorldState();
  }

  private addMon(kind: MonKind, home: THREE.Vector3, temp = false) {
    const g = kind === "dummy" ? buildDummy() : kind === "slime" ? buildSlime([0x6ae86a, 0xff8ac8, 0x6ac8ff][this.mons.length % 3]) : kind === "bat" ? buildBat() : buildGhost();
    if (kind === "bat") g.scale.setScalar(1.3);
    if (kind === "ghost") g.scale.setScalar(1.3);
    g.traverse((o) => (o.castShadow = true));
    const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(kind === "dummy" ? 1.6 : 1.4, 0), new THREE.MeshLambertMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.55, emissive: 0x3a8aaa }));
    ice.position.y = kind === "bat" ? 0 : kind === "dummy" ? 1.5 : 0.8;
    ice.visible = false;
    g.add(ice);
    const p = home.clone();
    p.y = ground(p.x, p.z) + (kind === "bat" ? 3.5 : 0);
    g.position.copy(p);
    this.scene.add(g);
    const max = { dummy: 3, slime: 6, bat: 4, ghost: 9 }[kind];
    this.mons.push({ kind, g, home: home.clone(), hp: max, max, frozen: 0, flash: 0, cd: 1 + Math.random() * 2, t: Math.random() * 10, dead: 0, vy: 0, vel: new THREE.Vector3(), dive: 0, ice, temp });
  }

  /** Show or hide things depending on how far you are in school. */
  private updateWorldState() {
    const open = this.save.lesson >= 4 && this.save.met >= 4 && !this.save.won;
    this.barrier.visible = !open && !this.save.won;
    for (const p of this.pixies) p.g.visible = this.save.lesson === 3;
  }

  private makeWizard() {
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = buildWizard(ROBES[this.save.robe] ?? ROBES[0]);
    this.rig.root.traverse((o) => (o.castShadow = true));
    this.scene.add(this.rig.root);
    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.6, 18, 12), new THREE.MeshBasicMaterial({ color: 0x6aff8a, transparent: true, opacity: 0.25, depthWrite: false }));
    this.shieldMesh.position.y = 1.2;
    this.shieldMesh.visible = false;
    this.rig.root.add(this.shieldMesh);
  }

  // --- Saving ------------------------------------------------------------------------------------

  private loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Save | null;
      if (d) this.save = { ...freshSave(), ...d };
    } catch {
      /* start fresh */
    }
    if (this.save.pos) {
      const [x, y, z, yaw] = this.save.pos;
      if (ground(x, z) !== VOID) {
        this.pos.set(x, Math.max(y, ground(x, z)), z);
        this.yaw = yaw;
      }
    }
    // Don't start inside the sealed arena.
    if (Math.hypot(this.pos.x - ARENA.x, this.pos.z - ARENA.z) < ARENA_R + 2 && !(this.save.lesson >= 4 && this.save.met >= 4)) this.pos.copy(SPAWN);
    this.hearts = this.maxHearts();
    this.mana = this.maxMana();
  }

  private writeSave() {
    this.save.pos = [+this.pos.x.toFixed(1), +this.pos.y.toFixed(1), +this.pos.z.toFixed(1), +this.yaw.toFixed(2)];
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* no saving */
    }
  }

  private lv(id: UpId) {
    return this.save.upg[id] ?? 0;
  }
  private maxHearts() {
    return 10 + this.lv("hearts") * 2;
  }
  private maxMana() {
    return 100 + this.lv("mana") * 30;
  }
  private known() {
    return Math.min(4, this.save.lesson + 1);
  }
  private power() {
    return [1, 1.25, 1.5, 1.8][this.lv("wand")];
  }

  // --- Main loop -----------------------------------------------------------------------------------

  private frame() {
    requestAnimationFrame(() => this.frame());
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    if (this.playing && !this.paused && !this.dialog) {
      this.now += dt;
      this.update(dt);
    } else {
      this.now += dt * 0.5;
      this.animateWizard(dt, false);
      if (!this.playing) {
        const a = performance.now() / 9000;
        this.camera.position.set(Math.sin(a) * 30, 14, Math.cos(a) * 30);
        this.camera.lookAt(0, 4, 0);
      }
      this.updateTeachers(dt);
    }
    this.scene.getObjectByName("sky")!.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number) {
    this.move(dt);
    this.updateSpells(dt);
    this.updateMons(dt);
    this.updateBoss(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateTeachers(dt);
    this.updateSparks(dt);
    this.placeCamera();
    this.updateHud();
  }

  // --- Moving around -------------------------------------------------------------------------------

  private camForward(v = new THREE.Vector3()) {
    return v.set(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  private move(dt: number) {
    const k = this.keys;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const ix = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const iz = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const dir = new THREE.Vector3(fx * iz - fz * ix, 0, fz * iz + fx * ix);
    const moving = dir.lengthSq() > 0;
    if (moving) dir.normalize();
    const sp = (k.has("ShiftLeft") || k.has("ShiftRight") ? 10 : 6.5) * (1 + 0.12 * this.lv("boots"));
    this.dodgeCd -= dt;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      this.pos.addScaledVector(this.dodgeDir, 20 * dt);
      this.spark(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, 1, 0), 0xc8a8ff, 1.2, 0.4);
    } else if (moving) this.pos.addScaledVector(dir, sp * dt);
    this.collide(this.pos, 0.55);

    if (k.has("Space") && this.onGround) {
      this.vy = 10.5;
      this.onGround = false;
      this.beep(400, 700, 0.12, "sine", 0.04);
    }
    this.vy -= 28 * dt;
    this.pos.y += this.vy * dt;
    const g = ground(this.pos.x, this.pos.z);
    if (g !== VOID && this.pos.y <= g) {
      this.pos.y = g;
      this.vy = 0;
      this.onGround = true;
    } else this.onGround = g !== VOID && this.pos.y - g < 0.05;
    if (this.pos.y < -40) {
      this.pos.copy(SPAWN);
      this.vy = 0;
      this.hurt("🦉 You fell off the island! A friendly owl carried you back.", true);
    }

    // Face where you're walking, or where you're casting.
    if (this.castT > 0) this.castT -= dt;
    else if (moving) this.face += angleDiff(Math.atan2(dir.x, dir.z), this.face) * Math.min(1, dt * 12);
    if (moving && this.onGround) this.walkT += dt * sp * 1.6;

    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.shieldT > 0) this.shieldT -= dt;
    this.mana = Math.min(this.maxMana(), this.mana + 16 * (1 + 0.35 * this.lv("regen")) * dt);
    // Heal by the fountain.
    if (Math.hypot(this.pos.x, this.pos.z) < 6.5 && this.hearts < this.maxHearts() && Math.floor(this.now * 3) !== Math.floor((this.now - dt) * 3)) {
      this.hearts++;
      this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x6ac8ff, 8, 3, 0.6);
      this.beep(660, 990, 0.1);
    }
    this.animateWizard(dt, moving);
    this.sun.position.set(this.pos.x + 60, this.pos.y + 120, this.pos.z + 40);
    this.sun.target.position.copy(this.pos);
  }

  private collide(p: THREE.Vector3, r: number) {
    for (const [x, z, cr] of this.circles) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = cr + r;
      if (d < min && d > 0.0001) {
        p.x = x + (dx / d) * min;
        p.z = z + (dz / d) * min;
      }
    }
    for (const [x0, x1, z0, z1] of this.boxes) {
      const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1);
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d > 0.0001 && d < r) {
        p.x = cx + (dx / d) * r;
        p.z = cz + (dz / d) * r;
      } else if (d <= 0.0001) {
        // Inside the box: push out the closest side.
        const opts = [[p.x - x0 + r, -1, 0], [x1 - p.x + r, 1, 0], [p.z - z0 + r, 0, -1], [z1 - p.z + r, 0, 1]].sort((a, b) => a[0] - b[0]);
        p.x += opts[0][1] * opts[0][0];
        p.z += opts[0][2] * opts[0][0];
      }
    }
    if (this.barrier.visible) {
      const dx = p.x - ARENA.x, dz = p.z - ARENA.z, d = Math.hypot(dx, dz);
      if (d < ARENA_R + 1.5 && d > 0.001) {
        p.x = ARENA.x + (dx / d) * (ARENA_R + 1.5);
        p.z = ARENA.z + (dz / d) * (ARENA_R + 1.5);
        if (p === this.pos && Math.floor(this.now) % 4 === 0) this.toast("🔮 The Gloom King's magic seal blocks the way! Finish all the lessons first.");
      }
    }
  }

  private animateWizard(dt: number, moving: boolean) {
    const r = this.rig;
    r.root.position.copy(this.pos);
    r.root.rotation.y = this.face;
    const sw = moving && this.onGround ? Math.sin(this.walkT) : 0;
    r.footL.position.z = 0.2 + sw * 0.25;
    r.footR.position.z = 0.2 - sw * 0.25;
    r.body.position.y = Math.abs(sw) * 0.08;
    r.body.rotation.y = this.dodgeT > 0 ? (1 - this.dodgeT / 0.35) * Math.PI * 2 : 0;
    r.armL.rotation.x = -sw * 0.5;
    const castArm = this.castT > 0.2 ? -1.55 : -0.5 + sw * 0.4;
    r.armR.rotation.x += (castArm - r.armR.rotation.x) * Math.min(1, dt * 18);
    const sc = SPELLS[this.save.spell].color;
    (r.tipGlow.material as THREE.MeshBasicMaterial).color.setHex(sc);
    r.tipGlow.scale.setScalar(1 + Math.sin(this.now * 6) * 0.2);
    this.shieldMesh.visible = this.shieldT > 0;
    r.root.visible = (this.hurtT <= 0 || Math.floor(this.hurtT * 12) % 2 === 0) && this.camera.position.distanceTo(this.pos.clone().setY(this.pos.y + 1.2)) > 1.6;
  }

  private placeCamera() {
    const target = this.pos.clone().add(new THREE.Vector3(0, 2.3, 0));
    const cam = target.clone().addScaledVector(this.camForward(), -this.camDist);
    const g = ground(cam.x, cam.z);
    if (g !== VOID && cam.y < g + 0.6) cam.y = g + 0.6;
    this.camera.position.copy(cam);
    this.camera.lookAt(target);
  }

  private hurt(msg: string, always = false) {
    if (!always && (this.hurtT > 0 || this.dodgeT > 0)) return;
    if (!always && this.shieldT > 0) {
      this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x6aff8a, 10, 5, 0.8);
      return;
    }
    this.hearts--;
    this.hurtT = 1;
    this.beep(220, 90, 0.3);
    this.flashScreen();
    if (this.hearts <= 0) this.faint();
    else this.toast(msg);
  }

  private faint() {
    const lost = Math.min(10, this.save.coins);
    this.save.coins -= lost;
    this.toast(`😵 You fainted${lost ? ` and dropped ${lost} coins` : ""}! The nurse fixed you up at the fountain.`, 4500);
    this.pos.copy(SPAWN);
    this.vy = 0;
    this.hearts = this.maxHearts();
    this.mana = this.maxMana();
    this.hurtT = 2.5;
    for (const o of this.orbs) o.life = 0;
    if (this.boss) this.boss.awake = false;
  }

  // --- Spells ------------------------------------------------------------------------------------

  private targets(): Target[] {
    const list: Target[] = [];
    for (const m of this.mons) {
      if (m.dead > 0) continue;
      const y = m.kind === "dummy" ? 1.5 : m.kind === "slime" ? 0.8 : m.kind === "bat" ? 0 : 1.3;
      const name = { dummy: "🎯 Practice dummy", slime: "🟢 Slime", bat: "🦇 Gloom bat", ghost: "👻 Ghost" }[m.kind];
      list.push({ o: m.g, name, p: m.g.position.clone().setY(m.g.position.y + y), r: m.kind === "ghost" ? 1.5 : 1.2, hit: (d, s) => this.hitMon(m, d, s) });
    }
    if (this.boss?.awake) list.push({ o: this.boss.rig.root, name: "👑 The Gloom King", p: this.boss.rig.root.position.clone(), r: 4.5, hit: (d, s) => this.hitBoss(d, s) });
    return list;
  }

  private updateSpells(dt: number) {
    this.castCd -= dt;
    if (this.keys.has("KeyF") || this.mouseFire) this.cast();
  }

  private cast() {
    if (this.castCd > 0) return;
    const si = this.save.spell, s = SPELLS[si];
    if (si >= this.known()) return;
    if (this.mana < s.cost) {
      this.castCd = 0.4;
      this.toast("🔮 Out of magic! Wait a moment for it to fill back up.", 1500);
      this.beep(200, 150, 0.15);
      return;
    }
    this.mana -= s.cost;
    this.castCd = s.cd;
    this.castT = 0.45;
    if (si === 3) {
      this.hearts = Math.min(this.maxHearts(), this.hearts + 4);
      this.shieldT = 4;
      this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x6aff8a, 40, 6, 1);
      for (let i = 0; i < 16; i++) this.spark(this.pos.clone().add(new THREE.Vector3(Math.cos(i) * 1.5, i * 0.15, Math.sin(i) * 1.5)), new THREE.Vector3(0, 2, 0), 0xb8ff6a, 1, 1.2);
      this.beep(500, 1000, 0.4, "sine", 0.08);
      return;
    }
    // Aim: at your locked target, or at whatever is near the middle of the screen.
    const cf = this.camForward();
    let target = this.lockTarget();
    if (!target) {
      let best = 0.965;
      for (const t of this.targets()) {
        const to = t.p.clone().sub(this.camera.position), d = to.length();
        if (d > 60) continue;
        const dot = to.divideScalar(d).dot(cf);
        if (dot > best) {
          best = dot;
          target = t;
        }
      }
    }
    this.rig.root.updateMatrixWorld(true);
    const aimPoint = target ? target.p.clone() : this.camera.position.clone().addScaledVector(cf, 60);
    const flat = aimPoint.clone().sub(this.pos);
    this.face = Math.atan2(flat.x, flat.z);
    this.rig.root.rotation.y = this.face;
    this.rig.armR.rotation.x = -1.55;
    this.rig.root.updateMatrixWorld(true);
    const from = this.rig.tip.getWorldPosition(new THREE.Vector3());
    const dir = aimPoint.clone().sub(from).normalize();

    if (si === 2) {
      // Lightning: zaps right away and jumps to 2 more.
      let first = target;
      if (!first) {
        let best = 0.9;
        for (const t of this.targets()) {
          const to = t.p.clone().sub(from), d = to.length();
          if (d > 35) continue;
          const dot = to.divideScalar(d).dot(dir);
          if (dot > best) {
            best = dot;
            first = t;
          }
        }
      }
      this.beep(1800, 200, 0.25, "sawtooth", 0.05);
      if (!first) {
        this.zap(from, from.clone().addScaledVector(dir, 20));
        return;
      }
      const hit = new Set<THREE.Object3D>([first.o]);
      this.zap(from, first.p);
      first.hit(s.dmg * this.power(), 2);
      let prev = first;
      for (let n = 0; n < 2; n++) {
        let next: Target | undefined, bd = 12;
        for (const t of this.targets()) {
          if (hit.has(t.o)) continue;
          const d = t.p.distanceTo(prev.p);
          if (d < bd) {
            bd = d;
            next = t;
          }
        }
        if (!next) break;
        hit.add(next.o);
        this.zap(prev.p, next.p);
        next.hit(2 * this.power(), 2);
        prev = next;
      }
      return;
    }
    const holder = new THREE.Group();
    const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK_TEX, color: s.color, blending: THREE.AdditiveBlending, depthWrite: false }));
    glowS.scale.setScalar(si === 0 ? 1.8 : 1.3);
    holder.add(glowS);
    holder.add(si === 0 ? new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glow(0xfff0a0)) : new THREE.Mesh(new THREE.OctahedronGeometry(0.3), glow(0xe8ffff)));
    holder.position.copy(from);
    this.scene.add(holder);
    this.shots.push({ o: holder, vel: dir.multiplyScalar(si === 0 ? 34 : 42), life: 2.2, spell: si, lock: target?.o });
    if (si === 0) this.beep(300, 120, 0.22, "sawtooth", 0.05);
    else this.beep(1600, 2400, 0.12, "sine", 0.05);
  }

  /** A lightning bolt between two points. */
  private zap(a: THREE.Vector3, b: THREE.Vector3) {
    const d = a.distanceTo(b), n = Math.max(3, Math.floor(d / 0.7));
    const side = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      side.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(Math.sin(t * Math.PI) * 1.2);
      this.spark(a.clone().lerp(b, t).add(side), new THREE.Vector3(), i % 3 ? 0xfff060 : 0xffffff, 0.9, 0.25);
    }
    this.burst(b, 0xfff060, 10, 6, 0.8);
  }

  private updateShots(dt: number) {
    const targets = this.targets();
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], from = s.o.position.clone();
      s.life -= dt;
      const lt = s.lock && targets.find((t) => t.o === s.lock);
      if (lt) {
        const sp = s.vel.length();
        s.vel.lerp(lt.p.clone().sub(s.o.position).setLength(sp), Math.min(1, dt * 7)).setLength(sp);
      }
      s.o.position.addScaledVector(s.vel, dt);
      s.o.rotation.x += dt * 8;
      s.o.rotation.y += dt * 6;
      const col = SPELLS[s.spell].color;
      if (Math.random() < 0.7) this.spark(s.o.position.clone(), new THREE.Vector3(0, s.spell === 0 ? 1 : 0, 0), col, s.spell === 0 ? 1 : 0.6, 0.3);
      let hit: Target | undefined, boom = s.life <= 0;
      for (const t of targets) if (segDist(from, s.o.position, t.p) < t.r) hit = t;
      const g = ground(s.o.position.x, s.o.position.z);
      if (!hit && g !== VOID && s.o.position.y < g) boom = true;
      if (!hit && !boom) {
        for (const [x, z, r] of this.circles) if (Math.hypot(s.o.position.x - x, s.o.position.z - z) < r && s.o.position.y < g + 12) boom = true;
        for (const [x0, x1, z0, z1] of this.boxes) if (s.o.position.x > x0 && s.o.position.x < x1 && s.o.position.z > z0 && s.o.position.z < z1 && s.o.position.y < 7) boom = true;
      }
      if (!hit && !boom) continue;
      const at = s.o.position.clone();
      this.scene.remove(s.o);
      this.shots.splice(i, 1);
      const dmg = SPELLS[s.spell].dmg * this.power();
      if (s.spell === 0) {
        // Fireballs explode and hurt everything close by.
        this.burst(at, 0xff6a20, 26, 7, 1.4);
        this.burst(at, 0xffe060, 14, 4, 1);
        this.beep(160, 50, 0.3, "sawtooth", 0.05);
        if (hit) hit.hit(dmg, 0);
        for (const t of targets) if (t !== hit && t.p.distanceTo(at) < 3.5) t.hit(dmg * 0.5, 0);
      } else {
        this.burst(at, 0xbff0ff, 16, 5, 0.9);
        if (hit) hit.hit(dmg, 1);
      }
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i], from = o.o.position.clone();
      o.life -= dt;
      o.o.position.addScaledVector(o.vel, dt);
      if (Math.random() < 0.5) this.spark(o.o.position.clone(), new THREE.Vector3(), 0xb040ff, 0.8, 0.3);
      let done = o.life <= 0;
      if (!done && segDist(from, o.o.position, this.pos.clone().setY(this.pos.y + 1.1)) < 1) {
        done = true;
        this.burst(o.o.position, 0xb040ff, 12, 5, 1);
        this.hurt("💜 Ouch! Gloom magic!");
      }
      const g = ground(o.o.position.x, o.o.position.z);
      if (g !== VOID && o.o.position.y < g) done = true;
      if (done) {
        this.scene.remove(o.o);
        this.orbs.splice(i, 1);
      }
    }
  }

  private enemyShoot(from: THREE.Vector3, speed: number, yawOff = 0) {
    const aim = this.pos.clone().setY(this.pos.y + 1.1).sub(from).normalize();
    aim.applyAxisAngle(new THREE.Vector3(0, 1, 0), yawOff);
    const o = new THREE.Mesh(this.orbGeo, this.orbMat);
    o.position.copy(from);
    this.scene.add(o);
    this.orbs.push({ o, vel: aim.multiplyScalar(speed), life: 4 });
  }

  // --- Lock-on -----------------------------------------------------------------------------------

  private lockTarget(): Target | undefined {
    if (!this.lock) return undefined;
    const t = this.targets().find((x) => x.o === this.lock);
    if (!t || t.p.distanceTo(this.pos) > 80) {
      this.lock = undefined;
      return undefined;
    }
    return t;
  }

  private toggleLock() {
    const cf = this.camForward();
    const list = this.targets()
      .map((t) => {
        const to = t.p.clone().sub(this.camera.position), d = to.length();
        return { t, d, score: to.divideScalar(d).dot(cf) - d / 80 };
      })
      .filter((x) => x.d < 60 && x.score > -0.3)
      .sort((a, b) => b.score - a.score);
    if (!list.length) {
      this.lock = undefined;
      this.toast("🎯 Nothing to lock onto nearby.", 1500);
      return;
    }
    const at = list.findIndex((x) => x.t.o === this.lock);
    const next = at < 0 ? list[0] : list[at + 1];
    if (!next) {
      this.lock = undefined;
      this.toast("🎯 Lock off", 1200);
      this.beep(600, 300, 0.12);
      return;
    }
    this.lock = next.t.o;
    this.beep(900, 1400, 0.1, "square", 0.04);
    this.toast(`🎯 Locked on: <b>${next.t.name}</b>!`, 1500);
  }

  // --- Monsters ----------------------------------------------------------------------------------

  private updateMons(dt: number) {
    const chest = this.pos.clone().setY(this.pos.y + 1.1);
    for (const m of this.mons) {
      const p = m.g.position;
      if (m.dead > 0) {
        m.dead -= dt;
        if (m.dead <= 0) {
          m.hp = m.max;
          p.copy(m.home).setY(ground(m.home.x, m.home.z) + (m.kind === "bat" ? 3.5 : 0));
          m.g.visible = true;
          this.burst(p.clone().setY(p.y + 1), 0xffffff, 10, 3, 0.8);
        }
        continue;
      }
      m.t += dt;
      if (m.flash > 0) m.flash -= dt;
      const pop = 1 + Math.max(0, m.flash) * 1.5;
      const base = m.kind === "bat" || m.kind === "ghost" ? 1.3 : 1;
      m.g.scale.setScalar(base * pop);
      m.ice.visible = m.frozen > 0;
      const g = ground(p.x, p.z);
      if (m.frozen > 0) {
        m.frozen -= dt;
        if (m.kind === "slime" && p.y > g) p.y = Math.max(g, p.y - 10 * dt);
        continue;
      }
      const dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz);
      const fromHome = Math.hypot(p.x - m.home.x, p.z - m.home.z);
      if (m.kind === "dummy") {
        m.g.rotation.y = Math.sin(m.t * 0.5) * 0.2 + (m.flash > 0 ? m.flash * 20 : 0);
        continue;
      }
      if (m.kind === "slime") {
        if (p.y <= g + 0.01) {
          p.y = g;
          m.vel.set(0, 0, 0);
          m.cd -= dt;
          const blob = m.g.getObjectByName("blob");
          if (blob) blob.scale.set(1 + Math.max(0, 0.3 - m.cd) * 0.6, 0.8 - Math.max(0, 0.3 - m.cd) * 0.5, 1 + Math.max(0, 0.3 - m.cd) * 0.6);
          if (m.cd <= 0) {
            m.cd = 0.9 + Math.random() * 0.8;
            m.vy = 7;
            const chase = d < 22 && fromHome < 70;
            const tx = chase ? dx : m.home.x - p.x + (Math.random() - 0.5) * 20, tz = chase ? dz : m.home.z - p.z + (Math.random() - 0.5) * 20;
            const l = Math.hypot(tx, tz) || 1;
            m.vel.set((tx / l) * (chase ? 5.5 : 3), 0, (tz / l) * (chase ? 5.5 : 3));
            m.g.rotation.y = Math.atan2(tx, tz);
            p.y += 0.02;
          }
        } else {
          m.vy -= 22 * dt;
          p.y += m.vy * dt;
          p.addScaledVector(m.vel, dt);
          if (p.y < ground(p.x, p.z)) p.y = ground(p.x, p.z);
        }
        if (p.clone().setY(p.y + 0.8).distanceTo(chest) < 1.7) this.hurt("🟢 Splat! A slime bonked you!");
      } else if (m.kind === "bat") {
        m.g.getObjectByName("wingL")!.rotation.z = Math.sin(m.t * 22) * 0.7;
        m.g.getObjectByName("wingR")!.rotation.z = -Math.sin(m.t * 22) * 0.7;
        let want: THREE.Vector3, sp = 9;
        if (d < 28 && fromHome < 80) {
          m.cd -= dt;
          if (m.dive > 0) {
            m.dive -= dt;
            want = chest;
            sp = 16;
          } else {
            const a = m.t * 1.4 + m.home.x;
            want = this.pos.clone().add(new THREE.Vector3(Math.cos(a) * 6, 3.5 + Math.sin(m.t * 2) * 0.8, Math.sin(a) * 6));
            if (m.cd <= 0) {
              m.cd = 2.6 + Math.random() * 1.6;
              m.dive = 0.9;
            }
          }
        } else {
          const a = m.t * 0.6;
          want = m.home.clone().add(new THREE.Vector3(Math.cos(a) * 8, 0, Math.sin(a) * 8));
          want.y = ground(want.x, want.z) + 4 + Math.sin(m.t) * 0.8;
        }
        const step = want.clone().sub(p);
        if (step.length() > sp * dt) step.setLength(sp * dt);
        p.add(step);
        if (p.y < g + 0.8) p.y = g + 0.8;
        m.g.rotation.y = Math.atan2(step.x, step.z);
        if (p.distanceTo(chest) < 1.5) {
          m.dive = 0;
          this.hurt("🦇 A gloom bat swooped at you!");
        }
      } else {
        // Ghosts float toward you and throw gloom magic.
        const hover = g + 1.2 + Math.sin(m.t * 1.5) * 0.4;
        let tx = 0, tz = 0;
        if (d < 32 && fromHome < 60) {
          const keep = d > 10 ? 1 : d < 7 ? -1 : 0;
          tx = (dx / d) * keep * 3.5;
          tz = (dz / d) * keep * 3.5;
          m.cd -= dt;
          if (m.cd <= 0 && d < 28) {
            m.cd = 2.4 + Math.random() * 1.2;
            this.enemyShoot(p.clone().setY(p.y + 1.6), 13);
          }
          m.g.rotation.y = Math.atan2(dx, dz);
        } else if (fromHome > 3) {
          tx = ((m.home.x - p.x) / fromHome) * 2.5;
          tz = ((m.home.z - p.z) / fromHome) * 2.5;
          m.g.rotation.y = Math.atan2(tx, tz);
        }
        p.x += tx * dt;
        p.z += tz * dt;
        p.y += (hover - p.y) * Math.min(1, dt * 3);
        if (p.clone().setY(p.y + 1).distanceTo(chest) < 1.6) this.hurt("👻 Boo! A ghost touched you!");
      }
      if (m.kind !== "bat") this.collide(p, 0.8);
    }
  }

  private hitMon(m: Mon, dmg: number, spell: number) {
    if (m.dead > 0) return;
    if (spell === 0 && m.frozen > 0) {
      dmg *= 2;
      m.frozen = 0;
      this.burst(m.g.position.clone().setY(m.g.position.y + 1), 0xbff0ff, 20, 6, 1);
      this.toast("🔥❄️ MELT COMBO! Double damage!", 1200);
    }
    if (spell === 1) m.frozen = m.kind === "dummy" ? 1 : 2.6;
    m.hp -= dmg;
    m.flash = 0.15;
    this.beep(500, 300, 0.07);
    if (m.hp > 0) return;
    m.dead = m.temp ? 9999 : m.kind === "dummy" ? 5 : 22;
    m.g.visible = false;
    m.frozen = 0;
    const at = m.g.position.clone().setY(m.g.position.y + 1);
    this.burst(at, m.kind === "slime" ? 0x8aff8a : m.kind === "dummy" ? 0xe8c870 : 0xc8a8ff, 30, 6, 1.2);
    this.beep(400, 80, 0.3, "triangle", 0.07);
    const n = { dummy: 1, slime: 3, bat: 2, ghost: 4 }[m.kind];
    for (let k = 0; k < n; k++) this.dropLoose(at, false);
    if (m.kind !== "dummy" && Math.random() < 0.18) this.dropLoose(at, true);
    if (this.lock === m.g) this.lock = undefined;
    const L = LESSONS[this.save.lesson];
    if (L && L.kind === m.kind && !this.save.ready) this.addProgress();
  }

  private addProgress() {
    const L = LESSONS[this.save.lesson];
    this.save.prog++;
    if (this.save.prog >= L.goal) {
      this.save.ready = true;
      this.fanfare();
      this.toast(`🎓 Lesson complete! Go back to <b>${TEACHERS[this.save.lesson].name}</b> to learn your reward!`, 5000);
      this.writeSave();
    } else this.toast(`${L.kind === "pixie" ? "🧚 Pixie found" : "✅ Nice one"}! ${this.save.prog}/${L.goal}`, 1500);
  }

  // --- The Gloom King ----------------------------------------------------------------------------

  private spawnBoss() {
    const rig = buildGloomKing();
    rig.root.position.copy(ARENA).setY(9);
    rig.root.traverse((o) => (o.castShadow = true));
    this.scene.add(rig.root);
    this.boss = { rig, hp: 160, max: 160, awake: false, t: 0, atk: 0, cd: 3, frozen: 0, summoned: 0, flash: 0 };
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    const root = b.rig.root;
    const inArena = Math.hypot(this.pos.x - ARENA.x, this.pos.z - ARENA.z) < ARENA_R;
    if (!b.awake) {
      root.position.y = ARENA.y + 9 + Math.sin(this.now) * 0.6;
      if (inArena && !this.barrier.visible) {
        b.awake = true;
        b.cd = 2.5;
        this.toast("👑 <b>THE GLOOM KING:</b> \"Who dares wake me?! A tiny student? HA HA HA!\"", 4500);
        this.beep(120, 40, 1.2, "sawtooth", 0.1);
      }
      return;
    }
    b.t += dt;
    if (b.flash > 0) b.flash -= dt;
    b.rig.body.scale.setScalar(1 + Math.max(0, b.flash) * 0.6);
    if (b.frozen > 0) b.frozen -= dt;
    const speed = b.frozen > 0 ? 0.2 : 1;
    const want = new THREE.Vector3(ARENA.x + Math.sin(b.t * 0.4) * 12, 8 + Math.sin(b.t * 1.3), ARENA.z + Math.cos(b.t * 0.35) * 8 - 8);
    root.position.lerp(want, Math.min(1, dt * 1.5 * speed));
    root.rotation.y = Math.atan2(this.pos.x - root.position.x, this.pos.z - root.position.z);
    if (!b.slam) {
      b.rig.handL.position.set(7, -1 + Math.sin(b.t * 2) * 0.8, 2);
      b.rig.handR.position.set(-7, -1 + Math.cos(b.t * 2) * 0.8, 2);
    }
    if (root.position.distanceTo(this.pos.clone().setY(this.pos.y + 1)) < 5.5) this.hurt("👑 The Gloom King bumped you!");
    if (!inArena) return;
    // The hand slam: a red circle, then BOOM.
    if (b.slam) {
      const s = b.slam;
      s.t -= dt;
      const handTo = root.worldToLocal(s.at.clone().setY(s.at.y + (s.t > 0 ? 6 : 1.4)));
      s.hand.position.lerp(handTo, Math.min(1, dt * (s.t > 0 ? 4 : 25)));
      (s.ring.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(this.now * 20) * 0.2;
      if (s.t <= 0 && s.t > -dt * 1.5) {
        this.burst(s.at.clone().setY(s.at.y + 0.5), 0xb040ff, 40, 10, 1.4);
        this.beep(90, 30, 0.5, "sawtooth", 0.1);
        if (Math.hypot(this.pos.x - s.at.x, this.pos.z - s.at.z) < 4.5 && this.pos.y - ground(this.pos.x, this.pos.z) < 1.2) this.hurt("💥 SLAM! The Gloom King's giant hand got you!");
      }
      if (s.t < -0.6) {
        this.scene.remove(s.ring);
        b.slam = undefined;
      }
      return;
    }
    b.cd -= dt * speed;
    if (b.cd > 0) return;
    const angry = b.hp < b.max / 2;
    b.cd = angry ? 1.8 : 2.5;
    b.atk++;
    if ((b.hp < b.max * 0.66 && b.summoned === 0) || (b.hp < b.max * 0.33 && b.summoned === 1)) {
      b.summoned++;
      for (let k = 0; k < 3; k++) this.addMon("bat", root.position.clone().add(new THREE.Vector3((k - 1) * 6, 0, 4)), true);
      this.toast("👑 \"Bats! Get that student!\"", 2500);
      return;
    }
    if (b.atk % 3 === 2) {
      const at = this.pos.clone();
      at.y = ground(at.x, at.z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.5, 32), new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(at).setY(at.y + 0.08);
      this.scene.add(ring);
      b.slam = { at, t: 1.3, ring, hand: b.atk % 2 ? b.rig.handL : b.rig.handR };
      return;
    }
    const n = angry ? 7 : 5;
    for (let k = 0; k < n; k++) this.enemyShoot(root.position.clone().add(new THREE.Vector3(0, -1, 0)), 15, (k - (n - 1) / 2) * 0.18);
    this.beep(200, 90, 0.3, "sawtooth", 0.06);
  }

  private hitBoss(dmg: number, spell: number) {
    const b = this.boss;
    if (!b) return;
    if (spell === 0 && b.frozen > 0) {
      dmg *= 2;
      b.frozen = 0;
      this.toast("🔥❄️ MELT COMBO on the Gloom King!", 1200);
    }
    if (spell === 1) b.frozen = 1.2;
    b.hp -= dmg;
    b.flash = 0.12;
    this.beep(250, 150, 0.08, "square", 0.04);
    if (b.hp > 0) return;
    const p = b.rig.root.position.clone();
    this.scene.remove(b.rig.root);
    if (b.slam) this.scene.remove(b.slam.ring);
    this.boss = undefined;
    this.lock = undefined;
    for (const m of this.mons) if (m.temp && m.dead <= 0) this.hitMon(m, 99, 0);
    for (let k = 0; k < 10; k++) setTimeout(() => this.burst(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 10)), k % 2 ? 0xffe060 : 0xb040ff, 40, 10, 1.6), k * 150);
    for (let k = 0; k < 30; k++) this.dropLoose(p, false);
    this.save.won = true;
    this.save.coins += 100;
    this.fanfare();
    this.updateWorldState();
    this.writeSave();
    setTimeout(() => this.showWin(), 2200);
  }

  // --- Coins, potions and pixies -----------------------------------------------------------------

  private dropLoose(at: THREE.Vector3, potion: boolean) {
    const o = potion ? buildPotion() : this.coinModel.clone();
    o.position.copy(at);
    this.scene.add(o);
    const a = Math.random() * Math.PI * 2;
    this.loose.push({ o, vel: new THREE.Vector3(Math.cos(a) * 3, 6 + Math.random() * 3, Math.sin(a) * 3), life: 30, potion, landed: false });
  }

  private updatePickups(dt: number) {
    const me = this.pos.clone().setY(this.pos.y + 1);
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.m.rotation.z += dt * 3;
      if (c.m.position.distanceTo(me) < 1.8) {
        this.scene.remove(c.m);
        this.coins.splice(i, 1);
        this.save.taken.push(c.id);
        this.gotCoin(c.m.position);
      }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i], p = l.o.position;
      l.life -= dt;
      if (!l.landed) {
        l.vel.y -= 20 * dt;
        p.addScaledVector(l.vel, dt);
        const g = ground(p.x, p.z);
        if (g === VOID || p.y < g + 0.8) {
          if (g !== VOID) p.y = g + 0.8;
          l.landed = g !== VOID;
          if (g === VOID && p.y < -30) l.life = 0;
        }
      }
      l.o.rotation[l.potion ? "y" : "z"] += dt * 3;
      const d = p.distanceTo(me);
      if (d < 4 && l.landed) p.lerp(me, Math.min(1, dt * 8));
      if (d < 1.5 || l.life <= 0) {
        this.scene.remove(l.o);
        this.loose.splice(i, 1);
        if (d >= 1.5) continue;
        if (l.potion) {
          this.hearts = Math.min(this.maxHearts(), this.hearts + 3);
          this.toast("🧪 Yum! +3 hearts", 1200);
          this.beep(660, 1200, 0.25, "sine", 0.07);
        } else this.gotCoin(p);
      }
    }
    if (this.save.lesson === 3) {
      for (let i = this.pixies.length - 1; i >= 0; i--) {
        const px = this.pixies[i];
        px.g.position.y = ground(px.g.position.x, px.g.position.z) + 2.2 + Math.sin(this.now * 2 + i) * 0.5;
        px.g.rotation.y += dt * 2;
        if (Math.random() < 0.3) this.spark(px.g.position.clone(), new THREE.Vector3(0, -0.5, 0), 0xd8ff8a, 0.5, 0.6);
        if (px.g.position.distanceTo(me) < 2.4) {
          this.scene.remove(px.g);
          this.pixies.splice(i, 1);
          this.save.pixies.push(px.id);
          this.burst(px.g.position, 0xd8ff8a, 30, 5, 0.8);
          this.beep(1200, 2000, 0.3, "sine", 0.07);
          this.addProgress();
        }
      }
    }
    this.water.rotation.z += dt * 0.3;
    if (Math.random() < 0.4) this.spark(new THREE.Vector3(0, 3.4, 0), new THREE.Vector3((Math.random() - 0.5) * 3, 4, (Math.random() - 0.5) * 3), 0x8ad8ff, 0.5, 0.8, 9);
  }

  private gotCoin(at: THREE.Vector3) {
    this.save.coins++;
    this.spark(at, new THREE.Vector3(0, 3, 0), 0xffe060, 1, 0.4);
    this.beep(1500, 2200, 0.06, "sine", 0.04);
  }

  // --- Teachers and talking ----------------------------------------------------------------------

  private nearTeacher(): number {
    for (let i = 0; i < this.teachers.length; i++) if (this.teachers[i].at.distanceTo(this.pos) < 4.5) return i;
    return -1;
  }

  private updateTeachers(dt: number) {
    this.teachers.forEach((t, i) => {
      const near = t.at.distanceTo(this.pos) < 12;
      const want = near ? Math.atan2(this.pos.x - t.at.x, this.pos.z - t.at.z) : t.rig.root.rotation.y;
      t.rig.root.rotation.y += angleDiff(want, t.rig.root.rotation.y) * Math.min(1, dt * 4);
      t.rig.body.position.y = Math.sin(this.now * 2 + i) * 0.04;
      t.rig.armL.rotation.x = Math.sin(this.now * 1.5 + i) * 0.2;
      const v = t.at.clone().setY(3.6).project(this.camera);
      const l = t.label;
      if (!this.playing || v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 || t.at.distanceTo(this.pos) > 60) {
        l.style.display = "none";
        return;
      }
      const wants = i === this.save.lesson && !this.save.won && (this.save.met !== i || this.save.ready);
      l.style.display = "block";
      l.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
      l.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
      l.innerHTML = `${wants ? `<div style="font-size:30px;transform:translateY(${Math.sin(this.now * 5) * 4}px)">❗</div>` : ""}${TEACHERS[i].emoji} ${TEACHERS[i].name}`;
    });
  }

  private talkTo(i: number) {
    const s = this.save, T = TEACHERS[i];
    let text: string;
    let after: (() => void) | undefined;
    if (s.won) text = i === 4 ? "You defeated the Gloom King and saved Starwhisker School! You're the greatest wizard we've ever had! 🌟" : "Our hero! Thank you for saving the school! ✨";
    else if (i === s.lesson) {
      const L = LESSONS[i];
      if (s.met !== i) {
        s.met = i;
        text = L.hello;
        if (i === 4) after = () => this.toast("🔮 The magic seal on the Gloom Tower is broken! Go north!", 4000);
        this.updateWorldState();
      } else if (s.ready) {
        text = L.done;
        s.lesson++;
        s.ready = false;
        s.prog = s.lesson === 3 ? s.pixies.length : 0;
        if (s.lesson <= 3) s.spell = s.lesson;
        if (s.lesson === 4 && !this.boss) this.spawnBoss();
        this.updateWorldState();
        after = () => {
          this.fanfare();
          if (s.lesson <= 3) this.toast(`${SPELLS[s.lesson].emoji} You learned <b>${SPELLS[s.lesson].name}</b>! Press <b>${s.lesson + 1}</b> to use it.`, 4500);
        };
      } else text = `Keep going! ${L.task}. You've done <b>${s.prog}/${L.goal}</b>. You can do it!`;
    } else if (i < s.lesson) text = `You did great in my class! Now go see <b>${TEACHERS[s.lesson].name}</b>.`;
    else text = i === 4 ? `Welcome to Starwhisker School of Magic! Learn spells from the 4 professors around the fountain. Start with <b>${TEACHERS[s.lesson].name}</b>!` : `Hello there! Come back to my class later. First, see <b>${TEACHERS[s.lesson].name}</b>!`;
    this.openDialog(`${T.emoji} ${T.name}`, text, after);
    this.writeSave();
  }

  private openDialog(who: string, text: string, after?: () => void) {
    this.dialog = true;
    this.keys.clear();
    this.mouseFire = false;
    const d = this.ui.dialog;
    d.innerHTML = "";
    d.style.display = "flex";
    this.el("div", { fontSize: "22px", fontWeight: "900", color: "#ffe060" }, who, d);
    this.el("div", { fontSize: "19px", lineHeight: "1.5" }, text, d);
    const close = () => {
      if (!this.dialog) return;
      this.dialog = false;
      d.style.display = "none";
      this.renderer.domElement.requestPointerLock?.();
      after?.();
    };
    this.button(d, "👍 OK!", close, "#3a9a6a").style.alignSelf = "flex-end";
    this.closeDialog = close;
    if (document.pointerLockElement) document.exitPointerLock();
    this.beep(700, 900, 0.1, "sine", 0.05);
  }
  private closeDialog = () => {};

  // --- Sparkles ----------------------------------------------------------------------------------

  private spark(at: THREE.Vector3, vel: THREE.Vector3, color: number, size: number, life: number, grav = 0) {
    const s = this.sparks[this.sparkIdx];
    this.sparkIdx = (this.sparkIdx + 1) % this.sparks.length;
    s.s.position.copy(at);
    s.vel.copy(vel);
    s.life = s.max = life;
    s.size = size;
    s.grav = grav;
    (s.s.material as THREE.SpriteMaterial).color.setHex(color);
    s.s.visible = true;
  }

  private burst(at: THREE.Vector3, color: number, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.spark(at, v, color, size * (0.6 + Math.random() * 0.8), 0.4 + Math.random() * 0.5);
    }
  }

  private updateSparks(dt: number) {
    for (const s of this.sparks) {
      if (!s.s.visible) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.s.visible = false;
        continue;
      }
      s.vel.y -= s.grav * dt;
      s.s.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 2));
      const t = s.life / s.max;
      s.s.scale.setScalar(s.size * (0.4 + t * 0.6));
      (s.s.material as THREE.SpriteMaterial).opacity = t;
    }
  }

  // --- Sounds ------------------------------------------------------------------------------------

  private beep(f0: number, f1: number, dur: number, type: OscillatorType = "triangle", vol = 0.07) {
    try {
      this.audio ??= new AudioContext();
      const a = this.audio, t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* no sound */
    }
  }
  private fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, f, 0.25, "triangle", 0.08), i * 120));
  }

  // --- Controls ----------------------------------------------------------------------------------

  private bindInput() {
    const cv = this.renderer.domElement;
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (this.dialog) {
        if (["KeyE", "Enter", "Space", "Escape"].includes(e.code) && !e.repeat) this.closeDialog();
        return;
      }
      this.keys.add(e.code);
      if (!this.playing) return;
      if ((e.code === "KeyP" || e.code === "Escape") && this.ui.win.style.display !== "flex") this.setPaused(!this.paused);
      if (this.paused) return;
      const num = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
      if (num >= 0) {
        if (num < this.known()) {
          this.save.spell = num;
          this.beep(800, 1100, 0.08, "sine", 0.05);
        } else this.toast(`🔒 You haven't learned that spell yet! Finish your lessons to learn it.`, 2000);
      }
      if (e.code === "KeyE" && !e.repeat) {
        const t = this.nearTeacher();
        if (t >= 0) this.talkTo(t);
      }
      if (e.code === "KeyQ" && this.dodgeCd <= 0) {
        const f = this.face;
        const moving = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].some((k) => this.keys.has(k));
        this.dodgeDir.set(Math.sin(f), 0, Math.cos(f)).multiplyScalar(moving ? 1 : -1);
        this.dodgeT = 0.35;
        this.dodgeCd = 0.8;
        this.beep(500, 1300, 0.2, "sine", 0.05);
      }
      if ((e.code === "Tab" || e.code === "KeyR" || e.code === "KeyL") && !e.repeat) this.toggleLock();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouseFire = false;
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("mousedown", (e) => {
      if (!this.playing || this.paused || this.dialog) return;
      if (e.button === 1) {
        e.preventDefault();
        this.toggleLock();
        return;
      }
      if (document.pointerLockElement !== cv) cv.requestPointerLock?.();
      else if (e.button === 0) this.mouseFire = true;
    });
    window.addEventListener("mouseup", (e) => e.button === 0 && (this.mouseFire = false));
    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist * Math.exp(clamp(e.deltaY, -100, 100) * 0.0012), 3.5, 18);
    }, { passive: false });
    document.addEventListener("mousemove", (e) => {
      if (this.paused || !this.playing || this.dialog || document.pointerLockElement !== cv) return;
      this.yaw -= e.movementX * 0.0025;
      this.pitch = clamp(this.pitch + e.movementY * 0.002, -0.45, 1.2);
    });
    let wasLocked = false;
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === cv;
      if (wasLocked && !locked && this.playing && !this.paused && !this.dialog) this.setPaused(true);
      wasLocked = locked;
    });
  }

  private setPaused(p: boolean) {
    this.paused = p;
    this.ui.pause.style.display = p ? "flex" : "none";
    this.keys.clear();
    this.mouseFire = false;
    if (p) {
      this.writeSave();
      this.renderPause(false);
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  // --- Screens -----------------------------------------------------------------------------------

  private el(tag: string, css: Partial<CSSStyleDeclaration>, html = "", parent: HTMLElement = document.body) {
    const d = document.createElement(tag);
    Object.assign(d.style, { fontFamily: "'Trebuchet MS', system-ui, sans-serif", color: "#fff", userSelect: "none" }, css);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  private button(parent: HTMLElement, html: string, on: () => void, color = "#3a7ae8", disabled = false) {
    const b = this.el("button", {
      padding: "10px 18px", borderRadius: "14px", border: "3px solid #fff", background: disabled ? "#6a6a7a" : color, cursor: disabled ? "default" : "pointer",
      fontWeight: "900", fontSize: "18px", boxShadow: "0 4px 10px rgba(0,0,0,0.3)", opacity: disabled ? "0.7" : "1",
    }, html, parent);
    if (!disabled) b.addEventListener("click", on);
    return b;
  }

  private buildUi() {
    const panel = { position: "fixed", padding: "8px 12px", borderRadius: "14px", background: "rgba(40,20,70,0.6)", fontWeight: "900", fontSize: "19px", textShadow: "0 2px 3px rgba(0,0,0,0.6)", pointerEvents: "none" } as Partial<CSSStyleDeclaration>;
    this.ui.stats = this.el("div", { ...panel, top: "12px", left: "12px", lineHeight: "1.6", display: "none" });
    this.ui.goal = this.el("div", { ...panel, top: "12px", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "17px", maxWidth: "50vw", display: "none" });
    this.ui.spells = this.el("div", { position: "fixed", bottom: "16px", left: "50%", transform: "translateX(-50%)", display: "none", gap: "8px", pointerEvents: "none" });
    this.ui.boss = this.el("div", { ...panel, bottom: "100px", left: "50%", transform: "translateX(-50%)", width: "min(520px, 80vw)", textAlign: "center", display: "none" });
    this.ui.prompt = this.el("div", { ...panel, bottom: "110px", left: "50%", transform: "translateX(-50%)", fontSize: "20px", display: "none", background: "rgba(255,200,60,0.85)", color: "#3a2a10", textShadow: "none" });
    this.ui.toast = this.el("div", { ...panel, top: "30%", left: "50%", transform: "translateX(-50%)", textAlign: "center", fontSize: "22px", maxWidth: "80vw", opacity: "0", transition: "opacity 0.3s", background: "rgba(40,20,80,0.85)" });
    this.ui.flash = this.el("div", { position: "fixed", inset: "0", background: "rgba(255,40,80,0.35)", opacity: "0", pointerEvents: "none" });
    this.ui.aim = this.el("div", { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%,-50%)", fontSize: "26px", opacity: "0.8", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000" }, "✦");
    this.ui.marker = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-50%)", fontSize: "15px", fontWeight: "900", textAlign: "center", display: "none", pointerEvents: "none", textShadow: "0 0 4px #000, 0 0 8px #000" });
    this.ui.lock = this.el("div", { position: "fixed", left: "0", top: "0", display: "none", pointerEvents: "none", textAlign: "center", color: "#ff4a5a", fontWeight: "900", fontSize: "15px", textShadow: "0 0 4px #000" });
    for (const t of this.teachers) {
      t.label = this.el("div", { position: "fixed", left: "0", top: "0", transform: "translate(-50%,-100%)", textAlign: "center", fontSize: "14px", fontWeight: "900", display: "none", pointerEvents: "none", textShadow: "0 0 3px #000, 0 0 6px #000" });
    }
    this.ui.dialog = this.el("div", { position: "fixed", left: "50%", bottom: "40px", transform: "translateX(-50%)", width: "min(680px, 92vw)", display: "none", flexDirection: "column", gap: "10px", padding: "18px 22px", borderRadius: "20px", background: "rgba(40,20,80,0.95)", border: "4px solid #ffe060" });

    this.ui.title = this.el("div", { position: "fixed", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", background: "linear-gradient(rgba(40,20,80,0.2), rgba(40,20,80,0.65))", textAlign: "center" });
    this.renderTitle();
    this.ui.pause = this.el("div", { position: "fixed", inset: "0", display: "none", alignItems: "center", justifyContent: "center", background: "rgba(20,10,40,0.55)" });
    this.ui.win = this.el("div", { position: "fixed", inset: "0", display: "none", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", background: "rgba(120,60,200,0.45)", textAlign: "center" });
  }

  private renderTitle() {
    const t = this.ui.title;
    t.innerHTML = "";
    this.el("div", { fontSize: "72px", fontWeight: "900", textShadow: "0 4px 12px rgba(120,60,255,0.9)" }, "🧙 Wizard School", t);
    const started = this.save.lesson > 0 || this.save.met >= 0 || this.save.coins > 0;
    this.el("div", { fontSize: "21px", maxWidth: "660px", textShadow: "0 2px 4px #000" }, started
      ? `Welcome back! You know <b>${this.known()}/4</b> spells and have <b>${this.save.coins}</b> 🪙 coins.`
      : "You're a new student at <b>Starwhisker School of Magic</b>! Learn <b>4 spells</b> from the professors, finish their lessons, and defeat the <b>Gloom King</b>!", t);
    this.el("div", { fontSize: "16px", lineHeight: "1.7", background: "rgba(0,0,0,0.4)", padding: "10px 18px", borderRadius: "14px" },
      "🚶 <b>WASD</b> walk · 🖱️ <b>Mouse</b> look (click to grab it) · <b>Space</b> jump · <b>Shift</b> run<br>🪄 <b>Click</b> or <b>F</b> cast a spell · <b>1 2 3 4</b> pick a spell · ✨ <b>Q</b> twirl dodge (dodges attacks!)<br>💬 <b>E</b> talk to teachers · 🎯 <b>Tab</b>, <b>R</b> or <b>middle mouse</b> lock on · ⏸️ <b>Esc</b> or <b>P</b> pause", t);
    const row = this.el("div", { display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }, "", t);
    this.button(row, started ? "▶️ Continue" : "▶️ Play!", () => this.start(), "#8a3ae8").style.fontSize = "28px";
    this.button(row, "🛒 Wizard Shop", () => {
      this.ui.title.style.display = "none";
      this.ui.pause.style.display = "flex";
      this.renderPause(true);
    }, "#c8783a").style.fontSize = "22px";
    this.button(row, "🏠 All games", () => (location.search = ""), "#4a7ae8");
    this.el("div", { fontSize: "14px", opacity: "0.8", marginTop: "6px" }, `🔖 ${VERSION}`, t);
  }

  private start() {
    this.playing = true;
    this.ui.title.style.display = "none";
    for (const k of ["stats", "goal", "aim"]) this.ui[k].style.display = "block";
    this.ui.spells.style.display = "flex";
    this.renderer.domElement.requestPointerLock?.();
    this.beep(500, 900, 0.2);
    if (this.save.met < 0) this.toast("🧙 Welcome, new student! Talk to the teacher with the ❗ (walk up and press <b>E</b>)", 5000);
  }

  private goTitle() {
    this.writeSave();
    this.paused = false;
    this.playing = false;
    this.ui.pause.style.display = "none";
    for (const k of ["stats", "goal", "aim", "spells", "boss", "marker", "lock", "prompt"]) this.ui[k].style.display = "none";
    for (const t of this.teachers) t.label.style.display = "none";
    if (document.pointerLockElement) document.exitPointerLock();
    this.renderTitle();
    this.ui.title.style.display = "flex";
  }

  private renderPause(fromTitle: boolean) {
    const p = this.ui.pause;
    p.innerHTML = "";
    const box = this.el("div", { width: "min(780px, 94vw)", maxHeight: "90vh", overflowY: "auto", padding: "20px", borderRadius: "22px", background: "rgba(40,20,80,0.96)", display: "flex", flexDirection: "column", gap: "12px", border: "3px solid #ffe060" }, "", p);
    this.el("div", { fontSize: "32px", fontWeight: "900", textAlign: "center" }, `${fromTitle ? "🛒 Wizard Shop" : "⏸️ Paused"} · 🪙 ${this.save.coins}`, box);
    const top = this.el("div", { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }, "", box);
    const saveBtn = this.button(top, "💾 Save", () => {
      this.writeSave();
      saveBtn.innerHTML = "✅ Saved!";
      setTimeout(() => (saveBtn.innerHTML = "💾 Save"), 1500);
    }, "#2a8a8a");
    if (fromTitle) {
      this.button(top, "⬅️ Back", () => {
        this.ui.pause.style.display = "none";
        this.renderTitle();
        this.ui.title.style.display = "flex";
      }, "#3a9a6a");
      this.button(top, "▶️ Play!", () => {
        this.ui.pause.style.display = "none";
        this.start();
      }, "#8a3ae8");
    } else {
      this.button(top, "▶️ Keep playing", () => {
        this.setPaused(false);
        this.renderer.domElement.requestPointerLock?.();
      }, "#3a9a6a");
      this.button(top, "🏠 Title screen", () => this.goTitle(), "#c86ae8");
      this.button(top, "🚪 All games", () => {
        this.writeSave();
        location.search = "";
      }, "#4a7ae8");
    }
    const again = () => this.renderPause(fromTitle);

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "📚 Lessons", box);
    const ls = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "6px" }, "", box);
    LESSONS.forEach((L, i) => {
      const done = i < this.save.lesson || this.save.won, now = i === this.save.lesson && !this.save.won;
      this.el("div", { padding: "8px", borderRadius: "10px", background: done ? "rgba(60,160,90,0.5)" : now ? "rgba(255,200,60,0.25)" : "rgba(255,255,255,0.08)", fontSize: "14px" },
        `${done ? "✅" : now ? "📖" : "🔒"} <b>${TEACHERS[i].emoji} ${TEACHERS[i].name}</b><br>${now || done ? L.task : "Coming up later"}${now ? ` (${this.save.prog}/${L.goal})` : ""}`, ls);
    });

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🪄 Your Spells", box);
    const sp = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: "8px" }, "", box);
    SPELLS.forEach((s, i) => {
      const has = i < this.known();
      this.el("div", { padding: "8px", borderRadius: "10px", background: has ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.3)", fontSize: "14px", opacity: has ? "1" : "0.6" },
        `<b>${i + 1}. ${has ? s.emoji : "🔒"} ${s.name}</b><br>${has ? s.what : "Not learned yet"}<br><small>🔮 ${s.cost} magic</small>`, sp);
    });

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "🛒 Upgrades", box);
    const ups = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }, "", box);
    for (const u of UPGRADES) {
      const lv = this.lv(u.id), max = lv >= u.costs.length, cost = u.costs[lv];
      this.button(ups, `${u.emoji} ${u.name} <span style="opacity:0.8">${"●".repeat(lv)}${"○".repeat(u.costs.length - lv)}</span><br><small>${u.what}</small><br>${max ? "✅ MAX" : `🪙 ${cost}`}`, () => {
        this.save.coins -= cost;
        this.save.upg[u.id] = lv + 1;
        if (u.id === "hearts") this.hearts += 2;
        this.fanfare();
        this.writeSave();
        again();
      }, "#c8783a", max || this.save.coins < cost).style.fontSize = "15px";
    }

    this.el("div", { fontSize: "24px", fontWeight: "900" }, "👘 Robes", box);
    const rb = this.el("div", { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "8px" }, "", box);
    ROBES.forEach((r, i) => {
      const owned = this.save.owned.includes(i), on = this.save.robe === i;
      const b = this.button(rb, `${r.emoji} ${r.name}<br><small>${on ? "✅ Wearing" : owned ? "Tap to wear" : `🪙 ${r.cost}`}</small>`, () => {
        if (!owned) {
          this.save.coins -= r.cost;
          this.save.owned.push(i);
        }
        this.save.robe = i;
        this.makeWizard();
        this.writeSave();
        again();
      }, `#${r.robe.toString(16).padStart(6, "0")}`, !owned && this.save.coins < r.cost);
      b.style.fontSize = "15px";
      if (i === 4) b.style.color = "#3a2a10";
      if (on) b.style.outline = "4px solid #ffe060";
    });
    this.el("div", { fontSize: "15px", opacity: "0.85", lineHeight: "1.6" }, "⛲ Stand by the fountain to heal. 🪙 Collect coins on the paths and from monsters you beat. 🔥❄️ Freeze a monster, then hit it with fire for double damage!", box);
  }

  private showWin() {
    const w = this.ui.win;
    w.style.display = "flex";
    w.innerHTML = "";
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this.el("div", { fontSize: "60px", fontWeight: "900", textShadow: "0 4px 12px #000" }, "🎉 YOU SAVED WIZARD SCHOOL! 🎉", w);
    this.el("div", { fontSize: "24px", maxWidth: "640px", textShadow: "0 2px 4px #000" }, "You learned all 4 spells and defeated the Gloom King! You're the greatest wizard Starwhisker School has ever had! 🧙✨<br>+100 🪙 coins!", w);
    this.button(w, "🧙 Keep exploring", () => {
      w.style.display = "none";
      this.paused = false;
      this.renderer.domElement.requestPointerLock?.();
    }, "#8a3ae8").style.fontSize = "24px";
  }

  private toastT?: number;
  private toast(msg: string, ms = 3500) {
    this.ui.toast.innerHTML = msg;
    this.ui.toast.style.opacity = "1";
    clearTimeout(this.toastT);
    this.toastT = window.setTimeout(() => (this.ui.toast.style.opacity = "0"), ms);
  }

  private flashScreen() {
    this.ui.flash.style.transition = "none";
    this.ui.flash.style.opacity = "1";
    requestAnimationFrame(() => {
      this.ui.flash.style.transition = "opacity 0.5s";
      this.ui.flash.style.opacity = "0";
    });
  }

  /** Where to go next. */
  private nextGoal(): { at: THREE.Vector3; label: string; text: string } | undefined {
    const s = this.save;
    if (s.won) return undefined;
    const L = LESSONS[s.lesson], T = TEACHERS[s.lesson];
    const teacherAt = new THREE.Vector3(T.at[0], 1, T.at[1]);
    if (s.met !== s.lesson) return { at: teacherAt, label: `${T.emoji} ${T.name}`, text: `Talk to <b>${T.name}</b> (walk up and press <b>E</b>)` };
    if (s.ready) return { at: teacherAt, label: `${T.emoji} ${T.name}`, text: `🎓 Go back to <b>${T.name}</b> to get your reward!` };
    const text = `${L.task} (${s.prog}/${L.goal})`;
    const nearest = (kind: MonKind) => {
      let best: THREE.Vector3 | undefined, bd = Infinity;
      for (const m of this.mons) {
        if (m.kind !== kind || m.dead > 0) continue;
        const d = m.g.position.distanceTo(this.pos);
        if (d < bd) {
          bd = d;
          best = m.g.position;
        }
      }
      return best;
    };
    if (L.kind === "pixie") {
      let best: THREE.Vector3 | undefined, bd = Infinity;
      for (const p of this.pixies) {
        const d = p.g.position.distanceTo(this.pos);
        if (d < bd) {
          bd = d;
          best = p.g.position;
        }
      }
      return best ? { at: best, label: "🧚 Lost pixie", text } : undefined;
    }
    if (L.kind === "boss") return { at: this.boss?.rig.root.position ?? ARENA, label: "👑 Gloom Tower", text };
    const area = L.kind === "slime" ? GARDEN : L.kind === "bat" ? FOREST : new THREE.Vector3(23, 1, 0);
    const n = nearest(L.kind as MonKind);
    const close = n && n.distanceTo(this.pos) < 60;
    return { at: close ? n : area, label: L.kind === "slime" ? "🌸 Flower Garden" : L.kind === "bat" ? "🌲 Dark Forest" : "🎯 Practice dummies", text };
  }

  private updateHud() {
    const max = this.maxHearts(), h = Math.max(0, this.hearts), mm = this.maxMana();
    this.ui.stats.innerHTML = `❤️ ${h}/${max} <span style="display:inline-block;width:120px;height:12px;border-radius:6px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(h / max) * 100}%;background:linear-gradient(90deg,#ff3a5a,#ff8aa0)"></span></span><br>🔮 ${Math.floor(this.mana)}/${mm} <span style="display:inline-block;width:120px;height:12px;border-radius:6px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(this.mana / mm) * 100}%;background:linear-gradient(90deg,#6a3aff,#c8a8ff)"></span></span><br>🪙 ${this.save.coins}${this.shieldT > 0 ? " &nbsp; 🌿 Shield!" : ""}`;
    this.ui.spells.innerHTML = SPELLS.map((s, i) => {
      const has = i < this.known(), on = i === this.save.spell;
      return `<div style="width:64px;height:64px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Trebuchet MS',sans-serif;font-weight:900;color:#fff;background:${on ? "rgba(255,200,60,0.85)" : "rgba(40,20,70,0.7)"};border:3px solid ${on ? "#fff" : "rgba(255,255,255,0.4)"};opacity:${has ? 1 : 0.45};box-shadow:0 3px 8px rgba(0,0,0,0.4)"><div style="font-size:28px">${has ? s.emoji : "🔒"}</div><div style="font-size:13px">${i + 1}</div></div>`;
    }).join("");
    const t = this.nearTeacher();
    if (t >= 0) {
      this.ui.prompt.style.display = "block";
      this.ui.prompt.innerHTML = `💬 Press <b>E</b> to talk to ${TEACHERS[t].name}`;
    } else this.ui.prompt.style.display = "none";
    const b = this.boss;
    if (b?.awake) {
      this.ui.boss.style.display = "block";
      this.ui.boss.innerHTML = `👑 THE GLOOM KING${b.frozen > 0 ? " ❄️" : ""}<div style="margin-top:6px;height:16px;border-radius:8px;background:rgba(0,0,0,0.5);border:2px solid #fff;overflow:hidden"><div style="height:100%;width:${(b.hp / b.max) * 100}%;background:linear-gradient(90deg,#a040ff,#ff4060)"></div></div>`;
    } else this.ui.boss.style.display = "none";

    const g = this.nextGoal();
    if (g) {
      this.ui.goal.innerHTML = `🎯 ${g.text}`;
      const d = Math.round(g.at.distanceTo(this.pos));
      const v = g.at.clone().project(this.camera);
      let x = v.x, y = v.y;
      const behind = v.z > 1;
      if (behind) {
        x = -x;
        y = -y;
      }
      const edge = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.85;
      if (edge) {
        const s = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.85, 0.0001);
        x /= s;
        y /= s;
      }
      const m = this.ui.marker;
      m.style.display = d < 5 ? "none" : "block";
      m.style.left = `${(x * 0.5 + 0.5) * window.innerWidth}px`;
      m.style.top = `${(-y * 0.5 + 0.5) * window.innerHeight}px`;
      m.innerHTML = `<div style="font-size:26px;display:inline-block;transform:rotate(${edge ? Math.atan2(-y, x) : 0}rad)">${edge ? "➤" : "⬇️"}</div><br>${g.label}<br>${d} m`;
    } else {
      this.ui.goal.innerHTML = "🎉 You saved Wizard School! Explore and have fun!";
      this.ui.marker.style.display = "none";
    }
    this.drawLock();
  }

  private drawLock() {
    const t = this.lockTarget(), el = this.ui.lock;
    if (!t) {
      el.style.display = "none";
      return;
    }
    const v = t.p.clone().project(this.camera);
    if (v.z > 1) {
      el.style.display = "none";
      return;
    }
    const d = Math.round(t.p.distanceTo(this.pos));
    const size = clamp(600 / Math.max(d, 1), 40, 130);
    el.style.display = "block";
    el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.style.transform = `translate(-50%, -${size / 2 + 4}px)`;
    el.innerHTML = `<div style="width:${size}px;height:${size}px;margin:auto;border:4px dashed #ff4a5a;border-radius:50%;transform:rotate(${(this.now * 90) % 360}deg);box-shadow:0 0 10px #ff4a5a"></div>🎯 ${t.name}<br>${d} m`;
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
